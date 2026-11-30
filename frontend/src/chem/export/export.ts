// One result as a picture (§4.9): the drawing, the name, the formulas and the colour legend.
// The SVG is put together in the browser from the drawing RDKit already made; the PNG is that SVG on a canvas.
// Nothing is sent to a server.
import type { Segment } from "../names/render";

type Coloured = Pick<Segment, "text" | "role">[];
export interface Card {
  /** the SVG text of the drawing, as RDKit writes it */
  drawing: string;
  drawingSize: [width: number, height: number];
  /** the coloured name, or plain text for a structure without a name */
  title: Coloured | string;
  lines: [label: string, value: Coloured | string][];
  /** small print under the lines: what E and Z mean, the colour legend */
  notes: string[];
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
/** CH3–CH2–OH → CH₃–CH₂–OH: marks the counts of a formula, so the picture can set them as subscripts */
export const subscript = (formula: string) => formula.replace(/(?<=[A-Za-z)])\d+/g, (digits) => [...digits].map((d) => SUB[Number(d)]).join(""));

// A count is set lower and smaller. The empty-looking span after it moves the line back up (it holds a zero-width space).
const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[₀-₉]+/g, (run) => `<tspan dy="5" font-size="70%">${[...run].map((c) => SUB.indexOf(c)).join("")}</tspan><tspan dy="-5">​</tspan>`);
// §4.7: main chain blue and bold, side groups orange (darkened for text) and underlined
const spans = (value: Coloured | string) =>
  typeof value === "string"
    ? escape(value)
    : value.map((s) => (s.role === "parent" ? `<tspan fill="#0072B2" font-weight="700">${escape(s.text)}</tspan>` : `<tspan fill="#8F5E00" text-decoration="underline">${escape(s.text)}</tspan>`)).join("");

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    if (lines.length && `${lines.at(-1)} ${word}`.length <= width) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  return lines;
}

const WIDTH = 720;
const PAD = 32;

export function cardSvg(card: Card): string {
  const [dw, dh] = card.drawingSize;
  const drawing = card.drawing.replace(/<\?xml[^>]*\?>\s*/, "").replace("<svg ", `<svg x="${(WIDTH - dw) / 2}" y="84" `);
  let y = 84 + dh + 40;
  const body: string[] = [];
  for (const [label, value] of card.lines) {
    body.push(`<text x="${PAD}" y="${y}" font-size="14" fill="#515A66">${escape(label)}</text>`, `<text x="${PAD}" y="${y + 26}" font-size="20">${spans(value)}</text>`);
    y += 62;
  }
  for (const line of card.notes.flatMap((note) => wrap(note, 96))) {
    body.push(`<text x="${PAD}" y="${y}" font-size="14" fill="#515A66">${escape(line)}</text>`);
    y += 22;
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${y + PAD - 12}" viewBox="0 0 ${WIDTH} ${y + PAD - 12}" font-family="'IBM Plex Sans', Arial, Helvetica, sans-serif" fill="#16191D">`,
    `<rect width="100%" height="100%" fill="#FFFFFF"/>`,
    `<text x="${PAD}" y="58" font-size="30">${spans(card.title)}</text>`,
    drawing,
    ...body,
    `</svg>`,
  ].join("\n");
}

/** 2-methylbut-2-ene_2026-11-27.png */
export const fileName = (title: string, extension: string, date = new Date()) => `${title.replace(/[\\/:*?"<>|\s]+/g, "_")}_${date.toISOString().slice(0, 10)}.${extension}`;

export async function svgToPng(svg: string, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    await new Promise((loaded, failed) => {
      image.onload = loaded;
      image.onerror = failed;
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((done, failed) => canvas.toBlob((blob) => (blob ? done(blob) : failed(new Error("the picture could not be made"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
