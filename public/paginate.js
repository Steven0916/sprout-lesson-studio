/* A4 版面與分頁 —— 依「嶺東科技大學幼兒保育系幼兒園教保實習活動課程設計」Word 範本。
   預覽與 Word 匯出共用同一套版面規格與分頁結果，兩邊頁數與換頁位置一致。
   範本規格（twips；1px = 15 twips）：A4、邊界 上下850／左右1020、表格寬9864（欄寬 1871／3061／4932）、
   外框 1.5pt／內線 0.5pt、儲存格左右內距 108、內文 11pt 標楷體、標題 16pt 粗體；
   各列最小高度：基本資料 482×3、主題／名稱 539、六大領域 737、課程目標 964、表頭 454、活動過程 4819、省思 2662；
   照片頁：表頭 482、兩列 6917／6434。行高固定 13.5pt（exact），讓兩邊能算出相同的行數。 */
const px = t => Math.round(t / 15 * 100) / 100;
const TWH = { info: 482, pair: 539, dom: 737, goals: 964, head: 454, proc: 4819, refl: 2662, phHead: 482, ph1: 6917, ph2: 6434 };
const COLS = [1871, 3061, 4932];
const LINE_TW = 270;                       // 13.5pt 固定行高
const PG = { W: 794, H: 1123, PADY: 57, PADX: 68, BUDGET: 960, TITLE_H: 33.33 };
const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

const cleanText = t => String(t ?? '').replace(/\r/g, '').replace(/\n+$/, '');
const zw = t => (t === '' ? '​' : t);                       // 空白仍佔一行，與 Word 的空段落一致
const numbered = /^\s*(\d+\s*[.、．)）]|[(（][一二三四五六七八九十\d]+[)）]|[一二三四五六七八九十]+\s*[、.．])/;
const lineParas = (t, k = 'p') => cleanText(t).split('\n').map(x => ({ k, t: x }));

// 段落間距（twips）：標題 前60後40（第一個前40）；項目 前20後40，每段最後一項後120；一般段落 0
function paraSpec(list) {
  return list.map((p, i) => {
    if (p.k === 'h') return { before: i === 0 ? 40 : 60, after: 40 };
    if (p.k === 'i') { const nx = list[i + 1]; return { before: p.gs && i > 0 ? 60 : 20, after: (!nx || nx.k === 'h') ? 120 : 40 }; }
    return { before: 0, after: 0 };
  });
}
const parasHtml = list => { const sp = paraSpec(list); return list.map((p, i) => '<div class="pp" style="padding:' + px(sp[i].before) + 'px 0 ' + px(sp[i].after) + 'px">' + esc(zw(p.t)) + '</div>').join(''); };

// 活動過程：每個活動階段 → 左側「一.名稱（時間）」＋編號項目；右側對應的學習指標
function procBlocks(dd) {
  return dd.stages.map((s, i) => {
    const num = (CN[i] || String(i + 1));
    const time = String(s.time ?? '').trim();
    let n = 0;
    const items = cleanText(s.body).split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ k: 'i', t: numbered.test(t) ? t : (++n) + '.' + t }));
    const ind = cleanText(s.ind).split('\n').map(x => x.trim()).filter(Boolean);
    return {
      left: [{ k: 'h', t: num + '.' + (cleanText(s.name) || '活動') + (time !== '' ? '（' + time + ' 分鐘）' : '') }, ...items],
      right: ind.map((t, j) => ({ k: 'i', t, gs: j === 0 })),   // gs：該階段的第一條，與前一階段之間留間距
    };
  });
}
const domainLines = dd => { const f = k => (dd.domains.includes(k) ? '■' : '□') + k + '領域'; return [domains.slice(0, 4).map(f).join('  '), domains.slice(4).map(f).join('  ')]; };

function rowsModel(dd) {
  return [
    { t: 'info' },
    { t: 'pair', label: '主題/議題', text: cleanText(dd.theme) },
    { t: 'pair', label: '活動名稱', text: cleanText(dd.name) },
    { t: 'dom' },
    { t: 'goals', label: '課程目標', text: cleanText(dd.goals) },
    { t: 'head' },
    { t: 'proc', first: true, blocks: procBlocks(dd) },
    { t: 'refl', head: '試教省思與檢討：', text: cleanText(dd.reflection) },
  ];
}

