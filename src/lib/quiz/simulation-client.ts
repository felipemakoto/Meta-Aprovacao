import { parseSimulationState } from "./simulation-contract";

export async function startSimulation(id: string) {
  const response = await fetch("/api/simulations", {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "start", id }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (body?.error === "daily_simulation_limit") {
      throw new Error("Você já iniciou o simulado de hoje. O limite renova à meia-noite de São Paulo. Tentativas abertas e a revisão continuam disponíveis.");
    }
    if (response.status === 401) throw new Error("Entre novamente para iniciar um simulado.");
    if (response.status === 429) throw new Error("Aguarde um minuto para tentar novamente.");
    throw new Error("Não foi possível iniciar. O conteúdo pode estar em revisão.");
  }
  const state = parseSimulationState(await response.json());
  return "/simulados/" + ("quiz" in state ? state.quiz.id : state.result.id);
}
