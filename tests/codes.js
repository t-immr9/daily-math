// 引き継ぎコードの検査(段階5: 科目の印)。node tests/run.js から呼ばれる
//  1. 書き出したコード(v:2)を同じ科目に読みこむと、記録が元どおりになる(空の端末、スタンプがある端末)
//  2. 違う科目のコードは読みこまない。記録は1つも変わらず、出る文に正しい科目名が入っている(3科目×2通り=6組)
//  3. 今までのコード(v:1。科目の印なし)は、今までどおり読みこめる(golden の記録のコードで)
//  4. 読めないコード、v が 1・2 以外のコードは失敗する
'use strict';
const fs = require('fs'), path = require('path');
const { SUBJECTS, load, counter } = require('./lib');
const J = JSON.stringify;
const BASE = [2026, 10, 16];
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = sortKeys(v[k]), o), {}) : v;
const same = (a, b) => J(sortKeys(a)) === J(sortKeys(b));
const b64 = o => Buffer.from(J(o)).toString('base64');
const IDS = Object.keys(SUBJECTS);
const day = s => ({ completed: true, score: s });

// 科目ごとの、いろいろな記録(スタンプ・復習・単元)
function sample(id) {
  const app = load(id, { date: BASE });
  const plan = app.json('PLAN.map(e=>e.id)'), q = app.json('Q.slice(0,3).map(q=>q.id)');
  return { days: { '2026-11-10': day(5), '2026-11-12': day(3), '2026-11-15': day(4) }, wrong: { [q[0]]: '2026-11-17', [q[2]]: '2026-11-18' }, units: [plan[0], plan[plan.length - 1]] };
}
const state = app => ({ days: app.json('P.days'), wrong: app.json('P.wrong'), units: app.json('P.units') });

function sameSubject(id) {
  const c = counter(id + ' 引き継ぎコード(同じ科目)');
  const rec = sample(id);
  const from = load(id, { date: BASE, stored: J(rec) });
  const code = from.run('exportCode()'), o = JSON.parse(Buffer.from(code, 'base64').toString());
  c.ok('書き出すコードは v:2 で、科目の印が入っている', o.v === 2 && o.s === id && same({ days: o.days, wrong: o.wrong, units: o.units }, rec), J(o).slice(0, 80));
  // 空の端末に読みこむ
  const empty = load(id, { date: BASE });
  c.ok('空の端末: 読みこめる', empty.run(`importCode(${J(code)})`) === true && empty.run('importMessage') === '');
  c.ok('空の端末: 記録が元どおりになる', same(state(empty), rec), J(state(empty)));
  c.ok('空の端末: 保存される', same((({ days, wrong, units }) => ({ days, wrong, units }))(JSON.parse(empty.store[SUBJECTS[id].storage])), rec));
  // スタンプがある端末に読みこむ(今までと同じ合わせ方: この端末にない日だけ足す。復習は足す。単元はコードのものにする)
  const have = { days: { '2026-11-10': day(1), '2026-11-14': day(2) }, wrong: { Xold: '2026-11-16' }, units: [app0(id)] };
  const used = load(id, { date: BASE, stored: J(have) });
  c.ok('スタンプがある端末: 読みこめる', used.run(`importCode(${J(code)})`) === true);
  c.ok('スタンプがある端末: この端末のスタンプは残り、ない日だけ足される', same(used.json('P.days'), { '2026-11-10': day(1), '2026-11-14': day(2), '2026-11-12': day(3), '2026-11-15': day(4) }), J(used.json('P.days')));
  c.ok('スタンプがある端末: 復習は合わさり、単元はコードのものになる', same(used.json('P.wrong'), { Xold: '2026-11-16', ...rec.wrong }) && same(used.json('P.units'), rec.units));
  // 前後に空白や改行があっても読みこめる(貼り付けたとき)
  c.ok('コードの前後の空白・改行は無視する', load(id, { date: BASE }).run(`importCode(${J('  ' + code + '\n')})`) === true);
  // 記録タブに出るコードも v:2
  c.ok('記録タブを開いたときに出るコードも v:2', JSON.parse(Buffer.from(load(id, { date: BASE, dom: true }).run(`(()=>{showTab('r');return document.querySelector('#code').value})()`), 'base64').toString()).s === id);
  return c;
}
const app0 = id => load(id, { date: BASE }).json('PLAN.map(e=>e.id)')[1];

