# Changelog / 更新日志

All notable changes to Didaolect will be documented in this file.

## [Unreleased]

## [v0.1.1] - 2026-12-14

### Release Highlights / 版本亮点

本版本重点打通「**AI 一句话加歌 + 自动近音映射 + 硬规则质检**」的共创闭环：协作者拉取仓库后，只需在查不到合规歌词或封面时手动补充，其余逐字注音校验、全站统一近音填充、原歌词回拼防漏字与 ID 生成均由脚本自动完成，并同步美化了双语 README 与共创加歌手册。

This release completes the end-to-end **AI-assisted song onboarding** loop: contributors only step in when authorized lyrics or cover art cannot be found, while standardized near-sound lookup (`data/near-map.json`), Jyutping/Tâi-lô syllable validation, source-text round-trip checks, and deterministic ID generation run automatically.

### ✨ Highlights / 新增
- **AI-assisted song onboarding workflow**: Add `workflows/add-song/SKILL.md`, repo-level `.github/copilot-instructions.md`, and deterministic `scripts/new-song.mjs` (`npm run new:song`) supporting compact 2-tuple `[text, phonetic]` drafts with 3-row terminal previews. / **AI 对话式加歌工作流**：新增标准化 Agent 操作手册、仓库级指引与 `npm run new:song` 生成器，支持极简二元组草稿并输出三行对照预览。
- **Standardized near-sound dictionary (`data/near-map.json`)**: Curate 420+ high-frequency Cantonese & Hokkien syllables for automatic `near` filling across songs, falling back to closest Mandarin-friendly pinyin spelling when no close Mandarin character exists, plus polyphone and false-friend warnings. / **标准近音映射表**：内置 420+ 高频粤闽音节映射，新歌自动查表填近音、无相近汉字自动拼音拼写，并提示多音字与照抄原字风险。
- **Strict phonetic & alignment gates**: Add `scripts/validation/phonetics.mjs` enforcing LSHK Jyutping & MOE Tâi-lô syllable/entering-tone rules, 1-Han-character-per-token granularity, and `sourceText` round-trip verification against original lyrics (29/29 automated tests passing). / **注音与对齐硬门禁**：强制校验粤拼/台罗声韵调与入声规则、一字一音节粒度锁及 `sourceText` 原歌词回拼防漏字（29/29 自动化测试通过）。

### 🛠 Improvements / 优化
- **Polished project & contributor docs**: Refresh `README.md`, `README.en.md`, `CONTRIBUTING.md`, and in-app `ReadingHelp` with badges, visual three-row alignment preview, copy-paste AI onboarding prompts, and pinyin near-sound guidance. / **文档与阅读说明升级**：美化双语 README 与协作者加歌指南，加入状态徽章、三行对齐预览与近音拼音拼写说明。

## [v0.1.0] - 2026-12-14

### Release Highlights / 版本亮点

**Didaolect（地道）** 首个公开协作基础版本正式就绪：将原有单文件曲库重构为面向多人共创的「一歌一文件」架构，并升级为 100% 纯静态 `dist/` 构建产物（可直接交由自建服务器 Nginx 静态目录托管，无需数据库与 Node 常驻服务），同时配齐自动化曲库校验、GitHub Actions CI、双语文档与共创指南。

The inaugural public-ready foundation release of **Didaolect** transforms the single-file catalog into a conflict-free one-file-per-song architecture with pure static `dist/` export for zero-daemon Nginx hosting, backed by full-catalog schema validation, GitHub Actions CI, bilingual docs, and contributor guidelines.

### ✨ Highlights / 新增
- **One-file-per-song catalog & on-demand static shards**: Split songs into `data/songs/<id>.json` and generate lightweight `/catalog/index.json` plus per-song `/catalog/songs/<id>.json` at build time while stripping internal editorial evidence and history. / **一歌一文件曲库与按需静态分片**：拆分为 `data/songs/<id>.json`，构建期自动生成轻量目录索引与按需加载的单曲 JSON，并自动剥离内部审校依据与历史。
- **Pure static `dist/` export for Nginx**: Switch production build to static Next.js export synced into `dist/` (`dist/index.html` + static assets & JSON shards), matching zero-daemon self-hosted Nginx workflows. / **纯静态 `dist/` 导出**：切换生产构建为纯静态输出至 `dist/`，支持自建服务器 Nginx 直接托管，无需数据库或 Node 守护进程。
- **Automated catalog validation & GitHub Actions CI**: Add `npm run check:catalog`, unified `npm run check`, and CI checks covering schema, slug/filename consistency, global ID uniqueness, cover path boundaries, types, lint, tests, and static build integrity. / **全库自动质检与 CI**：新增曲库结构、全局 ID 唯一性与封面路径边界校验，提供 `npm run check` 一键门禁与 GitHub Actions 自动检查。
- **Open-source co-creation & deployment docs**: Add bilingual `README.md` / `README.en.md` (with Nginx deployment instructions), `CONTRIBUTING.md`, GitHub Issue/PR templates, and MIT `LICENSE`. / **开源共创与部署文档**：补全双语 README（含 Nginx 部署指南）、共创手册、Issue/PR 模板及 MIT 许可证。

### 🛠 Improvements / 优化
- **Rebrand to Didaolect（地道）**: Unify UI brand header, page title metadata, package config, exported correction filename, and documentation while maintaining backward compatibility for existing browser `localStorage` preferences. / **品牌升级为 Didaolect（地道）**：统一界面、配置、导出文件名与文档，同时向后兼容既有浏览器本地存储偏好。
- **Hardened local editorial CLI**: Enforce strict token field allowlist, atomic batch writes, exclusive lockfile safety, per-song pre-write backups, and six-field publication evidence verification. / **加固本地审校 CLI**：严格字段白名单、原子批次写入、排他写锁、按歌写前备份及六项发布依据校验。
