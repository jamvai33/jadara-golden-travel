import { json, requireAdmin } from '../../_lib/auth.js';
export async function onRequestGet({request,env}) {
  const auth=await requireAdmin(request,env,['super_admin']); if(auth.response) return auth.response;
  const result=await env.DB.prepare('SELECT id,name,email,role,is_active,two_factor_enabled,created_at FROM admins ORDER BY id ASC').all();
  return json({administrators:result.results||[]});
}
