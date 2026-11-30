import Result from "../result";
import { getVerifiedUser } from "@/lib/auth/user";
import { readStudyEmailReminder } from "@/lib/data/study-email";
export const metadata = { title: "Resultado salvo | Meta Aprovação", robots: { index: false, follow: false } };
export default async function SavedResultPage({ searchParams }: { searchParams: Promise<{ review?: string; inicio?: string }> }) {
  const { review, inicio } = await searchParams;
  const intro = inicio === "1";
  const initialReview = review === "errors" || review === "all" ? review : undefined;
  const user = intro && !initialReview ? await getVerifiedUser().catch(() => null) : null;
  const emailReminder = user?.email_confirmed_at ? await readStudyEmailReminder(user.id).catch(() => null) : null;
  return <Result saved intro={intro} continueHref={intro ? "/dashboard" : undefined} initialReview={initialReview} emailReminder={emailReminder} />;
}
