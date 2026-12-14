<div align="center">

# Didaolect（地道）

**Character-aligned Cantonese & Hokkien lyric pronunciation index**

[![CI](https://github.com/GitHubPaul528/Didaolect/actions/workflows/ci.yml/badge.svg)](https://github.com/GitHubPaul528/Didaolect/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node-%E2%89%A522.13-184c43)
![Deploy](https://img.shields.io/badge/Deploy-Pure%20Static%20dist%2F-dd6b3b)
![License](https://img.shields.io/badge/License-MIT-587169)

[简体中文](./README.md) · English · [Contributing](./CONTRIBUTING.md) · [Changelog](./CHANGELOG.md)

</div>

---

## Highlights

- **Character-by-character three-row alignment**: Aligns original lyrics, standard romanization (Jyutping / Tâi-lô), and Mandarin near-sound hints (with pinyin fallback when no close Mandarin character exists).
- **One-file-per-song catalog**: Every song lives in `data/songs/<song-id>.json`, eliminating merge conflicts across contributors.
- **AI-assisted song onboarding**: Built-in Agent playbook (`workflows/add-song/SKILL.md`), standardized near-sound dictionary (`data/near-map.json`), and deterministic generator (`npm run new:song`) automate IDs, near-sound filling, source-text round-trip checks, and Jyutping/Tâi-lô syllable validation.
- **100% static zero-backend output**: `npm run build` strips internal editorial evidence and exports a pure static site to `dist/` (`dist/index.html` + `/catalog/index.json` + on-demand `/catalog/songs/<id>.json`) for direct Nginx hosting.

## Quick Start

Requires Node.js `>= 22.13.0`.

```bash
npm ci
npm run dev
npm run check
npm run start -- --hostname 127.0.0.1 --port 3000
```

## Self-Hosted Nginx Deployment

```bash
git pull --ff-only origin main && npm ci && npm run build
```

Point Nginx `root` directly to `dist/` with `Cache-Control: no-cache` on `/index.html` and `/catalog/index.json`. No database, Node daemon, or Nginx restart required.

## Contributing & License

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the AI-assisted song onboarding guide and manual templates. Released under the [MIT License](./LICENSE).
