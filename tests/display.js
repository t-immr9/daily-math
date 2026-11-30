// 表示(KaTeX)の検査。node tests/run.js から呼ばれる
//  1. 3科目の全問題について、問題文・正解・選択肢を KaTeX で表示して、エラーが1つもないこと(throwOnError: true)
//  2. 数学I・Aの表示に、KaTeX に直されずに残った「式のための書き方」(^{ ² / √ など)がそのまま出ていないこと
//  3. 数学IIは、全問題の表示(問題文・正解・解説)が、段階2のときと文字どおり同じであること
//  4. 教科書の形になっていること(不等号は ≦ ≧、点の名前は立体、∠ △ ° など)
'use strict';
const fs = require('fs'), path = require('path');
const { ROOT, SUBJECTS, load, counter } = require('./lib');
const katex = require(path.join(ROOT, 'core', 'katex', 'katex.min.js'));
const J = JSON.stringify;
const BASE = [2026, 10, 16];
// KaTeX の HTML から、画面に見える文字だけを取り出す(読み上げ用の MathML と、もとの式の控えは除く)
const visible = html => html.replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '').replace(/<[^>]+>/g, '');

// ---- 1・2. 全問題が KaTeX で表示できるか、式の書き方が残っていないか ----
function render(id) {
  const c = counter(id + ' 表示(KaTeX)');
  const app = load(id, { date: BASE, katex });
  const Q = app.json('Q.map(q=>({q:q.q,x:q.x,i:q.i||"",ch:q.ch||[]}))');
  const counted = new RegExp('\\d+(?=' + app.json('COUNTERS').join('|') + ')|(?<=第)\\d+', 'g');   // 数え方の数字・「第1」の数字(ふつうの文字で出すのが正しい)
  let shown = 0;
  Q.forEach(q => [['問題文', q.q, 'questionHTML'], ['正解', q.x, 'answerHTML'], ...(q.i ? [['指示', q.i, 'instructionHTML']] : []), ...q.ch.map(s => ['選択肢', s, 'choiceHTML'])].forEach(([kind, s, fn]) => {
    shown++;
    // 式の部分を1つずつ、エラーを止めない設定(throwOnError: true)で KaTeX にかける
    const ps = app.json(`parts(${J(s)})`), pure = !ps.some(p => p[0] === 'text');
    const maths = pure ? [s] : ps.filter(p => p[0] === 'math').map(p => p[1]);
    let err = '';
    for (const m of maths) { try { katex.renderToString('\\displaystyle ' + app.run(`tex(${J(m)})`), { throwOnError: true }); } catch (e) { err = m + ' → ' + e.message; } }
    c.ok(`KaTeX でエラーにならない(${kind}): ${s}`, !err, err);
    // アプリが実際に画面に出す HTML
    const html = app.run(`${fn}(${J(s)})`);
    c.ok(`KaTeX の表示になっている(${kind}): ${s}`, !/class="math"|katex-error/.test(html) && (maths.length === 0 || /class="katex"/.test(html)), html.slice(0, 80));
    // 式のための書き方が、そのまま画面に出ていない
    const texts = ps.filter(p => p[0] === 'text').map(p => p[1]).join('|').replace(counted, '');
    const left = (pure ? '' : texts).match(/[\^{}²√\/_\\A-Za-z0-9＝＋−＜＞≦≧±∠△°′₀-₉]/) || visible(html).match(/[\^{}²\/_\\₀-₉]|√\{/);
    c.ok(`式の書き方が残っていない(${kind}): ${s}`, !left, left && ('残った文字「' + left[0] + '」 画面の文字: ' + visible(html)));
  }));
  c.note = `問題文・正解・指示・選択肢 ${shown} 個`;
  return c;
}

// ---- 3. 数学IIは段階2のときと同じ表示か ----
function suu2Same() {
  const c = counter('suu2 表示が段階2と同じ');
  const G = JSON.parse(fs.readFileSync(path.join(__dirname, 'display', 'suu2-stage2.json'), 'utf8'));
  const app = load('suu2', { date: BASE, katex });
  const ids = app.json('Q.map(q=>q.id)');
  // 記録のあとに足した問題(3学期の微分法と積分法)は、記録の問題の後ろに並ぶ。記録の問題は1問も減らない・並びも変わらない
  c.ok('記録の問題がすべて、同じ並びで先頭にある(足した問題は後ろ)', ids.length >= G.length && G.every((g, i) => ids[i] === g.id), `新 ${ids.length} / 記録 ${G.length}`);
  G.forEach(g => {
    const i = ids.indexOf(g.id);
    c.ok('問題文の表示が同じ: ' + g.id, i >= 0 && app.run(`questionHTML(Q[${i}].q)`) === g.question);
    c.ok('正解の表示が同じ: ' + g.id, i >= 0 && app.run(`answerHTML(Q[${i}].x)`) === g.answer);
    c.ok('解説の表示が同じ: ' + g.id, i >= 0 && J(app.json(`SUBJECT.explain(Q[${i}]).map(lineHTML)`)) === J(g.explain));
  });
  // 指示の文: 式のない文は今までどおりの文字だけ。式のある文(表示が変わったもの)は、記録した新しい表示と同じ
  const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'display', 'suu2-instructions.json'), 'utf8'));
  // 記録した問題(段階2の問題)の指示だけを比べる。あとから足した問題の指示は、render() の検査(KaTeX でエラーにならない等)で確かめる
  const all = [...new Set(app.json(`Q.slice(0,${G.length}).map(q=>q.i||"")`))].filter(Boolean);
  const esc = s => s.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[x]));
  all.forEach(s => {
    const html = app.run(`instructionHTML(${J(s)})`), rec = C.find(x => x.instruction === s);
    if (rec) c.ok('指示の表示が、記録した新しい表示と同じ: ' + s, html === rec.html);
    else c.ok('指示の表示が今までと同じ(文字だけ): ' + s, html === esc(s), html);
  });
  c.ok('表示が変わった指示は、記録にあるものだけ', C.every(x => all.includes(x.instruction)));
  return c;
}

