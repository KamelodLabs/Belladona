import type { JSONContent } from "@tiptap/core";
import type { Convention } from "../../contracts";
import { day, fold, type Item } from "./model";

export const fieldTypes = {
  text: "Texto",
  date: "Fecha",
  number: "Número",
  currency: "Moneda (MXN)",
  boolean: "Sí o no",
  choice: "Lista de opciones",
};
export type LegalField = {
  id?: string;
  name: string;
  kind: keyof typeof fieldTypes;
  value: string;
  options?: string[];
  dateStyle?: Convention["dates"];
  /** The currency the amount was written in; pesos when never said. */
  currency?: Convention["currency"];
  /** The language it is written in; es-MX when never said. */
  locale?: Convention["language"];
};

const locales = ["es-MX", "es-ES", "en-GB", "pt-BR"];
const currencies = ["MXN", "USD", "EUR", "GBP"];

/**
 * A field written the way the document writes. An amount already filled keeps
 * its currency: a format change never turns pesos into another money.
 */
export function withConvention(
  field: LegalField,
  convention?: Convention,
): LegalField {
  if (!convention || !["date", "currency", "number"].includes(field.kind))
    return field;
  const { language, dates, currency } = convention;
  return {
    ...field,
    locale: language,
    ...(field.kind === "date" && { dateStyle: dates }),
    ...(field.kind === "currency" && !field.value.trim() && { currency }),
  };
}

export const fieldKey = (name: string) =>
  fold(name.trim().replace(/\s+/g, " "));
export const linkedFields = [
  "Cliente",
  "Correo del cliente",
  "Teléfono del cliente",
  "RFC del cliente",
  "Expediente",
  "Folio",
  "Jurisdicción",
  "Materia",
  "Responsable",
  "Fecha",
  "Despacho",
];

export function prefill(
  name: string,
  matter?: Item,
  linked?: Item,
  firm?: string,
): string {
  const m = matter?.kind === "case" && !matter.trash ? matter : undefined;
  const client =
    linked?.kind === "client" && !linked.trash && linked.id === m?.client
      ? linked
      : undefined;
  const values = new Map([
    ["despacho", firm],
    ["cliente", client?.name],
    ["correo del cliente", client?.email],
    ["telefono del cliente", client?.phone],
    ["rfc del cliente", client?.folio],
    ["expediente", m?.name],
    ["asunto", m?.name],
    ["folio", m?.folio],
    ["jurisdiccion", m?.place],
    ["lugar", m?.place],
    ["materia", m?.tag],
    ["responsable", m?.owner],
    ["fecha", day()],
  ]);
  return values.get(fieldKey(name)) || "";
}

// Keep raw values in the document. Only the presentation is locale-dependent.
export function formatField(field: LegalField): string | undefined {
  const value = field.value.trim();
  if (!value) return;
  if (field.kind === "text") return value;
  if (field.kind === "boolean")
    return value === "true" ? "Sí" : value === "false" ? "No" : undefined;
  if (field.kind === "choice")
    return field.options?.includes(value) ? value : undefined;
  if (field.kind === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return;
    const date = new Date(value + "T00:00:00Z");
    if (
      !Number.isFinite(date.getTime()) ||
      !date.toISOString().startsWith(value)
    )
      return;
    return date.toLocaleDateString(field.locale ?? "es-MX", {
      dateStyle: field.dateStyle || "long",
      timeZone: "UTC",
    });
  }
  const currency = field.kind === "currency";
  if (!/^-?\d+(?:\.\d+)?$/.test(value)) return;
  const decimals = value.split(".")[1]?.length || 0;
  if ((currency && decimals > 2) || value.replace(/\D/g, "").length > 15)
    return;
  return Number(value).toLocaleString(
    field.locale ?? "es-MX",
    currency
      ? { style: "currency", currency: field.currency ?? "MXN" }
      : { maximumFractionDigits: 15 },
  );
}

export function fieldNode(field: LegalField): JSONContent {
  return {
    type: "templateVariable",
    attrs: { field, label: formatField(field) || "{{" + field.name + "}}" },
  };
}

