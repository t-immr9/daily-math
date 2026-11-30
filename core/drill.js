// 毎日3分数学: 3科目に共通のエンジン
// 読みこむ順番: core/figs.js(図) → core/ids.js(3科目の ID の表) → 各科目の data.js(SUBJECT と問題) → このファイル
//
// 科目ごとの違いは、data.js の SUBJECT(科目の設定)で決める。このファイルに科目名で分ける if を書かない。
//   SUBJECT.storage      保存名(絶対に変えない)
//   SUBJECT.plan         単元の一覧
//   SUBJECT.keys         単元ごとの専用キー { byType:{型:キー}, byUnit:{単元:キー}, other:キー }
//   SUBJECT.explain      自動の解説を作る関数(問題の行に kai がない問題で使う。どちらもなければ解説は出さない)
//   SUBJECT.explainAsFormula  解説の1行を、1つの式として表示するか(数学II。ほかは問題文と同じく「文」と「式」に分ける)
//   SUBJECT.extras       図・選択肢のある科目か(fig・ch・exact を、ない問題にも持たせる)
//   SUBJECT.pointNames   大文字(A、AB)を点・図形の名前として立体で表示するか(図形の科目)
//   SUBJECT.defaultUnit  u のない問題の単元
//
// 生徒の記録を守る約束(変えない): 保存名、P.days[日付]={completed:true,score}、問題 ID、
// 今までの引き継ぎコード {v:1,days,wrong,units} が読めること、1日5問(DAILY)、復習は2問まで(REVIEW_MAX)

/* ============================================================
 * 1. 科目の設定を受け取る
 * ============================================================ */
