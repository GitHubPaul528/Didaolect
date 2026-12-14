简体中文 | [English](./README.en.md)

# Didaolect（地道）

粤语与闽南语歌曲逐字发音索引。每句歌词同时对照呈现**原词、标准注音（粤拼 Jyutping / 台罗 Tâi-lô）与普通话近音**，面向想快速上手跟唱方言歌曲的读者，以及共同维护曲库的协作者。

## 核心特性

- **逐字三行对齐**：歌词、标准注音、普通话近音按字词独立成组，自动换行不断字，桌面双栏、移动端单视图流畅阅读。
- **灵活检索与阅读偏好**：支持按歌名/歌手检索（含常见繁简兼容）、按语言与歌手筛选、字号三档缩放与注音/近音显示开关。
- **一歌一文件曲库**：每首歌独立存放于 `data/songs/<song-id>.json`，多人并行加歌或改词互不冲突。
- **纯静态零后端架构**：构建期自动校验曲库、剥离内部审校记录，并导出完整静态站点到 `dist/`（含轻量目录索引与按需加载的单曲 JSON），可直接由 Nginx 静态目录托管，无需数据库或 Node 常驻进程。
- **自动化质检门禁**：提供本地一键校验与 GitHub Actions CI，推送即自动检查 JSON 结构、全局 ID 唯一性、封面路径、TypeScript、ESLint、测试与静态构建。

## 本地开发与校验

要求 Node.js `>= 22.13.0`。

```bash
# 安装依赖
npm ci

# 启动本地开发预览（自动校验曲库并生成公开静态分片）
npm run dev

# 一键执行全量本地质检（曲库校验 + 类型检查 + Lint + 测试 + 纯静态构建）
npm run check

# 本地预览纯静态 dist/ 构建产物
npm run start -- --hostname 127.0.0.1 --port 3000
```

## 项目与数据目录

```text
data/songs/<id>.json      # 权威曲库源码（一歌一文件）
public/covers/            # 歌曲专辑封面图片
public/catalog/           # 构建期生成的公开分片（Git 忽略，自动生成）
dist/                     # 最终纯静态部署产物（含 index.html 与 catalog/）
scripts/                  # 曲库校验、静态分片构建、本地审校 CLI 与静态预览服务
app/                      # React / Next.js 前端页面与阅读组件
lib/                      # 检索、选歌与偏好校验逻辑
tests/                    # Node 自动化回归测试
```

## 自建服务器 Nginx 纯静态部署

本项目构建产物为 **100% 纯静态文件**，不需要在服务器运行 Node 守护进程或配置数据库。曲库数据随构建自动生成在 `dist/catalog/` 目录中，由 Nginx 直接作为静态 JSON 提供访问。

### 1. 服务器拉取并构建

```bash
git pull --ff-only origin main && npm ci && npm run build
```

构建完成后，检查 `dist/index.html` 与 `dist/catalog/index.json` 已更新即可，无需重启 Nginx。

### 2. Nginx 参考配置

```nginx
server {
    listen 80;
    server_name your-domain.example.com;

    root /path/to/Didaolect/dist;
    index index.html;

    # 入口页与曲库目录索引禁用强缓存，确保新歌发布后立刻生效
    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location = /catalog/index.json {
        add_header Cache-Control "no-cache";
    }

    # 静态资源与单曲 JSON 可按需缓存
    location /_next/static/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

## 共创与维护

- **AI 对话式加歌（推荐）**：仓库内置标准化 Agent 入库工作流 [`workflows/add-song/SKILL.md`](./workflows/add-song/SKILL.md) 与生成器 `npm run new:song`。协作者拉取仓库后，直接对自己的 AI 助手说「帮我加一首《歌名》- 歌手」，即可按规范自动查重、提示补齐歌词/封面、生成逐字注音并通过 `npm run check` 校验。
- 详细加歌模板、手动审校 CLI 及歌词版权红线，请参阅 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 内容与版权边界

本项目不自动抓取网络上的受版权保护完整歌词。公开来源链接用于核对歌曲版本与校对片段；完整逐句标注须使用协作者提供或已获授权的文本，并在曲目元数据中如实记录版本来源与文本可用依据。

## 许可证

本项目基于 [MIT License](./LICENSE) 开源。
