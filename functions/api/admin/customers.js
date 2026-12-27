import { json, requireAdmin } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env); if (auth.response) return auth.response;
  const result = await env.DB.prepare('SELECT id,name,email,phone,created_at FROM customers ORDER BY id DESC LIMIT 300').all();
  return json({ customers: result.results || [] });
}
