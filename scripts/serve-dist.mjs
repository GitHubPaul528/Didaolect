import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const distDir = path.join(projectRoot, 'dist');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function parseArgs(argv) {
  let hostname = '127.0.0.1';
  let port = 3000;
  for (let i = 0; i < argv.length; i += 1) {
    if ((argv[i] === '--hostname' || argv[i] === '-H') && argv[i + 1]) {
      hostname = argv[i + 1];
      i += 1;
    } else if ((argv[i] === '--port' || argv[i] === '-p') && argv[i + 1]) {
      port = Number(argv[i + 1]);
      i += 1;
    }
  }
  return { hostname, port };
}

const { hostname, port } = parseArgs(process.argv.slice(2));

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('未找到 dist/index.html，请先运行 npm run build');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${hostname}:${port}`);
  let relPath = decodeURIComponent(url.pathname);
  if (relPath === '/') relPath = '/index.html';

  const resolved = path.resolve(distDir, relPath.slice(1));
  if (!resolved.startsWith(distDir + path.sep) && resolved !== distDir) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let filePath = resolved;
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' };
  if (relPath === '/index.html' || relPath === '/catalog/index.json') {
    headers['Cache-Control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, hostname, () => {
  console.log(`VerseTongue 静态预览已启动：http://${hostname}:${port}/`);
});
