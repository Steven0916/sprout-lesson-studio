// 我的範本：存範本時會同步在「我的教案」建立一筆「【範本】名稱」，可點進去編輯；
// 套用範本時讀取該教案的最新內容（教案被刪除則退回存檔當下的內容）。僅本人可見。
import { currentUser } from '../../_lib/auth.js';

const json = (o, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const newId = () => { const a = crypto.getRandomValues(new Uint8Array(12)); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
const MAX = 400_000;
const s = (v, n) => String(v ?? '').slice(0, n);
const withTag = t => { const a = String(t || '').split(/[,，、]/).map(x => x.trim()).filter(Boolean); if (!a.includes('範本')) a.push('範本'); return a.join(', ').slice(0, 100); };

export async function onRequest({ request, env, params }) {
  const [id] = params.path || [];
  try {
    const user = await currentUser(request, env);
    if (!user) return json({ error: '請先登入' }, 401);

    if (!id && request.method === 'GET') {
      const { results } = await env.DB.prepare('SELECT t.id,t.name,t.created_at,p.id AS plan_id FROM templates t LEFT JOIN plans p ON p.id=t.plan_id AND p.owner_id=t.user_id WHERE t.user_id=? ORDER BY t.created_at DESC LIMIT 100').bind(user.id).all();
      return json({ templates: results });
    }
    if (!id && request.method === 'POST') {
      const text = await request.text();
      if (text.length > MAX) return json({ error: '範本太大' }, 413);
      const { name, data } = JSON.parse(text);
      const nm = s(String(name || '').trim(), 40);
      if (!nm) return json({ error: '請輸入範本名稱' }, 400);
      if (!data || !Array.isArray(data.stages) || !Array.isArray(data.domains)) return json({ error: 'bad_data' }, 400);
      const cnt = await env.DB.prepare('SELECT COUNT(*) AS c FROM templates WHERE user_id=?').bind(user.id).first();
      if (cnt.c >= 50) return json({ error: '範本最多 50 個，請先刪除不用的' }, 400);

      const now = new Date().toISOString();
      const tid = newId(), pid = newId();
      const snapshot = JSON.stringify({ ...data, photos: [], tplName: undefined });
      const planData = { ...data, photos: [], tplName: nm, tags: withTag(data.tags) };
      const planText = JSON.stringify(planData);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO plans (id,data,rev,created_at,updated_at,owner_id,title,view_id,theme,cls,age,plan_date,tags) VALUES (?,?,1,?,?,?,?,?,?,?,?,?,?)')
          .bind(pid, planText, now, now, user.id, '【範本】' + nm, newId(), s(planData.theme, 60), s(planData.cls, 30), s(planData.age, 20), s(planData.date, 12), s(planData.tags, 100)),
        env.DB.prepare('INSERT INTO versions (plan_id,rev,data,created_at) VALUES (?,1,?,?)').bind(pid, planText, now),
        env.DB.prepare('INSERT INTO templates (id,user_id,name,data,created_at,plan_id) VALUES (?,?,?,?,?,?)').bind(tid, user.id, nm, snapshot, now, pid),
      ]);
      return json({ id: tid, plan_id: pid }, 201);
    }
    if (id && request.method === 'GET') {
      const r = await env.DB.prepare('SELECT name,data,plan_id FROM templates WHERE id=? AND user_id=?').bind(id, user.id).first();
      if (!r) return json({ error: 'not_found' }, 404);
      let data = JSON.parse(r.data);
      if (r.plan_id) {
        const p = await env.DB.prepare('SELECT data FROM plans WHERE id=? AND owner_id=?').bind(r.plan_id, user.id).first();
        if (p) data = JSON.parse(p.data);
      }
      delete data.tplName;
      return json({ name: r.name, data });
    }
    if (id && request.method === 'DELETE') {
      // 只刪除範本；對應的教案保留在「我的教案」，可自行刪除
      const r = await env.DB.prepare('DELETE FROM templates WHERE id=? AND user_id=?').bind(id, user.id).run();
      return r.meta.changes ? json({ ok: true }) : json({ error: 'not_found' }, 404);
    }
    return json({ error: 'not_found' }, 404);
  } catch {
    return json({ error: '伺服器錯誤' }, 500);
  }
}
