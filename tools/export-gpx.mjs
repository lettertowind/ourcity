#!/usr/bin/env node
// 导出 GPX：node tools/export-gpx.mjs
// 把三条路线的「景区内」和「全程往返」各导出一份到 downloads/gpx/，坐标已转为 WGS-84。
// 网页上的「GPX 轨迹」按钮是现算的，这里导出的文件用于归档或单独分发；改了轨迹后重跑一次。
import fs from 'node:fs'; import path from 'node:path'; import { load, ROOT } from './_load.mjs';
const WM = load(); const out = path.join(ROOT, 'downloads/gpx'); fs.mkdirSync(out, { recursive: true });
for (const r of WM.routes) for (const scope of ['core', 'full']) {
  const name = `waterways-${r.id}-${scope === 'full' ? 'full' : 'scenic'}.gpx`, plan = WM.plan(r.id, scope);
  fs.writeFileSync(path.join(out, name), WM.gpx(r.id, scope));
  console.log(name.padEnd(34), WM.fmtKm(plan.total).padStart(8), plan.hasDraft ? '含草拟路段' : '');
}
