/** The audit log. It is read and exported; nothing here edits or deletes it. */
import { Download } from "lucide-react";
import { stamp } from "../editor/tracked";
import { useState } from "react";
import type { AuditEntry } from "../../contracts";
import { Button, Modal, SelectField } from "@/shared/ui";
import { download } from "../overview/store";
import { Header } from "../overview/ui";
import { csv } from "./csv";
import { filterAudit } from "./model";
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
  const [kind, setKind] = useState("");
  const [range, setRange] = useState("7");
  const [now] = useState(() => Date.now());
  const [open, show] = useState<AuditEntry>();
  const all = firm.data.audit;
  const shown = filterAudit(
    all,
    { who, matter, kind, days: Number(range) },
    now,
  ).toReversed();
  // "5 – 12 ene 2027": the start drops what the end already says.
  const span = (n: number) => {
    const [from, to] = [shortDay(now - n * 864e5), shortDay(now)];
    const same = from.slice(from.indexOf(" ")) === to.slice(to.indexOf(" "));
    return `${same ? from.slice(0, from.indexOf(" ")) : from} – ${to}`;
  };
  const days = new Map<string, AuditEntry[]>();
  for (const e of shown) {
    const day = shortDay(e.at);
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  const values = (key: "who" | "matter" | "kind", every: string) => [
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
                  stamp(e.at).toISOString(),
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
        <SelectField
          label="Tipo"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          options={values("kind", "Tipo: todos")}
        />
        <SelectField
          label="Fechas"
          value={range}
          onChange={(e) => setRange(e.target.value)}
          options={[
            ["7", span(7)],
            ["30", span(30)],
            ["0", "Todas las fechas"],
          ]}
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
                  {e.run && firm.admin ? (
                    <button
                      type="button"
                      aria-label={"Detalle de ejecución: " + e.verb}
                      onClick={() => show(e)}
                    >
                      <b>{e.who}</b>
                    </button>
                  ) : (
                    <b>{e.who}</b>
                  )}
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
        {all.length} eventos. Los administradores pueden abrir el detalle
        técnico de cada ejecución del agente.
      </Note>
      {open?.run && (
        <Modal title="Detalle de ejecución" exit={() => show(undefined)}>
          <Note>
            {open.verb} {open.object}
            {open.role && " · " + open.role}. Visible solo para administradores.
          </Note>
          {open.run.map((part) => (
            <section key={part.title}>
              <h3>{part.title}</h3>
              <dl className="fm-run">
                {part.rows.map((r) => (
                  <div key={r.label}>
                    <dt>{r.label}</dt>
                    <dd>{r.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </Modal>
      )}
    </>
  );
}
