# Changelog / 更新日志

All notable changes to Didaolect will be documented in this file.

## [Unreleased]

- Add standardized Mandarin near-sound mapping table (`data/near-map.json`, 420+ Cantonese & Hokkien syllables) with automatic `near` filling, pinyin fallback, polyphone/false-friend warnings, and 3-row terminal preview in `scripts/new-song.mjs`. / 新增标准近音映射表（`data/near-map.json`，覆盖 420+ 高频粤闽音节），支持新歌生成时自动查表填近音、无相近汉字自动拼音拼写、多音字与反偷懒提示及终端三行对照抽检。
- Polish bilingual `README.md` / `README.en.md` and `CONTRIBUTING.md` with visual three-row preview, badges, and copy-paste AI song onboarding instructions for collaborators. / 优化双语 README 与 `CONTRIBUTING.md`，加入三行对齐示例、状态徽章与协作者对话式加歌实操指南。
- Clarify Mandarin near-sound (`near`) rule across Agent workflow, contributor guide, and reading help UI: use closest pinyin spelling when no matching Mandarin character exists. / 明确普通话近音（`near`）规范：对应普通话无相近汉字时直接用最接近听感的拼音拼写，同步更新至 Agent 工作流、共创指南与页面阅读说明。
- Enforce strict Jyutping/Tâi-lô syllable & entering-tone rules, 1-Han-character-per-token alignment checks, and optional `sourceText` round-trip verification in `scripts/validation/phonetics.mjs`, `validate-catalog.mjs`, and `new-song.mjs`. / 新增粤拼/台罗声韵调与入声规则硬校验、一字一音节粒度锁及 `sourceText` 原歌词回拼防漏字校验。
- Add standardized AI-assisted song onboarding workflow (`workflows/add-song/SKILL.md`), repo-level agent instructions (`.github/copilot-instructions.md`), and deterministic song generator CLI (`scripts/new-song.mjs` / `npm run new:song`) with unit tests. / 新增标准化 AI 对话式新歌入库工作流（`workflows/add-song/SKILL.md`）、仓库级 Agent 指引与标准单曲生成脚本（`npm run new:song`）及单元测试。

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
