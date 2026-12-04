import { notFound } from "next/navigation";
import QRCode from "qrcode";
import StudyShell from "@/app/study-shell";
import PaymentForm from "../payment-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia da contratação | Meta Aprovação", robots: { index: false, follow: false } };

export default async function PaymentPreview() {
  if (process.env.NODE_ENV !== "development") notFound();

  const code = "META APROVACAO | PIX DEMONSTRATIVO | SEM VALOR DE PAGAMENTO";
  const qrImage = await QRCode.toDataURL(code, { width: 320, margin: 4, errorCorrectionLevel: "M" });

  return (
    <StudyShell focus plain preview homeHref="/dashboard/preview">
      <PaymentForm enabled preview={{ code, qrImage }} email="aluno@example.test" clientId=""/>
    </StudyShell>
  );
}
