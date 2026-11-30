import { notFound } from "next/navigation";
import StudyShell from "../../study-shell";
import StudyEmailReminder from "../../study-email-reminder";
import StudyPushReminder from "../../study-push-reminder";
import styles from "../settings.module.css";
import SettingsPanel from "../settings-panel";

export default async function SettingsPreview({searchParams}:{searchParams:Promise<{perfil?:string}>}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const {perfil}=await searchParams;
  if(perfil==="1")return <StudyShell active="account" focus menu plain preview homeHref="/dashboard/preview">
    <main>
      <SettingsPanel email="marina@example.test" google={false} plan="normal" until={null}
        emailReminder={{enabled:false,available:true}} previewProfile={{nickname:"Marina Santos",avatarVersion:null,theme:"light",reduceMotion:false}}/>
      <p className={styles.page}>Prévia com dados ilustrativos.</p>
    </main>
  </StudyShell>;
  return <StudyShell active="account" focus menu plain preview>
    <main className={styles.page}>
      <header className={styles.heading}><h1>Notificações</h1></header>
      <p>Prévia local. Nenhum lembrete real será enviado.</p>
      <StudyEmailReminder enabled={false} available settings preview />
      <StudyPushReminder preview />
    </main>
  </StudyShell>;
}
