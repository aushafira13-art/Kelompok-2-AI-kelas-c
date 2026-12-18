import { generateJson } from "@/lib/ai";
import { getDocumentText } from "@/lib/documents";
import { flashcardsMessages } from "@/lib/prompts";
import { validateFlashcardSet } from "@/lib/schemas";
import { badRequest, failureResponse, field, intField, readJson } from "@/lib/http";
import { guardAi } from "@/lib/guard";


export const maxDuration = 120;

export async function POST(request: Request) {
  const guard = await guardAi(request, "flashcards");
  if ("response" in guard) return guard.response;
  const { userId } = guard;

  const body = await readJson(request);
  if (!body) return badRequest("Expected a JSON body.");

  const documentId = field(body, "documentId", { max: 80, min: 0 });

  let source = field(body, "source", { max: 24_000, min: 3 });
  if (!source && documentId) {
    source = await getDocumentText(userId, documentId);
    if (!source) return badRequest("That document is no longer available — upload it again.");
  }
  if (!source) return badRequest("Give a topic, paste notes, or pick a document first.");

  const count = intField(body, "count", { min: 4, max: 20, fallback: 10 });

  try {
    const { data, model } = await generateJson(
      flashcardsMessages(source, count),
      validateFlashcardSet,
      { maxTokens: 3000, temperature: 0.4 },
    );

    return Response.json({
      set: {
        title: data.title,
        cards: data.cards.map((card, index) => ({
          id: `card-${index + 1}`,
          ...card,
        })),
      },
      model,
    });
  } catch (error) {
    return failureResponse(error);
  }
}