const STORAGE = SUBJECT.storage;
const PLAN = SUBJECT.plan;
const DAILY = 5, REVIEW_MAX = 2;
const KEYSET = SUBJECT.keys || {};
// 専用キーを決めていない問題で出す、すべてのキー
const ALL = ['sin', 'cos', 'tan', '√', '分数', 'π', 'α', 'β', 'θ', '(', ')', '＋', '−', '²', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
// 選択肢の記号(選択肢はこの順に表示する)
const CHOICE_MARKS = ['ア', 'イ', 'ウ', 'エ'];
// 科目の印(引き継ぎコードに入れる)と、画面に出す科目名
const SUBJECT_NAMES = { suu1: '数学I', suu2: '数学II', suuA: '数学A' };

/* ============================================================
 * 2. 問題を作る
 *    data.js の bank(単元, 型, グループ名, 行, 指示) を、1問ずつの形に直す。
 *    行は [問題文, 答え, 指示, オプション]。答えの | は別の書き方、/ があれば分数入力。
 *    オプションは { fig: 図, ch: 選択肢, kai: 解説(1行ずつの配列), betsu: 別解(解説と同じ形の配列を、いくつでも) }。
 *    どれも書かなくてよい。指示がないときは 0 と書く。
 *    問題 ID は「型 + 問題文(+指示)」から作る。ここを変えると生徒の復習リストがこわれる。
 * ============================================================ */
function makeQuestions(u, t, g, rows, ins) {
  const minus = s => s.replace(/-/g, '−');
  const wrap = s => /.[+\-±]/.test(s) ? '(' + s + ')' : s;   // 式が2項以上なら、分数の表示でかっこを付ける
  return rows.map(([q, a, i, opt]) => {
    const { fig, ch, kai, betsu } = opt || {};
    const alts = a.split('|');
    const o = { id: t + encodeURIComponent(q + (i ? '|' + i : '')), g, u, t, q, i: i || ins || '値を求めなさい' };
    if (SUBJECT.extras) {
      o.fig = fig;
      o.ch = ch;
      o.exact = !!ch;          // 選択肢のある問題は、並び順まで完全一致で判定する
    } else if (fig) o.fig = fig;   // 図のない科目でも、図を書いた問題にだけ付ける(数学I 3学期の三角比。ほかの問題の形は変わらない)
    if (kai) o.kai = kai;      // 問題ごとの解説(図・選択肢・解説は、問題 ID に影響しない)
    if (betsu) o.betsu = betsu;   // 別解(ほかの解き方・別の見方)
    if (alts[0].includes('/')) {
      const f = alts.map(z => z.split('/'));
      o.m = 'f';               // 分数入力
      o.f = f;
      o.x = minus(wrap(f[0][0]) + '/' + wrap(f[0][1]));
    } else {
      o.m = 'n';               // ふつうの入力
      o.a = alts;
      o.x = minus(alts[0]) + (o.i.includes('° は入力しなくてよい') ? '°' : '');
    }
    return o;
  });
}
// data.js でためておいた bank(…) を、書かれた順のまま問題に直す
{
  const built = Q.flatMap(e => e.bank ? makeQuestions(...e.bank) : [e]);
  Q.length = 0;
  Q.push(...built);
}
// 単元と、問題ごとの専用キー(q.k)を決める。q.k がない問題は、すべてのキー(ALL)を出す
Q.forEach(q => {
  if (!q.u && SUBJECT.defaultUnit) q.u = SUBJECT.defaultUnit;
  const k = (KEYSET.byType && KEYSET.byType[q.t]) || (KEYSET.byUnit && KEYSET.byUnit[q.u]) || KEYSET.other;
  if (k) q.k = k;
});

/* ============================================================
 * 3. 画面の部品を作る
 * ============================================================ */
function pageHTML() {
  // 月の移動ボタン(記録タブと終了画面の両方にある)。「次の月」は今月で止める
  const menuNav = '<div class="mnav"><button id="mPrev" type="button" aria-label="前の月">◀</button><h3 id="month2"></h3><button id="mNext" type="button" aria-label="次の月" disabled>▶</button></div>';
  const finishNav = '<div class="mnav"><button id="fPrev" type="button" aria-label="前の月">◀</button><h3 id="month"></h3><button id="fNext" type="button" aria-label="次の月" disabled>▶</button></div>';
  const stats = s => `<div class="stats"><div>🔥 連続<br><b id="current${s}"></b></div><div>🏆 最高<br><b id="best${s}"></b></div><div>🎖 累計<br><b id="total${s}"></b></div></div>`;
  return '<main><span class="tag">✨ 続けたことが今日の成果</span><h1>毎日3分数学</h1>' +
    '<p class="note">式は画面のボタンで入力します。縦向きでは「問題→入力欄→ボタン」、横向きでは問題と入力欄の右側にボタンを表示します。ボタンは常に横3列です。</p>' +
    '<nav class="tabs"><button id="tabQ" class="on">📝 今日の問題</button><button id="tabR">📅 記録・単元</button></nav>' +
    '<section class="card">' +
    // --- 「記録・単元」タブ ---
    '<div id="menu" class="hide"><h2>記録</h2>' + stats('2') + menuNav + '<div class="calendar" id="calendar2"></div>' +
    '<h2>出題する単元</h2><p class="note">習った単元だけを選んでください。選んだ単元から、毎日の問題が出ます。</p><div id="units"></div><p class="note" id="unitNote"></p>' +
    '<h2>記録の引き継ぎ</h2><p class="note">機種変更やブラウザのデータ削除に備えて、コードを保存しておけます。新しい端末では、下の欄に貼り付けて読み込みます。コードは科目ごとに別です(これは' + SUBJECT_NAMES[SUBJECT.id] + 'のコード)。</p>' +
    '<textarea id="code" rows="3" readonly></textarea><button class="action" id="copy">コードをコピー</button>' +
    '<textarea id="codeIn" rows="2" placeholder="保存したコードをここに貼り付け"></textarea><button class="action" id="load">コードを読み込む</button><p class="note" id="codeNote"></p></div>' +
    // --- 「今日の問題」タブ ---
    '<div id="quiz"><div class="head"><span class="group" id="group"></span><span id="count"></span></div><div class="bar"><i id="bar"></i></div>' +
    '<div class="question"><div class="formula math" id="question"></div><div class="instruction" id="instruction"></div><ol class="choices" id="choices"></ol><div class="figbox" id="figure"></div></div>' +
    '<div id="normal" class="box"><div id="answer" class="field" data-placeholder="答えを入力"></div></div>' +
    '<div id="fraction" class="frac hide"><div class="box"><div id="numerator" class="field" data-placeholder="分子"></div><div class="line"></div><div id="denominator" class="field" data-placeholder="分母"></div></div><div class="hint" id="fractionHint">分子を入力中</div></div>' +
    '<div id="synthesis" class="hide"><div class="box"><div id="full" class="field full" data-placeholder="合成後の式をすべて入力"></div></div><div class="hint">πは分子に入れるか、分数の後ろに入力できます</div></div>' +
    '<div class="keys" id="keys"></div><div id="feedback" class="hide"></div><button class="action" id="action" disabled>答え合わせ</button></div>' +
    // --- 5問終わったあとの画面 ---
    '<div id="finish" class="finish hide"><div class="stamp">⭐</div><h2>今日のスタンプ獲得！</h2><p>今日も数学に触れられました！</p><h3 id="score"></h3>' + stats('') + finishNav +
    '<div class="calendar" id="calendar"></div><div class="retryChoices"><button class="action" id="retrySame">同じ問題を順序を変えて復習</button><button class="action" id="retryNew">別の問題にチャレンジ</button></div></div>' +
    '</section><p class="note" id="storageNote">記録はこの端末・このブラウザに保存されます。</p></main>';
}
document.body.insertAdjacentHTML('afterbegin', pageHTML());

/* ============================================================
 * 4. いまの状態と、記録の読みこみ
 * ============================================================ */
const $ = s => document.querySelector(s);
const ids = ['answer', 'numerator', 'denominator', 'full'];              // 入力欄
const raw = { answer: '', numerator: '', denominator: '', full: '' };   // 入力欄ごとの、入力された文字
let fractions = [], activeFraction = null;   // 合成の入力欄の中の分数と、いま入力中の分数
let active = 'answer';                       // いま入力中の欄
let checked = false, index = 0, results = [];
let fin = false;                             // 今日の5問が終わったか
let off = 0, foff = 0;                       // カレンダーで何か月前を見ているか(記録タブ / 終了画面)

const today = new Date();
const pad = n => String(n).padStart(2, '0');
const key = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;   // 今日の日付(記録のキー)

// 保存: ブラウザの保存場所が使えないとき(プレビューなど)は、このページの中だけで覚えておく
let memory = {}, storageOK = true;
function getStore() {
  try { return localStorage.getItem(STORAGE); }
  catch (e) { storageOK = false; return memory[STORAGE] || null; }
}
function setStore(v) {
  memory[STORAGE] = v;
  try { localStorage.setItem(STORAGE, v); storageOK = true; }
  catch (e) { storageOK = false; }
}
// P: 生徒の記録。days=スタンプ、wrong=復習に回る問題、units=選んだ単元、set=今日の問題セット
let P;
try { P = JSON.parse(getStore() || '{"days":{}}'); } catch { P = { days: {} }; }
if (!P.days) P.days = {};
if (!P.wrong) P.wrong = {};
if (!Array.isArray(P.units)) P.units = PLAN.filter(e => e.on).map(e => e.id);
P.units = P.units.filter(id => PLAN.some(e => e.id === id));
if (!P.units.length) P.units = PLAN.map(e => e.id);

/* ============================================================
 * 5. 答えの比べ方(判定)
 *    canon(): 式の項と因子の並び順をそろえた形に直す。かっこは意味が変わらないときだけ外す。
 * ============================================================ */
// s[i] の「(」に対応する「)」の位置
function close(s, i) {
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '(') d++;
    else if (s[j] === ')' && --d === 0) return j;
  }
  return s.length;
}
// かっこを外してよい、1つのかたまりか
function atomic(x) {
  return /^([αβθπ]|\d+|√[^()+\-\/²]?\d*)$/.test(x);
}
// sin・cos・tan のあとの角
function arg(s, i) {
  if (s[i] === '(') {
    const e = close(s, i), x = sum(s.slice(i + 1, e));
    return [atomic(x) ? x : '(' + x + ')', e + 1];
  }
  return [s[i] || '', i + 1];
}
// 数の読み方: 2.5 のような小数は、1つの数として読む
const NUMBER = /^\d+(?:\.\d+)?/;
// 積(かけ算でつながった部分)を因子に分け、並べかえてそろえる
function prod(s) {
  const f = [];
  let i = 0, m;
  while (i < s.length) {
    const r = s.slice(i);
    if (m = NUMBER.exec(r)) { f.push(m[0]); i += m[0].length; }
    else if (m = /^√(\d+|[^()+\-\/²])?/.exec(r)) { f.push(m[0]); i += m[0].length; }
    else if (m = /^(sin|cos|tan)(²?)/.exec(r)) {
      i += m[0].length;
      const [a, j] = arg(s, i);
      f.push(m[0] + a);
      i = j;
    }
    else if (s[i] === '(') {
      const e = close(s, i), x = sum(s.slice(i + 1, e));
      i = e + 1;
      if (s[i] === '²') {
        i++;
        const g = /^(sin|cos|tan)([αβθπ])$/.exec(x);
        f.push(g ? g[1] + '²' + g[2] : '(' + x + ')²');
      } else f.push(atomic(x) ? x : '(' + x + ')');
    }
    else if (s[i] === '^' && s[i + 1] === '{') {
      let d = 0, j = i + 1;
      for (; j < s.length; j++) {
        if (s[j] === '{') d++;
        else if (s[j] === '}' && --d === 0) break;
      }
      const e = s.slice(i + 2, j);
      i = j + 1;
      if (f.length) f[f.length - 1] += '^{' + e + '}';
      else f.push('^{' + e + '}');
    }
    else if (s[i] === '²' && f.length) { f[f.length - 1] += '^{2}'; i++; }
    else { f.push(s[i]); i++; }
  }
  return f.sort().join('·');
}
// 式を項に分ける([符号, 項] の一覧)
function terms(s) {
  const o = [];
  let d = 0, c = '', g = '+';
  for (const h of s) {
    if (h === '(' || h === '{') d++;
    if (h === ')' || h === '}') d--;
    if (!d && (h === '+' || h === '-')) {
      if (c) o.push([g, c]);
      g = h;
      c = '';
    } else c += h;
  }
  if (c) o.push([g, c]);
  return o;
}
// 1つの項(分数なら 分子/分母)
function term(t) {
  let d = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '(' || c === '{') d++;
    else if (c === ')' || c === '}') d--;
    else if (c === '/' && !d) return prod(t.slice(0, i)) + '/' + prod(t.slice(i + 1));
  }
  return prod(t);
}
function sum(s) {
  return terms(s).map(([g, t]) => g + term(t)).sort().join('').replace(/^\+/, '');
}
function canon(v) {
  return sum((v || '').toLowerCase().replace(/\s/g, '')
    .replace(/[＋+]/g, '+').replace(/[−–—-]/g, '-').replace(/\^2/g, '²')
    .replace(/(\d+)\/(\d+)π/g, (_, n, d) => (n === '1' ? 'π' : n + 'π') + '/' + d));
}
// 「x＝2」のように、付けても付けなくても正解にできる文字。外してよいのは、その文字の値を聞いている問題だけ
const VARS = ['x', 'd', 'r', 'θ'];
// 問題ごとに、「°」と「x＝」などを外して比べてよいかを決める(先生と決めた)
//   °  : 答えが角度の問題だけ(正解の表示に ° が付く、または指示に「° は入力しなくてよい」がある)
//   x＝ : その文字の値を聞いている問題だけ
//         (正解に「x＝」などが含まれる / 「x の値」「x を求め」「x 座標」「を d とします」「r のとりうる」などのことばがある /
//          その文字を含む方程式・不等式を「解きなさい」)
function looseOf(q) {
  const text = (q.q || '') + '|' + (q.i || '');
  const deg = /°/.test(q.x || '') || /°\s*は入力しなくてよい/.test(q.i || '');
  const asks = v => (q.a || []).some(a => a.includes(v + '＝')) ||
    new RegExp(`${v} ?(の値|を求め|座標|のとりうる)|を ?${v} ?とします|，${v}( |$)`).test(text) ||
    (/解きなさい/.test(q.i || '') && (q.q || '').includes(v));
  return { deg, vars: VARS.filter(asks) };
}
// 答えの比較(3科目共通): 「，」区切りの順序、不等式の向き(x＞3 と 3＜x)を問わない。
// loose(looseOf の結果)があれば、角度の問題は「°」の有無、値を聞いている文字は「x＝」の有無も問わない
function canonAns(v, loose) {
  loose = loose || { deg: false, vars: [] };
  let s = (v || '').replace(/\s/g, '');
  if (loose.deg) s = s.replace(/°/g, '');
  s = s.replace(/＜/g, '<').replace(/＞/g, '>').replace(/≤/g, '≦').replace(/≥/g, '≧').replace(/＝/g, '=').replace(/[，,、]/g, ',');
  const R = /(<|>|≦|≧|=)/;
  const isVar = z => loose.vars.includes(z);
  const part = p => {
    const m = /^(.+)以外のすべての実数$/.exec(p);
    if (m) return canon(m[1]) + '以外のすべての実数';
    if (p === 'すべての実数' || p === '解なし') return p;
    if (!R.test(p)) return canon(p);
    let t = p.split(R);
    if (t.length === 3 && t[1] === '=') {
      if (isVar(t[2]) && !isVar(t[0])) t = [t[2], '=', t[0]];   // 2＝x → x＝2
      if (isVar(t[0])) return canon(t[2]);                      // x＝2 → 2
    }
    // ＞ だけの不等式は、左右を入れかえて ＜ にそろえる
    if (t.some(z => z === '>' || z === '≧') && !t.some(z => z === '<' || z === '≦'))
      t = t.reverse().map(z => z === '>' ? '<' : z === '≧' ? '≦' : z);
    return t.map(z => /^(<|>|≦|≧|=)$/.test(z) ? z : canon(z)).join('');
  };
  return s.split(',').filter(Boolean).map(part).sort().join(',');
}

