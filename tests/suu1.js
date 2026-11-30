// 毎日3分数学(数学I)の検査。移す前の daily-math-drill-1/tests/check.js の検査を、そのまま移したもの。
// 変えたのは読みこみ方(core/figs.js → suu1/data.js → core/drill.js)と、スクリプトの文字を調べる先だけ。
// 単独では動かさない。node tests/run.js から呼ばれる。
const fs = require('fs'), path = require('path');
const { load, source } = require('./lib');
module.exports = function (T) {
const ok = T.ok;
// script: 共通エンジン。html: この科目で生徒に届くすべての文字(「振幅」などの言葉の検査用)
const script = source('core/drill.js'), html = [source('suu1/index.html'), source('suu1/data.js'), source('core/drill.js'), source('core/figs.js'), source('core/drill.css')].join('\n');
let app;
try { app = load('suu1'); ok('スクリプトが読み込める', true); }
catch (e) { ok('スクリプトの読み込みでエラー', false, e.message); return { typed: 0 }; }
const run = app.run;

// ---- 1. 記録を守る約束 ----
ok('保存名が daily-math1-progress(2年生版と別)', run('STORAGE') === 'daily-math1-progress');
ok('スタンプの記録の形 {completed:true,score}', /P\.days\[key\]\s*=\s*\{\s*completed:\s*true,\s*score\s*\}/.test(script));

// ---- 2. 問題データ ----
const Q = run('Q.map(q=>({id:q.id,t:q.t,q:q.q,i:q.i,m:q.m,a:q.a,f:q.f,k:q.k}))');
const ids = new Set(); let dup = 0; Q.forEach(q => { if (ids.has(q.id)) dup++; ids.add(q.id); });
ok('問題IDに重複がない', dup === 0);
ok('問題IDは英数字・記号のみ', Q.every(q => /^[\x20-\x7e]+$/.test(q.id)));
run('PLAN.map(e=>[e.name,pool(e).length])').forEach(([n, c]) => ok(`単元「${n}」に問題がある`, c > 0));

// ---- 3. 答えの数学的な正しさ ----
const js = e => e.replace(/−/g, '-').replace(/＋/g, '+').replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/x²/g, '(x**2)').replace(/²/g, '**2')
  .replace(/(\d)(x|\(|M)/g, '$1*$2').replace(/\)\(/g, ')*(').replace(/x\(/g, 'x*(').replace(/\)(x|\d)/g, ')*$1');
const f = (e, x) => eval(js(e));                                     // 多項式の値
const val = s => eval(js(s));                                        // 数値の答え
const nums = s => s.replace(/\s/g, '').split(/[，,]/).filter(Boolean).flatMap(p => p.includes('±') ? [val(p.replace('±', '+')), val(p.replace('±', '-'))] : [val(p)]);
const coef = e => { const c = f(e, 0), p = f(e, 1), m = f(e, -1); return [(p + m) / 2 - c, (p - m) / 2, c]; };
const close = (x, y) => Math.abs(x - y) < 1e-9;
const sameSet = (A, B) => A.length === B.length && [...A].sort((p, q) => p - q).every((v, i) => close(v, [...B].sort((p, q) => p - q)[i]));
const realRoots = ([a, b, c]) => { const D = b * b - 4 * a * c; return D < -1e-12 ? [] : Math.abs(D) < 1e-12 ? [-b / (2 * a)] : [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)]; };
// 不等式の答え → x についての条件
const pred = (ans, env = {}) => {
  const parts = ans.replace(/\s/g, '').split(/[，,]/).map(p => {
    if (p === 'すべての実数') return () => true;
    if (p === '解なし') return () => false;
    let m = /^(.+)以外のすべての実数$/.exec(p); if (m) { const v = valE(m[1], env); return x => !close(x, v); }
    const t = p.split(/(＜|＞|≦|≧|＝)/);
    return x => { for (let i = 1; i < t.length; i += 2) { const L = t[i - 1] === 'x' ? x : valE(t[i - 1], env), Rr = t[i + 1] === 'x' ? x : valE(t[i + 1], env), o = t[i];
      if (!(o === '＜' ? L < Rr - 1e-12 : o === '＞' ? L > Rr + 1e-12 : o === '≦' ? L <= Rr + 1e-12 : o === '≧' ? L >= Rr - 1e-12 : close(L, Rr))) return false; } return true; };
  });
  return x => parts.some(g => g(x));
};
const valE = (s, env) => s in env ? env[s] : val(s);
const ineqHolds = (lhs, op, x) => { const v = f(lhs, x); return op === '＞' ? v > 1e-12 : op === '＜' ? v < -1e-12 : op === '≧' ? v >= -1e-12 : v <= 1e-12; };
const xs = []; for (let x = -12; x <= 12; x += 0.25) xs.push(x);
const median = a => { a = [...a].sort((p, q) => p - q); const n = a.length; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; };
const quart = a => { a = [...a].sort((p, q) => p - q); const n = a.length, h = Math.floor(n / 2); return [median(a.slice(0, h)), median(a), median(a.slice(n % 2 ? h + 1 : h))]; };
const data = s => s.split('，').map(Number);
const mean = a => a.reduce((p, q) => p + q, 0) / a.length;
const vari = a => { const m = mean(a); return mean(a.map(v => (v - m) ** 2)); };
var c1s = 'a＞0 で、ax²＋bx＋c＝0 が異なる';
const ansNum = q => q.m === 'f' ? val(q.f[0][0].replace('±', '+')) / val(q.f[0][1]) : val(q.a[0]);

