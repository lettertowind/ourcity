// 一次性脚本：由原始 index.html 中的折线 + 高德骑行/步行规划结果生成 data/tracks.js
// One-off seeding script. Kept for provenance; day-to-day edits go straight into data/tracks.js.
const fs=require('fs'), vm=require('vm'), path=require('path');
const [,, legacyHtml, routesJson, outFile] = process.argv;
const html=fs.readFileSync(legacyHtml,'utf8');
const ctx={}; vm.createContext(ctx);
for (const name of ['walkPath1','boatLeg1','islandPath1','boatLeg2','islandPath2','boatLeg3','walkPath2']) {
  const m=html.match(new RegExp('var '+name+' = (\\[[\\s\\S]*?\\n        \\]);'));
  ctx[name]=vm.runInContext('('+m[1]+')',ctx);
}
const R=JSON.parse(fs.readFileSync(routesJson,'utf8'));
const toM=(a,b)=>{const k=Math.cos(a[1]*Math.PI/180)*111320;return Math.hypot((b[0]-a[0])*k,(b[1]-a[1])*110540)};
function dp(pts,tol){ if(pts.length<3) return pts; const keep=new Uint8Array(pts.length); keep[0]=keep[pts.length-1]=1; const st=[[0,pts.length-1]];
  while(st.length){const [a,b]=st.pop(); let md=0,mi=-1; const A=pts[a],B=pts[b]; const k=Math.cos(A[1]*Math.PI/180)*111320; const bx=(B[0]-A[0])*k,by=(B[1]-A[1])*110540; const L=Math.hypot(bx,by)||1e-9;
    for(let i=a+1;i<b;i++){const px=(pts[i][0]-A[0])*k,py=(pts[i][1]-A[1])*110540; let t=(px*bx+py*by)/(L*L); t=Math.max(0,Math.min(1,t)); const d=Math.hypot(px-t*bx,py-t*by); if(d>md){md=d;mi=i;}}
    if(md>tol){keep[mi]=1; st.push([a,mi],[mi,b]);}}
  return pts.filter((_,i)=>keep[i]); }
const join=(...ids)=>{const out=[]; ids.forEach(id=>R[id].path.forEach(p=>{const l=out[out.length-1]; if(!l||toM(l,p)>0.5) out.push(p);})); return out;};
const snap=(pts,a,b)=>{ pts=pts.slice(); if(a&&toM(pts[0],a)>0.5) pts.unshift(a); if(b&&toM(pts[pts.length-1],b)>0.5) pts.push(b); return pts; };
const P={ zju:[120.081964,30.302761], quyuan:[120.133082,30.251458], duanqiao:[120.151363,30.258164], sudi:[120.138170,30.243880], zhongshan:[120.143012,30.250286] };
const T={
  snow_bike_out: snap(dp(join('r1_bike_out'),3),P.zju,P.quyuan),
  snow_walk_sudi: ctx.walkPath1,
  snow_boat_1: ctx.boatLeg1, snow_isle_santan: ctx.islandPath1, snow_boat_2: ctx.boatLeg2, snow_isle_huxin: ctx.islandPath2, snow_boat_3: ctx.boatLeg3,
  snow_walk_baidi: ctx.walkPath2,
  snow_walk_beishan: snap(dp(join('r1_beishan_a','r1_beishan_b','r1_beishan_c'),1.5),P.duanqiao,P.quyuan),
  snow_bike_back: snap(dp(join('r1_bike_back'),3),P.quyuan,P.zju),
  snow_alt_shore: snap(dp(join('r1_alt_a','r1_alt_b'),1.5),P.sudi,P.zhongshan),
  tea_bike_out: dp(join('r2_bike_out'),3),
  tea_walk_1: dp(join('r2_w1'),1.5), tea_walk_2: dp(join('r2_w2'),1.5), tea_walk_3: dp(join('r2_w3'),1.5), tea_walk_4: dp(join('r2_w4'),1.5), tea_walk_5: dp(join('r2_w5'),1.5),
  tea_bike_back: dp(join('r2_bike_back'),3),
  river_bike_out: dp(join('r3_bike_out'),3),
  river_walk_hupao_in: dp(join('r3_w1'),1.5), river_walk_hupao_out: dp(join('r3_w1b'),1.5),
  river_bike_mid: dp(join('r3_bike_mid'),3),
  river_walk_jiuxi_in: dp(join('r3_w2'),1.5), river_walk_jiuxi_out: dp(join('r3_w2b'),1.5),
  river_walk_zhijiang: dp(join('r3_w3'),1.5),
  river_bike_back: dp(join('r3_bike_back'),3)
};
// 保证相邻段首尾相接
const chain=[['tea_bike_out','tea_walk_1','tea_walk_2','tea_walk_3','tea_walk_4','tea_walk_5','tea_bike_back'],['river_bike_out','river_walk_hupao_in','river_walk_hupao_out','river_bike_mid','river_walk_jiuxi_in','river_walk_jiuxi_out','river_walk_zhijiang','river_bike_back']];
chain.forEach(c=>{ for(let i=1;i<c.length;i++){ const prev=T[c[i-1]], cur=T[c[i]]; const gap=toM(prev[prev.length-1],cur[0]); if(gap>0.5){ console.log('gap',c[i-1],'→',c[i],gap.toFixed(1)+'m'); cur.unshift(prev[prev.length-1]); } } });
const len=p=>{let s=0;for(let i=1;i<p.length;i++)s+=toM(p[i-1],p[i]);return s;};
let out='/* 水脉地图 · 轨迹坐标（GCJ-02，高德坐标系）\n * 每条轨迹是一组 [经度, 纬度]。路线的段落划分与说明在 data/routes.js，这里只放坐标。\n * snow_walk_* / snow_boat_* / snow_isle_* 沿用项目原有 index.html 的折线；其余由高德骑行/步行规划草拟（2026-11），均待实地踏勘校准。\n */\nwindow.WM = window.WM || {};\nWM.tracks = {\n';
Object.keys(T).forEach((k,i,a)=>{ console.log(k.padEnd(24),String(T[k].length).padStart(4),'pts',(len(T[k])/1000).toFixed(2)+' km');
  out+='  '+k+': ['+T[k].map(p=>'['+p[0]+','+p[1]+']').join(',')+']'+(i<a.length-1?',':'')+'\n'; });
out+='};\n'; fs.writeFileSync(outFile,out); console.log('bytes',out.length);
// 中点（供之江路、北山街点位取位）
const mid=p=>{const L=len(p)/2;let s=0;for(let i=1;i<p.length;i++){const d=toM(p[i-1],p[i]);if(s+d>=L){const t=(L-s)/d;return [(p[i-1][0]+(p[i][0]-p[i-1][0])*t).toFixed(6),(p[i-1][1]+(p[i][1]-p[i-1][1])*t).toFixed(6)];}s+=d;}};
console.log('zhijiang mid',mid(T.river_walk_zhijiang),'beishan end a',R.r1_beishan_a.path.slice(-1)[0], 'hupao gate', T.river_walk_hupao_in[0], T.river_walk_hupao_in.slice(-1)[0], 'jiuxi', T.river_walk_jiuxi_in[0], T.river_walk_jiuxi_in.slice(-1)[0], 'tea1', T.tea_walk_1[0], T.tea_walk_1.slice(-1)[0], T.tea_walk_2.slice(-1)[0], T.tea_walk_3.slice(-1)[0], T.tea_walk_4.slice(-1)[0], 'qt', T.river_walk_zhijiang.slice(-1)[0], 'zju', T.tea_bike_out[0], T.river_bike_out[0]);
