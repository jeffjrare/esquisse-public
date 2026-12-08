import { createHash } from 'node:crypto';
import { db } from '../db.mjs';

// Every signed-in request carries `Authorization: Bearer <token>`. The token is
// looked up by its hash in the sessions table; the user, and the org they belong
// to, come from that row and from nothing the client sends.
export async function requireUser(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'sign in' });
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const session = await db.sessions.findOne({ tokenHash });
  if (!session || session.expiresAt < Date.now()) return res.status(401).json({ error: 'sign in' });
  const user = await db.users.findOne({ id: session.userId });
  if (!user) return res.status(401).json({ error: 'sign in' });
  req.user = { id: user.id, orgId: user.orgId };
  next();
}
