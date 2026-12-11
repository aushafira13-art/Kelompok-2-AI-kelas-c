export const PLANS = {
  free: {
    name: 'Gratis',
    price: 0,
    durationDays: 0,
    practicePerDay: 10,
    explainPerDay: 3,
    coachPerDay: 3,
    listening: 'sample',
    listeningSampleCount: 1,
  },
  pro: {
    name: 'Pro',
    price: 39000,
    durationDays: 30,
    practicePerDay: null,
    explainPerDay: 30,
    coachPerDay: 3,
    listening: 'sample',
    listeningSampleCount: 1,
  },
  sprint: {
    name: 'Sprint',
    price: 69000,
    durationDays: 30,
    practicePerDay: null,
    explainPerDay: 30,
    coachPerDay: 50,
    listening: 'full',
    listeningSampleCount: 1,
  },
};

export function getPlanKey(user) {
  if (!user || typeof user !== 'object') return 'free';

  const plan = String(user.plan || 'free').toLowerCase();
  if (plan !== 'pro' && plan !== 'sprint') return 'free';

  if (!user.planExpiresAt) return plan;

  const expiresAt = new Date(user.planExpiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now() ? plan : 'free';
}

export function isPremium(user) {
  if (!user || typeof user !== 'object') return false;

  const plan = String(user.plan || '').toLowerCase();
  if (!plan || plan === 'free') return false;

  if (!user.planExpiresAt) return false;

  const expiresAt = new Date(user.planExpiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}