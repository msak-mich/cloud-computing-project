# Object Quest

Object Quest is an AWS-backed guessing game I built for SI 673. The game master uses a web app to pick a household object. The player reads a riddle on an ESP32's OLED display and holds up an object to the ESP32 camera to guess.

## Play a round

1. Start a round and pick a coffee mug, key, phone, remote control, wallet, or watch.
2. Request a clue. The player reads it on the OLED, and the game master can request up to three clues per round.
3. Hold the guessed object up to the camera. Once it appears in the dashboard, click **Check answer**. The check looks at the five newest camera photos and reports a win if any was classified as the target.

The dashboard shows the camera feed and the result of each check. The round history lets the game master reopen a round and read its saved clues.

## How it works

**Rounds and riddles.** The React app calls API Gateway through the Nginx proxy. Lambda creates rounds and reads their history in RDS MySQL. For a new clue, the riddle Lambda calls Amazon Bedrock's Nova Lite model, then saves the clue and its hint number in MySQL. On the ESP32's next update, the device Lambda returns the latest clue from the most recently created round as OLED text.

**Photos and guesses.** The ESP32 sends JPEGs through the course relay to API Gateway. The device Lambda uses Amazon Rekognition to label each photo and saves it to S3 under the matching object folder, or under `unrecognized/`. The photo Lambda returns temporary S3 links for the dashboard. The answer-check Lambda reads the saved target and compares it with the folder names of the latest five photos. The result appears in the dashboard's activity feed for the open round.

**AWS networking.** The round, riddle, and device Lambdas connect to private RDS over MySQL on port 3306. The VPC has interface endpoints for Bedrock Runtime and Rekognition and a gateway endpoint for S3. The photo-listing and answer-check Lambdas run outside the project VPC. I used CloudWatch to trace the Lambda calls and diagnose timeouts.

[View the architecture diagram](https://lucid.app/lucidchart/4ec67ac3-07fc-467f-821d-025b63664855/edit?page=Hb0TqWp-_xzl)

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
