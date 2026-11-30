// 解説の検査(段階4)。node tests/run.js から呼ばれる
//  1. 数学I・Aの全問題に解説が出る(問題の行の kai か、科目の自動の解説)。2〜4行
//  2. 解説の最後の行が、正解の表示と同じ値・同じ形で終わる
//  3. 解説の途中の式(＝ でつながった計算)が、数で比べられるものは正しい
//  4. 全解説を KaTeX で表示して、エラーがない。式の書き方(^{ ² / √ など)がそのまま出ていない
//  5. 解説を出す順番(kai → 自動の解説 → なし)。解説は問題 ID に影響しない
// 数学IIの解説が今までの表示と同じことは、tests/display.js(段階2の記録との比較)が確かめている。
'use strict';
const path = require('path');
const { ROOT, load, counter } = require('./lib');
const katex = require(path.join(ROOT, 'core', 'katex', 'katex.min.js'));
const J = JSON.stringify;
const BASE = [2026, 10, 16];
const visible = html => html.replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '').replace(/<[^>]+>/g, '');

// 式を数として計算する。数として読めないもの(文字をふくむ式など)は null
function value(s) {
  let e = s.replace(/\s/g, '').replace(/°/g, '').replace(/−/g, '-').replace(/＋/g, '+').replace(/×/g, '*').replace(/÷/g, '/')
    .replace(/√\{([^{}]*)\}/g, 'Q($1)').replace(/√(\d+(?:\.\d+)?)/g, 'Q($1)').replace(/²/g, '**2')
    .replace(/(\d|\))(?=Q|\()/g, '$1*');
  if (!e || !/^[\d+\-*/().Q]+$/.test(e) || !/\d/.test(e)) return null;
  try { const v = Function('Q', 'return ' + e)(Math.sqrt); return typeof v === 'number' && isFinite(v) ? v : null; } catch (err) { return null; }
}
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function explanations(id) {
  const c = counter(id + ' 解説');
  const app = load(id, { date: BASE, katex });
  const Q = app.json('Q.map(q=>({id:q.id,q:q.q,i:q.i||"",x:q.x,a:q.a||null,kai:!!q.kai,lines:explainOf(q),betsu:betsuOf(q)}))');
  // 別解にも、解説と同じ検査をかける(2〜4行、最後の行が正解と同じ、途中の計算、KaTeX)
  const ALL = Q.flatMap(q => [{ ...q, kind: '' }, ...q.betsu.map((b, k) => ({ ...q, lines: b, kind: '[別解' + (q.betsu.length > 1 ? k + 1 : '') + '] ' }))]);
  const counted = new RegExp('\\d+(?=' + app.json('COUNTERS').join('|') + ')|(?<=第)\\d+', 'g');
  let chains = 0, checkedQ = 0, lines = 0;
  ALL.forEach(q => {
    const tag = q.kind + q.q + (q.i ? '(' + q.i.slice(0, 16) + ')' : '');
    // 1. 解説がある
    c.ok('解説がある: ' + tag, q.lines.length > 0);
    if (!q.lines.length) return;
    c.ok('解説は2〜4行: ' + tag, q.lines.length >= 2 && q.lines.length <= 4, q.lines.length + '行');
    // 2. 最後の行が、正解の表示と同じ形で終わる(正解の前は「＝」か空白、または行の全体が正解)
    const last = q.lines[q.lines.length - 1], pre = last.endsWith(q.x) ? last.slice(0, last.length - q.x.length) : null;
    c.ok('解説の最後が正解と同じ: ' + tag, pre !== null && (pre === '' || /[＝ ]$/.test(pre)), `解説の最後「${last}」 / 正解「${q.x}」`);
    // 3. 途中の式: ＝ でつながった計算のうち、数として読める辺どうしが等しい
    let numeric = false;
    const firstValue = {}, lastValue = [];
    q.lines.forEach((line, n) => {
      lines++;
      const ps = app.json(`parts(${J(line)})`);
      // 日本語のかっこ「(辺の数)」のとなりで切れた式は、式の一部なので計算しない(例: 8−(辺の数)＋6＝2)
      const whole = (p, k) => !(ps[k - 1] && ps[k - 1][0] === 'text' && /\)$/.test(ps[k - 1][1])) && !(ps[k + 1] && ps[k + 1][0] === 'text' && /^\(/.test(ps[k + 1][1]));
      const maths = ps.some(p => p[0] === 'text') ? ps.filter((p, k) => p[0] === 'math' && whole(p, k)).map(p => p[1]) : [line];
      let lineLast = null;
      maths.forEach(m => {
        if (!m.includes('＝')) return;
        const vals = m.split('＝').map(value).filter(v => v !== null);
        if (vals.length) lineLast = vals[vals.length - 1];
        if (vals.length < 2) return;
        chains++; numeric = true;
        c.ok(`途中の計算が正しい: ${tag} → ${m}`, vals.every(v => near(v, vals[0])), vals.join(' / '));
      });
      lastValue[n] = lineLast;
    });
    // 最後の行が数の答えのとき、その前の行の計算の結果と、正解の数が同じ
    const xv = value(q.x), prev = lastValue[q.lines.length - 2];
    if (xv !== null && prev !== null && prev !== undefined && /＝/.test(q.lines[q.lines.length - 2]) && q.lines.length >= 2 && !/の解は|より|だから/.test(q.lines[q.lines.length - 2].split('＝')[0])) {
      const sameLhs = (q.lines[q.lines.length - 2].match(/^([A-Za-z∠′²]+)＝/) || [])[1], lastLhs = (last.match(/([A-Za-z∠′²]+)＝[^＝]*$/) || [])[1];
      if (sameLhs && last === sameLhs + '＝' + q.x) { numeric = true; c.ok('計算の結果が正解と同じ: ' + tag, near(prev, xv), `${prev} / 正解 ${xv}`); }
    }
    // 最後の行の計算の結果が、正解の数と同じ
    const lv = /＝[^＝]*$/.test(last) && value(last.replace(/^.*[ぁ-ん一-龠、。]\s*/, '').split('＝').pop()) !== null && last.endsWith('＝' + q.x) ? lastValue[q.lines.length - 1] : null;
    if (xv !== null && lv !== null && lv !== undefined) { numeric = true; c.ok('最後の行の値が正解と同じ: ' + tag, near(lv, xv), `${lv} / 正解 ${xv}`); }
    if (numeric) checkedQ++;
    // 4. KaTeX で表示できる
    q.lines.forEach(line => {
      const ps = app.json(`parts(${J(line)})`), mixed = ps.some(p => p[0] === 'text') && !app.run('!!SUBJECT.explainAsFormula');
      const maths = mixed ? ps.filter(p => p[0] === 'math').map(p => p[1]) : [line];
      let err = '';
      for (const m of maths) { try { katex.renderToString('\\displaystyle ' + app.run(`tex(${J(m)})`), { throwOnError: true }); } catch (e) { err = m + ' → ' + e.message; } }
      c.ok(`解説が KaTeX でエラーにならない: ${line}`, !err, err);
      const html = app.run(`lineHTML(${J(line)})`);
      c.ok(`解説が KaTeX の表示になっている: ${line}`, !/class="math"|katex-error/.test(html), html.slice(0, 80));
      if (mixed || !ps.some(p => p[0] === 'text')) {
        const texts = mixed ? ps.filter(p => p[0] === 'text').map(p => p[1]).join('|').replace(counted, '') : '';
        const left = texts.match(/[\^{}²√\/_\\A-Za-z0-9＝＋−＜＞≦≧±∠△°′₀-₉]/) || visible(html).match(/[\^{}²\/_\\₀-₉]|√\{/);
        c.ok(`解説に式の書き方が残っていない: ${line}`, !left, left && ('残った文字「' + left[0] + '」 画面の文字: ' + visible(html)));
      }
    });
  });
  const kai = Q.filter(q => q.kai).length, nb = ALL.length - Q.length;
  c.ok('別解は、解説のある問題にだけ付いている', Q.every(q => !q.betsu.length || q.lines.length > 0));
  c.note = `${Q.length}問(問題ごと ${kai}・自動 ${Q.length - kai})、別解 ${nb}個(${Q.filter(q => q.betsu.length).length}問)、解説と別解 ${lines}行、途中の計算 ${chains}個、数で確かめた解説・別解 ${checkedQ}・確かめられなかったもの ${ALL.length - checkedQ}`;
  c.stats = { id, questions: Q.length, kai, auto: Q.length - kai, lines, chains, checkedQ, unchecked: Q.filter(q => !q._n).length };
  return c;
}

// ---- 5. しくみ ----
function mechanism() {
  const c = counter('解説のしくみ');
  const app = load('suuA', { date: BASE, katex });
  c.ok('問題の行の kai があれば、それを出す', J(app.json(`explainOf({q:'x',t:'A',kai:['a','b']})`)) === J(['a', 'b']));
  c.ok('kai がなければ、科目の自動の解説を出す', app.json(`explainOf(Q.find(q=>!q.kai))`).length > 0);
  c.ok('どちらもなければ、解説は出さない', J(app.json(`explainOf({q:'どの型にも当てはまらない問題',t:'Z'})`)) === '[]');
  c.ok('オプション { fig, ch, kai } を読む', J(app.json(`makeQuestions('u','T','g',[['問題','1',0,{fig:['cube'],ch:['あ','い'],kai:['k1','k2']}]])[0]`)).includes('"kai":["k1","k2"]')
    && app.run(`makeQuestions('u','T','g',[['問題','1',0,{fig:['cube'],ch:['あ','い'],kai:['k1','k2']}]])[0].exact`) === true);
  c.ok('図・選択肢・解説は、問題 ID に影響しない', app.run(`makeQuestions('u','T','g',[['問題','1',0,{kai:['k']}]])[0].id`) === app.run(`makeQuestions('u','T','g',[['問題','1']])[0].id`)
    && app.run(`makeQuestions('u','T','g',[['問題','1','指示',{fig:['cube']}]])[0].id`) === app.run(`makeQuestions('u','T','g',[['問題','1','指示']])[0].id`));
  for (const id of ['suu1', 'suuA']) {
    const a = load(id, { date: BASE, katex });
    c.ok(`${id}: 解説の1行は、問題文と同じ決まり(文と式に分ける)で表示する`, a.run(`lineHTML('2点A，B から等しい距離')`) === a.run(`mathHTML('2点A，B から等しい距離')`) && a.run('!SUBJECT.explainAsFormula'));
  }
  const s2 = load('suu2', { date: BASE, katex });
  c.ok('suu2: 解説の1行は、今までどおり1つの式として表示する', s2.run(`lineHTML('単位円で 0° の点は (1, 0)')`) === s2.run(`KX('単位円で 0° の点は (1, 0)')`));
  // 別解
  const B = `makeQuestions('u','T','g',[['問題','1',0,{kai:['k1','k2'],betsu:[['b1','b2'],['c1','c2']]}]])[0]`;
  c.ok('オプションの betsu(別解)を読む。別解は問題 ID に影響しない', J(app.json(`betsuOf(${B})`)) === J([['b1', 'b2'], ['c1', 'c2']]) && app.run(`${B}.id`) === app.run(`makeQuestions('u','T','g',[['問題','1']])[0].id`));
  const h2 = app.run(`kaiHTML(${B})`), h1 = app.run(`kaiHTML(makeQuestions('u','T','g',[['問題','1',0,{kai:['k1','k2'],betsu:[['b1','b2']]}]])[0])`), h0 = app.run(`kaiHTML(makeQuestions('u','T','g',[['問題','1',0,{kai:['k1','k2']}]])[0])`);
  c.ok('別解は、解説のあとに小見出し「別解」で区切って出す', /^<div class="kai"><b>解説<\/b>(<div>.*?<\/div>){2}<b class="betsu">別解<\/b>(<div>.*?<\/div>){2}<\/div>$/.test(h1), h1.replace(/<span[\s\S]*?<\/span>/g, '').slice(0, 200));
  c.ok('別解が2つ以上あれば「別解1」「別解2」', h2.includes('<b class="betsu">別解1</b>') && h2.includes('<b class="betsu">別解2</b>') && !h2.includes('別解</b>'));
  c.ok('別解がなければ、今までと同じ(解説だけ)', /^<div class="kai"><b>解説<\/b>(<div>.*?<\/div>){2}<\/div>$/.test(h0) && !h0.includes('別解'));
  c.ok('解説がなければ、欄を出さない', app.run(`kaiHTML({q:'どの型にも当てはまらない問題',t:'Z'})`) === '');
  c.ok('自動の解説は、配列でも { kai, betsu } でも返せる', (() => { const a = load('suu1', { date: BASE, katex }); return a.run(`Array.isArray(SUBJECT.explain(Q.find(q=>q.t==='G')))`) && a.run(`betsuOf(Q.find(q=>q.t==='D')).length`) === 1 && a.run(`betsuOf(Q.find(q=>q.t==='G')).length`) === 0; })());
  c.ok('suu2: 解説の欄は今までと同じ形(別解なし)', s2.run(`kaiHTML(Q[0])`) === s2.run(`'<div class="kai"><b>解説</b>' + SUBJECT.explain(Q[0]).map(l => '<div>' + KX(l) + '</div>').join('') + '</div>'`) && s2.run(`Q.filter(q=>q.u!=='calc').every(q=>betsuOf(q).length===0)`));
  // 数学II 3学期(微分法と積分法)は、問題の行の kai と betsu で解説・別解を出す(tests/suu2.js で中身を確かめる)
  c.ok('suu2: 微分法と積分法の問題には問題ごとの解説があり、別解は「別解」で区切って出る', s2.run(`Q.filter(q=>q.u==='calc').every(q=>q.kai&&q.kai.length>=2)`) && /<b class="betsu">別解<\/b>/.test(s2.run(`kaiHTML(Q.find(q=>q.u==='calc'&&q.betsu))`)));
  c.ok('量の記号の R(全角の Ｒ)は斜体、点の名前の R は立体', app.run(`tex('d＝Ｒ＋r')`) === 'd=R+r' && app.run(`tex('OR')`) === '\\mathrm{OR}');
  c.ok('数え方の数字(2点・3本・2乗)は、解説でもふつうの文字', J(app.json(`parts('2点A，B')`)[0]) === J(['text', '2点']) && J(app.json(`parts('偏差の2乗の平均値')`)) === J([['text', '偏差の2乗の平均値']]));
  return c;
}

// ---- 6. 数学A: 半径を表す R は全角の「Ｒ」で書く(半角の R は点の名前としてだけ使う) ----
// 数学Aでは半角の大文字が点の名前(立体)で表示されるので、半径の R を半角で書くと、点の名前の字になってしまう。
// 半径として使われた半角の R: ほかの大文字とつながっていない R で、すぐとなりが式の記号(＋ − × ÷ / ＝ ＜ ＞ ≦ ≧)か、すぐ前が「半径」
const HALF_R = /(?<![A-Z])R(?![A-Z′])\s*[＋−×÷\/＝＜＞≦≧]|[＋−×÷\/＝＜＞≦≧]\s*(?<![A-Z])R(?![A-Z′])|半径\s*R(?![A-Z])/;
function radiusLetter() {
  const c = counter('suuA 半径の R は全角');
  const app = load('suuA', { date: BASE, katex });
  const all = app.json('Q.flatMap(q=>[explainOf(q),...betsuOf(q)].flat().map(l=>[q.q,l]))');
  all.forEach(([q, line]) => c.ok(`半径の R が半角で書かれていない: ${q} → ${line}`, !HALF_R.test(line), line));
  // 検査そのものの確かめ: 半径の R(半角)は見つけ、点の名前の R は見のがす
  ['d＝R＋r', 'R−r＜d＜R＋r', 'd＞R＋r', '半径 R の円', '半径を、大きい方から R，r とする'.replace('R，', 'R＋'), 'd＜R − r'].forEach(s => c.ok('検査が半角の R(半径)を見つける: ' + s, HALF_R.test(s)));
  ['d＝Ｒ＋r', 'Ｒ−r＜d＜Ｒ＋r', '半径を、大きい方から Ｒ，r とする', '点R を作る', 'PC∥RB だから AC：CB＝AP：PR＝1：2', '半直線ORを引く', '3点P，Q，Rをとり，線分RBを引く', '半径ORの円'].forEach(s => c.ok('検査が点の名前の R・全角の Ｒ を見のがす: ' + s, !HALF_R.test(s)));
  c.ok('全角の Ｒ を使った解説がある(2つの円の単元)', all.filter(([, l]) => l.includes('Ｒ')).length >= 10, all.filter(([, l]) => l.includes('Ｒ')).length + '行');
  c.ok('全角の Ｒ は斜体の R、半角の R は立体(点の名前)で表示される', app.run(`tex('Ｒ−r')`) === 'R-r' && app.run(`tex('R')`) === '\\mathrm{R}');
  c.note = `解説・別解 ${all.length}行`;
  return c;
}

module.exports = ids => [...ids.filter(id => id !== 'suu2').map(explanations), mechanism(), ...(ids.includes('suuA') ? [radiusLetter()] : [])];
