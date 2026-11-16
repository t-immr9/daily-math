// 共通エンジンの検査
//  1. golden との比較: 移す前のアプリの動きの記録(tests/golden/)と、新しいアプリが同じ動きをするか
//  2. 科目の混ざりがないこと(保存名)
// golden の記録は書き換えない。食い違ったら、直すのは新しいアプリの方。
'use strict';
const fs = require('fs'), path = require('path');
const { SUBJECTS, source, load, counter } = require('./lib');

const GOLDEN = path.join(__dirname, 'golden');
const golden = name => JSON.parse(fs.readFileSync(path.join(GOLDEN, name), 'utf8'));
const FIELDS = ['id', 'u', 't', 'g', 'q', 'i', 'm', 'a', 'f', 'x', 'fig', 'ch', 'exact'];
const BASE = [2026, 10, 16];   // 段階1で判定・引き継ぎコードを記録した日(2026-11-16)。record.js と同じ
const J = JSON.stringify;
// キーの順をそろえて比べる
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object'
  ? Object.keys(v).sort().reduce((o, k) => (o[k] = sortKeys(v[k]), o), {}) : v;
const same = (a, b) => J(sortKeys(a)) === J(sortKeys(b));
const katexStub = { renderToString: s => s };   // 段階1と同じ、文字をそのまま返す仮の KaTeX

// ---- golden: 問題 ----
function questions(id) {
  const c = counter(id + ' golden 問題'), G = golden(id + '-questions.json');
  const app = load(id, { date: BASE, katex: katexStub });
  const Q = app.json(`Q.map(q=>[${FIELDS.map(f => `q.${f}===undefined?null:q.${f}`).join(',')}])`)
    .map(r => FIELDS.reduce((o, f, i) => (o[f] = r[i], o), {}));
  c.ok('問題の数が同じ', Q.length === G.length, `新 ${Q.length} / 記録 ${G.length}`);
  G.forEach((g, i) => {
    const q = Q[i] || {}, diff = FIELDS.filter(f => !same(q[f], g[f]));
    c.ok('問題が記録と同じ: ' + g.q, diff.length === 0, diff.map(f => `${f}: 新 ${J(q[f])} / 記録 ${J(g[f])}`).join(' ; '));
  });
  return c;
}

// ---- golden: 判定(段階1と同じ呼び方で、新しいアプリの check() を呼ぶ) ----
function verdicts(id, opt = {}) {
  const c = counter(id + ' golden 判定'), G = golden(id + '-verdicts.json');
  const app = load(id, { date: BASE, katex: katexStub });
  if (opt.prepare) app.run(opt.prepare);
  const index = app.json('Q.map(q=>q.id)');
  G.forEach(g => {
    const qi = index.indexOf(g.id);
    g.inputs.forEach(({ kind, input, ok }) => {
      const r = { answer: '', numerator: '', denominator: '', full: '', ...input };
      let got;
      try {
        got = qi < 0 ? '問題がない' : app.run(`daily=[Q[${qi}]];index=0;results=[];checked=false;fractions=[];activeFraction=null;` +
          `raw.answer=${J(r.answer)};raw.numerator=${J(r.numerator)};raw.denominator=${J(r.denominator)};raw.full=${J(r.full)};` +
          `check();results[results.length-1]`);
      } catch (e) { got = 'エラー: ' + e.message; }
      c.ok('判定が記録と同じ: ' + g.id, got === ok, `入力 ${J(input)}(${kind}) 新 ${got} / 記録 ${ok}`);
    });
  });
  return c;
}

// ---- golden: 今日の5問(同じ日付・単元の組み合わせで、同じ5問が同じ順で選ばれる) ----
function daily(id) {
  const c = counter(id + ' golden 今日の5問'), G = golden(id + '-daily.json');
  G.forEach(g => {
    const [y, m, d] = g.date.split('-').map(Number);
    const app = load(id, { date: [y, m - 1, d], katex: katexStub, stored: J({ days: {}, wrong: g.wrong, units: g.units }) });
    const got = { date: app.run('key'), ids: app.json('daily.map(q=>q.id)') };
    c.ok(`今日の5問が記録と同じ: ${g.date} ${g.scenario}`, got.date === g.date && same(got.ids, g.ids), `新 ${J(got.ids)} / 記録 ${J(g.ids)}`);
  });
  return c;
}

