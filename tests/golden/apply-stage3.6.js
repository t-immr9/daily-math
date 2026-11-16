// 段階3.6(「°」と「x＝」を外すのを、角度の問題・値を聞いている問題だけに絞る)で、golden の判定の記録を更新するための道具。1回だけ使った。もう実行しない。
// 使い方:  node tests/golden/apply-stage3.6.js          … 変わる記録を書き出すだけ(更新しない)
//          node tests/golden/apply-stage3.6.js --apply  … 条件をすべて満たすときだけ、判定の記録を更新する
// 変わってよい記録(先生と決めた。どちらも「○→×」で、種類は「x＝ を付けた答え」か「° を付けた答え」だけ):
//   A. 段階3.5の戻し: 段階3.5で「×→○」にした記録のうち、今回の絞りこみで対象外になったもの
//   B. 移す前からの動きの変更: 移す前のアプリが、どの問題でも「°」「x＝」を外して ○ にしていたもの(採点として正しくなかった)
// これ以外が1件でも変われば、更新せずに止まる。
'use strict';
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { load } = require('../lib');
const J = JSON.stringify;
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object'
  ? Object.keys(v).sort().reduce((o, k) => (o[k] = sortKeys(v[k]), o), {}) : v;
const GIT = process.env.GIT || 'git';
// 段階3.5 の前(commit 46029ce)の判定の記録。ここで × だったものが、段階3.5で ○ にした記録
const before35 = id => JSON.parse(execFileSync(GIT, ['-C', path.join(__dirname, '..', '..'), 'show', `46029ce:tests/golden/${id}-verdicts.json`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
const KINDS = { '書き換え:x＝を付ける': 'x＝ を付けた答え', '書き換え:°を付ける': '° を付けた答え' };
const NAME = { suu1: '数学I', suu2: '数学II', suuA: '数学A' };

const report = [], stop = [], files = {};
for (const id of ['suu1', 'suu2', 'suuA']) {
  const file = path.join(__dirname, id + '-verdicts.json'), G = JSON.parse(fs.readFileSync(file, 'utf8')), B = before35(id);
  const app = load(id, { date: [2026, 10, 16], katex: { renderToString: s => s } });
  const index = app.json('Q.map(q=>q.id)'), Q = app.json('Q.map(q=>({q:q.q,i:q.i||""}))');
  const out = { id, A: {}, B: {}, examples: { A: [], B: [] } };
  G.forEach((g, gi) => {
    const qi = index.indexOf(g.id);
    g.inputs.forEach((x, xi) => {
      const r = { answer: '', numerator: '', denominator: '', full: '', ...x.input };
      const now = app.run(`daily=[Q[${qi}]];index=0;results=[];checked=false;fractions=[];activeFraction=null;` +
        `raw.answer=${J(r.answer)};raw.numerator=${J(r.numerator)};raw.denominator=${J(r.denominator)};raw.full=${J(r.full)};check();results[results.length-1]`);
      if (now === x.ok) return;
      const b = B[gi] && B[gi].id === g.id && B[gi].inputs[xi] && J(B[gi].inputs[xi].input) === J(x.input) ? B[gi].inputs[xi] : null;
      const what = `${NAME[id]}: ${Q[qi].q}(${Q[qi].i}) 入力 ${Object.values(x.input).join(' / ')} [${x.kind}] 記録 ${x.ok ? '○' : '×'} → 新 ${now ? '○' : '×'}`;
      if (!(x.ok === true && now === false && KINDS[x.kind] && b)) { stop.push(what); return; }
      const group = b.ok === false ? 'A' : 'B';   // 段階3.5の前は × → A(段階3.5の戻し)、○ → B(移す前からの動きの変更)
      out[group][x.kind] = (out[group][x.kind] || 0) + 1;
      out.examples[group].push({ q: Q[qi].q, i: Q[qi].i, input: Object.values(x.input).join(' / '), kind: KINDS[x.kind] });
      x.ok = now;
    });
  });
  files[file] = G;
  report.push(out);
}
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
for (const r of report) {
  console.log(`${NAME[r.id]}: A 段階3.5の戻し ${sum(r.A)} 件(${Object.entries(r.A).map(([k, n]) => KINDS[k] + ' ' + n).join(' / ') || 'なし'})` +
    `  B 移す前からの動きの変更 ${sum(r.B)} 件(${Object.entries(r.B).map(([k, n]) => KINDS[k] + ' ' + n).join(' / ') || 'なし'})`);
}
const totalA = report.reduce((a, r) => a + sum(r.A), 0), totalB = report.reduce((a, r) => a + sum(r.B), 0);
console.log(`合計: A ${totalA} 件 / B ${totalB} 件 / それ以外 ${stop.length} 件`);
stop.slice(0, 40).forEach(s => console.log('  ! ' + s));
if (stop.length || totalA !== 242 || totalB !== 234) { console.log('\n止めます(先生と確認した件数 A 242・B 234 と違う、またはそれ以外の変更がある)。golden は更新していません。'); process.exit(1); }
if (!process.argv.includes('--apply')) { console.log('\n(書き出しただけ。golden は更新していません)'); process.exit(0); }
for (const [file, G] of Object.entries(files)) fs.writeFileSync(file, JSON.stringify(sortKeys(G), null, 1) + '\n');
fs.writeFileSync(path.join(__dirname, 'stage3.6-changes.json'), JSON.stringify(report, null, 1) + '\n');
console.log('\ngolden の判定の記録を更新しました。');
