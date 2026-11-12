# VerseTongue

本地粤语、闽南语歌词发音索引。每句保存原歌词、标准粤拼/台罗和普通话近音。

## 启动

```bash
npm install
npm run dev
```

浏览器访问终端显示的本地地址。歌曲数据保存在 `data/songs.json`。

## 内容边界

项目不会自动复制网络上的完整受版权保护歌词。网上来源用于确认歌曲、歌手、版本和校对短片段；完整逐句标注应使用用户提供或已获授权的歌词文本。

## 2026-11-11：VT-01 手机阅读修复

900px 及以下使用「歌单 → 歌词阅读 → 返回歌单」流程。换歌后回到阅读起点，返回时保留筛选并聚焦选中歌曲。逐字的歌词、注音和近音作为一个单元换行，不再整首按最长句无限缩小；手机正文 20px，注音和近音 14px。

已检查 360 / 390 / 430px × 7 首现有歌曲，共 21 组页面尺寸；同时检查桌面双栏。`npm run build` 与 `npm run lint` 通过（现有原生 img 优化建议为 warning）。浏览器尺寸模拟不等于真实手机验收。

## P2：检索、阅读与维护

- 当前七首歌的歌名/歌手支持繁简别名检索（只转换搜索值，不改歌词）；详情从当前筛选结果选择，零结果不留旧歌曲。
- 字号、注音/近音开关保存在当前浏览器。无法持久化时明确提示；最长句仍按字词整体换行。
- “版本与注音说明”展示既有版本、备注、注音规则和审校状态，链接粤拼学会网站与教育部台罗说明。近音不能替代标准注音，台罗数字为本调。没有添加音频或复制网络歌词。
- 页面底部按行/字词报告问题，保存本机待审校列表并导出 JSON。报告不会直接修改歌词。

### 校对与发布工作流

1. 核对歌曲、歌手、版本及来源；在该歌曲 `editorial.versionConfirmed` 记录核对结果，`textPermission` 填写用户提供或授权证据，不能仅以网页可见当作文本可用许可。
2. 逐字注音使用 `rulesVersion` 标识方案；每行与字词有稳定 ID。既有歌词与注音原值未改，旧内容统一标为 `legacy-unreviewed`，不能据此推断已经审校。
3. 用户报告导出 `schema:1, changes:[{songId,tokenId,before:{text,phonetic,near},after:{...},reason,source}]`。维护者先筛选确认有依据的修改，逐字预览：

   ```sh
   node scripts/editorial.mjs preview 待审校.json
   node scripts/editorial.mjs apply 待审校.json --reviewer 维护者
   ```

   命令检查稳定 ID、原值、重复修改、理由和来源；整批校验通过才原子替换 JSON。完整旧文件存入 `data/editorial-backups/`；批次、前后值及原因保存在歌曲 `editorial.history`。应用后状态回到 `pending-review`，不会直接认证为正确。
4. 完成完整复核后，在该曲 `editorial` 填写 `reviewer`、ISO `reviewedAt`、`reviewEvidence`（可追溯的审校记录），核对版本、文本可用依据及规则版本，然后：

   ```sh
   node scripts/editorial.mjs publish 歌曲ID
   ```

   缺任一证据即阻断，发布记录仍保留批次。此“发布”仅更新本地资料状态，不部署网站。已有未知内容维持待核实，不补造授权或专业审校结论。

验证：`node --test tests/continuity.test.mjs`（6项）、构建、lint、类型检查。2026-11-11 桌面实测繁简检索、空结果、字号/近音刷新保留和纠错保存；P1 手机布局继续保留。新增阅读开关未做实体手机验收。
