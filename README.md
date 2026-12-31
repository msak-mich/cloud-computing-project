# Object Quest

Object Quest is an AWS-backed guessing game I built for SI 673 my Intro to Cloud Computing course at the university of Michigan. I tried to build the app as honestly as possible not using any AI at all so that I can learn how to build these things from scratch. The game is supposed to demonstrate capability using AWS and its services and you can play it as follows. 

## The idea behind Object Quest

I wanted to build a guessing game where the answer was something you could pick up. Object Quest takes the idea behind *I Spy* and turns it into a scavenger hunt. Instead of saying the answer out loud, you have to find it in the room and show it to a camera.

One player picks a secret object in the web dashboard. The other reads a riddle on a handheld ESP32 and searches for the answer. A clue like *“I have one ear and hold something warm”* might send you to the kitchen looking for a coffee mug. Once you find one, hold it up to the camera to see if you got it right.

I built Object Quest to explore how a physical device and a web app could work together in a game. The part I liked most was giving the two players different views of the same round. One knows the answer and decides when to offer another clue. The other gets to put the screen down and go looking for it.

[Link to the game](https://d8ztx37bpko1a.cloudfront.net/#/)

## Play a round

1. Start a round and pick a coffee mug, key, phone, remote control, wallet, or watch.
2. Request a clue. The player reads it on the OLED, and the game master can request up to three clues per round.
3. Hold the guessed object up to the camera. Once the dashboard registers the guess, click **Check answer**. The check looks at the five newest camera photos and reports a win if any was classified as the target.

The course dashboard showed camera photos. The public demo uses catalog images for detected objects to keep camera photos private. The round history lets the game master reopen a round and read its saved clues.

## ESP32 Requirements and Setup

You can open the web demo, start a round, and generate riddles without an ESP32. To display clues on the device and check physical guesses, you’ll need the hardware below and a camera token from your own AWS deployment.

### Hardware

| Component | Purpose | Connection |
|---|---|---|
| Seeed Studio XIAO ESP32-S3 Sense | Captures photos and sends them over Wi-Fi | Attach the Sense camera module to the XIAO |
| Seeed Studio Expansion Base for XIAO | Displays riddles on the built-in 128 × 64 OLED | I²C on D4 (SDA) and D5 (SCL) |
| Grove Light Sensor | Measures ambient light | Analog Grove connector on A0/D0 |
| USB-C data cable | Powers the board and uploads firmware | Connect the XIAO to your computer |

The sketch also supports the expansion board’s passive buzzer on D3 and the XIAO’s onboard LED on GPIO21.

### 1. Configure the Arduino IDE

1. Install Arduino IDE 2.x.
2. Open Boards Manager and install esp32 by Espressif Systems.
3. Open Library Manager and install U8g2 and ArduinoJson. U8g2 provides the U8x8lib.h display driver.
4. Open firmware/device/device.ino.
5. Under Tools, select XIAO_ESP32S3 as the board and choose its USB port.
6. Set PSRAM to OPI PSRAM and USB CDC On Boot to Enabled.

### 2. Configure Wi-Fi and AWS

In device.ino, set WIFI_SSID and WIFI_PASSWORD to the credentials for a 2.4 GHz Wi-Fi network with internet access. The device also needs to synchronize its clock before it can verify the AWS HTTPS certificate.

Copy aws_device.h.example to aws_device.h in the same folder as the sketch.

#pragma once
#define QUEST_DEVICE_URL "https://YOUR_API_ID.execute-api.us-east-2.amazonaws.com/device"
#define QUEST_DEVICE_TOKEN "YOUR_CAMERA_TOKEN"

To find both values, open AWS CloudFormation → object-quest → Outputs in us-east-2.

- QUEST_DEVICE_URL — Copy the full URL from the Camera output, including /device.
- QUEST_DEVICE_TOKEN — Open the secret referenced by CameraTokenSecret in AWS Secrets Manager and select Retrieve secret value.

Keep aws_device.h private. Git ignores this file. Remove your Wi-Fi credentials from device.ino before committing any changes.

### 3. Upload and test

1. Click Upload in Arduino IDE.
2. Open Serial Monitor at 115200 baud. Confirm that the camera initializes and Wi-Fi connects.
3. Open the dashboard, start a round, select a target, and click Generate riddle.
4. Check that the clue appears on the OLED. The ESP32 follows the most recently created round, so start a fresh round before playing.
5. Hold the guessed object in front of the camera. Once the dashboard registers the guess, click Check answer. The game checks the five most recent frames for that round

## Architecture Overview

The [current deployment](deploy/README.md) serves the React dashboard from a private S3 bucket through CloudFront. CloudFront forwards `/api/*` requests to API Gateway, which invokes Lambda. The diagrams below show the original course deployment, where EC2 and Nginx served the dashboard.

### How a round works

When the game master requests a clue, Amazon Bedrock generates a riddle for the ESP32 to display. When the player holds up an object, Amazon Rekognition labels the camera image so the game can check the guess.

<img width="853" height="571" alt="Object Quest overview showing how the web dashboard and ESP32 interact with AWS services during a round" src="https://github.com/user-attachments/assets/70c36419-e393-4b83-93ef-d73fc6fcc806" />

### AWS network topology

The topology traces requests from the browser and ESP32 through API Gateway to Lambda. It shows which functions connect to the private MySQL database and how VPC endpoints provide access to Bedrock, Rekognition, and S3.

<img width="739" height="783" alt="AWS network topology showing the frontend, API Gateway, Lambda functions, private RDS database, and VPC endpoints" src="https://github.com/user-attachments/assets/35b96659-4e22-4f63-ba13-ef92b71472ae" />

### Course deployment details

**Rounds and riddles.** The React app calls API Gateway through the Nginx proxy. Lambda creates rounds and reads their history in RDS MySQL. For a new clue, the riddle Lambda calls Amazon Bedrock's Nova Lite model, then saves the clue and its hint number in MySQL. On the ESP32's next update, the device Lambda returns the latest clue from the most recently created round as OLED text.

**Photos and guesses.** The ESP32 sends JPEGs through the course relay to API Gateway. The device Lambda uses Amazon Rekognition to label each photo and saves it to S3 under the matching object folder, or under `unrecognized/`. The photo Lambda returns temporary S3 links for the dashboard. The answer-check Lambda reads the saved target and compares it with the folder names of the latest five photos. The result appears in the dashboard's activity feed for the open round.

**AWS networking.** The round, riddle, and device Lambdas connect to private RDS over MySQL on port 3306. The VPC has interface endpoints for Bedrock Runtime and Rekognition and a gateway endpoint for S3. The photo-listing and answer-check Lambdas run outside the project VPC. I used CloudWatch to trace the Lambda calls and diagnose timeouts.

[Open the architecture diagram in Lucidchart](https://lucid.app/lucidchart/4ec67ac3-07fc-467f-821d-025b63664855/edit?page=Hb0TqWp-_xzl)

## Run the web app

From the repository root, with Node.js 22.12 or newer and pnpm installed, run:

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. The dev server forwards `/api/*` to the project endpoints in [`vite.config.js`](frontend/vite.config.js). Those AWS endpoints need to be reachable.

The EC2 deployment uses Docker. From the repository root, build and run the same Nginx image locally:

```sh
docker build -t object-quest-frontend ./frontend
docker run --rm -p 8080:80 object-quest-frontend
```

Open [localhost:8080](http://localhost:8080). Nginx serves the built React app and proxies its API calls using [`nginx.conf`](frontend/nginx.conf).

## Project files

- [`frontend/`](frontend/) contains the React dashboard, Vite proxy, and Docker build.
- [`backend/`](backend/) contains the Lambda source for round creation and device ingestion. The frontend proxy configuration lists the other deployed Lambda routes.
- [`firmware/device/device.ino`](firmware/device/device.ino) contains the ESP32 firmware for the camera, Wi-Fi connection, and OLED.
