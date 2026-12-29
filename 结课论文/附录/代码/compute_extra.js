// 补充：R²、F 值、异质性分组
const fs = require('fs');
const path = require('path');
const ROOT = 'C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01';
const CSV = path.join(ROOT, 'processed', '事件样本.csv');

const T = M => M[0].map((_,c)=>M.map(r=>r[c]));
const mm = (A,B) => A.map(r=>T(B).map(bc=>r.reduce((s,v,i)=>s+v*bc[i],0)));
function inv(M){ const n=M.length; let A=M.map((r,i)=>r.concat(Array(n).fill(0).map((_,j)=>i===j?1:0)));
  for(let i=0;i<n;i++){ let p=i; for(let k=i+1;k<n;k++) if(Math.abs(A[k][i])>Math.abs(A[p][i])) p=k;
    [A[i],A[p]]=[A[p],A[i]]; const d=A[i][i]||1e-12;
    for(let j=0;j<2*n;j++) A[i][j]/=d;
    for(let k=0;k<n;k++) if(k!==i){ const f=A[k][i]; for(let j=0;j<2*n;j++) A[k][j]-=f*A[i][j]; } }
  return A.map(r=>r.slice(n)); }
function ols(y,X,cluster){ const N=y.length,K=X[0].length;
  const Xt=T(X),XtX=mm(Xt,X),XtXi=inv(XtX);
  const Xty=Xt.map(r=>r.reduce((s,v,i)=>s+v*y[i],0));
  const beta=XtXi.map(r=>r.reduce((s,v,j)=>s+v*Xty[j],0));
  const e=y.map((yi,i)=>yi-X[i].reduce((s,x,k)=>s+x*beta[k],0));
  const g={}; y.forEach((_,i)=>{const c=cluster[i];(g[c]=g[c]||[]).push(i);});
  const G=Object.keys(g).length;
  const meat=Array(K).fill(0).map(()=>Array(K).fill(0));
  for(const c in g){ const idx=g[c]; const Xge=Array(K).fill(0);
    for(let k=0;k<K;k++) for(const i of idx) Xge[k]+=X[i][k]*e[i];
    for(let a=0;a<K;a++) for(let b=0;b<K;b++) meat[a][b]+=Xge[a]*Xge[b]; }
  const corr=(G/(G-1))*((N-1)/(N-K));
  const V=mm(mm(XtXi,meat),XtXi).map(r=>r.map(v=>v*corr));
  const se=V.map((r,i)=>Math.sqrt(Math.max(r[i],0)));
  const ybar=y.reduce((a,b)=>a+b,0)/N;
  const SST=y.reduce((s,v)=>s+(v-ybar)**2,0);
  const SSE=e.reduce((s,v)=>s+v*v,0);
  const R2=1-SSE/SST;
  const F=(R2/(K-1))/((1-R2)/(N-K));
  return { beta, t:beta.map((b,i)=>b/se[i]), R2, F, N }; }

const lines=fs.readFileSync(CSV,'utf8').trim().split('\n');
const H=lines[0].split(','); const rows=[];
for(let i=1;i<lines.length;i++){ const p=lines[i].split(','); const o={};
  H.forEach((h,j)=>o[h]=p[j]);
  for(const k of ['oneBoard','margin','year','size','mom','vol','car5','car20']) o[k]=+o[k];
  rows.push(o); }
const D=rows.filter(o=>!isNaN(o.size)&&!isNaN(o.mom)&&!isNaN(o.vol)&&!isNaN(o.margin));
const years=[...new Set(D.map(o=>o.year))].sort();
const yDum=y=>years.slice(1).map(yr=>y===yr?1:0);
function buildX(o,withControls){ let x=[1,o.oneBoard];
  if(withControls) x=x.concat([o.size,o.mom,o.vol,o.margin]);
  x=x.concat(yDum(o.year)); return x; }
const cl=D.map(o=>o.code);

console.log('=== R² 与 F 值 ===');
[['表4(1) CAR5无控制',false,'car5'],['表4(2) CAR5加控制',true,'car5'],
 ['表4(3) CAR20无控制',false,'car20'],['表4(4) CAR20加控制',true,'car20']].forEach(([nm,wc,key])=>{
  const r=ols(D.map(o=>o[key]), D.map(o=>buildX(o,wc)), cl);
  console.log(`  ${nm}: R²=${r.R2.toFixed(4)}  F=${r.F.toFixed(2)}`);
});

console.log('\n=== 异质性分组（CAR20 均值）===');
function mean(x){return x.reduce((a,b)=>a+b,0)/x.length;}
function grp(label, arr){ return {label, mean:mean(arr), n:arr.length}; }
function ttest2(a,b){ const ma=mean(a),mb=mean(b),va=(a.reduce((s,v)=>s+(v-ma)**2,0)/(a.length-1))/a.length, vb=(b.reduce((s,v)=>s+(v-mb)**2,0)/(b.length-1))/b.length;
  const t=(ma-mb)/Math.sqrt(va+vb); return {diff:ma-mb,t}; }

const sizeMed = D.map(o=>o.size).sort((a,b)=>a-b)[Math.floor(D.length/2)];
const small = D.filter(o=>o.size<=sizeMed).map(o=>o.car20);
const large = D.filter(o=>o.size>sizeMed).map(o=>o.car20);
console.log(`  小市值: mean=${(mean(small)*100).toFixed(2)}%  N=${small.length}`);
console.log(`  大市值: mean=${(mean(large)*100).toFixed(2)}%  N=${large.length}`);
console.log(`  差(小-大)=${(ttest2(small,large).diff*100).toFixed(2)}%  t=${ttest2(small,large).t.toFixed(2)}`);

const volMed = D.map(o=>o.vol).sort((a,b)=>a-b)[Math.floor(D.length/2)];
const lowV = D.filter(o=>o.vol<=volMed).map(o=>o.car20);
const highV = D.filter(o=>o.vol>volMed).map(o=>o.car20);
console.log(`  低波动: mean=${(mean(lowV)*100).toFixed(2)}%  N=${lowV.length}`);
console.log(`  高波动: mean=${(mean(highV)*100).toFixed(2)}%  N=${highV.length}`);
console.log(`  差(高-低)=${(ttest2(highV,lowV).diff*100).toFixed(2)}%  t=${ttest2(highV,lowV).t.toFixed(2)}`);
