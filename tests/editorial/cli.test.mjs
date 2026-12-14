import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const execute = promisify(execFile);
const before = {text: '甲', phonetic: 'gaa3', near: '假'};
const evidence = {
  versionConfirmed: true, textPermission: '合成测试文本', rulesVersion: 'test-v1',
  reviewer: '测试审校人', reviewedAt: '2024-02-29T18:30:00+08:00', reviewEvidence: '合成测试记录',
};
const priorHistory = [{
  batch: 'legacy-batch', at: '2024-02-29T00:00:00.000Z',
  changes: [{songId: 'demo', action: 'publish', evidence: {...evidence, status: 'reviewed', history: []}}],
}];

function exampleSong() {
  return {
    id: 'demo', lines: [{id: 'line', tokens: ['t1', 't2'].map(id => ({id, ...before}))}],
    editorial: {...evidence, status: 'reviewed', history: structuredClone(priorHistory)},
  };
}

function correction(tokenId = 't1') {
  return {
    songId: 'demo', tokenId, before: {...before}, after: {...before, phonetic: 'gaa2'},
    reason: '审校测试', source: '合成夹具',
  };
}

// The CLI resolves data/songs.json relative to its own entry point.
function workspace(t, songs = [exampleSong()]) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'versetongue-editorial-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const scripts = path.join(root, 'scripts');
  fs.mkdirSync(scripts);
  const entry = path.join(scripts, 'editorial.mjs');
  fs.copyFileSync(new URL('../../scripts/editorial.mjs', import.meta.url), entry);
  fs.copyFileSync(new URL('../../scripts/catalog-io.mjs', import.meta.url), path.join(scripts, 'catalog-io.mjs'));
  const modules = new URL('../../scripts/editorial/', import.meta.url);
  if (fs.existsSync(modules)) fs.cpSync(modules, path.join(scripts, 'editorial'), {recursive: true});
  const data = path.join(root, 'data');
  fs.mkdirSync(data);
  const file = path.join(data, 'songs.json');
  const original = Buffer.from(JSON.stringify(songs, null, 4) + '\r\n');
  fs.writeFileSync(file, original);
  const backups = path.join(data, 'editorial-backups');
  function proposal(changes, name = 'proposal.json') {
    const target = path.join(root, name);
    fs.writeFileSync(target, JSON.stringify({schema: 1, changes}));
    return target;
  }
  async function cli(...args) {
    const {stdout} = await execute(process.execPath, [entry, ...args], {cwd: root, timeout: 15_000});
    return JSON.parse(stdout);
  }
  return {data, file, backups, original, proposal, cli};
}

async function rejectsCommand(promise, label) {
  await assert.rejects(promise, error => error.code === 1 && Boolean(error.stderr?.trim()), label);
}

test('旧浏览器导出可预览及应用，按原始字节备份并撤销旧审校证据', async t => {
  const untouched = {...exampleSong(), id: 'another', lines: [{id: 'other-line', tokens: [{id: 'other-t1', ...before}]}]};
  untouched.editorial = {status: 'legacy-unreviewed', versionConfirmed: false, textPermission: null,
    rulesVersion: 'test-v1', reviewer: null, reviewedAt: null, reviewEvidence: null, history: []};
  const ws = workspace(t, [exampleSong(), untouched]);
  const change = correction();
  const input = ws.proposal([{...change, id: 'draft-1', createdAt: '2024-02-29T00:00:00Z'}]);
  assert.deepEqual(await ws.cli('preview', input), [change]);
  assert.deepEqual(fs.readFileSync(ws.file), ws.original);
  assert.deepEqual(fs.readdirSync(ws.data), ['songs.json']);

  const result = await ws.cli('apply', input, '--reviewer', '维护员');
  assert.equal(result.changes, 1);
  assert.equal(result.status, 'pending-review');
  assert.deepEqual(fs.readFileSync(path.join(ws.backups, result.batch + '.json')), ws.original);
  const [changed, other] = JSON.parse(fs.readFileSync(ws.file));
  assert.deepEqual(changed.lines[0].tokens, [{id: 't1', ...change.after}, {id: 't2', ...before}]);
  assert.deepEqual(other, untouched);
  assert.equal(changed.editorial.status, 'pending-review');
  for (const key of ['reviewedAt', 'reviewer', 'reviewEvidence']) assert.equal(changed.editorial[key], null);
  assert.deepEqual(changed.editorial.history.slice(0, -1), priorHistory);
  const last = changed.editorial.history.at(-1);
  assert.equal(last.batch, result.batch);
  assert.deepEqual(last.changes, [{...change, reviewer: '维护员'}]);
  const pending = fs.readFileSync(ws.file);
  await rejectsCommand(ws.cli('publish', 'demo'));
  assert.deepEqual(fs.readFileSync(ws.file), pending);
  assert.deepEqual(fs.readdirSync(ws.backups), [result.batch + '.json']);
});

