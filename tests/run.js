// 毎日3分数学: これ1つで全科目を検査する
// 使い方: daily-math フォルダで  node tests/run.js      (1科目だけ見るときは  node tests/run.js suuA)
// 失敗が1つでもあると、最後に「失敗」と表示して終了コード1で終わる。
'use strict';
const { SUBJECTS, counter } = require('./lib');
const core = require('./core');

const only = process.argv[2];
const ids = Object.keys(SUBJECTS).filter(id => !only || id === only);
const parts = [];

// 1. golden との比較(科目ごと)
for (const id of ids) for (const kind of ['questions', 'verdicts', 'daily', 'codes']) parts.push(core[kind](id));

// 2. 今のテストを移したもの(科目ごと)
for (const id of ids) {
  const c = counter(id + ' 移したテスト');
  try {
    const r = require('./' + id + '.js')(c);
    c.note = `うち入力テスト ${r.typed} 通り`;
  } catch (e) { c.ok('テストの途中でエラー', false, e.stack); }
  parts.push(c);
}

// 3. 科目の混ざりがないこと
if (!only) parts.push(core.storage());

// 4. 表示(KaTeX): 全問題がエラーなく表示できる、数学IIは段階2と同じ、記号は教科書の形
parts.push(...require('./display')(ids));

// 5. 段階3.5: 3科目の判定(x＝・°・1/−2)と、月の移動がそろっている
parts.push(...require('./unify')(ids));

// 6. 段階4: 解説(全問題にある、最後の行が正解と同じ、途中の計算が正しい、KaTeX で表示できる)
parts.push(...require('./kai')(ids));

// 7. 段階5: 引き継ぎコードの科目の印(同じ科目は読みこむ、違う科目は読みこまない、今までのコードは読める)
parts.push(...require('./codes')(ids));

let pass = 0, fail = 0;
console.log('');
for (const c of parts) {
  pass += c.pass; fail += c.fail;
  console.log(`${c.fail ? '✗' : '✓'} ${c.label}: ${c.pass + c.fail} 件` + (c.fail ? `(失敗 ${c.fail} 件)` : '') + (c.note ? `(${c.note})` : ''));
}
console.log(`\n確認した項目: ${pass + fail}  合格: ${pass}  失敗: ${fail}`);
console.log(fail ? `失敗: ${fail} 件` : 'すべて成功');
process.exit(fail ? 1 : 0);
