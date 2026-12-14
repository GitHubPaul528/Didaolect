import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSongFromDraft, writeSongFromDraft } from '../../scripts/new-song.mjs';
import { validateCatalog } from '../../scripts/validation/validate-catalog.mjs';

function sampleDraft(id = 'test-cantonese') {
  return {
    id,
    title: '测试粤语歌',
    initial: 'c',
    artist: '测试歌手',
    aliases: ['測試粵語歌'],
    language: '粤语',
    version: '官方录音室版',
    album: '测试专辑',
    cover: `/covers/${id}.jpg`,
    year: 2024,
    source: '测试来源',
    url: 'https://example.com/test',
    note: '测试注音说明',
    textPermission: '用户提供',
    lines: [
      {
        singer: '男',
        tokens: [
          ['歌', 'go1', '哥'],
          ['詞', 'ci4', '词'],
          ['，', '', ''],
        ],
      },
      {
        tokens: [{ text: '好', phonetic: 'hou2', near: '好' }],
      },
    ],
  };
}

test('new-song 根据紧凑草稿生成合法单曲 JSON 并通过全库校验', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'didaolect-new-song-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const dataDir = path.join(root, 'data');
  const publicDir = path.join(root, 'public');
  fs.mkdirSync(path.join(publicDir, 'covers'), { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'covers', 'test-cantonese.jpg'), 'fake-jpg');

  const { song } = writeSongFromDraft({ draft: sampleDraft(), dataDir });
  assert.equal(song.initial, 'C');
  assert.equal(song.system, '粤拼 Jyutping');
  assert.equal(song.editorial.status, 'legacy-unreviewed');
  assert.equal(song.lines[0].id, 'test-cantonese-l01');
  assert.equal(song.lines[0].tokens[0].id, 'test-cantonese-l01-t01');
  assert.equal(song.lines[0].tokens[2].phonetic, '');
  assert.equal(song.lines[1].tokens[0].id, 'test-cantonese-l02-t01');

  const validation = validateCatalog({ dataDir, publicDir });
  assert.equal(validation.ok, true, validation.errors.join('\n'));

  // Refuses silent overwrite without --force
  assert.throws(() => writeSongFromDraft({ draft: sampleDraft(), dataDir }), /拒绝覆盖/);
});

test('new-song 拒绝非法 slug 或不支持的语言', () => {
  assert.throws(() => buildSongFromDraft({ ...sampleDraft(), id: 'Bad_ID' }), /slug/);
  assert.throws(() => buildSongFromDraft({ ...sampleDraft(), language: '日语' }), /粤语 或 闽南语/);
});

test('new-song 支持二元组自动查 data/near-map.json 填近音，未命中音节自动拼音兜底', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'didaolect-auto-near-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const dataDir = path.join(root, 'data');
  const publicDir = path.join(root, 'public');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(publicDir, 'covers'), { recursive: true });
  fs.copyFileSync(new URL('../../data/near-map.json', import.meta.url), path.join(dataDir, 'near-map.json'));
  fs.writeFileSync(path.join(publicDir, 'covers', 'auto-demo.jpg'), 'fake-jpg');

  const draft = {
    id: 'auto-demo',
    title: '自动近音测试',
    initial: 'Z',
    artist: '测试歌手',
    language: '粤语',
    album: '测试专辑',
    cover: '/covers/auto-demo.jpg',
    year: 2024,
    source: '测试来源',
    url: 'https://example.com/auto',
    note: '测试说明',
    sourceText: '朋友唔食',
    lines: [
      {
        tokens: [
          ['朋', 'pang4'],
          ['友', 'jau5'],
          ['唔', 'm4'],
          ['食', 'sik6', '食'],
        ],
      },
    ],
  };

  const { song, stats } = writeSongFromDraft({ draft, dataDir });
  assert.equal(song.lines[0].tokens[0].near, '旁');
  assert.equal(song.lines[0].tokens[1].near, '油');
  assert.ok(song.lines[0].tokens[2].near.length > 0);
  assert.equal(stats.mapped >= 2, true);
  assert.match(stats.warnings.join('\n'), /不应直接照抄原字/);

  const validation = validateCatalog({ dataDir, publicDir });
  assert.equal(validation.ok, true, validation.errors.join('\n'));
});
