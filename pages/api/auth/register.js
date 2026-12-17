import bcrypt from 'bcryptjs';
import { withPrisma, hasDatabaseEnv } from '../../../src/lib/prisma';
import { publicUser, issueSession, hasAuthEnv } from '../../../src/lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, password, name } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Email tidak valid' });
  }

  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password minimal 8 karakter' });
  }

  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Nama wajib diisi' });
  }

  const authOk = hasAuthEnv();
  const databaseOk = hasDatabaseEnv();
  if (!authOk || !databaseOk) {
    return res.status(500).json({ error: 'Konfigurasi server tidak lengkap' });
  }

  try {
    return await withPrisma(async (prisma) => {
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name: name.trim(),
        },
      });

      await issueSession(res, user);

      return res.status(201).json(publicUser(user));
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      return res.status(409).json({ error: 'Email sudah terdaftar' });
    }

    console.error('Register error:', err.message);
    return res.status(500).json({ error: 'Gagal mendaftar' });
  }
}