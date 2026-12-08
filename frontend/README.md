# Object Quest

Click **Start a new round**, choose a secret object, and click **Start round** to save it in RDS. The round page lets you request up to three clues. **Change round** opens the RDS history. Resume loads round details, saved clues, and any linked photos.

## Run locally

Use Node.js 22.12+ and pnpm.

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite. It proxies `POST /api/rounds` to `create-rounds` with the selected object's name, then `POST /api/riddle` to `riddle-generator` with `targetId`, `roundId`, the next `hintNumber`, and the earlier `previousClues`.

## Production build

```sh
pnpm build
pnpm preview
```

For Docker on EC2, Nginx serves the React site and forwards `/api/rounds` and `/api/riddle` to Lambda through API Gateway.

```sh
docker build -t object-quest-frontend .
docker run --rm -p 8080:80 object-quest-frontend
```

## Object photos

The original six JPEGs in `public/objects/` came from a contact sheet made with ImageGen. The phone, wallet, and watch cards use individual ImageGen photos. Apple, banana, and book images support saved rounds.

### Prompt

> Use case: product-mockup. Create one perfectly aligned 3-column by 2-row 3:2 contact sheet of six realistic studio product photographs for an everyday-object guessing game. Each of the six equal square cells is a photo tile with its own uniform softly colored satin-paper background, no gutters, no borders. Keep each object entirely inside the center of its cell with at least 20% empty space around the object, well away from cell edges. Exact order, top row: left a glossy dusty cobalt-blue ceramic coffee mug with the handle on the right on a pale periwinkle backdrop; middle a vivid red apple with stem and small leaf on a pale pink backdrop; right one curved yellow banana on a warm pastel yellow backdrop. Bottom row: left a closed green clothbound hardback book with no title on a pale green backdrop; middle a simple black TV remote with buttons on a pale lilac-gray backdrop; right a single brushed silver metal house key with a circular head on a pale sky blue backdrop. Consistent bright key light from upper left, short soft contact shadows, clear silhouettes, clean modern design-catalog proportions, photographed slightly above eye level so each object is immediately recognizable at thumbnail size. No text, no labels, no branding, no people, no other objects. Precisely divide the image into six equal cells.


### Phone, wallet, and watch prompts

Use one square realistic studio catalog photo for each card, centered with 20% breathing room on softly colored satin paper. Use a soft bright key light from the upper left, a short contact shadow, and a slightly elevated camera angle. Show one item with no overlays, logos, people, or watermark.

- Phone. A dark smartphone lying face up at a slight diagonal with an inactive black screen on pale warm yellow.
- Wallet. A closed dark brown leather bifold wallet at a slight diagonal with stitched edges on pale warm rose.
- Watch. An unbranded analog wristwatch with a dark green leather strap laid nearly vertical on pale mint green.
