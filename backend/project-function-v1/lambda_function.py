import base64
import json
import logging
import os
import time

import boto3
import pymysql
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError


logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
config = Config(connect_timeout=1, read_timeout=3, retries={"total_max_attempts": 1})
rekognition = boto3.client("rekognition", config=config)
s3 = boto3.client("s3", config=config)

FOLDER_FOR_LABEL = {
    "Coffee Cup": "coffee-mug",
    "Cup": "coffee-mug",
    "Key": "key",
    "Mobile Phone": "phone",
    "Remote Control": "remote-control",
    "Wallet": "wallet",
    "Wristwatch": "watch",
}

oled_message = None
oled_refresh_at = 0


def respond(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }


def get_oled_message():
    global oled_message, oled_refresh_at

    if time.monotonic() < oled_refresh_at:
        return oled_message

    try:
        with pymysql.connect(
            host=os.environ["DB_HOST"],
            user=os.environ["DB_USER"],
            password=os.environ["DB_PASSWORD"],
            database="objectquest",
            charset="utf8mb4",
            connect_timeout=1,
            read_timeout=1,
            write_timeout=1,
            ssl_ca="/opt/python/us-east-1-bundle.pem",
            ssl_verify_cert=True,
            ssl_verify_identity=True,
            autocommit=True,
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT clue
                    FROM round_riddles
                    WHERE round_id = (SELECT MAX(round_id) FROM rounds)
                    ORDER BY hint_number DESC, riddle_id DESC
                    LIMIT 1
                """)
                row = cursor.fetchone()
                oled_message = row[0] if row else "Waiting for clue"
    except (KeyError, OSError, pymysql.MySQLError):
        logger.exception("Could not load the OLED clue")

    oled_refresh_at = time.monotonic() + 2
    return oled_message


def classify_image(image):
    try:
        result = rekognition.detect_labels(
            Image={"Bytes": image}, Features=["GENERAL_LABELS"], MinConfidence=80
        )
    except (BotoCoreError, ClientError):
        logger.exception("Rekognition failed. Saving to unrecognized.")
        return "unrecognized"

    matches = [
        label for label in result["Labels"]
        if label["Name"] in FOLDER_FOR_LABEL
    ]
    if not matches:
        return "unrecognized"

    best = max(matches, key=lambda label: label["Confidence"])
    logger.info("Detected %s with %.1f%% confidence", best["Name"], best["Confidence"])
    return FOLDER_FOR_LABEL[best["Name"]]


def lambda_handler(event, context):
    headers = {key.lower(): value for key, value in (event.get("headers") or {}).items()}
    device_id = headers.get("x-device-id")
    data_type = headers.get("x-data-type")

    raw_body = event.get("body") or ""
    try:
        body = (
            base64.b64decode(raw_body, validate=True)
            if event.get("isBase64Encoded") else raw_body.encode("utf-8")
        )
    except (AttributeError, TypeError, ValueError):
        return respond(400, {"error": "Invalid request body."})

    if data_type == "light":
        try:
            reading = json.loads(body)
        except ValueError:
            return respond(400, {"error": "Invalid light reading."})
        if not isinstance(reading, dict) or "value" not in reading:
            return respond(400, {"error": "Light reading is missing its value."})
        logger.info("Light reading from %s: %s", device_id, reading["value"])

    elif data_type == "image":
        if not body.startswith(b"\xff\xd8\xff"):
            return respond(400, {"error": "Expected a JPEG image."})
        folder = classify_image(body)
        key = f"{folder}/{context.aws_request_id}.jpg"
        try:
            s3.put_object(
                Bucket=os.environ["PHOTO_BUCKET"],
                Key=key,
                Body=body,
                ContentType="image/jpeg",
            )
        except (KeyError, BotoCoreError, ClientError):
            logger.exception("Could not save the image to S3")
            return respond(500, {"error": "Could not save the image."})
        logger.info("Saved image from %s: %s", device_id, key)

    else:
        return respond(400, {"error": f"Unknown data type: {data_type}"})

    reply = {"light": False, "buzzer": False}
    message = get_oled_message()
    if message:
        reply["message"] = message
    return respond(200, reply)
