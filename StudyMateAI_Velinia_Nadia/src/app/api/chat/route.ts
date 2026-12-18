import { aiConfig, assertConfigured, modelChain } from "@/lib/config";
import { getDocumentText } from "@/lib/documents";
import { guardAi } from "@/lib/guard";
import { getMode } from "@/lib/modes";


export const maxDuration = 120;

type ChatMessage = { role: "user" | "assistant"; content: string };

type ChatBody = {
  mode?: string;
  messages?: ChatMessage[];
  documentId?: string;
};

const MAX_MESSAGES = 40;
const MAX_CHARS_PER_MESSAGE = 20_000;

function sanitize(messages: unknown): ChatMessage[] | null {
  if (!Array.isArray(messages)) return null;
  const clean: ChatMessage[] = [];
  for (const raw of messages.slice(-MAX_MESSAGES)) {
    if (!raw || typeof raw !== "object") return null;
    const { role, content } = raw as ChatMessage;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string" || content.trim().length === 0) return null;
    clean.push({ role, content: content.slice(0, MAX_CHARS_PER_MESSAGE) });
  }
  if (clean.length === 0 || clean[clean.length - 1].role !== "user") return null;
  return clean;
}

type UpstreamResult =
  | { ok: true; response: Response; model: string }
  | { ok: false; status: number; detail: string };

async function callGateway(
  model: string,
  messages: ChatMessage[],
  systemPrompt: string,
  temperature: number,
): Promise<UpstreamResult> {
  try {
    const response = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiConfig.apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: true,
        temperature,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
      }),
    });

    if (response.ok && response.body) {
      return { ok: true, response, model };
    }

    const text = await response.text().catch(() => "");
    return { ok: false, status: response.status, detail: text.slice(0, 600) };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";
    console.error("[chat] gateway unreachable", detail);
    return {
      ok: false,
      status: 502,
      detail: "gateway unreachable",
    };
  }
}

export async function POST(request: Request) {
  const guard = await guardAi(request, "chat");
  if ("response" in guard) return guard.response;
  const { userId } = guard;

  const configError = assertConfigured();
  if (configError) {
    return Response.json({ error: configError }, { status: 500 });
  }

  let body: ChatBody;
  try {
    body = (await request.json()) as ChatBody;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const messages = sanitize(body.messages);
  if (!messages) {
    return Response.json(
      { error: "messages must be a non-empty array ending with a user message." },
      { status: 400 },
    );
  }

  const mode = getMode(body.mode);
  const temperature = mode.id === "quiz" ? 0.5 : 0.4;

  let systemPrompt = mode.systemPrompt;
  const documentId =
    typeof body.documentId === "string" ? body.documentId.slice(0, 80) : null;
  if (documentId) {
    const documentText = await getDocumentText(userId, documentId);
    if (!documentText) {
      return Response.json(
        { error: "That document is no longer available — upload it again." },
        { status: 400 },
      );
    }
    systemPrompt += `\n\nThe student attached the following document. Ground your answers in it, quote from it when useful, and say plainly when the answer is not in the document.\n\n<document>\n${documentText}\n</document>`;
  }

  let lastFailure: { status: number; detail: string } | null = null;

  for (const model of modelChain) {
    const result = await callGateway(model, messages, systemPrompt, temperature);

    if (result.ok) {
      return new Response(result.response.body, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
          "X-Studymate-Model": result.model,
        },
      });
    }

    lastFailure = { status: result.status, detail: result.detail };

    // Only a server-side upstream failure is worth retrying on another model.
    // 4xx (bad key, bad request) would fail identically everywhere.
    if (result.status < 500) break;
  }

  if (lastFailure) {
    console.error("[chat] upstream failure", lastFailure.status, lastFailure.detail);
  }

  return Response.json(
    {
      error:
        lastFailure && lastFailure.status < 500
          ? "The AI provider rejected that request. Try rephrasing it."
          : "The AI provider is unavailable right now. Try again shortly.",
    },
    { status: 502 },
  );
}
