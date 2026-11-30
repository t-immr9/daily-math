// 毎日3分数学(数学A)の検査。移す前の daily-math-drill-3/tests/check.js の検査を、そのまま移したもの。
// 変えたのは読みこみ方(core/figs.js → suuA/data.js → core/drill.js)と、スクリプトの文字を調べる先だけ。
// 単独では動かさない。node tests/run.js から呼ばれる。
const fs = require('fs'), path = require('path');
const { load, source } = require('./lib');
module.exports = function (T) {
const ok = T.ok;
// script: 共通エンジン。html: この科目で生徒に届くすべての文字(「振幅」などの言葉の検査用)
const script = source('core/drill.js'), html = [source('suuA/index.html'), source('suuA/data.js'), source('core/drill.js'), source('core/figs.js'), source('core/drill.css')].join('\n');
let app;
try { app = load('suuA'); ok('スクリプトが読み込める', true); }
catch (e) { ok('スクリプトの読み込みでエラー', false, e.message); return { typed: 0 }; }
const run = app.run;

// ---- 1. 記録を守る約束 ----
ok('保存名が daily-mathA-progress(1年・2年生版と別)', run('STORAGE') === 'daily-mathA-progress');
ok('スタンプの記録の形 {completed:true,score}', /P\.days\[key\]\s*=\s*\{\s*completed:\s*true,\s*score\s*\}/.test(script));

// ---- 2. 問題データ ----
const Q = run('Q.map(q=>({id:q.id,t:q.t,q:q.q,i:q.i,m:q.m,a:q.a,f:q.f,k:q.k,fig:q.fig,ch:q.ch}))');
const ids = new Set(); let dup = 0; Q.forEach(q => { if (ids.has(q.id)) dup++; ids.add(q.id); });
ok('問題IDに重複がない', dup === 0);
ok('問題IDは英数字・記号のみ', Q.every(q => /^[\x20-\x7e]+$/.test(q.id)));
run('PLAN.map(e=>[e.name,pool(e).length])').forEach(([n, c]) => ok(`単元「${n}」に問題がある`, c > 0));

// ---- 3. 答えの数学的な正しさ ----
const close = (x, y) => Math.abs(x - y) < 1e-9;
const val = s => eval(s.replace(/−/g, '-').replace(/(\d+)√(\d+)/g, '$1*Math.sqrt($2)').replace(/√(\d+)/g, 'Math.sqrt($1)'));
const N = s => [...s.matchAll(/\d+/g)].map(m => +m[0]);
const num = s => { const m = new RegExp(s + '＝?(\\d+)').exec(cur); return m ? +m[1] : NaN; };
let cur = '';
// 立方体 ABCD−EFGH(上の面ABCD、AとE…が縦の辺)
const V = { A: [0, 0, 1], B: [1, 0, 1], C: [1, 1, 1], D: [0, 1, 1], E: [0, 0, 0], F: [1, 0, 0], G: [1, 1, 0], H: [0, 1, 0] };
const EDGES = ['AB', 'BC', 'CD', 'DA', 'EF', 'FG', 'GH', 'HE', 'AE', 'BF', 'CG', 'DH'];
const sub = (a, b) => a.map((x, i) => x - b[i]), dt = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nr = a => Math.hypot(...a);
const dv = s => sub(V[s[1]], V[s[0]]);
const ang = (u, v) => Math.round(Math.acos(Math.min(1, Math.abs(dt(u, v)) / nr(u) / nr(v))) * 180 / Math.PI * 1e6) / 1e6;
const coplanar = (a, b) => Math.abs(dt(sub(V[b[0]], V[a[0]]), cr(dv(a), dv(b)))) < 1e-9;
const rel = (a, b) => nr(cr(dv(a), dv(b))) < 1e-9 ? 'par' : coplanar(a, b) ? 'meet' : 'skew';
const pn = p => cr(sub(V[p[1]], V[p[0]]), sub(V[p[2]], V[p[0]]));
const edgeSet = s => s.split('，').map(e => [...e].sort().join('')).sort().join(',');
const asSet = a => a.map(e => [...e].sort().join('')).sort().join(',');
const onPlane = (p, P) => Math.abs(dt(sub(V[P], V[p[0]]), pn(p))) < 1e-9;

for (const q of Q) {
  const tag = q.q + (q.i ? '(' + q.i.slice(0, 18) + '…)' : ''), a = q.a ? q.a[0] : null; cur = q.q;
  try {
    let exp;
    if (q.t === 'A') {
      const n = N(q.q);
      if (q.q.includes('直径')) exp = 90;
      else if (q.q.startsWith('AC＝BC')) exp = (180 - n[0]) / 2;          // 二等辺三角形: ∠ABC＝∠BAC、∠ACB＝∠BAT
      else if (q.q.includes('∠BAC')) exp = 180 - num('∠BAT') - num('∠BAC'); // ∠ACB＝∠BAT、内角の和
      else exp = n[0];                                                     // 接線と弦の作る角＝円周角
      ok('接線と弦: ' + tag, close(exp, val(a)));
    } else if (q.t === 'B') {
      if (q.i.startsWith('点P')) exp = num('PA') * num('PB') / num('PC');
      else if (q.q.endsWith('PT')) exp = Math.sqrt(num('PA') * num('PB'));
      else exp = num('PT') ** 2 / num('PA');
      ok('方べき: ' + tag, close(exp, val(a)));
    } else if (q.t === 'C') {
      const [r, s] = N(q.q.replace(/2つ|2点/g, '')), p = r + s, m = r - s;
      exp = q.q.includes('外接') ? '' + p : q.q.includes('内接') ? '' + m : q.q.includes('2点で') ? `${m}＜d＜${p}` : q.q.includes('外部') ? `d＞${p}` : `d＜${m}`;
      ok('2つの円: ' + tag, a === exp);
    } else if (q.t === 'D') {
      if (q.i === '共通接線は何本ありますか') { const k = q.fig[1]; ok('共通接線の本数(図も対応): ' + tag, +a === [0, 4, 3, 2, 1, 0][k] && a === { '互い': '4', '外接': '3', '2点': '2', '内接': '1', '一方': '0' }[q.q.slice(0, 2)]); }
      else { const [r, s, d] = [num('円Oの半径'), num('円O′の半径'), num('OO′')]; ok('共通接線の長さ: ' + tag, close(Math.sqrt(d * d - (r - s) ** 2), val(a))); }
    } else if (q.t === 'E') {
      let m;
      if ((m = /^辺(..)と平行な辺$/.exec(q.q))) exp = EDGES.filter(e => !asSet([e]).includes(asSet([m[1]])) && rel(m[1], e) === 'par');
      else if ((m = /^辺(..)とねじれの位置にある辺$/.exec(q.q))) exp = EDGES.filter(e => rel(m[1], e) === 'skew');
      else if ((m = /^辺(..)と直交する辺$/.exec(q.q))) exp = EDGES.filter(e => rel(m[1], e) === 'meet' && ang(dv(m[1]), dv(e)) === 90);
      else if ((m = /^平面(....)と平行な辺$/.exec(q.q))) exp = EDGES.filter(e => Math.abs(dt(dv(e), pn(m[1]))) < 1e-9 && !onPlane(m[1], e[0]));
      else if ((m = /^平面(....)と垂直な辺$/.exec(q.q))) exp = EDGES.filter(e => nr(cr(dv(e), pn(m[1]))) < 1e-9);
      ok('立方体の辺: ' + tag, exp && edgeSet(a) === asSet(exp), exp && asSet(exp));
      ok('図で聞いている辺・面を色付け: ' + tag, JSON.stringify(q.fig[1].concat(q.fig[2])) === JSON.stringify([/[A-H]{4}|[A-H]{2}/.exec(q.q)[0]]));
    } else if (q.t === 'F') {
      let m;
      if ((m = /^2直線(..)，(..)$/.exec(q.q))) { exp = ang(dv(m[1]), dv(m[2])); ok('図の2直線: ' + tag, JSON.stringify(q.fig[1]) === JSON.stringify([m[1], m[2]])); }
      else { m = /^平面(....)と平面(....)$/.exec(q.q); exp = ang(pn(m[1]), pn(m[2])); ok('図の2平面: ' + tag, JSON.stringify(q.fig[2]) === JSON.stringify([m[1], m[2]])); }
      ok('なす角: ' + tag, close(exp, val(a)), 'exp ' + exp);
    } else if (q.t === 'G' || q.t === 'H') {
      if (q.fig) {
        const c = run(`FIG.count(${JSON.stringify(q.fig[0])})`);
        if (q.q.endsWith('面の数') && !q.q.includes('集まる')) exp = c.f; else if (q.q.endsWith('辺の数')) exp = c.e; else if (q.q.endsWith('頂点の数')) exp = c.v;
        else exp = 2 * c.e / c.v;                                         // 1つの頂点に集まる面の数(＝辺の本数)
        ok('図の立体を数えた数と一致: ' + tag, close(exp, val(a)), JSON.stringify(c));
      } else {
        const v = num('頂点の数'), e = num('辺の数'), f = num('面の数');
        exp = q.q.startsWith('(') ? 2 : q.q.endsWith('辺の数') ? v + f - 2 : q.q.endsWith('面の数') ? 2 - v + e : 2 + e - f;
        ok('オイラーの多面体定理: ' + tag, close(exp, val(a)));
      }
    } else if (q.t === 'I') {
      // 教科書の手順(正しい順のキーワード)。答えの順に選択肢を並べると、この順になっているか
      const steps = { '点Pを通り，直線ℓに垂直な直線の作図': ['点Pを中心', '2点A，B', '直線PQ'], '線分ABの垂直二等分線の作図': ['2点A，B', '交点をP，Q', '直線PQ'],
        '∠AOBの二等分線の作図': ['点Oを中心', '2点P，Q', '半直線OR'], '点Pを通り，直線ℓに平行な直線の作図': ['直線ℓ上に点A', '2点P，B', '直線PC'],
        '円Oの外部の点Pから円Oへの接線の作図': ['中点M', '点Mを中心', '直線PA，PB'], '線分ABを1：2に内分する点Cの作図': ['半直線AXを引く', '等間隔に3点', '平行な直線'],
        '△ABCの外接円の作図': ['垂直二等分線を引く', '交点をO', '点Oを中心'] }[q.q];
      const seq = [...a].map(k => q.ch['アイウエ'.indexOf(k)]);
      ok('作図の手順: ' + tag, steps && seq.length === q.ch.length && new Set(a).size === a.length && seq.every((s, j) => s && s.includes(steps[j])), seq.join(' / '));
    } else if (q.t === 'J') {
      const right = { '△ABCの外心(外接円の中心)は，どの3本の線の交点か': '各辺の垂直二等分線', '△ABCの内心(内接円の中心)は，どの3本の線の交点か': '各角の二等分線',
        '△ABCの重心は，どの3本の線の交点か': '各頂点と対辺の中点を結ぶ線分', '2点A，Bから等しい距離にある点の集まり': '線分ABの垂直二等分線',
        '∠AOBの2辺OA，OBから等しい距離にある点の集まり': '∠AOBの二等分線', '線分ABの中点を作図するときに使う線': '線分ABの垂直二等分線',
        '円Oの外部の点Pから接線を作図するとき，∠PAO＝90°になる理由': '半円の弧に対する円周角は90°' }[q.q];
      ok('作図の4択: ' + tag, q.ch.length === 4 && a.length === 1 && q.ch['アイウエ'.indexOf(a)] === right);
    } else if ('KLMNOPQRS'.includes(q.t)) {
      // 整数の性質(3学期)。data.js とは別の計算(ユークリッドの互除法をくり返し割り算でなく引き算で・素数の表・総当たり)で確かめる
      const g = (x, y) => { while (x !== y) { if (x > y) x -= y; else y -= x; } return x; };
      const n = N(q.q.replace(/\^\{\d+\}/g, ''));
      const list = s => s.split('，').map(Number);
      const prime = p => p > 1 && [...Array(p).keys()].slice(2).every(d => p % d);
      const facVal = s => s.split('×').reduce((v, f) => { const m = /^(\d+)(?:\^\{(\d+)\})?$/.exec(f); ok('素因数分解の形(素数^{指数}): ' + tag, !!m && prime(+m[1]) && (!m[2] || +m[2] > 1), f); return v * (+m[1]) ** (+(m[2] || 1)); }, 1);
      let m;
      if ((m = /^(\d+) の正の約数をすべて$/.exec(q.q))) exp = [...Array(+m[1]).keys()].map(k => k + 1).filter(d => m[1] % d === 0).join('，');
      else if ((m = /^(\d+) と (\d+) の正の公約数をすべて$/.exec(q.q))) exp = [...Array(+m[1]).keys()].map(k => k + 1).filter(d => m[1] % d === 0 && m[2] % d === 0).join('，');
      else if (/の最大公約数$/.test(q.q)) {
        const [x, y] = (m = /^(\d+)＝.*，(\d+)＝/.exec(q.q)) ? [+m[1], +m[2]] : n;
        if (m) ok('素因数分解の式が正しい: ' + tag, /＝(.+)，/.exec(q.q) && facVal(/＝(.+)，/.exec(q.q)[1]) === x && facVal(/，\d+＝(.+) の/.exec(q.q)[1]) === y);
        exp = '' + g(x, y);
      } else if (/の最小公倍数$/.test(q.q)) {
        const [x, y] = (m = /^(\d+)＝.*，(\d+)＝/.exec(q.q)) ? [+m[1], +m[2]] : n;
        let l = x; while (l % y) l += x; exp = '' + l;
      } else if (q.t === 'L') { ok('素因数分解: ' + tag, facVal(a) === +q.q); exp = a; }
      else if (q.t === 'N') { const [x, y, z] = n; exp = q.q.endsWith('＋□') ? '' + (x - y * z) : '' + ((x - z) / y); const [qq, rr] = q.q.endsWith('＋□') ? [z, x - y * z] : [(x - z) / y, z]; ok('割り算の商は整数、余りは 0 以上で割る数より小さい: ' + tag, Number.isInteger(qq) && rr >= 0 && rr < y); }
      else if (q.t === 'O') exp = '' + g(n[0], n[1]);
      else if ((m = /^(\d+) から (\d+) までの自然数のうち，(\d+) と互いに素な数をすべて$/.exec(q.q))) { exp = []; for (let k = +m[1]; k <= +m[2]; k++) if (g(k, +m[3]) === 1) exp.push(k); exp = exp.join('，'); }
      else if ((m = /^(\d+) 以上 (\d+) 以下の自然数のうち，(\d+) と互いに素な数の個数$/.exec(q.q))) { exp = 0; for (let k = +m[1]; k <= +m[2]; k++) if (g(k, +m[3]) === 1) exp++; exp = '' + exp; }
      else if (q.t === 'Q') {
        m = /^(\d+)x([＋−])(\d+)y＝1/.exec(q.q); const A = +m[1], B = (m[2] === '＋' ? 1 : -1) * m[3], r = /^x＝(\d+)，y＝(−?\d+)$/.exec(a);
        const x = +r[1], y = +r[2].replace('−', '-');
        // 総当たり: x が 1 から x−1 では整数解がなく、x のとき y が整数
        let small = 0; for (let t = 1; t < x; t++) for (let u = -200; u <= 200; u++) if (A * t + B * u === 1) small++;
        ok('x が最も小さい自然数の整数解: ' + tag, A * x + B * y === 1 && small === 0);
        exp = a;
      } else if (q.t === 'R') {
        m = /^(\d+)x([＋−])(\d+)y＝1/.exec(q.q); const A = +m[1], B = (m[2] === '＋' ? 1 : -1) * m[3];
        const lin = s => { const r = /^(−?\d*)k([＋−]\d+)$/.exec(s); return [+(r[1] === '' ? 1 : r[1] === '−' ? -1 : r[1].replace('−', '-')), +r[2].replace('−', '-').replace('＋', '')]; };
        const given = /すべての整数解を ([xy])＝(.+) と表すとき，([xy])$/.exec(q.q), [p, c] = lin(given[2]), [p2, c2] = lin(a);
        const [px, cx, py, cy] = given[1] === 'x' ? [p, c, p2, c2] : [p2, c2, p, c];
        // 代入して、すべての k で成り立つ。|x|,|y|≦60 の整数解はすべて、ある k で表される
        let all = true; for (let k = -20; k <= 20; k++) if (A * (px * k + cx) + B * (py * k + cy) !== 1) all = false;
        let cover = true; for (let x = -60; x <= 60; x++) for (let y = -60; y <= 60; y++) if (A * x + B * y === 1 && ((x - cx) % px !== 0 || py * ((x - cx) / px) + cy !== y)) cover = false;
        ok('一般解: 代入して成り立ち、すべての整数解を表す: ' + tag, all && cover && px === Math.abs(B) && py === -A * Math.sign(B), `x＝${px}k＋${cx}，y＝${py}k＋${cy}`);
        exp = a;
      } else if (q.t === 'S') {
        if (q.q.includes('x＝□')) { m =/^1＝(\d+)×(\d+)−(\d+)×(\d+) より，(\d+)x＋(\d+)y＝1 の整数解の1つは x＝□，y＝(\d+)$/.exec(q.q);
          ok('逆算の式が正しい: ' + tag, +m[1] * +m[2] - +m[3] * +m[4] === 1 && +m[5] === +m[3] && +m[6] === +m[1] && m[7] === m[2]); exp = '−' + m[4];
          ok('求めた解を代入すると 1: ' + tag, +m[5] * -m[4] + +m[6] * +m[7] === 1);
        } else { m = /^(\d+)＝(\d+)×(\d+)＋(\d+)，\d+＝\d+×(\d+)＋1 を逆にたどります/.exec(q.i); const [A, B, q1, r1, q2] = [+m[1], +m[2], +m[3], +m[4], +m[5]];
          const m2 = /^1＝(\d+)−\((\d+)−(\d+)×(\d+)\)×(\d+)＝(\d+)×□−(\d+)×(\d+)$/.exec(q.q);
          ok('互除法の2段が正しい: ' + tag, A === B * q1 + r1 && B === r1 * q2 + 1 && r1 < B);
          ok('問題文の式が互除法の式と合う: ' + tag, !!m2 && +m2[1] === B && +m2[2] === A && +m2[3] === B && +m2[4] === q1 && +m2[5] === q2 && +m2[6] === B && +m2[7] === A && +m2[8] === q2);
          let c = null; for (let t = -50; t <= 50; t++) if (B * t - A * q2 === 1) c = t; exp = '' + c; }
      }
      ok('整数の性質: ' + tag, exp !== undefined && a === exp, 'exp ' + exp + ' / ' + a);
    } else ok('検算のない単元: ' + tag, false);
  } catch (e) { ok('チェック中にエラー: ' + tag, false, e.message); }
}
// 図: 指定した図がすべて描ける(オイラーの多面体定理の問題以外はすべて図あり)
for (const q of Q) {
  if (!q.fig) { ok('図がある: ' + q.q, (q.t === 'H' && q.i.startsWith('へこみ')) || q.t === 'I' || q.t === 'J' || 'KLMNOPQRS'.includes(q.t)); continue; }   // 整数の性質は図なし
  let s = ''; try { s = run(`FIG[${JSON.stringify(q.fig[0])}](...${JSON.stringify(q.fig.slice(1))})`); } catch (e) { s = e.message; }
  ok('図が描ける: ' + q.q, /^<svg[\s\S]*<\/svg>$/.test(s) && !/NaN|undefined/.test(s), s.slice(0, 60));
}
// 図の立体は正しい形か(数学的な数と照合)
const shapes = { box: [8, 12, 6], prism3: [6, 9, 5], prism5: [10, 15, 7], pyr4: [5, 8, 5], pyr6: [7, 12, 7], tetra: [4, 6, 4], octa: [6, 12, 8], dodeca: [20, 30, 12], icosa: [12, 30, 20] };
for (const k in shapes) { const c = run(`FIG.count('${k}')`); ok('図の立体の形: ' + k, [c.v, c.e, c.f].join() === shapes[k].join(), JSON.stringify(c)); }

// ---- 4. その単元のキーだけで答えを入力でき、正解になるか(全問・全部の書き方) ----
// 上付き(^{ … })は「上付き」キーを2回(始めと終わり)押して入力する(素因数分解。そのキーがある単元だけ)
const tokenize = (str, keys) => { const ks = [...keys, '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '−'].sort((a, b) => b.length - a.length), out = []; let s = str.replace(/-/g, '−');
  while (s.length) { if (keys.includes('上付き') && (s.startsWith('^{') || s[0] === '}')) { out.push('上付き'); s = s.slice(s[0] === '}' ? 1 : 2); continue; }
    const k = ks.find(k => s.startsWith(k)); if (!k) return null; out.push(k); s = s.slice(k.length); } return out; };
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
ok('辺の順序が違っても正解(HG，EF，DC)', ans(byQ('辺ABと平行な辺'), 'HG，EF，DC') === true);
ok('辺の文字の順が逆でも正解(CD，FE，GH)', ans(byQ('辺ABと平行な辺'), 'CD，FE，GH') === true);
ok('まちがい: 辺が1つ足りない', ans(byQ('辺ABと平行な辺'), 'DC，EF') === false);
ok('まちがい: 余分な辺がある', ans(byQ('辺ABと平行な辺'), 'DC，EF，HG，AD') === false);
ok('まちがい: 別の辺', ans(byQ('辺ABと平行な辺'), 'DC，EF，GC') === false);
ok('° を付けても正解(50°)', ans(byQ('∠ACB＝50° のとき，∠BAT'), '50°') === true);
ok('正解表示は ° 付き', run(`Q.find(q=>q.id===${JSON.stringify(byQ('∠ACB＝50° のとき，∠BAT'))}).x`) === '50°');
ok('d＝ を付けても正解(d＝8)', ans(byQ('半径5と3の2つの円が外接するとき，d'), 'd＝8') === true);
ok('不等式の向きを変えても正解(8＜d)', ans(byQ('半径5と3の2つの円が互いに外部にあるとき，d の値の範囲'), '8＜d') === true);
ok('逆向きの連続不等式も正解(8＞d＞2)', ans(byQ('半径5と3の2つの円が2点で交わるとき，d の値の範囲'), '8＞d＞2') === true);
ok('まちがい: 範囲の端の数', ans(byQ('半径5と3の2つの円が2点で交わるとき，d の値の範囲'), '3＜d＜8') === false);
ok('まちがい: 等号付き', ans(byQ('半径5と3の2つの円が2点で交わるとき，d の値の範囲'), '2≦d≦8') === false);
ok('並べかえ: 正しい順なら正解', ans(byQ('線分ABの垂直二等分線の作図'), 'ウアイ') === true);
ok('まちがい: 並べかえの順が違う(同じ記号でも不正解)', ans(byQ('線分ABの垂直二等分線の作図'), 'アウイ') === false);
ok('まちがい: 並べかえで記号が足りない', ans(byQ('線分ABの垂直二等分線の作図'), 'ウア') === false);
ok('まちがい: 4択で別の記号', ans(byQ('△ABCの重心は，どの3本の線の交点か'), 'ア') === false);
ok('まちがい: 4択で2つ入力', ans(byQ('△ABCの重心は，どの3本の線の交点か'), 'アエ') === false);
const choiceIds = Q.filter(q => q.t === 'I' || q.t === 'J'); ok('作図の問題に選択肢がある', choiceIds.every(q => Array.isArray(q.ch) && q.ch.length >= 3));
ok('作図以外の問題には選択肢がない', Q.filter(q => q.t !== 'I' && q.t !== 'J').every(q => !q.ch));
ok('まちがい: 3√2 と √32 は別', ans(byQ('PA＝3，PB＝6 のとき，PT'), '√32') === false);
// 整数の性質(3学期)
const fx = byQ('3x＋4y＝1 の整数解のうち，x が最も小さい自然数であるもの');
ok('整数解: x＝…，y＝… の順を入れかえても正解', ans(fx, 'y＝−2，x＝3') === true && ans(fx, 'x＝3，y＝−2') === true);
ok('まちがい: 整数解で y＝ を書かない(どちらが y かわからない)', ans(fx, '3，−2') === false);
ok('まちがい: 整数解の x と y の取り違え', ans(fx, 'x＝−2，y＝3') === false);
ok('まちがい: 整数解の符号', ans(fx, 'x＝3，y＝2') === false);
ok('約数: 順序が違っても正解', ans(byQ('18 の正の約数をすべて'), '18，9，6，3，2，1') === true);
ok('まちがい: 約数の漏れ', ans(byQ('18 の正の約数をすべて'), '1，2，3，6，18') === false);
ok('素因数分解: 因数の順が違っても正解', ans(byQ('72'.replace('72', '90')), '5×3^{2}×2') === true);
ok('まちがい: 素因数分解を指数でまとめていない', ans(byQ('90'), '2×3×3×5') === false);
ok('まちがい: 素因数分解の指数', ans(byQ('90'), '2×3^{3}×5') === false);
const gen = byQ('3x＋8y＝1 の整数解の1つは x＝3，y＝−1。すべての整数解を x＝8k＋3 と表すとき，y');
ok('一般解: 項の順が違っても正解', ans(gen, '−1−3k') === true && ans(gen, 'y＝−3k−1') === true);
ok('まちがい: 一般解の k の係数の符号', ans(gen, '3k−1') === false);
ok('まちがい: 一般解の係数の取り違え(a と b)', ans(gen, '−8k−1') === false);

// ---- 6. キー配置: 1〜9は3×3、その下が − 0 ⌫ ----
const seen = new Set();
for (const q of Q) { if (seen.has(q.t)) continue; seen.add(q.t);
  const L = run(`keyLayout(Q.find(q=>q.id===${JSON.stringify(q.id)}))`), k = L.indexOf('1');
  ok('キー配置: 単元' + q.t, k % 3 === 0 && L.slice(k, k + 12).join('') === '123456789−0⌫'); }

// ---- 7. 記録・単元・引き継ぎ ----
run("P.days={};P.wrong={};P.units=PLAN.map(e=>e.id);P.set=null");
ok('1日の問題数は5問', run('buildDaily().length') === 5);
run("P.units=['tc']"); ok('1単元だけでも5問', run('buildDaily().length') === 5);
const setDays = a => run(`P.days={};${JSON.stringify(a)}.forEach(o=>{P.days[dayKey(o)]={completed:true,score:5}})`);
setDays([-2, -1, 0]); ok('連続日数', run("drawRecords('',0)") === 3);
const code = run('exportCode()'); run('P.days={}');
ok('引き継ぎコード', run(`importCode(${JSON.stringify(code)})`) === true && run('Object.keys(P.days).length') === 3);

return { typed };
};
