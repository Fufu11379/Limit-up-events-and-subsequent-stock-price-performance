// 重新生成图表：去掉内部标题（图注已承担）、修复纵轴标签
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ROOT = 'C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01';
const CSV = path.join(ROOT, 'processed', '事件样本.csv');
const PROC = path.join(ROOT, 'processed');

// 读数据
const lines=fs.readFileSync(CSV,'utf8').trim().split('\n');
const H=lines[0].split(','); const rows=[];
for(let i=1;i<lines.length;i++){ const p=lines[i].split(','); const o={};
  H.forEach((h,j)=>o[h]=p[j]);
  for(const k of ['oneBoard','margin','car5','car10','car20','car60']) o[k]=+o[k];
  rows.push(o); }
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const pct=v=>{const p=+(v*100).toFixed(1);return p===0?'0.0%':p+'%';};

// 图1：CAR 走势（折线）
function lineChart(points, w, h){
  const L=70,R=30,T=24,B=56,plotW=w-L-R,plotH=h-T-B;
  const ys=points.map(p=>p.v), ymin=Math.min(...ys,0), ymax=Math.max(...ys,0);
  const pad=(ymax-ymin)*0.2||0.01, lo=ymin-pad, hi=ymax+pad;
  const X=i=>L+i/(points.length-1)*plotW, Y=v=>T+(hi-v)/(hi-lo)*plotH;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="SimSun,serif">`;
  s+=`<rect width="${w}" height="${h}" fill="#fff"/>`;
  for(let i=0;i<=4;i++){ const v=lo+(hi-lo)*i/4, y=Y(v);
    s+=`<line x1="${L}" y1="${y}" x2="${w-R}" y2="${y}" stroke="#eee"/>`;
    s+=`<text x="${L-8}" y="${y+4}" text-anchor="end" font-size="11" fill="#555">${pct(v)}</text>`; }
  const zy=Y(0); s+=`<line x1="${L}" y1="${zy}" x2="${w-R}" y2="${zy}" stroke="#999" stroke-dasharray="4,3"/>`;
  points.forEach((p,i)=>{ s+=`<text x="${X(i)}" y="${h-B+18}" text-anchor="middle" font-size="12">${p.label}</text>`; });
  const coords=points.map((p,i)=>`${X(i)},${Y(p.v)}`).join(' ');
  s+=`<polyline points="${coords}" fill="none" stroke="#c0392b" stroke-width="2.5"/>`;
  points.forEach((p,i)=>{ s+=`<circle cx="${X(i)}" cy="${Y(p.v)}" r="4" fill="#c0392b"/>`;
    s+=`<text x="${X(i)}" y="${Y(p.v)-8}" text-anchor="middle" font-size="11" fill="#333">${(p.v*100).toFixed(2)}%</text>`; });
  s+=`</svg>`; return s;
}
// 柱状图
function barChart(groups, w, h){
  const L=70,R=30,T=24,B=56,plotW=w-L-R,plotH=h-T-B;
  const ys=groups.map(g=>g.v), ymin=Math.min(...ys,0), ymax=Math.max(...ys,0);
  const pad=(ymax-ymin)*0.25||0.01, lo=ymin-pad, hi=ymax+pad;
  const Y=v=>T+(hi-v)/(hi-lo)*plotH;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="SimSun,serif">`;
  s+=`<rect width="${w}" height="${h}" fill="#fff"/>`;
  for(let i=0;i<=4;i++){ const v=lo+(hi-lo)*i/4, y=Y(v);
    s+=`<line x1="${L}" y1="${y}" x2="${w-R}" y2="${y}" stroke="#eee"/>`;
    s+=`<text x="${L-8}" y="${y+4}" text-anchor="end" font-size="11" fill="#555">${pct(v)}</text>`; }
  const zy=Y(0); s+=`<line x1="${L}" y1="${zy}" x2="${w-R}" y2="${zy}" stroke="#999" stroke-dasharray="4,3"/>`;
  const bw=Math.min(100, plotW/groups.length*0.45);
  groups.forEach((g,i)=>{ const cx=L+plotW*(i+0.5)/groups.length; const y=Y(g.v);
    s+=`<rect x="${cx-bw/2}" y="${Math.min(y,zy)}" width="${bw}" height="${Math.abs(zy-y)}" fill="${g.color}"/>`;
    s+=`<text x="${cx}" y="${g.v>=0?y-6:y+16}" text-anchor="middle" font-size="12" fill="#333">${(g.v*100).toFixed(2)}%</text>`;
    s+=`<text x="${cx}" y="${h-B+18}" text-anchor="middle" font-size="12">${g.label}</text>`; });
  s+=`</svg>`; return s;
}

const fig1 = lineChart([
  {label:'涨停后5日', v:mean(rows.map(o=>o.car5).filter(x=>!isNaN(x)))},
  {label:'涨停后10日', v:mean(rows.map(o=>o.car10).filter(x=>!isNaN(x)))},
  {label:'涨停后20日', v:mean(rows.map(o=>o.car20).filter(x=>!isNaN(x)))},
  {label:'涨停后60日', v:mean(rows.map(o=>o.car60).filter(x=>!isNaN(x)))},
], 620, 360);

const fig2 = barChart([
  {label:'一字板', v:mean(rows.filter(o=>o.oneBoard===1).map(o=>o.car5)), color:'#c0392b'},
  {label:'非一字板', v:mean(rows.filter(o=>o.oneBoard===0).map(o=>o.car5)), color:'#2980b9'},
], 520, 340);

const fig3 = barChart([
  {label:'非融资融券标的', v:mean(rows.filter(o=>o.margin===0).map(o=>o.car20)), color:'#c0392b'},
  {label:'融资融券标的', v:mean(rows.filter(o=>o.margin===1).map(o=>o.car20)), color:'#2980b9'},
], 520, 340);

const jobs=[['图1_CAR走势.svg',fig1],['图2_注意力_CAR5.svg',fig2],['图3_套利限制_CAR20.svg',fig3]];
(async()=>{
  for(const [name,svg] of jobs){
    fs.writeFileSync(path.join(PROC,name), svg);
    await sharp(Buffer.from(svg),{density:144}).png().toFile(path.join(PROC,name.replace('.svg','.png')));
    console.log('生成', name);
  }
})();
