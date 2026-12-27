import { json, error, sameOrigin } from '../../_lib/http.js';
import { COOKIE, cookieValue, clearSessionCookie, getAdmin, recordActivity } from '../../_lib/auth.js';
import { sha256 } from '../../_lib/crypto.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.', 403);
  const admin = await getAdmin(request, env);
  const token = cookieValue(request, COOKIE);
  if (token && env.DB) await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await sha256(token)).run();
  if (admin) await recordActivity(env.DB, admin.id, 'logout', 'Administrator signed out.');
  return json({ success: true }, 200, { 'set-cookie': clearSessionCookie() });
}
