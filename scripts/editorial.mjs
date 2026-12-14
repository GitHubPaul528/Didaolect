import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSongsFromDataDir, resolveCatalogSource } from './catalog-io.mjs';
import { updateCatalog } from './editorial/store.mjs';

const valueFields = ['text', 'phonetic', 'near'];
const evidenceFields = ['versionConfirmed', 'textPermission', 'rulesVersion', 'reviewedAt', 'reviewer', 'reviewEvidence'];
const dataDir = fileURLToPath(new URL('../data', import.meta.url));

function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasTokenValues(value) {
  return value !== null && typeof value === 'object'
    && Object.keys(value).length === valueFields.length
    && valueFields.every(key => Object.hasOwn(value, key) && typeof value[key] === 'string');
}

function validateChange(change, token) {
  if (!hasText(change.reason) || !hasText(change.source)) {
    throw new Error('需填写修改理由与依据');
  }
  const { before, after } = change;
  if (!hasTokenValues(before) || !hasTokenValues(after)) {
    throw new Error('前后值必须且只能包含 text、phonetic、near 三个字符串字段');
  }
  if (valueFields.some(key => token[key] !== before[key])) {
    throw new Error('原值已变化，请重新比较');
  }
  if (!hasText(after.text) || valueFields.some(key => after[key].length > 80)) {
    throw new Error('修改值无效：歌词不能为空，单个字段最多 80 个字符');
  }
  if (valueFields.every(key => before[key] === after[key])) {
    throw new Error('字词没有实际修改');
  }
}

export function reviewProposal(songs, proposal) {
  if (proposal?.schema !== 1 || !Array.isArray(proposal.changes) || !proposal.changes.length) {
    throw new Error('需要 schema 1 的非空 changes');
  }
  const next = structuredClone(songs);
  const diff = [];
  const seen = new Set();
  for (const change of proposal.changes) {
    const song = next.find(item => item.id === change?.songId);
    if (!song) throw new Error('歌曲不存在');
    const token = song.lines.flatMap(line => line.tokens).find(item => item.id === change.tokenId);
    if (!token) throw new Error('字词标识不存在，不能按位置猜测');
    if (seen.has(token.id)) throw new Error('同一字词重复修改');
    seen.add(token.id);
    validateChange(change, token);

    for (const key of valueFields) token[key] = change.after[key];
    song.editorial = {
      ...song.editorial, status: 'pending-review', reviewer: null, reviewedAt: null, reviewEvidence: null,
    };
    diff.push({
      songId: song.id, tokenId: token.id, before: { ...change.before }, after: { ...change.after },
      reason: change.reason, source: change.source,
    });
  }
  return { songs: next, diff };
}

// Date.parse accepts some nonexistent dates by rolling them into the next month.
// Check the calendar day independently of the timestamp's timezone offset.
function isReviewDate(value) {
  if (typeof value !== 'string') return false;
  // Expand basic timestamps only for validation; keep the supplied evidence verbatim.
  const extended = value.replace(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}(?:\d{2})?)$/,
    (_, year, month, day, hour, minute, second, zone) =>
      `${year}-${month}-${day}T${hour}:${minute}${second ? ':' + second : ''}${zone}`,
  );
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}(?::?\d{2})?))?$/.exec(extended);
  if (!match) return false;
  const [, calendarDay, localTime, zone] = match;
  const timestamp = zone?.length === 3 ? extended + ':00' : extended;
  if (!Number.isFinite(Date.parse(timestamp))) return false;
  // ISO permits 24:00 only at exactly midnight, even at sub-millisecond precision.
  if (localTime?.startsWith('24:') && /[1-9]/.test(localTime.slice(3))) return false;
  const day = new Date(calendarDay + 'T00:00:00Z');
  return day.toISOString().slice(0, 10) === calendarDay;
}

export function validatePublication(song) {
  const editorial = song?.editorial;
  if (editorial?.versionConfirmed !== true) throw new Error('版本尚未确认');
  for (const key of ['textPermission', 'rulesVersion', 'reviewer', 'reviewEvidence']) {
    if (!hasText(editorial[key])) throw new Error('缺少有效审校依据：' + key);
  }
  if (!isReviewDate(editorial.reviewedAt)) throw new Error('reviewedAt 需要有效 ISO 日期或带时区的时间');
  return true;
}

function publish(songs, songId) {
  const song = songs.find(item => item.id === songId);
  if (!song) throw new Error('歌曲不存在');
  validatePublication(song);
  if (song.editorial.status === 'reviewed') return { songs, diff: [], status: 'reviewed' };

  const evidence = Object.fromEntries(evidenceFields.map(key => [key, song.editorial[key]]));
  song.editorial.status = 'reviewed';
  return { songs, diff: [{ songId, action: 'publish', evidence }], status: 'reviewed' };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function run([command, input, ...options]) {
  if (command === 'preview' && input) {
    return reviewProposal(loadSongsFromDataDir(dataDir), readJson(input)).diff;
  }
  if (command === 'apply' && input) {
    const reviewerIndex = options.indexOf('--reviewer');
    const reviewer = options[reviewerIndex + 1];
    if (reviewerIndex < 0 || !hasText(reviewer)) throw new Error('apply 需要 --reviewer 审校人');
    const proposal = readJson(input);
    const source = resolveCatalogSource(dataDir);
    return updateCatalog(source.target, songs => {
      const result = reviewProposal(songs, proposal);
      const diff = result.diff.map(change => ({ ...change, reviewer }));
      return { songs: result.songs, diff, status: 'pending-review' };
    });
  }
  if (command === 'publish' && input) {
    const source = resolveCatalogSource(dataDir);
    return updateCatalog(source.target, songs => publish(songs, input));
  }
  throw new Error('用法: preview 修改.json | apply 修改.json --reviewer 姓名 | publish 歌曲ID');
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = run(process.argv.slice(2));
    console.log(JSON.stringify(result, null, process.argv[2] === 'preview' ? 2 : 0));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