test('一批中含无效项即拒绝整批并释放写锁', async t => {
  const ws = workspace(t);
  const valid = correction();
  const second = correction('t2');
  const badChanges = {
    '额外 after 属性': {...second, after: {...second.after, id: 'replacement'}},
    '额外 before 属性': {...second, before: {...before, old: true}},
    '空白歌词': {...second, after: {...second.after, text: ' \t'}},
    '超长注音': {...second, after: {...second.after, phonetic: '🎵'.repeat(41)}},
    '非字符串': {...second, after: {...second.after, near: 42}},
    '缺少字段': {...second, after: {text: '甲', near: '假'}},
    '无变化': {...second, after: {...before}},
    '过期原值': {...second, before: {...before, text: '旧'}},
    '重复目标': valid,
    '未知 token': {...second, tokenId: 'missing'},
    '未知歌曲': {...second, songId: 'missing'},
    '空白理由': {...second, reason: '  '},
    '无来源': {...second, source: null},
  };
  for (const [label, invalid] of Object.entries(badChanges)) {
    const input = ws.proposal([valid, invalid]);
    await rejectsCommand(ws.cli('apply', input, '--reviewer', '维护员'), label);
    assert.deepEqual(fs.readFileSync(ws.file), ws.original, label);
    assert.deepEqual(fs.readdirSync(ws.data), ['songs.json'], label);
  }
  const input = ws.proposal([valid]);
  await rejectsCommand(ws.cli('apply', input, '--reviewer', '  '));
  assert.deepEqual(fs.readFileSync(ws.file), ws.original);
  assert.equal((await ws.cli('apply', input, '--reviewer', '维护员')).changes, 1);
});

test('publish 验证真实日期、时区和非空文本，已审状态也须通过', async t => {
  const ws = workspace(t);
  const badValues = [
    ['versionConfirmed', 'true'], ['textPermission', {}], ['rulesVersion', '  '],
    ['reviewer', []], ['reviewEvidence', '\n'], ['reviewedAt', '2025-02-29'],
    ['reviewedAt', '2024-04-31T08:00:00Z'], ['reviewedAt', '2024-02-29T08:00:00'],
    ['reviewedAt', '2024-02-29T24:01Z'], ['reviewedAt', '2024-02-29T24:00:00.0001Z'],
    ['reviewedAt', '昨天'],
  ];
  for (const [key, value] of badValues) {
    const song = exampleSong();
    song.editorial[key] = value;
    const raw = JSON.stringify([song]);
    fs.writeFileSync(ws.file, raw);
    await rejectsCommand(ws.cli('publish', 'demo'), key + '=' + JSON.stringify(value));
    assert.equal(fs.readFileSync(ws.file, 'utf8'), raw);
    assert.deepEqual(fs.readdirSync(ws.data), ['songs.json']);
  }
  const atMidnight = exampleSong();
  atMidnight.editorial.reviewedAt = '2024-02-29T24:00:00Z';
  fs.writeFileSync(ws.file, JSON.stringify([atMidnight]));
  assert.deepEqual(await ws.cli('publish', 'demo'), {batch: null, changes: 0, status: 'reviewed'});
});

for (const reviewedAt of [
  '2024-02-29T13:30:00Z', '20240229T133000Z',
  '2024-02-29T13:30:00+08:00', '2024-02-29T13:30:00+08',
]) {
  test(`publish 接受 ${reviewedAt}，并按原文保存证据`, async t => {
    const song = exampleSong();
    song.editorial.status = 'pending-review';
    song.editorial.reviewedAt = reviewedAt;
    const ws = workspace(t, [song]);
    const result = await ws.cli('publish', 'demo');
    assert.equal(result.status, 'reviewed');
    assert.equal(result.changes, 1);
    const [published] = JSON.parse(fs.readFileSync(ws.file));
    assert.equal(published.editorial.status, 'reviewed');
    assert.equal(published.editorial.reviewedAt, reviewedAt);
    assert.deepEqual(published.editorial.history.at(-1).changes, [
      {songId: 'demo', action: 'publish', evidence: {...evidence, reviewedAt}},
    ]);
  });
}

