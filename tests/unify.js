// 段階3.5 の検査: 3科目の判定と動きがそろっていること。node tests/run.js から呼ばれる
//  1. 「x＝」付き・「°」付きの答えが、3科目とも ○
//  2. 「1/−2」のように、マイナスを分母に書いた答えは、3科目とも ×
//  3. 月の移動: 3科目とも、終了画面と記録タブの両方に ◀▶ があり、今月より先へは進めない
//  4. 判定・月の移動の設定が、科目ごとに分かれていない
'use strict';
const { SUBJECTS, source, load, counter } = require('./lib');
const J = JSON.stringify;
const BASE = [2026, 10, 16];   // 2026-11-16

function judge(id) {
  const c = counter(id + ' 判定をそろえる');
  const app = load(id, { date: BASE, katex: { renderToString: s => s } });
  // アプリの check() をそのまま呼ぶ(golden と同じ呼び方)
  const check = (qExpr, r) => app.run(`daily=[${qExpr}];index=0;results=[];checked=false;fractions=[];activeFraction=null;` +
    `raw.answer=${J(r.answer || '')};raw.numerator=${J(r.numerator || '')};raw.denominator=${J(r.denominator || '')};raw.full=${J(r.full || '')};check();results[results.length-1]`);
  const Q = app.json('Q.map(q=>({q:q.q,i:q.i||"",m:q.m,a:q.a||null,f:q.f||null,exact:!!q.exact}))');
  const plain = Q.map((q, i) => [q, i]).filter(([q]) => q.m === 'n' && !q.exact);   // ふつうの入力欄の問題

  // ---- 1. x＝ と ° ----
  // 答えが1つの値(数・式)の問題すべてで、「x＝」「°」を付けても ○ になる
  const single = plain.filter(([q]) => !/[，＜＞≦≧＝ぁ-ん一-龠]/.test(q.a[0]));
  single.forEach(([q, i]) => {
    c.ok(`「x＝」を付けても ○: ${q.q} → x＝${q.a[0]}`, check(`Q[${i}]`, { answer: 'x＝' + q.a[0] }) === true);
    c.ok(`「°」を付けても ○: ${q.q} → ${q.a[0]}°`, check(`Q[${i}]`, { answer: q.a[0] + '°' }) === true);
  });
  c.ok('「x＝」「°」を確かめる問題がある', single.length > 0, single.length + '問');
  // 付けても、値がちがえば ×
  if (single.length) {
    const [q, i] = single[0];
    c.ok('「x＝」を付けても、値がちがえば ×', check(`Q[${i}]`, { answer: 'x＝' + q.a[0] + '9' }) === false);
    c.ok('「°」を付けても、値がちがえば ×', check(`Q[${i}]`, { answer: q.a[0] + '9°' }) === false);
  }
  // 外してよい文字は x・d・r・θ だけ。ほかの文字(a＝ など)は外さない
  const T = a => `{id:'_t',m:'n',a:[${J(a)}],x:''}`;
  ['x', 'd', 'r', 'θ'].forEach(v => c.ok(`「${v}＝」は付けても付けなくても ○`, check(T('2'), { answer: v + '＝2' }) === true && check(T('2'), { answer: '2＝' + v }) === true));
  ['a', 'b', 'y', 'α', 'A'].forEach(v => c.ok(`「${v}＝」は外さない(×)`, check(T('2'), { answer: v + '＝2' }) === false));
  // 「，」の順と不等式の向きも、3科目とも問わない
  c.ok('「，」で区切った答えの順は問わない', check(T('2，3'), { answer: '3，2' }) === true && check(T('2，3'), { answer: '2' }) === false);
  c.ok('不等式の向きは問わない', check(T('x＜1，3＜x'), { answer: 'x＞3，1＞x' }) === true && check(T('1＜x＜3'), { answer: '3＞x＞1' }) === true && check(T('1＜x＜3'), { answer: '1≦x≦3' }) === false);
  c.ok('角度の答え: 50 と 50° はどちらも ○、5° は ×', check(T('50'), { answer: '50°' }) === true && check(T('50'), { answer: '50' }) === true && check(T('50'), { answer: '5°' }) === false);

  // ---- 2. マイナスを分母に書いた形は × ----
  const F = (n, d) => `{id:'_t',m:'f',f:[[${J(n)},${J(d)}]],x:''}`;
  c.ok('分数の入力欄: −1/2 は ○', check(F('−1', '2'), { numerator: '−1', denominator: '2' }) === true);
  c.ok('分数の入力欄: 分母にマイナス(1/−2)は ×', check(F('−1', '2'), { numerator: '1', denominator: '−2' }) === false);
  c.ok('分数の入力欄: 分子・分母の両方にマイナス(−1/−2)は ×', check(F('1', '2'), { numerator: '−1', denominator: '−2' }) === false);
  c.ok('分数の入力欄: 式の分数でも、分母にマイナスは ×', check(F('−1±√5', '2'), { numerator: '1±√5', denominator: '−2' }) === false);
  c.ok('ふつうの入力欄: −1/2 に 1/−2 と書くと ×', check(T('−1/2'), { answer: '1/−2' }) === false && check(T('−1/2'), { answer: '−1/2' }) === true);
  c.ok('ふつうの入力欄: x＝ を付けても 1/−2 は ×', check(T('−1/2'), { answer: 'x＝1/−2' }) === false && check(T('−1/2'), { answer: 'x＝−1/2' }) === true);
  c.ok('ふつうの入力欄: −2 に 2/−1 と書くと ×', check(T('−2'), { answer: '2/−1' }) === false);
  // 実際の分数の問題すべてで、マイナスを分母に移した形は ×
  let moved = 0;
  Q.forEach((q, i) => { if (q.m !== 'f') return; const [n, d] = q.f[0];
    const r = n.startsWith('−') || n.startsWith('-') ? { numerator: n.slice(1), denominator: '−' + d } : { numerator: '−' + n, denominator: '−' + d };
    moved++; c.ok(`マイナスを分母に書くと ×: ${q.q} → ${r.numerator}/${r.denominator}`, check(`Q[${i}]`, r) === false); });
  // 答えが負の数の問題すべてで、「絶対値/−1」の形は ×
  plain.filter(([q]) => /^[−-]\d+(\.\d+)?$/.test(q.a[0])).forEach(([q, i]) => { moved++;
    c.ok(`マイナスを分母に書くと ×: ${q.q} → ${q.a[0].slice(1)}/−1`, check(`Q[${i}]`, { answer: q.a[0].slice(1) + '/−1' }) === false); });
  c.note = `x＝・° を確かめた問題 ${single.length}、マイナスを分母に書いた形 ${moved}`;
  return c;
}

