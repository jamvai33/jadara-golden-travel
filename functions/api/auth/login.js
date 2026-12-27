import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
import { verifyPassword, sha256, verifyTotp, decryptSecret } from '../../_lib/crypto.js';
import { createSession, setSessionCookie, adminSafe, recordActivity } from '../../_lib/auth.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.', 403);
  if (!env.DB) return error('Database binding DB is not configured.', 503);
  const body = await readJson(request); if (!body) return error('Invalid request body.');
  const email = cleanText(body.email, 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const code = cleanText(body.code, 6);
  if (!email || !password) return error('Enter your email and password.');
  const attempts = await env.DB.prepare("SELECT COUNT(*) AS total FROM login_attempts WHERE email=? AND successful=0 AND attempted_at >= datetime('now','-15 minutes')").bind(email).first();
  if (Number(attempts?.total || 0) >= 10) return error('Too many sign-in attempts. Please wait 15 minutes and try again.', 429);
  const admin = await env.DB.prepare('SELECT * FROM admins WHERE email=? COLLATE NOCASE LIMIT 1').bind(email).first();
  const valid = !!admin && admin.is_active === 1 && await verifyPassword(password, admin.password_hash);
  if (!valid) {
    await env.DB.prepare('INSERT INTO login_attempts (email, successful) VALUES (?,0)').bind(email).run();
    return error('Email or password is incorrect.', 401);
  }
  if (admin.two_factor_enabled) {
    if (!code) return json({ twoFactorRequired: true });
    try {
      const secret = await decryptSecret(admin.two_factor_secret_encrypted, env);
      if (!await verifyTotp(secret, code)) {
        await env.DB.prepare('INSERT INTO login_attempts (email, successful) VALUES (?,0)').bind(email).run();
        return error('The authenticator code is incorrect.', 401);
      }
    } catch { return error('Two-factor verification is temporarily unavailable. Contact your Super Admin.', 503); }
  }
  await env.DB.prepare('INSERT INTO login_attempts (email, successful) VALUES (?,1)').bind(email).run();
  const token = await createSession(env.DB, admin.id);
  await recordActivity(env.DB, admin.id, 'login', 'Administrator signed in.');
  return json({ success: true, admin: adminSafe(admin) }, 200, { 'set-cookie': setSessionCookie(token) });
}
