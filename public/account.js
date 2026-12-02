/* 帳號：第一次輸入即註冊，之後可從帳號找到自己的教案 */
let me = null;
const ajax = async (url, method = 'GET', body) => {
  const r = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status });
  return j;
};
function paintAccount() {
  $('acct').textContent = me ? '👤 ' + me.username : '登入／註冊';
  $('mine').hidden = !me;
  $('logout').hidden = !me;
}
const showAuth = () => { $('aerr').textContent = ''; $('apw').value = ''; $('auth').showModal(); $('aname').focus(); };

$('acct').onclick = () => { if (!me) showAuth(); else $('mine').click(); };
$('acancel').onclick = () => $('auth').close();
$('aform').onsubmit = async e => {
  e.preventDefault();
  $('aerr').textContent = '';
  $('asubmit').disabled = true;
  try {
    const r = await ajax('/api/auth/login', 'POST', { username: $('aname').value, password: $('apw').value });
    me = r.user;
    $('auth').close();
    paintAccount();
    $('status').textContent = r.created ? '歡迎！已為你建立帳號 ✓' : '登入成功 ✓';
    if (r.recoveryCode) showCode(r.recoveryCode);
    else if (r.needsCode) $('status').textContent = '登入成功；建議到「我的教案 → 帳號設定」產生復原碼';
    // 把目前這份教案歸到此帳號底下
    if (planId || JSON.stringify(d) !== JSON.stringify(blank())) sync();
    if (pendingSave) { pendingSave = false; if (!r.recoveryCode) saveNow(); else $('rcok').addEventListener('click', saveNow, { once: true }); }
  } catch (err) {
    $('aerr').textContent = err.message || '登入失敗';
  } finally {
    $('asubmit').disabled = false;
  }
};
$('logout').onclick = async () => {
  try { await ajax('/api/auth/logout', 'POST'); } catch {}
  me = null; paintAccount(); $('status').textContent = '已登出';
};

const fmt = s => new Date(s).toLocaleString('zh-TW', { hour12: false });
let allPlans = [], activeTag = '';
const tagsOf = p => String(p.tags || '').split(/[,，、]/).map(t => t.trim()).filter(Boolean);
function renderPlans() {
  const q = $('psearch').value.trim().toLowerCase();
  const tags = [...new Set(allPlans.flatMap(tagsOf))];
  $('ptags').innerHTML = tags.length ? '標籤：' + tags.map(t => '<button data-tag="' + esc(t) + '"' + (t === activeTag ? ' class="on"' : '') + '>' + esc(t) + '</button>').join('') : '';
  const rows = allPlans.filter(p => (!activeTag || tagsOf(p).includes(activeTag)) && (!q || [p.title, p.theme, p.cls, p.age, p.tags, p.date].join(' ').toLowerCase().includes(q)));
  $('plist').innerHTML = rows.length ? rows.map(p => {
    const meta = [p.age, p.cls, p.theme, p.date].filter(Boolean).map(esc).join(' · ');
    const cur = p.id === planId;
    return '<div class="prow' + (cur ? ' cur' : '') + '"><a href="?id=' + p.id + '" data-open="' + p.id + '"><b>' + esc(p.title || '未命名教案') + (cur ? ' <em class="badge">編輯中</em>' : '') + '</b><small>' + (meta ? meta + '　' : '') + '更新 ' + fmt(p.updated_at) + '</small>' +
      (tagsOf(p).length ? '<span class="tg">' + tagsOf(p).map(t => '<i>' + esc(t) + '</i>').join('') + '</span>' : '') + '</a>' +
      '<button class="primary" data-open="' + p.id + '">' + (cur ? '回到編輯' : '編輯') + '</button><button data-dup="' + p.id + '">複製</button><button data-del="' + p.id + '">刪除</button></div>';
  }).join('') : '<p class="note">' + (allPlans.length ? '沒有符合的教案。' : '還沒有教案。開始編輯後會自動存到你的帳號。') + '</p>';
}
async function loadPlans() {
  $('plist').textContent = '載入中…';
  try { allPlans = (await ajax('/api/plans')).plans; renderPlans(); }
  catch { $('plist').textContent = '讀取失敗，請稍後再試。'; }
}
$('mine').onclick = () => { activeTag = ''; $('psearch').value = ''; $('plans').showModal(); loadPlans(); };
$('psearch').oninput = renderPlans;
$('ptags').onclick = e => { const t = e.target.dataset.tag; if (t === undefined) return; activeTag = activeTag === t ? '' : t; renderPlans(); };
// 在頁面內直接開啟教案進行編輯（不重新整理），切換前先把目前內容存好
async function openPlan(id) {
  if (id === planId) { $('plans').close(); $('status').textContent = '回到編輯中的教案'; return; }
  $('status').textContent = '開啟中…';
  try {
    clearTimeout(timer);
    if (planId && dirty) await flush();
    const r = await ajax('/api/plans/' + id);
    planId = id; rev = r.rev; d = withExt({ ...blank(), ...r.data }); tab = 0; dirty = false;
    lastSnap = JSON.stringify(d);
    try { localStorage.setItem(storageKey, lastSnap); } catch {}
    history.pushState(null, '', '?id=' + id);
    $('plans').close();
    render();
    window.scrollTo({ top: 0 });
    $('status').textContent = d.tplName ? '已開啟範本「' + d.tplName + '」：修改後，下次套用就會用新內容' : '已開啟「' + (d.name || d.theme || '未命名教案') + '」，可以開始編輯';
  } catch { $('status').textContent = '開啟失敗，請稍後再試'; }
}
addEventListener('popstate', () => location.reload());
$('plist').onclick = async e => {
  const open = e.target.closest('[data-open]');
  if (open) { e.preventDefault(); openPlan(open.dataset.open); return; }
  const { del, dup } = e.target.dataset;
  if (dup) {
    try {
      const r = await ajax('/api/plans/' + dup);
      await ajax('/api/plans', 'POST', { ...asPlain(r.data), name: (r.data.name || r.data.theme || '未命名教案') + '（副本）' });
      $('status').textContent = '已建立副本 ✓'; loadPlans();
    } catch { $('status').textContent = '複製失敗'; }
  }
  if (del && confirm('確定刪除這份教案？刪除後無法復原。')) {
    try {
      await ajax('/api/plans/' + del, 'DELETE');
      if (del === planId) { planId = null; rev = 0; history.replaceState(null, '', location.pathname); }
      loadPlans();
    } catch { $('status').textContent = '刪除失敗'; }
  }
};
$('pnew').onclick = () => {
  $('plans').close();
  planId = null; rev = 0; lastSnap = '';
  history.replaceState(null, '', location.pathname);
  replace(blank());
  $('status').textContent = '新教案';
};
$('pclose').onclick = () => $('plans').close();

ajax('/api/auth/me').then(r => { me = r.user; paintAccount(); }).catch(() => paintAccount());
