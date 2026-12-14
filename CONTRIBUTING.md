# Didaolect 共创与加歌指南

欢迎一起共建 **Didaolect（地道）** 曲库！本仓库采用 **「一歌一文件 + 标准近音映射表 + AI 对话式入库 + 自动质检」**，让你几乎不用手写 JSON，几分钟就能准确加上一首新歌。

---

## 一、最快方式：用 AI 助手对话加歌（推荐）

只要你的电脑拉取了本仓库，用任意 AI 编程助手（**Antigravity、Claude Code、Codex、Cursor、GitHub Copilot** 等）打开项目目录，**直接发一句话就能加歌**：

### 第 1 步：拉取最新代码
```bash
git clone https://github.com/GitHubPaul528/Didaolect.git
cd Didaolect
npm ci
```
（以后每次加歌前先跑一次 `git pull` 即可。）

### 第 2 步：对你的 AI 助手说一句话（可直接复制）
```text
请按 workflows/add-song/SKILL.md 帮我加一首陈奕迅的《浮夸》
```
如果你手里已经有歌词和封面图，也可以一次发给它：
```text
请按 workflows/add-song/SKILL.md 帮我加一首陈奕迅的《浮夸》，封面在 ~/Desktop/fukua.jpg，歌词如下：
（粘贴歌词）
```

### 第 3 步：什么时候需要你人工辅助？
只给歌手和歌名即可。Agent 会先查重，再主动上网分别查找缺少的歌词和封面，核对版本和可用依据。两项都查完后，Agent 会说明查找结果，一次性只请你补充仍缺的材料。
1. **查不到合规歌词时**：把完整歌词文本直接粘贴给 AI 即可。
2. **找不到专辑封面时**：把一张封面图发给 AI 或手动放进 `public/covers/<歌曲ID>.jpg`。

**其余全部由自动化机制完成**：
- 自动查重，防止重复收录；
- 自动逐字标注粤拼（Jyutping）或台罗（Tâi-lô）；
- 自动查询 [`data/near-map.json`](./data/near-map.json) 填入全站统一的普通话近音（普通话无相近汉字时自动用最接近的拼音拼写）；
- 自动将拆分出的字词回拼并与原始歌词逐行比对，**杜绝漏字、多字或错位**；
- 自动调用 `npm run new:song` 生成全局唯一稳定的行/字词 ID；
- 自动运行 `npm run check`（校验粤拼/台罗合法音节与入声调号、封面存在性、测试与纯静态构建）。

### 第 4 步：抽查绿灯后推送上线
AI 跑完 `npm run check` 后会在终端打印前 3 行三行对照预览。你确认没问题（也可以跑 `npm run dev` 在浏览器看一眼），直接推送即可：

```bash
git add data/songs/<歌曲ID>.json public/covers/<歌曲ID>.jpg
git commit -m "feat(catalog): add <歌曲ID> / 新增《<歌名>》"
git push origin main
```

> **关于权限**：当前核心共创成员拥有同等写权限，可直接推送到 `main`，由 GitHub Actions CI 自动兜底质检；确认 Actions 绿灯后即可通知运维更新线上站点。

---

## 二、标准近音映射表（`data/near-map.json`）

为了保证几百首歌里同一个粤拼/台罗音节的普通话近音**统一且贴切**，仓库内置了 [`data/near-map.json`](./data/near-map.json)（已覆盖 420+ 常用粤闽音节）：
- 优先使用无歧义的常见普通话单音字（避开 `行、乐、重、长` 等高频多音字）；
- 普通话没有接近汉字的音节（如粤语 `ng`、`m`、闽南语入声等），直接用最接近听感的拼音拼写；
- 如果你在听原唱时觉得表里某个音节的近音可以更准，直接改 `data/near-map.json` 对应那一行，后续所有新歌都会自动受益。

---

## 三、手动使用生成器（不依赖 AI 时）

如果你想自己整理草稿，只需写一个紧凑 JSON（**不用手写任何 `line.id` / `token.id`，也不用逐字手填 `near`**）：

```json
{
  "id": "my-new-song",
  "title": "示例歌曲",
  "initial": "S",
  "artist": "歌手名",
  "aliases": ["常用繁体或别名"],
  "language": "粤语",
  "version": "官方录音室版",
  "album": "专辑名",
  "cover": "/covers/my-new-song.jpg",
  "year": 2024,
  "source": "版本核对来源",
  "url": "https://example.com/reference",
  "note": "本曲读音与版本备注。",
  "textPermission": "用户提供",
  "sourceText": "歌詞",
  "lines": [
    {
      "singer": "男",
      "tokens": [
        ["歌", "go1"],
        ["詞", "ci4"]
      ]
    }
  ]
}
```

然后放入封面 `public/covers/my-new-song.jpg`，运行：

```bash
npm run new:song -- /tmp/my-new-song-draft.json
npm run check
```

生成器会自动查表补齐 `near`、校验音节与原词回拼、生成 `data/songs/my-new-song.json`。

---

## 四、修改既有歌曲与审校 CLI

- **小幅修正**：直接编辑对应的 `data/songs/<id>.json`，保持既有 `line.id` 与 `token.id` 不变，运行 `npm run check` 验证后提交。
- **批量应用网页导出的纠错 JSON**：
  ```bash
  node scripts/editorial.mjs preview Didaolect-待审校.json
  node scripts/editorial.mjs apply Didaolect-待审校.json --reviewer 你的署名
  node scripts/editorial.mjs publish <song-id>
  ```

---

## 五、内容与版权红线

1. 不自动抓取或批量搬运网络受版权保护的完整歌词；公开链接仅用于核对版本与校对短片段。
2. 完整歌词应使用协作者提供或已获授权的文本，并在 `editorial.textPermission` 如实标注来源。
3. 未人工听原唱完整核对前，保持 `editorial.status: "legacy-unreviewed"`，不伪造审校记录。
4. 提交前确保不含本机绝对路径或临时备份文件（`data/editorial-backups/` 已在 `.gitignore` 中忽略）。
