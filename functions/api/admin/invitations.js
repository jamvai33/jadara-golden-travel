import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../_lib/auth.js';
import { randomHex, sha256 } from '../../_lib/crypto.js';
const roles=['super_admin','manager','staff','read_only'];
export async function onRequestPost({ request, env }) {
  if(!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env,['super_admin']); if(auth.response) return auth.response;
  const b=await readJson(request); if(!b) return error('Invalid request body.');
  const email=cleanText(b.email,254).toLowerCase(), role=cleanText(b.role,30);
  if(!/^\S+@\S+\.\S+$/.test(email)||!roles.includes(role)) return error('Enter a valid email and administrator role.');
  const exists=await env.DB.prepare('SELECT id FROM admins WHERE email=? COLLATE NOCASE').bind(email).first();
  if(exists) return error('An administrator with this email already exists.',409);
  const token=randomHex(32), tokenHash=await sha256(token), expires=new Date(Date.now()+24*60*60*1000).toISOString();
  await env.DB.prepare('INSERT INTO admin_invitations (email,role,token_hash,expires_at,created_by) VALUES (?,?,?,?,?)').bind(email,role,tokenHash,expires,auth.admin.id).run();
  await recordActivity(env.DB,auth.admin.id,'invite_admin',`Invited ${email} as ${role}.`);
  const url=new URL('/admin/accept.html',request.url); url.searchParams.set('token',token);
  return json({success:true,inviteUrl:url.toString(),expiresAt:expires});
}
