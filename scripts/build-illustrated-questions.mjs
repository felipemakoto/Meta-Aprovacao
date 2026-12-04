import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { etecQuestions } from "./content/illustrated-etec.mjs";
import { etecComicPicture, etecPicture } from "./content/illustrated-etec-figures.mjs";
import { reviewIllustratedQuestion } from "./content/illustrated-etec-corrections.mjs";

const assetDir = "public/images/questoes/ilustradas";
const corrections = process.argv.includes("--corrigir-etec");
const comic = process.argv.includes("--arte-tirinhas");
const etec = corrections || comic || process.argv.includes("--etec");
const retiredPrefix = corrections ? "a1157100" : "a1157000";
const publishedPrefix = corrections ? "a1157200" : "a1157100";
const migration = corrections ? "supabase/migrations/20261203124631_illustrated_etec_editorial_fixes.sql"
  : etec ? "supabase/migrations/20261203123627_illustrated_etec_revision.sql"
  : "supabase/migrations/20261203122525_illustrated_question_bank.sql";
const check = process.argv.includes("--check");
const letters = "ABCDE";
const marker = "\n\nDados da figura: ";
const examples = ["Arara", "Cedro", "Ipê", "Lago", "Jatobá", "Flores", "Pinhal", "Sol", "Horizonte", "Serra",
  "Aurora", "Campo", "Rio", "Águas", "Ponte", "Vila", "Bosque", "Vale", "Pomar", "Nascente"];

function numeric(topic, statement, title, rows, correct, unit, explanation) {
  const step = topic === "Escala cartográfica" ? 100 : topic === "Densidade demográfica" ? 10 : 1;
  const options = [correct, correct - 2 * step, correct + 2 * step, correct - step, correct + 4 * step]
    .map(value => `${value}${unit ? ` ${unit}` : ""}`);
  return { topic, statement, title, rows, options, explanation };
}

function verbal(topic, statement, title, rows, options, explanation) {
  return { topic, statement, title, rows, options, explanation };
}

