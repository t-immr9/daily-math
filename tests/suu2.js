// 毎日3分数学(数学II)の検査。移す前の daily-math-drill/tests/check.js の検査を、そのまま移したもの。
// 変えたのは読みこみ方(core/figs.js → suu2/data.js → core/drill.js)と、スクリプトの文字を調べる先だけ。
// 単独では動かさない。node tests/run.js から呼ばれる。
const fs = require('fs'), path = require('path');
const { load, source } = require('./lib');
module.exports = function (T) {
const ok = T.ok;
// script: 共通エンジン。html: この科目で生徒に届くすべての文字(「振幅」などの言葉の検査用)
const script = source('core/drill.js'), html = [source('suu2/index.html'), source('suu2/data.js'), source('core/drill.js'), source('core/figs.js'), source('core/drill.css')].join('\n');
let app;
try { app = load('suu2'); ok('スクリプトが読み込める', true); }
catch (e) { ok('スクリプトの読み込みでエラー', false, e.message); return { typed: 0 }; }
const run = app.run;

// ---- 1. 記録(スタンプ)を守るための約束 ----
ok('保存名が daily-math-v2-progress のまま(変えるとスタンプが消える)', run('STORAGE') === 'daily-math-v2-progress');
ok('スタンプの記録の形 {completed:true,score} のまま', /P\.days\[key\]\s*=\s*\{\s*completed:\s*true,\s*score\s*\}/.test(script));
ok('「振幅」という言葉を使っていない', !html.includes('振幅'));

// ---- 2. 問題データ ----
const Q = run('Q.map(q=>({id:q.id,u:q.u,t:q.t,g:q.g,q:q.q,i:q.i,m:q.m,a:q.a,f:q.f,x:q.x,k:q.k}))');
const ids = new Set(); let dup = 0; Q.forEach(q => { if (ids.has(q.id)) dup++; ids.add(q.id); });
ok('問題IDに重複がない', dup === 0, dup + '件');
ok('問題IDは英数字・記号のみ(引き継ぎコードのため)', Q.every(q => /^[\x20-\x7e]+$/.test(q.id)));
const PLAN = run('PLAN.map(e=>({id:e.id,u:e.u,t:e.t,name:e.name,n:pool(e).length}))');
PLAN.forEach(e => ok(`単元「${e.name}」に問題がある`, e.n > 0));

// ---- 3. 答えの数学的な正しさ ----
const V = { θ: 0.37, α: 0.81, β: 1.23 };
const ev = (s, v) => { v = Object.assign({}, V, v || {}); return eval(s.replace(/−/g, '-').replace(/＋/g, '+').replace(/√(\d+)/g, 'Math.sqrt($1)')
  .replace(/(\d+)\/(\d+)π/g, '($1*Math.PI/$2)').replace(/π\/(\d+)/g, '(Math.PI/$1)').replace(/(\d)\(/g, '$1*(')
  .replace(/(sin|cos|tan)²([θαβ])/g, 'Math.pow(Math.$1(V.$2),2)').replace(/(sin|cos|tan)([θαβ])/g, 'Math.$1(V.$2)')
  .replace(/(?<!\.)(sin|cos|tan)\(/g, 'Math.$1(').replace(/(?<![.\w])[θαβ]/g, 'V.$&').replace(/([\d)])(?=Math\.)/g, '$1*').replace(/(\))(?=\d)/g, '$1*')); };
const nr = (n, x) => x < 0 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n);
const num = s => eval(s.replace(/−/g, '-').replace(/\[(\d)\]√\{([^{}]*)\}/g, 'nr($1,($2))').replace(/√\{([^{}]*)\}/g, 'Math.sqrt($1)')
  .replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/\^\{([^{}]*)\}/g, '**($1)').replace(/×/g, '*').replace(/÷/g, '/'));
const letters = (s, A, B) => eval(s.replace(/−/g, '-').replace(/\^\{([^{}]*)\}/g, '**($1)').replace(/×/g, '*').replace(/÷/g, '/')
  .replace(/a/g, `(${A})`).replace(/b/g, `(${B})`).replace(/\)\(/g, ')*(').replace(/(\d)\(/g, '$1*(').replace(/\)(\d)/g, ')*$1'));
