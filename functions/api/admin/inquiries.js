import { json, requireAdmin } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env); if (auth.response) return auth.response;
  const result = await env.DB.prepare('SELECT id,name,phone,email,service,message,status,assigned_to,created_at FROM inquiries ORDER BY id DESC LIMIT 200').all();
  return json({ inquiries: result.results || [] });
}
