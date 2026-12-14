import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSongFiles } from '../catalog-io.mjs';
import { validatePublication } from '../editorial.mjs';
import { validateTokenAlignment } from './phonetics.mjs';

const VALID_LANGUAGES = new Set(['粤语', '闽南语']);
const VALID_SINGERS = new Set(['女', '男', '合']);
const VALID_STATUSES = new Set(['legacy-unreviewed', 'pending-review', 'reviewed']);
const SUPPORTED_COVER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INITIAL_PATTERN = /^[A-Z]$/;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateCatalog({ dataDir, publicDir }) {
  const songsDir = path.join(dataDir, 'songs');
  const errors = [];

  if (!fs.existsSync(songsDir) || !fs.statSync(songsDir).isDirectory()) {
    return { ok: false, count: 0, errors: [`缺少曲库目录：${songsDir}`] };
  }

  const files = listSongFiles(songsDir);
  if (files.length === 0) {
    return { ok: false, count: 0, errors: ['data/songs/ 目录下至少需要 1 首歌曲 JSON 文件'] };
  }

  const resolvedPublicDir = path.resolve(publicDir);
  const seenSongIds = new Set();
  const seenNodeIds = new Set();

  for (const filePath of files) {
    const fileName = path.basename(filePath);
    const label = `data/songs/${fileName}`;
    let song;
    try {
      song = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
      errors.push(`${label}: JSON 解析失败 (${error.message})`);
      continue;
    }

    if (!song || typeof song !== 'object' || Array.isArray(song)) {
      errors.push(`${label}: 顶层必须是单个歌曲 JSON 对象`);
      continue;
    }

    if (!isNonEmptyString(song.id) || !SLUG_PATTERN.test(song.id)) {
      errors.push(`${label}: id 必须是小写字母、数字和连字符组成的 slug`);
    } else {
      if (fileName !== `${song.id}.json`) {
        errors.push(`${label}: 文件名必须与 song.id 一致（应为 ${song.id}.json）`);
      }
      if (seenSongIds.has(song.id)) {
        errors.push(`${label}: song.id 重复 (${song.id})`);
      }
      seenSongIds.add(song.id);
    }

    for (const field of ['title', 'artist', 'system', 'version', 'album', 'source', 'note']) {
      if (!isNonEmptyString(song[field])) {
        errors.push(`${label}: 缺少非空字符串字段 ${field}`);
      }
    }

    if (typeof song.initial !== 'string' || !INITIAL_PATTERN.test(song.initial)) {
      errors.push(`${label}: initial 必须是单个大写字母 A-Z`);
    }

    if (!VALID_LANGUAGES.has(song.language)) {
      errors.push(`${label}: language 必须是 粤语 或 闽南语`);
    }

    if (!Number.isInteger(song.year) || song.year < 1900 || song.year > 2100) {
      errors.push(`${label}: year 必须是 1900-2100 之间的整数`);
    }

    if (typeof song.url !== 'string' || !/^https?:\/\//.test(song.url)) {
      errors.push(`${label}: url 必须是以 http:// 或 https:// 开头的链接`);
    }

    if (song.aliases !== undefined) {
      if (!Array.isArray(song.aliases) || song.aliases.some(item => !isNonEmptyString(item))) {
        errors.push(`${label}: aliases 若存在必须是非空字符串数组`);
      }
    }

    if (typeof song.cover !== 'string' || !song.cover.startsWith('/')) {
      errors.push(`${label}: cover 必须是以 / 开头的本地路径`);
    } else {
      const assetPath = path.resolve(resolvedPublicDir, song.cover.slice(1));
      if (!assetPath.startsWith(resolvedPublicDir + path.sep)) {
        errors.push(`${label}: cover 路径不能越出 public/ 目录 (${song.cover})`);
      } else {
        try {
          const stat = fs.statSync(assetPath);
          if (!stat.isFile() || stat.size === 0) {
            errors.push(`${label}: 封面文件为空或不是普通文件 (${song.cover})`);
          }
          if (!SUPPORTED_COVER_EXTS.has(path.extname(assetPath).toLowerCase())) {
            errors.push(`${label}: 不支持的封面格式 (${song.cover})`);
          }
        } catch {
          errors.push(`${label}: 找不到封面文件 (${song.cover})`);
        }
      }
    }

    const editorial = song.editorial;
    if (!editorial || typeof editorial !== 'object' || Array.isArray(editorial)) {
      errors.push(`${label}: 缺少 editorial 对象`);
    } else {
      if (!VALID_STATUSES.has(editorial.status)) {
        errors.push(`${label}: editorial.status 无效 (${String(editorial.status)})`);
      }
      if (typeof editorial.versionConfirmed !== 'boolean') {
        errors.push(`${label}: editorial.versionConfirmed 必须是布尔值`);
      }
      if (!isNonEmptyString(editorial.rulesVersion)) {
        errors.push(`${label}: editorial.rulesVersion 必须是非空字符串`);
      }
      if (!Array.isArray(editorial.history)) {
        errors.push(`${label}: editorial.history 必须是数组`);
      }
      if (editorial.status === 'reviewed') {
        try {
          validatePublication(song);
        } catch (error) {
          errors.push(`${label}: 已审校歌曲证据不完整 (${error.message})`);
        }
      }
    }

    if (!Array.isArray(song.lines) || song.lines.length === 0) {
      errors.push(`${label}: lines 必须是非空数组`);
    } else {
      song.lines.forEach((line, lineIdx) => {
        if (!line || typeof line !== 'object' || !isNonEmptyString(line.id)) {
          errors.push(`${label}: 第 ${lineIdx + 1} 行缺少有效 id`);
        } else {
          if (seenNodeIds.has(line.id)) {
            errors.push(`${label}: 行/字词 id 全局重复 (${line.id})`);
          }
          seenNodeIds.add(line.id);
        }

        if (line?.singer !== undefined && !VALID_SINGERS.has(line.singer)) {
          errors.push(`${label}: 第 ${lineIdx + 1} 行 singer 仅允许 女 / 男 / 合`);
        }

        if (!Array.isArray(line?.tokens) || line.tokens.length === 0) {
          errors.push(`${label}: 第 ${lineIdx + 1} 行 tokens 必须是非空数组`);
          return;
        }

        line.tokens.forEach((token, tokenIdx) => {
          if (!token || typeof token !== 'object' || !isNonEmptyString(token.id)) {
            errors.push(`${label}: 第 ${lineIdx + 1} 行第 ${tokenIdx + 1} 个字词缺少有效 id`);
          } else {
            if (seenNodeIds.has(token.id)) {
              errors.push(`${label}: 行/字词 id 全局重复 (${token.id})`);
            }
            seenNodeIds.add(token.id);
          }

          if (!isNonEmptyString(token?.text)) {
            errors.push(`${label}: 第 ${lineIdx + 1} 行第 ${tokenIdx + 1} 个字词 text 不能为空`);
          }
          if (typeof token?.phonetic !== 'string' || typeof token?.near !== 'string') {
            errors.push(`${label}: 第 ${lineIdx + 1} 行第 ${tokenIdx + 1} 个字词 phonetic/near 必须是字符串`);
          } else if (VALID_LANGUAGES.has(song.language)) {
            const alignmentIssues = validateTokenAlignment(song.language, token);
            for (const issue of alignmentIssues) {
              errors.push(`${label}: 第 ${lineIdx + 1} 行第 ${tokenIdx + 1} 个字词 ${issue}`);
            }
          }
        });
      });
    }
  }

  return { ok: errors.length === 0, count: files.length, errors };
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const projectRoot = fileURLToPath(new URL('../..', import.meta.url));
  const result = validateCatalog({
    dataDir: path.join(projectRoot, 'data'),
    publicDir: path.join(projectRoot, 'public'),
  });
  if (!result.ok) {
    console.error(`曲库校验失败（共 ${result.errors.length} 项）：\n- ${result.errors.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`曲库与封面校验通过：${result.count} 首歌曲结构、ID 与本地封面均有效。`);
}
