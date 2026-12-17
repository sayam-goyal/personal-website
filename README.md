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
