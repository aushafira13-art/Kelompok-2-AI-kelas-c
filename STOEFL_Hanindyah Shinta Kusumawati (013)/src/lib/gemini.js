const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

async function callGemini({ system, prompt, includeThinkingConfig }) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (!apiKey || !model) {
    throw new Error('GEMINI_API_KEY or GEMINI_MODEL is not configured');
  }

  const generationConfig = {
    maxOutputTokens: 500,
  };

  if (includeThinkingConfig) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${GEMINI_ENDPOINT}/${model}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: system }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 400 && includeThinkingConfig) {
        const body = await response.text().catch(() => '');
        if (/thinkingconfig/i.test(body)) {
          return callGemini({
            system,
            prompt,
            includeThinkingConfig: false,
          });
        }
      }

      throw new Error(`Gemini API error ${response.status}`);
    }

    const data = await response.json().catch(() => null);
    const candidate = data && data.candidates && data.candidates[0];
    const parts = candidate && candidate.content ? candidate.content.parts : null;
    const text = Array.isArray(parts)
      ? parts
          .map((part) => (part && typeof part.text === 'string' ? part.text : ''))
          .join('')
          .trim()
      : '';

    if (!text) {
      throw new Error('Gemini API returned no text');
    }

    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateText({ system, prompt }) {
  if (!system || !prompt) {
    throw new Error('system and prompt are required');
  }

  return callGemini({ system, prompt, includeThinkingConfig: true });
}