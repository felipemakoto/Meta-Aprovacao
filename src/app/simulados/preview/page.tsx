import { notFound } from "next/navigation";
import Simulations from "../simulations";
import SimulationSession from "../simulation-session";
import { demoSimulations, previewCorrection, previewSimulation } from "../simulation-preview";
export const dynamic="force-dynamic";
export default async function Preview({ searchParams }: { searchParams: Promise<{ limit?: string; treino?: string; resultado?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const query = await searchParams;
  const quick = demoSimulations.find(item => item.count === 10 && item.subject === null);
  if (quick && (query.resultado === "revisao" || query.resultado === "prova")) {
    const state = previewSimulation(quick);
    if ("quiz" in state) return <SimulationSession preview initial={previewCorrection(state, state.quiz.questions.map((question, index) => ({
      questionId: question.id, answer: query.resultado === "revisao" && index < 3 ? "A" : "B",
    })))} />;
  }
  if (query.treino === "rapido" && query.limit !== "1" && quick) return <SimulationSession preview initial={previewSimulation(quick)} />;
  return <Simulations preview limitReached={query.limit === "1"}/>;
}
