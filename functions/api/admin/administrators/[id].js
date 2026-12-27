import { json, error, readJson, sameOrigin } from '../../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../../_lib/auth.js';
export async function onRequestPatch({request,env,params}) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env,['super_admin']); if(auth.response) return auth.response;
  const id=Number(params.id), b=await readJson(request); if(!Number.isInteger(id)||id<1||!b) return error('Invalid administrator update.');
  if(id===auth.admin.id && b.is_active===false) return error('You cannot deactivate your own account.');
  const roles=['super_admin','manager','staff','read_only'];
  if(b.role!==undefined && !roles.includes(b.role)) return error('Invalid administrator role.');
  if(b.is_active===false) {
    const target=await env.DB.prepare('SELECT role,is_active FROM admins WHERE id=?').bind(id).first();
    if(!target) return error('Administrator not found.',404);
    if(target.role==='super_admin'&&target.is_active) {
      const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM admins WHERE role='super_admin' AND is_active=1").first();
      if(Number(count.n)<=1) return error('At least one active Super Admin must remain.');
    }
  }
  const current=await env.DB.prepare('SELECT id FROM admins WHERE id=?').bind(id).first(); if(!current) return error('Administrator not found.',404);
  const fields=[],values=[];
  if(b.role!==undefined){fields.push('role=?');values.push(b.role)}
  if(typeof b.is_active==='boolean'){fields.push('is_active=?');values.push(b.is_active?1:0)}
  if(!fields.length) return error('No supported changes supplied.');
  values.push(id); await env.DB.prepare(`UPDATE admins SET ${fields.join(',')} WHERE id=?`).bind(...values).run();
  await recordActivity(env.DB,auth.admin.id,'update_administrator',`Updated administrator account #${id}.`);
  return json({success:true});
}
