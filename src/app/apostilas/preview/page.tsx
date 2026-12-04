import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Calculator, PenLine } from "lucide-react";
import StudyShell from "../../study-shell";
import styles from "./workbooks.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia de Apostilas | Meta Aprovação", robots: { index: false, follow: false } };

const workbooks = [
  {
    id: "matematica", title: "Matemática", icon: Calculator, price: "R$ 24,90",
    description: "Revise os fundamentos e pratique com questões no estilo do Vestibulinho.",
    chapters: ["Frações e números decimais", "Razão, proporção e porcentagem", "Geometria plana", "Tabelas e gráficos"],
    sample: "Uma mochila de R$ 120 recebe 15% de desconto. Qual é o preço final?",
    explanation: "15% de R$ 120 corresponde a R$ 18. Subtraindo o desconto, o preço final é R$ 102.",
  },
  {
    id: "portugues", title: "Português", icon: PenLine, price: "R$ 24,90",
    description: "Treine interpretação de texto e veja como a gramática aparece nas questões.",
    chapters: ["Interpretação de texto", "Gêneros textuais", "Coesão e coerência", "Pontuação e efeitos de sentido"],
    sample: "Em “Mesmo com chuva, a feira aconteceu”, que ideia a expressão inicial introduz?",
    explanation: "Uma concessão. A chuva sugere um obstáculo, mas a feira aconteceu apesar dele.",
  },
] as const;

export default async function WorkbooksPreview({ searchParams }: { searchParams: Promise<{ aba?: string; apostila?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { aba, apostila } = await searchParams;
  const library = aba === "minhas";
  const selected = library ? undefined : workbooks.find(book => book.id === apostila);

  return (
    <StudyShell focus menu preview active="workbooks" homeHref="/dashboard/preview">
      <main className={styles.shop}>
        <header className={styles.header}>
          <h1>Apostilas</h1>
          <p>Materiais por matéria para estudar no seu ritmo.</p>
        </header>
        <nav className={styles.tabs} aria-label="Loja de apostilas">
          <Link href="/apostilas/preview" aria-current={library ? undefined : "page"}>Catálogo</Link>
          <Link href="/apostilas/preview?aba=minhas" aria-current={library ? "page" : undefined}>Minhas apostilas</Link>
        </nav>
        {library ? (
          <section className={styles.empty}>
            <BookOpen size={28} aria-hidden="true"/>
            <h2>Sua biblioteca</h2>
            <p>As apostilas compradas aparecerão aqui para baixar.</p>
            <Link className={styles.button} href="/apostilas/preview">Explorar catálogo <ArrowRight size={17} aria-hidden="true"/></Link>
          </section>
        ) : selected ? (
          <section className={styles.detail}>
            <Link href="/apostilas/preview" className={styles.back}><ArrowLeft size={17} aria-hidden="true"/> Voltar ao catálogo</Link>
            <h2>{selected.title} para ETEC</h2>
            <p>{selected.description}</p>
            <h3>Sumário de exemplo</h3>
            <ul>{selected.chapters.map(chapter => <li key={chapter}>{chapter}</li>)}</ul>
            <div className={styles.sample}>
              <h3>Amostra grátis</h3>
              <p>{selected.sample}</p>
              <details><summary>Ver resolução</summary><p>{selected.explanation}</p></details>
            </div>
            <p><strong>{selected.price}</strong> · Preço ilustrativo de compra única</p>
          </section>
        ) : (
          <div className={styles.catalog}>
            {workbooks.map(({ id, title, icon: Icon, price, description }) => (
              <article className={styles.card} data-subject={id} key={id}>
                <div className={styles.display}>
                  <div className={styles.cover} aria-hidden="true">
                    <span>Meta Aprovação</span>
                    <Icon size={30} strokeWidth={1.5}/>
                    <strong>{title}</strong>
                    <span>Vestibulinho ETEC</span>
                  </div>
                  <ul><li>Teoria por assunto</li><li>Exemplos resolvidos</li><li>Exercícios comentados</li></ul>
                </div>
                <div className={styles.info}>
                  <h2>{title} para ETEC</h2>
                  <p>{description}</p>
                  <div className={styles.actions}>
                    <div><strong>{price}</strong><small>Preço ilustrativo</small></div>
                    <Link className={styles.button} href={`/apostilas/preview?apostila=${id}`} aria-label={`Ver detalhes de ${title}`}>Ver detalhes <ArrowRight size={17} aria-hidden="true"/></Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </StudyShell>
  );
}
