export type TrainingOrigin = "email" | "push";
export type TrainingHref = "/questoes?treino=1" | `/questoes?treino=1&origem=${TrainingOrigin}`;

export function trainingOrigin(value: unknown): TrainingOrigin | null {
  return value === "email" || value === "push" ? value : null;
}

export function trainingHref(origin: TrainingOrigin | null): TrainingHref {
  return origin ? `/questoes?treino=1&origem=${origin}` : "/questoes?treino=1";
}

export function trainingLoginHref(origin: TrainingOrigin | null) {
  return origin ? `/login?continuar=treino&origem=${origin}` : "/login?continuar=treino";
}
