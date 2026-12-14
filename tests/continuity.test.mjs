import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {filterSongs,selectSong,checkedPreferences} from '../lib/catalog.mjs';import {loadSongsFromDataDir} from '../scripts/catalog-io.mjs';import {reviewProposal,validatePublication} from '../scripts/editorial.mjs';
const songs=loadSongsFromDataDir(fileURLToPath(new URL('../data',import.meta.url)));
test('繁简体歌名及歌手检索',()=>{for(const [a,b] of [['灰色轨迹','灰色軌跡'],['家后','家後'],['陈奕迅','陳奕迅'],['刘德华','劉德華'],['爱情限时批','愛情限時批'],['遥远的她','遙遠的她']]){assert.ok(filterSongs(songs,{q:a}).length);assert.deepEqual(filterSongs(songs,{q:a}),filterSongs(songs,{q:b}));}});
test('详情只来自当前筛选；零结果没有旧歌',()=>{const list=filterSongs(songs,{lang:'粤语'});assert.equal(selectSong(list,'happy').language,'粤语');assert.equal(selectSong([],songs[0].id),null)});
test('偏好校验',()=>{assert.deepEqual(checkedPreferences({scale:0,near:false}),{scale:1,near:false,phonetic:true});assert.equal(checkedPreferences({scale:1.3}).scale,1.3)});
test('纠错按稳定字词 ID 修改并保留其余字词', () => {
  const before = {text: '甲', phonetic: 'gaa3', near: '假'};
  const first = {id: 't1', ...before};
  const second = {id: 't2', ...before};
  const fixture = [{id: 'example', lines: [{id: 'l1', tokens: [first, second]}], editorial: {status: 'reviewed'}}];
  const change = {songId: 'example', tokenId: 't1', before, after: {...before, near: '嫁'}, reason: '测试', source: '测试夹具'};
  const result = reviewProposal(fixture, {schema: 1, changes: [change]});
  assert.equal(result.songs[0].lines[0].tokens[0].near, '嫁');
  assert.deepEqual(result.songs[0].lines[0].tokens[1], second);
  assert.deepEqual(fixture[0].lines[0].tokens[0], first);
  assert.equal(fixture[0].lines[0].tokens[0].near, '假');
  assert.equal(result.songs[0].editorial.status, 'pending-review');
  assert.throws(() => reviewProposal(fixture, {schema: 1, changes: [{...change, before: {...before, text: '错误原值'}}]}));
  assert.throws(() => reviewProposal(fixture, {schema: 1, changes: [change, change]}));
});

test('以合成夹具区分待补证据与完整证据', () => {
  const evidence = {versionConfirmed: true, textPermission: '测试授权', rulesVersion: '测试v1',
    reviewedAt: '2026-11-11', reviewer: '测试', reviewEvidence: '测试审校记录'};
  assert.throws(() => validatePublication({editorial: {...evidence, reviewEvidence: null}}));
  assert.equal(validatePublication({editorial: evidence}), true);
});
test('所有行和字词标识全局唯一',()=>{const ids=songs.flatMap(s=>s.lines.flatMap(l=>[l.id,...l.tokens.map(t=>t.id)]));assert.equal(new Set(ids).size,ids.length)});
