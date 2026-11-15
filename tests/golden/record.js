// 移す前の3つのアプリ(毎日3分数学)の「今の動き」を記録する(golden)
// 使い方: daily-math フォルダで  node tests/golden/record.js
// となりのフォルダの3つのアプリ(index.html)を読み込むだけで、1文字も書き換えない。
// 判定は今のアプリの check() をそのまま呼んで記録する(判定のしかたをここで書き直さない)。
// 何度実行しても同じファイルになるように、日付を固定し、記録のキーの順をそろえて書き出す。
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..', '..', '..');   // daily-math の親フォルダ(3つのアプリが並んでいる)
const OUT = __dirname;
const SUBJECTS = [
  { id: 'suu1', repo: 'daily-math-drill-1', storage: 'daily-math1-progress' },
  { id: 'suu2', repo: 'daily-math-drill', storage: 'daily-math-v2-progress', katex: true },
  { id: 'suuA', repo: 'daily-math-drill-3', storage: 'daily-mathA-progress' },
];
const FIELDS = ['id', 'u', 't', 'g', 'q', 'i', 'm', 'a', 'f', 'x', 'fig', 'ch', 'exact'];
const BASE = [2026, 10, 16];       // 判定・引き継ぎコードを記録する日(2026-11-16)。月は0から数える
const DAYS = 30, STEP = 11;        // 今日の5問: 2026-11-16 から11日おきに30日分(年・月の変わり目をまたぐ)
const MAX_IN = 20;                 // 1問あたりの入力の数の上限(登録されている正解はすべて入れる)

// ---- 日付を固定した Date(引数なしの new Date() と Date.now() の両方を固定する) ----
function fixedDate(y, m, d) {
  const T = new Date(y, m, d, 12, 0, 0, 0).getTime();   // その日の正午(どの時間帯でも同じ日付になる)
  return class extends Date {
    constructor(...a) { if (a.length) super(...a); else super(T); }
    static now() { return T; }
  };
}

// ---- アプリを読み込む(今の tests/check.js と同じ「空の画面部品」) ----
const el = () => new Proxy(function () {}, {
  get: (t, p) => p === 'classList' ? { add() {}, remove() {}, toggle() {} } : p === 'style' ? {} :
    ['appendChild', 'append', 'select', 'addEventListener'].includes(p) ? () => {} : p === 'closest' ? () => null : undefined,
  set: () => true
});
function load(sub, script, date, stored) {
  const store = {};
  if (stored !== undefined) store[sub.storage] = stored;
  const sandbox = {
    document: { querySelector: () => el(), createElement: () => el() },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    btoa, atob, console, Date: fixedDate(...date)
  };
  if (sub.katex) sandbox.katex = { renderToString: s => s };   // 数学IIの KX() 用。文字をそのまま返す仮のもの
  const ctx = vm.createContext(sandbox);
  vm.runInContext(script, ctx);
  const run = c => vm.runInContext(c, ctx);
  return { run, json: c => JSON.parse(run('JSON.stringify(' + c + ')')) };
}

// ---- 書き出し(オブジェクトのキーを並べかえ、配列の順はそのまま) ----
const sortKeys = v => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object'
  ? Object.keys(v).sort().reduce((o, k) => (o[k] = sortKeys(v[k]), o), {}) : v;
const write = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(sortKeys(data), null, 1) + '\n');
const J = JSON.stringify;

