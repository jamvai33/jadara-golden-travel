import { error, readJson, sameOrigin } from '../../../_lib/http.js';
import { json, requireAdmin, recordActivity } from '../../../_lib/auth.js';
import { encryptSecret, verifyTotp } from '../../../_lib/crypto.js';
export async function onRequestPost({request,env}) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env); if(auth.response) return auth.response;
  const b=await readJson(request); if(!b) return error('Invalid request body.');
  if(!b.secret||!b.code) return error('Enter the authenticator secret and current six-digit code.');
  if(!await verifyTotp(b.secret,b.code)) return error('That authenticator code is not valid. Try the current code.');
  try {
    const encrypted=await encryptSecret(b.secret,env);
    await env.DB.prepare('UPDATE admins SET two_factor_enabled=1,two_factor_secret_encrypted=? WHERE id=?').bind(encrypted,auth.admin.id).run();
    await recordActivity(env.DB,auth.admin.id,'enable_2fa','Enabled authenticator-app two-factor authentication.');
    return json({success:true});
  } catch(e) { return error(e.message||'Could not enable two-factor authentication.',503); }
}
