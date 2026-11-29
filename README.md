# Frosty Pop Studio

A casual ice pop making game for iPhone and Android, played in the browser and installable to the home screen.

Pick a mould, pour up to four flavour layers, add a stick, freeze it, wipe the frost off the freezer door, then decorate with coatings, toppings, faces and stickers. Serve customers at the Order Counter for stars and coins, and spend coins in the Unlock Shop. There are no ads, no accounts and no real-money purchases, and it works offline.

## Play it on an iPhone

1. Open the game's GitHub Pages address in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the new icon. After the first visit it works offline, and progress is saved on the phone.

Play from the home screen icon rather than a Safari tab: iPhones can clear a website's saved data after a few weeks unused, but not a home screen app's.

## Develop

Needs Node 22.18 or later.

```sh
npm install
npm test          # game rules tests (node:test)
npm run typecheck # TypeScript
npm run build     # dist/ for GitHub Pages, dist-artifact/ for the single-file preview
```

Every push to `main` runs the tests and, if they pass, publishes `dist/` to GitHub Pages (`.github/workflows/pages.yml`).

## How it's built

| Path | What it holds |
| --- | --- |
| `src/engine/` | All game rules, with no drawing code: items and prices, mould shapes, the pop draft, scoring, orders, coins, saves, gallery |
| `src/app/` | Screens, canvas drawing, sounds and saving |
| `src/sw.template.js` | Offline cache; the build stamps a new version on each release |
| `public/` | App icon and install manifest |
| `test/` | Rules tests, including the spec's Berry Sunset check (90 points, 3 stars, 40 coins) |

Prices and items live in `src/engine/items.ts`; changing them is a data change.
