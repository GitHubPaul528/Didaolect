import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from './validation/validate-catalog.mjs';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const result = validateCatalog({
  dataDir: path.join(projectRoot, 'data'),
  publicDir: path.join(projectRoot, 'public'),
});

if (!result.ok) {
  console.error(`曲库与封面自检失败：\n- ${result.errors.join('\n- ')}`);
  process.exit(1);
}

console.log(`封面与曲库自检通过：${result.count} 首歌的结构、ID 与本地封面均可用。`);
