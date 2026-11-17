// テストの共通部品: 新しいアプリを、ブラウザの代わりの「空の画面部品」で読みこむ
// 読みこむ順番はブラウザと同じ: core/figs.js → core/ids.js → <科目>/data.js → core/drill.js
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
// 科目と保存名(設計書の「2.」。変えてはいけない)
const SUBJECTS = {
  suu1: { name: '数学I', storage: 'daily-math1-progress' },
  suu2: { name: '数学II', storage: 'daily-math-v2-progress' },
  suuA: { name: '数学A', storage: 'daily-mathA-progress' },
};
const source = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// 日付を固定した Date。引数なしの new Date() と Date.now() だけを固定し、
// 引数つきの new Date('2026-11-16') は今までどおり動く(段階1の record.js と同じ)
function fixedDate(y, m, d) {
  const T = new Date(y, m, d, 12, 0, 0, 0).getTime();   // その日の正午
  return class extends Date {
    constructor(...a) { if (a.length) super(...a); else super(T); }
    static now() { return T; }
  };
}

// 画面部品はすべて空の箱(今までの tests/check.js と同じもの。画面を作る insertAdjacentHTML だけ足した)
const el = () => new Proxy(function () {}, {
  get: (t, p) => p === 'classList' ? { add() {}, remove() {}, toggle() {} } : p === 'style' ? {} :
    ['appendChild', 'append', 'select', 'addEventListener', 'insertAdjacentHTML'].includes(p) ? () => {} : p === 'closest' ? () => null : undefined,
  set: () => true
});

// 状態を覚えている画面部品(ボタンの disabled や文字を、あとで読める)。同じ名前の部品は同じ箱を返す
function memoryDom() {
  const boxes = {};
  const box = () => { const s = {}; return new Proxy(function () {}, {
    get: (t, p) => p in s ? s[p] : p === 'classList' ? { add() {}, remove() {}, toggle() {} } : p === 'style' ? {} :
      ['appendChild', 'append', 'select', 'addEventListener', 'insertAdjacentHTML'].includes(p) ? () => {} : p === 'closest' ? () => null : undefined,
    set: (t, p, v) => { s[p] = v; return true; }
  }); };
  return sel => boxes[sel] || (boxes[sel] = box());
}

// アプリを読みこむ。opt.date=[年,月(0から),日] で日付を固定、opt.stored で保存ずみの記録、opt.katex で仮の KaTeX を渡す
// opt.dom=true で、状態を覚えている画面部品を使う
function load(id, opt = {}) {
  const store = {};
  if (opt.stored !== undefined) store[SUBJECTS[id].storage] = opt.stored;
  const sandbox = {
    document: { querySelector: opt.dom ? memoryDom() : () => el(), createElement: () => el(), body: el() },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    btoa, atob, console
  };
  if (opt.date) sandbox.Date = fixedDate(...opt.date);
  if (opt.katex) sandbox.katex = opt.katex;
  const ctx = vm.createContext(sandbox);
  // core/ids.js(3科目の ID の表)は、表を作るとき(opt.noIds)は読まない
  const files = ['core/figs.js', ...(opt.noIds || !fs.existsSync(path.join(ROOT, 'core', 'ids.js')) ? [] : ['core/ids.js']), id + '/data.js', 'core/drill.js'];
  for (const rel of files) vm.runInContext(source(rel), ctx, { filename: rel });
  const run = c => vm.runInContext(c, ctx);
  return { run, json: c => JSON.parse(run('JSON.stringify(' + c + ')')), store };
}

// 合格・失敗を数える
function counter(label) {
  const c = { label, pass: 0, fail: 0 };
  c.ok = (name, cond, detail = '') => {
    if (cond) c.pass++;
    else { c.fail++; if (c.fail <= 30) console.log('✗ [' + label + '] ' + name + (detail ? '  ' + detail : '')); }
  };
  return c;
}

module.exports = { ROOT, SUBJECTS, source, fixedDate, load, counter };
