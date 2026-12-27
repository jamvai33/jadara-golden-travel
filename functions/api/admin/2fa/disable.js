import { error, readJson, sameOrigin } from '../../../_lib/http.js';
import { json, requireAdmin, recordActivity } from '../../../_lib/auth.js';
import { decryptSecret, verifyTotp } from '../../../_lib/crypto.js';
export async function onRequestPost({request,env}) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env); if(auth.response) return auth.response;
  const body=await readJson(request); if(!body) return error('Invalid request body.');
  const row=await env.DB.prepare('SELECT two_factor_enabled,two_factor_secret_encrypted FROM admins WHERE id=?').bind(auth.admin.id).first();
  if(!row?.two_factor_enabled||!row.two_factor_secret_encrypted) return error('Two-factor authentication is not enabled.');
  try {
    const secret=await decryptSecret(row.two_factor_secret_encrypted,env);
    if(!await verifyTotp(secret,body.code)) return error('The authenticator code is incorrect.',401);
    await env.DB.prepare('UPDATE admins SET two_factor_enabled=0,two_factor_secret_encrypted=NULL WHERE id=?').bind(auth.admin.id).run();
    await recordActivity(env.DB,auth.admin.id,'disable_2fa','Disabled authenticator-app two-factor authentication.');
    return json({success:true});
  } catch(e) { return error(e.message||'Could not disable two-factor authentication.',503); }
}
