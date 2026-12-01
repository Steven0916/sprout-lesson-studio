/* 建立副本、我的範本庫 */
// 範本教案複製或套用時，拿掉「範本」身分與標籤，變成一般教案
const asPlain = p => { const q = { ...p }; delete q.tplName; q.tags = String(q.tags || '').split(/[,，、]/).map(t => t.trim()).filter(t => t && t !== '範本').join(', '); return q; };
const keepMine = () => ({ intern: d.intern, cls: d.cls, date: d.date });

// 建立副本：把目前的教案複製成新的一份並切換過去
$('copy').onclick = async () => {
  if (JSON.stringify(d) === JSON.stringify(blank())) { $('status').textContent = '目前是空白教案，沒有東西可複製'; return; }
  $('status').textContent = '複製中…';
  try {
    if (planId && dirty) { clearTimeout(timer); await flush(); }
    const r = await ajax('/api/plans', 'POST', { ...asPlain(d), name: (d.name || d.theme || '未命名教案') + '（副本）' });
    location.href = location.pathname + '?id=' + r.id;
  } catch { $('status').textContent = '複製失敗，請稍後再試'; }
};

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
      const plan = { ...blank(), ...asPlain(t.data), photos: [], ...keepMine() };
      $('tpl').close();
      const go = () => { replace(plan); $('status').textContent = '已套用範本「' + t.name + '」'; };
      if (JSON.stringify(d) === JSON.stringify({ ...blank(), ...keepMine() })) go();
      else ask('套用範本？', '目前的內容將被範本取代（可從「版本紀錄」還原）。', '套用範本', go);
    } catch { $('terr').textContent = '套用失敗'; }
  }
};
