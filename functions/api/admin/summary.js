import { json, requireAdmin } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const auth = await requireAdmin(request, env); if (auth.response) return auth.response;
  const [inquiries, newInquiries, bookings, customers, packages, recent] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS n FROM inquiries').first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM inquiries WHERE status='new'").first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM bookings').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM customers').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM packages').first(),
    env.DB.prepare('SELECT id, action, details, created_at FROM activity_logs ORDER BY id DESC LIMIT 8').all(),
  ]);
  return json({ stats: { inquiries: inquiries.n, newInquiries: newInquiries.n, bookings: bookings.n, customers: customers.n, packages: packages.n }, recentActivity: recent.results || [] });
}
