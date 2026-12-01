// 帳號：第一次輸入帳號密碼即自動註冊；復原碼可在忘記密碼時重設。
import { hashPassword, safeEqual, currentUser, newSession, cookieOf, sha256 } from '../../_lib/auth.js';

const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  const s = [...b].map(x => ALPHA[x % 32]).join('');
  return s.match(/.{4}/g).join('-');
};
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const recHash = (username, code) => sha256('rc|' + username.toLowerCase() + '|' + normCode(code));
const validPw = pw => typeof pw === 'string' && pw.length >= 6 && pw.length <= 100;
const clearCookie = 'sid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax';

async function bumpFail(env, u) {
  const fails = u.fails + 1;
  await env.DB.prepare('UPDATE users SET fails=?,locked_until=? WHERE id=?')
    .bind(fails >= 5 ? 0 : fails, fails >= 5 ? new Date(Date.now() + 300000).toISOString() : null, u.id).run();
}
const locked = (u, now) => u.locked_until && u.locked_until > now;

export async function onRequest({ request, env, params }) {
  const act = (params.path || [])[0];
  const post = request.method === 'POST';
  try {
    if (act === 'me' && request.method === 'GET') {
      const u = await currentUser(request, env);
      return json({ user: u ? { username: u.username } : null });
    }
    if (act === 'logout' && post) {
      const t = cookieOf(request, 'sid');
      if (t) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(t)).run();
      return json({ ok: true }, 200, { 'set-cookie': clearCookie });
    }

    if (act === 'login' && post) {
      const { username, password } = await request.json();
      const name = String(username || '').trim();
      const pw = String(password || '');
      if (name.length < 2 || name.length > 30) return json({ error: '帳號需為 2～30 個字' }, 400);
      if (!validPw(pw)) return json({ error: '密碼至少 6 個字元' }, 400);
      const now = new Date().toISOString();
      const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(name).first();
      if (!u) {
        const { salt, hash } = await hashPassword(pw);
        const code = newCode();
        try {
          const r = await env.DB.prepare('INSERT INTO users (username,salt,hash,created_at,recovery_hash) VALUES (?,?,?,?,?)')
            .bind(name, salt, hash, now, await recHash(name, code)).run();
          const cookie = await newSession(env, r.meta.last_row_id);
          return json({ user: { username: name }, created: true, recoveryCode: code }, 201, { 'set-cookie': cookie });
        } catch {
          return json({ error: '帳號建立失敗，請再試一次' }, 409);
        }
      }
      if (locked(u, now)) return json({ error: '嘗試次數過多，請 5 分鐘後再試' }, 429);
      const { hash } = await hashPassword(pw, u.salt);
      if (!safeEqual(hash, u.hash)) { await bumpFail(env, u); return json({ error: '帳號已存在，密碼不正確（忘記密碼可用復原碼重設）' }, 401); }
      await env.DB.prepare('UPDATE users SET fails=0,locked_until=NULL WHERE id=?').bind(u.id).run();
      return json({ user: { username: u.username }, created: false, needsCode: !u.recovery_hash }, 200, { 'set-cookie': await newSession(env, u.id) });
    }

    // 忘記密碼：帳號 + 復原碼 → 設新密碼，並換發新的復原碼
    if (act === 'reset' && post) {
      const { username, code, password } = await request.json();
      const name = String(username || '').trim();
      if (!validPw(password)) return json({ error: '新密碼至少 6 個字元' }, 400);
      const now = new Date().toISOString();
      const u = await env.DB.prepare('SELECT * FROM users WHERE username=?').bind(name).first();
      const bad = { error: '帳號或復原碼不正確' };
      if (!u || !u.recovery_hash) return json(bad, 401);
      if (locked(u, now)) return json({ error: '嘗試次數過多，請 5 分鐘後再試' }, 429);
      if (!safeEqual(await recHash(u.username, code), u.recovery_hash)) { await bumpFail(env, u); return json(bad, 401); }
      const { salt, hash } = await hashPassword(password);
      const fresh = newCode();
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET salt=?,hash=?,recovery_hash=?,fails=0,locked_until=NULL WHERE id=?').bind(salt, hash, await recHash(u.username, fresh), u.id),
        env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id),
      ]);
      return json({ user: { username: u.username }, recoveryCode: fresh }, 200, { 'set-cookie': await newSession(env, u.id) });
    }

    // 以下需已登入且再確認一次目前密碼
    if ((act === 'password' || act === 'recovery') && post) {
      const me = await currentUser(request, env);
      if (!me) return json({ error: '請先登入' }, 401);
      const body = await request.json();
      const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(me.id).first();
      if (locked(u, new Date().toISOString())) return json({ error: '嘗試次數過多，請 5 分鐘後再試' }, 429);
      const { hash } = await hashPassword(String(body.password || ''), u.salt);
      if (!safeEqual(hash, u.hash)) { await bumpFail(env, u); return json({ error: '目前密碼不正確' }, 401); }
      if (act === 'recovery') {
        const code = newCode();
        await env.DB.prepare('UPDATE users SET recovery_hash=?,fails=0 WHERE id=?').bind(await recHash(u.username, code), u.id).run();
        return json({ recoveryCode: code });
      }
      if (!validPw(body.newPassword)) return json({ error: '新密碼至少 6 個字元' }, 400);
      const h = await hashPassword(body.newPassword);
      await env.DB.batch([
        env.DB.prepare('UPDATE users SET salt=?,hash=?,fails=0 WHERE id=?').bind(h.salt, h.hash, u.id),
        env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id),
      ]);
      return json({ ok: true }, 200, { 'set-cookie': await newSession(env, u.id) });
    }
    return json({ error: 'not_found' }, 404);
  } catch {
    return json({ error: '伺服器錯誤' }, 500);
  }
}
