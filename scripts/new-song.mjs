import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkNearQuality,
  loadNearMap,
  resolveNearHint,
  stripToneDigits,
  validateTokenAlignment,
  verifySourceTextAlignment,
} from './validation/phonetics.mjs';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INITIAL_PATTERN = /^[A-Z]$/;
const VALID_LANGUAGES = new Set(['粤语', '闽南语']);
const VALID_SINGERS = new Set(['女', '男', '合']);
const HAN_CHAR_RE = /^\p{Script=Han}$/u;

const SYSTEM_BY_LANGUAGE = {
  粤语: '粤拼 Jyutping',
  闽南语: '台罗 Tâi-lô',
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function assertNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`缺少必填字符串字段：${name}`);
  }
  return value.trim();
}

export function buildSongFromDraft(draft, options = {}) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    throw new Error('草稿顶层必须是 JSON 对象');
  }

  const id = assertNonEmptyString(draft.id, 'id');
  if (!SLUG_PATTERN.test(id)) {
    throw new Error(`id 必须是小写字母、数字和连字符组成的 slug：${id}`);
  }

  const language = assertNonEmptyString(draft.language, 'language');
  if (!VALID_LANGUAGES.has(language)) {
    throw new Error(`language 仅支持 粤语 或 闽南语，当前为：${language}`);
  }

  const initial = assertNonEmptyString(draft.initial, 'initial').toUpperCase();
  if (!INITIAL_PATTERN.test(initial)) {
    throw new Error(`initial 必须是单个大写字母 A-Z，当前为：${initial}`);
  }

  const year = Number(draft.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new Error(`year 必须是 1900-2100 之间的整数，当前为：${draft.year}`);
  }

  const url = assertNonEmptyString(draft.url, 'url');
  if (!/^https?:\/\//.test(url)) {
    throw new Error(`url 必须以 http:// 或 https:// 开头：${url}`);
  }

  if (!Array.isArray(draft.lines) || draft.lines.length === 0) {
    throw new Error('lines 必须是非空数组');
  }

  const nearMap = options.nearMap ?? { 粤语: {}, 闽南语: {} };
  const stats = { hanTokens: 0, mapped: 0, supplied: 0, pinyinFallback: 0, unmappedSyllables: new Set(), warnings: [] };

  const lines = draft.lines.map((rawLine, lineIndex) => {
    if (!rawLine || typeof rawLine !== 'object') {
      throw new Error(`第 ${lineIndex + 1} 行格式无效`);
    }
    const lineId = `${id}-l${pad2(lineIndex + 1)}`;
    const lineObj = { id: lineId };

    if (rawLine.singer !== undefined && rawLine.singer !== null && rawLine.singer !== '') {
      if (!VALID_SINGERS.has(rawLine.singer)) {
        throw new Error(`第 ${lineIndex + 1} 行 singer 仅允许 女 / 男 / 合`);
      }
      lineObj.singer = rawLine.singer;
    }

    if (!Array.isArray(rawLine.tokens) || rawLine.tokens.length === 0) {
      throw new Error(`第 ${lineIndex + 1} 行 tokens 必须是非空数组`);
    }

    lineObj.tokens = rawLine.tokens.map((rawToken, tokenIndex) => {
      const tokenId = `${lineId}-t${pad2(tokenIndex + 1)}`;
      let text = '';
      let phonetic = '';
      let rawNear = '';

      if (Array.isArray(rawToken)) {
        text = assertNonEmptyString(rawToken[0], `第 ${lineIndex + 1} 行第 ${tokenIndex + 1} 个字词 text`);
        phonetic = rawToken[1] !== undefined && rawToken[1] !== null ? String(rawToken[1]).trim() : '';
        rawNear = rawToken[2] !== undefined && rawToken[2] !== null ? String(rawToken[2]).trim() : '';
      } else if (rawToken && typeof rawToken === 'object') {
        text = assertNonEmptyString(rawToken.text, `第 ${lineIndex + 1} 行第 ${tokenIndex + 1} 个字词 text`);
        phonetic = typeof rawToken.phonetic === 'string' ? rawToken.phonetic.trim() : '';
        rawNear = typeof rawToken.near === 'string' ? rawToken.near.trim() : '';
      } else {
        throw new Error(`第 ${lineIndex + 1} 行第 ${tokenIndex + 1} 个字词格式无效`);
      }

      let near = rawNear;
      if (HAN_CHAR_RE.test(text) && phonetic) {
        stats.hanTokens += 1;
        const resolved = resolveNearHint(language, phonetic, rawNear, nearMap);
        near = resolved.near;
        if (resolved.source === 'map') stats.mapped += 1;
        else if (resolved.source === 'supplied') stats.supplied += 1;
        else {
          stats.pinyinFallback += 1;
          stats.unmappedSyllables.add(`${stripToneDigits(phonetic)} -> ${near}`);
        }
      }

      const token = { id: tokenId, text, phonetic, near };
      for (const warning of checkNearQuality(language, token)) {
        stats.warnings.push(`第 ${lineIndex + 1} 行第 ${tokenIndex + 1} 字：${warning}`);
      }
      return token;
    });

    return lineObj;
  });

  if (draft.sourceText !== undefined || draft.sourceLines !== undefined) {
    const mismatch = verifySourceTextAlignment(lines, draft.sourceLines ?? draft.sourceText);
    if (mismatch) {
      throw new Error(`原歌词回拼校验失败：${mismatch}`);
    }
  }

  const phoneticErrors = [];
  lines.forEach((line, lineIdx) => {
    line.tokens.forEach((token, tokenIdx) => {
      for (const issue of validateTokenAlignment(language, token)) {
        phoneticErrors.push(`第 ${lineIdx + 1} 行第 ${tokenIdx + 1} 字：${issue}`);
      }
    });
  });
  if (phoneticErrors.length > 0) {
    throw new Error(`注音与对齐校验失败（共 ${phoneticErrors.length} 项）：\n- ${phoneticErrors.slice(0, 10).join('\n- ')}`);
  }

  const song = {
    id,
    title: assertNonEmptyString(draft.title, 'title'),
    initial,
    artist: assertNonEmptyString(draft.artist, 'artist'),
    language,
    system: typeof draft.system === 'string' && draft.system.trim()
      ? draft.system.trim()
      : SYSTEM_BY_LANGUAGE[language],
    version: assertNonEmptyString(draft.version || '官方录音室版', 'version'),
    album: assertNonEmptyString(draft.album, 'album'),
    cover: assertNonEmptyString(draft.cover || `/covers/${id}.jpg`, 'cover'),
    year,
    source: assertNonEmptyString(draft.source, 'source'),
    url,
    note: assertNonEmptyString(draft.note, 'note'),
    editorial: {
      status: 'legacy-unreviewed',
      versionConfirmed: Boolean(draft.versionConfirmed),
      textPermission: typeof draft.textPermission === 'string' && draft.textPermission.trim()
        ? draft.textPermission.trim()
        : null,
      rulesVersion: 'legacy-number-tones-v1',
      reviewedAt: null,
      reviewer: null,
      reviewEvidence: null,
      history: [],
    },
    lines,
  };

  if (Array.isArray(draft.aliases) && draft.aliases.length > 0) {
    song.aliases = draft.aliases.map(item => assertNonEmptyString(item, 'aliases[]'));
  }

  if (options.returnMeta) {
    return { song, stats };
  }
  return song;
}

