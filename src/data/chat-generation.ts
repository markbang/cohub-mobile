import type { Ask, CohubClient, PublicGenerationDeclaration, SessionTurnRecord } from "@neta-art/cohub";

export function textGenerationModels(models: PublicGenerationDeclaration[]): PublicGenerationDeclaration[] {
  return models.filter(({ hidden, content, parameters }) => !hidden && content.input.some((input) => input.type === "text")
    && !content.input.some((input) => input.type !== "text" && (input.required || (input.min ?? 0) > 0))
    && Object.values(parameters ?? {}).every((param) => param.optional || param.default !== undefined));
}

export function generationTaskIds(turns: readonly SessionTurnRecord[]): string[] {
  const ids = new Set<string>();
  for (const { meta, executionKind } of turns) {
    if (executionKind !== "direct_generation") continue;
    const tasks = Array.isArray(meta?.generationTaskIds) ? meta.generationTaskIds : [meta?.generationTaskId];
    for (const id of tasks) if (typeof id === "string" && id) ids.add(id);
  }
  return [...ids];
}

type GenerationInput = { spaceId: string; model: string; text: string; count: number };

function generationRequest({ spaceId, model, text, count }: GenerationInput) {
  if (!text.trim() || !model || !spaceId || !Number.isInteger(count) || count < 1 || count > 16) throw new Error("Invalid generation request");
  return { model, count, content: [{ type: "text" as const, text: text.trim() }] };
}

export function estimateGeneration(client: CohubClient, input: GenerationInput, signal: AbortSignal) {
  return client.generations.estimate({ spaceId: input.spaceId, ...generationRequest(input) }, { signal });
}

export async function generate(client: CohubClient, input: GenerationInput & { sessionId: string; clientMessageId: string }): Promise<{ sessionId: string; ids: string[]; ask?: Ask }> {
  const { spaceId, sessionId, clientMessageId } = input;
  const result = await client.space(spaceId).prompt({ mode: "create", sessionId: sessionId || null, clientMessageId, generation: generationRequest(input) });
  if (result.mode === "held") return { sessionId: result.sessionId, ids: [], ask: result.ask };
  if (result.mode !== "immediate" || !result.execution) throw new Error("Missing generation task IDs");
  return { sessionId: result.session.id, ids: result.execution.taskRunIds ?? [result.execution.taskRunId] };
}
