# Sayam Goyal

[Personal website](https://sayamgoyal.com) built with Astro, TypeScript, and CSS.

## Local development

Use Node.js 24 and run `npm ci` to install dependencies.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run format` | Format Astro, TypeScript, and CSS files |
| `npm run format:check` | Check formatting without changing files |
| `npm run build` | Check types and generate the static site in `dist/` |
| `npm run preview` | Serve the latest build locally |

## Editing the site

- Edit the bio, profile URLs, project links, and navigation settings in `src/config.ts`.
- Edit the research and project sections in `src/components/FeaturedResearch.astro` and `src/components/AutoBranch.astro`.
- Store still images in `src/assets/` and looping WebP previews in `public/replays/`. The preview behavior lives in `src/lib/gamePreviews.ts`.
- Add Markdown posts under `src/content/blog/`. Set `draft: true` to exclude a post from the generated pages and RSS. The `showWriting` setting controls navigation and homepage visibility only.

Local design studies in `design-previews/` are ignored by Git and excluded from the build.

## Private game

The unlisted game at `/splendor/` uses Astro for the interface and PHP 8.2 for turn validation and room storage. The build generates the server catalog from `src/splendor/data.ts`. Keep the PHP files in `public/splendor/` with the built page on a PHP-capable host.

Run `npm run build`, then `php tests/splendor.php` to check the rules. For multiplayer testing, serve the build with `php -S 127.0.0.1:8080 -t dist` and open `/splendor/` in separate browser profiles. Astro's dev and preview servers only serve static PHP source.

A room link allows nickname entry until the host starts. Seat credentials stay in the browser. Room files live in `.splendor-rooms/` beside the document root. The PHP process needs write access there. Rooms expire after 48 hours without a change. Creating new rooms clears expired files in the matching storage bucket.

With Playwright and its Chromium, Firefox and WebKit browsers available, run `node tests/splendor-motion.cjs` against the local PHP preview above. It measures visible token and card movement in a three-player room, checks the market refill, and tests reduced motion and the personal animation setting. Set `COMPAT=1` to repeat the test with newer browser APIs disabled.