const HS = t => ' style="height:' + px(t + 13) + 'px"';   // +13 twips：Word 會把框線粗細算進列高，補償後預覽與 Word 的列高一致
function rowHtml(r, dd) {
  switch (r.t) {
    case 'info': return '<tr' + HS(TWH.info) + '><td colspan="2" rowspan="3">' + parasHtml([{ k: 'p', t: '幼兒年齡層／班別：' + dd.age }]) + '</td><td class="vc">' + parasHtml([{ k: 'p', t: '實習生姓名：' + dd.intern }]) + '</td></tr>'
      + '<tr' + HS(TWH.info) + '><td class="vc">' + parasHtml([{ k: 'p', t: '試教班級：' + dd.cls }]) + '</td></tr>'
      + '<tr' + HS(TWH.info) + '><td class="vc">' + parasHtml([{ k: 'p', t: '試教日期：' + roc(dd.date) }]) + '</td></tr>';
    case 'pair': return '<tr' + HS(TWH.pair) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: r.label }]) + '</td><td colspan="2" class="vc">' + parasHtml(lineParas(r.text)) + '</td></tr>';
    case 'dom': return '<tr' + HS(TWH.dom) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: '課程六大領域' }]) + '</td><td colspan="2" class="vc">' + parasHtml(domainLines(dd).map(t => ({ k: 'p', t }))) + '</td></tr>';
    case 'goals': return '<tr' + (r.cont ? '' : HS(TWH.goals)) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: r.label }]) + '</td><td colspan="2">' + parasHtml(lineParas(r.text)) + '</td></tr>';
    case 'head': return '<tr' + HS(TWH.head) + '><td colspan="2" class="vc hc">' + parasHtml([{ k: 'p', t: '活動過程' }]) + '</td><td class="vc hc">' + parasHtml([{ k: 'p', t: '學習指標' }]) + '</td></tr>';
    case 'proc': return '<tr' + (r.first ? HS(TWH.proc) : '') + '><td colspan="2" class="tnr">' + parasHtml(r.blocks.flatMap(b => b.left)) + '</td><td class="tnr">' + parasHtml(r.blocks.flatMap(b => b.right)) + '</td></tr>';
    case 'refl': return '<tr' + (r.head ? HS(TWH.refl) : '') + '><td colspan="3">' + parasHtml([...(r.head ? [{ k: 'p', t: r.head }] : []), ...lineParas(r.text)]) + '</td></tr>';
  }
  return '';
}
const colgroup = ws => '<colgroup>' + ws.map(w => '<col style="width:' + px(w) + 'px">').join('') + '</colgroup>';
const tableHtml = (rows, dd) => '<table class="pt">' + colgroup(COLS) + '<tbody>' + rows.map(r => rowHtml(r, dd)).join('') + '</tbody></table>';

let measureBox;
function measureRow(r, dd) {
  if (!measureBox) { measureBox = document.createElement('div'); measureBox.className = 'pmeasure'; measureBox.setAttribute('aria-hidden', 'true'); document.body.append(measureBox); }
  measureBox.innerHTML = tableHtml([r], dd);
  return measureBox.firstChild.getBoundingClientRect().height;
}

// ---- 切分：把放不下的一列拆成「本頁」與「下一頁」兩段 ----
const cutText = (t, n) => [t.slice(0, n).replace(/\n+$/, ''), t.slice(n).replace(/^\n+/, '')];
function textParts(r, k) {            // goals / refl：依字數切
  const [t1, t2] = cutText(r.text, k);
  if (!t2) return null;
  return r.t === 'goals' ? [{ ...r, text: t1 }, { ...r, label: '（續）', text: t2, cont: true }] : [{ ...r, text: t1 }, { ...r, head: '', text: t2 }];
}
function fitText(r, remain, dd) {
  const N = r.text.length;
  if (N < 2) return null;
  let lo = 0, hi = N - 1, best = null;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2), parts = textParts(r, mid);
    if (parts && measureRow(parts[0], dd) <= remain) { lo = mid; best = parts; } else hi = mid - 1;
  }
  return best;
}
// 活動過程：先放整個階段，再在下一個階段內依段落（必要時依字數）切開；右側學習指標按比例跟著切
function fitProc(r, remain, dd) {
  const B = r.blocks;
  let n = 0;
  for (let i = 1; i <= B.length; i++) { if (measureRow({ ...r, blocks: B.slice(0, i) }, dd) <= remain) n = i; else break; }
  if (n >= B.length) return null;
  const X = B[n], L = X.left, R = X.right, whole = B.slice(0, n);
  const rcut = k => (L.length ? Math.round(R.length * k / L.length) : 0);
  const withK = (k, extra) => ({ ...r, blocks: [...whole, { left: [...L.slice(0, k), ...(extra ? [extra] : [])], right: R.slice(0, rcut(k + (extra ? 0.5 : 0))) }] });
  let lo = 0, hi = L.length - 1;                         // 最多放到 L.length-1 段（整段放得下就不會進到這裡）
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (measureRow(withK(mid), dd) <= remain) lo = mid; else hi = mid - 1; }
  let k = lo, extra = null, rest = null;
  const para = L[k];
  if (para && para.k !== 'h' && para.t.length > 24) {   // 把下一段切一半放進來（長段落也能跨頁）
    let a = 0, b = para.t.length - 1;
    while (a < b) { const m = Math.ceil((a + b) / 2); if (measureRow(withK(k, { ...para, t: para.t.slice(0, m) }), dd) <= remain) a = m; else b = m - 1; }
    if (a >= 12) { extra = { ...para, t: para.t.slice(0, a) }; rest = { ...para, t: para.t.slice(a) }; }
  }
  if (!extra && k === 1 && L[0].k === 'h') k = 0;       // 標題不單獨留在頁尾
  if (!whole.length && k === 0 && !extra) return null;
  const first = extra ? withK(k, extra) : withK(k);
  const m = rcut(k + (extra ? 0.5 : 0));
  const restLeft = [...(rest ? [rest] : []), ...L.slice(extra ? k + 1 : k)];
  const restBlocks = [{ left: restLeft, right: R.slice(m) }, ...B.slice(n + 1)].filter(b => b.left.length || b.right.length);
  if (!restBlocks.length) return null;
  return [first, { ...r, first: false, blocks: restBlocks }];
}
const splittable = r => r.t === 'goals' || r.t === 'refl' || r.t === 'proc';
const fitRow = (r, remain, dd) => (r.t === 'proc' ? fitProc(r, remain, dd) : fitText(r, remain, dd));

