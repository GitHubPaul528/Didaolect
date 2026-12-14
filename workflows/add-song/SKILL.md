---
name: didaolect-add-song
description: >-
  Didaolect（地道）标准化新歌入库工作流。当协作者通过对话要求「加一首某歌手的某首歌」时，
  按本规范依次完成查重、核对歌曲信息、获取/补齐歌词与封面、生成粤拼/台罗逐字注音、
  调用 scripts/new-song.mjs 写入标准单曲 JSON 并执行 npm run check 全量质检。
---

# Didaolect 新歌辅助入库工作流（Agent 标准操作手册）

当协作者对你说「帮我加一首《歌名》- 歌手」或类似指令时，请严格按以下 6 步执行，**不要手写重复的 `line.id` / `token.id`，一律通过 `scripts/new-song.mjs` 生成标准单曲文件**。

---

## Step 1 · 查重与确定基本信息

1. 先检查 `data/songs/` 目录中是否已收录同名或同 ID 歌曲；若已存在，先向协作者确认是否要修改既有歌曲，**禁止静默覆盖**。
2. 根据协作者提供的**歌名**与**演唱者**，确定或联网核对以下元数据：
   - `id`：全小写英文/拼音连字符 slug（如 `floating-boast`、`k-song-king`），文件名将严格为 `data/songs/<id>.json`。
   - `title`：规范歌名（可补充 `aliases` 放常见繁简或别名）。
   - `initial`：歌名首字母大写 `A-Z`（用于左侧字母索引）。
   - `artist`：歌手名（组合或合唱保留完整署名）。
   - `language`：仅限 `"粤语"` 或 `"闽南语"`。
   - `album`、`year`（整数）、`version`（如 `"官方录音室版"`）。
   - `source` 与 `url`：用于核对发行版本的公开参考来源名称与 `https://` 链接。
   - 若某些信息查不到，**不要编造**，直接向协作者确认。

---

## Step 2 · 获取歌词（遵守版权红线，查不到则请协作者补充）

1. 如果协作者已经在对话中贴出了歌词文本，直接使用，并在草稿中设 `textPermission: "用户提供"`。
2. 如果协作者只给了歌名和歌手：
   - **版权红线**：不得自动抓取或搬运受版权保护网站上的完整歌词；公开链接仅用于核对歌名、版本与校对短片段。
   - 如果没有可用的公版/已授权完整歌词来源，**暂停入库并友好提示协作者**：「请把这首歌的完整歌词发给我（可直接粘贴文本），顺便确认文本来源（如用户提供 / 已获授权），拿到后我立刻帮你完成逐字注音入库。」

---

## Step 3 · 准备专辑封面（查不到则请协作者补充）

1. 检查 `public/covers/` 下是否已有该曲封面（推荐命名 `/covers/<id>.jpg`、`.png` 或 `.webp`）。
2. 如果仓库中还没有封面图：
   - 优先使用协作者提供的本地图片文件，复制到 `public/covers/<id>.<ext>`；
   - 若协作者未提供且无法获取合规可用封面，明确提示协作者补充一张封面图放到 `public/covers/<id>.jpg`（说明缺少封面时 `npm run check` 会拦截提示）。

---

## Step 4 · 逐字三行注音（核心质量要求）

将歌词按句拆分为 `lines`，每句按字词拆分为 `tokens`，每个 token 用紧凑三元组 `[text, phonetic, near]` 表示：

1. **粤语（`粤拼 Jyutping`）**：
   - 使用香港语言学学会标准粤拼，声调标数字 `1`–`6`（如 `["歌", "go1", "哥"]`、`["詞", "ci4", "词"]`）。
   - 结合本曲实际演唱读法（如白读/口语读音），并在 `note` 中简要注明。
2. **闽南语（`台罗 Tâi-lô`）**：
   - 采用台湾教育部台罗拼音**本调**数字 `1, 2, 3, 4, 5, 7, 8`（如 `["歡", "huann1", "欢"]`），并在 `note` 中提醒连读变调以实际演唱为准。
3. **普通话近音（`near`）**：
   - 仅作为入门跟唱辅助，力求贴近实际听感、简短易读。
   - **优先选用读音相近的常见普通话汉字；如果普通话中没有发音接近的对应汉字，不要硬凑误导性的生僻字，直接用最接近听感的拼音方式拼写出来**（例如 `ng`、`m`、`gei`、`sei`、`huan`、`kiang`、`bo` 等），不可留空。
4. **标点与英文词**：
   - 标点单独成 token，`phonetic` 与 `near` 填空字符串 `""`（例如 `[",", "", ""]`）。
   - 歌词中夹杂英文词时可整词作为一个 token，注音/近音按实际需要填写或留空。
5. **合唱角色**：
   - 若为男女合唱，在行对象上加 `"singer": "男"` / `"女"` / `"合"`；独唱省略 `singer`。
6. **诚实标注审校状态**：
   - 新入库歌曲的 `editorial.status` 一律保持 `"legacy-unreviewed"`，**不得自行伪造 `reviewed` 审校通过记录**。

---

## Step 5 · 调用 `scripts/new-song.mjs` 生成标准单曲文件

将整理好的紧凑草稿写入临时文件（例如 `/tmp/didaolect-draft.json`，**不要留在仓库内**）。强烈建议填入 `sourceText`（原始完整歌词按行换行），生成器会自动将拆分出的 `lines` 回拼并与原歌词逐行核对，确保零漏字、零错位，同时校验每个汉字的粤拼/台罗音节与入声调号：

```json
{
  "id": "example-song",
  "title": "示例歌曲",
  "initial": "S",
  "artist": "示例歌手",
  "aliases": ["示例別名"],
  "language": "粤语",
  "version": "官方录音室版",
  "album": "示例专辑",
  "cover": "/covers/example-song.jpg",
  "year": 2024,
  "source": "核对来源",
  "url": "https://example.com/song",
  "note": "本曲注音与版本说明。",
  "textPermission": "用户提供",
  "sourceText": "歌詞",
  "lines": [
    {
      "singer": "男",
      "tokens": [
        ["歌", "go1", "哥"],
        ["詞", "ci4", "词"]
      ]
    }
  ]
}
```

运行生成器写入 `data/songs/<id>.json`（自动生成全局唯一稳定的 `line.id` 与 `token.id`）：

```bash
npm run new:song -- /tmp/didaolect-draft.json
rm -f /tmp/didaolect-draft.json
```

---

## Step 6 · 全量质检与交付

1. 运行一键全量校验：
   ```bash
   npm run check
   ```
   确认曲库结构、全局 ID 唯一性、封面存在性、TypeScript、ESLint、全部测试与纯静态 `dist/` 构建均通过。
2. 向协作者汇报：
   - 新增文件：`data/songs/<id>.json` 与 `public/covers/<id>.<ext>`；
   - 抽取前 3 行三行注音预览供协作者快速抽查；
   - 给出可直接执行的提交与推送命令（除非协作者明确授权，否则不自动 `git push`）：
     ```bash
     git add data/songs/<id>.json public/covers/<id>.<ext>
     git commit -m "feat(catalog): add <id> / 新增《<歌名>》"
     git push origin main
     ```
