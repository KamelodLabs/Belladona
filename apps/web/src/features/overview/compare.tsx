import { useState, useEffect } from "react";
import { diffWordsWithSpace } from "diff";
import { useApp, visit, save, toast } from "./store";
import { dateLabel, row } from "./model";
import { A, Header, Picker, Btn } from "./ui";
import { importFiles } from "./files";
import { FirstRun } from "./review-empty";
export function Compare({ selection }: { selection?: string[] }) {
  const app = useApp();
  const { list, get } = app;
  const [id, tab, sub] = selection || [app.id, app.tab, app.sub];
  const docs = list("doc").filter((d) => d.text);
  const [left, l] = useState(
    id || docs.find((d) => d.versions?.length)?.id || docs[0]?.id,
  );
  const [right, r] = useState(tab || left);
  const a = get(left),
    b = get(right);
  const [idx, index] = useState(
      sub !== undefined
        ? Number(sub)
        : tab && tab !== id
          ? -1
          : a?.versions?.length
            ? 0
            : -1,
    ),
    [mode, view] = useState("Unificada"),
    [decisions, set] = useState<Record<number, boolean>>({}),
    [filter, change] = useState("Todo"),
    [pending, onlyPending] = useState(false);
  useEffect(() => {
    if (selection) return;
    function follow() {
      const hash = location.hash;
      if (!hash || hash === "#main-content") return;
      const target =
        /^#change\d+$/.test(hash) && document.getElementById(hash.slice(1));
      if (!target)
        return toast("No se encontró el cambio en esta comparación.");
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center" });
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [selection]);
  const old = (idx < 0 ? a?.text : a?.versions?.[idx]?.text) || "",
    fresh = b?.text || "";
  const diff = diffWordsWithSpace(old, fresh, {
    timeout: 350,
    maxEditLength: 12000,
  });
  const changes = diff?.filter((x) => x.added || x.removed) || [];
  if (!docs.length)
    return (
      <>
        {!selection && <Header title="Comparar versiones" />}
        <FirstRun
          title="Aún no hay documentos que comparar"
          action={
            <A className="primary" to="/library">
              Ir a la Biblioteca
            </A>
          }
        >
          Sube o crea un documento y compáralo con otra versión para decidir
          cada cambio.
        </FirstRun>
      </>
    );
  return (
    <>
      {!selection && (
        <Header title="Comparar versiones">
          <A to="/library">Biblioteca</A>
        </Header>
      )}
      <section className="stack comparison">
        <div className="pair">
          <label>
            Original
            <Picker
              kind="doc"
              value={left}
              onChange={(x) => {
                l(x);
                index(-1);
                set({});
              }}
              data={docs}
              empty=""
            />
            <select
              aria-label="Versión"
              value={idx}
              onChange={(e) => {
                index(Number(e.target.value));
                set({});
              }}
            >
              <option value="-1">Actual</option>
              {a?.versions?.map((v, i) => (
                <option key={i} value={i}>
                  v{i + 1} · {dateLabel(v.at)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Revisión
            <Picker
              kind="doc"
              value={right}
              data={docs}
              onChange={(x) => {
                r(x);
                set({});
              }}
              empty=""
            />
            <label className="upload outline">
              Subir DOCX o TXT
              <input
                type="file"
                accept=".docx,.txt"
                onChange={async (e) => {
                  const [id] = await importFiles(
                    Array.from(e.target.files || []),
                  );
                  if (id) {
                    r(id);
                    set({});
                  }
                }}
              />
            </label>
          </label>
        </div>
        <div className="between">
          <div className="flex">
            {["Unificada", "Paralela"].map((m) => (
              <Btn key={m} aria-pressed={mode === m} onClick={() => view(m)}>
                {m}
              </Btn>
            ))}
            <select
              aria-label="Tipo de cambio"
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              <option>Todo</option>
              <option>Inserciones</option>
              <option>Eliminaciones</option>
            </select>
            <Btn aria-pressed={pending} onClick={() => onlyPending(!pending)}>
              Solo pendientes · {changes.length - Object.keys(decisions).length}
            </Btn>
          </div>
          <Btn
            className="primary"
            disabled={app.p.role === "Lector" || !diff || !changes.length}
            onClick={() => {
              const d = row("doc", "Conciliado · " + b!.name, {
                matter: b?.matter,
                text: diff!
                  .filter((x, i) =>
                    x.added
                      ? decisions[i] !== false
                      : x.removed
                        ? decisions[i] === false
                        : true,
                  )
                  .map((x) => x.value)
                  .join(""),
              });
              save(d, "Versión creada");
              visit(d);
            }}
          >
            Crear copia con cambios aceptados y pendientes
          </Btn>
        </div>
        {!diff ? (
          "La comparación supera el límite local. Prueba con fragmentos más cortos."
        ) : (
          <>
            <div className="compareProgress">
              <small>
                {changes.length} fragmentos modificados ·{" "}
                {Object.keys(decisions).length} revisados
              </small>
              <progress
                aria-label="Cambios revisados"
                value={Object.keys(decisions).length}
                max={Math.max(1, changes.length)}
              />
            </div>
            <nav className="changeJump" aria-label="Recorrer diferencias">
              <small>Ir al cambio</small>
              {diff
                .map((x, i) => ({ x, i }))
                .filter(
                  ({ x, i }) =>
                    (x.added || x.removed) &&
                    (!pending || decisions[i] === undefined) &&
                    filter !== (x.added ? "Eliminaciones" : "Inserciones"),
                )
                .map(({ x, i }, n) => (
                  <a key={i} href={"#change" + i} title={x.value.slice(0, 95)}>
                    {n + 1} · {x.added ? "+" : "−"}{" "}
                    {x.value.trim().slice(0, 22) || "Espacio"}
                  </a>
                ))}
            </nav>
            <div
              className={
                mode === "Paralela" ? "comparisonPages pair" : "comparisonPages"
              }
            >
              {(mode === "Paralela" ? ["old", "new"] : ["both"]).map((s) => (
                <article
                  key={s}
                  className="pre paper readerPaper"
                  data-theme="light"
                >
                  {diff.map((x, i) =>
                    x.added
                      ? s !== "old" &&
                        filter !== "Eliminaciones" && (
                          <ins
                            key={i}
                            id={"change" + i}
                            data-accepted={decisions[i]}
                          >
                            {x.value}
                          </ins>
                        )
                      : x.removed
                        ? s !== "new" &&
                          filter !== "Inserciones" && (
                            <del
                              key={i}
                              id={"change" + i}
                              data-accepted={decisions[i]}
                            >
                              {x.value}
                            </del>
                          )
                        : x.value,
                  )}
                </article>
              ))}
            </div>
            <ol className="changeCards">
              {diff.map(
                (x, i) =>
                  (!pending || decisions[i] === undefined) &&
                  (x.added || x.removed) &&
                  filter !== (x.added ? "Eliminaciones" : "Inserciones") && (
                    <li
                      key={i}
                      className="changeCard"
                      data-kind={x.added ? "add" : "remove"}
                      data-decision={decisions[i]}
                    >
                      <a href={"#change" + i}>
                        {x.added ? "Añadir" : "Retirar"} ·{" "}
                        {x.value.slice(0, 95)}
                      </a>
                      <div
                        className="decision"
                        role="group"
                        aria-label="Decisión"
                      >
                        {[true, false].map((t) => (
                          <Btn
                            key={String(t)}
                            aria-pressed={decisions[i] === t}
                            onClick={() => {
                              const next = { ...decisions };
                              if (next[i] === t) delete next[i];
                              else next[i] = t;
                              set(next);
                            }}
                          >
                            {t ? "Aceptar" : "Rechazar"}
                          </Btn>
                        ))}
                      </div>
                    </li>
                  ),
              )}
            </ol>
          </>
        )}
      </section>
    </>
  );
}
