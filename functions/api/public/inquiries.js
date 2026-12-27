import { json, error, readJson, sameOrigin, cleanText } from '../../_lib/http.js';
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return error('Invalid request origin.', 403);
  if (!env.DB) return error('Inquiry storage is temporarily unavailable.', 503);
  const body = await readJson(request); if (!body) return error('Invalid request body.');
  const name = cleanText(body.name, 100), phone = cleanText(body.phone, 40), service = cleanText(body.service, 100), message = cleanText(body.message, 2000);
  if (name.length < 2 || phone.length < 5 || !service) return error('Please provide your name, phone number and service.');
  const customer = await env.DB.prepare('INSERT INTO customers (name,phone) VALUES (?,?)').bind(name,phone).run();
  const inquiry = await env.DB.prepare("INSERT INTO inquiries (customer_id,name,phone,service,message,status) VALUES (?,?,?,?,?,'new')").bind(customer.meta.last_row_id,name,phone,service,message).run();
  return json({ success: true, inquiryId: inquiry.meta.last_row_id }, 201);
}
