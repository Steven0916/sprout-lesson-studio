/* 保存當前教案、我的範本庫 */
// 範本教案複製或套用時，拿掉「範本」身分與標籤，變成一般教案
const asPlain = p => { const q = { ...p }; delete q.tplName; q.tags = String(q.tags || '').split(/[,，、]/).map(t => t.trim()).filter(t => t && t !== '範本').join(', '); return q; };
const keepMine = () => ({ intern: d.intern, cls: d.cls, date: d.date });

// 我的範本
const loadTemplates = async () => {
  $('terr').textContent = '';
  $('tlist').textContent = '載入中…';
  try {
    const { templates } = await ajax('/api/templates');
    $('tlist').innerHTML = templates.length ? templates.map(t =>
      '<div class="prow"><span><b>' + esc(t.name) + '</b><small>' + fmt(t.created_at) + '</small></span><button data-use="' + t.id + '">套用</button>' + (t.plan_id ? '<button data-tedit="' + t.plan_id + '">編輯</button>' : '') + '<button data-tdel="' + t.id + '">刪除</button></div>'
    ).join('') : '<p class="note">還沒有範本。把常用的教案存成範本吧！</p>';
  } catch { $('tlist').textContent = '讀取失敗，請稍後再試。'; }
};
$('tplbtn').onclick = () => {
  if (!me) { $('status').textContent = '請先登入，才能使用「我的範本」'; showAuth(); return; }
  $('tname').value = d.name || d.theme || '';
  $('tpl').showModal();
  loadTemplates();
};
$('tclose').onclick = () => $('tpl').close();
$('tform').onsubmit = async e => {
  e.preventDefault();
  try {
    await ajax('/api/templates', 'POST', { name: $('tname').value, data: { ...d, photos: [], intern: '', date: '' } });
    $('tname').value = ''; loadTemplates();
    $('status').textContent = '已存成範本，並加入「我的教案」✓（可從那裡點進去編輯）';
  } catch (err) { $('terr').textContent = err.message; }
};
$('tlist').onclick = async e => {
  const { use, tdel, tedit } = e.target.dataset;
  if (tedit) { $('tpl').close(); openPlan(tedit); return; }
  if (tdel && confirm('確定刪除這個範本？')) {
    try { await ajax('/api/templates/' + tdel, 'DELETE'); loadTemplates(); } catch { $('terr').textContent = '刪除失敗'; }
  }
  if (use) {
    try {
      const t = await ajax('/api/templates/' + use);
      const plan = withExt({ ...blank(), ...asPlain(t.data), photos: [], ...keepMine() });
      $('tpl').close();
      const go = () => { replace(plan); $('status').textContent = '已套用範本「' + t.name + '」'; };
      if (JSON.stringify(d) === JSON.stringify({ ...blank(), ...keepMine() })) go();
      else ask('套用範本？', '目前的內容將被範本取代（可從「版本紀錄」還原）。', '套用範本', go);
    } catch { $('terr').textContent = '套用失敗'; }
  }
};

// 保存當前教案：立即存到雲端並收進「我的教案」；每按一次都更新同一份並留一個版本
let pendingSave = false;
const hhmm = () => new Date().toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' });
async function saveNow() {
  if (JSON.stringify(d) === JSON.stringify(blank())) { $('status').textContent = '還沒有內容可以保存'; return; }
  if (!me) {
    pendingSave = true;
    $('status').textContent = '請先登入，教案才會保存到你的帳號';
    showAuth();
    return;
  }
  const btn = $('savebtn');
  btn.disabled = true;
  $('status').textContent = '保存中…';
  try {
    clearTimeout(timer);
    while (syncing) await new Promise(r => setTimeout(r, 150));
    const unchanged = planId && !dirty && JSON.stringify(d) === lastSnap;
    if (!unchanged) { forceSnap = true; await flush(); }
    if (dirty || !planId) throw new Error('not saved');
    // 若這份教案還沒歸屬任何人（例如登入前建立），保存時已一併歸到本帳號
    $('status').textContent = '已保存到「我的教案」✓ ' + hhmm();
    btn.textContent = '✓　已保存';
    setTimeout(() => btn.textContent = '💾　保存當前教案', 2000);
  } catch {
    $('status').textContent = '保存失敗，內容仍留在本機，請稍後再按一次';
  } finally {
    forceSnap = false;
    btn.disabled = false;
  }
}
$('savebtn').onclick = saveNow;
addEventListener('beforeunload', e => { if (dirty || syncing) { e.preventDefault(); e.returnValue = ''; } });

// 點選小視窗外的空白處即可關閉（復原碼視窗只顯示一次，不開放，避免誤關）
document.querySelectorAll('dialog').forEach(dlg => {
  if (dlg.id === 'rc') return;
  let downOutside = false;
  const outside = e => {
    const r = dlg.getBoundingClientRect();
    return e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  dlg.addEventListener('mousedown', e => { downOutside = outside(e); });
  dlg.addEventListener('click', e => { if (downOutside && outside(e)) dlg.close(); downOutside = false; });
});
