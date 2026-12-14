import type { CohubClient, PublicGenerationDeclaration, SessionTurnRecord } from "@neta-art/cohub";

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

export async function generate(client: CohubClient, input: { spaceId: string; sessionId: string; model: string; text: string; count: number; clientMessageId: string }): Promise<{ sessionId: string; ids: string[] }> {
  const { spaceId, sessionId, model, text, count, clientMessageId } = input;
  if (!text.trim() || !model || !spaceId || !Number.isInteger(count) || count < 1 || count > 16) throw new Error("Invalid generation request");
  const result = await client.space(spaceId).prompt({ mode: "create", sessionId: sessionId || null, clientMessageId,
    generation: { model, count, content: [{ type: "text", text: text.trim() }] },
  });
  if (result.mode !== "immediate" || !result.execution) throw new Error("Missing generation task IDs");
  return { sessionId: result.session.id, ids: result.execution.taskRunIds ?? [result.execution.taskRunId] };
}