// 回傳每頁的列清單（最後一頁固定是照片頁，以 {photos:true} 標示）
function paginate(dd) {
  const queue = rowsModel(dd), pages = [];
  let cur = [], used = PG.TITLE_H, guard = 0;
  const newPage = () => { pages.push(cur); cur = []; used = 0; };
  while (queue.length && guard++ < 800) {
    const r = queue.shift(), h = measureRow(r, dd);
    if (r.t === 'head' && cur.length && used + h + 90 > PG.BUDGET) { newPage(); queue.unshift(r); continue; }   // 表頭不單獨留在頁尾
    if (used + h <= PG.BUDGET) { cur.push(r); used += h; continue; }
    const parts = splittable(r) ? fitRow(r, PG.BUDGET - used, dd) : null;
    if (parts) { cur.push(parts[0]); queue.unshift(parts[1]); newPage(); continue; }
    if (!cur.length) { cur.push(r); used += h; continue; }   // 空白頁仍放不下（極端情況）：強制放入
    newPage(); queue.unshift(r);
  }
  if (cur.length) pages.push(cur);
  pages.push({ photos: true });
  return pages;
}

// ---- 照片頁（範本：表頭 + 兩列高格，每列 2 張）----
const photoSize = img => { const k = Math.min(310 / img.w, 415 / img.h, 1); return [Math.max(1, Math.round(img.w * k)), Math.max(1, Math.round(img.h * k))]; };
function photosHtml(dd) {
  const cell = j => { const img = dd.photos[j]; if (!img) return '<td class="vc hc"></td>'; const [w, h] = photoSize(img); return '<td class="vc hc"><img alt="活動照片" src="' + esc(img.src) + '" style="width:' + w + 'px;height:' + h + 'px"></td>'; };
  return '<table class="pt">' + colgroup([4932, 4932]) + '<tbody><tr' + HS(TWH.phHead) + '><td colspan="2" class="vc hc">' + parasHtml([{ k: 'p', t: '照片' }]) + '</td></tr>'
    + '<tr' + HS(TWH.ph1) + '>' + cell(0) + cell(1) + '</tr><tr' + HS(TWH.ph2) + '>' + cell(2) + cell(3) + '</tr></tbody></table>';
}

// ---- 預覽 ----
function fitSheets() {
  const tray = document.querySelector('.tray'); if (!tray) return;
  const s = Math.min(1, Math.max(0.3, (tray.clientWidth - 40) / PG.W));
  document.getElementById('paper').style.setProperty('--s', s);
}
function preview() {
  const pages = paginate(d), total = pages.length;
  document.getElementById('paper').innerHTML = pages.map((p, i) => {
    const inner = p.photos ? photosHtml(d) : (i === 0 ? '<h3 class="stitle">' + esc(title) + '</h3>' : '') + tableHtml(p, d);
    return '<div class="sheetwrap"><div class="sheet">' + inner + '</div></div><div class="pno">第 ' + (i + 1) + ' / ' + total + ' 頁</div>';
  }).join('');
  fitSheets();
  const small = document.querySelector('.preview .heading small');
  if (small) small.textContent = 'A4 直式 · 共 ' + total + ' 頁';
}
if (window.ResizeObserver && document.querySelector('.tray')) new ResizeObserver(fitSheets).observe(document.querySelector('.tray'));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (typeof d !== 'undefined') preview(); });