// ---- golden: 引き継ぎコード ----
function codes(id) {
  const c = counter(id + ' golden 引き継ぎコード'), G = golden(id + '-codes.json');
  const stamps3 = G.codes.find(x => x.name === 'スタンプ3日').stored;
  const imported = (code, target) => {
    const app = load(id, { date: BASE, katex: katexStub, stored: target === undefined ? undefined : J(target) });
    const ok = app.run(`importCode(${J(code)})`);
    return { ok, days: app.json('P.days'), wrong: app.json('P.wrong'), units: app.json('P.units') };
  };
  G.codes.forEach(g => {
    const made = load(id, { date: BASE, katex: katexStub, stored: J(g.stored) }).run('exportCode()');
    // 記録ファイルはキーの順をそろえて書き出してあるので、コードの文字列ではなく中身で比べる
    c.ok('同じ記録から同じ中身のコードができる: ' + g.name, same(JSON.parse(atob(made)), g.decoded), atob(made));
    c.ok('今までのコードを空の端末に読みこめる: ' + g.name, same(imported(g.code), g.importedIntoEmpty), J(imported(g.code)));
    c.ok('今までのコードを記録のある端末に読みこめる: ' + g.name, same(imported(g.code, stamps3), g.importedIntoStamps3), J(imported(g.code, stamps3)));
  });
  G.invalid.forEach(g => {
    const app = load(id, { date: BASE, katex: katexStub });
    const got = { code: g.code, ok: app.run(`importCode(${J(g.code)})`), days: app.json('P.days') };
    c.ok('読めないコードは読みこまない: ' + J(g.code), same(got, g));
  });
  return c;
}

// ---- 科目の混ざりがないこと ----
function storage() {
  const c = counter('保存名'), names = [];
  for (const id of Object.keys(SUBJECTS)) {
    const app = load(id);
    const name = app.run('STORAGE');
    names.push(name);
    c.ok(`${SUBJECTS[id].name}の保存名が設計書と同じ(${SUBJECTS[id].storage})`, name === SUBJECTS[id].storage, name);
    c.ok(`${SUBJECTS[id].name}の科目の印(id)`, app.run('SUBJECT.id') === id);
    c.ok(`${SUBJECTS[id].name}: 1日5問・復習は2問まで`, app.run('DAILY') === 5 && app.run('REVIEW_MAX') === 2);
    c.ok(`${SUBJECTS[id].name}: 記録はその科目の保存名にだけ書く`, same(Object.keys(app.store), [SUBJECTS[id].storage]), J(Object.keys(app.store)));
    c.ok(`${SUBJECTS[id].name}: 引き継ぎコードの形は v:1 のまま`, same(Object.keys(JSON.parse(atob(app.run('exportCode()')))), ['v', 'days', 'wrong', 'units']) && JSON.parse(atob(app.run('exportCode()'))).v === 1);
  }
  c.ok('3科目の保存名が互いに違う', new Set(names).size === 3, names.join(' / '));
  const drill = source('core/drill.js');
  c.ok('共通エンジンに科目名で分ける if がない', !/SUBJECT\.id\s*[!=]==?|['"]suu[12A]['"]/.test(drill));
  c.ok('外部のサーバー・CDN を使っていない', ['index.html', 'suu1/index.html', 'suu2/index.html', 'suuA/index.html', 'core/drill.js', 'core/drill.css', 'core/figs.js']
    .every(f => !/(src|href)\s*=\s*["']?(https?:)?\/\//.test(source(f)) && !/url\(\s*["']?https?:/.test(source(f))));
  return c;
}

module.exports = { questions, verdicts, daily, codes, storage };
