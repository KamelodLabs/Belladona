/**
 * The request of the arbitration that the English portal frames draw. Example
 * data: nothing was sent yet, so it raises no notice for the firm.
 */
import type { Delivery, Entity, RequestItem } from "../../contracts";
import { row } from "../overview/model";

const at = (day: string, time: string) =>
  Date.parse(`2027-01-${day}T${time}:00-06:00`);
const id = "s-hechos";
const sent = { matter: "arbitraje", parent: id };

const items: RequestItem[] = [
  {
    id: "h1",
    label:
      "Who negotiated the supply agreement for Grupo Altavista, and in what role?",
    type: "text",
  },
  {
    id: "h2",
    label: "When did you first notify Nordhaven of the delivery failure?",
    type: "date",
  },
  {
    id: "h3",
    label: "Was there a meeting with Nordhaven before the notice?",
    type: "option",
    options: ["Yes", "No"],
  },
  {
    id: "h4",
    label: "Does Nordhaven still hold any advance payment?",
    type: "option",
    options: ["Yes", "I am not sure"],
  },
  {
    id: "h5",
    label: "Describe the losses caused by the late deliveries.",
    type: "text",
  },
  {
    id: "contrato",
    label: "Signed supply agreement and amendments",
    type: "file",
  },
  { id: "correo", label: "Correspondence with Nordhaven, 2026", type: "file" },
  { id: "facturas", label: "Invoices for replacement parts", type: "file" },
];

export function arbitrationRequest(): Entity[] {
  const answer = (item: string, x: Partial<Delivery>) =>
    row("delivery", x.name ?? item, {
      ...sent,
      id: `${id}:${x.file ?? item}`,
      item,
      status: "Borrador",
      ...x,
    });
  const invoice = (file: string, month: string, time: string, size: number) =>
    answer("facturas", {
      file,
      name: `Invoices_replacement_${month}_2026.pdf`,
      size,
      format: "PDF",
      at: at("11", time),
    });
  return [
    row("share", "ICC Arbitration 27114/2026 · Altavista v. Nordhaven", {
      id,
      matter: "arbitraje",
      status: "Activo",
      token: "9Lm4-Tc2V",
      requiresCode: true,
      recipient: "Rodrigo Mendoza",
      email: "rmendoza@grupoaltavista.mx",
      company: "Grupo Altavista",
      contact: {
        name: "Mariana Solís",
        title: "Partner",
        email: "msolis@ibarrasolis.mx",
        phone: "+52 55 5207 4419",
      },
      items,
      download: true,
      copies: [
        row("doc", "Draft statement of facts", {
          id: id + ":facts",
          text: "Draft statement of facts. Example data.",
        }),
      ],
      expires: "2027-01-29",
      sentAt: at("08", "10:30"),
      at: at("08", "10:30"),
    }),
    answer("h1", {
      text: "Alejandra Cervantes Ruiz, legal representative",
      at: at("11", "17:08"),
    }),
    answer("h2", { text: "2026-04-14", at: at("11", "17:09") }),
    answer("h3", { text: "No", at: at("11", "17:16") }),
    answer("h4", { text: "Yes", at: at("11", "17:16") }),
    answer("correo", {
      file: "h-correo",
      name: "Nordhaven_2026.pdf",
      size: 1_200_000,
      format: "PDF",
      status: "Corregir",
      review:
        "The file you sent is missing April. Please upload the full thread.",
      at: at("11", "17:10"),
    }),
    invoice("h-may", "May", "17:12", 2_100_000),
    invoice("h-jun", "Jun", "17:13", 1_800_000),
  ];
}
