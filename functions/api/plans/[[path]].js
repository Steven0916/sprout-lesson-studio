// 教案 API：建立 / 讀取 / 儲存（含版本紀錄）。持有連結者即可編輯。
import { currentUser } from '../../_lib/auth.js';
const MAX = 1_800_000;
const titleOf = d => d.tplName ? '【範本】' + String(d.tplName).slice(0, 40) : String(d.name || d.theme || '未命名教案').slice(0, 60);
const s = (v, n) => String(v ?? '').slice(0, n);
const metaOf = d => [s(d.theme, 60), s(d.cls, 30), s(d.age, 20), s(d.date, 12), s(d.tags, 100)];
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
const valid = d => d && Array.isArray(d.stages) && Array.isArray(d.photos) && Array.isArray(d.domains);

export async function onRequest({ request, env, params }) {
  const [id, sub, vid] = params.path || [];
  const method = request.method;
  const now = new Date().toISOString();
  try {
    const user = await currentUser(request, env);
    if (!id && method === 'GET') {
      if (!user) return json({ error: 'unauthorized' }, 401);
      const { results } = await env.DB.prepare('SELECT id,title,updated_at,theme,cls,age,plan_date AS date,tags FROM plans WHERE owner_id=? ORDER BY updated_at DESC LIMIT 200').bind(user.id).all();
      return json({ plans: results });
    }
    if (id && !sub && method === 'DELETE') {
      if (!user) return json({ error: 'unauthorized' }, 401);
      const r = await env.DB.prepare('DELETE FROM plans WHERE id=? AND owner_id=?').bind(id, user.id).run();
      if (!r.meta.changes) return json({ error: 'not_found' }, 404);
      await env.DB.prepare('DELETE FROM versions WHERE plan_id=?').bind(id).run();
      return json({ ok: true });
    }
    // 唯讀連結：/api/plans/view/<view_id>，只回傳內容，不含編輯用的 id
    if (id === 'view' && sub && !vid && method === 'GET') {
      const r = await env.DB.prepare('SELECT data,title,updated_at FROM plans WHERE view_id=?').bind(sub).first();
      return r ? json({ title: r.title, updated_at: r.updated_at, data: JSON.parse(r.data) }) : json({ error: 'not_found' }, 404);
    }
    if (!id && method === 'POST') {
      const text = await request.text();
      if (text.length > MAX) return json({ error: 'too_large' }, 413);
      if (!valid(JSON.parse(text))) return json({ error: 'bad_data' }, 400);
      const nid = newId();
      await env.DB.batch([
        env.DB.prepare('INSERT INTO plans (id,data,rev,created_at,updated_at,owner_id,title,view_id,theme,cls,age,plan_date,tags) VALUES (?,?,1,?,?,?,?,?,?,?,?,?,?)').bind(nid, text, now, now, user ? user.id : null, titleOf(JSON.parse(text)), newId(), ...metaOf(JSON.parse(text))),
        env.DB.prepare('INSERT INTO versions (plan_id,rev,data,created_at) VALUES (?,1,?,?)').bind(nid, text, now),
      ]);
      return json({ id: nid, rev: 1, updated_at: now }, 201);
    }
    if (!id) return json({ error: 'not_found' }, 404);

    if (!sub && method === 'GET') {
      const r = await env.DB.prepare('SELECT data,rev,updated_at,view_id FROM plans WHERE id=?').bind(id).first();
      if (!r) return json({ error: 'not_found' }, 404);
      let view = r.view_id;
      if (!view) { // 舊資料補上唯讀代碼
        view = newId();
        await env.DB.prepare('UPDATE plans SET view_id=? WHERE id=? AND view_id IS NULL').bind(view, id).run();
        view = (await env.DB.prepare('SELECT view_id FROM plans WHERE id=?').bind(id).first()).view_id;
      }
      return json({ id, rev: r.rev, updated_at: r.updated_at, view_id: view, data: JSON.parse(r.data) });
    }
    if (!sub && method === 'PUT') {
      const body = await request.text();
      if (body.length > MAX) return json({ error: 'too_large' }, 413);
      const { rev, data, snapshot } = JSON.parse(body);
      if (!valid(data)) return json({ error: 'bad_data' }, 400);
      const text = JSON.stringify(data);
      const cur = await env.DB.prepare('SELECT rev,data,updated_at FROM plans WHERE id=?').bind(id).first();
      if (!cur) return json({ error: 'not_found' }, 404);
      if (cur.rev !== rev) return json({ error: 'conflict', rev: cur.rev, updated_at: cur.updated_at, data: JSON.parse(cur.data) }, 409);
      const next = cur.rev + 1;
      const last = await env.DB.prepare('SELECT created_at FROM versions WHERE plan_id=? ORDER BY id DESC LIMIT 1').bind(id).first();
      const stmts = [env.DB.prepare('UPDATE plans SET data=?,rev=?,updated_at=?,title=?,owner_id=COALESCE(owner_id,?),theme=?,cls=?,age=?,plan_date=?,tags=? WHERE id=? AND rev=?').bind(text, next, now, titleOf(data), user ? user.id : null, ...metaOf(data), id, rev)];
      // 距離上一份紀錄超過 3 分鐘才新增版本，並只保留最近 40 筆
      if (snapshot === true || !last || Date.parse(now) - Date.parse(last.created_at) > 180_000) {
        stmts.push(env.DB.prepare('INSERT INTO versions (plan_id,rev,data,created_at) VALUES (?,?,?,?)').bind(id, next, text, now));
        stmts.push(env.DB.prepare('DELETE FROM versions WHERE plan_id=? AND id NOT IN (SELECT id FROM versions WHERE plan_id=? ORDER BY id DESC LIMIT 40)').bind(id, id));
      }
      const res = await env.DB.batch(stmts);
      if (!res[0].meta.changes) return json({ error: 'conflict' }, 409);
      return json({ rev: next, updated_at: now });
    }
    if (sub === 'history' && method === 'GET') {
      if (vid) {
        const v = await env.DB.prepare('SELECT data,created_at FROM versions WHERE plan_id=? AND id=?').bind(id, vid).first();
        return v ? json({ created_at: v.created_at, data: JSON.parse(v.data) }) : json({ error: 'not_found' }, 404);
      }
      const { results } = await env.DB.prepare('SELECT id,rev,created_at FROM versions WHERE plan_id=? ORDER BY id DESC LIMIT 40').bind(id).all();
      return json({ versions: results });
    }
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    return json({ error: 'server_error' }, 500);
  }
}
