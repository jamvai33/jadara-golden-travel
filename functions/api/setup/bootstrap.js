import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
import { hashPassword } from '../../_lib/crypto.js';
import { createSession, setSessionCookie, recordActivity } from '../../_lib/auth.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.', 403);
  if (!env.DB || !env.BOOTSTRAP_SECRET) return error('Initial setup is not configured. Add BOOTSTRAP_SECRET in Cloudflare Pages secrets.', 503);
  const body = await readJson(request); if (!body) return error('Invalid request body.');
  const secret = cleanText(body.bootstrapSecret, 300);
  const name = cleanText(body.name, 100);
  const email = cleanText(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const allowedEmail = (env.SETUP_ALLOWED_EMAIL || 'jadaragolden@gmail.com').toLowerCase();
  if (secret !== env.BOOTSTRAP_SECRET) return error('The setup key is incorrect.', 403);
  if (email !== allowedEmail) return error(`The first administrator must use ${allowedEmail}.`, 400);
  if (name.length < 2) return error('Enter your full name.');
  if (password.length < 12 || password.length > 128) return error('Use a password between 12 and 128 characters.');
  const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM admins').first();
  if (Number(count?.total || 0) !== 0) return error('Initial setup has already been completed.', 409);
  const passwordHash = await hashPassword(password);
  const result = await env.DB.prepare("INSERT INTO admins (name,email,password_hash,role) VALUES (?,?,?,'super_admin')").bind(name,email,passwordHash).run();
  const id = result.meta.last_row_id;
  await recordActivity(env.DB, id, 'initial_setup', 'Created the first Super Admin account.');
  const token = await createSession(env.DB, id);
  return json({ success: true, admin: { id, name, email, role: 'super_admin', twoFactorEnabled: false } }, 201, { 'set-cookie': setSessionCookie(token) });
}
