import { getUserFromRequest, publicUser } from '../../../src/lib/auth';
import { withPrisma } from '../../../src/lib/prisma';
import { isAdmin } from '../../../src/lib/admin';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await withPrisma((prisma) => getUserFromRequest(req, prisma));

  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  return res.status(200).json({ ...publicUser(user), isAdmin: isAdmin(user) });
}