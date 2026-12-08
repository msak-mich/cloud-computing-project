import json
import logging
import os
from pathlib import Path

import pymysql


logger = logging.getLogger(__name__)
RDS_CA = Path(__file__).with_name("us-east-1-bundle.pem")


def lambda_handler(event, context):
    payload = event.get("body", event)
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except json.JSONDecodeError:
            return respond(400, {"message": "Send a valid JSON body."})

    target = payload.get("target") if isinstance(payload, dict) else None
    if not isinstance(target, str) or not 1 <= len(target.strip()) <= 120:
        return respond(400, {"message": "Target must be 1 to 120 characters."})
    target = target.strip()

    try:
        with pymysql.connect(
            host=os.environ["DB_HOST"],
            user=os.environ["DB_USER"],
            password=os.environ["DB_PASSWORD"],
            database="objectquest",
            charset="utf8mb4",
            connect_timeout=5,
            read_timeout=5,
            write_timeout=5,
            ssl_ca=str(RDS_CA),
            ssl_verify_cert=True,
            ssl_verify_identity=True,
            autocommit=True,
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute("INSERT INTO rounds (target) VALUES (%s)", (target,))
                round_id = cursor.lastrowid
    except (KeyError, OSError, pymysql.MySQLError):
        logger.exception("Could not insert a round")
        return respond(500, {"message": "Could not create the round."})

    return respond(201, {"roundId": round_id, "target": target})


def respond(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps(body),
    }
