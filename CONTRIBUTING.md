# Didaolect 共创与维护指南

欢迎一起维护 Didaolect 曲库！本仓库采用 **一歌一文件（`data/songs/<id>.json`）+ 自动化校验** 的协作方式，让加歌、改词与部署尽可能简单、无冲突。

---

## 一、协作权限与提交流程

- **当前阶段（核心成员共创）**：协作者拥有同等写入权限，可直接向 `main` 分支推送新歌或纠错改动，无需等待人工审核。
- **自动安全网**：每次推送到 GitHub 后，GitHub Actions CI 会自动执行全量检查（JSON 格式、全局 ID 唯一性、封面存在性、TypeScript、Lint、测试与静态构建）。确认 CI 为绿灯后，即可通知运维在服务器拉取构建上线。
- **未来扩展**：当引入更多外部贡献者时，可在 GitHub 仓库设置中为 `main` 开启分支保护（要求通过 Pull Request + 审核合入），现有文件结构与 CI 无需任何改造。

---

## 二、推荐方式：用 AI 编程助手对话加歌（1 分钟上手）

本仓库内置了面向协作者与各类 AI Agent（Antigravity、Claude Code、Codex、Cursor、GitHub Copilot 等）的标准化新歌入库工作流：

- **操作规范**：[`workflows/add-song/SKILL.md`](./workflows/add-song/SKILL.md)
- **标准生成器**：`npm run new:song -- <草稿.json>`（`scripts/new-song.mjs`，自动生成全局唯一稳定的行/字词 ID，避免手写出错）

拉取仓库后，直接在你的 AI 编程助手中说：

> 「按 `workflows/add-song/SKILL.md` 帮我加一首陈奕迅的《浮夸》」

Agent 会自动完成：查重 → 核对专辑/年份/版本信息 → 如缺少合规歌词或封面则提示你补充 → 逐字生成粤拼/台罗与普通话近音 → 调用 `scripts/new-song.mjs` 生成 `data/songs/<id>.json` → 自动跑完 `npm run check` 质检。

---

## 三、手动新增一首新歌（5 分钟）

### 1. 准备封面图
将正方形或常见比例的专辑封面放入 `public/covers/`，命名建议与歌曲 ID 一致，例如：

```text
public/covers/my-new-song.jpg
```

支持 `.jpg`、`.jpeg`、`.png`、`.webp`、`.svg`。

### 2. 新建单曲 JSON 文件
在 `data/songs/` 下新建 `<song-id>.json`（**文件名必须与 JSON 里的 `id` 完全一致**，仅允许小写字母、数字和连字符 `-`）。

最小结构示例：

```json
{
  "id": "my-new-song",
  "title": "示例歌曲",
  "initial": "S",
  "artist": "歌手名",
  "aliases": ["常用繁体或别名"],
  "language": "粤语",
  "system": "粤拼 Jyutping",
  "version": "官方录音室版",
  "album": "专辑名",
  "cover": "/covers/my-new-song.jpg",
  "year": 2024,
  "source": "版本核对来源名称",
  "url": "https://example.com/reference-link",
  "note": "本曲读音与版本备注。",
  "editorial": {
    "status": "legacy-unreviewed",
    "versionConfirmed": false,
    "textPermission": "用户提供",
    "rulesVersion": "legacy-number-tones-v1",
    "reviewedAt": null,
    "reviewer": null,
    "reviewEvidence": null,
    "history": []
  },
  "lines": [
    {
      "id": "my-new-song-l01",
      "singer": "男",
      "tokens": [
        { "id": "my-new-song-l01-t01", "text": "歌", "phonetic": "go1", "near": "哥" },
        { "id": "my-new-song-l01-t02", "text": "词", "phonetic": "ci4", "near": "词" }
      ]
    }
  ]
}
```

**字段要点**：
- `initial`：歌名首字母大写 `A-Z`（用于左侧字母索引分组）。
- `language`：仅填 `"粤语"` 或 `"闽南语"`。
- `lines[].id` 与 `tokens[].id`：**全曲库唯一**，强烈建议以 `<song-id>-l01`、`<song-id>-l01-t01` 命名，避免和其他歌曲冲突；确定后不要随意改动已有 ID。
- `lines[].singer`：可选字段，仅在男女合唱时填写 `"男"`、`"女"` 或 `"合"`。
- 标点或空白占位可将 `phonetic` 与 `near` 设为空字符串 `""`，但 `text` 不能为空。
- `near`（普通话近音）优先用常见普通话汉字；若普通话没有发音接近的对应汉字，直接用最接近听感的拼音方式拼出（如 `ng`、`m`、`gei`、`kiang`），不要留空或硬凑怪字。

### 3. 本地校验与预览

```bash
# 一键检查新歌结构、ID 唯一性、封面路径与完整构建
npm run check

# 启动本地页面查看排版效果
npm run dev
```

全部通过后提交并推送到 `main`：

```bash
git add data/songs/my-new-song.json public/covers/my-new-song.jpg
git commit -m "feat(catalog): add <song-id> / 新增《示例歌曲》"
git push origin main
```

---

## 四、修改既有歌曲与审校 CLI

- **小幅修正**：直接编辑对应的 `data/songs/<id>.json`，保持既有 `line.id` 和 `token.id` 不变，运行 `npm run check` 验证后提交。
- **批量应用读者导出的纠错 JSON**：使用本地审校 CLI，自动完成原值比对、备份与历史记录：

```bash
# 1. 预览改动差异（只读，不修改曲库）
node scripts/editorial.mjs preview 纠错文件.json

# 2. 整批应用修改（自动在 data/editorial-backups/ 生成写前备份）
node scripts/editorial.mjs apply 纠错文件.json --reviewer 你的署名

# 3. 补齐全部审校依据后标记为已审校
node scripts/editorial.mjs publish <song-id>
```

---

## 五、内容与版权红线

1. 不自动复制或批量抓取网络受版权保护的完整歌词；在线链接仅用于核对发行版本与校对短片段。
2. 完整逐句标注应基于协作者自行提供或已获授权的文本，并在 `editorial.textPermission` 中如实记录来源依据。
3. 尚未核实的信息保持 `null` 或 `false`，不编造审校记录。
4. 提交中不要包含本机绝对路径、个人隐私信息或临时备份文件（`data/editorial-backups/` 已在 `.gitignore` 中忽略）。
