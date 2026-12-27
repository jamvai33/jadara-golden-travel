import { json, error, sameOrigin } from '../../../_lib/http.js';
import { requireAdmin } from '../../../_lib/auth.js';
import { randomBase32 } from '../../../_lib/crypto.js';
export async function onRequestPost({request,env}) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env); if(auth.response) return auth.response;
  if(!env.TOTP_ENCRYPTION_KEY) return error('Two-factor setup is not configured yet. Add TOTP_ENCRYPTION_KEY to Cloudflare secrets.',503);
  const secret=randomBase32(20);
  const label=encodeURIComponent(`Jadara Admin:${auth.admin.email}`);
  const uri=`otpauth://totp/${label}?secret=${secret}&issuer=Jadara%20Golden%20Travel&algorithm=SHA1&digits=6&period=30`;
  return json({secret,otpauthUri:uri,message:'Add this account to an authenticator app, then verify a six-digit code to enable 2FA.'});
}
