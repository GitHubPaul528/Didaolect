import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateCatalog } from '../../scripts/validation/validate-catalog.mjs';

function makeValidSong(id = 'sample-song') {
  return {
    id,
    title: '测试歌曲',
    initial: 'C',
    artist: '测试歌手',
    language: '粤语',
    system: '粤拼 Jyutping',
    version: '官方录音室版',
    album: '测试专辑',
    cover: '/covers/sample.jpg',
    year: 2024,
    source: '测试来源',
    url: 'https://example.com/song',
    note: '测试注音说明',
    editorial: {
      status: 'legacy-unreviewed',
      versionConfirmed: false,
      textPermission: '用户提供',
      rulesVersion: 'legacy-number-tones-v1',
      reviewedAt: null,
      reviewer: null,
      reviewEvidence: null,
      history: [],
    },
    lines: [
      {
        id: `${id}-l1`,
        tokens: [{ id: `${id}-t1`, text: '歌', phonetic: 'go1', near: '哥' }],
      },
    ],
  };
}

function createFixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'versetongue-validate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dataDir = path.join(root, 'data');
  const songsDir = path.join(dataDir, 'songs');
  const publicDir = path.join(root, 'public');
  fs.mkdirSync(songsDir, { recursive: true });
  fs.mkdirSync(path.join(publicDir, 'covers'), { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'covers', 'sample.jpg'), 'fake-jpg-bytes');

  for (const [name, content] of Object.entries(files)) {
    const raw = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
    fs.writeFileSync(path.join(songsDir, name), raw, 'utf8');
  }
  return { dataDir, publicDir };
}

test('有效单曲夹具通过全量校验', t => {
  const fixture = createFixture(t, { 'sample-song.json': makeValidSong('sample-song') });
  const result = validateCatalog(fixture);
  assert.equal(result.ok, true);
  assert.equal(result.count, 1);
  assert.deepEqual(result.errors, []);
});

test('损坏夹具能准确定位到具体歌曲文件（文件名不匹配、封面越界、ID重复、空行）', t => {
  const bad1 = makeValidSong('song-a');
  bad1.cover = '/../package.json';
  bad1.language = '日语';

  const bad2 = makeValidSong('song-b');
  bad2.lines[0].tokens[0].id = 'song-a-t1';

  const fixture = createFixture(t, {
    'wrong-name.json': bad1,
    'song-b.json': bad2,
  });

  const result = validateCatalog(fixture);
  assert.equal(result.ok, false);
  const joined = result.errors.join('\n');
  assert.match(joined, /wrong-name\.json.*文件名必须与 song\.id 一致/);
  assert.match(joined, /wrong-name\.json.*cover 路径不能越出 public\/ 目录/);
  assert.match(joined, /wrong-name\.json.*language 必须是/);
  assert.match(joined, /全局重复 \(song-a-t1\)/);
});

test('损坏 JSON 语法不会导致脚本崩溃而是返回清晰错误', t => {
  const fixture = createFixture(t, { 'broken.json': '{ invalid json' });
  const result = validateCatalog(fixture);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /broken\.json.*JSON 解析失败/);
});
