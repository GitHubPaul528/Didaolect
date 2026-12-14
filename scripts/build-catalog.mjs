import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadSongsFromDataDir,
  projectCatalogIndexEntry,
  projectPublicSong,
} from './catalog-io.mjs';

export function buildPublicCatalog({ dataDir, outDir }) {
  const songs = loadSongsFromDataDir(dataDir);
  const songsOutDir = path.join(outDir, 'songs');

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(songsOutDir, { recursive: true });

  const index = songs.map(projectCatalogIndexEntry);
  fs.writeFileSync(
    path.join(outDir, 'index.json'),
    JSON.stringify(index, null, 2) + '\n',
    'utf8',
  );

  for (const song of songs) {
    const publicSong = projectPublicSong(song);
    fs.writeFileSync(
      path.join(songsOutDir, `${song.id}.json`),
      JSON.stringify(publicSong, null, 2) + '\n',
      'utf8',
    );
  }

  return { count: songs.length, outDir };
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const projectRoot = fileURLToPath(new URL('..', import.meta.url));
  const result = buildPublicCatalog({
    dataDir: path.join(projectRoot, 'data'),
    outDir: path.join(projectRoot, 'public/catalog'),
  });
  console.log(`公开静态曲库已生成：${result.count} 首歌 -> public/catalog/`);
}