// ---- 3. 月の移動(終了画面と記録タブ) ----
function monthNav(id) {
  const c = counter(id + ' 月の移動');
  const html = load(id, { date: BASE }).run('pageHTML()');
  ['mPrev', 'mNext', 'fPrev', 'fNext'].forEach(b => c.ok(`◀▶ のボタンがある: ${b}`, new RegExp(`<button id="${b}"[^>]*>[◀▶]</button>`).test(html)));
  c.ok('記録タブ: ◀ 月 ▶ の並び', /<div class="mnav"><button id="mPrev"[^>]*>◀<\/button><h3 id="month2"><\/h3><button id="mNext"[^>]*disabled>▶<\/button><\/div>/.test(html));
  c.ok('終了画面: ◀ 月 ▶ の並び', /<div class="mnav"><button id="fPrev"[^>]*>◀<\/button><h3 id="month"><\/h3><button id="fNext"[^>]*disabled>▶<\/button><\/div>/.test(html));
  // 実際に押して確かめる(今日は 2026-11-16)
  const app = load(id, { date: BASE, dom: true }), $ = s => `document.querySelector('${s}')`;
  const state = (btn, month) => app.run(`String(${$('#' + btn)}.disabled)+' '+${$('#' + month)}.textContent`);
  // 終了画面
  app.run('showFinish(3)');
  c.ok('終了画面: はじめは今月で、▶ は押せない', state('fNext', 'month') === 'true 2026年11月', state('fNext', 'month'));
  app.run(`${$('#fNext')}.onclick()`);
  c.ok('終了画面: 今月で ▶ を押しても、先の月へ進まない', state('fNext', 'month') === 'true 2026年11月' && app.run('foff') === 0, state('fNext', 'month'));
  app.run(`${$('#fPrev')}.onclick()`);
  c.ok('終了画面: ◀ で前の月へ。▶ が押せるようになる', state('fNext', 'month') === 'false 2026年10月', state('fNext', 'month'));
  app.run(`${$('#fPrev')}.onclick()`);
  c.ok('終了画面: もう一度 ◀ で2か月前', state('fNext', 'month') === 'false 2026年9月', state('fNext', 'month'));
  app.run(`${$('#fNext')}.onclick();${$('#fNext')}.onclick()`);
  c.ok('終了画面: ▶ で今月にもどると、▶ はまた押せなくなる', state('fNext', 'month') === 'true 2026年11月', state('fNext', 'month'));
  app.run(`${$('#fNext')}.onclick();${$('#fNext')}.onclick()`);
  c.ok('終了画面: 何度押しても今月より先へ進まない', state('fNext', 'month') === 'true 2026年11月' && app.run('foff') === 0);
  // 記録タブ
  app.run(`${$('#tabR')}.onclick()`);
  c.ok('記録タブ: 開いたときは今月で、▶ は押せない', state('mNext', 'month2') === 'true 2026年11月', state('mNext', 'month2'));
  app.run(`${$('#mNext')}.onclick()`);
  c.ok('記録タブ: 今月で ▶ を押しても、先の月へ進まない', state('mNext', 'month2') === 'true 2026年11月' && app.run('off') === 0);
  app.run(`${$('#mPrev')}.onclick()`);
  c.ok('記録タブ: ◀ で前の月へ。▶ が押せるようになる', state('mNext', 'month2') === 'false 2026年10月', state('mNext', 'month2'));
  app.run(`${$('#mNext')}.onclick()`);
  c.ok('記録タブ: ▶ で今月にもどると、▶ はまた押せなくなる', state('mNext', 'month2') === 'true 2026年11月');
  app.run(`${$('#mPrev')}.onclick();${$('#tabQ')}.onclick();${$('#tabR')}.onclick()`);
  c.ok('記録タブ: 開き直すと今月にもどる', state('mNext', 'month2') === 'true 2026年11月', state('mNext', 'month2'));
  return c;
}

// ---- 4. 設定が科目ごとに分かれていない ----
function settings() {
  const c = counter('そろえた設定');
  for (const id of Object.keys(SUBJECTS)) {
    const app = load(id, { date: BASE });
    c.ok(`${SUBJECTS[id].name}: 判定・月の移動の設定を持っていない(エンジンの決まった動き)`, app.run(`'judge' in SUBJECT || 'monthNav' in SUBJECT`) === false);
    c.ok(`${SUBJECTS[id].name}: 外してよい文字は x・d・r・θ`, J(app.json('VARS')) === J(['x', 'd', 'r', 'θ']));
  }
  c.ok('エンジンに judge・monthNav の分かれ道がない', !/JUDGE|SUBJECT\.judge|SUBJECT\.monthNav/.test(source('core/drill.js')));
  return c;
}

module.exports = ids => [...ids.map(judge), ...ids.map(monthNav), settings()];
