---
name: didaolect-add-song
description: >-
  Didaolect（地道）标准化新歌入库工作流。当协作者通过对话要求「加一首某歌手的某首歌」时，
  按本规范依次完成查重、核对歌曲信息、仅在缺失时请人工补充歌词/封面、标注粤拼/台罗、
  通过 data/near-map.json 自动映射普通话近音、调用 scripts/new-song.mjs 落盘并执行 npm run check 质检。
---

# Didaolect 新歌辅助入库工作流（Agent 标准操作手册）

当协作者对你说「帮我加一首《歌名》- 歌手」时，按以下 6 步执行。**协作者只需要在查不到合规歌词或封面时手动补充，其余元数据整理、近音映射、ID 生成、回拼对齐与质检一律自动完成。**

---

## Step 1 · 查重与确定基本信息

1. 先检查 `data/songs/` 是否已收录同名或同 ID 歌曲；若已存在，先向协作者确认，**禁止静默覆盖**。
2. 根据歌名与演唱者核对并补齐元数据：
   - `id`：全小写英文/拼音连字符 slug（如 `floating-boast`），对应 `data/songs/<id>.json`。
   - `title`、`aliases`（常见繁简/别名）、`initial`（歌名首字母大写 `A-Z`）、`artist`。
   - `language`：仅限 `"粤语"` 或 `"闽南语"`。
   - `album`、`year`（整数）、`version`（如 `"官方录音室版"`）、`source` 与 `url`（`https://` 参考核对链接）。

---

## Step 2 · 获取歌词（查不到则请协作者粘贴）

1. 若协作者已提供歌词文本，直接使用并设 `textPermission: "用户提供"`。
2. **版权红线**：不得自动抓取受版权保护网站的完整歌词。若无可用公版/已授权全文，**暂停并友好提示协作者**：「请把这首歌的完整歌词粘贴给我，拿到后我立刻完成逐字注音与自动近音入库。」

---

## Step 3 · 准备封面（查不到则请协作者补充）

1. 检查 `public/covers/<id>.*` 是否已存在。
2. 若协作者提供了本地封面路径，复制到 `public/covers/<id>.<ext>`；若查不到合规可用封面，明确提示协作者提供一张封面图放到 `public/covers/<id>.jpg`。

---

## Step 4 · 逐字标注粤拼 / 台罗（近音由映射表自动填充）

将歌词按句拆分为 `lines`，每个汉字单独一个 token，**推荐直接用二元组 `[text, phonetic]`**，把第三行 `near` 交给 `scripts/new-song.mjs` 自动查 `data/near-map.json` 填充：

1. **粤语（`粤拼 Jyutping`）**：
   - 使用 LSHK 标准粤拼 + 声调 `1–6`（如 `["歌", "go1"]`、`["詞", "ci4"]`）；入声 `-p/-t/-k` 不得标 4 或 5 调。
2. **闽南语（`台罗 Tâi-lô`）**：
   - 使用教育部台罗本调 `1, 2, 3, 4, 5, 7, 8`（无第 6 调；入声 `-p/-t/-k/-h` 必为 4 或 8 调，舒声必为 1/2/3/5/7 调）。
3. **普通话近音（`near`）自动化规则**：
   - **默认省略 `near`（写二元组 `[text, phonetic]`）**：`scripts/new-song.mjs` 会自动查询 `data/near-map.json` 填入全站统一的近音；若遇到表里没有的新音节，脚本自动按最接近听感的拼音拼写兜底。
   - 如需针对某字手动覆盖 `near`（写三元组 `[text, phonetic, near]`），优先选无歧义常见汉字，**无相近汉字时用最接近听感的拼音拼写**（如 `ng`、`m`、`gei`、`kiang`），**严禁使用高频多音字**（`行、乐、重、长、还、着、地、得、和、为`）或直接照抄读音迥异的原字。
4. **标点与英文**：
   - 标点单独成 token：`["，", "", ""]`；不得与汉字混在同一 token。
   - 合唱行标明 `"singer": "男"` / `"女"` / `"合"`。
   - `editorial.status` 保持 `"legacy-unreviewed"`，不伪造已审校记录。

---

## Step 5 · 调用 `npm run new:song` 自动生成并校验对齐

将草稿写入临时文件（例如 `/tmp/didaolect-draft.json`，**务必填上 `sourceText` 原始完整歌词**以便自动回拼防漏字）：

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
        ["歌", "go1"],
        ["詞", "ci4"]
      ]
    }
  ]
}
```

运行生成器并清理临时草稿：

```bash
npm run new:song -- /tmp/didaolect-draft.json
rm -f /tmp/didaolect-draft.json
```

脚本会自动输出：近音映射表命中率、新音节提示、多音字/反偷懒复核提示，以及前 3 行三行对照预览。

---

## Step 6 · 全量质检与交付

1. 运行一键全量校验：
   ```bash
   npm run check
   ```
   确认曲库结构、粤拼/台罗音节、一字一音节粒度、全局 ID 唯一性、封面存在性、TypeScript、Lint、测试与纯静态 `dist/` 构建全部通过。
2. 向协作者汇报新增文件、三行对照抽检结果、是否有新音节可补充到 `data/near-map.json`，并给出提交推送命令（未获明确授权不自动 `git push`）。
