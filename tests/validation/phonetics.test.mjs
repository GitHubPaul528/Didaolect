import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePhoneticSyllable,
  validateTokenAlignment,
  verifySourceTextAlignment,
} from '../../scripts/validation/phonetics.mjs';
import { buildSongFromDraft } from '../../scripts/new-song.mjs';

test('粤拼合法音节与入声调号校验', () => {
  for (const ok of ['go1', 'ci4', 'm4', 'ng5', 'gwong2', 'bat1', 'jyu6', 'seoi2', 'oeng1']) {
    assert.equal(validatePhoneticSyllable('粤语', ok), null, ok);
  }
  assert.match(validatePhoneticSyllable('粤语', 'zhong1'), /非法粤拼/);
  assert.match(validatePhoneticSyllable('粤语', 'go7'), /非法粤拼/);
  assert.match(validatePhoneticSyllable('粤语', 'bat4'), /入声/);
  assert.match(validatePhoneticSyllable('粤语', 'go1 ci4'), /空格/);
});

test('台罗合法音节与舒/入声调号校验', () => {
  for (const ok of ['huann1', 'hi2', 'tsiu7', 'ho2', 'tsit8', 'tsiah8', 'peh4', 'ng5', 'm7', 'gua2']) {
    assert.equal(validatePhoneticSyllable('闽南语', ok), null, ok);
  }
  assert.match(validatePhoneticSyllable('闽南语', 'gua6'), /非法台罗/);
  assert.match(validatePhoneticSyllable('闽南语', 'tsit1'), /台罗入声/);
  assert.match(validatePhoneticSyllable('闽南语', 'gua4'), /台罗舒声/);
});

test('字词粒度与标点对齐校验', () => {
  assert.deepEqual(validateTokenAlignment('粤语', { text: '歌', phonetic: 'go1', near: '哥' }), []);
  assert.deepEqual(validateTokenAlignment('粤语', { text: '，', phonetic: '', near: '' }), []);
  assert.deepEqual(validateTokenAlignment('粤语', { text: 'OK', phonetic: '', near: '' }), []);

  assert.match(
    validateTokenAlignment('粤语', { text: '喜歡', phonetic: 'hei2 fun1', near: '黑芬' }).join('\n'),
    /多字粘连/,
  );
  assert.match(
    validateTokenAlignment('粤语', { text: '歌，', phonetic: 'go1', near: '哥' }).join('\n'),
    /标点混在/,
  );
  assert.match(
    validateTokenAlignment('粤语', { text: '，', phonetic: 'go1', near: '' }).join('\n'),
    /标点.*留空/,
  );
  assert.match(
    validateTokenAlignment('粤语', { text: '歌', phonetic: 'go1', near: '' }).join('\n'),
    /缺少普通话近音/,
  );
});

test('原歌词回拼比对可精准拦截漏字、错字或漏行', () => {
  const lines = [
    { id: 'l1', tokens: [{ id: 't1', text: '歌' }, { id: 't2', text: '詞' }] },
    { id: 'l2', tokens: [{ id: 't3', text: '好' }] },
  ];
  assert.equal(verifySourceTextAlignment(lines, '歌詞\n好'), null);
  assert.match(verifySourceTextAlignment(lines, '歌詞多一字\n好'), /第 1 行原歌词与拆分字词不一致/);
  assert.match(verifySourceTextAlignment(lines, '歌詞'), /原歌词共 1 行，但标注拆分出 2 行/);

  assert.throws(
    () =>
      buildSongFromDraft({
        id: 'demo-check',
        title: '测试',
        initial: 'C',
        artist: '歌手',
        language: '粤语',
        album: '专辑',
        year: 2024,
        source: '来源',
        url: 'https://example.com',
        note: '说明',
        sourceText: '歌詞漏字',
        lines: [{ tokens: [['歌', 'go1', '哥'], ['詞', 'ci4', '词']] }],
      }),
    /原歌词回拼校验失败/,
  );
});
