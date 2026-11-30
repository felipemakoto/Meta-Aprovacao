"use client";

import { useEffect } from "react";
import { recordRetentionEvent } from "@/lib/retention-events";
import type { TrainingOrigin } from "@/lib/quiz/training-link";

export default function StudyReturnObserver({ origin = null }: { origin?: TrainingOrigin | null }) {
  useEffect(() => {
    const record = () => recordRetentionEvent(origin === "email" ? "return_email" : origin === "push" ? "return_push" : "return_direct");
    record();
    window.addEventListener("meta:analytics-consent", record);
    return () => window.removeEventListener("meta:analytics-consent", record);
  }, [origin]);
  return null;
}
