import { statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSongsFromDataDir } from './catalog-io.mjs';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const songs = loadSongsFromDataDir(join(projectRoot, 'data'));
const supported = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg']);
const failures = [];

for (const song of songs) {
  if (typeof song.cover !== 'string' || !song.cover.startsWith('/')) {
    failures.push(`${song.title}: cover 必须是以 / 开头的本地路径`);
    continue;
  }

  const assetPath = join(projectRoot, 'public', song.cover.slice(1));
  try {
    const stat = statSync(assetPath);
    if (!stat.isFile() || stat.size === 0) failures.push(`${song.title}: 封面文件为空或不是文件 (${song.cover})`);
    if (!supported.has(extname(assetPath).toLowerCase())) failures.push(`${song.title}: 不支持的封面格式 (${song.cover})`);
  } catch {
    failures.push(`${song.title}: 找不到封面文件 (${song.cover})`);
  }
}

if (failures.length) {
  console.error(`封面自检失败：\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

console.log(`封面自检通过：${songs.length} 首歌的本地封面均可用。`);
