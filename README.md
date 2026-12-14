<div align="center">

# 道 · Didaolect（地道）

**粤语与闽南语歌曲逐字发音索引**

*让普通话母语者也能唱出地道的粤语与闽南语韵味*

[![CI](https://github.com/GitHubPaul528/Didaolect/actions/workflows/ci.yml/badge.svg)](https://github.com/GitHubPaul528/Didaolect/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node-%E2%89%A522.13-184c43)
![Deploy](https://img.shields.io/badge/Deploy-Pure%20Static%20dist%2F-dd6b3b)
![License](https://img.shields.io/badge/License-MIT-587169)

简体中文 · [English](./README.en.md) · [共创加歌指南](./CONTRIBUTING.md) · [更新日志](./CHANGELOG.md)

</div>

---

## 阅读效果一览

每列对应一个字，从上到下依次是**原词、标准注音、普通话近音**。页面换行时，三行内容会跟着同一个字一起移动。

### 粤语 · 叶丽仪《上海滩》

| 原词 | 浪 | 奔 | 浪 | 流 |
| :--- | :---: | :---: | :---: | :---: |
| 粤拼 | long6 | ban1 | long6 | lau4 |
| 近音 | 郎 | 奔 | 郎 | 流 |

### 台语 · 叶启田《爱拼才会赢》

| 原词 | 爱 | 拼 | 才 | 会 | 赢 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| 台罗 | ai3 | piann3 | tsiah4 | e7 | iann5 |
| 近音 | 爱 | 边 | 家 | 诶 | 呀 |

---

## 核心特性

| 维度 | 能力说明 |
|---|---|
| **逐字三行对齐** | 歌词、标准注音、普通话近音原子绑定，支持字号三档调节与注音/近音独立开关 |
| **一歌一文件曲库** | 每首歌独立保存为 `data/songs/<id>.json`，多人同时加歌或改词零合并冲突 |
| **AI 一句话加歌** | 内置 Agent 工作流与标准近音映射表（`data/near-map.json`），对话即可加歌、自动查表填近音、自动生成全局唯一 ID |
| **四层自动质检** | 强制校验粤拼/台罗声韵调与入声规则、一字一音节粒度锁、原歌词回拼防漏字、封面路径与构建边界 |
| **纯静态零后端** | `npm run build` 自动剥离内部审校记录并导出纯静态 `dist/`（轻量目录索引 + 按需加载单曲 JSON），Nginx 直接托管 |

---

## 协作者如何加歌？（AI 对话即入库）

拉取仓库后，用任意 AI 编程助手（Antigravity、Claude Code、Codex、Cursor、GitHub Copilot 等）打开本项目，直接对话即可：

> 「帮我加一首陈奕迅的《浮夸》」

- **只需人工协助 2 件事**：当 AI 查不到合规歌词或找不到专辑封面时，把歌词文本贴给它、把封面图放进 `public/covers/`。
- **其余全自动完成**：查重 → 粤拼/台罗逐字标注 → 查 `data/near-map.json` 自动填近音（无对应汉字自动拼音拼写）→ 原歌词回拼防漏字 → `npm run check` 全量质检。

完整步骤、复制即用的对话模板与手动加歌格式，请直接阅读 **[CONTRIBUTING.md（共创与加歌指南）](./CONTRIBUTING.md)**。

---

## 本地开发与校验

要求 Node.js `>= 22.13.0`。

```bash
# 1. 安装依赖
npm ci

# 2. 启动本地开发预览（自动校验曲库并生成公开静态分片）
npm run dev

# 3. 一键全量质检（曲库与音节校验 + 类型检查 + Lint + 单元测试 + 纯静态构建）
npm run check

# 4. 本地预览纯静态 dist/ 构建产物
npm run start -- --hostname 127.0.0.1 --port 3000
```

---

## 目录结构

```text
data/songs/<id>.json         # 权威曲库源码（一歌一文件）
data/near-map.json           # 标准粤拼/台罗无调音节 -> 普通话近音映射表
public/covers/               # 专辑封面图片
workflows/add-song/SKILL.md  # 面向协作者与 AI Agent 的标准化加歌手册
scripts/                     # 新歌生成器、注音与结构校验、静态分片构建、本地审校 CLI
dist/                        # 纯静态部署产物（含 index.html 与 catalog/ 静态曲库）
```

---

## 自建服务器 Nginx 纯静态部署

本项目构建产物为 **100% 纯静态文件**，不需要数据库，也不需要在服务器常驻 Node 进程。

### 服务器拉取与构建

```bash
git pull --ff-only origin main && npm ci && npm run build
```

构建完成后，确认 `dist/index.html` 与 `dist/catalog/index.json` 已更新即可，**无需重启 Nginx**。

### Nginx 参考配置

```nginx
server {
    listen 80;
    server_name didaolect.yisa.art;

    root /path/to/Didaolect/dist;
    index index.html;

    # 入口页与曲库索引禁用强缓存，确保新歌合入后即时生效
    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location = /catalog/index.json {
        add_header Cache-Control "no-cache";
    }

    # 哈希静态资源可长期缓存
    location /_next/static/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

---

## 内容边界与许可证

- 本项目不自动抓取网络受版权保护的完整歌词；在线链接仅用于核对版本，完整标注须使用协作者提供或已获授权的文本。
- 基于 [MIT License](./LICENSE) 开源。
