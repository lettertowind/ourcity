#!/usr/bin/env node
// 内容检查：node tools/validate.mjs
// 改完 data/ 下的文件后跑一遍，能发现写错的 id、缺失的文件和没填的字段，并打印当前进度。
import fs from 'node:fs'; import path from 'node:path'; import { load, ROOT } from './_load.mjs';
const WM = load(); const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);
const exists = f => fs.existsSync(path.join(ROOT, f));

const ids = new Set();
for (const p of WM.pois) {
  if (ids.has(p.id)) err(`点位 id 重复：${p.id}`); ids.add(p.id);
  if (!Array.isArray(p.pos) || p.pos.length !== 2 || p.pos[0] < 119 || p.pos[0] > 121 || p.pos[1] < 29.5 || p.pos[1] > 31) err(`点位 ${p.id} 的坐标不在杭州范围内：${JSON.stringify(p.pos)}`);
  for (const r of p.routes || []) if (!WM.route(r)) err(`点位 ${p.id} 引用了不存在的路线 ${r}`);
  if (p.kind === 'cultural') {
    if (!['main', 'candidate'].includes(p.tier)) err(`文化点 ${p.id} 缺少 tier（main / candidate）`);
    if (!['planned', 'draft', 'verified'].includes(p.status)) err(`文化点 ${p.id} 的 status 不合法`);
    if (p.status !== 'planned' && !(p.story && p.story.length)) warn(`文化点 ${p.id} 没有正文，但状态不是 planned`);
    if (p.status === 'verified') {
      if (!(p.sources || []).length) err(`文化点 ${p.id} 标为已核对，但没有出处`);
      for (const s of p.sources || []) if (!s.verified || !s.edition || !s.page) err(`文化点 ${p.id} 标为已核对，但出处「${s.cite}」的版本、页码或 verified 未填`);
      if ((p.check || []).length) warn(`文化点 ${p.id} 标为已核对，但还有 ${p.check.length} 条待核对事项`);
    }
    for (const v of p.videos || []) if (!WM.video(v)) err(`文化点 ${p.id} 引用了不存在的短片 ${v}`);
    for (const img of (WM.poi(p.id).images || [])) {
      if (!exists(img.src)) err(`文化点 ${p.id} 的图片不存在：${img.src}`);
      if (!img.credit || !img.license) err(`文化点 ${p.id} 的图片缺少作者或授权：${img.src}`);
    }
  }
}
for (const r of WM.routes) {
  for (const s of r.segments) {
    if (!WM.tracks[s.track]) err(`路线 ${r.id} 的路段 ${s.id} 找不到轨迹 ${s.track}`);
    if (!['walk', 'bike', 'boat'].includes(s.mode)) err(`路段 ${s.id} 的 mode 不合法`);
    if (!['approach', 'core', 'return', 'alt'].includes(s.scope)) err(`路段 ${s.id} 的 scope 不合法`);
  }
  for (const s of r.stops) if (!WM.poi(s.poi)) err(`路线 ${r.id} 的站点 ${s.poi} 不存在`);
  for (const id of r.nearby || []) if (!WM.poi(id)) err(`路线 ${r.id} 的延伸点 ${id} 不存在`);
  // 相邻路段是否首尾相接
  for (const scope of ['core', 'full']) {
    const plan = WM.plan(r.id, scope);
    for (let i = 1; i < plan.segs.length; i++) {
      const a = plan.segs[i - 1].path, b = plan.segs[i].path, gap = WM.geo.dist(a[a.length - 1], b[0]);
      if (gap > 25) warn(`路线 ${r.id}（${scope}）：${plan.segs[i - 1].seg.id} 与 ${plan.segs[i].seg.id} 之间有 ${Math.round(gap)} 米缺口`);
    }
    for (const s of plan.stops) { const gap = WM.geo.dist(s.poi.pos, WM.geo.at(plan.path, plan.cum, s.d).pos); if (gap > 200) warn(`路线 ${r.id}（${scope}）：站点 ${s.poi.id} 离路线 ${Math.round(gap)} 米`); }
  }
}
for (const v of WM.videos) { for (const id of v.pois) if (!WM.poi(id)) err(`短片 ${v.id} 引用了不存在的点位 ${id}`); if (v.status === 'published' && !v.src && !v.embed) err(`短片 ${v.id} 标为已发布，但没有 src 或 embed`); if (v.src && !exists(v.src)) err(`短片 ${v.id} 的文件不存在：${v.src}`); }
for (const e of WM.events) { if (!WM.route(e.route)) err(`活动 ${e.id} 引用了不存在的路线`); if (e.status === 'done' && e.checkins == null) warn(`活动 ${e.id} 已举办，但没有填签到人数 checkins`); if (e.status !== 'done' && e.checkins) err(`活动 ${e.id} 尚未举办，却填了签到人数`); }
for (const m of WM.models || []) { if (!exists(m.file)) err(`模型文件不存在：${m.file}`); if (!m.author || !m.license || !m.source) err(`模型 ${m.id} 缺少作者、授权或来源`); }

const p = WM.progress();
console.log('\n水脉地图 · 内容检查\n');
console.log(`文化点    目标 ${p.target}｜已列入 ${p.listed}（行程主点 ${p.main}，候选 ${p.candidate}）｜初稿 ${p.drafted}｜待补充 ${p.planned}｜已核对 ${p.verified}｜待选定 ${p.open}`);
console.log(`主题短片  目标 ${p.videosTarget}｜已发布 ${p.videosPublished}`);
console.log(`路线活动  目标 ${p.eventsTarget}｜已举办 ${p.eventsDone}｜签到人次 ${p.attend} / ${p.attendTarget}`);
const withPhoto = WM.cultural().filter(x => (WM.poi(x.id).images || []).length).length;
console.log(`图片      ${withPhoto} / ${p.listed} 个文化点有照片，其余显示示意插画\n`);
for (const r of WM.routes) { const c = WM.plan(r.id, 'core'), f = WM.plan(r.id, 'full'); console.log(`${r.name.padEnd(10)} 景区内 ${WM.fmtKm(c.total).padStart(8)}，约 ${WM.fmtHours(c.totalMin)}｜全程 ${WM.fmtKm(f.total).padStart(7)}，约 ${WM.fmtHours(f.totalMin)}${c.hasDraft ? '｜含草拟路段' : ''}`); }
console.log('');
warns.forEach(w => console.log('提醒  ' + w)); errors.forEach(e => console.log('错误  ' + e));
console.log(errors.length ? `\n发现 ${errors.length} 个错误，请修正。` : `\n没有发现错误${warns.length ? `，有 ${warns.length} 条提醒` : ''}。`);
process.exit(errors.length ? 1 : 0);
