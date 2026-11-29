import Link from "next/link";
import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/lib/auth/user";
import { MetaMark } from "./home-art";
import HomeDemo from "./home-demo";
import HomeHeader from "./home-header";
import theme from "./home-theme.module.css";
import styles from "./home.module.css";

const faq = [
  ["O diagnóstico é grátis?", "Sim. Você responde a 10 questões e vê a correção sem precisar assinar o Premium."],
  ["A plataforma tem vínculo com a ETEC ou o IFSP?", "A Meta Aprovação é uma plataforma independente de preparação para esses processos seletivos."],
  ["Quais formas de pagamento são aceitas?", "Você pode pagar o Premium com Pix ou cartão de crédito."],
  ["Posso cancelar? Existe fidelidade ou multa?", "Cancele quando quiser, sem fidelidade ou multa de cancelamento. Peça o cancelamento pelo suporte usando o e-mail da compra para interromper as próximas renovações."],
  ["As questões são de provas anteriores ou inéditas?", "O banco de treino reúne questões inéditas elaboradas a partir dos temas e habilidades cobrados pela ETEC e pelo IFSP. A biblioteca de provas anteriores dá acesso aos cadernos oficiais e gabaritos."],
];

export default async function Home() {
  const user = await getVerifiedUser().catch(() => null);
  if (user?.email_confirmed_at) redirect("/dashboard");
  return <div className={`${theme.homeTheme} ${styles.page}`} data-landing-page>
    <a className={styles.skipLink} href="#conteudo">Pular para o conteúdo</a>
    <HomeHeader><div className={styles.headerInner}>
      <Link href="/" className={styles.brand} aria-label="Meta Aprovação — início"><MetaMark/><span className={styles.brandName}>Meta Aprovação</span></Link>
    </div></HomeHeader>
    <main id="conteudo" tabIndex={-1}>
      <section className={styles.hero}><div className={styles.heroInner}>
        <div className={styles.heroCopy}><h1 className={styles.title}>Seu próximo passo para a ETEC e o IFSP.</h1>
          <p className={styles.intro}>Responda a 10 questões e descubra quais assuntos merecem mais tempo na sua próxima sessão de estudo.</p>
          <Link className={styles.primaryButton} href="/quiz">Fazer diagnóstico grátis</Link></div>
        <HomeDemo/>
      </div></section>
      <section className={styles.landingSection}><h2>Por onde continuar depois do diagnóstico?</h2>
        <p>Conheça os recursos do Premium com estes exemplos de estudo.</p>
        <div className={styles.samples}>
          <article><h3>Radar de conhecimentos</h3><p>Acertos por matéria</p>{[["Matemática",60],["Português",80],["Ciências",40]].map(([name,value])=><div key={name} className={styles.radarRow}>
            <div><span>{name}</span><strong>{value}%</strong></div>
            <progress aria-label={String(name)} max={100} value={value}/>
          </div>)}</article>
          <article><h3>Plano de estudos</h3><p>Sua semana de prática</p><dl><dt>Segunda · 20 min</dt><dd>Resolver questões de porcentagem</dd><dt>Quarta · 15 min</dt><dd>Revisar interpretação de texto</dd></dl></article>
          <article><h3>Flashcards</h3><p>Revisão de matemática</p><strong>Como transformar uma fração em porcentagem?</strong><details><summary>Revelar resposta</summary>Divida o numerador pelo denominador e multiplique por 100.</details></article>
        </div></section>
      <section className={styles.landingSection}><h2>500 questões comentadas em cinco matérias</h2>
        <p>A equipe da Meta Aprovação organiza o banco com base em provas anteriores da ETEC e do IFSP. Usamos inteligência artificial na elaboração e na revisão editorial das questões, dos gabaritos e das explicações.</p>
      </section>
      <section className={styles.landingSection}><h2>Escolha como estudar</h2><div className={styles.plans}>
        <article><h3>Gratuito</h3><p>R$ 0</p><ul><li>10 questões por dia</li><li>1 simulado rápido por dia</li><li>Histórico e correção explicada</li></ul><Link href="/quiz">Fazer diagnóstico grátis</Link></article>
        <article className={styles.featured}>
          <h3>Premium</h3><p><strong>R$ 23,98</strong>/mês</p>
          <ul>
            <li>Questões e simulados <strong>sem limite diário</strong></li>
            <li>Simulados completos com o <strong>tempo da prova</strong></li>
            <li><strong>Simulados personalizados</strong> por matéria, assunto e dificuldade</li>
            <li><strong>Plano de estudos</strong> ajustado aos dias e horários disponíveis</li>
            <li>Revisão programada com <strong>flashcards</strong></li>
            <li><strong>Radar de conhecimentos</strong> para identificar o que reforçar</li>
            <li>Calendário com datas de provas e inscrições</li>
            <li>Biblioteca de provas anteriores e gabaritos</li>
          </ul>
          <p>Pix ou cartão. <strong>Cancele quando quiser.</strong></p>
          <Link className={styles.primaryButton} href="/premium">Conhecer o Premium</Link>
        </article>
      </div></section>
      <section className={styles.landingSection}><h2>Perguntas frequentes</h2>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
      <section className={styles.finalCall} aria-labelledby="final-call-title">
        <div className={styles.finalCallInner}>
          <div><h2 id="final-call-title">Comece pelo diagnóstico.</h2>
            <p>Descubra por onde começar a estudar para a ETEC ou o IFSP.</p></div>
          <ol className={styles.finalSteps}>
            <li>Responda a 10 questões.</li>
            <li>Confira seus acertos e leia as explicações.</li>
            <li>Escolha o primeiro assunto para revisar.</li>
          </ol>
          <Link className={styles.primaryButton} href="/quiz">Fazer diagnóstico grátis</Link>
        </div>
      </section>
    </main></div>;
}
