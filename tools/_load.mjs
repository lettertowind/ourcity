// 在 Node 里加载网站的数据与公共模块（网站本身不需要 Node，这只给检查和导出脚本用）
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function load() {
  const win = {}; win.window = win;
  win.document = { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
  win.location = { search: '', hash: '' };
  const ctx = vm.createContext(win);
  for (const f of ['js/config.js', 'data/tracks.js', 'data/routes.js', 'data/pois.js', 'data/media.js', 'data/project.js', 'data/scenes.js', 'js/core.js'])
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return win.WM;
}
