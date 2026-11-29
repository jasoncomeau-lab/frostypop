# Frosty Pop Studio

A casual ice pop making game for iPhone and Android, played in the browser and installable to the home screen.

Pick a mould, pour up to four flavour layers, add a stick, freeze it, wipe the frost off the freezer door, then decorate with coatings, toppings, faces and stickers. Serve customers at the Order Counter for stars and coins, and spend coins in the Unlock Shop. There are no ads, no accounts and no real-money purchases, and it works offline.

## Play it on an iPhone

1. Open the game's GitHub Pages address in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the new icon. After the first visit it works offline, and progress is saved on the phone.

Play from the home screen icon rather than a Safari tab: iPhones can clear a website's saved data after a few weeks unused, but not a home screen app's.

## Seasons

The phone's date switches seasonal events on and off, so they work offline too. Event items can only be got while the event is on, and they are kept forever. Nothing is lost for missing a day, and there is still no real money.

| Event | Dates | What's in it |
| --- | --- | --- |
| Christmas | 1 Dec – 6 Jan | Advent calendar (a door a day until the 24th; missed doors open late), Christmas shop tab, holiday orders (+10 coins), Santa-hatted customers, Santa himself on 24–25 Dec |
| Birthday week | 5 – 11 Dec | A gift box that opens on 8 Dec (100 coins, Birthday Cake flavour, confetti, a crown, a party scene), party orders (+10 coins) |

To see a season early: Settings → tap the version line five times → **Preview a date**. Anything opened while previewing is kept.

Events are defined in `src/engine/events.ts` and their items in `src/engine/items.ts`.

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
