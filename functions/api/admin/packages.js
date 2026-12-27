import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env); if (auth.response) return auth.response;
  const result = await env.DB.prepare('SELECT id,title,description,destination,duration,price,currency,image_url,is_published,created_at,updated_at FROM packages ORDER BY id DESC').all();
  return json({ packages: result.results || [] });
}
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth = await requireAdmin(request, env, ['super_admin','manager']); if (auth.response) return auth.response;
  const b = await readJson(request); if (!b) return error('Invalid request body.');
  const title = cleanText(b.title,160); if (title.length < 3) return error('Package title is required.');
  const price = b.price === '' || b.price == null ? null : Number(b.price);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000000)) return error('Enter a valid package price.');
  const result = await env.DB.prepare('INSERT INTO packages (title,description,destination,duration,price,currency,image_url,is_published) VALUES (?,?,?,?,?,?,?,?)')
    .bind(title,cleanText(b.description,3000),cleanText(b.destination,160),cleanText(b.duration,80),price,cleanText(b.currency,8)||'SAR',cleanText(b.image_url,1000),b.is_published ? 1 : 0).run();
  await recordActivity(env.DB,auth.admin.id,'create_package',`Created package #${result.meta.last_row_id}: ${title}`);
  return json({ success:true,id:result.meta.last_row_id },201);
}
