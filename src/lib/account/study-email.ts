import { createHash } from "node:crypto";
import { trainingHref } from "../quiz/training-link.ts";

export function studyEmailMessage(origin: string, day: number) {
  const subject = day === 1 ? "Seu próximo treino está pronto" : "Quer retomar seus estudos?";
  const practiceUrl = new URL(trainingHref("email"), origin);
  const settingsUrl = new URL("/configuracoes?secao=notifications", origin);
  return {
    subject,
    text: `Reserve alguns minutos para praticar questões com correção comentada quando for um bom momento para você.\n\nAbrir meu treino: ${practiceUrl.href}\n\nVocê ativou os lembretes de estudo na Meta Aprovação. Para desativar, acesse ${settingsUrl.href}.`,
  };
}

export async function sendStudyEmail(config: { origin: string; apiKey: string; from: string }, userId: string, day: number, to: string, request = fetch) {
  const id = createHash("sha256").update(`study-email:${userId}:${day}`).digest("hex");
  const response = await request("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `study-email/${id}`,
    },
    body: JSON.stringify({ from: config.from, to: [to], ...studyEmailMessage(config.origin, day) }),
    signal: AbortSignal.timeout(7000),
  });
  if (response.ok) return true;
  if (response.status < 500 && ![401, 403, 409, 429].includes(response.status)) return false;
  throw Error("study_email_delivery_unavailable");
}
