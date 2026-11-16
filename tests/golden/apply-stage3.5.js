// 段階3.5(3科目の判定をそろえる)で、golden の「判定」の記録を更新するための道具。1回だけ使った。もう実行しない。
// 使い方:  node tests/golden/apply-stage3.5.js          … 変わる記録を書き出すだけ(更新しない)
//          node tests/golden/apply-stage3.5.js --apply  … 条件をすべて満たすときだけ、判定の記録を更新する
// 先生と決めた、変わってよい記録: 「×→○」で、理由が次のどれかのものだけ
//   x＝ を付けた答え / ° を付けた答え / 「，」で区切った答えの順 / 不等式の向き
// 次のどれかがあれば、更新せずに止まる:
//   「○→×」が1件でもある / 理由が上のどれでもない「×→○」がある / 「1/−2」(マイナスを分母に書いた形)が ○ になる
// record.js は使わない(古いアプリから取り直すと、決めた変更が消えるため)。questions・daily・codes の記録にはさわらない。
'use strict';
const fs = require('fs'), path = require('path');
const { load } = require('../lib');
const J = JSON.stringify;
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object'
  ? Object.keys(v).sort().reduce((o, k) => (o[k] = sortKeys(v[k]), o), {}) : v;
const ALLOWED = { '書き換え:x＝を付ける': 'x＝ を付けた答え', '書き換え:°を付ける': '° を付けた答え', '書き換え:「，」の入れかえ': '「，」で区切った答えの順', '書き換え:不等式の向き': '不等式の向き' };
const MINUS_DENOM = '書き換え:符号を分母へ';   // 「1/−2」の形。× のままでなければならない

const report = [], stop = [];
const files = {};
for (const id of ['suu1', 'suu2', 'suuA']) {
  const file = path.join(__dirname, id + '-verdicts.json'), G = JSON.parse(fs.readFileSync(file, 'utf8'));
  const app = load(id, { date: [2026, 10, 16], katex: { renderToString: s => s } });
  const index = app.json('Q.map(q=>q.id)'), Q = app.json('Q.map(q=>({q:q.q,i:q.i||""}))');
  const count = {}, examples = {};
  G.forEach(g => {
    const qi = index.indexOf(g.id);
    g.inputs.forEach(x => {
      const r = { answer: '', numerator: '', denominator: '', full: '', ...x.input };
      const now = app.run(`daily=[Q[${qi}]];index=0;results=[];checked=false;fractions=[];activeFraction=null;` +
        `raw.answer=${J(r.answer)};raw.numerator=${J(r.numerator)};raw.denominator=${J(r.denominator)};raw.full=${J(r.full)};check();results[results.length-1]`);
      if (x.kind === MINUS_DENOM && now === true) stop.push(`${id}: 「1/−2」の形が ○ になる: ${Q[qi].q} 入力 ${J(x.input)}`);
      if (now === x.ok) return;
      const what = `${id}: ${Q[qi].q}(${Q[qi].i}) 入力 ${J(x.input)} [${x.kind}]`;
      if (x.ok === true && now === false) { stop.push('○→× ' + what); return; }
      if (!ALLOWED[x.kind]) { stop.push('決めた理由に当てはまらない ×→○ ' + what); return; }
      count[x.kind] = (count[x.kind] || 0) + 1;
      (examples[x.kind] = examples[x.kind] || []).push({ q: Q[qi].q, input: Object.values(x.input).join(' / ') });
      x.ok = now;                                     // 記録を新しい判定(○)にする
    });
  });
  files[file] = G;
  report.push({ id, count, examples });
}

const NAME = { suu1: '数学I', suu2: '数学II', suuA: '数学A' };
for (const r of report) {
  console.log(`${NAME[r.id]}: ×→○ ${Object.values(r.count).reduce((a, b) => a + b, 0)} 件  ` + Object.entries(r.count).map(([k, n]) => `${ALLOWED[k]} ${n}`).join(' / '));
  Object.entries(r.examples).forEach(([k, e]) => e.slice(0, 3).forEach(x => console.log(`    例(${ALLOWED[k]}): ${x.q} → ${x.input}`)));
}
console.log(`\n○→×・決めた理由に当てはまらない変更・「1/−2」が ○ になるもの: ${stop.length} 件`);
stop.slice(0, 40).forEach(s => console.log('  ! ' + s));
if (stop.length) { console.log('\n止めます。golden は更新していません。'); process.exit(1); }
if (!process.argv.includes('--apply')) { console.log('\n(書き出しただけ。golden は更新していません)'); process.exit(0); }
for (const [file, G] of Object.entries(files)) fs.writeFileSync(file, JSON.stringify(sortKeys(G), null, 1) + '\n');
fs.writeFileSync(path.join(__dirname, 'stage3.5-changes.json'), JSON.stringify(report, null, 1) + '\n');
console.log('\ngolden の判定の記録を更新しました。');