for (const q of Q) {
  const tag = q.q + (q.i ? '(' + q.i.slice(0, 18) + '…)' : '');
  try {
    if (q.t === 'A' && /＝0$/.test(q.q)) {
      const e = q.q.replace('＝0', ''), roots = realRoots(coef(e));
      const ans = q.m === 'f' ? [1, -1].map(s => val(q.f[0][0].replace('±', s > 0 ? '+' : '-')) / val(q.f[0][1])) : nums(q.a[0]);
      ok('解: ' + tag, sameSet([...new Set(ans.map(v => +v.toFixed(9)))], roots.map(v => +v.toFixed(9))));
      q.a && q.a.slice(1).forEach(alt => ok('別の書き方も同じ解: ' + tag, sameSet(nums(alt), nums(q.a[0]))));
    } else if (q.t === 'B' && /^\d*x²|^x²/.test(q.q)) {
      const [a, b, c] = coef(q.q.replace('＝0', '')), D = b * b - 4 * a * c;
      ok('判別式・個数: ' + tag, q.i.includes('個数') ? +q.a[0] === realRoots([a, b, c]).length : close(D, +val(q.a[0])));
    } else if (q.t === 'C') {
      const r = realRoots(coef(q.q.replace('y＝', '')));
      ok('共有点: ' + tag, q.i.includes('個数') ? +q.a[0] === r.length : sameSet(nums(q.a[0]), r));
    } else if (q.t === 'D' || q.t === 'E') {
      const [, lhs, op] = /^(.*)(＞|＜|≧|≦)0$/.exec(q.q), P = pred(q.a[0]);
      const pts = [...xs, ...realRoots(coef(lhs))];
      ok('不等式: ' + tag, pts.every(x => P(x) === ineqHolds(lhs, op, x)));
    } else if (q.t === 'F') {
      const op = /(＞|＜|≧|≦)0$/.exec(q.q)[1];
      const [poly, env] = q.i.startsWith(c1s) ? ['(x−1)(x−3)', { α: 1, β: 3 }] : q.i.includes('重解') ? ['(x−2)²', { α: 2 }] : ['x²＋1', {}];
      const P = pred(q.a[0], env); ok('解のまとめ: ' + tag, [...xs, 1, 2, 3].every(x => P(x) === ineqHolds(poly, op, x)));
    } else if (q.t === 'G') {
      let m, v; if ((m = /^(\d+)以上(\d+)未満$/.exec(q.q))) v = (+m[1] + +m[2]) / 2;
      else if ((m = /度数 (\d+)，度数の合計 (\d+)/.exec(q.q))) v = m[1] / m[2]; else v = data(q.q.replace('度数 ', '')).reduce((p, c) => p + c, 0);
      ok('データの整理: ' + tag, close(v, ansNum(q)));
    } else if (q.t === 'H') {
      const a = data(q.q); let v;
      if (q.i.startsWith('平均')) v = mean(a); else if (q.i.startsWith('中央')) v = median(a);
      else { const c = {}; a.forEach(x => c[x] = (c[x] || 0) + 1); v = +Object.keys(c).sort((p, r) => c[r] - c[p])[0]; }
      ok('代表値: ' + tag, close(v, ansNum(q)));
    } else if (q.t === 'I') {
      let v, m;
      if ((m = /Q₁＝(\d+)，Q₃＝(\d+)/.exec(q.q))) { const i = m[2] - m[1]; v = q.i.startsWith('下') ? m[1] - 1.5 * i : +m[2] + 1.5 * i; }
      else { const a = data(q.q), [q1, q2, q3] = quart(a);
        v = q.i.startsWith('範囲') ? Math.max(...a) - Math.min(...a) : q.i.startsWith('第1') ? q1 : q.i.startsWith('第2') ? q2 : q.i.startsWith('第3') ? q3 : q3 - q1; }
      ok('散らばり: ' + tag, close(v, ansNum(q)));
    } else if (q.t === 'J') {
      let v, m;
      if ((m = /平均値 (\d+)，値 (\d+)/.exec(q.q))) v = m[2] - m[1];
      else if ((m = /^分散 (\d+)$/.exec(q.q))) v = Math.sqrt(+m[1]);
      else if ((m = /x²の平均値 (\d+)，xの平均値 (\d+)/.exec(q.q))) v = m[1] - m[2] ** 2;
      else { const a = data(q.q); v = q.i.startsWith('分散') ? vari(a) : Math.sqrt(vari(a)); }
      ok('分散・標準偏差: ' + tag, close(v, ansNum(q)));
    } else if (q.t === 'K') {
      let v, m;
      if (q.q === '相関係数 r') { const P = pred(q.a[0].replace(/r/g, 'x')); ok('相関係数の範囲', P(-1) && P(1) && P(0.3) && !P(1.1) && !P(-1.1)); continue; }
      if ((m = /共分散 (−?\d+)，標準偏差 (\d+) と (\d+)/.exec(q.q))) v = val(m[1]) / (m[2] * m[3]);
      else { m = /x：(.+) ／ y：(.+)/.exec(q.q); const X = data(m[1]), Y = data(m[2]), mx = mean(X), my = mean(Y); v = mean(X.map((x, i) => (x - mx) * (Y[i] - my))); }
      ok('相関係数・共分散: ' + tag, close(v, ansNum(q)));
    }
  } catch (e) { ok('チェック中にエラー: ' + tag, false, e.message); }
}

