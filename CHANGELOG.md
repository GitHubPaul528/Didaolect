# Changelog / 更新日志

All notable changes to VerseTongue will be documented in this file.

## [Unreleased]

- Harden local editorial CLI with strict token field allowlist, atomic batch writes, exclusive lockfile protection, pre-write backups, and six-field publication evidence verification. / 加固本地审校 CLI：增加字段白名单、原子批次写入、排他锁保护、写前备份及六项发布依据校验。
- Add isolated temporary-catalog CLI test suite covering preview, apply, publish idempotency, and concurrent write safety. / 新增隔离临时曲库的 CLI 回归测试集，覆盖预览、应用、幂等发布与并发写入保护。
- Isolate local workflow docs and editorial backup/lock artifacts in `.gitignore`. / 在 `.gitignore` 中隔离本地协作文档及审校备份、临时锁文件。
