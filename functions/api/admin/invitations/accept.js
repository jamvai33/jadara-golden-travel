import { json, error, readJson, sameOrigin, cleanText } from '../../../_lib/http.js';
import { hashPassword, sha256 } from '../../../_lib/crypto.js';
import { createSession, setSessionCookie, recordActivity } from '../../../_lib/auth.js';
export async function onRequestPost({request,env}) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const b=await readJson(request); if(!b) return error('Invalid request body.');
  const token=cleanText(b.token,200), name=cleanText(b.name,100), password=typeof b.password==='string'?b.password:'';
  if(!token||name.length<2||password.length<12||password.length>128) return error('Enter your name and a password of at least 12 characters.');
  const tokenHash=await sha256(token);
  const invite=await env.DB.prepare("SELECT * FROM admin_invitations WHERE token_hash=? AND used_at IS NULL AND datetime(expires_at)>datetime('now') LIMIT 1").bind(tokenHash).first();
  if(!invite) return error('This invitation is invalid, expired or already used.',410);
  const passwordHash=await hashPassword(password);
  const created=await env.DB.prepare('INSERT INTO admins (name,email,password_hash,role) VALUES (?,?,?,?)').bind(name,invite.email,passwordHash,invite.role).run();
  await env.DB.prepare('UPDATE admin_invitations SET used_at=CURRENT_TIMESTAMP WHERE id=?').bind(invite.id).run();
  await recordActivity(env.DB,created.meta.last_row_id,'accept_invitation','Administrator account activated.');
  const session=await createSession(env.DB,created.meta.last_row_id);
  return json({success:true},201,{'set-cookie':setSessionCookie(session)});
}
