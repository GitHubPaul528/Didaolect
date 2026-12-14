# Didaolect Collaborator Agent Instructions

When a contributor asks you to add a new Cantonese or Hokkien song to this repository (e.g. "帮我加一首《歌名》- 歌手" / "Add <song> by <artist>"):

1. Read and follow `workflows/add-song/SKILL.md` end-to-end.
2. Never scrape or copy copyrighted full lyrics automatically; if authorized/public lyrics or a local cover image are missing, ask the contributor to supply them before generating the song file.
3. Always use `npm run new:song -- <draft.json>` (`scripts/new-song.mjs`) to generate `data/songs/<id>.json` with deterministic globally unique IDs.
4. Always run `npm run check` before handing off to verify catalog schema, cover assets, types, lint, tests, and pure static `dist/` export.
