[简体中文](./README.md) | English

# VerseTongue

A character-aligned pronunciation index for Cantonese and Hokkien songs. Each lyric line aligns **original lyrics, standard romanization (Jyutping / Tâi-lô), and Mandarin near-sound hints** in three rows, designed for learners and collaborative catalog maintainers.

## Highlights

- **Character-by-character three-row alignment**: Keeps lyrics, standard phonetics, and Mandarin hints grouped per token so lines wrap cleanly across desktop and mobile viewports.
- **Fast search & reading preferences**: Filter by language, artist, or title (with common Simplified/Traditional Chinese matching), adjust font scale, and toggle phonetic/hint rows.
- **One-file-per-song catalog**: Each song lives in `data/songs/<song-id>.json`, eliminating merge conflicts when multiple contributors add or edit songs.
- **100% static zero-backend output**: Build-time scripts validate the catalog, strip internal editorial evidence, and export a pure static site to `dist/` (lightweight catalog index + on-demand song JSON shards) ready for direct Nginx hosting without a database or Node daemon.
- **Automated quality gates**: Local `npm run check` and GitHub Actions CI validate JSON schema, global ID uniqueness, cover assets, TypeScript, ESLint, tests, and static build output on every push.

## Local Development & Verification

Requires Node.js `>= 22.13.0`.

```bash
# Install dependencies
npm ci

# Start local dev server (validates catalog and generates public shards)
npm run dev

# Run full verification gate (catalog validation + typecheck + lint + tests + static build)
npm run check

# Preview the pure static dist/ output locally
npm run start -- --hostname 127.0.0.1 --port 3000
```

## Self-Hosted Nginx Static Deployment

`npm run build` outputs a completely static bundle into `dist/` (including `dist/index.html`, `dist/catalog/index.json`, `dist/catalog/songs/<id>.json`, and `dist/covers/`).

On your server:

```bash
git pull --ff-only origin main && npm ci && npm run build
```

Point Nginx `root` directly to `dist/` with `Cache-Control: no-cache` on `/index.html` and `/catalog/index.json`. No Node runtime daemon, database, or Nginx restart is required.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to add a new song, correct phonetics, run validation, and follow content/copyright boundaries.

## License

Released under the [MIT License](./LICENSE).