function otherSubject() {
  const c = counter('引き継ぎコード(違う科目)');
  for (const from of IDS) for (const to of IDS) {
    if (from === to) continue;
    const code = load(from, { date: BASE, stored: J(sample(from)) }).run('exportCode()');
    const label = `${SUBJECTS[from].name}のコード → ${SUBJECTS[to].name}のアプリ`;
    for (const [kind, stored] of [['空の端末', undefined], ['スタンプがある端末', J(sample(to))]]) {
      const app = load(to, { date: BASE, stored });
      const before = state(app), saved = app.store[SUBJECTS[to].storage];
      const ok = app.run(`importCode(${J(code)})`), msg = app.run('importMessage');
      c.ok(`${label}(${kind}): 読みこまない`, ok === false);
      c.ok(`${label}(${kind}): 記録は1つも変わらない`, same(state(app), before) && app.store[SUBJECTS[to].storage] === saved, J(state(app)).slice(0, 120));
      c.ok(`${label}(${kind}): 出る文に「${SUBJECTS[from].name}」が入っている`,
        msg === `これは${SUBJECTS[from].name}の記録のコードです。${SUBJECTS[from].name}の毎日3分数学で入力してください。` && !msg.includes(SUBJECTS[to].name + 'の'), msg);
    }
  }
  c.messages = IDS.map(id => `${SUBJECTS[id].name}のコード: これは${SUBJECTS[id].name}の記録のコードです。${SUBJECTS[id].name}の毎日3分数学で入力してください。`);
  return c;
}

function oldAndBroken(id) {
  const c = counter(id + ' 引き継ぎコード(今までのコード・読めないコード)');
  const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden', id + '-codes.json'), 'utf8'));
  // 3. 今までのコード(v:1): golden の記録のコードが、記録どおりに読みこめる
  G.codes.forEach(g => {
    const app = load(id, { date: BASE });
    const ok = app.run(`importCode(${J(g.code)})`);
    c.ok('今までのコード(v:1)は今までどおり読みこめる: ' + g.name, g.decoded.v === 1 && ok === g.importedIntoEmpty.ok && same(state(app), { days: g.importedIntoEmpty.days, wrong: g.importedIntoEmpty.wrong, units: g.importedIntoEmpty.units }));
  });
  // v:1 のコードは科目がわからないので、どの科目のアプリでも読みこむ(今までと同じ動き)
  const other = Object.keys(SUBJECTS).find(x => x !== id), og = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden', other + '-codes.json'), 'utf8')).codes[1];
  const mixed = load(id, { date: BASE });
  c.ok(`今までのコード(v:1)は科目の印がないので、${SUBJECTS[other].name}のコードでも読みこむ(今までと同じ)`, mixed.run(`importCode(${J(og.code)})`) === true && same(mixed.json('P.days'), og.decoded.days));
  // 4. 読めないコード
  const rec = { days: { '2026-11-10': day(5) }, wrong: {}, units: [app0(id)] };
  const bad = [
    ['空', ''], ['でたらめな文字', 'abc'], ['中身が空', b64({})], ['days がない', b64({ v: 2, s: id })], ['v がない', b64({ s: id, ...rec })],
    ['v:3', b64({ v: 3, s: id, ...rec })], ['v:0', b64({ v: 0, ...rec })], ['v が文字の "2"', b64({ v: '2', s: id, ...rec })],
    ['v:2 で科目の印がない', b64({ v: 2, ...rec })], ['v:2 で知らない科目', b64({ v: 2, s: 'suu9', ...rec })], ['JSON でない', Buffer.from('こんにちは').toString('base64')],
  ];
  bad.forEach(([name, code]) => {
    const app = load(id, { date: BASE, stored: J(sample(id)) }), before = state(app);
    c.ok(`読めないコードは失敗する: ${name}`, app.run(`importCode(${J(code)})`) === false && same(state(app), before) && app.run('importMessage') === 'コードを読み取れませんでした。', app.run('importMessage'));
  });
  // 念のため: 同じ中身で v:1 と v:2(同じ科目)なら読みこめる
  c.ok('同じ中身で v:1 なら読みこめる', load(id, { date: BASE }).run(`importCode(${J(b64({ v: 1, ...rec }))})`) === true);
  c.ok('同じ中身で v:2・同じ科目なら読みこめる', load(id, { date: BASE }).run(`importCode(${J(b64({ v: 2, s: id, ...rec }))})`) === true);
  return c;
}

module.exports = ids => [...ids.map(sameSubject), ...(ids.length === IDS.length ? [otherSubject()] : []), ...ids.map(oldAndBroken)];
