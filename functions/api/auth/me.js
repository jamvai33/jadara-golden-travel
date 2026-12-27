import { json } from '../../_lib/http.js';
import { getAdmin, adminSafe } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const admin = await getAdmin(request, env);
  return admin ? json({ authenticated: true, admin: adminSafe(admin) }) : json({ authenticated: false }, 401);
}
