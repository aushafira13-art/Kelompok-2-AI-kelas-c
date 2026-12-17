export function isAdmin(user) {
  const raw = process.env.ADMIN_EMAILS;

  if (!raw || raw.trim() === '') {
    console.error('Env kurang: ADMIN_EMAILS');
    return false;
  }

  const email = String(user?.email || '').trim().toLowerCase();

  if (!email) return false;

  const adminEmails = raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return adminEmails.includes(email);
}