/* ============================================================
 * 6. 式の表示
 *    式の書き方: ^{…} が上付き、[3]√{…} が3乗根、√{…} が平方根、A/B が縦の分数。
 *    問題文・正解・選択肢・解説は KaTeX(tex() で LaTeX に直して KX() で表示)。入力欄は visual()(HTML)。
 *    KaTeX が読めないときは、どこも visual() の表示になる。
 * ============================================================ */
function visual(v) {
  const it = [];
  // v[j] の開きかっこ o に対応する、閉じかっこ c の位置
  const br = (j, o, c) => {
    let d = 0;
    for (let k = j; k < v.length; k++) {
      if (v[k] === o) d++;
      else if (v[k] === c && --d === 0) return k;
    }
    return v.length;
  };
  const A = /[0-9A-Za-zαβθπ.°²]/;   // 分数の分子・分母になれる文字
  let i = 0;
  while (i < v.length) {
    const c = v[i];
    if (c === '^' && v[i + 1] === '{') {                       // 上付き
      const e = br(i + 1, '{', '}'), h = `<sup>${visual(v.slice(i + 2, e)) || '□'}</sup>`;
      i = e + 1;
      if (it.length && it[it.length - 1].a) it[it.length - 1].h += h;
      else it.push({ h, a: true });
    } else if (c === '[' && v[i + 2] === ']' && v[i + 3] === '√') {   // [3]√ の 3
      it.push({ h: `<sup class="idx">${v[i + 1]}</sup>`, a: true });
      i += 3;
    } else if (c === '_' && v[i + 1] === '{') {                   // 下付き(数学II 微分法と積分法の ∫_{a}^{b}・lim_{h→0})
      const e = br(i + 1, '{', '}'), h = `<sub>${visual(v.slice(i + 2, e))}</sub>`;
      i = e + 1;
      if (it.length) it[it.length - 1].h += h;
      else it.push({ h, a: false });
    } else if (c === '√') {                                    // 根号
      i++;
      let r = '';
      if (v[i] === '{') {
        const e = br(i, '{', '}');
        r = visual(v.slice(i + 1, e));
        i = e + 1;
      } else if (i < v.length && /[0-9]/.test(v[i])) {
        while (i < v.length && /[0-9]/.test(v[i])) r += v[i++];
      } else if (i < v.length && /[αβθπa-z]/i.test(v[i])) {
        r = v[i++];
      }
      it.push({ h: `<span class="vroot"><span class="rad">${r || '□'}</span></span>`, a: true });
    } else if (c === '(') {                                    // かっこ(中に分数があれば大きいかっこ)
      const e = br(i, '(', ')'), g = visual(v.slice(i + 1, e)), big = /class="fr"|§/.test(g);
      it.push({
        h: big ? `<span class="pg"><span class="pp">(</span>${g}${e < v.length ? '<span class="pp">)</span>' : ''}</span>` : `(${g}${e < v.length ? ')' : ''}`,
        a: true, g
      });
      i = e + 1;
    } else if (c === '§') {                                    // 合成の入力欄の中の分数の目印(§0, §1 …)
      let j = i + 1;
      while (j < v.length && /[0-9]/.test(v[j])) j++;
      it.push({ h: v.slice(i, j), a: true });
      i = j;
    } else if (c === '/') {
      it.push({ s: true });
      i++;
    } else {
      it.push({ h: c, a: A.test(c) });
      i++;
    }
  }
  // 「/」の前後のかたまりを、縦の分数にまとめる
  const out = [], op = a => a.length === 1 && a[0].g !== undefined ? a[0].g : a.map(z => z.h).join('');
  for (let k = 0; k < it.length; k++) {
    const x = it[k];
    if (!x.s) { out.push(x); continue; }
    const n = [];
    while (out.length && out[out.length - 1].a) n.unshift(out.pop());
    let m = k + 1;
    const d = [];
    while (m < it.length && it[m].a) d.push(it[m++]);
    if (!n.length || !d.length) { out.push(...n, { h: '/', a: false }); continue; }
    out.push({ h: `<span class="fr"><span class="fn">${op(n)}</span><span class="fd">${op(d)}</span></span>`, a: true });
    k = m - 1;
  }
  return out.map(z => z.h).join('');
}
// visual() と同じ書き方を LaTeX に直す
function tex(v) {
  const it = [];
  const br = (j, o, c) => {
    let d = 0;
    for (let k = j; k < v.length; k++) {
      if (v[k] === o) d++;
      else if (v[k] === c && --d === 0) return k;
    }
    return v.length;
  };
  // 1文字で1つのかたまりになる記号(ギリシャ文字、∠ △ など)
  // 全角の Ｒ は、量の記号の R(円の半径など)。数学Aでは半角の大文字が点の名前(立体)になるので、解説で量の R を書くときに使う
  const G = { α: '\\alpha ', β: '\\beta ', θ: '\\theta ', π: '\\pi ', '∠': '\\angle ', '△': '\\triangle ', 'ℓ': '\\ell ', '□': '\\square ', 'Ｒ': 'R' };
  // 演算・関係の記号。不等号は教科書の形(≦ ≧)にする
  const O = {
    '＝': '=', '=': '=', '＋': '+', '+': '+', '−': '-', '-': '-', '×': '\\times ', '÷': '\\div ', '±': '\\pm ', '·': '\\cdot ', '⋅': '\\cdot ',
    '＜': '<', '＞': '>', '≤': '\\leqq ', '≦': '\\leqq ', '≥': '\\geqq ', '≧': '\\geqq ',
    '∽': '\\backsim ', '∥': '\\parallel ', '⊥': '\\perp ', '：': ':', ',': ',\\ ',
    '→': '\\to ', '≠': '\\neq '   // 数学II 微分法と積分法(lim_{h→0}、h≠0)
  };
  const SUB = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9 };   // 下付きの数字(Q₁ など)
  const BAR = '̄̅';                                                                       // 文字の上の横線(x̄ など)
  const isT = c => c && /[^\x00-\x7f]/.test(c) && !G[c] && !O[c] && !(c in SUB) && !('²°√′⌒∫' + BAR).includes(c);   // 日本語などの文字
  // 直前のかたまりに上付きを付ける(∫・lim・[F(x)] は、下付き・上付きを付けられるかたまり sb。数学II 微分法と積分法)
  const up = h => {
    const L = it[it.length - 1];
    if (L && (L.a || L.sb)) { L.t += h; delete L.g; }
    else it.push({ t: '{}' + h, a: true });
  };
  let i = 0, idx = '', m;
  while (i < v.length) {
    const c = v[i];
    if (c === '^' && v[i + 1] === '{') {
      const e = br(i + 1, '{', '}');
      up(`^{${tex(v.slice(i + 2, e))}}`);
      i = e + 1;
    }
    else if (c === '²') { up('^{2}'); i++; }
    else if (c === '°') { up('^{\\circ}'); i++; }
    else if (c === '[' && v[i + 2] === ']' && v[i + 3] === '√') { idx = v[i + 1]; i += 3; }
    // ---- 数学II 微分法と積分法: ∫_{a}^{b}、lim_{h→0}、[F(x)]_{a}^{b}(下付き _{…} のある書き方だけ。ほかの問題の表示は変わらない) ----
    else if (c === '_' && v[i + 1] === '{') {                            // 下付き(∫ の下端、lim の h→0、[ ] の下端)
      const e = br(i + 1, '{', '}');
      up(`_{${tex(v.slice(i + 2, e))}}`);
      i = e + 1;
    }
    else if (c === '∫') { it.push({ t: '\\int ', sb: true }); i++; }
    else if (v.startsWith('lim_{', i)) { it.push({ t: '\\lim ', sb: true }); i += 3; }
    else if (c === '[' && v[br(i, '[', ']') + 1] === '_') {               // [F(x)]_{a}^{b}
      const e = br(i, '[', ']');
      it.push({ t: `\\left[${tex(v.slice(i + 1, e))}\\right]`, sb: true });
      i = e + 1;
    }
    else if (c === '√') {
      i++;
      let r = '';
      if (v[i] === '{') {
        const e = br(i, '{', '}');
        r = tex(v.slice(i + 1, e));
        i = e + 1;
      } else if (m = /^(\d+|[αβθπa-z])/i.exec(v.slice(i))) {
        r = tex(m[0]);
        i += m[0].length;
      }
      it.push({ t: `\\sqrt${idx ? '[' + idx + ']' : ''}{${r}}`, a: true });
      idx = '';
    }
    else if (m = /^(sin|cos|tan)/.exec(v.slice(i))) { it.push({ t: '\\' + m[1] + ' ', a: true }); i += 3; }
    else if (c === '(') {
      const e = br(i, '(', ')'), g = tex(v.slice(i + 1, e));
      it.push({ t: /\\frac/.test(g) ? `\\left(${g}\\right)` : `(${g})`, a: true, g });
      i = e + 1;
    }
    else if (c === '/') { it.push({ s: true }); i++; }
    else if (G[c]) { it.push({ t: G[c], a: true }); i++; }
    else if (O[c]) { it.push({ t: O[c] }); i++; }
    else if (c in SUB) { up(`_{${SUB[c]}}`); i++; }                       // Q₁ → Q_{1}
    else if (c === '′') { up("'"); i++; }                                 // O′
    else if (v[i + 1] && BAR.includes(v[i + 1])) { it.push({ t: `\\bar{${c}}`, a: true }); i += 2; }   // x̄(平均)
    else if (c === '⌒' && (m = /^[A-Z]+/.exec(v.slice(i + 1)))) {        // ⌒AB → 弧AB(弧の記号を上に)
      it.push({ t: `\\overset{\\frown}{\\mathrm{${m[0]}}}`, a: true });
      i += 1 + m[0].length;
    }
    else if (m = /^[A-Z]+/.exec(v.slice(i))) {
      // 大文字: 図形の科目(SUBJECT.pointNames)では点・図形の名前なので立体(A、AB、ABC)。
      // ほかの科目では量の記号(判別式 D など)なので斜体。下付きが付く1文字(Q₁)も量の記号なので斜体
      // ただし、ほかの科目でも 2文字以上の大文字(辺 BC、△ABC)と、∠・△ のすぐ後ろの大文字(∠C)は、図形の名前なので立体(数学I の三角比。sin A の A は角の大きさなので斜体)
      const quantity = !SUBJECT.pointNames ? m[0].length === 1 && !(v[i - 1] && '∠△'.includes(v[i - 1])) : (m[0].length === 1 && v[i + 1] in SUB);
      if (quantity) { it.push({ t: c, a: true }); i++; }
      else {
        it.push({ t: `\\mathrm{${m[0]}}`, a: true });
        i += m[0].length;
        // 立方体ABCD−EFGH の「−」は名前のつなぎなので、引き算のような間隔をあけない
        if (/^[−-][A-Z]/.test(v.slice(i))) { it.push({ t: '{-}' }); i++; }
      }
    }
    else if (isT(c) || (c === ' ' && isT(v.slice(i).trimStart()[0]))) {
      let j = i;
      while (j < v.length && (isT(v[j]) || v[j] === ' ')) j++;
      it.push({ t: `\\text{${v.slice(i, j)}}` });
      i = j;
    }
    else if (c === ' ') { i++; }
    else { it.push({ t: c, a: /[0-9A-Za-z.]/.test(c) }); i++; }
  }
  const out = [], op = a => a.length === 1 && a[0].g !== undefined ? a[0].g : a.map(z => z.t).join('');
  for (let k = 0; k < it.length; k++) {
    const x = it[k];
    if (!x.s) { out.push(x); continue; }
    const n = [];
    while (out.length && out[out.length - 1].a) n.unshift(out.pop());
    let j = k + 1;
    const d = [];
    while (j < it.length && it[j].a) d.push(it[j++]);
    if (!n.length || !d.length) { out.push(...n, { t: '/' }); continue; }
    out.push({ t: `\\frac{${op(n)}}{${op(d)}}`, a: true });
    k = j - 1;
  }
  return out.map(z => z.t).join('');
}
// KaTeX で表示する(katex が読めないときは visual() の表示になる)
function KX(v) {
  if (typeof katex !== 'undefined') try { return katex.renderToString('\\displaystyle ' + tex(v), { throwOnError: true }); } catch (e) {}
  return `<span class="math">${visual(v)}</span>`;
}
// 日本語まじりの文字列を、「文」と「式」に分ける。式だけを KaTeX にし、日本語はふつうの文字のまま出す
// (1つの式にまとめると、長い問題文がスマホの画面で折り返せないため)。問題のデータは変えず、表示するときだけ分ける。
//   文: 日本語の文字、「，」などの区切り、空白、日本語を囲むかっこ
//   式: それ以外(数字・英字・記号)
const JP = /[ぁ-んァ-ヶー一-龠々、。，「」・／→]/;
// 数え方のことば(助数詞)。数字のすぐ後ろにこれが続くとき、その数字は「数え方の数字」
// 「2直線」「2辺」も、「2点」と同じ「数+もの」の形なので入れてある(先生と決めた)
const COUNTERS = ['つ', '点', '本', '組', '個', '通り', '回', '次', '番目', '直線', '辺', '乗'];
const COUNTED = new RegExp('^\\d+(?=' + COUNTERS.join('|') + ')');
function parts(v) {
  const out = [];
  const add = (kind, s) => {
    if (!s) return;
    const last = out[out.length - 1];
    if (last && last[0] === kind) last[1] += s; else out.push([kind, s]);
  };
  // 空白は、前後のどちらかが日本語(または端)のときだけ「文」。式の中の空白(sin θ)は式のまま
  const spaceIsText = i => {
    const before = v.slice(0, i).trimEnd().slice(-1), after = v.slice(i).trimStart()[0];
    return !before || !after || JP.test(before) || JP.test(after);
  };
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    // 数え方の数字(2つ、2点、3本 …)は、式にしないで日本語と同じふつうの文字で出す。量の数字(半径5、x＝2)は式
    // 「第1四分位数」のように「第」のすぐ後ろの数字も、用語の一部なのでふつうの文字
    const count = !/\d/.test(c) || /[\d.]/.test(v[i - 1] || '') ? null : v[i - 1] === '第' ? /^\d+/.exec(v.slice(i)) : COUNTED.exec(v.slice(i));
    if (count) { add('text', count[0]); i += count[0].length - 1; }
    else if (c === '_' && v[i + 1] === '{') {           // 下付き _{h→0} は、→ があっても式のまま(数学II 微分法と積分法)
      let d = 0, e = i + 1;
      for (; e < v.length; e++) { if (v[e] === '{') d++; else if (v[e] === '}' && --d === 0) break; }
      add('math', v.slice(i, e + 1));
      i = e;
    }
    else if (JP.test(c) || (c === ' ' && spaceIsText(i))) add('text', c);
    else if (c === '：' && !(/\d/.test(v[i - 1] || '') && /\d/.test(v[i + 1] || ''))) add('text', c);   // 比(1：2)でない「：」は区切り
    else if (c === '(') {
      const e = close(v, i), inner = v.slice(i + 1, e);
      if (e < v.length && JP.test(inner)) {            // (外接円の中心) のように、日本語を囲むかっこ
        add('text', '(');
        parts(inner).forEach(p => add(p[0], p[1]));
        add('text', ')');
      } else add('math', v.slice(i, e + 1));           // 式のかっこは、中身ごと式にする
      i = e;
    }
    else add('math', c);
  }
  return out;
}
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// 問題文・正解・選択肢を HTML にする。式だけの文字列は KX() と同じ。KaTeX が読めないときは plain() の表示になる
function mathHTML(v, plain) {
  plain = plain || (s => `<span class="math">${visual(s)}</span>`);
  if (typeof katex === 'undefined') return plain(v);
  const ps = parts(v);
  if (!ps.some(p => p[0] === 'text')) return KX(v);
  try {
    let html = '', open = '';
    ps.forEach(([kind, s], k) => {
      if (kind === 'text') {
        // 式のすぐ前の開きかっこは、式と同じ行に置く(かっこだけが行の終わりに残らないように)
        const m = ps[k + 1] && ps[k + 1][0] === 'math' ? /[(「]+$/.exec(s) : null;
        open = m ? m[0] : '';
        html += esc(m ? s.slice(0, s.length - m[0].length) : s);
        return;
      }
      const math = katex.renderToString('\\displaystyle ' + tex(s), { throwOnError: true });
      // 式のすぐ後ろの「，」「。」などは、式と同じ行に置く(区切りの記号が行の先頭に来ないように)
      const next = ps[k + 1], glue = next ? /^[，、。)」]+/.exec(next[1]) : null;
      if (glue || open) {
        html += '<span class="nb">' + esc(open) + math + esc(glue ? glue[0] : '') + '</span>';
        if (glue) next[1] = next[1].slice(glue[0].length);
      } else html += math;
      open = '';
    });
    return '<span class="mixed">' + html + '</span>';
  } catch (e) { return plain(v); }
}
const questionHTML = v => mathHTML(v);
const answerHTML = v => '<span class="ans">' + mathHTML(v) + '</span>';
const choiceHTML = v => mathHTML(v, esc);
// 指示の文(問題文の下の小さい字)。式がまったくない文は、今までどおりの文字だけ
const instructionHTML = v => parts(v).some(p => p[0] === 'math') ? mathHTML(v, esc) : esc(v);
// 解説の1行。ふつうは問題文と同じ決まり(日本語はふつうの文字、式だけ KaTeX)。explainAsFormula の科目は、1行を1つの式として表示する
const lineHTML = v => SUBJECT.explainAsFormula ? KX(v) : mathHTML(v);
// その問題の解説と別解。問題の行の kai・betsu → 科目の自動の解説 → どちらもなければ空
// 自動の解説(SUBJECT.explain)は、1行ずつの配列か、{ kai: 解説, betsu: [別解, 別解, …] } を返す
function explainAll(q) {
  const auto = q.kai || !SUBJECT.explain ? null : SUBJECT.explain(q);
  const a = Array.isArray(auto) ? { kai: auto } : auto || {};
  return { kai: q.kai || a.kai || [], betsu: q.betsu || a.betsu || [] };
}
const explainOf = q => explainAll(q).kai;     // 解説(1行ずつの配列)
const betsuOf = q => explainAll(q).betsu;     // 別解(解説と同じ形の配列の一覧)
// 答え合わせのあとに出す「解説」の欄。解説のあとに、小見出し「別解」で区切って別解を出す(2つ以上あれば 別解1・別解2)
function kaiHTML(q) {
  const { kai, betsu } = explainAll(q);
  if (!kai.length) return '';
  const block = lines => lines.map(l => '<div>' + lineHTML(l) + '</div>').join('');
  return '<div class="kai"><b>解説</b>' + block(kai) +
    betsu.map((b, k) => `<b class="betsu">別解${betsu.length > 1 ? k + 1 : ''}</b>` + block(b)).join('') + '</div>';
}

