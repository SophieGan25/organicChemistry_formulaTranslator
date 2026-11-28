// Renders a structured name as text, per language (§4.8). Names are rendered, never translated.
// Each segment keeps its role and atoms, so the name can be coloured like the structure (§4.7).
import { groupBySize, type StructuredName } from "../naming/alkane";
import { ALKANE_SUFFIX, alkyl, MULTIPLIERS, STEMS, type Lang } from "./tables";

export interface Segment {
  text: string;
  role: "substituent" | "parent";
  atoms: number[];
}

export function renderName(name: StructuredName, lang: Lang): Segment[] {
  const segments: Segment[] = groupBySize(name.substituents).map((gr, i) => ({
    text: `${i ? "-" : ""}${gr.locants.join(",")}-${MULTIPLIERS[gr.count]}${alkyl(gr.carbons)}`,
    role: "substituent",
    atoms: name.substituents.filter((s) => s.carbons === gr.carbons).flatMap((s) => s.atoms),
  }));
  segments.push({ text: STEMS[name.parent.carbons] + ALKANE_SUFFIX[lang], role: "parent", atoms: name.parent.atoms });
  // German substance names are nouns: the first letter of the whole name is a capital
  if (lang === "de") segments[0].text = segments[0].text.replace(/[a-z]/, (c) => c.toUpperCase());
  return segments;
}

export const nameText = (segments: Segment[]) => segments.map((s) => s.text).join("");
