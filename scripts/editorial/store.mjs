import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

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

function replaceCatalog(file, original, songs, batch) {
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

export function updateCatalog(file, prepare) {
  const lock = file + '.lock';
  const lockFd = acquireLock(lock);
  try {
    try {
      fs.writeFileSync(lockFd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }) + '\n');
    } finally {
      fs.closeSync(lockFd);
    }
    const original = fs.readFileSync(file);
    const { songs, diff, status } = prepare(JSON.parse(original.toString('utf8')));
    if (!diff.length) return { batch: null, changes: 0, status };
    const batch = randomUUID();
    appendHistory(songs, diff, batch);
    replaceCatalog(file, original, songs, batch);
    return { batch, changes: diff.length, status };
  } finally {
    fs.unlinkSync(lock);
  }
}
