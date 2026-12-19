import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';

interface Env {
  DB: D1Database;
  AI?: {
    run: (model: string, options: Record<string, unknown>) => Promise<{ output: Record<string, unknown> }>;
  };
}

export const match = async (c: any) => {
  const db = c.env.DB as D1Database;

  const body = await c.req.json().catch(() => ({}));
  const profile = body.profile ?? {};
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  const availability = Array.isArray(profile.availability) ? profile.availability : [];
  const major = typeof profile.major === 'string' ? profile.major : '';
  const semester = typeof profile.semester === 'string' ? profile.semester : '';

  const res = await db
    .prepare(`SELECT o.id, o.title, o.category, o.company_name, o.location, o.field,
            o.payment_type, o.is_remote, o.requirements, o.deadline
     FROM opportunities o`)
    .all();
  const opportunities = res.results as any[];

  const profileSkills = new Set(skills.map((s: string) => s.toLowerCase()));
  const profileInterests = new Set(interests.map((s: string) => s.toLowerCase()));
  const profileAvailability = availability.includes('offline');

  const results = opportunities.map((opp: any) => {
    let score = 0;
    const reasons: string[] = [];

    const field = opp.field?.toLowerCase() || '';
    if (profileSkills.has(field)) {
      score += 25;
      reasons.push(`Skill ${opp.field} cocok dengan profil Anda.`);
    }

    const category = opp.category?.toLowerCase() || '';
    if (profileInterests.has(category)) {
      score += 25;
      reasons.push(`Kategori ${opp.category} cocok dengan minat Anda.`);
    }

    const req = (opp.requirements || '').toLowerCase();
    const reqSkills = ['python', 'javascript', 'react', 'java', 'php', 'kotlin', 'sql', 'css', 'html'];
    for (const reqSkill of reqSkills) {
      if (profileSkills.has(reqSkill) && req.includes(reqSkill)) {
        score += 10;
        reasons.push(`Skill ${reqSkill} cocok untuk ${opp.company_name || 'peluang ini'}.`);
        break;
      }
    }

    const paymentType = opp.payment_type?.toLowerCase() || '';
    if (paymentType === 'gratis' || paymentType === 'beasiswa') {
      score += 15;
      reasons.push(`Bayaran ${opp.payment_type || ''} cocok untuk mahasiswa.`);
    }

    if (!opp.is_remote && profileAvailability) {
      score += 10;
      reasons.push(`Lokasi ${opp.location || ''} cocok (offline).`);
    }

    const deadline = opp.deadline ?? '';
    const today = new Date().toISOString().split('T')[0] as string;
    if (typeof deadline === 'string' && deadline.length > 0 && deadline > today) {
      score += 5;
      reasons.push('Deadline belum lewat.');
    }

    score = Math.max(0, Math.min(100, score));
    return { id: opp.id, title: opp.title, category: opp.category, score, reasons };
  });

  // AI explanation for top 3 results
  const aiEnabled = !!c.env.AI;
  if (aiEnabled) {
    const topN = Math.min(3, results.length);
    const modelId = process.env.AI_MODEL_ID || '@cf/meta/llama-3.2-1b-instruct';
    for (let i = 0; i < topN; i++) {
      const item = results[i] as any;
      if (!item) continue;
      try {
        const prompt = `Buat satu kalimat alasan singkat dalam Bahasa Indonesia untuk hasil pencocokan lowongan: ${item.title} dari ${item.category}. Profil: ${skills.join(', ') || 'tidak ada skill'}. Jelaskan tampilan cocok atau tidak dengan singkat, maksimal 200 karakter.`;
        const startTime = Date.now();
        const aiRes = await c.env.AI!.run(modelId, { prompt });
        const rawOutput = String(aiRes.output?.text ?? '').trim();
        // Clean output: remove <think> blocks and keep only the answer
        const cleaned = rawOutput.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        const outputText = cleaned.length > 0 ? cleaned : rawOutput;
        const elapsed = Date.now() - startTime;
        if (elapsed <= 8000 && outputText.length > 10) {
          item.reasons = [outputText, ...item.reasons];
          (item as any).ai = true;
        } else {
          item.reasons = [...item.reasons, 'Penjelasan otomatis (AI lambat/gagal).'];
          (item as any).ai = false;
        }
      } catch {
        item.reasons = [...item.reasons, 'Penjelasan otomatis (AI gagal/offline).'];
        (item as any).ai = false;
      }
    }
  }

  results.sort((a, b) => b.score - a.score);

  return c.json({
    ok: true,
    profile: { major, semester, skills, interests },
    matches: results,
  });
};

export type { Env };
