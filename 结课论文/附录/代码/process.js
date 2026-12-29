// 涨停事件与股价后续表现 —— 数据处理（Node.js）
// 数据：CSMAR 日个股回报率(2021-12-20~2026-12-18)、证券标识、融资融券明细(2022-12-19起)
const fs = require('fs');
const readline = require('readline');
const path = require('path');

const DATA = 'C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01\\data';
const OUT = 'C:\\Users\\Admin（无密码）\\Documents\\Trae-CN\\temp_20261219_01\\processed';
fs.mkdirSync(OUT, { recursive: true });

const WINDOWS = [5, 10, 20, 60];
const EPS = 1e-4;

function dateInt(s) { return parseInt(s.replace(/-/g, ''), 10); }

// ---------- 工具：矩阵运算 ----------
function matMul(A, B) {
  const m = A.length, n = A[0].length, p = B[0].length;
  const C = Array.from({ length: m }, () => new Array(p).fill(0));
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) {
    const a = A[i][k]; if (a !== 0) for (let j = 0; j < p; j++) C[i][j] += a * B[k][j];
  }
  return C;
}
function transpose(A) { return A[0].map((_, j) => A.map(r => r[j])); }
function matInv(A) {
  const n = A.length;
  let M = A.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c]; for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
  }
  return M.map(r => r.slice(n));
}
function olsCluster(X, y, cluster) {
  const N = X.length, K = X[0].length;
  const Xt = transpose(X), XtX = matMul(Xt, X), XtXinv = matInv(XtX);
  const beta = matMul(XtXinv, matMul(Xt, y.map(v => [v]))).map(r => r[0]);
  const u = new Array(N);
  for (let i = 0; i < N; i++) { let p = 0; for (let k = 0; k < K; k++) p += X[i][k] * beta[k]; u[i] = y[i] - p; }
  const groups = {};
  for (let i = 0; i < N; i++) { const g = cluster[i]; (groups[g] = groups[g] || []).push(i); }
  const meat = Array.from({ length: K }, () => new Array(K).fill(0));
  for (const g in groups) {
    const idx = groups[g], s = new Array(K).fill(0);
    for (const i of idx) for (let k = 0; k < K; k++) s[k] += X[i][k] * u[i];
    for (let k = 0; k < K; k++) for (let l = 0; l < K; l++) meat[k][l] += s[k] * s[l];
  }
  const V = matMul(matMul(XtXinv, meat), XtXinv);
  const G = Object.keys(groups).length;
  const adj = (G / (G - 1)) * ((N - 1) / (N - K));
  const se = [], t = [];
  for (let k = 0; k < K; k++) { se.push(Math.sqrt(V[k][k] * adj)); t.push(beta[k] / se[k]); }
  return { beta, se, t, N, K, G };
}

// ---------- 板块推断 ----------
function boardOf(code) {
  const c = code.toString();
  if (/^(300|301)/.test(c)) return '创业板';
  if (/^688/.test(c)) return '科创板';
  if (/^(8|43|92)/.test(c)) return '北交所';
  return '主板';
}
function limitPct(board) { return (board === '创业板' || board === '科创板') ? 0.20 : 0.10; }

