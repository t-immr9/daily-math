// 数学IIの「段階2のときの表示」を記録する(段階3で表示のしくみを広げても、数学IIが変わらないことを確かめるため)
// 段階2の commit(632e140 / f8ea65d)の版で1回だけ実行した。もう実行し直さない(今の表示で上書きされてしまう)。
// 記録するもの: 全問題の、問題文・正解の表示・解説の各行を、本物の KaTeX で作った HTML。
'use strict';
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('../lib');
const katex = require(path.join(ROOT, 'core', 'katex', 'katex.min.js'));

const app = load('suu2', { date: [2026, 10, 16], katex });
const n = app.run('Q.length'), out = [];
for (let i = 0; i < n; i++) {
  out.push({
    id: app.run(`Q[${i}].id`),
    question: app.run(`questionHTML(Q[${i}].q)`),
    answer: app.run(`answerHTML(Q[${i}].x)`),
    explain: app.json(`SUBJECT.explain(Q[${i}]).map(lineHTML)`),
  });
}
fs.writeFileSync(path.join(__dirname, 'suu2-stage2.json'), JSON.stringify(out, null, 1) + '\n');
console.log('数学II: ' + out.length + ' 問の表示を記録した(問題文・正解・解説 ' + out.reduce((s, x) => s + x.explain.length, 0) + ' 行)');
