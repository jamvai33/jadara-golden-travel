import { json, error, readJson, sameOrigin, cleanText } from '../../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../../_lib/auth.js';
export async function onRequestPatch({ request, env, params }) {
  if (!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth = await requireAdmin(request,env,['super_admin','manager']); if(auth.response) return auth.response;
  const id=Number(params.id), b=await readJson(request); if(!Number.isInteger(id)||id<1||!b) return error('Invalid package update.');
  const title=cleanText(b.title,160); if(title.length<3) return error('Package title is required.');
  const price=b.price===''||b.price==null?null:Number(b.price); if(price!==null&&(!Number.isFinite(price)||price<0)) return error('Invalid price.');
  const r=await env.DB.prepare('UPDATE packages SET title=?,description=?,destination=?,duration=?,price=?,currency=?,image_url=?,is_published=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .bind(title,cleanText(b.description,3000),cleanText(b.destination,160),cleanText(b.duration,80),price,cleanText(b.currency,8)||'SAR',cleanText(b.image_url,1000),b.is_published?1:0,id).run();
  if(!r.meta.changes) return error('Package not found.',404);
  await recordActivity(env.DB,auth.admin.id,'update_package',`Updated package #${id}.`); return json({success:true});
}
export async function onRequestDelete({ request, env, params }) {
  if (!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth=await requireAdmin(request,env,['super_admin','manager']); if(auth.response) return auth.response;
  const id=Number(params.id); if(!Number.isInteger(id)||id<1) return error('Invalid package ID.');
  const r=await env.DB.prepare('DELETE FROM packages WHERE id=?').bind(id).run(); if(!r.meta.changes) return error('Package not found.',404);
  await recordActivity(env.DB,auth.admin.id,'delete_package',`Deleted package #${id}.`); return json({success:true});
}