// ---- 3b. 3学期(図形と計量)の答えを、問題文から別の計算(Math.sin など)で求め直して確かめる ----
{
  const R = Math.PI / 180, F = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
  const r4 = v => (Math.round(v * 1e4) / 1e4).toFixed(4);
  const degs = s => s.replace(/°/g, '').split('，').map(Number);
  const allVals = q => q.m === 'f' ? q.f.map(([n, d]) => val(n) / val(d)) : q.a.map(a => /°|，/.test(a) ? degs(a)[0] : val(a));
  const expr = s => eval(s.replace(/(sin|cos|tan) (\d+)°/g, (_, f, d) => `Math.${f}(${d}*Math.PI/180)`).replace(/(\d) Math/g, '$1*Math').replace(/×/g, '*').replace(/＋/g, '+').replace(/−/g, '-'));
  const side = s => val(s);
  const NG = ['sin 52°', 'cos 20°', 'tan 46°', 'sin 46°', 'cos 75°', 'sin 130°', 'cos 175°', 'tan 115°', '0.9925', '0.6293', '7.1154', 'a＝6，A＝30°', 'b＝8，A＝60°，B＝45°',
    'a＝5，c＝2√2，B＝135°', 'a＝3，b＝5，c＝7', 'b＝4，c＝3，A＝30°', 'cos A＝4/5', 'tan θ＝−√2', 'sin θ＝1/2', 'cos θ＝−1/√2', 'tan θ＝√3', 'BC＝√7', 'AB＝√13'];
  let n3 = 0;
  for (const q of Q.filter(q => q.t >= 'L' && q.t <= 'Y')) {
    const tag = q.q, s = q.q, vs = allVals(q), v0 = vs[0];
    let want = null, m;
    try {
      ok('3学期: 昨年度の考査の数値を使っていない: ' + tag, !NG.some(w => s === w || s.includes(w + ' ') || s.includes(w + '，') || s.endsWith(w)));
      ok('3学期: 別の書き方も同じ値: ' + tag, vs.every(v => close(v, v0)));
      if (q.t === 'L') {
        m = /BC＝(\S+)，CA＝(\S+)，AB＝(\S+) のとき (sin|cos|tan) A$/.exec(s); const [a, b, c] = [m[1], m[2], m[3]].map(side);
        ok('3学期: 直角三角形の3辺が三平方の定理を満たす: ' + tag, close(a * a + b * b, c * c));
        want = { sin: a / c, cos: b / c, tan: a / b }[m[4]];
      } else if (q.t === 'M' || (q.t === 'R')) want = expr(s);
      else if (q.t === 'N' || (q.t === 'S' && !s.includes('□'))) {
        if ((m = /^(sin|cos|tan) (\d+)°$/.exec(s))) {
          const d = +m[2], w = F[m[1]](d * R), ac = d > 90 ? 180 - d : d, txt = (w < 0 ? '−' : '') + r4(Math.abs(w));
          ok('3学期: 表の値と同じ: ' + tag, q.a[0] === txt, q.a[0] + ' / ' + txt);
          ok('3学期: 図の表にその角の行がある: ' + tag, run(`FIG.ttable(${JSON.stringify(run(`Q.find(q=>q.id===${JSON.stringify(q.id)}).fig[1]`))})`).includes(r4(Math.abs(F[m[1]](ac * R)))));
          want = +txt.replace('−', '-'); n3++; continue;
        }
        m = /^(sin|cos|tan) A＝([\d.]+)$/.exec(s); const hit = []; for (let d = 1; d <= 89; d++) if (r4(F[m[1]](d * R)) === m[2]) hit.push(d);
        ok('3学期: 表で角が1つに決まり、答えと同じ: ' + tag, hit.length === 1 && hit[0] === degs(q.a[0])[0], JSON.stringify(hit)); n3++; continue;
      } else if (q.t === 'O') {
        m = /^(AB|AC)＝(\S+)，∠A＝(\d+)° のとき (BC|AC)$/.exec(s); const g = side(m[2]), A = +m[3] * R;
        want = m[1] === 'AB' ? (m[4] === 'BC' ? g * Math.sin(A) : g * Math.cos(A)) : g * Math.tan(A);
      } else if (q.t === 'P' || q.t === 'T') {
        m = /^(A は鋭角|θ は鈍角)，(sin|cos|tan) [Aθ]＝(\S+) のとき (sin|cos|tan) [Aθ]$/.exec(s); const g = val(m[3]), ob = m[1] !== 'A は鋭角';
        const t = m[2] === 'sin' ? (ob ? Math.PI - Math.asin(g) : Math.asin(g)) : m[2] === 'cos' ? Math.acos(g) : (ob ? Math.PI + Math.atan(g) : Math.atan(g));
        ok('3学期: 角が問題文の範囲にある: ' + tag, ob ? t > Math.PI / 2 && t < Math.PI : t > 0 && t < Math.PI / 2);
        want = F[m[4]](t);
      } else if (q.t === 'Q' || q.t === 'S') {
        const e = degs(q.a[0])[0];
        if ((m = /^(sin|cos) (\d+)°＝(cos|sin) □$/.exec(s))) ok('3学期: 90°−A: ' + tag, close(F[m[1]](m[2] * R), F[m[3]](e * R)) && e <= 45);
        else if ((m = /^tan (\d+)°＝1\/tan □$/.exec(s))) ok('3学期: 90°−A(tan): ' + tag, close(Math.tan(m[1] * R), 1 / Math.tan(e * R)) && e <= 45);
        else { m = /^(sin|cos|tan) (\d+)°＝(−?)(sin|cos|tan) □$/.exec(s); ok('3学期: 180°−θ: ' + tag, m[1] === m[4] && close(F[m[1]](m[2] * R), (m[3] ? -1 : 1) * F[m[4]](e * R)) && e > 0 && e < 90); }
        n3++; continue;
      } else if (q.t === 'U') {
        m = /^(sin|cos|tan) θ＝(\S+)$/.exec(s); const v = val(m[2]), sol = [];
        for (let d = 0; d <= 180; d++) if (!(m[1] === 'tan' && d === 90) && close(F[m[1]](d * R), v)) sol.push(d);
        ok('3学期: 角がすべて答えにある: ' + tag, sameSet(sol, degs(q.a[0])), sol.join(',')); n3++; continue;
      } else if (q.t === 'V') {
        if ((m = /^([abc])＝(\S+)，([ABC])＝(\d+)° のとき，外接円の半径 R$/.exec(s))) want = side(m[2]) / (2 * Math.sin(m[4] * R));
        else {
          m = /^([abc])＝(\S+)，([ABC])＝(\d+)°，([ABC])＝(\d+)° のとき ([abc])$/.exec(s); const ang = { [m[3]]: +m[4], [m[5]]: +m[6] };
          ['A', 'B', 'C'].forEach(k => { if (!(k in ang)) ang[k] = 180 - Object.values(ang).reduce((p, c) => p + c, 0); });
          want = side(m[2]) / Math.sin(ang[m[1].toUpperCase()] * R) * Math.sin(ang[m[7].toUpperCase()] * R);
        }
      } else if (q.t === 'W') {
        m = /^([abc])＝(\S+)，([abc])＝(\S+)，([ABC])＝(\d+)° のとき ([abc])$/.exec(s); const x = side(m[2]), y = side(m[4]);
        ok('3学期: 間の角と求める辺が対応: ' + tag, m[5].toLowerCase() === m[7] && ![m[1], m[3]].includes(m[7]));
        want = Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(m[6] * R));
      } else if (q.t === 'X') {
        m = /^a＝(\S+)，b＝(\S+)，c＝(\S+) のとき (cos )?([ABC])$/.exec(s); const S = { a: side(m[1]), b: side(m[2]), c: side(m[3]) }, k = m[5].toLowerCase(), [y, z] = ['a', 'b', 'c'].filter(n => n !== k);
        const cv = (S[y] ** 2 + S[z] ** 2 - S[k] ** 2) / (2 * S[y] * S[z]);
        if (m[4]) want = cv; else { ok('3学期: 余弦定理の角: ' + tag, close(Math.cos(degs(q.a[0])[0] * R), cv)); n3++; continue; }
      } else if (q.t === 'Y') {
        if ((m = /^1辺の長さが (\d+) の正三角形$/.exec(s))) want = Math.sqrt(3) / 4 * m[1] ** 2;
        else {
          m = /^([abc])＝(\S+)，([abc])＝(\S+)，(?:([ABC])＝(\d+)°|sin ([ABC])＝(\S+)|cos ([ABC])＝(\S+))$/.exec(s); const x = side(m[2]), y = side(m[4]);
          const sn = m[6] ? Math.sin(m[6] * R) : m[8] ? val(m[8]) : Math.sqrt(1 - val(m[10]) ** 2), K = (m[5] || m[7] || m[9]).toLowerCase();
          ok('3学期: 2辺とその間の角: ' + tag, ![m[1], m[3]].includes(K));
          want = x * y * sn / 2;
        }
      }
      ok('3学期: 答えが正しい: ' + tag, want !== null && close(want, v0), `${v0} / 計算 ${want}`); n3++;
    } catch (e) { ok('3学期: 検算中にエラー: ' + tag, false, e.message); }
  }
  ok('3学期: 14単元・175問を検算した', n3 === 175 && new Set(Q.filter(q => q.t >= 'L' && q.t <= 'Y').map(q => q.t)).size === 14, n3 + '問');
  // 有理化していない形(授業の形)で表示し、有理化した形も正解
  ok('3学期: sin 45° は 1/√2 と表示し、√2/2 も正解', (() => { const q = Q.find(q => q.q === 'sin 45°' && q.t === 'M'); return q.f[0].join('/') === '1/√2' && q.f.some(z => z.join('/') === '√2/2'); })());
  ok('3学期: 0°〜180° の単元で、答えが 0・±1 の問題は半分以下', (() => { const R2 = Q.filter(q => q.t === 'R'); return R2.filter(q => q.a && ['0', '1', '−1'].includes(q.a[0])).length * 2 <= R2.length; })());
  ok('3学期: 角を求める単元で、0・±1 の式は半分以下', (() => { const U = Q.filter(q => q.t === 'U'); return U.filter(q => /＝(0|1|−1)$/.test(q.q)).length * 2 <= U.length; })());
}