const subjects = {
  matematica: [
    n => numeric("Leitura de gráficos", "Quantos livros a turma pegou emprestado a mais na quarta-feira do que na segunda-feira?", "Empréstimos da turma", [["Segunda", n + 5], ["Terça", n + 7], ["Quarta", 2 * n + 8]], n + 3, "livros", `A diferença é ${2 * n + 8} − ${n + 5} = ${n + 3} livros.`),
    n => numeric("Área de retângulos", "Qual é a área total do canteiro retangular?", "Medidas do canteiro", [["Comprimento", `${n + 5} m`], ["Largura", "4 m"]], (n + 5) * 4, "m²", `Multiplique comprimento por largura: ${n + 5} × 4 = ${(n + 5) * 4} m².`),
    n => numeric("Média aritmética", "Qual foi a média de pontos nas três rodadas?", "Pontuação por rodada", [["Primeira", n + 2], ["Segunda", n + 5], ["Terceira", n + 8]], n + 5, "pontos", `A soma é ${3 * (n + 5)}. Dividida por três, resulta em ${n + 5} pontos.`),
    n => numeric("Proporcionalidade direta", "Mantendo o mesmo preço por unidade, quanto custam cinco cadernos?", "Preço dos cadernos", [["Quantidade", "2 cadernos"], ["Preço conjunto", `R$ ${2 * (n + 4)}`]], 5 * (n + 4), "reais", `Cada caderno custa ${n + 4} reais. Cinco custam ${5 * (n + 4)} reais.`),
    n => numeric("Perímetro", "Quantos metros de fita são necessários para contornar todo o cartaz retangular?", "Medidas do cartaz", [["Comprimento", `${n + 4} m`], ["Largura", "3 m"]], 2 * (n + 7), "m", `Some dois comprimentos e duas larguras: 2 × (${n + 4} + 3) = ${2 * (n + 7)} m.`),
  ],
  portugues: [
    (n, name) => verbal("Finalidade comunicativa", "Qual é a principal finalidade do texto exibido?", `Mural da escola ${name}`, [["Aviso", "Traga sua garrafa reutilizável para a caminhada."], ["Ponto de encontro", `Pátio, às ${7 + n % 5}h.`]], ["Orientar os participantes da caminhada.", "Narrar como terminou a caminhada.", "Explicar a fabricação de garrafas.", "Anunciar o preço de garrafas.", "Defender o cancelamento da atividade."], "O imperativo “traga” e o local de encontro dão orientações para participar."),
    (n, name) => verbal("Relações de sentido", "Que relação a expressão “por isso” estabelece entre as duas orações?", `Boletim do clube ${name}`, [["Ocorrência", "Choveu durante a manhã."], ["Decisão", "Por isso, o treino passou para a quadra coberta."]], ["A mudança de local é consequência da chuva.", "A segunda oração nega que tenha chovido.", "As orações apresentam duas opções de local.", "A chuva acontece depois da mudança de local.", "A segunda oração estabelece uma condição para chover."], "A chuva motiva a decisão. “Por isso” introduz a consequência."),
    (n, name) => verbal("Informação explícita", "Hoje é quarta-feira e o intervalo já terminou. Onde a devolução deve ser feita?", `Biblioteca ${name}`, [["Durante o intervalo", "Devolva os livros no balcão."], ["Após o intervalo", "Use a caixa ao lado da entrada."]], ["Na caixa ao lado da entrada.", "No balcão da biblioteca.", "No pátio da escola.", "Na sala de leitura.", "Na secretaria."], "A segunda orientação se aplica porque o intervalo já terminou."),
    (n, name) => verbal("Fato e opinião", "Qual frase apresenta uma avaliação pessoal?", `Boletim cultural ${name}`, [["1", `A mostra abriu no dia ${n + 2}.`], ["2", "A exposição é encantadora."], ["3", "O salão tem duas entradas."]], ["A exposição é encantadora.", "O salão tem duas entradas.", `A mostra abriu no dia ${n + 2}.`, "A exposição é uma mostra cultural.", "O boletim tem três frases."], "“Encantadora” expressa um julgamento pessoal sobre a exposição."),
    (n, name) => verbal("Inferência", "O que se pode inferir da resposta de Rafa?", `Conversa na escola ${name}`, [["Dani", "Vamos à feira depois da aula?"], ["Rafa", "Só se a apresentação acabar a tempo."]], ["A ida de Rafa depende do horário em que a apresentação terminar.", "Rafa já chegou à feira.", "A feira foi cancelada.", "Dani vai apresentar na feira.", "A aula foi transferida para a feira."], "“Só se” introduz a condição necessária para Rafa ir à feira."),
  ],
  ciencias: [
    (n, name) => verbal("Evaporação", "A quantidade inicial de água e o tempo foram iguais nos três recipientes. Qual condição favoreceu a maior perda de água?", `Experimento ${name}`, [["Ao vento", `${n + 10} mL restantes`], ["Sem vento", `${n + 20} mL restantes`], ["Tampado", `${n + 25} mL restantes`]], ["Ao vento.", "Sem vento.", "Tampado.", "Todas tiveram a mesma perda.", "As duas condições abertas tiveram a mesma perda."], "Como o recipiente ao vento ficou com menos água, foi o que perdeu mais."),
    (n, name) => verbal("Cadeia alimentar", "Qual organismo recebe energia diretamente do produtor neste esquema?", `Cadeia alimentar ${name}`, [["Etapa 1", "Capim"], ["Etapa 2", "Gafanhoto"], ["Etapa 3", "Sapo"], ["Etapa 4", "Cobra"]], ["Gafanhoto.", "Sapo.", "Cobra.", "Capim.", "Sapo e cobra."], "O capim é o produtor e serve diretamente de alimento ao gafanhoto."),
    (n, name) => numeric("Transformações de energia", "Duas lâmpadas idênticas ligadas separadamente consomem o dobro da potência de uma. Qual é a potência total?", `Etiqueta da lâmpada ${name}`, [["Potência de uma unidade", `${n + 5} W`], ["Unidades ligadas", "2"]], 2 * (n + 5), "W", `Somam-se as potências das duas lâmpadas: 2 × ${n + 5} = ${2 * (n + 5)} W.`),
    (n, name) => verbal("Separação de misturas", "Qual etapa separa materiais de acordo com o tamanho dos grãos?", `Tratamento da amostra ${name}`, [["Primeira", "Separar grãos com uma peneira."], ["Segunda", "Retirar partículas de ferro com um ímã."], ["Terceira", "Deixar a água evaporar."]], ["Primeira.", "Segunda.", "Terceira.", "Primeira e segunda.", "Segunda e terceira."], "A abertura da malha deixa passar grãos menores e retém os maiores."),
    (n, name) => numeric("Densidade", "Qual é a densidade da amostra?", `Medições da amostra ${name}`, [["Massa", `${10 * (n + 2)} g`], ["Volume", "10 cm³"]], n + 2, "g/cm³", `Densidade é massa dividida por volume: ${10 * (n + 2)} ÷ 10 = ${n + 2} g/cm³.`),
  ],
  historia: [
    (n, name) => verbal("Fontes históricas", "Qual dos materiais é uma fonte visual produzida na época do acontecimento?", `Acervo sobre a feira de ${name}`, [["Fotografia", `Registrada na feira de ${1910 + n}.`], ["Entrevista", "Gravada cinquenta anos depois."], ["Livro", "Publicado cem anos depois."]], ["A fotografia.", "A entrevista.", "O livro.", "A fotografia e o livro.", "A entrevista e o livro."], "A fotografia é um registro visual feito durante a feira que se quer estudar."),
    (n, name) => numeric("Cronologia", "Quantos anos se passaram entre a abertura da estação e a inauguração do mercado?", `Linha do tempo fictícia de ${name}`, [["Estação inaugurada", 1890 + n], ["Mercado inaugurado", 1910 + 2 * n]], 20 + n, "anos", `Subtraia os anos: ${1910 + 2 * n} − ${1890 + n} = ${20 + n} anos.`),
    (n, name) => verbal("Trabalho e industrialização", "Que mudança no local e no modo de produção aparece na comparação?", `Dois registros fictícios de ${name}`, [["Registro antigo", "Tecelões trabalhavam à mão em casa."], ["Registro posterior", "Operários usavam teares em uma fábrica."]], ["Da produção doméstica manual à produção concentrada em fábrica.", "Da produção em fábrica à produção doméstica.", "Da agricultura mecanizada à pesca artesanal.", "Do trabalho em fábrica à mineração.", "Da tecelagem à criação de animais."], "Os registros mostram a passagem do trabalho em casa, manual, para a produção em fábrica com teares."),
    (n, name) => verbal("Patrimônio histórico", "Qual item é um exemplo de patrimônio cultural imaterial?", `Inventário fictício de ${name}`, [["Edifício", "Antiga estação ferroviária."], ["Celebração", "Dança ensinada a cada geração durante a festa."], ["Objeto", "Relógio da praça."]], ["A prática da dança.", "A estação ferroviária.", "O relógio da praça.", "O prédio e o relógio.", "A estação e a praça."], "A dança é uma prática transmitida entre gerações, enquanto a estação e o relógio são bens materiais."),
    (n, name) => verbal("Memória e perspectivas", "Que conclusão é sustentada pelos dois relatos sobre a mesma reforma?", `Relatos fictícios da praça de ${name}`, [["Comerciante", "Com os bancos novos, mais pessoas ficaram na praça."], ["Moradora", "A retirada das árvores deixou a praça sem sombra."]], ["Pessoas diferentes podem destacar efeitos distintos da mesma mudança.", "Os dois relatos afirmam que foram plantadas novas árvores.", "Um relato prova que a reforma não aconteceu.", "Os dois relatos são registros fotográficos.", "Nenhum relato menciona efeitos da reforma."], "O comerciante destaca o uso da praça; a moradora destaca a perda de sombra."),
  ],
  geografia: [
    (n, name) => numeric("Escala cartográfica", "Quantos metros separam os dois pontos em linha reta?", `Mapa esquemático de ${name}`, [["Escala", "1 cm representa 100 m"], ["Distância no mapa", `${n + 2} cm`]], 100 * (n + 2), "m", `Cada centímetro representa 100 m: ${n + 2} × 100 = ${100 * (n + 2)} m.`),
    (n, name) => verbal("Clima e gráficos", "Em qual mês o gráfico registra o maior volume de chuva?", `Chuva na estação ${name} (mm)`, [["Agosto", n + 10], ["Setembro", n + 30], ["Outubro", n + 20]], ["Setembro.", "Agosto.", "Outubro.", "Agosto e outubro.", "Os três meses empataram."], "Setembro tem o maior valor e a barra mais longa."),
    (n, name) => verbal("Urbanização e permeabilidade", "Qual área tende a absorver mais água da chuva se o solo e o relevo forem semelhantes?", `Cobertura nos bairros de ${name}`, [["A", "Predomínio de jardins e solo exposto."], ["B", "Predomínio de asfalto."], ["C", "Predomínio de lajes e concreto."]], ["Bairro A.", "Bairro B.", "Bairro C.", "Bairros B e C.", "As três áreas absorvem necessariamente o mesmo volume."], "Vegetação e solo exposto facilitam a infiltração comparados a asfalto e concreto."),
    (n, name) => numeric("Densidade demográfica", "Qual é a densidade demográfica do município fictício?", `População e área de ${name}`, [["População", `${(n + 3) * 100} pessoas`], ["Área", "10 km²"]], (n + 3) * 10, "hab./km²", `Divida a população pela área: ${(n + 3) * 100} ÷ 10 = ${(n + 3) * 10} hab./km².`),
    (n, name) => verbal("Orientação", "Em que direção fica a biblioteca partindo da escola?", `Mapa esquemático de ${name}`, [["↑ Norte", "Biblioteca"], ["Centro", "Escola"], ["↓ Sul", "Praça"]], ["Norte.", "Sul.", "Leste.", "Oeste.", "Sudoeste."], "O esquema indica a biblioteca ao norte da escola."),
  ],
};

