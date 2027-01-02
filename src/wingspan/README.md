# Wingspan

The unlisted /wingspan/ page uses Astro for the client and PHP 8.2 for room state, move validation and scoring. Run npm run build, then php tests/wingspan.php. Serve dist with php -S 127.0.0.1:4178 -t dist and open the page in separate profiles. The Astro development server cannot run the room API. Where Playwright and Chrome are installed, node tests/wingspan-browser.cjs exercises two seats at desktop and mobile sizes. Set SHOTS to an existing directory to capture the screens.

Publish dist/wingspan and the hashed assets referenced by its index.html together. PHP needs to create .wingspan-rooms beside the document root. Room IDs are invitations. Private seat tokens stay in browser storage. Room files expire after 48 hours without a change and are reclaimed on new room creation.

The supplied rulebook provides the mat reference, hawk, table and paper artwork. Run `node scripts/wingspan-landscape.mjs` to regenerate the painted landscapes at both pixel densities. The board labels and SVG pieces are in `mat.ts`. Wingsearch provides the data, icons, and bird artwork. Keep credits.json with the images. The catalog uses the first base card ID with the same timing and text to identify each shared power. IDs in match reference bonus cards. Default play includes the 170 base birds, 10 Swift Start birds, 26 multiplayer bonuses and eight paired goal tiles.

The optional packs add their birds to the standard mat. They use printed card text and manual table controls where the engine lacks a dedicated handler. These controls assume trusted players. Expansion-specific boards and modes are outside this ruleset. The supplied Backyard Birder tiers overlap at six birds. The scorer awards the higher tier at six.
