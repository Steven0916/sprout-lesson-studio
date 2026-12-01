// 教案 API：建立 / 讀取 / 儲存（含版本紀錄）。持有連結者即可編輯。
const MAX = 1_800_000;
const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
const valid = d => d && Array.isArray(d.stages) && Array.isArray(d.photos) && Array.isArray(d.domains);

export async function onRequest({ request, env, params }) {
  const [id, sub, vid] = params.path || [];
  const method = request.method;
  const now = new Date().toISOString();
  try {
    if (!id && method === 'POST') {
      const text = await request.text();
      if (text.length > MAX) return json({ error: 'too_large' }, 413);
      if (!valid(JSON.parse(text))) return json({ error: 'bad_data' }, 400);
      const nid = newId();
      await env.DB.batch([
        env.DB.prepare('INSERT INTO plans (id,data,rev,created_at,updated_at) VALUES (?,?,1,?,?)').bind(nid, text, now, now),
        env.DB.prepare('INSERT INTO versions (plan_id,rev,data,created_at) VALUES (?,1,?,?)').bind(nid, text, now),
      ]);
      return json({ id: nid, rev: 1, updated_at: now }, 201);
    }
    if (!id) return json({ error: 'not_found' }, 404);

    if (!sub && method === 'GET') {
      const r = await env.DB.prepare('SELECT data,rev,updated_at FROM plans WHERE id=?').bind(id).first();
      return r ? json({ id, rev: r.rev, updated_at: r.updated_at, data: JSON.parse(r.data) }) : json({ error: 'not_found' }, 404);
    }
    if (!sub && method === 'PUT') {
      const body = await request.text();
      if (body.length > MAX) return json({ error: 'too_large' }, 413);
      const { rev, data } = JSON.parse(body);
      if (!valid(data)) return json({ error: 'bad_data' }, 400);
      const text = JSON.stringify(data);
      const cur = await env.DB.prepare('SELECT rev,data,updated_at FROM plans WHERE id=?').bind(id).first();
      if (!cur) return json({ error: 'not_found' }, 404);
      if (cur.rev !== rev) return json({ error: 'conflict', rev: cur.rev, updated_at: cur.updated_at, data: JSON.parse(cur.data) }, 409);
      const next = cur.rev + 1;
      const last = await env.DB.prepare('SELECT created_at FROM versions WHERE plan_id=? ORDER BY id DESC LIMIT 1').bind(id).first();
      const stmts = [env.DB.prepare('UPDATE plans SET data=?,rev=?,updated_at=? WHERE id=? AND rev=?').bind(text, next, now, id, rev)];
      // 距離上一份紀錄超過 3 分鐘才新增版本，並只保留最近 40 筆
      if (!last || Date.parse(now) - Date.parse(last.created_at) > 180_000) {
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