// ---- 4. その単元のキーだけで答えを入力でき、正解になるか(全問・全部の書き方) ----
const tokenize = (str, keys) => { const ks = [...keys, '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−'].sort((a, b) => b.length - a.length), out = []; let s = str.replace(/-/g, '−');
  while (s.length) { const k = ks.find(k => s.startsWith(k)); if (!k) return null; out.push(k); s = s.slice(k.length); } return out; };
const play = (id, setter) => run(`(()=>{daily=[Q.find(q=>q.id===${JSON.stringify(id)})];index=0;results=[];checked=false;fractions=[];render();raw.answer='';raw.numerator='';raw.denominator='';${setter};check();return results[0]})()`);
const typeS = (field, keys) => `active='${field}';` + keys.map(k => `keyPress(${JSON.stringify(k)});`).join('');
let typed = 0;
for (const q of Q) {
  const tag = q.q + (q.i ? '(' + q.i.slice(0, 18) + '…)' : '');
  const forms = q.m === 'f' ? q.f.map(([n, d]) => [['numerator', n], ['denominator', d]]) : q.a.map(a => [['answer', a]]);
  for (const form of forms) {
    const seq = form.map(([fld, s]) => [fld, tokenize(s, q.k)]);
    if (seq.some(([, t]) => !t)) { ok('この単元のキーで入力できる: ' + tag, false, JSON.stringify(form)); continue; }
    typed++; ok('入力すると正解になる: ' + tag, play(q.id, seq.map(([fld, t]) => typeS(fld, t)).join('')) === true, JSON.stringify(form));
  }
}

