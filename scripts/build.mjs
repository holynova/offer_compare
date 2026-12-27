import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'dist')
const publicFiles = [
  'index.html',
  'styles.css',
  'screenshot.png',
  'app.js',
  'backup.js',
  'changes.js',
  'charts.js',
  'comparison.js',
  'drafts.js',
  'editor.js',
  'example.js',
  'finance.js',
  'salary.js',
  'ui.js',
  'assets/mark.svg',
  'assets/icons.svg',
  'assets/bytedance.svg',
  'assets/tencent.svg',
  'assets/alibaba.svg',
  'assets/lobe-LICENSE.txt',
  'assets/lucide-LICENSE.txt',
]
rmSync(out, { recursive: true, force: true })
mkdirSync(join(out, 'assets'), { recursive: true })
for (const file of publicFiles) cpSync(join(root, file), join(out, file))