const stored = q => q.m === 'f' ? num(q.f[0][0]) / num(q.f[0][1]) : num(q.a[0]);
const close = (x, y) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x));
for (const q of Q) {
  try {
    let m;
    if (q.u === 'exlog' && q.t === 'l') {
      for (const [A, B] of [[1.7, 0.6], [2.3, 1.9]]) {
        const l = letters(q.q, A, B), r = q.m === 'f' ? letters(q.f[0][0], A, B) / letters(q.f[0][1], A, B) : letters(q.a[0], A, B);
        ok('計算: ' + q.q, close(l, r), `${l} ≠ ${r}`);
      }
      if (q.m === 'f') ok('マイナス乗は分数で答える形: ' + q.q, !/[−-]/.test(q.f[0].join('')));
    } else if (q.u === 'exlog' && q.t === 'x') {
      m = /^(\d)\^\{x\}＝(.+)$/.exec(q.q); ok('計算: ' + q.q, close(Math.pow(+m[1], +q.a[0]), num(m[2])));
    } else if (q.u === 'exlog') {
      ok('計算: ' + q.q, close(num(q.q), stored(q)), `${num(q.q)} ≠ ${stored(q)}`);
      const v = Math.abs(stored(q)), big = v < 1 ? Math.round(1 / v) : v;
      ok('答えが216以内: ' + q.q, big <= 216);
    } else if ((m = /^(sin|cos|tan) (\d+)°$/.exec(q.q))) {
      ok('計算: ' + q.q, close(Math[m[1]](m[2] * Math.PI / 180), q.m === 'f' ? ev(q.f[0][0]) / ev(q.f[0][1]) : ev(q.a[0])));
      if (q.m === 'f') q.f.forEach(z => ok('別の書き方も同じ値: ' + q.q, close(ev(z[0]) / ev(z[1]), ev(q.f[0][0]) / ev(q.f[0][1]))));
    } else if (q.t === 'p' || q.t === 'd') {
      const l = ev(q.q.replace(/^(sin|cos|tan) 2θ$/, (_, f) => `${f}(2*θ)`)), r = q.m === 'f' ? ev(q.f[0][0]) / ev(q.f[0][1]) : ev(q.a[0]);
      ok('公式: ' + q.q + (q.i ? '(' + q.i + ')' : ''), close(l, r));
    } else if (q.t === 's') {
      for (const th of [0.2, 1.1, 2.5]) q.a.forEach(z => ok('合成: ' + q.q + ' = ' + z, close(ev(q.q.replace(/\s/g, ''), { θ: th }), ev(z, { θ: th }))));
      q.a.forEach(z => { // 角は −π＜α≤π
        let m2 = /θ([+-])(\d*)π\/(\d+)\)$/.exec(z) || /θ([+-])(\d+)\/(\d+)π\)$/.exec(z);
        const k = (m2[2] === '' ? 1 : +m2[2]) / +m2[3] * (m2[1] === '-' ? -1 : 1);
        ok('合成の角が −π＜α≤π: ' + z, k > -1 && k <= 1);
      });
    }
  } catch (e) { ok('チェック中にエラー: ' + q.q, false, e.message); }
}

// ---- 3b. 微分法と積分法(3学期)の答えを、問題文から別の計算(数値微分・数値積分・根の探索)で確かめる ----
// 問題を作った Python(sympy)の計算は使わない。問題文の式を JavaScript の式に直して、その場で計算する
const CQ = Q.filter(q => q.u === 'calc');
const toJS = s => s.replace(/−/g, '-').replace(/＋/g, '+').replace(/×/g, '*')
  .replace(/(\([^()]*\))\^\{(\d+)\}/g, '($1**$2)').replace(/([xtha])\^\{(\d+)\}/g, '($1**$2)')
  .replace(/(\d|\)|[xtha])(?=[(xtha])/g, '$1*');
