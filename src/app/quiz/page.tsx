import type { Metadata } from "next";
import { getVerifiedUser } from "@/lib/auth/user";
import Quiz from "./quiz";
export const metadata: Metadata = { title: "Quiz diagnóstico | Meta Aprovação", robots: { index: false, follow: false } };
export default async function QuizPage() {
  const user = await getVerifiedUser().catch(() => null);
  return <Quiz signedIn={!!user?.email_confirmed_at}/>;
}