const xml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
function picture({ title, rows, chart, topic }) {
  const width = 840, height = 340;
  const max = chart ? Math.max(...rows.map(([, value]) => parseInt(value, 10))) : 0;
  const table = rows.map(([label, value], index) => {
    const top = 82 + index * 60;
    const bar = chart ? `<rect x="267" y="${top + 13}" width="${400 * parseInt(value, 10) / max}" height="26" rx="4" fill="#237b38"/>` : "";
    const lines = String(value).split(" ").reduce((result, word) => {
      const line = result.at(-1);
      if (!line || line.length + word.length + 1 > 43) result.push(word);
      else result[result.length - 1] += ` ${word}`;
      return result;
    }, []);
    assert.ok(lines.length <= 2, String(value));
    const content = lines.map((line, lineIndex) => `<text x="${chart ? 685 : 291}" y="${top + (lines.length === 1 ? 33 : 22 + lineIndex * 21)}" font-size="${chart ? 16 : 20}">${xml(line)}</text>`).join("");
    return `<rect x="24" y="${top}" width="792" height="52" rx="8" fill="${index % 2 ? "#f3f1ec" : "#eaf2e6"}"/>
      <text x="42" y="${top + 33}" font-size="19" font-weight="bold">${xml(label)}</text>
      ${bar}${content}`;
  }).join("");
  const scale = `<rect x="24" y="82" width="792" height="229" rx="12" fill="#eaf2e6"/>
    <path d="M170 173H670" stroke="#237b38" stroke-width="4" stroke-dasharray="10 6"/>
    <circle cx="170" cy="173" r="11" fill="#237b38"/><circle cx="670" cy="173" r="11" fill="#237b38"/>
    <g text-anchor="middle" font-size="23"><text x="170" y="219">Ponto A</text><text x="670" y="219">Ponto B</text>
    <text x="420" y="149" font-weight="bold">${xml(rows[1]?.[1])}</text>
    <text x="420" y="273">${xml(rows[0]?.[1])}</text></g>`;
  const chain = rows.map(([, value], index) => {
    const x = 27 + index * 206;
    return `<rect x="${x}" y="125" width="168" height="66" rx="10" fill="#eaf2e6"/>
     <text x="${x + 84}" y="165" text-anchor="middle" font-size="23">${xml(value)}</text>
     ${index === rows.length - 1 ? "" : `<path d="M${x + 173} 158h25m-8-7 8 7-8 7" fill="none" stroke="#237b38" stroke-width="3"/>`}`;
  }).join("");
  const graphic = topic === "Escala cartográfica" ? scale : topic === "Cadeia alimentar" ? chain : table;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="16" fill="#fffdfa"/><g font-family="Arial, sans-serif" fill="#20251f">
    <text x="30" y="51" font-size="28" font-weight="bold">${xml(title)}</text>${graphic}</g></svg>`);
}

const records = etec ? etecQuestions : Object.entries(subjects).flatMap(([subject, families]) => families.flatMap((family, familyIndex) =>
  examples.map((name, variant) => {
    const item = family(variant + 1, name);
    return { ...item, subject, difficulty: (familyIndex === 0 || familyIndex === 4) ? "easy" : "medium",
      targetExam: ["matematica", "portugues"].includes(subject) ? "both" : "etec",
      chart: ["Leitura de gráficos", "Clima e gráficos", "Evaporação"].includes(item.topic) };
  })));
assert.equal(records.length, 500);
const intro = new Map([[1, 1], [1 + 200, 5], [1 + 400, 9]]);
const quote = value => "'" + value.replaceAll("'", "''") + "'";
const oldId = index => `a1157000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const etecId = index => oldId(index).replace("a1157000", "a1157100");
const changed = new Set();
const sqlRows = records.flatMap((original, index) => {
  const revision = corrections ? reviewIllustratedQuestion(original) : null;
  if (revision) changed.add(index + 1);
  const item = { ...(revision ?? original) };
  const rotation = (index * 3 + Math.floor(index / 5)) % 5;
  const options = [...item.options.slice(5 - rotation), ...item.options.slice(0, 5 - rotation)];
  assert.equal(new Set(options).size, 5);
  const alternative = letters[rotation];
  assert.equal(options[rotation], item.options[0]);
  const description = `${item.title}. ${item.rows.map(([key, value]) => {
    const label = `${key}: ${value}`;
    return etec ? label.replace(/\.+$/, "") : label;
  }).join(". ")}.`;
  const statement = item.statement + marker + description;
  item.statement = statement;
  item.id = revision ? etecId(index + 1).replace("a1157100", "a1157200") : etec ? etecId(index + 1) : oldId(index + 1);
  item.correctAnswer = alternative;
  item.options = options;
  records[index] = item;
  if (corrections && !revision) return [];
  return [`(${[item.id, item.subject, item.topic, item.difficulty, item.targetExam, statement, ...options, alternative, item.explanation].map(quote).join(",")})`];
});
assert.equal(new Set(records.map(q => q.statement)).size, 500);
const introUpdates = [...intro].filter(([i]) => !corrections || changed.has(i));
if (corrections) assert.equal(sqlRows.length, 100);

const previousIntro = await readFile("supabase/migrations/20261015020000_intro_quiz_contextualized.sql", "utf8");
const startGuest = previousIntro.slice(previousIntro.indexOf("create or replace function public.start_guest_quiz"),
  previousIntro.indexOf("revoke all on function public.start_guest_quiz"));
assert.ok(startGuest.includes("q.status='reviewed'"));
const previousHistory = await readFile("supabase/migrations/20260930160000_history.sql", "utf8");
const history = previousHistory.slice(previousHistory.indexOf("create function public.read_history_detail("),
  previousHistory.indexOf("revoke all on function public.read_study_history"));
assert.ok(history.includes("'id',a.id,'at',a.completed_at"));

const sql = `-- Generated by scripts/build-illustrated-questions.mjs${corrections ? " --corrigir-etec" : etec ? " --etec" : ""}
begin;
create temporary table illustrated_bank (
 id uuid, subject text, topic text, difficulty text, target_exam text, statement text,
 option_a text, option_b text, option_c text, option_d text, option_e text, answer text, explanation text
) on commit drop;
insert into illustrated_bank values
${sqlRows.join(",\n")};
insert into public.questions(id,subject,topic,difficulty,target_exam,statement,option_a,option_b,option_c,option_d,option_e,status)
select id,subject,topic,difficulty,target_exam,statement,option_a,option_b,option_c,option_d,option_e,'published'
from illustrated_bank;
insert into public.question_answers(question_id,correct_answer,explanation)
select id,answer,explanation from illustrated_bank;

${etec ? "" : `${startGuest.replace("q.status='reviewed'", "q.status in ('reviewed', 'published')")}
${history.replace("create function public.read_history_detail(", "create or replace function public.read_history_detail_stage20(")
  .replace("'id',a.id,'at',a.completed_at", "'id',a.id,'questionId',a.question_id,'at',a.completed_at")}`}
-- Only future diagnostic attempts use the illustrated questions.
lock table private.intro_quiz_catalog in share row exclusive mode;
do $$
declare changed integer;
begin
 update private.intro_quiz_catalog c set question_id=v.new_id
 from (values ${introUpdates.map(([i, pos]) => `(${pos},'${records[i - 1].id}'::uuid,'${corrections ? etecId(i) : etec ? oldId(i) : `aa530000-0000-4000-8000-${String(pos).padStart(12, "0")}`}'::uuid)`).join(",")}) v(position,new_id,old_id)
 where c.position=v.position and c.question_id=v.old_id;
 get diagnostics changed = row_count;
 if changed <> ${introUpdates.length} then raise exception 'intro_catalog_conflict'; end if;
end
$$;
${etec ? `-- Preserve original questions and snapshots while removing them from future selection.
update public.questions q set status='reviewed'
from illustrated_bank new_question
where q.id = replace(new_question.id::text,'${publishedPrefix}','${retiredPrefix}')::uuid;
` : ""}commit;
`;

const prior = JSON.parse(await readFile("content/quiz-inicial.json", "utf8"));
const preview = JSON.stringify(prior.questions.map(question => {
  const pair = [...intro].find(([, position]) => position === question.position);
  if (!pair) return question;
  const { id, subject, topic, difficulty, targetExam, statement, options, correctAnswer, explanation } = records[pair[0] - 1];
  return { id, position: question.position, subject, topic, difficulty, targetExam, statement, options, correctAnswer, explanation };
}), null, 2) + "\n";

async function output(path, value) {
  if (check) assert.deepEqual(await readFile(path), Buffer.from(value), path);
  else await writeFile(path, value);
}

if (!check) await mkdir(assetDir, { recursive: true });
const art = comic ? (await sharp("scripts/content/assets/mutirao-pinceis.webp").resize(792, 264).png().toBuffer()).toString("base64") : null;
const assets = comic ? records.filter(item => item.visual === "comic") : corrections ? records.filter((_, i) => changed.has(i + 1)) : records;
for (let start = 0; start < assets.length; start += 20) {
  await Promise.all(assets.slice(start, start + 20).map(async item => {
    const graphic = await sharp(art ? etecComicPicture(item, art) : etec ? etecPicture(item) : picture(item)).webp({ quality: 85 }).toBuffer();
    await output(`${assetDir}/${item.id}${comic ? "-arte" : ""}.webp`, graphic);
  }));
}
if (comic) {
  assert.equal(assets.length, 20);
  console.log("20 tirinhas renderizadas com a arte e os diálogos do exercício.");
} else {
  await output(migration, sql);
  await output(corrections ? "content/quiz-inicial-ilustrado-revisado.json" : etec ? "content/quiz-inicial-ilustrado-etec.json" : "content/quiz-inicial-ilustrado.json", preview);
  console.log(corrections ? "100 correções editoriais. Diagnóstico mantém três imagens." : "500 questões ilustradas em 25 famílias. Diagnóstico inicial com três imagens.");
}