// ---- 5. 書き方の違いへの対応と、まちがいの判定 ----
const byQ = (s, i) => Q.find(q => q.q === s && (!i || (q.i || '').startsWith(i))).id;
const ans = (id, s) => play(id, `raw.answer=${JSON.stringify(s)}`);
ok('解の順序が逆でも正解(3，2)', ans(byQ('x²−5x＋6＝0'), '3，2') === true);
ok('x＝ を付けても正解(x＝2，x＝3)', ans(byQ('x²−5x＋6＝0'), 'x＝2，x＝3') === true);
ok('± を2つに分けて書いても正解', ans(byQ('x²−2x−1＝0'), '1−√2，1＋√2') === true);
ok('不等式の順序が逆でも正解(3＜x，x＜1)', ans(byQ('(x−1)(x−3)＞0'), '3＜x，x＜1') === true);
ok('不等式の向きを変えても正解(x＞3，x＜1)', ans(byQ('(x−1)(x−3)＞0'), 'x＞3，x＜1') === true);
ok('逆向きの連続不等式も正解(3＞x＞1)', ans(byQ('(x−1)(x−3)＜0'), '3＞x＞1') === true);
ok('まちがい: 解の範囲が逆は不正解', ans(byQ('(x−1)(x−3)＞0'), '1＜x＜3') === false);
ok('まちがい: 等号の有無', ans(byQ('(x＋2)(x−4)≦0'), '−2＜x＜4') === false);
ok('まちがい: 解が1つ足りない', ans(byQ('x²−5x＋6＝0'), '2') === false);
ok('まちがい: 小数の数字の順(5.2 は 2.5 ではない)', ans(byQ('0以上5未満'), '5.2') === false);
ok('まちがい: 「すべての実数」と「2以外のすべての実数」は区別', ans(byQ('(x−2)²＞0'), 'すべての実数') === false);
ok('判別式の式は項の順が逆でも正解', ans(byQ('ax²＋bx＋c＝0', 'この2次方程式の判別式'), '−4ac＋b²') === true);

