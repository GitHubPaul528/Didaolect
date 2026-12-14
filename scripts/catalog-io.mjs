import fs from 'node:fs';
import path from 'node:path';

export const PUBLIC_EDITORIAL_FIELDS = ['status', 'rulesVersion', 'reviewedAt', 'reviewer'];

export function resolveCatalogSource(dataDir) {
  const songsDir = path.join(dataDir, 'songs');
  if (fs.existsSync(songsDir) && fs.statSync(songsDir).isDirectory()) {
    return { mode: 'directory', target: songsDir };
  }
  const legacyFile = path.join(dataDir, 'songs.json');
  if (fs.existsSync(legacyFile) && fs.statSync(legacyFile).isFile()) {
    return { mode: 'file', target: legacyFile };
  }
  throw new Error(`未找到曲库目录或文件：${songsDir}`);
}

export function listSongFiles(songsDir) {
  return fs.readdirSync(songsDir)
    .filter(name => name.endsWith('.json') && !name.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map(name => path.join(songsDir, name));
}

export function loadSongsFromDataDir(dataDir) {
  const source = resolveCatalogSource(dataDir);
  if (source.mode === 'file') {
    return JSON.parse(fs.readFileSync(source.target, 'utf8'));
  }
  return listSongFiles(source.target).map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function projectPublicEditorial(editorial) {
  return {
    status: typeof editorial?.status === 'string' ? editorial.status : 'legacy-unreviewed',
    rulesVersion: typeof editorial?.rulesVersion === 'string' ? editorial.rulesVersion : '',
    reviewedAt: typeof editorial?.reviewedAt === 'string' ? editorial.reviewedAt : null,
    reviewer: typeof editorial?.reviewer === 'string' ? editorial.reviewer : null,
  };
}

export function projectCatalogIndexEntry(song) {
  const entry = {
    id: song.id,
    title: song.title,
    initial: song.initial,
    artist: song.artist,
    language: song.language,
    system: song.system,
    version: song.version,
    album: song.album,
    cover: song.cover,
    year: song.year,
    source: song.source,
    url: song.url,
    note: song.note,
    editorial: projectPublicEditorial(song.editorial),
  };
  if (Array.isArray(song.aliases) && song.aliases.length > 0) {
    entry.aliases = song.aliases;
  }
  return entry;
}

export function projectPublicSong(song) {
  return {
    ...projectCatalogIndexEntry(song),
    lines: song.lines,
  };
}
