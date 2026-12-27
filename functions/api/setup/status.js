import { json, error } from '../../_lib/http.js';
export async function onRequestGet({ env }) {
  if (!env.DB) return error('Database binding DB is not configured.', 503);
  const row = await env.DB.prepare('SELECT COUNT(*) AS total FROM admins').first();
  return json({ setupAvailable: Number(row?.total || 0) === 0, setupEmail: env.SETUP_ALLOWED_EMAIL || 'jadaragolden@gmail.com' });
}