// ---- 6. キー配置: 1〜9は3×3、その下が − 0 ⌫ ----
const seen = new Set();
for (const q of Q) { if (seen.has(q.t)) continue; seen.add(q.t);
  const L = run(`keyLayout(Q.find(q=>q.id===${JSON.stringify(q.id)}))`), k = L.indexOf('1');
  ok('キー配置: 単元' + q.t, k % 3 === 0 && L.slice(k, k + 12).join('') === '123456789−0⌫'); }
// 不等式の問題では ＜ ＞ ≦ ≧ の4つがそろっている(1つだけだとヒントになる)
for (const q of Q) if (/[＜＞≦≧]/.test(q.q + (q.a || []).join(''))) {
  const L = run(`keyLayout(Q.find(q=>q.id===${JSON.stringify(q.id)}))`);
  ok('不等号4つ: ' + q.q, ['＜', '＞', '≦', '≧'].every(s => L.includes(s))); }

// ---- 7. 記録・単元・引き継ぎ ----
run("P.days={};P.wrong={};P.units=PLAN.map(e=>e.id);P.set=null");
ok('1日の問題数は5問', run('buildDaily().length') === 5);
run("P.units=['ds']"); ok('1単元だけでも5問', run('buildDaily().length') === 5);
const setDays = a => run(`P.days={};${JSON.stringify(a)}.forEach(o=>{P.days[dayKey(o)]={completed:true,score:5}})`);
setDays([-2, -1, 0]); ok('連続日数', run("drawRecords('',0)") === 3);
const code = run('exportCode()'); run('P.days={}');
ok('引き継ぎコード', run(`importCode(${JSON.stringify(code)})`) === true && run('Object.keys(P.days).length') === 3);

return { typed };
};
