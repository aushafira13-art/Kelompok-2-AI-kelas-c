export function isPremium(user) {
  if (!user || typeof user !== 'object') return false;

  const plan = String(user.plan || '').toLowerCase();
  if (!plan || plan === 'free') return false;

  if (!user.planExpiresAt) return false;

  const expiresAt = new Date(user.planExpiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}