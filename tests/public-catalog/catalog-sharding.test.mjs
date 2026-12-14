import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildPublicCatalog } from '../../scripts/build-catalog.mjs';

const execute = promisify(execFile);

function createSyntheticSong(id, canary) {
  return {
    id,
    title: `测试曲目-${id}`,
    initial: 'C',
    artist: '测试歌手',
    language: '粤语',
    system: '粤拼 Jyutping',
    version: '测试版',
    album: '测试专辑',
    cover: '/covers/best-friend.jpg',
    year: 2024,
    source: '测试来源',
    url: 'https://example.com',
    note: '测试说明',
    editorial: {
      status: 'reviewed',
      versionConfirmed: true,
      textPermission: `INTERNAL_PERM_${canary}`,
      rulesVersion: 'legacy-number-tones-v1',
      reviewedAt: '2026-12-14',
      reviewer: '审校人A',
      reviewEvidence: `INTERNAL_EVIDENCE_${canary}`,
      history: [{ batch: `BATCH_${canary}`, at: '2026-12-14T00:00:00Z', changes: [] }],
    },
    lines: [
      {
        id: `${id}-l1`,
        tokens: [{ id: `${id}-t1`, text: '甲', phonetic: 'gaa3', near: '假' }],
      },
    ],
  };
}

test('公开分片构建剥离内部审校证据与历史字段，且索引不含歌词行', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'versetongue-public-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const dataDir = path.join(root, 'data');
  const songsDir = path.join(dataDir, 'songs');
  const outDir = path.join(root, 'public', 'catalog');
  fs.mkdirSync(songsDir, { recursive: true });

  const canary = 'SECRET_MARKER_987654';
  fs.writeFileSync(
    path.join(songsDir, 'demo-a.json'),
    JSON.stringify(createSyntheticSong('demo-a', canary), null, 2) + '\n',
  );

  const result = buildPublicCatalog({ dataDir, outDir });
  assert.equal(result.count, 1);

  const indexRaw = fs.readFileSync(path.join(outDir, 'index.json'), 'utf8');
  const songRaw = fs.readFileSync(path.join(outDir, 'songs', 'demo-a.json'), 'utf8');

  for (const forbidden of [canary, 'reviewEvidence', 'textPermission', 'versionConfirmed', 'history']) {
    assert.ok(!indexRaw.includes(forbidden), `index.json 不应包含内部字段 ${forbidden}`);
    assert.ok(!songRaw.includes(forbidden), `单曲公开 JSON 不应包含内部字段 ${forbidden}`);
  }

  const index = JSON.parse(indexRaw);
  assert.equal(index.length, 1);
  assert.equal(index[0].id, 'demo-a');
  assert.equal('lines' in index[0], false);
  assert.deepEqual(Object.keys(index[0].editorial).sort(), ['reviewedAt', 'reviewer', 'rulesVersion', 'status']);

  const song = JSON.parse(songRaw);
  assert.equal(song.lines.length, 1);
  assert.equal(song.lines[0].tokens[0].id, 'demo-a-t1');
});

test('审校 CLI 支持一歌一文件目录模式（preview / apply / publish 与按歌备份）', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'versetongue-dir-editorial-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const scriptsDir = path.join(root, 'scripts');
  fs.mkdirSync(scriptsDir, { recursive: true });
  fs.copyFileSync(new URL('../../scripts/editorial.mjs', import.meta.url), path.join(scriptsDir, 'editorial.mjs'));
  fs.copyFileSync(new URL('../../scripts/catalog-io.mjs', import.meta.url), path.join(scriptsDir, 'catalog-io.mjs'));
  fs.cpSync(new URL('../../scripts/editorial/', import.meta.url), path.join(scriptsDir, 'editorial'), { recursive: true });

  const songsDir = path.join(root, 'data', 'songs');
  fs.mkdirSync(songsDir, { recursive: true });
  const songA = createSyntheticSong('demo-a', 'A');
  const songB = createSyntheticSong('demo-b', 'B');
  const rawA = Buffer.from(JSON.stringify(songA, null, 2) + '\n');
  const rawB = Buffer.from(JSON.stringify(songB, null, 2) + '\n');
  fs.writeFileSync(path.join(songsDir, 'demo-a.json'), rawA);
  fs.writeFileSync(path.join(songsDir, 'demo-b.json'), rawB);

  const proposalPath = path.join(root, 'proposal.json');
  fs.writeFileSync(
    proposalPath,
    JSON.stringify({
      schema: 1,
      changes: [
        {
          songId: 'demo-a',
          tokenId: 'demo-a-t1',
          before: { text: '甲', phonetic: 'gaa3', near: '假' },
          after: { text: '甲', phonetic: 'gaa2', near: '假' },
          reason: '目录模式审校测试',
          source: '合成夹具',
        },
      ],
    }),
  );

  const entry = path.join(scriptsDir, 'editorial.mjs');
  const applyRes = JSON.parse(
    (await execute(process.execPath, [entry, 'apply', proposalPath, '--reviewer', '维护员'], { cwd: root })).stdout,
  );
  assert.equal(applyRes.changes, 1);
  assert.equal(applyRes.status, 'pending-review');

  // Unmodified song B stays byte-identical; song A backup preserves original bytes.
  assert.deepEqual(fs.readFileSync(path.join(songsDir, 'demo-b.json')), rawB);
  assert.deepEqual(
    fs.readFileSync(path.join(root, 'data', 'editorial-backups', applyRes.batch, 'demo-a.json')),
    rawA,
  );

  const updatedA = JSON.parse(fs.readFileSync(path.join(songsDir, 'demo-a.json'), 'utf8'));
  assert.equal(updatedA.lines[0].tokens[0].phonetic, 'gaa2');
  assert.equal(updatedA.editorial.status, 'pending-review');
  assert.equal(updatedA.editorial.reviewEvidence, null);
});
