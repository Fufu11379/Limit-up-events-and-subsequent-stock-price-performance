// 双向聚类（股票×月份）标准误 —— 月份簇更多、更可靠
const fs=require('fs'),path=require('path');
const ROOT='C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01';
const CSV=path.join(ROOT,'processed','事件样本.csv');
const T=M=>M[0].map((_,c)=>M.map(r=>r[c]));
const mm=(A,B)=>A.map(r=>T(B).map(bc=>r.reduce((s,v,i)=>s+v*bc[i],0)));
function inv(M){const n=M.length;let A=M.map((r,i)=>r.concat(Array(n).fill(0).map((_,j)=>i===j?1:0)));
 for(let i=0;i<n;i++){let p=i;for(let k=i+1;k<n;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;
 [A[i],A[p]]=[A[p],A[i]];const d=A[i][i]||1e-12;for(let j=0;j<2*n;j++)A[i][j]/=d;
 for(let k=0;k<n;k++)if(k!==i){const f=A[k][i];for(let j=0;j<2*n;j++)A[k][j]-=f*A[i][j];}}
 return A.map(r=>r.slice(n));}
function betaOf(y,X){const Xt=T(X),XtXi=inv(mm(Xt,X)),Xty=Xt.map(r=>r.reduce((s,v,i)=>s+v*y[i],0));
 return XtXi.map(r=>r.reduce((s,v,j)=>s+v*Xty[j],0));}
function meatOf(y,X,beta,cluster){const N=y.length,K=X[0].length;
 const e=y.map((yi,i)=>yi-X[i].reduce((s,x,k)=>s+x*beta[k],0));
 const g={};cluster.forEach((c,i)=>{(g[c]=g[c]||[]).push(i);});
 const meat=Array(K).fill(0).map(()=>Array(K).fill(0));
 for(const c in g){const idx=g[c];const Xge=Array(K).fill(0);
  for(let k=0;k<K;k++)for(const i of idx)Xge[k]+=X[i][k]*e[i];
  for(let a=0;a<K;a++)for(let b=0;b<K;b++)meat[a][b]+=Xge[a]*Xge[b];}
 return meat;}
function VfromMeat(X,meat,corr){const Xt=T(X),XtXi=inv(mm(Xt,X));
 return mm(mm(XtXi,meat),XtXi).map(r=>r.map(v=>v*corr));}

const lines=fs.readFileSync(CSV,'utf8').trim().split('\n');
const H=lines[0].split(',');const rows=[];
for(let i=1;i<lines.length;i++){const p=lines[i].split(',');const o={};
 H.forEach((h,j)=>o[h]=p[j]);for(const k of ['oneBoard','margin','year','size','mom','vol','car5','car20'])o[k]=+o[k];
 o.month=String(o.date).slice(0,6); rows.push(o);}
const D=rows.filter(o=>!isNaN(o.size)&&!isNaN(o.mom)&&!isNaN(o.vol)&&!isNaN(o.margin));
const years=[...new Set(D.map(o=>o.year))].sort();
const yDum=y=>years.slice(1).map(yr=>y===yr?1:0);
function buildX(o){return [1,o.oneBoard,o.size,o.mom,o.vol,o.margin,...yDum(o.year)];}
const stock=D.map(o=>o.code), mo=D.map(o=>o.month), sm=D.map(o=>o.code+'-'+o.month);
const N=D.length,K=buildX(D[0]).length;
const corrS=(4780/4779)*((N-1)/(N-K));

for(const [key,label] of [['car5','CAR(1,5)'],['car20','CAR(1,20)']]){
 const y=D.map(o=>o[key]),X=D.map(o=>buildX(o));
 const beta=betaOf(y,X);
 const mStock=meatOf(y,X,beta,stock), mMonth=meatOf(y,X,beta,mo), mSM=meatOf(y,X,beta,sm);
 const meatTW=mStock.map((r,i)=>r.map((v,j)=>v+mMonth[i][j]-mSM[i][j]));
 const V_tw=VfromMeat(X,meatTW,corrS);
 const se=V_tw.map((r,i)=>Math.sqrt(Math.max(r[i],0)));
 const t_tw=beta.map((b,i)=>b/se[i]);
 console.log(`${label}: 个股×月份双向聚类`);
 console.log(`  OneBoard t=${t_tw[1].toFixed(2)}   Size t=${t_tw[2].toFixed(2)}   Vol t=${t_tw[4].toFixed(2)}   Margin t=${t_tw[5].toFixed(2)}`);
}
