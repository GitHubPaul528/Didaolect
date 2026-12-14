import test from 'node:test';
import assert from 'node:assert/strict';
import { artistNames, filterSongs } from '../lib/catalog.mjs';

const duet = { title: '双人曲', artist: '伍佰、万芳', language: '闽南语' };
const solo = { title: '独唱', artist: '万芳', language: '粤语', aliases: ['Solo'] };
const songs = [duet, solo];

test('署名去重并保留艺名内部的空格和标点', () => {
  assert.deepEqual(artistNames(' A & B 、甲、甲、、 AC/DC '), ['A & B', '甲', 'AC/DC']);
  assert.deepEqual(artistNames('Beyond'), ['Beyond']);
});

test('合唱分别归属两位歌手，与独唱、语言和关键词兼容', () => {
  assert.deepEqual(filterSongs(songs, { artist: '伍佰' }), [duet]);
  assert.deepEqual(filterSongs(songs, { artist: '万芳' }), songs);
  assert.deepEqual(filterSongs(songs, { artist: duet.artist }), [duet]);
  assert.deepEqual(filterSongs(songs, { artist: '万芳', lang: '闽南语' }), [duet]);
  assert.deepEqual(filterSongs(songs, { artist: '万芳', q: 'solo' }), [solo]);
  assert.deepEqual(filterSongs(songs, { artist: '伍佰', q: '萬芳' }), [duet]);
  assert.deepEqual(filterSongs(songs, { q: '佰万' }), []);
  assert.deepEqual(filterSongs(songs, { q: '万芳' }), songs);
  assert.equal(duet.artist, '伍佰、万芳');
});
