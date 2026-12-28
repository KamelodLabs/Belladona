// Frame LqssD: every state of a review cell at its real size.
import { Play, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import type { ReviewCell } from "../../contracts";
import { Button } from "@/shared/ui";
import { CellBody } from "../table-review";

const at = 0;
const stamp = { by: "Mariana Solís", at };
const long = "3 meses de renta vigente, sin perjuicio de rentas vencidas.";
const answered = (text = long): ReviewCell["run"] => ({
  state: "answered",
  answer: { type: "text", value: text },
  text,
  citationIds: ["q"],
});
const cell = (
  run: ReviewCell["run"],
  state: ReviewCell["human"]["state"] = "unverified",
  locked = false,
): ReviewCell => ({
  docId: "d",
  columnId: "c",
  revision: 1,
  run,
  human: state === "unverified" ? { state } : { state, by: stamp.by, at },
  locked: locked ? stamp : undefined,
  history: [],
});

type Sample = {
  cell: ReviewCell;
  stale?: boolean;
  open?: boolean;
  expanded?: boolean;
};
function Box({ cell: c, stale, open, expanded }: Sample) {
  return (
    <table className="tr-grid lab-cell">
      <tbody>
        <tr>
          <td
            role="gridcell"
            aria-selected={open || undefined}
            data-run={c.run.state}
            data-state={c.human.state}
            data-stale={stale || undefined}
            data-locked={c.locked ? "" : undefined}
          >
            <CellBody
              cell={c}
              column={{ type: "text", width: 210 }}
              stale={stale}
              expanded={expanded}
              framed
            />
          </td>
        </tr>
      </tbody>
    </table>
  );
}

const states: [string, string, Sample[], ReactNode?][] = [
  [
    "En curso",
    "El agente está leyendo el documento. No se puede verificar.",
    [{ cell: cell({ state: "running" }) }],
  ],
  [
    "Sin verificar",
    "Respondida con cita. Nadie la ha comprobado.",
    [{ cell: cell(answered()) }],
  ],
  [
    "Verificada",
    "Una persona la comprobó contra la fuente.",
    [{ cell: cell(answered(), "verified") }],
    <small key="n">Mariana Solís · 12 ene 2027, 10:02</small>,
  ],
  [
    "Por revisar",
    "Marcada para una segunda lectura (F).",
    [{ cell: cell(answered(), "needs_review") }],
    <small key="n">Nota: confirmar si aplica a la prórroga</small>,
  ],
  [
    "Problema",
    "La respuesta es incorrecta o la cita no la sostiene.",
    [{ cell: cell(answered(), "problem") }],
    <small key="n">«La cita habla de mora, no de terminación»</small>,
  ],
  [
    "No encontrado",
    "El documento se leyó completo y no lo dice.",
    [
      {
        cell: cell({
          state: "not_found",
          terms: [],
          pagesRead: 16,
          pagesTotal: 16,
        }),
      },
    ],
    <small key="n">
      Se buscó: «pena», «penalidad», «terminación anticipada», «rescisión» · 16
      de 16 páginas
    </small>,
  ],
  [
    "Falló",
    "No hubo respuesta. No cuenta como «No encontrado».",
    [{ cell: cell({ state: "failed", reason: "el escaneo no tiene texto" }) }],
    <span key="n" className="lab-next">
      <Button variant="secondary" size="compact">
        <RefreshCw aria-hidden="true" />
        Reintentar
      </Button>
      <small>o responder a mano</small>
    </span>,
  ],
  [
    "No revisado",
    "Columna nueva todavía sin ejecutar. El documento no se ha leído.",
    [{ cell: cell({ state: "not_run" }) }],
    <span key="n" className="lab-next">
      <Button variant="secondary" size="compact">
        <Play aria-hidden="true" />
        Ejecutar columna
      </Button>
    </span>,
  ],
  [
    "Editada manualmente",
    "La edición sobrevive a volver a ejecutar la columna.",
    [
      {
        cell: cell(
          answered("3 meses de renta; 2 si hay aviso de 120 días"),
          "verified",
        ),
      },
    ],
    <small key="n">Fernanda Rueda · el agente no la sobrescribe</small>,
  ],
  [
    "Desactualizada",
    "Cambió la instrucción de la columna. Conserva la respuesta anterior.",
    [{ cell: cell(answered()), stale: true }],
    <small key="n">Instrucción cambiada 12 ene 2027, 10:15</small>,
  ],
  [
    "Bloqueada",
    "Revisión cerrada por una socia. No se edita ni se vuelve a ejecutar.",
    [{ cell: cell(answered(), "verified", true) }],
    <small key="n">Bloqueada por Mariana Solís</small>,
  ],
  [
    "Respuesta larga",
    "Dos líneas con «…». Enter o doble clic expande la fila.",
    [
      { cell: cell(answered()), open: true },
      {
        cell: cell(
          answered(
            "3 meses de renta vigente, sin perjuicio de rentas vencidas ni de la devolución del depósito.",
          ),
        ),
        open: true,
        expanded: true,
      },
    ],
  ],
];

export function CellStates() {
  return (
    <section className="lab-cells" id="cell-states">
      <h2>Estados de celda</h2>
      <p>
        Tamaño real (210 × 56, columna «Pena por term. anticipada»). Cada estado
        se distingue por icono y texto, no solo por color.
      </p>
      <div>
        {states.map(([name, about, samples, note]) => (
          <article key={name}>
            <h3>{name}</h3>
            <p>{about}</p>
            {samples.map((s, i) => (
              <Box key={i} {...s} />
            ))}
            {note}
          </article>
        ))}
      </div>
    </section>
  );
}
