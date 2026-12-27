import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../_lib/auth.js';
import { randomHex } from '../../_lib/crypto.js';
export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env); if (auth.response) return auth.response;
  const result = await env.DB.prepare('SELECT id,customer_id,reference_code,service,travel_date,status,amount,currency,notes,created_at FROM bookings ORDER BY id DESC LIMIT 200').all();
  return json({ bookings: result.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.',403);
  const auth = await requireAdmin(request, env, ['super_admin','manager','staff']); if (auth.response) return auth.response;
  const b = await readJson(request); if (!b) return error('Invalid request body.');
  const service = cleanText(b.service,100); if (!service) return error('Booking service is required.');
  const customerId = b.customer_id ? Number(b.customer_id) : null;
  if (customerId !== null && (!Number.isInteger(customerId) || customerId < 1)) return error('Invalid customer ID.');
  const amount = b.amount === '' || b.amount == null ? null : Number(b.amount);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return error('Invalid booking amount.');
  const reference = `JAD-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${randomHex(3).toUpperCase()}`;
  const result = await env.DB.prepare("INSERT INTO bookings (customer_id,reference_code,service,travel_date,status,amount,currency,notes) VALUES (?,?,?,?,'pending',?,?,?)")
    .bind(customerId,reference,service,cleanText(b.travel_date,20),amount,cleanText(b.currency,8)||'SAR',cleanText(b.notes,1500)).run();
  await recordActivity(env.DB,auth.admin.id,'create_booking',`Created booking ${reference}.`);
  return json({success:true,id:result.meta.last_row_id,reference},201);
}
