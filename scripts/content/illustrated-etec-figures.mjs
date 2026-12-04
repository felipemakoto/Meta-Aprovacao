const green = "#187447", blue = "#28678b", ink = "#20322b", muted = "#4d6259", line = "#c2d3cb";
const font = "Arial, sans-serif";
const pt = value => value.toLocaleString("pt-BR");
const xml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const text = (x, y, value, { size = 21, anchor = "start", color = ink, bold = false } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="${bold ? "700" : "400"}">${xml(value)}</text>`;
const center = (x, y, value, options = {}) => text(x, y, value, { ...options, anchor: "middle" });
const stroke = (x1, y1, x2, y2, color = line, width = 2, extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${extra}/>`;
const dot = (x, y, color = green, radius = 7) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/>`;
const rect = (x, y, w, h, fill, radius = 6, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" ${extra}/>`;
const arrow = (x1, y1, x2, y2) => stroke(x1, y1, x2, y2, green, 3, 'marker-end="url(#arrow)"');

function wrap(value, limit) {
  const lines = [];
  for (const word of String(value).split(" ")) {
    const last = lines.at(-1);
    if (!last || (last + " " + word).length > limit) lines.push(word);
    else lines[lines.length - 1] += " " + word;
  }
  return lines;
}

function chart({ labels, series, legend, unit, note, visual }) {
  const top = 88, bottom = 250, left = 106, right = 810;
  const maximum = Math.max(...series.flat());
  const step = Math.max(1, Math.ceil(maximum / 4 / 5) * 5);
  const limit = 4 * step;
  const y = value => bottom - value / limit * (bottom - top);
  const width = (right - left) / labels.length;
  const x = index => left + width * (index + .5);
  const colors = [green, blue];
  let graphic = text(left, 76, unit, { bold: true, color: muted, size: 16 });
  for (let row = 0; row <= 4; row++) {
    const value = row * step;
    graphic += stroke(left, y(value), right, y(value), row === 0 ? muted : line);
    graphic += text(left - 12, y(value) + 5, pt(value), { anchor: "end", size: 16, color: muted });
  }
  graphic += stroke(left, top, left, bottom, muted);
  graphic += labels.map((label, i) => center(x(i), 273, label, { size: 16 })).join("");
  for (const [i, values] of series.entries()) {
    if (visual === "line") {
      graphic += `<polyline points="${values.map((v, j) => `${x(j)},${y(v)}`).join(" ")}" stroke="${colors[i]}" stroke-width="4" fill="none"/>`;
      graphic += values.map((value, j) => dot(x(j), y(value), colors[i], 5) +
        center(x(j), y(value) - 11, pt(value), { size: 16, bold: true })).join("");
    } else {
      const barWidth = 43;
      graphic += values.map((value, j) => {
        const position = x(j) + (i - series.length / 2) * (barWidth + 8) + 4;
        return rect(position, y(value), barWidth, bottom - y(value), colors[i], 3) +
          center(position + barWidth / 2, y(value) - 8, pt(value), { size: 16, bold: true });
      }).join("");
    }
  }
  graphic += legend.map((label, i) => rect(left + i * 146, 294, 15, 15, colors[i], 3) +
    text(left + 23 + i * 146, 307, label, { size: 16 })).join("");
  if (note) graphic += text(805, 307, note, { anchor: "end", size: 16, color: muted, bold: true });
  return graphic;
}

function panels({ rows, visual }) {
  if (visual === "timeline" || visual === "comic") {
    const left = 26, width = 247, gap = 24;
    const isTimeline = visual === "timeline";
    return rows.map(([label, value], index) => {
      const x = left + index * (width + gap);
      const lines = wrap(value, 21);
      if (lines.length > 6) throw new Error(`Figure text too long: ${value}`);
      return rect(x, 82, width, 223, index % 2 === 0 ? "#eaf3ee" : "#e8f1f5", 13) +
        text(x + 16, 113, label, { size: 22, bold: true, color: green }) +
        (!isTimeline ? rect(x + 11, 126, width - 22, 126, "#fffdfa", 10) +
          `<path d="M${x + 43} 249l15 17 8-17z" fill="#fffdfa"/>
          <circle cx="${x + 59}" cy="277" r="8" fill="${index % 2 ? blue : green}"/>
          <path d="M${x + 45} 302v-5q14-14 28 0v5z" fill="${index % 2 ? blue : green}"/>` : "") +
        lines.map((entry, i) => text(x + 16, 149 + i * (isTimeline ? 23 : 19), entry, { size: 19 })).join("") +
        (isTimeline && index < rows.length - 1 ? arrow(x + width - 12, 275, x + width + gap - 5, 275) : "");
    }).join("");
  }
  return rows.map(([label, value], index) => {
    const y = 80 + index * 58;
    const lines = wrap(value, 48);
    if (lines.length > 2) throw new Error(`Figure text too long: ${value}`);
    return rect(24, y, 792, 53, index % 2 ? "#f3f3ed" : "#eaf3ee") +
      text(40, y + 33, label, { bold: true, size: 18, color: green }) +
      lines.map((entry, i) => text(310, y + (lines.length === 1 ? 33 : 22 + i * 21), entry, { size: 18 })).join("");
  }).join("");
}

function triangle({ base, height, cut, third }) {
  const y = 263, top = 88;
  const horizontal = third ? 131 : 330;
  const x = Math.round(420 - horizontal / 2);
  const right = x + horizontal;
  return `<path d="M${x} ${y}V${top}L${right} ${y}Z" fill="#e3f1e8" stroke="${green}" stroke-width="4"/>
   <path d="M${x} ${y - 20}h20v20" stroke="${green}" stroke-width="3" fill="none"/>` +
    center((x + right) / 2, 298, `${base} cm`, { bold: true }) +
    text(x - 16, 176, `${height} cm`, { anchor: "end", bold: true }) +
    (third ? text(right + 22, 179, "escora = ?", { size: 22, bold: true }) : "") +
    (cut ? rect(x + 35, 205, 102, 38, "#fffaf1", 3, 'stroke="#b16d37" stroke-width="2" stroke-dasharray="7 4"') +
      center(x + 86, 231, `${cut} cm²`, { bold: true, size: 16 }) : "") +
    text(805, 311, "Desenho sem escala", { size: 15, color: muted, anchor: "end" });
}

function shadows({ unit }) {
  return `<path d="M100 245v-70l145 70zM385 245V88l340 157z" fill="#e5f1e8" stroke="${green}" stroke-width="3"/>
    <path d="M100 232h13v13M385 229h16v16" fill="none" stroke="${green}" stroke-width="2"/>` +
    center(168, 276, `${unit * 25} cm`, { bold: true }) + center(550, 276, `${unit} m`, { bold: true }) +
    text(91, 211, "150 cm", { anchor: "end", bold: true, size: 17 }) + text(372, 149, "?", { anchor: "end", bold: true, size: 22 }) +
    text(805, 311, "Desenho sem escala", { size: 15, color: muted, anchor: "end" });
}

function shadowsReviewed({ unit }) {
  return `<path d="M115 245v-45l74 45zM355 245V65l296 180z" fill="#e5f1e8" stroke="${green}" stroke-width="3"/>
    <path d="M115 233h12v12M355 229h16v16" fill="none" stroke="${green}" stroke-width="2"/>` +
    center(152, 275, `${unit * 25} cm`, { bold: true, size: 18 }) +
    center(503, 275, `${unit} m`, { bold: true }) +
    text(103, 220, "150 cm", { anchor: "end", bold: true, size: 17 }) +
    text(343, 154, "?", { anchor: "end", bold: true, size: 24 }) +
    center(152, 305, "Haste e sombra", { size: 16, color: muted }) +
    center(503, 305, "Árvore e sombra", { size: 16, color: muted });
}

function route({ turns }) {
  return rect(26, 74, 788, 245, "#edf4ee", 14) +
    `<path d="M133 233H477V117H711" fill="none" stroke="${green}" stroke-width="5" stroke-linecap="round" stroke-dasharray="11 8"/>` +
    dot(133, 233) + dot(477, 233) + dot(711, 117) + center(133, 263, "Escola") + center(477, 263, "Praça") +
    center(711, 101, "Estação") + center(305, 217, `${turns[0]} cm`, { bold: true }) +
    text(496, 177, `${turns[1]} cm`, { bold: true }) + text(45, 107, "Escala: 1 cm = 250 m", { size: 18, bold: true });
}

function routeReviewed({ turns }) {
  return rect(26, 74, 788, 245, "#edf4ee", 14) +
    `<path d="M137 232H415L708 118" fill="none" stroke="${green}" stroke-width="5" stroke-linecap="round" stroke-dasharray="11 8"/>` +
    dot(137, 232) + dot(415, 232) + dot(708, 118) +
    center(137, 266, "Escola") + center(415, 266, "Praça") + center(708, 100, "Estação") +
    center(276, 213, `${turns[0]} cm`, { bold: true }) +
    center(562, 153, `${turns[1]} cm`, { bold: true }) +
    text(48, 109, "Escala: 1 cm = 250 m", { size: 18, bold: true }) +
    text(795, 294, "Croqui sem escala", { anchor: "end", size: 15, color: muted });
}

function grid() {
  let graphic = rect(96, 83, 655, 222, "#ebf3ed", 10);
  for (const x of [175, 295, 415, 535, 655]) graphic += stroke(x, 94, x, 291);
  for (const y of [111, 184, 257]) graphic += stroke(114, y, 731, y);
  graphic += arrow(713, 161, 713, 111) + center(713, 103, "N", { size: 17, bold: true });
  return graphic + dot(415, 184) + dot(535, 111) + dot(535, 184) +
    center(415, 214, "Praça", { bold: true }) + center(535, 139, "Estação", { bold: true }) + center(535, 214, "Escola", { bold: true });
}

function cylinders({ initial }) {
  return [initial, initial + 15].map((amount, index) => {
    const x = 200 + 285 * index;
    const surface = 246 - amount * 2.55;
    return rect(x, 95, 155, 167, "#fff", 6, 'stroke="#425e54" stroke-width="3"') +
      rect(x + 3, surface, 149, 259 - surface, "#afd9eb", 2) + stroke(x, surface, x + 155, surface, blue, 3) +
      (index ? `<path d="M${x + 41} 246l19-29 41 9 21 20z" fill="#637683"/>` : "") +
      text(x + 166, surface + 5, `${amount} mL`, { bold: true, size: 17 }) +
      center(x + 77, 292, index ? "Com pedra" : "Sem pedra", { size: 18 });
  }).join("") + text(27, 316, "Massa da pedra: 45 g", { bold: true, size: 17 });
}

function web() {
  const nodes = [["Sementes", 51, 89], ["Pássaros", 340, 144], ["Gavião", 632, 144], ["Folhas", 51, 240], ["Insetos", 340, 240]];
  return arrow(206, 111, 333, 160) + arrow(417, 237, 417, 189) + arrow(495, 166, 625, 166) + arrow(206, 262, 333, 262) +
    nodes.map(([name, x, y]) => rect(x, y, 155, 44, "#eaf3ee", 8) + center(x + 77, y + 29, name, { bold: true, size: 19 })).join("");
}

function basin() {
  return `<path d="M24 265V150l160-70 137 78 168 67 327 0v40z" fill="#daeade"/>
    <path d="M215 148q68 0 140 52t240 48" fill="none" stroke="${blue}" stroke-width="12" stroke-linecap="round"/>` +
    rect(110, 116, 85, 42, "#66767c") + rect(623, 198, 80, 34, "#ab7458") +
    text(47, 293, "Montante · asfalto e estacionamento", { size: 18, bold: true }) +
    text(806, 293, "Jusante · bairro baixo", { size: 18, anchor: "end", bold: true });
}

function poster() {
  return rect(26, 76, 788, 232, "#eaf3ee", 16) +
    `<path d="M380 110c-100 32-177-24-292 38s-72 99-32 102" fill="none" stroke="${blue}" stroke-width="29" stroke-linecap="round"/>
    <path d="M269 147l6 65h61l7-65M262 144h89m-74-10h58" fill="none" stroke="${green}" stroke-width="6" stroke-linejoin="round"/>` +
    text(397, 168, "O rio não é o fim da linha.", { size: 25, bold: true }) +
    text(397, 207, "Descarte no lugar certo.", { size: 23 });
}

export function etecPicture(item) {
  const renderers = { triangle, shadows, shadowsReviewed, route, routeReviewed, grid, cylinders, web, basin, poster, bars: chart, line: chart };
  const content = (renderers[item.visual] ?? panels)(item);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="840" height="340" viewBox="0 0 840 340">
  <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="${green}"/></marker></defs>
  ${rect(0, 0, 840, 340, "#fcfdf9", 16)}<g font-family="${font}">
  ${text(28, 48, item.title, { size: 27, bold: true })}${content}</g></svg>`);
}

export function etecComicPicture(item, art) {
  const dialogue = item.rows.map(([label, value], index) => {
    const x = 24 + index * 264;
    const lines = wrap(value, 24);
    if (lines.length > 4) throw new Error(`Comic dialogue too long: ${value}`);
    return rect(x + 4, 334, 256, 128, "#edf4ed", 9) +
      text(x + 16, 359, label, { size: 17, bold: true, color: green }) +
      lines.map((entry, i) => text(x + 16, 387 + i * 20, entry, { size: 18 })).join("");
  }).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="840" height="480" viewBox="0 0 840 480">
    ${rect(0, 0, 840, 480, "#fcfdf9", 16)}
    <g font-family="${font}">${text(28, 43, item.title, { size: 25, bold: true })}
    <image x="24" y="62" width="792" height="264" href="data:image/png;base64,${art}"/>
    ${dialogue}</g></svg>`);
}
