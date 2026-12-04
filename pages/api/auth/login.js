import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../../src/lib/prisma';
import { publicUser, setTokenCookie } from '../../../src/lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!normalizedEmail || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email dan password wajib diisi' });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ error: 'Konfigurasi server tidak lengkap' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false;

    if (!valid) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });

    setTokenCookie(res, token);

    return res.status(200).json(publicUser(user));
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Gagal masuk' });
  }
}