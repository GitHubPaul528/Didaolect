# Changelog / 更新日志

All notable changes to Didaolect will be documented in this file.

## [Unreleased]

- Rebrand project to **Didaolect** (地道方言发音索引) across UI, package metadata, deployment docs, and templates while preserving existing localStorage compatibility. / 将项目品牌统一更名为 **Didaolect（地道）**，同步更新页面、配置、部署与共创文档（保留既有浏览器本地存储兼容）。
- Add bilingual `README.md` / `README.en.md` with self-hosted Nginx pure static deployment guide, `CONTRIBUTING.md` co-creation handbook, GitHub Issue/PR templates, and MIT `LICENSE`. / 新增双语 README（含自建服务器 Nginx 纯静态部署指南）、`CONTRIBUTING.md` 共创手册、GitHub Issue/PR 模板及 MIT `LICENSE`。
- Add full-catalog schema, ID uniqueness, and cover path-boundary validator (`npm run check:catalog`), unified `npm run check` gate, and GitHub Actions CI workflow. / 新增全库结构、全局 ID 唯一性与封面路径边界校验（`npm run check:catalog`）、统一 `npm run check` 门禁及 GitHub Actions CI 工作流。
- Split monolithic `data/songs.json` into per-song files under `data/songs/<id>.json` for conflict-free multi-contributor editing. / 将单文件 `data/songs.json` 拆分为 `data/songs/<id>.json` 一歌一文件结构，避免多人共创合并冲突。
- Add build-time public catalog projection (`scripts/build-catalog.mjs`) outputting lightweight `/catalog/index.json` and on-demand `/catalog/songs/<id>.json` while stripping internal editorial evidence and history. / 新增构建期公开曲库投影，按需加载单曲 JSON 并剥离内部审校依据与历史。
- Switch production build to pure static export in `dist/` (`dist/index.html` + static assets) for zero-daemon Nginx hosting. / 切换生产构建为纯静态 `dist/` 导出，可直接由 Nginx 静态目录托管，无需 Node 常驻进程。
- Harden local editorial CLI with strict token field allowlist, atomic batch writes, exclusive lockfile protection, pre-write backups, and six-field publication evidence verification. / 加固本地审校 CLI：增加字段白名单、原子批次写入、排他锁保护、写前备份及六项发布依据校验。
- Add isolated temporary-catalog CLI test suite covering preview, apply, publish idempotency, and concurrent write safety. / 新增隔离临时曲库的 CLI 回归测试集，覆盖预览、应用、幂等发布与并发写入保护。
- Isolate local workflow docs and editorial backup/lock artifacts in `.gitignore`. / 在 `.gitignore` 中隔离本地协作文档及审校备份、临时锁文件。
