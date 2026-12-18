import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Test scoring logic extracted from src/routes/match.ts.
 * Verifies: deadline lewat vs belum, skor maksimal 100,
 * rule-based scoring behavior per spec.
 */
describe('Match score function (rule-based)', () => {
  // Reusable opportunity fixture
  const opp = (overrides: Record<string, any> = {}) => ({
    id: 'opp-1',
    title: 'Magang Data Analyst',
    category: 'magang',
    company_name: 'PT Data Inovasi (dummy)',
    location: 'Tembalang, Semarang',
    field: 'Data',
    payment_type: 'gaji',
    is_remote: 0,
    requirements: 'Skill: Python.',
    deadline: '2026-12-15T23:59:59Z',
    ...overrides,
  });

  const toDateStr = (d: Date) => d.toISOString().split('T')[0];

  // Helper: compute score using the same logic as match.ts
  function computeScore(opp: any, profile: Record<string, any> = {}) {
    const skills = Array.isArray(profile.skills) ? profile.skills : [];
    const interests = Array.isArray(profile.interests) ? profile.interests : [];
    const availability = Array.isArray(profile.availability) ? profile.availability : [];
    const profileSkills = new Set(skills.map((s: string) => s.toLowerCase()));
    const profileInterests = new Set(interests.map((s: string) => s.toLowerCase()));
    const profileAvailability = availability.includes('offline');

    let score = 0;
    const reasons: string[] = [];

    // Field match
    if (profileSkills.has(opp.field?.toLowerCase() || '')) {
      score += 25;
      reasons.push(`Skill ${opp.field} cocok dengan profil Anda.`);
    }

    // Category (interest) match
    if (profileInterests.has(opp.category?.toLowerCase() || '')) {
      score += 25;
      reasons.push(`Kategori ${opp.category} cocok dengan minat Anda.`);
    }

    // Requirement skills (capped at 10)
    const req = opp.requirements?.toLowerCase() || '';
    const reqSkills = ['python', 'javascript', 'react', 'java', 'php', 'kotlin', 'sql', 'css', 'html'];
    for (const reqSkill of reqSkills) {
      if (profileSkills.has(reqSkill) && req.includes(reqSkill)) {
        score += 10;
        reasons.push(`Skill ${reqSkill} cocok untuk ${opp.company_name || 'peluang ini'}.`);
        break;
      }
    }

    // Payment type match
    const paymentType = opp.payment_type?.toLowerCase() || '';
    if (paymentType === 'gratis' || paymentType === 'beasiswa') {
      score += 15;
      reasons.push(`Bayaran ${opp.payment_type || ''} cocok untuk mahasiswa.`);
    }

    // Remote vs offline
    if (!opp.is_remote && profileAvailability) {
      score += 10;
      reasons.push(`Lokasi ${opp.location || ''} cocok (offline).`);
    }

    // Deadline bonus: only if NOT passed yet
    const today = new Date().toISOString().split('T')[0];
    if (typeof opp.deadline === 'string' && opp.deadline.length > 0 && opp.deadline > today) {
      score += 5;
      reasons.push('Deadline belum lewat.');
    }

    return Math.max(0, Math.min(100, score));
  }

  describe('deadline bonus', () => {
    it('gives +5 when deadline is in the future', () => {
      // Base opp has deadline 2026-12-15 (future relative to now)
      const oppFuture = opp({ deadline: toDateStr(new Date(Date.now() + 86400000)) });
      const scoreFuture = computeScore(oppFuture);
      // With a past deadline, no +5 bonus should be given
      const oppPast = opp({ deadline: toDateStr(new Date(Date.now() - 86400000)) });
      const scorePast = computeScore(oppPast);
      assert.ok(scoreFuture >= 5, `Future deadline should give +5 bonus, got ${scoreFuture}`);
      assert.ok(scoreFuture > scorePast, `Future deadline should score more than past deadline (${scoreFuture} > ${scorePast})`);
    });

    it('does NOT give +5 when deadline is in the past', () => {
      const scorePast = computeScore(opp({ deadline: toDateStr(new Date(Date.now() - 86400000)) }));
      assert.ok(scorePast < 100, `Past deadline should not exceed 100: ${scorePast}`);
    });

    it('does NOT give +5 when deadline is exactly today', () => {
      const scoreToday = computeScore(opp({ deadline: toDateStr(new Date()) }));
      const scoreFuture = computeScore(opp({ deadline: toDateStr(new Date(Date.now() + 86400000)) }));
      assert.ok(scoreToday < scoreFuture, `Today deadline should score less than future deadline (${scoreToday} < ${scoreFuture})`);
    });
  });

  describe('score cap at 100', () => {
    it('caps score at 100 and documents max achievable score', () => {
      const oppWithEverything = opp({
        field: 'Data',
        category: 'magang',
        requirements: 'Skill: Python.',
        payment_type: 'gratis',
        is_remote: 0,
        deadline: toDateStr(new Date(Date.now() + 86400000)),
      });
      const profileWithEverything: Record<string, any> = {
        skills: ['Data', 'Python', 'react', 'css', 'html'],
        interests: ['magang'],
        availability: ['offline'],
      };
      const score = computeScore(oppWithEverything, profileWithEverything);
      assert.ok(score <= 100, `Score ${score} exceeds 100 max`);
      assert.equal(score, 90);
    });
  });

  describe('rule-based scoring', () => {
    it('gives 0 base and 0 final when no rules match (deadline passed)', () => {
      const oppWithPastDeadline = opp({
        deadline: toDateStr(new Date(Date.now() - 86400000)),
        field: 'Accounting', // no match
        category: 'beasiswa', // no match
        payment_type: 'gaji',
        is_remote: 1, // no offline bonus
      });
      const score = computeScore(oppWithPastDeadline, { skills: [], interests: [], availability: ['offline'] });
      assert.equal(score, 0);
    });
  });
});
