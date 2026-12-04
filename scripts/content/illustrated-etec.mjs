const groups = ["Andorinha", "Paineira", "Araucária", "Ipê", "Maré", "Jatobá", "Candeia", "Pinhal", "Manacá", "Horizonte",
  "Aurora", "Cambuci", "Cedro", "Vereda", "Sereno", "Vila Nova", "Bosque", "Vale", "Pomar", "Nascente"];
const fmt = value => typeof value === "number" ? value.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : value;
const quantity = (values, unit) => values.map(value => `${fmt(value)}${unit ? ` ${unit}` : ""}`);
function q(topic, title, prompt, rows, options, explanation, visual = "cards", settings = {}) {
  return { topic, title, statement: prompt, rows, options, explanation, visual, ...settings };
}

const families = {
  matematica: [
    (k, name) => {
      const base = 3 * k, height = 4 * k, diagonal = 5 * k;
      return q("Teorema de Pitágoras", `Estrutura do projeto ${name}`,
        "As duas peças que resultam da divisão da escora diagonal ao meio precisam ter o mesmo comprimento. Qual deve ser o comprimento de cada peça?",
        [["Cateto horizontal", `${base} cm`], ["Cateto vertical", `${height} cm`], ["Escora", "Hipotenusa do triângulo retângulo"]],
        quantity([diagonal / 2, base / 2, height, diagonal, (base + height) / 2], "cm"),
        `A escora é a hipotenusa. Seu comprimento é √(${base}² + ${height}²) = ${diagonal} cm. Cada metade mede ${fmt(diagonal / 2)} cm.`,
        "triangle", { base, height, third: "?" });
    },
    (k, name) => {
      const height = 2 * k + 6, base = k + 9, removed = k + 1, total = base * height / 2;
      return q("Área de triângulos", `Painel triangular ${name}`, "Um recorte retangular, com área indicada na figura, será retirado da placa. Qual será a área restante?",
        [["Base do triângulo", `${base} cm`], ["Altura perpendicular", `${height} cm`], ["Área do recorte", `${removed} cm²`]],
        quantity([total - removed, total, base * height - removed, total + removed, total - 2 * removed], "cm²"),
        `A área inicial é ${base} × ${height} ÷ 2 = ${total} cm². Retirando ${removed} cm², sobram ${total - removed} cm².`,
        "triangle", { base, height, cut: removed });
    },
    (k, name) => {
      const base = k + 8;
      const values = [10 * base, 12 * base, 14 * base];
      const compare = [14 * base, 16 * base, 18 * base];
      return q("Porcentagem e gráficos", `Coleta da equipe ${name}`,
        "Somando os três meses de cada ano, qual foi, aproximadamente, o aumento percentual da coleta de um ano para o outro?",
        values.map((n, i) => [["Março", "Abril", "Maio"][i], `Ano 1: ${n} kg / Ano 2: ${compare[i]} kg`]),
        quantity([100 / 3, 40, 25, 50, 30], "%"),
        `O total inicial foi ${base * 36} kg e o final foi ${base * 48} kg. Dividindo a diferença pelo total inicial, o aumento é aproximadamente 33,333%.`,
        "bars", { labels: ["Mar", "Abr", "Mai"], series: [values, compare], legend: ["Ano 1", "Ano 2"], unit: "kg" });
    },
    (k, name) => {
      const first = k + 20, average = first + 6;
      return q("Proporcionalidade e conversão", `Consumo na oficina ${name}`,
        `Para obter média de ${average} litros nas três semanas, quanto a oficina deve consumir na terceira semana?`,
        [["Semana 1", `${first * 1000} mL`], ["Semana 2", `${first + 12} L`]],
        quantity([average, 2 * average, first, first + 12, 12], "L"),
        `Os consumos foram ${first} L e ${first + 12} L. A média exige um total de ${3 * average} L. Faltam ${average} L.`);
    },
    (k, name) => {
      const unit = k + 2;
      return q("Semelhança de triângulos", `Sombras no pátio ${name}`, "Sob o mesmo ângulo dos raios solares, qual é a altura da árvore?",
        [["Haste vertical", "150 cm"], ["Sombra da haste", `${unit * 25} cm`], ["Sombra da árvore", `${unit} m`]],
        quantity([6, 3, 4, 9, 12], "m"),
        "A sombra da árvore mede quatro vezes a sombra da haste, pois 25 cm = 0,25 m. Os triângulos são semelhantes, logo a árvore mede 4 × 1,5 m = 6 m.",
        "shadows", { unit });
    },
  ],
  portugues: [
    (k, name) => q("Ironia em tirinhas", `Tirinha do mutirão ${name}`, "Como o último quadro constrói a ironia da tirinha?",
      [["Quadro 1", "Organização impecável! Cada equipe trouxe um material."], ["Quadro 2", "Todas as caixas têm pincéis. Ninguém trouxe tinta."], ["Quadro 3", "Ótimo, agora só falta o detalhe de poder pintar."]],
      ["Trata como pequeno detalhe uma falta que inviabiliza a pintura.", "Confirma literalmente a avaliação do primeiro quadro.", "Elogia a quantidade de tintas disponíveis.", "Mostra que os pincéis eram o único material necessário.", "Diz que a pintura já foi concluída."],
      "A expressão “só falta o detalhe” minimiza, de propósito, a falta da tinta, que é indispensável.", "comic"),
    (k, name) => q("Coesão e conclusão", `Boletim da biblioteca ${name}`, "Assinale a reescrita que mantém a relação entre os fatos do boletim.",
      [["Constatação", "A procura cresceu durante o mês de provas."], ["Medida", "Por isso, a biblioteca estendeu o horário."]],
      ["Como a procura cresceu, a biblioteca estendeu o horário.", "Ainda que a procura crescesse, a biblioteca reduziu o horário.", "A procura cresceu porque a biblioteca estendeu o horário.", "A procura cresceria se a biblioteca fechasse mais cedo.", "A procura cresceu, mas a biblioteca manteve o horário."],
      "A procura maior é a causa da extensão, mesmo quando a ordem das orações muda."),
    (k, name) => q("Linguagem visual e argumentação", `Cartaz da campanha ${name}`, "Como o desenho e a frase do cartaz se complementam?",
      [["Imagem", "Uma lixeira é desenhada ao lado de um rio."], ["Frase", "O rio não é o fim da linha. Descarte no lugar certo."]],
      ["A proximidade visual reforça o contraste entre descarte correto e poluição.", "O desenho ensina como construir uma lixeira.", "A frase incentiva usar a água do rio para lavar resíduos.", "A figura afirma que a lixeira já está no rio.", "O cartaz divulga o preço do serviço de coleta."],
      "A lixeira representa o destino adequado. O rio ao lado evidencia o lugar que a campanha quer proteger.", "poster"),
    (k, name) => q("Inferência e ponto de vista", `Relatos do jornal ${name}`, "Qual alternativa resume corretamente a diferença de critérios entre os dois relatos?",
      [["Relato A", "A feira atraiu muita gente. Faltou espaço para circular."], ["Relato B", "A feira atraiu muita gente. Foi a melhor edição para vender."]],
      ["A avalia a circulação, enquanto B avalia as vendas.", "A considera o comércio, enquanto B analisa o silêncio.", "A e B discordam sobre a quantidade de visitantes.", "B nega que houve feira.", "Os dois relatos avaliam somente o espaço disponível."],
      "Os relatos concordam sobre o público. A valoriza a circulação; B valoriza o desempenho comercial."),
    (k, name) => q("Propaganda e leitura de dados", `Anúncio da oficina ${name}`, "Que informação do quadro ajuda a limitar a promessa do título?",
      [["Título do anúncio", "Economize metade com a nova tarifa!"], ["Abrangência", `Desconto em ${k + 2} itens selecionados.`], ["Condição", "A promoção vale somente nas compras pelo aplicativo."]],
      ["O desconto alcança só os itens selecionados e exige a compra pelo aplicativo.", "Todo item na loja tem redução de metade do preço.", "O aplicativo é gratuito para todos os clientes.", "O preço dos itens selecionados subirá depois da promoção.", "A compra presencial oferece desconto maior."],
      "A abrangência e a condição restringem a promessa do título."),
  ],
  ciencias: [
    (k, name) => {
      const initial = 100 + 5 * k;
      return q("Evaporação e controle experimental", `Experimento ${name}`, "Para investigar apenas o efeito do vento, compare os recipientes com a mesma configuração, mudando só a ventilação. Qual foi a diferença entre as perdas?",
        [["A · aberto, ao vento", `${initial - 28} mL finais`], ["B · aberto, sem vento", `${initial - 10} mL finais`], ["C · tampado, sem vento", `${initial - 2} mL finais`], ["Todos", `${initial} mL no início`]],
        quantity([18, 2, 8, 26, 28], "mL"),
        "A e B são os dois recipientes abertos. Perderam 28 mL e 10 mL. A diferença foi de 18 mL.",
        "bars", { labels: ["A · aberto, ao vento", "B · aberto, sem vento", "C · tampado, sem vento"], series: [[initial - 28, initial - 10, initial - 2]], legend: ["Ao fim do teste"], unit: "mL", note: `Volume inicial em cada recipiente: ${initial} mL` });
    },
    (k, name) => q("Relações tróficas", `Teia alimentar ${name}`, "Se a quantidade de aves cair, qual efeito direto é mais provável, mantidas as outras condições?",
      [["Alimento → consumidor", "Sementes → pássaros; insetos → pássaros."], ["Outra relação", "Folhas → insetos."], ["Predador dos pássaros", "Pássaros → gavião."]],
      ["Os insetos sofrem menor pressão de predação.", "Os gaviões passam a ter mais pássaros disponíveis.", "As sementes deixam de ser alimento dos pássaros.", "As folhas passam a se alimentar de insetos.", "Os insetos deixam de consumir folhas."],
      "Com menos pássaros, há menos consumidores de insetos disponíveis na teia.", "web"),
    (k, name) => {
      const power = 6 * k + 12;
      return q("Energia elétrica", `Consumo no laboratório ${name}`, "Quanta energia o laboratório economiza ao substituir a lâmpada antiga pela nova no período indicado?",
        [["Antiga", `${2 * power} W`], ["Nova", `${power} W`], ["Tempo de uso", "4 h"]],
        quantity([4 * power, power, 2 * power, 8 * power, 12 * power], "Wh"),
        `A diferença de potência é ${power} W. Em 4 horas a economia é ${4 * power} Wh.`,
        "bars", { labels: ["Antiga", "Nova"], series: [[2 * power, power]], legend: ["Potência"], unit: "W", note: "Tempo de uso: 4 h" });
    },
    (k, name) => q("Separação de misturas", `Triagem de resíduos ${name}`, "Uma mistura contém areia, limalha de ferro e sal dissolvido em água. Qual sequência permite recuperar o ferro e o sal separadamente?",
      [["Ímã", "Atrai o ferro, sem atrair areia ou sal."], ["Filtro", "Retém a areia, mas deixa passar a solução."], ["Evaporação", "Retira a água e deixa o sal no recipiente."]],
      ["Ímã, filtro e evaporação.", "Evaporação, filtro e adição de mais areia.", "Filtro, congelamento e trituração.", "Apenas filtro, repetido três vezes.", "Ímã, seguido apenas de decantação da solução."],
      "O ímã separa o ferro. Depois da filtração, sobra uma solução de sal e água, da qual se recupera o sal por evaporação.", "timeline"),
    (k, name) => {
      const initial = 20 + k;
      return q("Densidade e deslocamento", `Amostra mineral ${name}`, "Uma pedra fica totalmente submersa na proveta. Qual é sua densidade?",
        [["Volume sem pedra", `${initial} mL`], ["Volume com pedra", `${initial + 15} mL`], ["Massa da pedra", "45 g"]],
        quantity([3, 2, 1.5, 4.5, 15], "g/cm³"),
        "A pedra desloca 15 mL, equivalentes a 15 cm³. Dividindo 45 g por 15 cm³, temos 3 g/cm³.", "cylinders", { initial });
    },
  ],
  historia: [
    (k, name) => q("Crítica de fontes históricas", `Acervo da praça ${name}`, "Qual procedimento é mais adequado para investigar o efeito da reforma no cotidiano dos trabalhadores?",
      [["Fotografia", `Feita no dia da inauguração em ${1920 + k}; mostra a cerimônia.`], ["Jornal da prefeitura", "Diz que a reforma melhorou a circulação."], ["Cartas de vendedores", "Relatam mudança dos pontos de venda após a obra."]],
      ["Comparar os registros oficiais às cartas e considerar quem produziu cada fonte.", "Considerar somente a fotografia, pois ela mostra todos os efeitos da obra.", "Descartar as cartas por expressarem a opinião de trabalhadores.", "Tomar o relato oficial como prova de que todos foram beneficiados.", "Usar a data da inauguração para concluir quanto cada trabalhador ganhou."],
      "Cruzar fontes de diferentes agentes ajuda a investigar efeitos que o registro oficial e a fotografia podem deixar de fora."),
    (k, name) => q("Cronologia e mudança urbana", `Trajetória da cidade fictícia ${name}`, "Qual hipótese explica a sequência dos eventos sem afirmar mais do que as fontes permitem?",
      [[`${1880 + k}`, "A estação ferroviária começou a funcionar."], [`${1890 + k}`, "Armazéns foram construídos perto da estação."], [`${1910 + k}`, "Surgiu um mercado próximo aos armazéns."]],
      ["A ferrovia pode ter favorecido o comércio ao facilitar o transporte de mercadorias.", "A criação do mercado foi a causa da abertura da estação.", "Todos os moradores passaram a trabalhar nos armazéns.", "A expansão comercial começou antes de qualquer infraestrutura de transporte.", "O mercado eliminou a necessidade de transportar mercadorias."],
      "A sequência é compatível com a hipótese de que o transporte favoreceu o comércio. Ela não demonstra uma causa única.", "timeline"),
    (k, name) => q("Industrialização e trabalho", `Mudanças na tecelagem de ${name}`, "A mudança mostrada no esquema pode ser relacionada a qual transformação nas relações de trabalho?",
      [["Produção dispersa", "Famílias teciam em casa, com seus instrumentos e horários."], ["Produção na fábrica", "Máquinas foram concentradas num prédio, com turnos definidos."]],
      ["Maior controle dos horários e do ritmo de produção na fábrica.", "Maior autonomia dos operários sobre o ritmo das máquinas.", "Desaparecimento da produção têxtil com a chegada das máquinas.", "Retorno a um sistema de trabalho exclusivamente doméstico.", "Redução obrigatória da quantidade de tecidos produzidos."],
      "A concentração de trabalhadores e máquinas em turnos permite controlar o horário e o ritmo de produção."),
    (k, name) => q("Patrimônio e memória", `Inventário cultural ${name}`, "Qual medida preserva a prática cultural descrita e permite sua continuidade?",
      [["Registro", "A dança tradicional é ensinada por moradores experientes."], ["Situação", "O local da festa mudou e há menos jovens aprendendo."]],
      ["Apoiar oficinas com os moradores e registrar as diversas formas da dança.", "Guardar somente o documento que lista o ano da festa.", "Proibir qualquer adaptação feita pelos participantes.", "Construir uma réplica do local antigo e encerrar as atividades.", "Trocar a dança por outra escolhida sem consultar os praticantes."],
      "Oficinas mantêm a transmissão da prática viva. O registro pode documentar suas variações."),
    (k, name) => q("Direitos e participação", `Linha do tempo cívica ${name}`, "Qual conclusão é compatível com a sequência indicada?",
      [["1824", "A Constituição do Império previa exigências de renda para o voto."], ["1932", "O Código Eleitoral reconheceu o voto feminino."], ["1988", "A Constituição ampliou a participação, incluindo voto facultativo para analfabetos."]],
      ["A participação eleitoral foi ampliada em diferentes momentos e por mudanças nas regras.", "A participação eleitoral universal existia desde o Império.", "A Constituição de 1988 retirou o voto de quem não sabia ler.", "O Código de 1932 criou as exigências de renda do Império.", "A ampliação do direito ocorreu uma única vez e sem alterações posteriores."],
      "As três datas mostram regras diferentes e mudanças em quem pôde participar.", "timeline"),
  ],
  geografia: [
    (k, name) => {
      const turns = [2 * k + 3, 2 * k + 5];
      const sum = turns[0] + turns[1];
      return q("Escala e percurso", `Rota de pedestres em ${name}`, "O percurso entre a escola e a estação segue a linha indicada, com passagem pela praça. Qual distância real é percorrida?",
        [["Da escola à praça", `${turns[0]} cm`], ["Da praça à estação", `${turns[1]} cm`], ["Escala", "1 cm representa 250 m"]],
        quantity([sum * 0.25, turns[0] * 0.25, turns[1] * 0.25, sum * 0.5, sum], "km"),
        `A rota mede ${sum} cm no mapa. Multiplicando por 250 m, temos ${sum * 250} m, ou ${fmt(sum * 0.25)} km.`,
        "route", { turns });
    },
    (k, name) => {
      const values = [36 * k, 48 * k, 45 * k, 27 * k];
      return q("Distribuição de chuvas", `Chuva em quatro meses · ${name}`, "Qual fração do total registrado no período corresponde à soma do primeiro e do último mês?",
        values.map((value, index) => [["Jan", "Fev", "Mar", "Abr"][index], `${value} mm`]),
        ["21/52", "12/52", "31/52", "1/2", "7/12"],
        `Janeiro e abril somam ${63 * k} mm. O total é ${156 * k} mm. A fração ${63 * k}/${156 * k} simplifica para 21/52.`,
        "line", { labels: ["Jan", "Fev", "Mar", "Abr"], series: [values], legend: ["Chuva"], unit: "mm" });
    },
    (k, name) => q("Urbanização e enchentes", `Uso do solo na bacia ${name}`, "Considere chuvas de mesma intensidade. Qual intervenção na área a montante reduz a chegada rápida de água à área baixa?",
      [["Área alta · montante", "Estacionamentos e ruas asfaltadas."], ["Canal", "Conduz a drenagem em direção à área baixa."], ["Área baixa · jusante", "Bairro sujeito a alagamentos."]],
      ["Criar jardins de chuva e usar piso permeável nos estacionamentos da área alta.", "Asfaltar as últimas áreas verdes da área alta.", "Retirar a vegetação próxima ao canal e compactar o solo.", "Adicionar telhados sem sistema de captação.", "Cobrir com concreto todo o solo ainda exposto."],
      "Mais infiltração e retenção temporária a montante reduzem o volume de água que chega rapidamente ao ponto mais baixo.", "basin"),
    (k, name) => {
      const area = 2 * k + 10;
      return q("Densidade demográfica", `Municípios vizinhos · ${name}`, "Após a incorporação de B por A, qual é a densidade demográfica da área total?",
        [["Município A", `${150 * area} habitantes em ${area} km²`], ["Município B", `${600 * area} habitantes em ${2 * area} km²`]],
        quantity([250, 225, 150, 300, 450], "hab./km²"),
        `A população combinada é ${750 * area} e a área é ${3 * area} km². A divisão resulta em 250 hab./km².`);
    },
    (k, name) => q("Orientação e mapas", `Croqui da vila ${name}`, "A partir da praça, a estação está em que direção? E em que direção fica a escola a partir da estação?",
      [["Linhas do croqui", "O norte fica no topo."], ["Praça", "Posição central."], ["Estação", "Uma quadra para cima e uma para a direita da praça."], ["Escola", "Uma quadra para baixo da estação."]],
      ["Nordeste e sul.", "Noroeste e sul.", "Nordeste e norte.", "Sudeste e sul.", "Leste e oeste."],
      "A estação está acima e à direita da praça. A escola fica diretamente abaixo da estação.", "grid"),
  ],
};

export const etecQuestions = Object.entries(families).flatMap(([subject, models]) =>
  models.flatMap((model, index) => groups.map((name, n) => ({
    ...model(n + 1, name), subject, difficulty: index === 1 || index === 2 ? "hard" : "medium",
    targetExam: subject === "matematica" || subject === "portugues" ? "both" : "etec",
  }))));
