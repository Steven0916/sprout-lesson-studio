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

// 段落間距（twips）：標題 前60後40（第一個前40）；項目 前20後40；右側指標 第一條前40（與左側標題對齊）、其餘前20後40；
// 每個活動階段的最後一段後面多留 GAP_TW（約一行）空白，讓活動與活動之間有明顯間隔。一般段落 0
const GAP_TW = 270;
function paraSpec(list) {
  return list.map((p, i) => {
    const last = i === list.length - 1;
    if (p.k === 'h') return { before: i === 0 ? 40 : 60, after: 40 };
    if (p.k === 'i') return { before: 20, after: last ? GAP_TW : 40 };
    if (p.k === 'r') return { before: i === 0 ? 40 : 20, after: last ? GAP_TW : 40 };
    return { before: 0, after: 0 };
  });
}
const parasHtml = list => { const sp = paraSpec(list); return list.map((p, i) => '<div class="pp" style="padding:' + px(sp[i].before) + 'px 0 ' + px(sp[i].after) + 'px">' + esc(zw(p.t)) + '</div>').join(''); };

// 學習指標依課綱編號排序：領域（身→認→語→社→情→美）→ 學習面向 → 指標序號 → 年齡層；不是課綱編號的自訂文字排在後面、維持原順序
const IND_DOMAINS = '身認語社情美', IND_BANDS = '幼小中大';
function sortInd(lines) {
  const key = t => { const m = /^([身認語社情美])-([幼小中大])-(\d+)-(\d+)-(\d+)/.exec(t); return m ? [IND_DOMAINS.indexOf(m[1]), +m[3], +m[4], +m[5], IND_BANDS.indexOf(m[2])] : null; };
  return [...new Set(lines)].map((t, i) => ({ t, i, k: key(t) })).sort((a, b) => {
    if (a.k && b.k) { for (let j = 0; j < 5; j++) if (a.k[j] !== b.k[j]) return a.k[j] - b.k[j]; return a.i - b.i; }
    return a.k ? -1 : b.k ? 1 : a.i - b.i;
  }).map(x => x.t);
}

