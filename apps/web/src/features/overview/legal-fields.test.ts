import { expect, test } from "vitest";
import { row } from "./model";
import {
  fieldNode,
  fieldsOf,
  formatField,
  prefill,
  replaceFields,
  templateSource,
  pendingFields,
  documentText,
  type LegalField,
} from "./legal-fields";

test("templates strip values, preserve marks and reject inconsistent copies", () => {
  const first = { ...fieldNode(amount), marks: [{ type: "bold" }] };
  const source = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [first, { type: "text", text: " y {{Honorarios}}" }],
      },
    ],
  };
  const clean = templateSource(source);
  expect(JSON.stringify(clean)).not.toContain("1234");
  expect(pendingFields(row("doc", "Draft", { json: clean }))).toBe(true);
  const copy = replaceFields(clean, [amount]);
  expect(documentText(copy)).toBe("$1,234.50 y $1,234.50");
  expect(copy.content?.[0].content?.[0].marks).toEqual(first.marks);
  expect(pendingFields(row("doc", "Draft", { json: copy }))).toBe(false);
  const mismatch = {
    ...copy,
    content: [first, fieldNode({ ...amount, value: "99" })],
  };
  expect(pendingFields(row("doc", "Draft", { json: mismatch }))).toBe(true);
});

const amount: LegalField = {
  name: "Honorarios",
  kind: "currency",
  value: "1234.50",
};

test("typed values are exact, calendar-valid and locale formatted", () => {
  expect(formatField(amount)).toBe("$1,234.50");
  expect(formatField({ ...amount, value: "0" })).toBe("$0.00");
  for (const value of [
    "",
    " ",
    "1.234",
    "12 pesos",
    "Infinity",
    "1e9",
    "99999999999999999999",
  ]) {
    expect(formatField({ ...amount, value })).toBeUndefined();
  }
  expect(formatField({ ...amount, kind: "number", value: "-1200.125" })).toBe(
    "-1,200.125",
  );
  const date = { ...amount, kind: "date" as const };
  expect(formatField({ ...date, value: "2024-02-29" })).toBe(
    "29 de febrero de 2024",
  );
  expect(formatField({ ...date, value: "2025-02-29" })).toBeUndefined();
  const choice: LegalField = {
    name: "Vía",
    kind: "choice",
    options: ["Civil", "Laboral"],
    value: "Civil",
  };
  expect(formatField(choice)).toBe("Civil");
  expect(formatField({ ...choice, value: "Otra" })).toBeUndefined();
});

test("legacy and typed occurrences resolve together without losing marks or nested structure", () => {
  const original = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "templateVariable",
            attrs: { label: "{{ Honorarios }}" },
            marks: [{ type: "bold" }],
          },
        ],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [fieldNode(amount)] }],
              },
            ],
          },
        ],
      },
      {
        type: "paragraph",
        content: [{ type: "legalCitation", attrs: { label: "Artículo 1" } }],
      },
    ],
  };
  const fields = fieldsOf(original);
  expect(fields).toEqual([amount]);
  const filled = replaceFields(original, [{ ...amount, value: "120" }]);
  expect(fieldsOf(filled)).toEqual([{ ...amount, value: "120" }]);
  expect(filled.content?.[0].content?.[0]).toMatchObject({
    attrs: { label: "$120.00" },
    marks: [{ type: "bold" }],
  });
  expect(JSON.stringify(filled).match(/\$120\.00/g)).toHaveLength(2);
  expect(filled.content?.[2]).toEqual(original.content[2]);
  expect(fieldsOf(original)).toEqual([amount]);
});

test("only the linked client is eligible and missing data stays pending", () => {
  const client = row("client", "Empresa A", { email: "a@example.test" });
  const matter = row("case", "Contrato", {
    client: client.id,
    folio: "000012",
    place: "Toluca",
  });
  expect(prefill("Folio", matter, client)).toBe("000012");
  expect(prefill("cliente", matter, client)).toBe(client.name);
  expect(prefill("Correo del cliente", matter, client)).toBe(client.email);
  expect(prefill("Jurisdicción", matter, client)).toBe("Toluca");
  expect(prefill("cliente", matter, row("client", "Empresa B"))).toBe("");
  expect(prefill("cliente")).toBe("");
  expect(prefill("__proto__")).toBe("");
});

test("los campos conservan falso y el formato de fecha al reabrir", () => {
  const date: LegalField = {
    name: "Firma",
    kind: "date",
    dateStyle: "short",
    value: "2026-12-01",
  };
  const no: LegalField = { name: "Renovable", kind: "boolean", value: "false" };
  const fields = fieldsOf({
    type: "doc",
    content: [fieldNode(date), fieldNode(no)],
  });
  expect(fields).toEqual([date, no]);
  expect(formatField(fields[1])).toBe("No");
  expect(formatField(fields[0])).toMatch(/^0?1\/12\/26$/);
  expect(prefill("Despacho", undefined, undefined, "Firma A")).toBe("Firma A");
});
