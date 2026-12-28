// The local producer of an answer: a passage of the document, never a model.
import { extract, type Item } from "../overview/model";

export type Analysis =
  { ok: true; answer: string; quote: string } | { ok: false; message: string };

export function analyze(doc: Item, rule: string): Analysis {
  if (!doc.text?.trim())
    return { ok: false, message: "El documento no tiene texto legible." };
  const quote = extract(doc.text, rule);
  return { ok: true, answer: quote, quote };
}