// ---- 4. 教科書の形(記号の直し方) ----
function symbols() {
  const c = counter('表示の約束(記号)');
  const app = load('suuA', { date: BASE, katex });
  const tex = s => app.run(`tex(${J(s)})`);
  const cases = [
    ['不等号は ≦ ≧(≤ ≥ にしない)', '−2≦x≦4', '-2\\leqq x\\leqq 4'], ['≧', 'x≧2', 'x\\geqq 2'], ['≥ と書いても ≧', 'x≥2', 'x\\geqq 2'], ['＞', 'd＞8', 'd>8'],
    ['± はそのまま', '1±√2', '1\\pm \\sqrt{2}'], ['分数は縦・√ は根号の中まで', '(−1±√5)/2', '\\frac{-1\\pm \\sqrt{5}}{2}'],
    ['解の公式', 'x＝(−b±√{□})/2a', 'x=\\frac{-b\\pm \\sqrt{\\square }}{2a}'], ['指数は上付き', 'x²−5x＋6＝0', 'x^{2}-5x+6=0'],
    ['∠ と °、点の名前は立体', '∠ACB＝50°', '\\angle \\mathrm{ACB}=50^{\\circ}'], ['△', '△ABC', '\\triangle \\mathrm{ABC}'],
    ['相似 ∽', '△ABC∽△DEF', '\\triangle \\mathrm{ABC}\\backsim \\triangle \\mathrm{DEF}'], ['平行 ∥', 'AB∥CD', '\\mathrm{AB}\\parallel \\mathrm{CD}'], ['垂直 ⊥', 'AB⊥CD', '\\mathrm{AB}\\perp \\mathrm{CD}'],
    ['弧(弧の記号を上に)', '⌒AB', '\\overset{\\frown}{\\mathrm{AB}}'], ['積 AB·AC', 'AB·AC＝AD·AE', '\\mathrm{AB}\\cdot \\mathrm{AC}=\\mathrm{AD}\\cdot \\mathrm{AE}'],
    ['O′', 'OO′＝5', "\\mathrm{OO}'=5"], ['直線 ℓ', 'ℓ', '\\ell '], ['平均 x̄', 'x̄＝5', '\\bar{x}=5'], ['s²', 's²＝4', 's^{2}=4'],
    ['四分位数 Q₁(量の記号は斜体)', 'Q₁＝10', 'Q_{1}=10'], ['比', '1：2', '1:2'], ['小数', '0.25', '0.25'],
  ];
  cases.forEach(([name, s, want]) => {
    const got = tex(s);
    let err = ''; try { katex.renderToString(got, { throwOnError: true }); } catch (e) { err = e.message; }
    c.ok(`${name}: ${s}`, got === want && !err, `できた形 ${got} / 決めた形 ${want} ${err}`);
  });
  // 日本語まじりの文は「文」と「式」に分かれ、日本語はふつうの文字のまま
  const parts = s => app.json(`parts(${J(s)})`);
  const split = [
    ['∠ACB＝50° のとき，∠BAT', [['math', '∠ACB＝50°'], ['text', ' のとき，'], ['math', '∠BAT']]],
    ['2以外のすべての実数', [['math', '2'], ['text', '以外のすべての実数']]], ['解なし', [['text', '解なし']]],
    ['x＜1，3＜x', [['math', 'x＜1'], ['text', '，'], ['math', '3＜x']]],
    ['(頂点の数)−(辺の数)＋(面の数)', [['text', '(頂点の数)'], ['math', '−'], ['text', '(辺の数)'], ['math', '＋'], ['text', '(面の数)']]],
    ['線分ABを1：2に内分する点Cの作図', [['text', '線分'], ['math', 'AB'], ['text', 'を'], ['math', '1：2'], ['text', 'に内分する点'], ['math', 'C'], ['text', 'の作図']]],
    ['x：1，3 ／ y：2，6', [['math', 'x'], ['text', '：'], ['math', '1'], ['text', '，'], ['math', '3'], ['text', ' ／ '], ['math', 'y'], ['text', '：'], ['math', '2'], ['text', '，'], ['math', '6']]],
    ['(x−1)(x−3)＞0', [['math', '(x−1)(x−3)＞0']]],
    // 数え方の数字(2つ・2点・3本 …)はふつうの文字。量の数字(半径5、3)は式のまま
    ['半径5と3の2つの円が2点で交わるとき，d の値の範囲', [['text', '半径'], ['math', '5'], ['text', 'と'], ['math', '3'], ['text', 'の2つの円が2点で交わるとき，'], ['math', 'd'], ['text', ' の値の範囲']]],
    ['正四面体の1つの頂点に集まる面の数', [['text', '正四面体の1つの頂点に集まる面の数']]],
    ['2点A，Bから等しい距離にある点の集まり', [['text', '2点'], ['math', 'A'], ['text', '，'], ['math', 'B'], ['text', 'から等しい距離にある点の集まり']]],
    ['△ABCの重心は，どの3本の線の交点か', [['math', '△ABC'], ['text', 'の重心は，どの3本の線の交点か']]],
    ['2直線AB，EG', [['text', '2直線'], ['math', 'AB'], ['text', '，'], ['math', 'EG']]],
    ['点Pを通る2直線が，円とA，B', [['text', '点'], ['math', 'P'], ['text', 'を通る2直線が，円と'], ['math', 'A'], ['text', '，'], ['math', 'B']]],
    ['∠AOBの2辺OA，OBから等しい距離にある点の集まり', [['math', '∠AOB'], ['text', 'の2辺'], ['math', 'OA'], ['text', '，'], ['math', 'OB'], ['text', 'から等しい距離にある点の集まり']]],
    ['第1四分位数を求めなさい', [['text', '第1四分位数を求めなさい']]], ['第3四分位数を求めなさい', [['text', '第3四分位数を求めなさい']]],
    ['Q₁＝10，Q₃＝20', [['math', 'Q₁＝10'], ['text', '，'], ['math', 'Q₃＝20']]],
    ['2組の辺', [['text', '2組の辺']]], ['何個ありますか', [['text', '何個ありますか']]], ['12個', [['text', '12個']]], ['3通り', [['text', '3通り']]], ['2回', [['text', '2回']]],
    ['2次方程式を解きなさい(解が2つのときは「，」で区切る)', [['text', '2次方程式を解きなさい(解が2つのときは「，」で区切る)']]],
    ['度数が上の順のとき、3番目の階級までの累積度数を求めなさい', [['text', '度数が上の順のとき、3番目の階級までの累積度数を求めなさい']]],
    ['PA＝3，PB＝4，PC＝2', [['math', 'PA＝3'], ['text', '，'], ['math', 'PB＝4'], ['text', '，'], ['math', 'PC＝2']]],
    ['2，4，6，8', [['math', '2'], ['text', '，'], ['math', '4'], ['text', '，'], ['math', '6'], ['text', '，'], ['math', '8']]],
    ['10以上20未満', [['math', '10'], ['text', '以上'], ['math', '20'], ['text', '未満']]], ['x＝2', [['math', 'x＝2']]],
    // 指示の文
    ['x の値を求めなさい', [['math', 'x'], ['text', ' の値を求めなさい']]],
    ['sin θ と cos θ を使って表しなさい', [['math', 'sin θ'], ['text', ' と '], ['math', 'cos θ'], ['text', ' を使って表しなさい']]],
  ];
  // 数え方の数字は KaTeX にならず、量の数字は KaTeX になる(画面に出す HTML で確かめる)
  const htmlOf = s => app.run(`questionHTML(${J(s)})`);
  const h1 = htmlOf('半径5と3の2つの円が2点で交わるとき');
  c.ok('数え方の数字は KaTeX になっていない(2つ・2点)', h1.includes('の2つの円が2点で交わるとき') && (h1.match(/class="katex"/g) || []).length === 2, h1.replace(/<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, '').slice(0, 200));
  c.ok('式のない指示は文字だけ(span も付けない)', app.run(`instructionHTML('正しいものを1つ選び、記号を入力しなさい')`) === '正しいものを1つ選び、記号を入力しなさい');
  c.ok('式のある指示は、式だけ KaTeX', /^<span class="mixed"><span class="katex">.*<\/span> の値を求めなさい<\/span>$/.test(app.run(`instructionHTML('x の値を求めなさい')`)));
  // 大文字: 図形の科目(数学A)は点の名前で立体、ほかの科目は量の記号で斜体
  const s1 = load('suu1', { date: BASE, katex });
  c.ok('数学Iの判別式 D は斜体', s1.run(`tex('D')`) === 'D' && s1.run(`tex('Q₁＝10')`) === 'Q_{1}=10');
  // 数学I の三角比(3学期): 三角形・辺・∠ の後ろの頂点は図形の名前で立体、sin A の A と a＝4，A＝30° の A は角の大きさで斜体
  [['△ABC', '\\triangle \\mathrm{ABC}'], ['∠C＝90°', '\\angle \\mathrm{C}=90^{\\circ}'], ['BC＝5', '\\mathrm{BC}=5'], ['sin A＝BC/AB', '\\sin A=\\frac{\\mathrm{BC}}{\\mathrm{AB}}'],
    ['A＝30°', 'A=30^{\\circ}'], ['2R＝8', '2R=8'], ['cos²A', '\\cos ^{2}A']].forEach(([s, want]) =>
    c.ok('数学Iの三角比の表示: ' + s, s1.run(`tex(${J(s)})`) === want, s1.run(`tex(${J(s)})`)));
  // 数学II 微分法と積分法(3学期): ∫ の上端・下端、lim の h→0、[F(x)]ₐᵇ、d/dx、f′(x)
  const s2 = load('suu2', { date: BASE, katex });
  [['定積分', '∫_{1}^{3}(2x＋1)dx', '\\int _{1}^{3}(2x+1)dx'], ['不定積分', '∫3x^{2}dx', '\\int 3x^{2}dx'], ['極限値', 'lim_{h→0}(5＋3h)', '\\lim _{h\\to 0}(5+3h)'],
    ['[F(x)] の上端・下端', '[x^{3}/3＋x]_{0}^{3}', '\\left[\\frac{x^{3}}{3}+x\\right]_{0}^{3}'], ['d/dx', 'd/dx∫_{1}^{x}(t^{2}＋3t)dt', '\\frac{d}{dx}\\int _{1}^{x}(t^{2}+3t)dt'],
    ['f′(x)', 'f′(2)＝4', "f'(2)=4"], ['≠', 'h≠0', 'h\\neq 0']].forEach(([name, s, want]) => {
    const got = s2.run(`tex(${J(s)})`); let err = ''; try { katex.renderToString(got, { throwOnError: true }); } catch (e) { err = e.message; }
    c.ok(`数学IIの微分法と積分法の表示(${name}): ${s}`, got === want && !err, `できた形 ${got} / 決めた形 ${want} ${err}`);
  });
  c.ok('lim_{h→0} の → は、文と式に分けても式のまま', J(s2.json(`parts('lim_{h→0}(5＋3h)')`)) === J([['math', 'lim_{h→0}(5＋3h)']]));
  c.ok('下付きのない [3]√ はこれまでどおり累乗根', tex('[3]√{8}') === '\\sqrt[3]{8}');
  c.ok('立方体ABCD−EFGH の「−」は名前のつなぎ', tex('ABCD−EFGH') === '\\mathrm{ABCD}{-}\\mathrm{EFGH}' && tex('AB−CD') === '\\mathrm{AB}{-}\\mathrm{CD}' && tex('a−b') === 'a-b');
  split.forEach(([s, want]) => c.ok('文と式の分け方: ' + s, J(parts(s)) === J(want), J(parts(s))));
  // KaTeX が読めないときは、今までの visual() の表示になる
  const noK = load('suuA', { date: BASE });
  c.ok('KaTeX が読めないときは visual() の表示', noK.run(`questionHTML('x²')`) === noK.run('`<span class="math">${visual("x²")}</span>`'));
  // 入力欄は visual() のまま(KaTeX にしない)
  c.ok('入力欄は visual() のまま', /function draw\(id\) \{[\s\S]{0,160}visual\(v\)/.test(fs.readFileSync(path.join(ROOT, 'core', 'drill.js'), 'utf8')));
  return c;
}

module.exports = ids => [...ids.map(render), ...(ids.includes('suu2') ? [suu2Same()] : []), symbols()];
// 単独でも使える部品(review.html の確認用ではなく、テスト用)
module.exports.visible = visible;