/* ============================================================
 * 7. 入力欄
 * ============================================================ */
function draw(id) {
  if (id === 'full') return drawFull();
  const v = raw[id];
  $('#' + id).innerHTML = v ? `<span class="math">${visual(v)}</span>` : '';
}
function setRaw(id, v) {
  raw[id] = v;
  draw(id);
}
// 合成の入力欄: 分数の目印(§0 など)を、入力された 分子/分母 に直した文字列
function fullRaw() {
  let z = raw.full;
  fractions.forEach((f, i) => {
    const atom = /^[a-z0-9παβθ√²]+$/i, n = atom.test(f.n) ? f.n : '(' + f.n + ')', d = atom.test(f.d) ? f.d : '(' + f.d + ')';
    z = z.replace('§' + i, n + '/' + d);
  });
  return z;
}
function drawFull() {
  let h = visual(raw.full);
  fractions.forEach((f, i) => {
    h = h.replace('§' + i, `<span class="ifrac ${activeFraction?.i === i ? 'active' : ''}"><span class="num">${visual(f.n) || '分子'}</span><span class="den">${visual(f.d) || '分母'}</span></span>`);
  });
  $('#full').innerHTML = h ? `<span class="math">${h}</span>` : '';
}
// いまの問題の入力欄に、何か入力されているか
function filled() {
  let q = daily[index];
  return q.m === 'f' ? raw.numerator && raw.denominator : q.m === 's' ? fullRaw() : raw.answer;
}
function update() {
  $('#action').disabled = !filled() || checked;
}
function focus(id) {
  active = id;
  if (id === 'numerator' || id === 'denominator') $('#fractionHint').textContent = id === 'numerator' ? '分子を入力中' : '分母を入力中';
}