// ---------- Pass 1: 市场等权收益率 ----------
async function pass1_market() {
  const sum = {}, cnt = {};
  for (let i = 0; i <= 6; i++) {
    const f = i === 0 ? 'TRD_Dalyr.csv' : `TRD_Dalyr${i}.csv`;
    await new Promise((res) => {
      const rl = readline.createInterface({ input: fs.createReadStream(path.join(DATA, f)) });
      let first = true;
      rl.on('line', (ln) => {
        if (first) { first = false; return; }
        if (!ln) return;
        const p = ln.trim().split(',').map(s => s.replace(/"/g, ''));
        const code = p[0].replace(/"/g, '');
        if (/^(8|43|92)/.test(code)) return;               // 剔除北交所
        const trd = p[9].replace(/"/g, '');
        if (trd !== '1') return;                            // 仅正常交易
        const d = dateInt(p[1].replace(/"/g, ''));
        const ret = parseFloat(p[8]);
        if (isNaN(ret)) return;
        sum[d] = (sum[d] || 0) + ret; cnt[d] = (cnt[d] || 0) + 1;
      });
      rl.on('close', res);
    });
  }
  const mkt = {};
  for (const d in sum) mkt[d] = sum[d] / cnt[d];
  return mkt;
}

// ---------- 融资融券标的集合（出现即视为标的） ----------
async function loadMarginSet() {
  const set = new Set();
  for (let i = 0; i <= 3; i++) {
    const f = i === 0 ? 'CHN_Stkmt_ddetails.csv' : `CHN_Stkmt_ddetails${i}.csv`;
    await new Promise((res) => {
      const rl = readline.createInterface({ input: fs.createReadStream(path.join(DATA, 'margin', f)) });
      let first = true;
      rl.on('line', (ln) => {
        if (first) { first = false; return; }
        if (!ln) return;
        const p = ln.trim().split(',').map(s => s.replace(/"/g, ''));
        set.add(p[2].replace(/"/g, ''));
      });
      rl.on('close', res);
    });
  }
  return set;
}

// ---------- 证券标识（行业/上市日） ----------
function loadInfo() {
  const map = {};
  const txt = fs.readFileSync(path.join(DATA, 'info', 'TRD_Co.csv'), 'utf8');
  const lines = txt.split('\n');
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i]) continue;
    const p = lines[i].split(',');
    map[p[0].replace(/"/g, '')] = { name: p[1].replace(/"/g, ''), listdt: p[2].replace(/"/g, ''), ind: p[3].replace(/"/g, '') };
  }
  return map;
}

// ---------- 每只股票序列处理 ----------
function processStock(rows, mkt, marginSet, info, events) {
  const n = rows.length;
  if (n < 60) return;
  const code = rows[0].code;
  const board = boardOf(code);
  const lim = limitPct(board);
  const infoRec = info[code] || null;
  const margin = marginSet.has(code) ? 1 : 0;
  // 金融行业剔除
  if (infoRec && /银行|证券|保险|金融/.test(infoRec.ind || '')) return;
  // 上市日（次新剔除）
  let listInt = infoRec && infoRec.listdt ? dateInt(infoRec.listdt) : null;

  const ret = rows.map(r => r.ret);
  const cumlog = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) cumlog[i + 1] = cumlog[i] + Math.log(1 + ret[i]);

  // 波动率（过去60日std）
  function volAt(t) {
    if (t < 59) return NaN;
    let m = 0; for (let j = t - 59; j <= t; j++) m += ret[j]; m /= 60;
    let s = 0; for (let j = t - 59; j <= t; j++) s += (ret[j] - m) ** 2;
    return Math.sqrt(s / 59);
  }

  for (let t = 1; t < n; t++) {
    const d = rows[t].date;
    if (listInt && d < listInt + 60) continue;              // 次新
    const pct = rows[t].close / rows[t - 1].close - 1;
    if (!(pct >= lim - EPS)) continue;                       // 未涨停
    if (t >= 2 && rows[t - 1].close / rows[t - 2].close - 1 >= lim - EPS) continue; // 连板跳过（只取首板）
    // AR = ret - mkt（市场调整模型）
    const mktRet = mkt[d] !== undefined ? mkt[d] : NaN;
    if (isNaN(mktRet)) continue;
    // 累计未来 AR（窗口）
    const car = {};
    for (const H of WINDOWS) {
      if (t + H >= n) { car[H] = NaN; continue; }
      let s = 0;
      for (let k = 1; k <= H; k++) {
        const dd = rows[t + k].date;
        const mr = mkt[dd] !== undefined ? mkt[dd] : 0;
        s += rows[t + k].ret - mr;
      }
      car[H] = s;
    }
    if (isNaN(car[60])) continue;                            // 需完整60日窗口
    // 一字板
    const r = rows[t];
    const oneBoard = (r.open === r.close && r.high === r.low) ? 1 : 0;
    // 特征
    const size = Math.log(r.cap + 1);
    const mom = (t >= 220) ? (Math.exp(cumlog[t - 21] - cumlog[t - 220]) - 1) : NaN;
    const vol = volAt(t);
    events.push({
      code, date: d, year: Math.floor(d / 10000), board, oneBoard, size, mom, vol, margin,
      car5: car[5], car10: car[10], car20: car[20], car60: car[60],
      abnRet: pct - mktRet
    });
  }
}

// ---------- Pass 2: 识别事件 ----------
async function pass2_events(mkt, marginSet, info) {
  const events = [];
  for (let i = 0; i <= 6; i++) {
    const f = i === 0 ? 'TRD_Dalyr.csv' : `TRD_Dalyr${i}.csv`;
    await new Promise((res) => {
      const rl = readline.createInterface({ input: fs.createReadStream(path.join(DATA, f)) });
      let first = true, buf = [], curCode = null;
      const flush = () => { if (buf.length) processStock(buf, mkt, marginSet, info, events); buf = []; };
      rl.on('line', (ln) => {
        if (first) { first = false; return; }
        if (!ln) return;
        const p = ln.trim().split(',').map(s => s.replace(/"/g, ''));
        const code = p[0].replace(/"/g, '');
        const trd = p[9].replace(/"/g, '');
        if (trd !== '1') return;
        const row = {
          code,
          date: dateInt(p[1].replace(/"/g, '')),
          open: parseFloat(p[2]), high: parseFloat(p[3]), low: parseFloat(p[4]),
          close: parseFloat(p[5]), cap: parseFloat(p[7]), ret: parseFloat(p[8])
        };
        if (curCode === null) curCode = code;
        if (code !== curCode) { flush(); curCode = code; }
        buf.push(row);
      });
      rl.on('close', () => { flush(); res(); });
    });
  }
  return events;
}

// ---------- 统计 ----------
function mean(x) { return x.reduce((a, b) => a + b, 0) / x.length; }
function std(x) { const m = mean(x); return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1)); }
function ttest(x) { const m = mean(x); const se = std(x) / Math.sqrt(x.length); return { m, t: m / se, n: x.length, sd: std(x) }; }

function quantile(x, q) { const s = [...x].sort((a, b) => a - b); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }

async function main() {
  console.log('>>> 计算市场等权收益率...');
  const mkt = await pass1_market();
  console.log(`    交易日 ${Object.keys(mkt).length} 天`);

  console.log('>>> 加载融资融券标的集合...');
  const marginSet = await loadMarginSet();
  console.log(`    融资融券标的 ${marginSet.size} 只`);

  console.log('>>> 加载证券标识...');
  const info = loadInfo();
  console.log(`    证券标识 ${Object.keys(info).length} 条`);

  console.log('>>> 识别涨停事件并计算 CAR...');
  const events = await pass2_events(mkt, marginSet, info);
  console.log(`    涨停事件样本 ${events.length} 个`);

  // ---- 描述性统计 ----
  const vars = ['car5', 'car10', 'car20', 'car60', 'oneBoard', 'size', 'mom', 'vol', 'margin'];
  const descRows = [];
  for (const v of vars) {
    const vals = events.map(e => e[v]).filter(x => x !== null && !isNaN(x));
    descRows.push({ var: v, n: vals.length, mean: mean(vals), sd: std(vals), min: Math.min(...vals), p50: quantile(vals, 0.5), max: Math.max(...vals) });
  }

  // ---- 事件研究（t检验） ----
  console.log('\n===== 事件研究：涨停后累计超额收益 =====');
  const esRows = [];
  for (const [H, key] of [[5, 'car5'], [10, 'car10'], [20, 'car20'], [60, 'car60']]) {
    const vals = events.map(e => e[key]).filter(x => !isNaN(x));
    const r = ttest(vals);
    esRows.push({ window: `CAR(1,${H})`, n: r.n, mean: r.m, sd: r.sd, t: r.t });
    console.log(`  CAR(1,${H}): N=${r.n} 均值=${r.m.toFixed(5)}  t=${r.t.toFixed(3)}`);
  }

  // ---- 截面回归 ----
  function regress(yKey, controls, feYear = true) {
    const data = events.filter(e => {
      if (isNaN(e[yKey])) return false;
      for (const c of controls) if (isNaN(e[c])) return false;
      return true;
    });
    if (data.length < 30) return { names: [], r: null, n: data.length };
    const years = [...new Set(data.map(e => e.year))].sort();
    const yearCols = feYear ? years.slice(1) : [];
    const X = data.map(e => [1, ...controls.map(c => e[c]), ...yearCols.map(y => (e.year === y ? 1 : 0))]);
    const y = data.map(e => e[yKey]);
    const cluster = data.map(e => e.code);
    const r = olsCluster(X, y, cluster);
    const names = ['const', ...controls, ...yearCols.map(y => 'year' + y)];
    return { names, r, n: data.length };
  }

  const CONTROLS = ['oneBoard', 'size', 'mom', 'vol', 'margin'];
  console.log('\n===== 截面回归 =====');
  const regOut = [];
  for (const [H, key] of [[5, 'car5'], [20, 'car20']]) {
    const { names, r, n } = regress(key, CONTROLS);
    console.log(`\n[被解释变量 CAR(1,${H})] N=${n}${r ? ` 聚类数=${r.G}` : ' 样本不足'}`);
    if (!r) continue;
    for (let k = 0; k < names.length; k++) {
      if (names[k] === 'const') continue;
      console.log(`  ${names[k]}: coef=${r.beta[k].toFixed(5)}  t=${r.t[k].toFixed(3)}`);
      regOut.push({ y: `CAR(1,${H})`, var: names[k], coef: r.beta[k], t: r.t[k], N: n });
    }
  }

  // ---- 输出 ----
  const csvHeader = ['code', 'date', 'year', 'board', 'oneBoard', 'size', 'mom', 'vol', 'margin', 'car5', 'car10', 'car20', 'car60'];
  const csvRows = events.map(e => csvHeader.map(h => e[h]).join(','));
  fs.writeFileSync(path.join(OUT, '事件样本.csv'), csvHeader.join(',') + '\n' + csvRows.join('\n'), 'utf8');

  fs.writeFileSync(path.join(OUT, '事件研究结果.csv'),
    '窗口,样本量,均值,标准差,t值\n' + esRows.map(r => `${r.window},${r.n},${r.mean},${r.sd},${r.t}`).join('\n'), 'utf8');

  fs.writeFileSync(path.join(OUT, '描述性统计.csv'),
    '变量,样本量,均值,标准差,最小值,中位数,最大值\n' + descRows.map(r => `${r.var},${r.n},${r.mean},${r.sd},${r.min},${r.p50},${r.max}`).join('\n'), 'utf8');

  fs.writeFileSync(path.join(OUT, '截面回归结果.csv'),
    '被解释变量,变量,系数,t值,N\n' + regOut.map(r => `${r.y},${r.var},${r.coef},${r.t},${r.N}`).join('\n'), 'utf8');

  console.log(`\n>>> 完成。事件样本 ${events.length} 个，已输出到 processed/ 目录`);
}

main().catch(e => { console.error(e); process.exit(1); });
