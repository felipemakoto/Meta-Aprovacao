import test from "node:test";
import assert from "node:assert/strict";
import { etecQuestions } from "../scripts/content/illustrated-etec.mjs";
import { reviewIllustratedQuestion } from "../scripts/content/illustrated-etec-corrections.mjs";

const number = value => Number(String(value).split(" ")[0].replaceAll(".", "").replace(",", "."));
const sum = values => values.reduce((total, value) => total + value, 0);
const expected = {
  "Teorema de Pitágoras": q => Math.hypot(q.base, q.height) / 2,
  "Área de triângulos": q => q.base * q.height / 2 - q.cut,
  "Porcentagem e gráficos": q => (sum(q.series[1]) / sum(q.series[0]) - 1) * 100,
  "Proporcionalidade e conversão": q => 3 * Number(q.statement.match(/média de (\d+)/)[1]) - number(q.rows[0][1]) / 1000 - number(q.rows[1][1]),
  "Semelhança de triângulos": q => number(q.rows[0][1]) * number(q.rows[2][1]) / number(q.rows[1][1]),
  "Evaporação e controle experimental": q => q.series[0][1] - q.series[0][0],
  "Energia elétrica": q => (q.series[0][0] - q.series[0][1]) * number(q.rows[2][1]),
  "Densidade e deslocamento": q => number(q.rows[2][1]) / (number(q.rows[1][1]) - number(q.rows[0][1])),
  "Escala e percurso": q => sum(q.turns) * 250 / 1000,
  "Distribuição de chuvas": q => (q.series[0][0] + q.series[0][3]) / sum(q.series[0]),
  "Densidade demográfica": q => q.rows.map(([, label]) => label.match(/\d+/g).map(Number))
    .reduce(([p, a], [population, area]) => [p + population, a + area], [0, 0]).reduce((p, area) => p / area),
};

test("o lote tem cinco alternativas distintas e os gabaritos numéricos conferem com os dados das figuras", () => {
  assert.equal(etecQuestions.length, 500);
  let verified = 0;
  for (const question of etecQuestions) {
    assert.equal(question.options.length, 5);
    assert.equal(new Set(question.options).size, 5);
    const calculate = expected[question.topic];
    if (!calculate) continue;
    const [answer] = question.options;
    const fraction = question.topic === "Distribuição de chuvas" ? answer.split("/").map(Number) : null;
    const correct = fraction ? fraction[0] / fraction[1] : number(answer);
    assert.ok(Math.abs(correct - calculate(question)) < 0.001, question.title);
    verified++;
  }
  assert.equal(verified, 220);
});

test("a correção de evaporação identifica o par de controle e mantém gráfico, resultado e alternativa em acordo", () => {
  const questions = etecQuestions.filter(question => question.topic === "Evaporação e controle experimental");
  assert.equal(questions.length, 20);
  for (const question of questions) {
    const revised = reviewIllustratedQuestion(question);
    const [wind, still, covered] = revised.series[0];
    assert.deepEqual(revised.rows.slice(0, 3).map(([, amount]) => number(amount)), [wind, still, covered]);
    const initial = number(revised.rows[3][1]);
    const difference = (initial - wind) - (initial - still);
    assert.equal(revised.options[0], `A e B, ${difference} mL.`);
    assert.ok(revised.explanation.includes(`${initial} − ${wind} = 28 mL`));
    assert.ok(revised.explanation.includes(`${initial} − ${still} = 10 mL`));
    assert.equal(new Set(revised.options).size, 5);
  }
});
