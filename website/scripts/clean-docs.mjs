import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(__dirname, '../docs');

const safeTargets = [
  path.join(docsDir, 'assets'),
  path.join(docsDir, 'index.html'),
  path.join(docsDir, 'favicon.svg'),
];

for (const target of safeTargets) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log(`[clean-docs] removed ${path.relative(docsDir, target)}`);
  }
}

console.log('[clean-docs] preserved docs/data, docs/images, and docs/backup');