// 活動過程：每個活動階段一列。左側「一.名稱（時間）」＋編號項目，右側是該活動對應的學習指標（依序排好），兩邊從同一條水平線開始
function stageRows(dd) {
  return dd.stages.map((s, i) => {
    const num = (CN[i] || String(i + 1));
    const time = String(s.time ?? '').trim();
    let n = 0;
    const items = cleanText(s.body).split('\n').map(x => x.trim()).filter(Boolean).map(t => ({ k: 'i', t: numbered.test(t) ? t : (++n) + '.' + t }));
    const ind = cleanText(s.ind).split('\n').map(x => x.trim()).filter(Boolean);
    return {
      t: 'stage',
      left: [{ k: 'h', t: num + '.' + (cleanText(s.name) || '活動') + (time !== '' ? '（' + time + ' 分鐘）' : '') }, ...items],
      right: sortInd(ind).map(t => ({ k: 'r', t })),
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
    ...stageRows(dd),
    { t: 'fill' },
    { t: 'refl', head: '試教省思與檢討：', text: cleanText(dd.reflection) },
  ];
}

const HS = t => ' style="height:' + px(t + 13) + 'px"';   // +13 twips：Word 會把框線粗細算進列高，補償後預覽與 Word 的列高一致
const isStg = r => r && (r.t === 'stage' || r.t === 'fill');
function rowHtml(r, dd, prev, next) {
  switch (r.t) {
    case 'info': return '<tr' + HS(TWH.info) + '><td colspan="2" rowspan="3">' + parasHtml([{ k: 'p', t: '幼兒年齡層／班別：' + dd.age }]) + '</td><td class="vc">' + parasHtml([{ k: 'p', t: '實習生姓名：' + dd.intern }]) + '</td></tr>'
      + '<tr' + HS(TWH.info) + '><td class="vc">' + parasHtml([{ k: 'p', t: '試教班級：' + dd.cls }]) + '</td></tr>'
      + '<tr' + HS(TWH.info) + '><td class="vc">' + parasHtml([{ k: 'p', t: '試教日期：' + roc(dd.date) }]) + '</td></tr>';
    case 'pair': return '<tr' + HS(TWH.pair) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: r.label }]) + '</td><td colspan="2" class="vc">' + parasHtml(lineParas(r.text)) + '</td></tr>';
    case 'dom': return '<tr' + HS(TWH.dom) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: '課程六大領域' }]) + '</td><td colspan="2" class="vc">' + parasHtml(domainLines(dd).map(t => ({ k: 'p', t }))) + '</td></tr>';
    case 'goals': return '<tr' + (r.cont ? '' : HS(TWH.goals)) + '><td class="vc hc">' + parasHtml([{ k: 'p', t: r.label }]) + '</td><td colspan="2">' + parasHtml(lineParas(r.text)) + '</td></tr>';
    case 'head': return '<tr' + HS(TWH.head) + '><td colspan="2" class="vc hc">' + parasHtml([{ k: 'p', t: '活動過程' }]) + '</td><td class="vc hc">' + parasHtml([{ k: 'p', t: '學習指標' }]) + '</td></tr>';
    case 'stage': return '<tr class="stg' + (isStg(prev) ? ' nt' : '') + (isStg(next) ? ' nb' : '') + '"><td colspan="2" class="tnr">' + parasHtml(r.left) + '</td><td class="tnr">' + parasHtml(r.right) + '</td></tr>';
    case 'fill': return '<tr class="stg nt" style="height:' + r.h + 'px"><td colspan="2"></td><td></td></tr>';
    case 'refl': return '<tr' + (r.head ? HS(TWH.refl) : '') + '><td colspan="3">' + parasHtml([...(r.head ? [{ k: 'p', t: r.head }] : []), ...lineParas(r.text)]) + '</td></tr>';
  }
  return '';
}
const colgroup = ws => '<colgroup>' + ws.map(w => '<col style="width:' + px(w) + 'px">').join('') + '</colgroup>';
const tableHtml = (rows, dd) => '<table class="pt">' + colgroup(COLS) + '<tbody>' + rows.map((r, i) => rowHtml(r, dd, rows[i - 1], rows[i + 1])).join('') + '</tbody></table>';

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
// 活動階段列放不下時：先依段落切，再把長段落依字數切一半；右側指標按比例跟著切
function fitStage(r, remain, dd) {
  const L = r.left, R = r.right;
  const rcut = k => (L.length ? Math.round(R.length * k / L.length) : 0);
  const withK = (k, extra) => ({ ...r, left: [...L.slice(0, k), ...(extra ? [extra] : [])], right: R.slice(0, rcut(k + (extra ? 0.5 : 0))) });
  let lo = 0, hi = L.length - 1;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (measureRow(withK(mid), dd) <= remain) lo = mid; else hi = mid - 1; }
  let k = lo, extra = null, rest = null;
  const para = L[k];
  if (para && para.k !== 'h' && para.t.length > 24) {
    let a = 0, b = para.t.length - 1;
    while (a < b) { const m = Math.ceil((a + b) / 2); if (measureRow(withK(k, { ...para, t: para.t.slice(0, m) }), dd) <= remain) a = m; else b = m - 1; }
    if (a >= 12) { extra = { ...para, t: para.t.slice(0, a) }; rest = { ...para, t: para.t.slice(a) }; }
  }
  if (!extra && k === 1 && L[0].k === 'h') k = 0;       // 標題不單獨留在頁尾
  if (k === 0 && !extra) return null;
  const first = extra ? withK(k, extra) : withK(k);
  const m = rcut(k + (extra ? 0.5 : 0));
  const restLeft = [...(rest ? [rest] : []), ...L.slice(extra ? k + 1 : k)];
  if (!restLeft.length && m >= R.length) return null;
  return [first, { ...r, left: restLeft, right: R.slice(m), cont: true }];
}
const splittable = r => r.t === 'goals' || r.t === 'refl' || r.t === 'stage';
const fitRow = (r, remain, dd) => (r.t === 'stage' ? fitStage(r, remain, dd) : fitText(r, remain, dd));

// 回傳每頁的列清單（最後一頁固定是照片頁，以 {photos:true} 標示）
function paginate(dd) {
  const queue = rowsModel(dd), pages = [];
  let cur = [], used = PG.TITLE_H, guard = 0, procUsed = 0;
  const newPage = () => { pages.push(cur); cur = []; used = 0; };
  while (queue.length && guard++ < 800) {
    const r = queue.shift();
    if (r.t === 'fill') { r.h = Math.max(0, TWH.proc / 15 - procUsed); if (r.h < 20) continue; }   // 活動階段合計不到範本的最小高度時，補一列空白
    const h = r.t === 'fill' ? r.h : measureRow(r, dd);
    if (r.t === 'head' && cur.length && used + h + 90 > PG.BUDGET) { newPage(); queue.unshift(r); continue; }   // 表頭不單獨留在頁尾
    if (used + h <= PG.BUDGET) { cur.push(r); used += h; if (r.t === 'stage') procUsed += h; continue; }
    const parts = splittable(r) ? fitRow(r, PG.BUDGET - used, dd) : null;
    if (parts) { cur.push(parts[0]); if (r.t === 'stage') procUsed += measureRow(parts[0], dd); queue.unshift(parts[1]); newPage(); continue; }
    if (!cur.length) { cur.push(r); used += h; if (r.t === 'stage') procUsed += h; continue; }   // 空白頁仍放不下（極端情況）：強制放入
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
