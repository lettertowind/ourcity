#!/usr/bin/env node
// 把下载的原始 glb 模型压成适合网页的版本（只在更换或新增三维模型时才需要）。
//
// 用法：
//   1. 在 Sketchfab 等模型库下载 glb 原文件（注意授权：只用 CC0 / CC BY / CC BY-SA 等允许再分发的），
//      放到任意目录，例如 ./raw-models/pavilion.glb
//   2. 在一个临时目录安装依赖：npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
//   3. node tools/build-models.mjs ./raw-models ./assets/models
//   4. 在 data/media.js 的 WM.models 里登记作者、授权与来源；在 js/tour-models.js 的 SPECS / PLACES 里使用。
//
// 处理内容：只保留底色贴图、缩小贴图并转 WebP、适度减面、顶点量化。带骨骼动画的模型（如行人）只保留 walk / idle 两段动画。
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, quantize, textureCompress, flatten, join, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs'; import path from 'node:path';

const [,, inDir = './raw-models', outDir = './assets/models'] = process.argv;
// 每个模型的贴图边长与减面比例；没列出的用 DEFAULT
const JOBS = { pavilion: { tex: 384, ratio: 0.55 }, barge: { tex: 512, ratio: 0.6 }, bridge: { tex: 1024, ratio: 0.5 }, boat: { tex: 256 }, willow: { tex: 1024 }, lantern: { tex: 512 }, walker: { tex: 512, animated: ['walk', 'idle'] } };
const DEFAULT = { tex: 512, ratio: 1 };

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
fs.mkdirSync(outDir, { recursive: true });
for (const file of fs.readdirSync(inDir).filter(f => f.endsWith('.glb'))) {
  const name = path.basename(file, '.glb'), job = Object.assign({}, DEFAULT, JOBS[name]);
  const doc = await io.read(path.join(inDir, file)), root = doc.getRoot();
  root.listMaterials().forEach(m => {
    m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); m.setMetallicFactor(0); m.setRoughnessFactor(0.92);
    m.listExtensions().forEach(e => { try { m.setExtension(e.extensionName, null); } catch (_) {} });
  });
  const tex = textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [job.tex, job.tex], quality: 80 });
  if (job.animated) {
    root.listAnimations().forEach(a => { if (!job.animated.includes(a.getName())) { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); } });
    await doc.transform(resample(), prune({ keepLeaves: true }), tex);          // 带骨骼的模型不做合并与量化，避免破坏蒙皮
  } else {
    const steps = [dedup(), prune(), flatten(), join(), weld()];
    if (job.ratio < 1) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: job.ratio, error: 0.0008 }));
    steps.push(tex, prune(), quantize());
    await doc.transform(...steps);
  }
  const out = path.join(outDir, name + '.glb'); await io.write(out, doc);
  let tris = 0; root.listMeshes().forEach(m => m.listPrimitives().forEach(p => { const i = p.getIndices(); tris += (i ? i.getCount() : p.getAttribute('POSITION').getCount()) / 3; }));
  console.log(name.padEnd(10), String(Math.round(fs.statSync(out).size / 1024)).padStart(5) + ' KB', '｜三角面', Math.round(tris));
}
