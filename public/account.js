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
$('mine').onclick = async () => {
  const box = $('plist');
  box.textContent = '載入中…';
  $('plans').showModal();
  try {
    const { plans } = await ajax('/api/plans');
    box.innerHTML = plans.length ? plans.map(p =>
      '<div class="prow"><a href="?id=' + p.id + '"><b>' + esc(p.title || '未命名教案') + '</b><small>' + fmt(p.updated_at) + '</small></a><button data-del="' + p.id + '" aria-label="刪除">刪除</button></div>'
    ).join('') : '<p class="note">還沒有教案。開始編輯後會自動存到你的帳號。</p>';
  } catch { box.textContent = '讀取失敗，請稍後再試。'; }
};
$('plist').onclick = async e => {
  const id = e.target.dataset.del;
  if (!id || !confirm('確定刪除這份教案？刪除後無法復原。')) return;
  try {
    await ajax('/api/plans/' + id, 'DELETE');
    if (id === planId) { planId = null; rev = 0; history.replaceState(null, '', location.pathname); }
    $('mine').click();
  } catch { $('status').textContent = '刪除失敗'; }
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
