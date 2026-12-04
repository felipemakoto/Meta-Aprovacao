const reviewedTopics = new Set([
  "Evaporação e controle experimental",
  "Escala e percurso",
  "Semelhança de triângulos",
  "Direitos e participação",
  "Relações tróficas",
]);

export function reviewIllustratedQuestion(item) {
  if (!reviewedTopics.has(item.topic)) return null;

  switch (item.topic) {
    case "Evaporação e controle experimental": {
      const [wind, still] = item.series[0];
      const initial = wind + 28;
      return {
        ...item,
        statement: "O gráfico mostra quanto de água restou após o mesmo tempo de teste. Qual par de recipientes permite comparar só o efeito do vento, e quantos mililitros a mais evaporaram no recipiente exposto ao vento?",
        explanation: `A e B ficaram abertos e começaram com ${initial} mL. No A evaporaram ${initial} − ${wind} = 28 mL. No B evaporaram ${initial} − ${still} = 10 mL. Assim, evaporaram 18 mL a mais no A. O C estava tampado e não isola o efeito do vento.`,
        options: ["A e B, 18 mL.", "A e B, 28 mL.", "A e B, 10 mL.", "A e C, 26 mL.", "B e C, 8 mL."],
        legend: ["Volume de água restante"],
      };
    }
    case "Escala e percurso":
      return { ...item, visual: "routeReviewed" };
    case "Semelhança de triângulos":
      return {
        ...item,
        visual: "shadowsReviewed",
        statement: "Os raios solares incidem na mesma direção e o chão é plano. Com base nas medidas da haste e das duas sombras, qual é a altura da árvore?",
      };
    case "Direitos e participação":
      return {
        ...item,
        rows: item.rows.map(([date, detail]) => [date, date === "1988"
          ? "A Constituição manteve o voto facultativo para pessoas analfabetas, restabelecido em 1985."
          : detail]),
      };
    case "Relações tróficas":
      return {
        ...item,
        statement: "Se a população de pássaros cair, qual é o efeito direto sobre os insetos mostrado pela teia, mantidas as demais condições?",
        explanation: "Na teia, os pássaros consomem os insetos. Com menos pássaros, a pressão de predação sobre os insetos diminui.",
      };
  }
}