const fn = (s, v = 'x') => Function(v, 'a', 'return ' + toJS(s));
const val = q => q.m === 'f' ? Number(q.f[0][0].replace('−', '-')) / Number(q.f[0][1]) : Number(q.a[0].replace(/−/g, '-'));
const vals = q => q.a[0].replace(/−/g, '-').split('，').map(Number).sort((p, r) => p - r);
const deriv = (f, x) => (-f(x + 2e-3) + 8 * f(x + 1e-3) - 8 * f(x - 1e-3) + f(x - 2e-3)) / 12e-3;   // 5点の差分(3次までの多項式で正確)
const simpson = (f, A, B, n = 2000) => { const d = (B - A) / n; let s = f(A) + f(B); for (let k = 1; k < n; k++) s += (k % 2 ? 4 : 2) * f(A + k * d); return s * d / 3; };
const near = (p, r, e = 1e-6) => Math.abs(p - r) <= e * Math.max(1, Math.abs(r));
const crit = f => { const out = []; for (let x = -12; x < 12; x += 1e-3) { const p = deriv(f, x), r = deriv(f, x + 1e-3); if (p === 0 || p * r < 0) { let lo = x, hi = x + 1e-3; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (deriv(f, lo) * deriv(f, m) <= 0) hi = m; else lo = m; } const c = Math.round(lo * 1e6) / 1e6; if (!out.some(z => Math.abs(z - c) < 1e-4)) out.push(c); } } return out; };
const zeros = f => { const out = [], add = c => { if (!out.some(z => Math.abs(z - c) < 1e-4)) out.push(c); };
  for (let x = -12; x < 12; x += 1e-3) { const p = f(x), r = f(x + 1e-3); if (p * r < 0) { let lo = x, hi = x + 1e-3; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } add(lo); } }
  crit(f).forEach(c => { if (Math.abs(f(c)) < 1e-6) add(c); });            // 重解(x 軸に接する)
  return out.sort((p, r) => p - r); };
