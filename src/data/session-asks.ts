import { isAskStalled, type Ask, type AskAnswer, type AskQuestion, type CohubClient } from "@neta-art/cohub";
import type { QueryClient } from "@tanstack/react-query";

export const asksKey = (sessionId: string) => [`session:${sessionId}:asks`] as const;

export function rememberAsk(cache: QueryClient, ask: Ask) {
  const key = asksKey(ask.sessionId);
  void cache.cancelQueries({ queryKey: key });
  cache.setQueryData<Ask[]>(key, (current = []) => {
    const others = current.filter((item) => item.id !== ask.id);
    return ask.status === "pending" || isAskStalled(ask) ? [ask, ...others] : others;
  });
}

export type PickValue = string | number | boolean;
export type AnswerDraft = { picks?: PickValue[]; text?: string };

export function togglePick(question: AskQuestion, picks: PickValue[], value: PickValue): PickValue[] {
  if (picks.includes(value)) return picks.filter((pick) => pick !== value);
  return question.type === "choice" && question.multiple ? [...picks, value] : [value];
}

export function askAnswers(questions: Ask["questions"], drafts: Map<string, AnswerDraft>): Record<string, AskAnswer> | null {
  const answers = new Map<string, AskAnswer>();
  for (const [id, question] of Object.entries(questions)) {
    const { picks = [], text } = drafts.get(id) ?? {};
    const note = text?.trim() ? { text: text.trim() } : {};
    const pick = picks[0];
    if (pick === undefined) {
      if (!note.text) return null;
      answers.set(id, { type: "text", text: note.text });
    } else if (question.type === "choice" && question.multiple) {
      answers.set(id, { type: "choices", choices: picks.map(String), ...note });
    } else if (typeof pick === "boolean") answers.set(id, { type: "noul", noul: pick, ...note });
    else if (typeof pick === "number") answers.set(id, { type: "score", score: pick, ...note });
    else answers.set(id, { type: "choice", choice: pick, ...note });
  }
  return Object.fromEntries(answers);
}

export async function resolveAsk(client: CohubClient, ask: Ask, action: "answer" | "retry" | "cancel", drafts: Map<string, AnswerDraft>): Promise<Ask> {
  const session = client.space(ask.spaceId).session(ask.sessionId);
  if (action === "cancel") return session.cancelAsk(ask.id);
  const answers = action === "retry" ? ask.answers : askAnswers(ask.questions, drafts);
  if (!answers) throw new Error("Missing answers");
  return session.answerAsk(ask.id, answers);
}
