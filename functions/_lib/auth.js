import { json, error } from './http.js';
import { randomHex, sha256 } from './crypto.js';

export const COOKIE = 'jadara_admin_session';
export function cookieValue(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
}
export function setSessionCookie(token, maxAge = 60 * 60 * 8) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
export async function createSession(db, adminId) {
  const token = randomHex(32);
  const tokenHash = await sha256(token);
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  await db.prepare('INSERT INTO admin_sessions (admin_id, token_hash, expires_at) VALUES (?, ?, ?)').bind(adminId, tokenHash, expires).run();
  return token;
}
export async function getAdmin(request, env) {
  const token = cookieValue(request, COOKIE);
  if (!token) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(`SELECT a.id, a.name, a.email, a.role, a.two_factor_enabled
    FROM admin_sessions s JOIN admins a ON a.id=s.admin_id
    WHERE s.token_hash=? AND datetime(s.expires_at)>datetime('now') AND a.is_active=1 LIMIT 1`).bind(tokenHash).first();
  return row || null;
}
export async function requireAdmin(request, env, allowedRoles = null) {
  if (!env.DB) return { response: error('Database binding DB is not configured.', 503) };
  const admin = await getAdmin(request, env);
  if (!admin) return { response: error('Please sign in to continue.', 401) };
  if (allowedRoles && !allowedRoles.includes(admin.role)) return { response: error('You do not have permission to perform this action.', 403) };
  return { admin };
}
export function adminSafe(admin) {
  return { id: admin.id, name: admin.name, email: admin.email, role: admin.role, twoFactorEnabled: !!admin.two_factor_enabled };
}
export async function recordActivity(db, adminId, action, details = '') {
  await db.prepare('INSERT INTO activity_logs (admin_id, action, details) VALUES (?, ?, ?)').bind(adminId, action, String(details).slice(0, 1000)).run();
}
export { json, error };
