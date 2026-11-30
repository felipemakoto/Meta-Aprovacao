export function offerSource(value: unknown) {
  return value === "cadastro" || value === "diagnostico" || value === "simulado" ? value : null;
}

export type OfferSource = NonNullable<ReturnType<typeof offerSource>>;
