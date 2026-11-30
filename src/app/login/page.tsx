import { getVerifiedUser } from "@/lib/auth/user";
import { redirect } from "next/navigation";
import LoginForm from "./login-form";
import styles from "../cadastro/signup.module.css";
import { trainingHref, trainingOrigin } from "@/lib/quiz/training-link";
export const dynamic = "force-dynamic";
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ continuar?: string; origem?: string }> }) {
  let user: Awaited<ReturnType<typeof getVerifiedUser>>;
  try { user = await getVerifiedUser(); } catch {
    return <section><h1 className={styles.title}>Tente novamente</h1><p className={styles.subtitle}>Não foi possível verificar sua sessão agora.</p><a className={styles.skip} href="/login">Tentar novamente</a></section>;
  }
  const { continuar, origem } = await searchParams;
  const origin = trainingOrigin(origem);
  const destination = continuar === "treino" ? trainingHref(origin) : undefined;
  if (user?.email_confirmed_at) redirect(destination ?? "/dashboard");
  return <LoginForm destination={destination} trainingOrigin={origin} />;
}