const areaAbs = (h, A, B) => { const cut = [A, ...zeros(h).filter(z => z > A + 1e-9 && z < B - 1e-9), B]; let s = 0; for (let k = 0; k + 1 < cut.length; k++) s += Math.abs(simpson(h, cut[k], cut[k + 1])); return s; };
const polyEq = (s1, s2, v = 'x') => { const f = fn(s1, v), g = fn(s2, v); return [-2, -0.5, 0, 1, 2.5, 3].every(x => near(f(x), g(x), 1e-9)); };
let calcChecked = 0;
for (const q of CQ) {
  const s = q.q, tag = '微分法と積分法: ' + s; let m, ok2 = null;
  try {
    if ((m = /^f\(x\)＝(.+) で，x が (−?\d+) から (−?\d+) まで変化するとき$/.exec(s))) { const f = fn(m[1]), A = +m[2].replace('−', '-'), B = +m[3].replace('−', '-'); ok2 = near((f(B) - f(A)) / (B - A), val(q)); }
    else if ((m = /^lim_\{h→0\}(.+)$/.exec(s))) { const f = fn(m[1], 'h'); ok2 = near(f(1e-7), val(q), 1e-5) && near(f(-1e-7), val(q), 1e-5); }
    else if ((m = /^([ys])＝(.+)$/.exec(s))) { const v = m[1] === 's' ? 't' : 'x', f = fn(m[2], v), g = fn(q.a[0], v); ok2 = [-2, -1, 0.5, 1.5, 3].every(x => near(deriv(f, x), g(x))); }
    else if ((m = /^f\(x\)＝(.+) のとき，f′\((−?\d+)\)$/.exec(s))) ok2 = near(deriv(fn(m[1]), +m[2].replace('−', '-')), val(q));
    else if ((m = /^曲線 y＝(.+) 上の点 \((−?\d+), (−?\d+)\) における接線$/.exec(s))) { const f = fn(m[1]), A = +m[2].replace('−', '-'), B = +m[3].replace('−', '-'), L = fn(q.a[0]);
      ok2 = near(f(A), B) && near(L(A), B) && near(L(A + 1) - L(A), deriv(f, A)) && near(L(A + 2) - 2 * L(A + 1) + L(A), 0); }
    else if ((m = /^f\(x\)＝(.+?) (の(極大|極小)値|が(極大|極小)値をとる x の値)$/.exec(s))) { const f = fn(m[1]), kind = m[3] || m[4];
      const cs = crit(f).filter(c => { const p = deriv(f, c - 0.01), r = deriv(f, c + 0.01); return kind === '極大' ? p > 0 && r < 0 : p < 0 && r > 0; });
      ok2 = cs.length === 1 && (m[3] ? near(f(cs[0]), val(q)) : near(cs[0], val(q), 1e-5)); }
    else if ((m = /^f\(x\)＝(.+) \((−?\d+)≦x≦(−?\d+)\) の(最大|最小)値$/.exec(s))) { const f = fn(m[1]), A = +m[2].replace('−', '-'), B = +m[3].replace('−', '-'), ys = [];
      for (let k = 0; k <= 30000; k++) ys.push(f(A + (B - A) * k / 30000)); ok2 = near(m[4] === '最大' ? Math.max(...ys) : Math.min(...ys), val(q)); }
    else if ((m = /^f\(x\)＝(.+) が x＝(−?\d+) で極値をとる$/.exec(s))) { const p = +m[2].replace('−', '-'), A = val(q), f = x => fn(m[1])(x, A);
      ok2 = near(deriv(f, p), 0, 1e-6) && deriv(f, p - 0.01) * deriv(f, p + 0.01) < 0; }
    else if ((m = /^(.+)＝0$/.exec(s))) { const z = zeros(fn(m[1]));
      ok2 = /個数/.test(q.i) ? z.length === val(q) : (vals(q).length === z.length && vals(q).every((r, k) => near(r, z[k], 1e-5) && Math.abs(fn(m[1])(r)) < 1e-9)); }
    else if ((m = /^∫(.+)dx＝□x\^\{(\d)\}＋C$/.exec(s))) { const f = fn(m[1]), k = +m[2]; ok2 = [-1, 0.5, 2].every(x => near(val(q) * k * x ** (k - 1), f(x))); }
    else if ((m = /^∫(?!_)(.+)d([xt])$/.exec(s))) { const v = m[2], f = fn(m[1], v), g = fn(q.a[0].replace(/\+C$/, ''), v); ok2 = /\+C$/.test(q.a[0]) && [-2, -1, 0.5, 1.5, 3].every(x => near(deriv(g, x), f(x))); }
    else if ((m = /^F′\(x\)＝(.+)，F\((−?\d+)\)＝(−?\d+) を満たす関数 F\(x\)$/.exec(s))) { const f = fn(m[1]), F = fn(q.a[0]); ok2 = near(F(+m[2].replace('−', '-')), +m[3].replace('−', '-')) && [-2, 0.5, 2].every(x => near(deriv(F, x), f(x))); }
    else if ((m = /^d\/dx∫_\{(\d+)\}\^\{x\}\((.+)\)dt$/.exec(s))) { const f = fn(m[2], 't'), A = +m[1], G = x => simpson(f, A, x); ok2 = [-1, 0.5, 2].every(x => near(deriv(G, x), fn(q.a[0])(x), 1e-5)); }
    else if (/^∫_\{/.test(s)) {   // 定積分と、その和・差
      let total = 0; const re = /([＋−]?)∫_\{(−?\d+)\}\^\{(−?\d+)\}(.+?)dx/g; let mm, rest = s;
      while ((mm = re.exec(s))) { const body = mm[4]; total += (mm[1] === '−' ? -1 : 1) * simpson(fn(body), +mm[2].replace('−', '-'), +mm[3].replace('−', '-')); rest = rest.replace(mm[0], ''); }
      ok2 = rest === '' && near(total, val(q)); }
    else if ((m = /^放物線 y＝(.+?) と x 軸(?:，2直線 x＝(−?\d+)，x＝(−?\d+)|，直線 x＝(−?\d+))? ?で囲まれた(2つの部分の面積の和|部分)$/.exec(s))) { const f = fn(m[1]), z = zeros(f);
      const A = m[2] ? +m[2].replace('−', '-') : z[0], B = m[3] ? +m[3].replace('−', '-') : m[4] ? +m[4].replace('−', '-') : z[z.length - 1];
      ok2 = near(areaAbs(f, A, B), val(q), 1e-6) && (!!m[4] === (m[5] === '2つの部分の面積の和')); }
    else if ((m = /^放物線 y＝(.+?) と(直線|放物線) y＝(.+) で囲まれた部分$/.exec(s))) { const f = fn(m[1]), g = fn(m[3]), h = x => f(x) - g(x), z = zeros(h); ok2 = z.length === 2 && near(Math.abs(simpson(h, z[0], z[1])), val(q), 1e-6); }
    ok(tag, ok2 === true, ok2 === null ? '問題文の形を読めない' : '答えが合わない');
    if (ok2 !== null) calcChecked++;
  } catch (e) { ok('チェック中にエラー: ' + tag, false, e.message); }
}
ok('微分法と積分法: 16単元すべてに問題があり、全問を別の計算で確かめた', new Set(CQ.map(q => q.t)).size === 16 && calcChecked === CQ.length, `${calcChecked}/${CQ.length}`);
// 方程式の実数解の単元: 個数を答える問題は 3割以下(当てずっぽうで当たりやすいため。先生の指示)
{ const J = CQ.filter(q => q.t === 'J'); ok('実数解の個数の問題は単元の3割以下', J.filter(q => /個数/.test(q.i)).length <= J.length * 0.3, J.filter(q => /個数/.test(q.i)).length + '/' + J.length); }
// 昨年度(R7)の学年末考査・対策プリントの問題は使わない
const NG = ['f(x)＝x^{2} で，x が 2 から 3 まで変化するとき', 'f(x)＝x^{2} で，x が 1 から 2 まで変化するとき', 'lim_{h→0}(4−2h＋3h^{2})', 'lim_{h→0}(6−5h＋2h^{2})',
  'y＝7', 'y＝5', 'y＝−3x^{3}', 'y＝−2x^{2}', 'y＝5x^{2}−3x', 'y＝3x^{2}−5x', 'y＝x^{3}/3＋x^{2}', 'y＝2x^{3}/3＋2x^{2}', 'y＝(2x−1)^{2}', 'y＝(3x−2)^{2}', 'y＝(x＋4)(2x−1)', 'y＝(x＋3)(2x−3)',
  's＝−3t^{2}＋2t＋1', 's＝−2t^{2}＋3t＋2', 'f(x)＝x^{3}−3x^{2}＋4x−1 のとき，f′(2)', 'f(x)＝x^{3}−3x^{2}＋4x−1 のとき，f′(3)',
  '曲線 y＝x^{2}＋2x＋3 上の点 (0, 3) における接線', '曲線 y＝−x^{2}＋2x＋1 上の点 (2, 1) における接線',
  '∫2dx', '∫5dx', '∫12x^{2}dx', '∫15x^{2}dx', '∫(3x^{2}−4x＋2)dx', '∫(6x^{2}−2x＋3)dx', '∫(x＋1)(3x−1)dx', '∫(x＋2)(3x−1)dx',
  '∫_{1}^{3}2xdx', '∫_{−1}^{2}(3x^{2}−4x＋1)dx', '∫_{−1}^{2}(x−2)(x＋1)dx', '∫_{−1}^{1}x^{2}dx', '∫_{1}^{3}(x^{2}−x＋1)dx', '∫_{−2}^{1}(x＋2)(x−1)dx',
  'F′(x)＝3x^{2}＋4x，F(3)＝4 を満たす関数 F(x)', 'F′(x)＝6x^{2}−2x＋1，F(1)＝5 を満たす関数 F(x)',
  '放物線 y＝x^{2}＋2 と x 軸，2直線 x＝1，x＝2 で囲まれた部分', '放物線 y＝x^{2}＋1 と x 軸，2直線 x＝−1，x＝0 で囲まれた部分', '放物線 y＝−x^{2}＋2x＋3 と x 軸で囲まれた部分', '放物線 y＝−x^{2}−3x と x 軸で囲まれた部分',
  '放物線 y＝−x^{2}＋x＋6 と直線 y＝x−3 で囲まれた部分', '放物線 y＝x^{2}−1 と直線 y＝−x＋1 で囲まれた部分'];
ok('昨年度の考査・対策プリントの問題を使っていない', !CQ.some(q => NG.includes(q.q)), CQ.filter(q => NG.includes(q.q)).map(q => q.q).join(' / '));
const NGF = [/−x\^\{3\}＋3x\^\{2\}＋9x−11(?![\dx])/, /(?<![−\d])x\^\{3\}−3x\^\{2\}＋2(?![\dx])/, /−x\^\{3\}＋2x\^\{2\}−ax/, /x\^\{3\}−3x\^\{2\}＋ax＋7/, /x\^\{2\}−3x と x 軸，直線 x＝−1/, /x\^\{2\}−4x＋3 と x 軸，直線 x＝4/];
ok('昨年度の考査・対策プリントの関数を使っていない', !CQ.some(q => NGF.some(r => r.test(q.q))), CQ.filter(q => NGF.some(r => r.test(q.q))).map(q => q.q).join(' / '));
// 面積の単元は全問に図があり、図がかける
const figs = run(`Q.filter(q=>q.u==='calc'&&(q.t==='O'||q.t==='P')).map(q=>q.fig?FIG[q.fig[0]](...q.fig.slice(1)):'')`);
ok('面積の2単元は全問に図があり、SVG がかける', figs.length === 22 && figs.every(h => /^<svg class="fig"/.test(h) && /<path d="M[\d.\- L]+z" fill="#fca5a5"/.test(h)), figs.length + '問');

// ---- 4. キー操作どおりに入力して正解になるか(全問・全部の書き方) ----
const typeKeys = (field, str) => { let r = `active='${field}';`, i = 0;
  while (i < str.length) { if (str.startsWith('^{', i)) { r += "keyPress('上付き');"; i += 2; } else if (str[i] === '}') { r += "keyPress('上付き');"; i++; }
    else { r += `keyPress(${JSON.stringify(str[i] === '-' ? '\u2212' : str[i])});`; i++; } } return r; };
const play = (id, f) => run(`(()=>{daily=[Q.find(q=>q.id===${JSON.stringify(id)})];index=0;results=[];checked=false;fractions=[];render();raw.answer='';raw.numerator='';raw.denominator='';raw.full='';${f};check();return results[0]})()`);
const MN = s => s.replace(/-/g, '\u2212');
let typed = 0;
for (const q of Q) {
  const forms = q.m === 'f' ? q.f.map(z => q.u === 'exlog' ? typeKeys('numerator', z[0]) + typeKeys('denominator', z[1])
      : `raw.numerator=${JSON.stringify(MN(z[0]))};raw.denominator=${JSON.stringify(MN(z[1]))}`)
    : q.m === 'n' ? q.a.map(a => q.u === 'exlog' ? typeKeys('answer', a) : `raw.answer=${JSON.stringify(MN(a))}`)
    : q.a.map(a => { let m = /^(.*)sin\(θ([+-])(\d*)π\/(\d+)\)$/.exec(a);
        if (m) return `raw.full=${JSON.stringify(MN(m[1]) + 'sin(θ' + MN(m[2]) + '§0)')};fractions=[{n:'${m[3]}π',d:'${m[4]}'}]`;
        m = /^(.*)sin\(θ([+-])(\d+)\/(\d+)π\)$/.exec(a);
        return `raw.full=${JSON.stringify(MN(m[1]) + 'sin(θ' + MN(m[2]) + '§0π)')};fractions=[{n:'${m[3]}',d:'${m[4]}'}]`; });
  forms.forEach(f => { typed++; ok('入力すると正解になる: ' + q.q + (q.i ? '(' + q.i + ')' : ''), play(q.id, f) === true); });
}
const byQ = s => Q.find(q => q.q === s).id;
ok('文字の順が逆でも正解 (a²b)³ → b³a⁶', play(byQ('(a^{2}b)^{3}'), typeKeys('answer', 'b^{3}a^{6}')) === true);
ok('マイナス乗のまま答えると不正解 a³×a⁻⁵ → a⁻²', play(byQ('a^{3}×a^{−5}'), typeKeys('numerator', 'a^{-2}') + typeKeys('denominator', '1')) === false);
ok('合成で +2π した角は不正解(−π＜α≤π)', play(byQ('sin θ−cos θ'), "raw.full='√2sin(θ+§0)';fractions=[{n:'7π',d:'4'}]") === false);
ok('加法定理は項の順が逆でも正解', play('sp', "raw.answer='cosβsinα＋sinβcosα'") === true);
// 微分法と積分法: その単元の専用キー(x 上付き ＋ t C ，)と数字だけで、キーを押して正解になる
const pressAll = (field, str) => { let r = `active='${field}';`, i = 0;
  while (i < str.length) { const k = str.startsWith('^{', i) ? '上付き' : str[i] === '}' ? '上付き' : str[i] === '-' ? '−' : str[i] === '+' ? '＋' : str[i];
    r += `keyPress(${JSON.stringify(k)});`; i += str.startsWith('^{', i) ? 2 : 1; } return r; };
const keysOf = str => [...str.replace(/\^\{/g, '^')].map(ch => ch === '^' || ch === '}' ? '上付き' : ch === '-' ? '−' : ch === '+' ? '＋' : ch);
for (const q of CQ) {
  const L = run(`keyLayout(Q.find(z=>z.id===${JSON.stringify(q.id)}))`), fields = q.m === 'f' ? [['numerator', q.f[0][0]], ['denominator', q.f[0][1]]] : [['answer', q.a[0]]];
  const need = fields.flatMap(([, s]) => keysOf(s)), miss = need.filter(k => !L.includes(k));
  ok('微分法と積分法: その単元のキーだけで答えを入力できる: ' + q.q, miss.length === 0, miss.join(' '));
  typed++; ok('微分法と積分法: キーを押して入力すると正解になる: ' + q.q, play(q.id, fields.map(([f, s]) => pressAll(f, s)).join('')) === true);
}
ok('微分法と積分法の16単元は、同じ専用キー(x 上付き ＋ t C ，)', new Set(CQ.map(q => run(`keyLayout(Q.find(z=>z.id===${JSON.stringify(q.id)}))`).join(''))).size === 1 && ['x', '上付き', '＋', 't', 'C', '，'].every(k => run(`keyLayout(Q.find(q=>q.u==='calc'))`).includes(k)));
const byCQ = s => CQ.find(q => q.q === s).id;
ok('不定積分は項の順がちがっても正解(C＋x³−x²)', play(byCQ('∫(3x^{2}−2x)dx'), "raw.answer='C＋x^{3}−x^{2}'") === true && play(byCQ('∫(3x^{2}−2x)dx'), "raw.answer='−x^{2}＋x^{3}＋C'") === true);
ok('不定積分で C を書き忘れると不正解', play(byCQ('∫(3x^{2}−2x)dx'), "raw.answer='x^{3}−x^{2}'") === false);
ok('微分の答えは項の順がちがっても正解(5＋2x)', play(byCQ('y＝x^{2}＋5x'), "raw.answer='5＋2x'") === true);
ok('極値をとる x の値は「x＝」を付けても正解', play(byCQ('f(x)＝x^{3}−12x＋1 が極小値をとる x の値'), "raw.answer='x＝2'") === true);
ok('実数解は順がちがっても正解', play(byCQ('x^{3}−4x＝0'), "raw.answer='2，−2，0'") === true && play(byCQ('x^{3}−4x＝0'), "raw.answer='0，2'") === false);
ok('係数の穴うめは分数で答える(∫x²dx＝□x³＋C → 1/3)', run(`Q.find(q=>q.q==='∫x^{2}dx＝□x^{3}＋C').m`) === 'f' && play(byCQ('∫x^{2}dx＝□x^{3}＋C'), "raw.numerator='1';raw.denominator='3'") === true);

// ---- 4b. 解説: 全問にあり、最後の行が正解と同じか ----
// 解説は explainOf(問題の行の kai → 科目の自動の解説)。2学期までの問題は kai がないので、今までどおり explain(q) と同じ
const EX = run('Q.map(q=>[q.id,explainOf(q),betsuOf(q)])'), nz = s => s.replace(/\s/g, '').replace(/−/g, '-').replace(/＋/g, '+').replace(/^\((.*)\)\/\((.*)\)$/, '$1/$2');
ok('2学期までの問題の解説は、今までの explain(q) と同じ', run(`Q.filter(q=>q.u!=='calc').every(q=>JSON.stringify(explainOf(q))===JSON.stringify(explain(q)))`));
// 微分法と積分法: 解説・別解は2〜4行、最後の行は正解と同じ形で終わる(正解の前は「＝」か空白。数学I・A の解説の決まりと同じ)、＝ でつながった数の計算が正しい
const numOf = s => { const e = s.replace(/−/g, '-').replace(/＋/g, '+').replace(/×/g, '*').replace(/\((-?\d+)\)\^\{(\d+)\}/g, '($1)**$2').replace(/(\d)\^\{(\d+)\}/g, '$1**$2');
  if (!/^[\d+\-*/().]+$/.test(e) || !/\d/.test(e)) return null; try { const v = Function('return ' + e)(); return isFinite(v) ? v : null; } catch (er) { return null; } };
let chainN = 0;
for (const [id, ex, bs] of EX) {
  const q = Q.find(z => z.id === id);
  if (q.u !== 'calc') continue;
  [ex, ...bs].forEach((lines, k) => {
    const tag = (k ? '[別解] ' : '') + q.q, pm = s => s.replace(/−/g, '-').replace(/＋/g, '+'), last = pm(lines[lines.length - 1] || ''), X = pm(q.x);
    const pre = last.endsWith(X) ? last.slice(0, last.length - X.length) : null;
    ok('微分法と積分法: 解説は2〜4行: ' + tag, lines.length >= 2 && lines.length <= 4, lines.length + '行');
    ok('微分法と積分法: 解説の最後が正解と同じ: ' + tag, pre !== null && (pre === '' || /[＝ ]$/.test(pre)), `解説 ${last} / 正解 ${q.x}`);
    lines.forEach(l => { const ps = l.split('＝').map(numOf).filter(v => v !== null); if (ps.length >= 2) { chainN++; ok('微分法と積分法: 途中の計算が正しい: ' + l, ps.every(v => Math.abs(v - ps[0]) < 1e-9 * Math.max(1, Math.abs(v))), ps.join(' / ')); } });
  });
}
ok('微分法と積分法: 数で確かめられる途中の計算がある', chainN >= 60, chainN + '個');
for (const [id, ex] of EX) {
  const q = Q.find(z => z.id === id);
  if (q.u === 'calc') continue;   // 微分法と積分法は上で確かめた
  const tail = ex.length ? ex[ex.length - 1].split(/＝| だから /).pop() : '';
  ok('解説がある: ' + q.q, ex.length > 0);
  ok('解説の最後が正解と同じ: ' + q.q, nz(tail) === nz(q.x), `解説 ${tail} / 正解 ${q.x}`);
}
// ---- 4c. KaTeX: katex フォルダがあり、問題・正解・解説がすべて表示できるか ----
const kp = path.join(__dirname, '..', 'core', 'katex', 'katex.min.js');
ok('katex フォルダ(katex.min.js・katex.min.css・fonts)がある', fs.existsSync(kp) && fs.existsSync(path.join(__dirname, '..', 'core', 'katex', 'katex.min.css')) && fs.existsSync(path.join(__dirname, '..', 'core', 'katex', 'fonts')));
if (fs.existsSync(kp)) {
  const katex = require(kp); let bad = 0;
  for (const [id, ex, bs] of EX) { const q = Q.find(z => z.id === id);
    for (const s of [q.q, q.x, ...ex, ...bs.flat()]) { const t = run(`tex(${JSON.stringify(s)})`); try { katex.renderToString(t, { throwOnError: true }); } catch (e) { bad++; console.log('  KaTeXで表示できない: ' + s + ' → ' + t); } } }
  ok('問題・正解・解説がすべて KaTeX で表示できる', bad === 0, bad + '件');
}

// ---- 5. キー配置: 1〜9は3×3、その下が − 0 ⌫ ----
const sample = {}; Q.forEach(q => { const k = q.u + q.t; if (!sample[k]) sample[k] = q.id; });
for (const id of Object.values(sample)) {
  const L = run(`keyLayout(Q.find(q=>q.id===${JSON.stringify(id)}))`), k = L.indexOf('1');
  ok('キー配置(1〜9が3×3、下段が − 0 ⌫): ' + Q.find(q => q.id === id).g, k % 3 === 0 && L.slice(k, k + 12).join('') === '123456789−0⌫');
}

// ---- 6. 記録・単元選択・引き継ぎコード ----
run("P.days={};P.wrong={};P.units=PLAN.filter(e=>e.u==='trig').map(e=>e.id);P.set=null");
ok('1日の問題数は5問', run('buildDaily().length') === 5);
const setDays = arr => run(`P.days={};${JSON.stringify(arr)}.forEach(o=>{P.days[dayKey(o)]={completed:true,score:5}})`);
setDays([-2, -1, 0]); ok('連続日数(今日まで3日)', run("drawRecords('',0)") === 3);
setDays([-3, -2]); ok('2日空くと連続は0', run("drawRecords('',0)") === 0);
setDays([-5, -4, 0]); const code = run('exportCode()'); run("P.days={}");
ok('引き継ぎコードで記録を戻せる', run(`importCode(${JSON.stringify(code)})`) === true && run('Object.keys(P.days).length') === 3);
run("P={days:{'2026-10-01':{completed:true,score:4}}}");
ok('古い版の記録もそのまま読める', run("P.days['2026-10-01'].score") === 4);

return { typed };
};
