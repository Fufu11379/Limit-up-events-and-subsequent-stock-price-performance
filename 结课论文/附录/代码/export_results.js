// 导出全部回归结果到 CSV（表4 + 个股FE + 交互项）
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
  return { beta, t: beta.map((b,i)=>b/se[i]), N, G }; }

const lines=fs.readFileSync(CSV,'utf8').trim().split('\n');
const H=lines[0].split(','); const rows=[];
for(let i=1;i<lines.length;i++){ const p=lines[i].split(','); const o={};
  H.forEach((h,j)=>o[h]=p[j]);
  for(const k of ['oneBoard','margin','year','size','mom','vol','car5','car20']) o[k]=+o[k];
  rows.push(o); }
const D=rows.filter(o=>!isNaN(o.size)&&!isNaN(o.mom)&&!isNaN(o.vol)&&!isNaN(o.margin));
const years=[...new Set(D.map(o=>o.year))].sort();
const yDum=y=>years.slice(1).map(yr=>y===yr?1:0);

function buildX(o,withControls,inter=false){ let x=[1,o.oneBoard];
  if(withControls) x=x.concat([o.size,o.mom,o.vol,o.margin]);
  x=x.concat(yDum(o.year));
  if(inter) x.push(o.oneBoard*o.margin); return x; }
function names(withControls,inter=false){ let n=['常数项','OneBoard'];
  if(withControls) n=n.concat(['Size','Mom','Vol','Margin']);
  n=n.concat(years.slice(1).map(y=>`年${y}`));
  if(inter) n.push('OneBoard×Margin'); return n; }
function within(yv,Xv,firm){ const n=yv.length,K=Xv[0].length; const sum={},cnt={};
  for(let i=0;i<n;i++){ const f=firm[i]; cnt[f]=(cnt[f]||0)+1; sum[f]=sum[f]||{y:0,x:Array(K).fill(0)};
    sum[f].y+=yv[i]; for(let k=0;k<K;k++) sum[f].x[k]+=Xv[i][k]; }
  const yd=Array(n),Xd=Array(n).fill(0).map(()=>Array(K).fill(0));
  for(let i=0;i<n;i++){ const f=firm[i],c=cnt[f]; yd[i]=yv[i]-sum[f].y/c;
    for(let k=0;k<K;k++) Xd[i][k]=Xv[i][k]-sum[f].x[k]/c; }
  return {yd,Xd}; }

const out=[]; // [模型,变量,系数,t值,N]
function rec(label, nm, r){ nm.forEach((n,k)=>out.push([label,n,r.beta[k].toFixed(5),r.t[k].toFixed(3),r.N])); }
const cl=D.map(o=>o.code);

// 表4
rec('表4(1)CAR5无控制', names(false), ols(D.map(o=>o.car5), D.map(o=>buildX(o,false)), cl));
rec('表4(2)CAR5加控制', names(true),  ols(D.map(o=>o.car5), D.map(o=>buildX(o,true)),  cl));
rec('表4(3)CAR20无控制',names(false), ols(D.map(o=>o.car20),D.map(o=>buildX(o,false)), cl));
rec('表4(4)CAR20加控制',names(true),  ols(D.map(o=>o.car20),D.map(o=>buildX(o,true)),  cl));

// 个股FE（去掉截距）
{
  const Xf=D.map(o=>buildX(o,true)).map(r=>r.slice(1));
  const w=within(D.map(o=>o.car5),Xf,cl); rec('个股FE_CAR5', names(true).slice(1), ols(w.yd,w.Xd,cl));
  const w2=within(D.map(o=>o.car20),Xf,cl); rec('个股FE_CAR20', names(true).slice(1), ols(w2.yd,w2.Xd,cl));
}
// 交互项
rec('交互项_CAR20', names(true,true), ols(D.map(o=>o.car20),D.map(o=>buildX(o,true,true)),cl));

// 写 CSV
const csv=['模型,变量,系数,t值,样本量', ...out.map(r=>r.join(','))].join('\n');
const dest=path.join(ROOT,'processed','回归结果汇总.csv');
fs.writeFileSync(dest, csv, 'utf8');
console.log('已导出:', dest);
console.log('共', out.length, '条系数记录');