/* ============================================================
 * 8. キー
 *    どの問題でも 1〜9 を 3×3、その下の段を − 0 ⌫、一番下にクリア。専用キーは数字の上に並べる。
 * ============================================================ */
function keyLayout(q) {
  const ks = (q && q.k) || ALL, D = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '−', '0', '⌫'], fn = ks.filter(v => !D.includes(v));
  while (fn.length % 3) fn.push('');
  return [...fn, ...D, 'クリア'];
}
function makeKeys() {
  let z = $('#keys');
  z.innerHTML = '';
  keyLayout(daily[index]).forEach(v => {
    if (!v) { z.appendChild(document.createElement('span')); return; }
    let b = document.createElement('button');
    b.textContent = v;
    if (v === 'クリア') b.className = 'wide';
    b.onclick = () => keyPress(v);
    z.appendChild(b);
  });
}
function keyPress(v) {
  // 合成の入力欄の中の分数(分子・分母)に入力しているとき
  if (active === 'full' && activeFraction) {
    let f = fractions[activeFraction.i], part = activeFraction.part;
    if (v === '⌫') f[part] = f[part].slice(0, -1);
    else if (v === 'クリア') f[part] = '';
    else if (v !== '分数' && v !== '上付き') f[part] += v;
    drawFull();
    update();
    return;
  }
  const r = raw[active];
  if (v === '⌫') setRaw(active, r.endsWith('^{') ? r.slice(0, -2) : r.slice(0, -1));
  else if (v === 'クリア') {
    setRaw(active, '');
    if (active === 'full') { fractions = []; activeFraction = null; }
  }
  else if (v === '分数' && active === 'full') {
    let i = fractions.length;
    fractions.push({ n: '', d: '' });
    raw.full += '§' + i;
    activeFraction = { i, part: 'n' };
    drawFull();
  }
  else if (v === '上付き') {     // 1回目で上付きを始め、2回目で終える
    const open = (r.match(/\^\{/g) || []).length > (r.match(/\}/g) || []).length;
    setRaw(active, r + (open ? '}' : '^{'));
  }
  else if (v !== '分数') setRaw(active, r + v);
  update();
}

