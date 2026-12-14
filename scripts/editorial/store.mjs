import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { listSongFiles } from '../catalog-io.mjs';

// A successful exclusive open gives this process ownership of the lock until
// the new catalog is visible. Never remove a lock created by another writer.
function acquireLock(lockPath) {
  try {
    return fs.openSync(lockPath, 'wx', 0o600);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error('曲库写锁已存在。请等待当前维护操作结束再重试；若进程曾异常终止，请先核对锁与备份。');
    }
    throw error;
  }
}

function appendHistory(songs, changes, batch) {
  const bySong = Map.groupBy(changes, change => change.songId);
  const at = new Date().toISOString();
  for (const song of songs) {
    const entries = bySong.get(song.id);
    if (entries) {
      song.editorial.history ??= [];
      song.editorial.history.push({ batch, at, changes: entries });
    }
  }
}

// If a write fails, discard only the file we successfully created.
function writeExclusive(file, contents, mode) {
  const fd = fs.openSync(file, 'wx', mode);
  try {
    try {
      fs.writeFileSync(fd, contents);
    } finally {
      fs.closeSync(fd);
    }
  } catch (error) {
    fs.unlinkSync(file);
    throw error;
  }
}

function replaceCatalogFile(file, original, songs, batch) {
  const backupDirectory = path.join(path.dirname(file), 'editorial-backups');
  const backup = path.join(backupDirectory, batch + '.json');
  const temporary = file + '.' + batch + '.tmp';
  // Stage the entire replacement next to the catalog, on the same filesystem.
  writeExclusive(temporary, JSON.stringify(songs, null, 2) + '\n', fs.statSync(file).mode & 0o777);
  try {
    fs.mkdirSync(backupDirectory, { recursive: true });
    writeExclusive(backup, original, 0o600);
    // Editors outside this CLI do not participate in our lock.
    if (!fs.readFileSync(file).equals(original)) {
      throw new Error('数据已变化，请重新读取曲库后重试');
    }
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function replaceCatalogDirectory(songsDir, originalsById, songs, diff, batch) {
  const touchedIds = new Set(diff.map(change => change.songId));
  const backupBatchDir = path.join(path.dirname(songsDir), 'editorial-backups', batch);
  const staged = [];
  try {
    for (const song of songs) {
      if (!touchedIds.has(song.id)) continue;
      const entry = originalsById.get(song.id);
      if (!entry) throw new Error(`未找到歌曲文件：${song.id}`);
      const temporary = `${entry.filePath}.${batch}.tmp`;
      writeExclusive(temporary, JSON.stringify(song, null, 2) + '\n', fs.statSync(entry.filePath).mode & 0o777);
      staged.push({ ...entry, temporary, song });
    }

    fs.mkdirSync(backupBatchDir, { recursive: true });
    for (const item of staged) {
      const backupFile = path.join(backupBatchDir, `${item.song.id}.json`);
      writeExclusive(backupFile, item.raw, 0o600);
    }

    for (const item of staged) {
      if (!fs.readFileSync(item.filePath).equals(item.raw)) {
        throw new Error('数据已变化，请重新读取曲库后重试');
      }
    }

    for (const item of staged) {
      fs.renameSync(item.temporary, item.filePath);
    }
  } finally {
    for (const item of staged) {
      fs.rmSync(item.temporary, { force: true });
    }
  }
}

export function updateCatalog(target, prepare) {
  const isDirectory = fs.existsSync(target) && fs.statSync(target).isDirectory();
  const lock = isDirectory
    ? path.join(path.dirname(target), 'songs.lock')
    : target + '.lock';
  const lockFd = acquireLock(lock);
  try {
    try {
      fs.writeFileSync(lockFd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + '\n');
    } finally {
      fs.closeSync(lockFd);
    }

    if (!isDirectory) {
      const original = fs.readFileSync(target);
      const { songs, diff, status } = prepare(JSON.parse(original.toString('utf8')));
      if (!diff.length) return { batch: null, changes: 0, status };
      const batch = randomUUID();
      appendHistory(songs, diff, batch);
      replaceCatalogFile(target, original, songs, batch);
      return { batch, changes: diff.length, status };
    }

    const files = listSongFiles(target);
    const originalsById = new Map();
    const loadedSongs = [];
    for (const filePath of files) {
      const raw = fs.readFileSync(filePath);
      const song = JSON.parse(raw.toString('utf8'));
      originalsById.set(song.id, { filePath, raw });
      loadedSongs.push(song);
    }

    const { songs, diff, status } = prepare(loadedSongs);
    if (!diff.length) return { batch: null, changes: 0, status };
    const batch = randomUUID();
    appendHistory(songs, diff, batch);
    replaceCatalogDirectory(target, originalsById, songs, diff, batch);
    return { batch, changes: diff.length, status };
  } finally {
    fs.unlinkSync(lock);
  }
}