// ---- 入力の作り方(設計書の「4.」) ----
const INEQ = /(＜|＞|≦|≧)/;
const parts = s => s.split('，');
const swapComma = s => s.includes('，') ? parts(s).reverse().join('，') : null;
// 「解なし」「すべての実数」のような、ことばの答えには x＝ を付けない
const addX = s => parts(s).every(p => p && !/[＜＞≦≧＝x]/.test(p) && !/[ぁ-んァ-ヶ一-龠]/.test(p)) ? parts(s).map(p => 'x＝' + p).join('，') : null;
const flipIneq = s => INEQ.test(s) ? parts(s).map(p => { const t = p.split(INEQ); return t.length < 2 ? p : t.reverse().map(z => ({ '＜': '＞', '＞': '＜', '≦': '≧', '≧': '≦' })[z] || z).join(''); }).join('，') : null;
const addDeg = s => /^[−\d.√]+$/.test(s) ? s + '°' : null;
const spaced = s => s.length > 1 ? s[0] + ' ' + s.slice(1) : null;
const padded = s => ' ' + s + ' ';
const bump = d => String((+d + 1) % 10), drop = d => String((+d + 9) % 10);
const firstDigit = s => /\d/.test(s) ? s.replace(/\d/, bump) : null;
const firstDigitDown = s => /\d/.test(s) ? s.replace(/\d/, drop) : null;
const lastDigit = s => { const i = s.search(/\d(?=\D*$)/); return i < 0 ? null : s.slice(0, i) + bump(s[i]) + s.slice(i + 1); };
const flipSign = s => s.startsWith('−') ? s.slice(1) : s.startsWith('-') ? s.slice(1) : '−' + s;
const innerSign = s => /[+＋]/.test(s) ? s.replace(/[+＋]/, '−') : /(?!^)[−-]/.test(s) ? s.replace(/(?!^)[−-]/, '＋') : null;
const swapSlash = s => (s.match(/\//g) || []).length === 1 && !/[()]/.test(s) ? s.split('/').reverse().join('/') : null;
const perms = s => { const a = [...s]; if (a.length < 2 || a.length > 4) return []; const out = [];
  const go = (rest, cur) => { if (!rest.length) { out.push(cur.join('')); return; } rest.forEach((c, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...cur, c])); };
  go(a, []); return out.filter(p => p !== s); };

function inputsFor(q, others) {
  // others: 同じ単元(u と t が同じ)のほかの問題(問題の並び順で、この問題の次から)
  const list = [], seen = new Set();
  const add = (kind, input) => { if (input === null || input === undefined) return; const k = J(input); if (seen.has(k)) return; seen.add(k); list.push({ kind, input }); };
  const reg = [], rew = [], bad = [];
  if (q.m === 'f') {
    q.f.forEach(([n, d]) => reg.push(['正解', { numerator: n, denominator: d }]));
    const [n, d] = q.f[0];
    rew.push(['書き換え:空白', { numerator: padded(n), denominator: d }]);
    rew.push(['書き換え:符号を分母へ', n.startsWith('−') ? { numerator: n.slice(1), denominator: '−' + d } : { numerator: '−' + n, denominator: '−' + d }]);
    bad.push(['間違い:分子と分母', { numerator: d, denominator: n }]);
    if (firstDigit(n)) bad.push(['間違い:分子の数字', { numerator: firstDigit(n), denominator: d }]);
    if (firstDigit(d)) bad.push(['間違い:分母の数字', { numerator: n, denominator: firstDigit(d) }]);
    if (firstDigitDown(n)) bad.push(['間違い:分子の数字(1減らす)', { numerator: firstDigitDown(n), denominator: d }]);
    bad.push(['間違い:符号', { numerator: flipSign(n), denominator: d }]);
    others.filter(o => o.m === 'f').slice(0, 5).forEach(o => bad.push(['間違い:ほかの問題', { numerator: o.f[0][0], denominator: o.f[0][1] }]));
    others.filter(o => o.m !== 'f').slice(0, 1).forEach(o => bad.push(['間違い:ほかの問題', { numerator: o.a[0], denominator: '1' }]));
  } else {
    const field = q.m === 's' ? 'full' : 'answer', w = s => ({ [field]: s });
    q.a.forEach(s => reg.push(['正解', w(s)]));
    const a = q.a[0];
    if (q.x !== a) rew.push(['書き換え:正解表示の形', w(q.x)]);
    if (q.exact) {
      rew.push(['書き換え:空白', w(padded(a))]);
      perms(a).slice(0, 5).forEach(p => bad.push(['間違い:並び順', w(p)]));
    } else {
      [['書き換え:「，」の入れかえ', swapComma(a)], ['書き換え:x＝を付ける', addX(a)], ['書き換え:不等式の向き', flipIneq(a)],
       ['書き換え:°を付ける', addDeg(a)], ['書き換え:空白', spaced(a)], ['書き換え:前後に空白', padded(a)]]
        .forEach(([k, s]) => s !== null && rew.push([k, w(s)]));
      [['間違い:数字(はじめ)', firstDigit(a)], ['間違い:数字(はじめを1減らす)', firstDigitDown(a)], ['間違い:数字(おわり)', lastDigit(a)], ['間違い:符号', flipSign(a)],
       ['間違い:途中の符号', innerSign(a)], ['間違い:分子と分母', swapSlash(a)]]
        .forEach(([k, s]) => s !== null && bad.push([k, w(s)]));
    }
    others.filter(o => o.m !== 'f' && o.a[0] !== a).slice(0, 5).forEach(o => bad.push(['間違い:ほかの問題', w(o.a[0])]));
  }
  reg.forEach(([k, v]) => add(k, v));
  // 書き換えと間違いは、上限までできるだけ半分ずつ
  const room = Math.max(0, MAX_IN - list.length), half = Math.ceil(room / 2);
  const r2 = rew.slice(0, Math.max(half, room - bad.length)), b2 = bad.slice(0, room - Math.min(r2.length, room));
  [...r2, ...b2].forEach(([k, v]) => add(k, v));
  return list;
}

// ---- 1科目分の記録 ----
function record(sub) {
  const html = fs.readFileSync(path.join(ROOT, sub.repo, 'index.html'), 'utf8');
  const script = (html.match(/<script>([\s\S]*)<\/script>/) || [])[1];
  if (!script) throw new Error(sub.repo + ' の <script> が見つからない');
  const base = load(sub, script, BASE);

  // 1. 問題
  const Q = base.json(`Q.map(q=>[${FIELDS.map(f => `q.${f}===undefined?null:q.${f}`).join(',')}])`)
    .map(r => FIELDS.reduce((o, f, i) => (o[f] = r[i], o), {}));
  const PLAN = base.json('PLAN.map(e=>({id:e.id,u:e.u,t:e.t,on:!!e.on}))');
  write(sub.id + '-questions.json', Q);

  // 2. 判定(今の check() をそのまま呼ぶ)
  const verdicts = [];
  let yes = 0, no = 0;
  const regNG = [];
  Q.forEach((q, qi) => {
    const same = Q.filter(o => o.u === q.u && o.t === q.t), k = same.indexOf(q);
    const others = [...same.slice(k + 1), ...same.slice(0, k)];
    const rows = inputsFor(q, others).map(({ kind, input }) => {
      const r = { answer: '', numerator: '', denominator: '', full: '', ...input };
      const ok = base.run(`daily=[Q[${qi}]];index=0;results=[];checked=false;fractions=[];activeFraction=null;` +
        `raw.answer=${J(r.answer)};raw.numerator=${J(r.numerator)};raw.denominator=${J(r.denominator)};raw.full=${J(r.full)};` +
        `check();results[results.length-1]`);
      if (ok !== true && ok !== false) throw new Error('判定が true/false でない: ' + q.id);
      ok ? yes++ : no++;
      if (kind === '正解' && !ok) regNG.push({ id: q.id, q: q.q, i: q.i, input });
      return { kind, input, ok };
    });
    verdicts.push({ id: q.id, m: q.m, inputs: rows });
  });
  write(sub.id + '-verdicts.json', verdicts);

  // 3. 今日の5問(日付 × 単元の組み合わせ)
  const ids = f => PLAN.filter(f).map(e => e.id);
  const dflt = ids(e => e.on), off = ids(e => !e.on);
  const inUnits = us => Q.filter(q => PLAN.some(e => us.includes(e.id) && e.u === q.u && e.t === q.t));
  const scenarios = [
    { name: '最初の設定(on の単元)', units: dflt, wrong: {} },
    { name: 'すべての単元', units: ids(() => true), wrong: {} },
    { name: off.length ? '最初は off の単元だけ' : '最初の単元だけ', units: off.length ? off : [PLAN[0].id], wrong: {} },
    { name: '最初の設定+復習の問題3つ', units: dflt, wrong: inUnits(dflt).slice(0, 3).reduce((o, q) => (o[q.id] = '2000-01-01', o), {}) },
  ];
  const daily = [];
  scenarios.forEach(sc => {
    for (let i = 0; i < DAYS; i++) {
      const d = new Date(BASE[0], BASE[1], BASE[2] + i * STEP, 12);
      const date = [d.getFullYear(), d.getMonth(), d.getDate()];
      const app = load(sub, script, date, J({ days: {}, wrong: sc.wrong, units: sc.units }));
      daily.push({ scenario: sc.name, units: sc.units, wrong: sc.wrong, date: app.run('key'), ids: app.json('daily.map(q=>q.id)') });
    }
  });
  write(sub.id + '-daily.json', daily);

  // 4. 引き継ぎコード(いろいろな記録 → exportCode()、そのコードを importCode() で読み込んだ結果)
  const day = (k, s) => ({ completed: true, score: s });
  const streak = {}; for (let i = 0; i < 40; i++) { const d = new Date(2026, 9, 7 + i, 12); streak[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`] = day(0, i % 6); }
  const q0 = Q[0].id, q1 = Q[1].id, qL = Q[Q.length - 1].id;
  const records = [
    { name: '空の記録', stored: { days: {} } },
    { name: 'スタンプ3日', stored: { days: { '2026-11-10': day(0, 5), '2026-11-11': day(0, 3), '2026-11-13': day(0, 4) }, wrong: {}, units: dflt } },
    { name: '復習あり・すべての単元', stored: { days: { '2026-11-15': day(0, 2) }, wrong: { [q0]: '2026-11-16', [q1]: '2026-11-17' }, units: ids(() => true) } },
    { name: '単元1つだけ', stored: { days: { '2026-11-01': day(0, 5) }, wrong: {}, units: [PLAN[PLAN.length - 1].id] } },
    { name: '知らない単元IDを含む', stored: { days: {}, wrong: {}, units: ['zz', PLAN[0].id] } },
    { name: '知らない問題IDの復習を含む', stored: { days: { '2026-11-14': day(0, 1) }, wrong: { Xunknown: '2026-11-16', [qL]: '2026-11-20' }, units: dflt } },
    { name: '40日連続・今日の問題セットあり', stored: { days: streak, wrong: {}, units: dflt, set: { d: '2026-11-16', u: 'x', ids: [q0] } } },
    { name: '単元が空', stored: { days: { '2026-11-12': day(0, 0) }, wrong: {}, units: [] } },
  ];
  const already = records[1].stored;
  const codes = records.map(rc => {
    const code = load(sub, script, BASE, J(rc.stored)).run('exportCode()');
    const imported = target => { const app = load(sub, script, BASE, target === undefined ? undefined : J(target));
      const ok = app.run(`importCode(${J(code)})`); return { ok, days: app.json('P.days'), wrong: app.json('P.wrong'), units: app.json('P.units') }; };
    return { name: rc.name, stored: rc.stored, code, decoded: JSON.parse(Buffer.from(code, 'base64').toString('latin1')),
      importedIntoEmpty: imported(undefined), importedIntoStamps3: imported(already) };
  });
  const invalid = ['', 'abc', 'e30=', Buffer.from('{"v":1}').toString('base64')].map(code => {
    const app = load(sub, script, BASE); return { code, ok: app.run(`importCode(${J(code)})`), days: app.json('P.days') };
  });
  write(sub.id + '-codes.json', { codes, invalid });

  return { id: sub.id, questions: Q.length, byMode: Q.reduce((o, q) => (o[q.m] = (o[q.m] || 0) + 1, o), {}),
    verdicts: yes + no, yes, no, daily: daily.length, scenarios: scenarios.length, codes: codes.length, invalid: invalid.length, regNG };
}

const summary = SUBJECTS.map(record);
for (const s of summary) {
  console.log(`${s.id}: 問題 ${s.questions}問 ${J(s.byMode)} / 判定 ${s.verdicts}件(○ ${s.yes}・× ${s.no}) / 今日の5問 ${s.daily}件(${s.scenarios}通り×${DAYS}日) / 引き継ぎコード ${s.codes}件+読めないコード ${s.invalid}件`);
  s.regNG.forEach(r => console.log(`   ! 登録されている正解なのに×: ${r.q}${r.i ? '(' + r.i + ')' : ''}  入力 ${J(r.input)}  id=${r.id}`));
}