export function writeSongFromDraft({ draft, dataDir, force = false, nearMap }) {
  const resolvedNearMap = nearMap ?? loadNearMap(dataDir);
  const { song, stats } = buildSongFromDraft(draft, { nearMap: resolvedNearMap, returnMeta: true });
  const songsDir = path.join(dataDir, 'songs');
  fs.mkdirSync(songsDir, { recursive: true });
  const targetFile = path.join(songsDir, `${song.id}.json`);

  if (!force && fs.existsSync(targetFile)) {
    throw new Error(`歌曲已存在，拒绝覆盖：data/songs/${song.id}.json（如需覆盖请显式传入 --force）`);
  }

  fs.writeFileSync(targetFile, JSON.stringify(song, null, 2) + '\n', 'utf8');
  return { file: targetFile, song, stats };
}

function parseCliArgs(argv) {
  let inputFile = null;
  let force = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--force') {
      force = true;
    } else if (argv[i] === '--from' && argv[i + 1]) {
      inputFile = argv[i + 1];
      i += 1;
    } else if (!argv[i].startsWith('-') && !inputFile) {
      inputFile = argv[i];
    }
  }
  return { inputFile, force };
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const { inputFile, force } = parseCliArgs(process.argv.slice(2));
    if (!inputFile) {
      throw new Error('用法：node scripts/new-song.mjs <草稿.json> [--force]');
    }
    const projectRoot = fileURLToPath(new URL('..', import.meta.url));
    const draft = JSON.parse(fs.readFileSync(inputFile, 'utf8'));
    const { song, stats } = writeSongFromDraft({
      draft,
      dataDir: path.join(projectRoot, 'data'),
      force,
    });
    const totalTokens = song.lines.reduce((sum, l) => sum + l.tokens.length, 0);
    console.log(`已生成单曲文件：data/songs/${song.id}.json（${song.lines.length} 行，${totalTokens} 字词）`);
    console.log(
      `近音填充统计：标准映射表命中 ${stats.mapped}，草稿自定义 ${stats.supplied}，拼音自动拼写 ${stats.pinyinFallback}`,
    );
    if (stats.unmappedSyllables.size > 0) {
      console.log(`新音节（可按需补充至 data/near-map.json）：${[...stats.unmappedSyllables].join('、')}`);
    }
    if (stats.warnings.length > 0) {
      console.log(`近音人工复核提示（${stats.warnings.length} 项）：\n- ${stats.warnings.slice(0, 8).join('\n- ')}`);
    }
    console.log('\n前 3 行三行对照抽检：');
    for (const line of song.lines.slice(0, 3)) {
      console.log(`  词：${line.tokens.map(t => t.text).join(' ')}`);
      console.log(`  音：${line.tokens.map(t => t.phonetic || '·').join(' ')}`);
      console.log(`  近：${line.tokens.map(t => t.near || '·').join(' ')}\n`);
    }
    console.log(`请确保封面文件存在：public${song.cover}，然后运行 npm run check 验证。`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
