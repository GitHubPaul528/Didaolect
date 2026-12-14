import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const outDir = path.join(projectRoot, 'out');
const distDir = path.join(projectRoot, 'dist');

if (!fs.existsSync(path.join(outDir, 'index.html'))) {
  console.error('静态导出产物缺失：未找到 out/index.html');
  process.exit(1);
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.cpSync(outDir, distDir, { recursive: true });

if (!fs.existsSync(path.join(distDir, 'index.html')) || !fs.existsSync(path.join(distDir, 'catalog/index.json'))) {
  console.error('dist/ 同步校验失败：缺少 index.html 或 catalog/index.json');
  process.exit(1);
}

console.log('纯静态部署目录已就绪：dist/（含 index.html 与 catalog/ 静态曲库）');
