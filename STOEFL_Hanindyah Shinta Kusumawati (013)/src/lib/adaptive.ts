export function probCorrect(theta: number, b: number): number {
  return 1 / (1 + Math.exp(-(theta - b)));
}

export function updateTheta(theta: number, b: number, correct: 0 | 1, questionCount: number): number {
  const k = 0.4 / (1 + questionCount * 0.1);
  return theta + k * (correct - probCorrect(theta, b));
}

export function pickNextQuestion(
  theta: number,
  questions: { id: string | number; b: number }[],
  answeredIds: Array<string | number>
): { id: string | number; b: number } | null {
  const answered = new Set(answeredIds);
  let best: { id: string | number; b: number } | null = null;
  let bestDiff = Infinity;
  for (const q of questions) {
    if (answered.has(q.id)) continue;
    const diff = Math.abs(q.b - theta);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = q;
    }
  }
  return best;
}

export function thetaToToeflScore(theta: number, questionCount: number): { min: number; max: number } {
  const clamped = Math.min(Math.max(theta, -3), 3);
  const center = 310 + (clamped + 3) / 6 * 367;
  const margin = Math.max(15, 60 / (1 + questionCount * 0.15));
  return {
    min: Math.max(310, Math.round(center - margin)),
    max: Math.min(677, Math.round(center + margin)),
  };
}