/* ============================================================
 * 9. 単元と、今日の5問の選び方
 *    同じ日・同じ単元の組み合わせなら、どの端末でも同じ5問になる(日付を種にして並べかえる)。
 * ============================================================ */
// 種(文字列)から決まる並べかえ
function shuffle(a, seed) {
  let x = [...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), r = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296), o = [...a];
  for (let i = o.length - 1; i; i--) {
    let j = Math.floor(r() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}
// 毎回ちがう並べかえ(「もう一度」のとき)
function randomShuffle(a) {
  let o = [...a];
  for (let i = o.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}
const unitOn = e => P.units.includes(e.id);                       // その単元が選ばれているか
const unitOf = q => PLAN.find(e => e.u === q.u && e.t === q.t);   // その問題の単元
const sig = () => P.units.slice().sort().join(',');               // 選んだ単元の組み合わせを表す文字列
// 今日から o 日後の日付
function dayKey(o) {
  const d = new Date(Date.now() + o * 864e5);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
// その単元の問題
function pool(e) {
  return Q.filter(q => q.u === e.u && q.t === e.t);
}
// 復習に回っている問題のうち、今日までに出すもの(REVIEW_MAX 問まで)
function dueIds() {
  return Object.keys(P.wrong).filter(id => {
    const q = Q.find(x => x.id === id), e = q && unitOf(q);
    return e && unitOn(e) && P.wrong[id] <= key;
  }).sort().slice(0, REVIEW_MAX);
}
// 選んだ単元から、均等に DAILY 問を選ぶ。seed があれば決まった並び、なければ毎回ちがう並び
function pick(seed, prev) {
  const sh = (a, k) => seed ? shuffle(a, seed + k) : randomShuffle(a);
  const us = sh(PLAN.filter(unitOn), 'u');
  const ps = us.map(e => {
    const a = sh(pool(e), e.id);
    return prev ? [...a.filter(q => !prev.has(q.id)), ...a.filter(q => prev.has(q.id))] : a;   // 前のセットの問題は後ろへ回す
  });
  const out = [];
  for (let r = 0; out.length < DAILY && ps.some(p => p.length > r); r++)
    ps.forEach(p => { if (p[r] && out.length < DAILY) out.push(p[r]); });
  return sh(out, 'order');
}
// 今日の5問を作る(復習の問題があれば、その分を入れかえる)
function buildDaily() {
  const base = pick(key), rev = dueIds().map(id => Q.find(q => q.id === id)), keep = base.filter(q => !rev.includes(q)).slice(0, base.length - rev.length);
  return shuffle([...rev, ...keep], key + 'order');
}
// 今日の問題セット。同じ日・同じ単元なら、保存してあるセットを使う
function todaySet() {
  if (P.set && P.set.d === key && P.set.u === sig()) {
    const s = P.set.ids.map(id => Q.find(q => q.id === id)).filter(Boolean);
    if (s.length) return s;
  }
  const s = buildDaily();
  P.set = { d: key, u: sig(), ids: s.map(q => q.id) };
  setStore(JSON.stringify(P));
  return s;
}
function differentSet(prev) {
  return pick(null, new Set(prev.map(q => q.id)));
}

/* ============================================================
 * 10. 記録・単元のタブ
 * ============================================================ */
// 連続・最高・累計の日数と、カレンダーをかく。s は部品の名前の後ろ('' = 終了画面、'2' = 記録タブ)、o は何か月ずらすか
function drawRecords(s, o) {
  o = o || 0;
  const dates = Object.keys(P.days).filter(k => P.days[k].completed).sort();
  let run = 0, best = 0;
  dates.forEach((d, i) => {
    run = i && (new Date(d) - new Date(dates[i - 1])) / 864e5 === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  const last = dates[dates.length - 1], cur = (last === key || last === dayKey(-1)) ? run : 0;
  $('#current' + s).textContent = cur + '日';
  $('#best' + s).textContent = best + '日';
  $('#total' + s).textContent = dates.length + '日';
  const b = new Date(today.getFullYear(), today.getMonth() + o, 1), y = b.getFullYear(), m = b.getMonth(), pre = `${y}-${pad(m + 1)}-`;
  $('#month' + s).textContent = `${y}年${m + 1}月`;
  const c = $('#calendar' + s);
  c.innerHTML = '';
  for (let i = 0; i < b.getDay(); i++) c.appendChild(document.createElement('div'));
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const e = document.createElement('div'), k = pre + pad(d), done = P.days[k] && P.days[k].completed;
    e.className = 'day ' + (done ? 'done' : '') + (k === key ? ' today' : '');
    e.textContent = done ? '⭐' : d;
    c.appendChild(e);
  }
  return cur;
}
// 単元のチェックボックスの一覧
function renderUnits() {
  const box = $('#units');
  box.innerHTML = '';
  let sec = '';
  PLAN.forEach(e => {
    if (e.sec !== sec) {
      sec = e.sec;
      const h = document.createElement('div');
      h.className = 'sec';
      h.textContent = sec;
      box.appendChild(h);
    }
    const l = document.createElement('label'), c = document.createElement('input'), t = document.createElement('span'), n = document.createElement('small');
    l.className = 'unit';
    c.type = 'checkbox';
    c.checked = unitOn(e);
    c.onchange = () => toggleUnit(e, c);
    t.textContent = e.name;
    n.textContent = pool(e).length + '問';
    l.append(c, t, n);
    box.appendChild(l);
  });
}
function toggleUnit(e, c) {
  const set = new Set(P.units);
  if (c.checked) set.add(e.id); else set.delete(e.id);
  if (!set.size) {
    c.checked = true;
    $('#unitNote').textContent = '単元は1つ以上選んでください。';
    return;
  }
  P.units = PLAN.filter(x => set.has(x.id)).map(x => x.id);
  setStore(JSON.stringify(P));
  // 今日まだ1問も解いていなければ、今日の問題を選び直す
  if (!(P.days[key] && P.days[key].completed) && !results.length) {
    daily = todaySet();
    lastSet = [...daily];
    index = 0;
    render();
    $('#unitNote').textContent = '今日の問題を、選んだ単元に変えました。';
  } else $('#unitNote').textContent = '選んだ単元は、次の問題セットから反映されます。';
}
function showTab(t) {
  $('#tabQ').className = t === 'q' ? 'on' : '';
  $('#tabR').className = t === 'r' ? 'on' : '';
  $('#menu').classList.toggle('hide', t !== 'r');
  $('#quiz').classList.toggle('hide', t !== 'q' || fin);
  $('#finish').classList.toggle('hide', t !== 'q' || !fin);
  if (t === 'r') {
    drawRecords('2', off);
    renderUnits();
    $('#code').value = exportCode();
    $('#unitNote').textContent = '';
  }
}
// 引き継ぎコード
//   新しいコード(v:2): 科目の印 s が入っている。違う科目のコードは読みこまない(スタンプが混ざらないように)
//   今までのコード(v:1): 科目の印がない。中の単元 ID・復習の問題 ID で科目を見分ける。
//     この科目の ID が1つでもあるか、見分けられない(空・知らない ID だけ)ときは、今までどおり読みこむ。
//     ほかの科目にしかない ID があり、この科目の ID が1つもないときは、ほかの科目のコードとして読みこまない。
const READ_ERROR = 'コードを読み取れませんでした。';
let importMessage = '';   // 読みこめなかったときに画面に出す文
// ID の指紋(core/ids.js の表と同じ作り方。FNV-1a の32ビットを36進で書いたもの)
function idHash(s) {
  let h = 0x811c9dc5;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
// 今までのコード(v:1)が、どの科目のものかを見分ける。この科目のもの・見分けられないときは null、ほかの科目のものならその科目の印
function subjectOfOldCode(o) {
  // 単元 ID は単元 ID どうし、復習の問題 ID は問題 ID どうしで比べる(数学Iの単元「ds」と数学IIの問題「ds」のように、種類がちがうと同じ文字のことがある)
  const units = Array.isArray(o.units) ? o.units : [], wrong = Object.keys(o.wrong && typeof o.wrong === 'object' ? o.wrong : {});
  // この科目の ID が1つでもあれば、この科目のコード(この科目の ID は、表ではなく今の単元・問題そのものと比べる)
  if (units.some(id => PLAN.some(e => e.id === id)) || wrong.some(id => Q.some(q => q.id === id))) return null;
  if (typeof ID_TABLE === 'undefined') return null;
  const other = Object.keys(ID_TABLE).find(s => s !== SUBJECT.id &&
    (units.some(id => ID_TABLE[s].units.includes(id)) || wrong.some(id => ID_TABLE[s].q.split(',').includes(idHash(id)))));
  return other || null;
}
function exportCode() {
  return btoa(JSON.stringify({ v: 2, s: SUBJECT.id, days: P.days, wrong: P.wrong, units: P.units }));
}
function importCode(t) {
  importMessage = READ_ERROR;
  try {
    const o = JSON.parse(atob(t.trim()));
    if (!o || typeof o.days !== 'object') throw 0;
    if (o.v !== 1 && o.v !== 2) throw 0;
    // 科目の印: v:2 はコードに入っているもの、v:1 は中の ID から見分けたもの(見分けられなければ、この科目とみなす)
    const s = o.v === 2 ? o.s : subjectOfOldCode(o) || SUBJECT.id;
    if (!SUBJECT_NAMES[s]) throw 0;
    if (s !== SUBJECT.id) {   // 違う科目のコード: 記録は1つも変えない
      const name = SUBJECT_NAMES[s];
      importMessage = `これは${name}の記録のコードです。${name}の毎日3分数学で入力してください。`;
      return false;
    }
    // スタンプは、この端末にない日・この端末でまだ終わっていない日だけを足す
    for (const k in o.days) if (!P.days[k] || (o.days[k].completed && !P.days[k].completed)) P.days[k] = o.days[k];
    Object.assign(P.wrong, o.wrong || {});
    if (Array.isArray(o.units)) {
      const u = o.units.filter(id => PLAN.some(e => e.id === id));
      if (u.length) P.units = u;
    }
    setStore(JSON.stringify(P));
    importMessage = '';
    return true;
  } catch (e) { return false; }
}

/* ============================================================
 * 11. 問題を出す・答え合わせ・スタンプ
 * ============================================================ */
let daily = todaySet(), lastSet = [...daily];
function restart(set) {
  daily = [...set];
  lastSet = [...daily];
  index = 0;
  results = [];
  checked = false;
  fin = false;
  showTab('q');
  render();
}
function render() {
  let q = daily[index];
  checked = false;
  $('#group').textContent = q.g + (P.wrong[q.id] ? '・復習' : '');
  $('#count').textContent = `${index + 1}/${daily.length}`;
  $('#bar').style.width = (index + 1) / daily.length * 100 + '%';
  $('#question').innerHTML = questionHTML(q.q);
  $('#instruction').innerHTML = instructionHTML(q.i || '');
  // 選択肢と図(問題にあるときだけ)
  $('#choices').innerHTML = (q.ch || []).map((c, j) => `<li><b>${CHOICE_MARKS[j]}</b><span>${choiceHTML(c)}</span></li>`).join('');
  $('#figure').innerHTML = q.fig ? FIG[q.fig[0]](...q.fig.slice(1)) : '';
  // 入力欄は、ふつう(n)・分数(f)・合成(s)のどれか1つを出す
  ['normal', 'fraction', 'synthesis'].forEach(x => $('#' + x).classList.add('hide'));
  $(q.m === 'n' ? '#normal' : q.m === 'f' ? '#fraction' : '#synthesis').classList.remove('hide');
  ids.forEach(id => setRaw(id, ''));
  fractions = [];
  activeFraction = null;
  focus(q.m === 'n' ? 'answer' : q.m === 'f' ? 'numerator' : 'full');
  $('#feedback').className = 'hide';
  $('#action').textContent = '答え合わせ';
  makeKeys();
  update();
}
function check() {
  let q = daily[index], ok;
  if (q.m === 'f') ok = q.f.some(([n, d]) => canon(raw.numerator) === canon(n) && canon(raw.denominator) === canon(d));
  else if (q.m === 's') ok = q.a.map(canon).includes(canon(fullRaw()));
  else if (q.exact) ok = q.a.includes(raw.answer.replace(/\s/g, ''));                 // 並び順まで完全一致
  else { const L = looseOf(q); ok = q.a.map(a => canonAns(a, L)).includes(canonAns(raw.answer, L)); }
  // まちがえた問題は、明日以降の復習に回す
  if (ok) delete P.wrong[q.id]; else P.wrong[q.id] = dayKey(1);
  setStore(JSON.stringify(P));
  results.push(ok);
  checked = true;
  let html = ok ? '✓ 正解です' : 'もう一歩。正解は ' + answerHTML(q.x);
  // 解説(あるときだけ。正解でも不正解でも出す)
  html += kaiHTML(q);
  $('#feedback').className = 'feedback ' + (ok ? 'ok' : 'ng');
  $('#feedback').innerHTML = html;
  $('#action').textContent = index < daily.length - 1 ? '次の問題' : 'スタンプを押す';
  $('#action').disabled = false;
  $('#feedback').scrollIntoView?.({ block: 'nearest' });
}
function next() {
  if (index < daily.length - 1) { index++; render(); }
  else complete();
}
// 今日のスタンプを記録する(記録の形 {completed:true,score} は変えない)
function complete() {
  let score = results.filter(Boolean).length;
  P.days[key] = { completed: true, score };
  setStore(JSON.stringify(P));
  showFinish(score);
}
function showFinish(score) {
  fin = true;
  showTab('q');
  const w = Object.keys(P.wrong).length;
  $('#score').textContent = `${score}/${daily.length}問正解` + (w ? `(復習に回る問題 ${w}問)` : '');
  foff = 0;
  $('#fNext').disabled = true;
  drawRecords('', 0);
  if (!storageOK) {
    $('#storageNote').className = 'note warn';
    $('#storageNote').textContent = 'このプレビューでは保存が制限されています。GitHub Pagesでは端末内に保存されます。';
  }
}

/* ============================================================
 * 12. ボタンの動き
 * ============================================================ */
ids.forEach(id => $('#' + id).onclick = () => { focus(id); if (id === 'full') activeFraction = null; });
// 合成の入力欄の中の分数をタップすると、その分子・分母に入力できる
$('#full').addEventListener('click', e => {
  let f = e.target.closest('.ifrac');
  if (!f) return;
  e.stopPropagation();
  let i = [...$('#full').querySelectorAll('.ifrac')].indexOf(f);
  active = 'full';
  activeFraction = { i, part: e.target.classList.contains('den') ? 'd' : 'n' };
  drawFull();
});
$('#action').onclick = () => checked ? next() : check();
$('#retrySame').onclick = () => restart(randomShuffle(lastSet));
$('#retryNew').onclick = () => restart(differentSet(lastSet));
$('#tabQ').onclick = () => showTab('q');
// 月の移動(記録タブと終了画面): 今月より先へは進めない(「次の月」ボタンを止める)
$('#tabR').onclick = () => { off = 0; $('#mNext').disabled = true; showTab('r'); };
$('#mPrev').onclick = () => { off--; drawRecords('2', off); $('#mNext').disabled = false; };
$('#mNext').onclick = () => { off = Math.min(0, off + 1); drawRecords('2', off); $('#mNext').disabled = off === 0; };
$('#fPrev').onclick = () => { foff--; drawRecords('', foff); $('#fNext').disabled = false; };
$('#fNext').onclick = () => { foff = Math.min(0, foff + 1); drawRecords('', foff); $('#fNext').disabled = foff === 0; };
$('#copy').onclick = () => {
  const t = $('#code');
  t.select();
  (navigator.clipboard && navigator.clipboard.writeText) ? navigator.clipboard.writeText(t.value) : document.execCommand('copy');
  $('#codeNote').textContent = 'コピーしました。';
};
$('#load').onclick = () => {
  if (importCode($('#codeIn').value)) {
    $('#codeNote').textContent = '読み込みました。画面を更新します。';
    setTimeout(() => location.reload(), 600);
  } else $('#codeNote').textContent = importMessage || READ_ERROR;
};

/* ============================================================
 * 13. はじめの画面: 今日のスタンプがもうあれば終了画面、なければ1問目
 * ============================================================ */
P.days[key]?.completed ? showFinish(P.days[key].score) : render();
