// 帳號：第一次輸入帳號密碼即自動註冊，之後同組帳密即登入。
import { hashPassword, safeEqual, currentUser, newSession, cookieOf, sha256 } from '../../_lib/auth.js';

const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export async function onRequest({ request, env, params }) {
  const act = (params.path || [])[0];
  try {
    if (act === 'me' && request.method === 'GET') {
      const u = await currentUser(request, env);
      return json({ user: u ? { username: u.username } : null });
    }
    if (act === 'logout' && request.method === 'POST') {
      const t = cookieOf(request, 'sid');
      if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(t)).run();
      return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
    }
    if (act === 'login' && request.method === 'POST') {
      const { username, password } = await request.json();
      const name = String(username || '').trim();
      const pw = String(password || '');
      if (name.length < 2 || name.length > 30) return json({ error: '帳號需為 2～30 個字' }, 400);
      if (pw.length < 6 || pw.length > 100) return json({ error: '密碼至少 6 個字元' }, 400);
      const now = new Date().toISOString();
      const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(name).first();
      if (!u) {
        const { salt, hash } = await hashPassword(pw);
        try {
          const r = await env.DB.prepare('INSERT INTO users (username,salt,hash,created_at) VALUES (?,?,?,?)')
            .bind(name, salt, hash, now).run();
          const cookie = await newSession(env, r.meta.last_row_id);
          return json({ user: { username: name }, created: true }, 201, { 'set-cookie': cookie });
        } catch {
          return json({ error: '帳號建立失敗，請再試一次' }, 409);
        }
      }
      if (u.locked_until && u.locked_until > now) return json({ error: '嘗試次數過多，請 5 分鐘後再試' }, 429);
      const { hash } = await hashPassword(pw, u.salt);
      if (!safeEqual(hash, u.hash)) {
        const fails = u.fails + 1;
        await env.DB.prepare('UPDATE users SET fails=?,locked_until=? WHERE id=?')
          .bind(fails >= 5 ? 0 : fails, fails >= 5 ? new Date(Date.now() + 300000).toISOString() : null, u.id).run();
        return json({ error: '帳號已存在，密碼不正確' }, 401);
      }
      await env.DB.prepare('UPDATE users SET fails=0,locked_until=NULL WHERE id=?').bind(u.id).run();
      return json({ user: { username: u.username }, created: false }, 200, { 'set-cookie': await newSession(env, u.id) });
    }
    return json({ error: 'not_found' }, 404);
  } catch {
    return json({ error: '伺服器錯誤' }, 500);
  }
}
