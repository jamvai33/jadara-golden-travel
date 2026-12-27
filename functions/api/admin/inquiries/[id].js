import { error, readJson, sameOrigin } from '../../../_lib/http.js';
import { requireAdmin, recordActivity } from '../../../_lib/auth.js';
const allowed = ['new','in_progress','resolved','closed'];
export async function onRequestPatch({ request, env, params }) {
  if (!sameOrigin(request)) return error('Invalid request origin.', 403);
  const auth = await requireAdmin(request, env, ['super_admin','manager','staff']); if (auth.response) return auth.response;
  const id = Number(params.id), body = await readJson(request);
  if (!Number.isInteger(id) || id < 1 || !allowed.includes(body?.status)) return error('Invalid inquiry update.');
  const result = await env.DB.prepare('UPDATE inquiries SET status=? WHERE id=?').bind(body.status,id).run();
  if (!result.meta.changes) return error('Inquiry not found.',404);
  await recordActivity(env.DB, auth.admin.id, 'update_inquiry', `Inquiry #${id} status changed to ${body.status}.`);
  return json({ success: true });
}
