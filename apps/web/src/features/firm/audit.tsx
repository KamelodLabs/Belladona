/** The audit log. It is read and exported; nothing here edits or deletes it. */
import { Download } from "lucide-react";
import { useState } from "react";
import type { AuditEntry } from "../../contracts";
import { Button, SelectField } from "@/shared/ui";
import { download } from "../overview/store";
import { Header } from "../overview/ui";
import { csv } from "./csv";
import type { Firm } from "./use-firm";
import { Note, shortDay } from "./ui";

const time = (at: number) =>
  new Date(at).toLocaleTimeString("es-MX", {
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  });

export function Audit({ firm }: { firm: Firm }) {
  const [who, setWho] = useState("");
  const [matter, setMatter] = useState("");
  const all = firm.data.audit;
  const shown = all
    .filter((e) => (!who || e.who === who) && (!matter || e.matter === matter))
    .toReversed();
  const days = new Map<string, AuditEntry[]>();
  for (const e of shown) {
    const day = shortDay(e.at);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  const values = (key: "who" | "matter", every: string) => [
    ["", every] as [string, string],
    ...[...new Set(all.flatMap((e) => e[key] ?? []))].map(
      (v): [string, string] => [v, v],
    ),
  ];
  return (
    <>
      <Header
        title="Registro de auditoría"
        crumbs={[
          ["Ajustes", "/firm/settings/security"],
          ["Registro de auditoría"],
        ]}
      >
        <Button
          icon={Download}
          onClick={() =>
            download(
              "auditoria.csv",
              csv([
                ["Fecha", "Quién", "Qué hizo", "Sobre", "Expediente"],
                ...shown.map((e) => [
                  new Date(e.at).toISOString(),
                  e.who,
                  e.verb,
                  e.object,
                  e.matter ?? "",
                ]),
              ]),
            )
          }
        >
          Exportar CSV
        </Button>
      </Header>
      <div className="fm-filters">
        <SelectField
          label="Persona"
          value={who}
          onChange={(e) => setWho(e.target.value)}
          options={values("who", "Persona: todas")}
        />
        <SelectField
          label="Expediente"
          value={matter}
          onChange={(e) => setMatter(e.target.value)}
          options={values("matter", "Expediente: todos")}
        />
      </div>
      <table className="fm-table fm-log" aria-label="Registro de auditoría">
        <thead>
          <tr>
            {["Hora", "Quién", "Qué hizo", "Expediente"].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        {[...days].map(([day, entries]) => (
          <tbody key={day}>
            <tr>
              <th colSpan={4} scope="rowgroup">
                {day}
              </th>
            </tr>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{time(e.at)}</td>
                <td>
                  <b>{e.who}</b>
                  {e.role && <small>{e.role}</small>}
                </td>
                <td>
                  <span>{e.verb}</span> <b>{e.object}</b>
                  {e.note && <small>{e.note}</small>}
                </td>
                <td>{e.matter}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      <Note>
        El registro no se puede editar ni borrar. Muestra {shown.length} de{" "}
        {all.length} eventos.
      </Note>
    </>
  );
}
