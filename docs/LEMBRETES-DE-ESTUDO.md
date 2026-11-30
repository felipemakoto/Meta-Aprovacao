# Lembretes de estudo

O aluno pode ativar os e-mails no diagnóstico salvo e em Meus estudos. Depois da ativação, o convite some e o controle fica em Configurações → Notificações. A série considera os dias 1, 3 e 7 após o primeiro diagnóstico salvo, no horário de Brasília. A fila roda entre 18h e 21h. Ela pula alunos que já estudaram no dia e respeita o horário de silêncio. Cada e-mail abre o treino recomendado. Se a sessão tiver expirado, a entrada por e-mail ou Google retoma o mesmo destino.

## Publicação

1. Aplique a migração `20261129016000_study_email_reminders.sql`.
2. Configure `STUDY_EMAIL_RESEND_API_KEY`, `STUDY_EMAIL_FROM` (remetente verificado), `STUDY_EMAIL_JOB_SECRET` (segredo aleatório com pelo menos 32 caracteres) e `APP_ORIGIN` (origem HTTPS do produto) no servidor.
3. No Vault do Supabase, configure `study_email_job_url` com a URL HTTPS de produção terminada em `/api/internal/study-email` e `study_email_job_secret` com o mesmo segredo do servidor.
4. Após validar a URL e a configuração, use `supabase/operations/enable_study_email_reminders.sql` para agendar o envio. Para pausar, desative o job `meta-study-email-reminders` no Supabase Cron.

O status do worker retorna somente contagens da execução. A fila guarda o estado de entrega e consulta o endereço confirmado imediatamente antes do envio. A chave de idempotência evita duplicação quando o provedor recebe o e-mail e a atualização da fila precisa ser repetida.

## Push diário da ofensiva

Configurações → Notificações tem um controle de push por aparelho. O aviso é reservado uma vez por conta e por dia, entre 18h e 21h de Brasília, se o aluno estudou ontem e ainda pode manter a sequência hoje. O horário de silêncio é respeitado. O aviso abre o treino recomendado. No iPhone, abra pelo app instalado na Tela de Início em uma versão compatível.

Para publicar, aplique `20261129017000_daily_streak_push.sql` e configure `STUDY_PUSH_PUBLIC_KEY`, `STUDY_PUSH_PRIVATE_KEY`, `STUDY_PUSH_SUBJECT` (contato operacional em formato `mailto:`) e `STUDY_PUSH_JOB_SECRET`. Gere o par VAPID com `npx web-push generate-vapid-keys` em um terminal privado. No Vault, configure `study_push_job_url` com a URL HTTPS terminada em `/api/internal/study-push` e `study_push_job_secret` com o mesmo segredo do servidor. Após testar em um aparelho de teste, agende com `supabase/operations/enable_study_streak_push.sql`.
