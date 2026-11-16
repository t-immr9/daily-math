// 数学IIの「指示の文」のうち、式を KaTeX にしたことで表示が変わったものを記録する(新しい正解)
// 指示の中の式を KaTeX にしたとき(先生の承認ずみの手直し)に1回だけ実行した。もう実行し直さない。
// 式のない指示は、今までどおりの文字だけなので、ここには入らない(tests/display.js が文字だけであることを確かめる)。
'use strict';
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('../lib');
const katex = require(path.join(ROOT, 'core', 'katex', 'katex.min.js'));

const app = load('suu2', { date: [2026, 10, 16], katex });
const all = [...new Set(app.json('Q.map(q=>q.i||"")'))].filter(Boolean);
const out = all.filter(s => app.json(`parts(${JSON.stringify(s)})`).some(p => p[0] === 'math'))
  .map(s => ({ instruction: s, questions: app.run(`Q.filter(q=>q.i===${JSON.stringify(s)}).length`), html: app.run(`instructionHTML(${JSON.stringify(s)})`) }));
fs.writeFileSync(path.join(__dirname, 'suu2-instructions.json'), JSON.stringify(out, null, 1) + '\n');
out.forEach(x => console.log(`${x.questions}問: ${x.instruction}`));
