// core/ids.js(3科目の単元 ID と、問題 ID の指紋の表)を作る
// 使い方: daily-math フォルダで  node tests/make-ids.js
//   問題や単元を足した・消したときに実行する。表が古いと、node tests/run.js が失敗して知らせる。
// この表は、今までの引き継ぎコード(v:1。科目の印がない)が、どの科目のものかを見分けるために使う。
'use strict';
const fs = require('fs'), path = require('path');
const { ROOT, SUBJECTS, load } = require('./lib');

function table() {
  const out = {};
  for (const id of Object.keys(SUBJECTS)) {
    const app = load(id, { noIds: true });
    out[id] = { units: app.json('PLAN.map(e=>e.id)'), q: app.json('Q.map(q=>idHash(q.id))').sort().join(',') };
  }
  return out;
}
function source(t) {
  return '// 3科目の単元 ID と、問題 ID の指紋(core/drill.js の idHash)の表。tests/make-ids.js で作る(手で直さない)\n' +
    '// 今までの引き継ぎコード(v:1。科目の印がない)が、どの科目のものかを見分けるために使う\n' +
    'const ID_TABLE = {\n' + Object.entries(t).map(([id, v]) =>
      `  ${id}: {\n    units: ${JSON.stringify(v.units)},\n    q: '${v.q}',\n  },`).join('\n') + '\n};\n';
}
module.exports = { table, source, file: path.join(ROOT, 'core', 'ids.js') };
if (require.main === module) {
  fs.writeFileSync(module.exports.file, source(table()));
  console.log('core/ids.js を作りました: ' + Object.entries(table()).map(([id, v]) => `${id} 単元 ${v.units.length}・問題 ${v.q.split(',').length}`).join(' / '));
}
