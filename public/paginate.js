/* A4 分頁：預覽與 Word 匯出共用同一套分頁結果，兩邊頁數與換頁位置一致。
   版面規格（與 Word 匯出相同）：A4 794×1123px、邊界 上下1.5cm／左右1.8cm → 內容區 658×1009px；
   內文 12pt、行高固定 15pt（=20px），所以每頁能放幾行是確定的，不受字型度量差異影響。
   預留約 7% 的安全高度，避免不同電腦的換行差異讓 Word 多出一個空白頁。 */
const PG = { W: 794, H: 1123, PADY: 57, PADX: 68, BUDGET: 960, TITLE_H: 28, COLS: [24, 39, 37] };

const cleanText = t => String(t ?? '').replace(/\r/g, '').replace(/\n+$/, '');
const zw = t => (t === '' ? '​' : t);   // 空白儲存格仍佔一行，與 Word 的空段落一致

// 教案內容 → 表格列（info 為 3 列合併的基本資料，不拆分）
function rowsModel(dd) {
  return [
    { t: 'info' },
    { t: 'pair', label: '主題/議題', text: cleanText(dd.theme) },
    { t: 'pair', label: '活動名稱', text: cleanText(dd.name) },
    { t: 'pair', label: '課程六大領域', text: domains.map(k => (dd.domains.includes(k) ? '■' : '□') + k + '領域').join(' ') },
    { t: 'pair', label: '課程目標', text: cleanText(dd.goals) },
    { t: 'head' },
    ...dd.stages.map(s => ({ t: 'stage', a: cleanText(stageText(s)), b: cleanText(s.ind) })),
    { t: 'refl', head: '試教省思與檢討：', text: cleanText(dd.reflection) },
  ];
}

function rowHtml(r, dd) {
  switch (r.t) {
    case 'info': return '<tr><td colspan="2" rowspan="3">' + esc('幼兒年齡層／班別：' + dd.age) + '</td><td>' + esc('實習生姓名：' + dd.intern) + '</td></tr><tr><td>' + esc('試教班級：' + dd.cls) + '</td></tr><tr><td>' + esc('試教日期：' + roc(dd.date)) + '</td></tr>';
    case 'pair': return '<tr><td>' + esc(zw(r.label)) + '</td><td colspan="2">' + esc(zw(r.text)) + '</td></tr>';
    case 'head': return '<tr class="center"><td colspan="2">活動過程</td><td>學習指標</td></tr>';
    case 'stage': return '<tr><td colspan="2">' + esc(zw(r.a)) + '</td><td>' + esc(zw(r.b)) + '</td></tr>';
    case 'refl': return '<tr' + (r.head ? ' class="refl"' : '') + '><td colspan="3">' + esc(zw((r.head ? r.head + '\n' : '') + r.text)) + '</td></tr>';
  }
  return '';
}
const tableHtml = (rows, dd) => '<table class="pt"><colgroup>' + PG.COLS.map(w => '<col style="width:' + w + '%">').join('') + '</colgroup><tbody>' + rows.map(r => rowHtml(r, dd)).join('') + '</tbody></table>';

let measureBox;
function measureRow(r, dd) {
  if (!measureBox) { measureBox = document.createElement('div'); measureBox.className = 'pmeasure'; measureBox.setAttribute('aria-hidden', 'true'); document.body.append(measureBox); }
  measureBox.innerHTML = tableHtml([r], dd);
  return measureBox.firstChild.getBoundingClientRect().height;
}

// 把一列依比例 k/N 切成「本頁」與「下一頁」兩段；無法切則回傳 null
function splitRow(r, k, N) {
  const cutText = (t, n) => [t.slice(0, n).replace(/\n+$/, ''), t.slice(n).replace(/^\n+/, '')];
  if (r.t === 'pair' || r.t === 'refl') {
    const [t1, t2] = cutText(r.text, k);
    if (!t2) return null;
    return r.t === 'pair' ? [{ ...r, text: t1 }, { ...r, label: '（續）', text: t2 }] : [{ ...r, text: t1 }, { ...r, head: '', text: t2 }];
  }
  if (r.t === 'stage') {
    const [a1, a2] = cutText(r.a, Math.round(r.a.length * k / N));
    const lines = r.b ? r.b.split('\n') : [], m = Math.round(lines.length * k / N);
    const b1 = lines.slice(0, m).join('\n'), b2 = lines.slice(m).join('\n');
    if (!a2 && !b2) return null;
    return [{ ...r, a: a1, b: b1 }, { ...r, a: a2, b: b2 }];
  }
  return null;
}
const splitBase = r => (r.t === 'stage' ? r.a.length : r.t === 'pair' || r.t === 'refl' ? r.text.length : 0);

// 在剩餘高度內，盡量多放內容（二分搜尋最大可放入的字數）
function fitSplit(r, remain, dd) {
  const N = splitBase(r);
  if (N < 2) return null;
  let lo = 0, hi = N - 1, best = null;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2), parts = splitRow(r, mid, N);
    if (parts && measureRow(parts[0], dd) <= remain) { lo = mid; best = parts; } else hi = mid - 1;
  }
  return best;
}

// 回傳每頁的列清單（最後一頁固定是照片頁，以 {photos:true} 標示）
function paginate(dd) {
  const queue = rowsModel(dd), pages = [];
  let cur = [], used = PG.TITLE_H, guard = 0;
  const newPage = () => { pages.push(cur); cur = []; used = 0; };
  while (queue.length && guard++ < 500) {
    const r = queue.shift(), h = measureRow(r, dd);
    if (r.t === 'head' && used + h + 60 > PG.BUDGET && cur.length) { newPage(); queue.unshift(r); continue; }   // 標題列不單獨留在頁尾
    if (used + h <= PG.BUDGET) { cur.push(r); used += h; continue; }
    const parts = fitSplit(r, PG.BUDGET - used, dd);
    if (parts) { cur.push(parts[0]); queue.unshift(parts[1]); newPage(); continue; }
    if (!cur.length) { cur.push(r); used += h; continue; }   // 空白頁仍放不下（極端情況）：強制放入
    newPage(); queue.unshift(r);
  }
  if (cur.length) pages.push(cur);
  pages.push({ photos: true });
  return pages;
}

// ---- 預覽 ----
const photoSize = img => { const k = Math.min(300 / img.w, 202 / img.h, 1); return [Math.max(1, Math.round(img.w * k)), Math.max(1, Math.round(img.h * k))]; };
function photosHtml(dd) {
  const cell = j => { const img = dd.photos[j]; if (!img) return '<td class="center"></td>'; const [w, h] = photoSize(img); return '<td class="center"><img alt="活動照片" src="' + esc(img.src) + '" style="width:' + w + 'px;height:' + h + 'px"></td>'; };
  return '<table class="pt"><colgroup><col style="width:50%"><col style="width:50%"></colgroup><tbody><tr class="center"><td colspan="2">照片</td></tr>' + [0, 2].map(i => '<tr class="phrow">' + cell(i) + cell(i + 1) + '</tr>').join('') + '</tbody></table>';
}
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
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (typeof d !== "undefined") preview(); });
