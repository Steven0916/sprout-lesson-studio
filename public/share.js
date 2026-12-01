/* 復原碼、重設密碼、帳號設定、分享連結（可編輯／唯讀）、唯讀模式的「複製成我的教案」 */
function showCode(code) {
  $('rcode').textContent = code;
  $('rc').showModal();
}
$('rccopy').onclick = async () => {
  try { await navigator.clipboard.writeText($('rcode').textContent); $('rccopy').textContent = '已複製 ✓'; }
  catch { $('rccopy').textContent = '請手動抄下'; }
};
$('rcok').onclick = () => { $('rc').close(); $('rccopy').textContent = '複製'; $('rcode').textContent = ''; };

// 忘記密碼
$('aforgot').onclick = () => {
  $('auth').close();
  $('rname').value = $('aname').value;
  $('rerr').textContent = '';
  $('rcodein').value = ''; $('rpw').value = '';
  $('rst').showModal();
};
$('rcancel').onclick = () => $('rst').close();
$('rform').onsubmit = async e => {
  e.preventDefault();
  $('rerr').textContent = '';
  try {
    const r = await ajax('/api/auth/reset', 'POST', { username: $('rname').value, code: $('rcodein').value, password: $('rpw').value });
    me = r.user; paintAccount();
    $('rst').close();
    $('status').textContent = '密碼已重設，已登入 ✓';
    showCode(r.recoveryCode); // 舊復原碼已作廢，換發新的
  } catch (err) { $('rerr').textContent = err.message; }
};

// 帳號設定
$('psettings').onclick = () => { $('plans').close(); $('serr').textContent = ''; $('oldpw').value = $('newpw').value = $('rcpw').value = ''; $('set').showModal(); };
$('sclose').onclick = () => $('set').close();
$('pwform').onsubmit = async e => {
  e.preventDefault();
  try {
    await ajax('/api/auth/password', 'POST', { password: $('oldpw').value, newPassword: $('newpw').value });
    $('set').close(); $('status').textContent = '密碼已修改 ✓';
  } catch (err) { $('serr').textContent = err.message; }
};
$('rcform').onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await ajax('/api/auth/recovery', 'POST', { password: $('rcpw').value });
    $('set').close(); showCode(r.recoveryCode);
  } catch (err) { $('serr').textContent = err.message; }
};

// 分享：可編輯 + 唯讀
$('share').onclick = async () => {
  if (!planId) await flush();
  if (!planId) { $('status').textContent = '請先輸入一些內容再分享'; return; }
  try {
    const r = await ajax('/api/plans/' + planId);
    const base = location.origin + location.pathname;
    $('slink-edit').value = base + '?id=' + planId;
    $('slink-view').value = base + '?v=' + r.view_id;
    $('shr').showModal();
  } catch { $('status').textContent = '暫時無法取得分享連結'; }
};
$('shrclose').onclick = () => $('shr').close();
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
  const el = $(b.dataset.copy);
  try { await navigator.clipboard.writeText(el.value); b.textContent = '已複製 ✓'; }
  catch { el.select(); b.textContent = '請按 Ctrl+C'; }
  setTimeout(() => b.textContent = '複製', 2000);
});

// 唯讀模式：複製成自己的教案
$('fork').onclick = async () => {
  try {
    const r = await ajax('/api/plans', 'POST', d);
    location.href = location.pathname + '?id=' + r.id;
  } catch { $('status').textContent = '複製失敗，請稍後再試'; }
};
