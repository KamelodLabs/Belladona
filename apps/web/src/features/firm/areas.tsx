import { Archive, Pencil } from "lucide-react";
import { useState } from "react";
import { Button, IconButton, Modal, TextField } from "@/shared/ui";
import { useApp } from "../overview/store";
import { areaCount } from "./model";
import type { Firm } from "./use-firm";
import { Note } from "./ui";

export function Areas({ firm, close }: { firm: Firm; close: () => void }) {
  const { db } = useApp();
  const [naming, name] = useState("");
  const [edit, set] = useState<{ from: string; to: string }>();
  const { areas, archivedAreas = [] } = firm.data;
  const tags = db.items
    .filter((d) => d.kind === "case" && !d.trash)
    .map((d) => d.tag);
  return (
    <Modal title="Áreas de práctica" exit={close}>
      <Note>
        Se usan en expedientes, playbooks y plantillas. Archivar una no cambia
        lo ya clasificado.
      </Note>
      <form
        className="fm-area-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await firm.act({ type: "area", name: naming })) name("");
        }}
      >
        <TextField
          label="Nueva área"
          value={naming}
          onChange={(e) => name(e.target.value)}
          required
        />
        <Button type="submit" variant="primary">
          Agregar
        </Button>
      </form>
      <ul className="fm-area-list">
        {areas.map((a) => {
          const n = areaCount(firm.data, a, tags);
          return edit?.from === a ? (
            <li key={a}>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    edit.to.trim() === a ||
                    (await firm.act({
                      type: "area-rename",
                      name: a,
                      to: edit.to,
                    }))
                  )
                    set(undefined);
                }}
              >
                <input
                  aria-label={"Nuevo nombre de " + a}
                  value={edit.to}
                  autoFocus
                  onChange={(e) => set({ from: a, to: e.target.value })}
                />
                <small>Enter guarda</small>
              </form>
            </li>
          ) : (
            <li key={a}>
              <span>{a}</span>
              <small>
                {n} {n === 1 ? "expediente" : "expedientes"}
              </small>
              <IconButton
                label={"Cambiar nombre de " + a}
                icon={Pencil}
                size="compact"
                onClick={() => set({ from: a, to: a })}
              />
              <IconButton
                label={"Archivar " + a}
                icon={Archive}
                size="compact"
                onClick={() => firm.act({ type: "area-archive", name: a })}
              />
            </li>
          );
        })}
      </ul>
      {archivedAreas.length > 0 && (
        <Note>
          Archivadas · {archivedAreas.length} ({archivedAreas.join(", ")})
        </Note>
      )}
    </Modal>
  );
}