export function fieldFrom(attrs: Record<string, unknown>): LegalField {
  const raw = attrs.field as Partial<LegalField> | null;
  if (
    raw &&
    typeof raw.name === "string" &&
    raw.name.trim() &&
    typeof raw.kind === "string" &&
    Object.hasOwn(fieldTypes, raw.kind)
  ) {
    return {
      name: raw.name,
      ...(typeof raw.id === "string" && raw.id ? { id: raw.id } : {}),
      kind: raw.kind,
      value: typeof raw.value === "string" ? raw.value : "",
      ...(raw.kind === "date" &&
      (raw.dateStyle === "short" || raw.dateStyle === "medium")
        ? { dateStyle: raw.dateStyle }
        : {}),
      ...(currencies.includes(raw.currency!) && { currency: raw.currency }),
      ...(locales.includes(raw.locale!) && { locale: raw.locale }),
      ...(raw.kind === "choice"
        ? {
            options: Array.isArray(raw.options)
              ? raw.options.filter((v) => typeof v === "string")
              : [],
          }
        : {}),
    };
  }
  const name =
    String(attrs.label || "")
      .replace(/^\{\{|\}\}$/g, "")
      .trim() || "Campo";
  return {
    name,
    kind: fieldKey(name) === "fecha" ? "date" : "text",
    value: "",
  };
}

export const fieldIdentity = (field: LegalField) =>
  field.id ? "id:" + field.id : "name:" + fieldKey(field.name);
export function fieldsOf(doc: JSONContent): LegalField[] {
  const fields = new Map<string, LegalField>();
  function visit(node: JSONContent) {
    if (node.type === "templateVariable") {
      const field = fieldFrom(node.attrs || {});
      const key = fieldIdentity(field);
      if (!fields.has(key) || (node.attrs?.field && !fields.get(key)?.value))
        fields.set(key, field);
    }
    node.content?.forEach(visit);
  }
  visit(doc);
  return Array.from(fields.values());
}

export function replaceFields(
  doc: JSONContent,
  fields: LegalField[],
): JSONContent {
  const byId = new Map(fields.map((f) => [fieldIdentity(f), f]));
  function visit(node: JSONContent): JSONContent {
    if (node.type === "templateVariable") {
      const field = byId.get(fieldIdentity(fieldFrom(node.attrs || {})));
      if (field)
        return { ...node, attrs: { ...node.attrs, ...fieldNode(field).attrs } };
    }
    return node.content ? { ...node, content: node.content.map(visit) } : node;
  }
  return visit(doc);
}

export function templateSource(doc: JSONContent): JSONContent {
  if (doc.type === "templateVariable") {
    return {
      ...doc,
      ...fieldNode({ ...fieldFrom(doc.attrs || {}), value: "" }),
    };
  }
  if (!doc.content) return doc;
  return {
    ...doc,
    content: doc.content.flatMap((child) => {
      if (child.type !== "text" || !child.text || doc.type === "codeBlock")
        return [templateSource(child)];
      return child.text
        .split(/(\{\{[^{}]+\}\})/g)
        .filter(Boolean)
        .map((text) =>
          text.startsWith("{{") && text.endsWith("}}")
            ? { ...fieldNode(fieldFrom({ label: text })), marks: child.marks }
            : { ...child, text },
        );
    }),
  };
}

export function documentText(node: JSONContent): string {
  if (node.type === "hardBreak") return "\n";
  if (node.content)
    return node.content
      .map(documentText)
      .join(
        ["paragraph", "heading", "codeBlock"].includes(node.type || "")
          ? ""
          : node.type === "tableRow"
            ? "\t"
            : "\n",
      );
  return node.text || node.attrs?.label || node.attrs?.latex || "";
}

export function pendingFields(d: Item): boolean {
  if (!d.json) return false;
  const values = new Map<string, string>();
  function invalid(node: JSONContent): boolean {
    if (node.type === "templateVariable") {
      const field = fieldFrom(node.attrs || {});
      const key = fieldIdentity(field);
      const label = formatField(field);
      if (!label || (values.has(key) && label !== values.get(key))) return true;
      values.set(key, label);
    }
    return !!node.content?.some(invalid);
  }
  return invalid(d.json);
}
