// 我的範本：登入後可把教案存成範本，之後一鍵套用。僅本人可見。
import { currentUser } from '../../_lib/auth.js';

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
const MAX = 400_000;

export async function onRequest({ request, env, params }) {
  const [id] = params.path || [];
  try {
    const user = await currentUser(request, env);
    if (!user) return json({ error: '請先登入' }, 401);

    if (!id && request.method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id,name,created_at FROM templates WHERE user_id=? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
      return json({ templates: results });
    }
    if (!id && request.method === 'POST') {
      const text = await request.text();
      if (text.length > MAX) return json({ error: '範本太大' }, 413);
      const { name, data } = JSON.parse(text);
      const nm = String(name || '').trim().slice(0, 40);
      if (!nm) return json({ error: '請輸入範本名稱' }, 400);
      if (!data || !Array.isArray(data.stages) || !Array.isArray(data.domains)) return json({ error: 'bad_data' }, 400);
      const cnt = await env.DB.prepare('SELECT COUNT(*) AS c FROM templates WHERE user_id=?').bind(user.id).first();
      if (cnt.c >= 50) return json({ error: '範本最多 50 個，請先刪除不用的' }, 400);
      const tid = newId();
      await env.DB.prepare('INSERT INTO templates (id,user_id,name,data,created_at) VALUES (?,?,?,?,?)')
        .bind(tid, user.id, nm, JSON.stringify({ ...data, photos: [] }), new Date().toISOString()).run();
      return json({ id: tid }, 201);
    }
    if (id && request.method === 'GET') {
      const r = await env.DB.prepare('SELECT name,data FROM templates WHERE id=? AND user_id=?').bind(id, user.id).first();
      return r ? json({ name: r.name, data: JSON.parse(r.data) }) : json({ error: 'not_found' }, 404);
    }
    if (id && request.method === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM templates WHERE id=? AND user_id=?').bind(id, user.id).run();
      return r.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
    }
    return json({ error: 'not_found' }, 404);
  } catch {
    return json({ error: '伺服器錯誤' }, 500);
  }
}