test('publish 拒绝紧凑格式的无效日期、缺时区和越界偏移，保全曲库与既有备份', async t => {
  const ws = workspace(t);
  fs.mkdirSync(ws.backups);
  const backup = path.join(ws.backups, 'previous.json');
  fs.writeFileSync(backup, ws.original);
  for (const reviewedAt of ['20250229T133000Z', '20240229T133000', '20240229T133000+2400', '20240229T133000+0860']) {
    const song = exampleSong();
    song.editorial.status = 'pending-review';
    song.editorial.reviewedAt = reviewedAt;
    const raw = Buffer.from(JSON.stringify([song]) + '\r\n');
    fs.writeFileSync(ws.file, raw);
    await rejectsCommand(ws.cli('publish', 'demo'), reviewedAt);
    assert.deepEqual(fs.readFileSync(ws.file), raw, reviewedAt);
    assert.deepEqual(fs.readdirSync(ws.backups), ['previous.json'], reviewedAt);
    assert.deepEqual(fs.readFileSync(backup), ws.original, reviewedAt);
  }
});

test('publish 仅记录六项证据；重复执行保持历史、备份和曲库原样', async t => {
  const song = exampleSong();
  song.editorial.status = 'pending-review';
  const ws = workspace(t, [song]);
  const first = await ws.cli('publish', 'demo');
  assert.equal(first.status, 'reviewed');
  assert.equal(first.changes, 1);
  assert.deepEqual(fs.readFileSync(path.join(ws.backups, first.batch + '.json')), ws.original);
  const raw = fs.readFileSync(ws.file);
  const [published] = JSON.parse(raw);
  assert.equal(published.editorial.status, 'reviewed');
  const history = published.editorial.history;
  assert.deepEqual(history.slice(0, -1), priorHistory);
  assert.equal(history.at(-1).batch, first.batch);
  assert.deepEqual(history.at(-1).changes, [{songId: 'demo', action: 'publish', evidence}]);
  assert.deepEqual(await ws.cli('publish', 'demo'), {batch: null, changes: 0, status: 'reviewed'});
  assert.deepEqual(fs.readFileSync(ws.file), raw);
  assert.deepEqual(fs.readdirSync(ws.backups), [first.batch + '.json']);
});

test('保留其他写者的锁；自身备份失败时清理临时文件并允许重试', async t => {
  const ws = workspace(t);
  const input = ws.proposal([correction()]);
  const lock = path.join(ws.data, 'songs.json.lock');
  fs.writeFileSync(lock, 'owner');
  await rejectsCommand(ws.cli('apply', input, '--reviewer', '维护员'));
  await rejectsCommand(ws.cli('publish', 'demo'));
  assert.equal(fs.readFileSync(lock, 'utf8'), 'owner');
  assert.deepEqual(fs.readFileSync(ws.file), ws.original);
  fs.unlinkSync(lock);

  fs.writeFileSync(ws.backups, 'simulate an unavailable backup directory');
  await rejectsCommand(ws.cli('apply', input, '--reviewer', '维护员'));
  assert.deepEqual(fs.readdirSync(ws.data).sort(), ['editorial-backups', 'songs.json']);
  assert.deepEqual(fs.readFileSync(ws.file), ws.original);
  fs.unlinkSync(ws.backups);
  assert.equal((await ws.cli('apply', input, '--reviewer', '维护员')).changes, 1);
});

test('并发维护保留每一项已确认成功的修改', async t => {
  const ws = workspace(t);
  const ids = ['t1', 't2'];
  const writes = ids.map(id => {
    const input = ws.proposal([correction(id)], id + '.json');
    return ws.cli('apply', input, '--reviewer', id);
  });
  const outcomes = await Promise.allSettled(writes);
  const accepted = outcomes.flatMap(outcome => outcome.status === 'fulfilled' ? [outcome.value] : []);
  assert.ok(accepted.length > 0);
  const [song] = JSON.parse(fs.readFileSync(ws.file));
  for (const [i, outcome] of outcomes.entries()) {
    if (outcome.status === 'rejected') {
      assert.equal(outcome.reason.code, 1);
      assert.ok(outcome.reason.stderr.trim());
    }
    const expected = outcome.status === 'fulfilled' ? correction(ids[i]).after : before;
    assert.deepEqual(song.lines[0].tokens[i], {id: ids[i], ...expected});
  }
  const batches = accepted.map(result => result.batch).sort();
  assert.deepEqual(song.editorial.history.slice(priorHistory.length).map(h => h.batch).sort(), batches);
  assert.deepEqual(fs.readdirSync(ws.backups).sort(), batches.map(id => id + '.json'));
  assert.deepEqual(fs.readdirSync(ws.data).sort(), ['editorial-backups', 'songs.json']);
});
