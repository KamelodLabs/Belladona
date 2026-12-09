import { useRef, useState, type FormEvent } from "react";
import styles from "./overview.module.css";

const titles = {
  template: "Crear plantilla",
  questionnaire: "Crear cuestionario",
};

type Kind = keyof typeof titles;
type Item = { id: number; type: string };
export type SavedBuilder = {
  id: string;
  name: string;
  detail: string;
  fields: {
    label: string;
    type: string;
    required: boolean;
    options: string[];
  }[];
};

export function readBuilders(kind: Kind): SavedBuilder[] {
  try {
    const value = JSON.parse(localStorage.getItem(`galeeux:${kind}s`) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function ChatBuilders() {
  const dialog = useRef<HTMLDialogElement>(null);
  const nextId = useRef(1);
  const [kind, setKind] = useState<Kind>("template");
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const questionnaire = kind === "questionnaire";

  function open(nextKind: Kind) {
    dialog.current?.querySelector("form")?.reset();
    setKind(nextKind);
    setItems(
      nextKind === "questionnaire"
        ? [{ id: nextId.current++, type: "text" }]
        : [],
    );
    setStatus("");
    setError("");
    dialog.current?.showModal();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const fields = items.map(({ id, type }) => ({
      label: String(form.get(`label-${id}`) ?? "").trim(),
      type,
      required: form.has(`required-${id}`),
      options: String(form.get(`options-${id}`) ?? "")
        .split(",")
        .map((option) => option.trim())
        .filter(Boolean),
    }));
    if (
      !name ||
      fields.some(
        (field) =>
          !field.label ||
          (["select", "radio"].includes(field.type) &&
            field.options.length < 2),
      )
    ) {
      setError(
        "Completa el nombre y los campos. Cada selección necesita al menos dos opciones.",
      );
      return;
    }
    try {
      const key = `galeeux:${kind}s`;
      localStorage.setItem(
        key,
        JSON.stringify([
          ...readBuilders(kind),
          { id: crypto.randomUUID(), name, detail: form.get("detail"), fields },
        ]),
      );
    } catch {
      setError("No se pudo guardar en este navegador.");
      return;
    }
    dialog.current?.close();
    setStatus(`${name} se guardó en este navegador.`);
  }

  return (
    <div className={styles.chatBuilders}>
      <div className={styles.chatBuilderActions}>
        {(["template", "questionnaire"] as const).map((option) => (
          <button
            key={option}
            type="button"
            className={styles.btnSecondary}
            onClick={() => open(option)}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {option === "template" ? (
                <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Zm0 0v5h5M9 12h6m-6 4h6" />
              ) : (
                <path d="M9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M9 3h6v4H9Zm0 9 1 1 2-2m2 2h2m-7 4 1 1 2-2m2 2h2" />
              )}
            </svg>
            {titles[option]}
          </button>
        ))}
      </div>
      {status && <p role="status">{status}</p>}
      <dialog
        ref={dialog}
        className={styles.chatBuilderDialog}
        aria-labelledby="chat-builder-title"
      >
        <form onSubmit={save}>
          <header>
            <h2 id="chat-builder-title">{titles[kind]}</h2>
            <button
              type="button"
              className={styles.btnGhost}
              aria-label="Cerrar"
              onClick={() => dialog.current?.close()}
            >
              ×
            </button>
          </header>
          <div className={styles.chatBuilderBody} data-kind={kind}>
            <div className={styles.chatBuilderBasics}>
              <label>
                Nombre
                <input name="name" className={styles.formInput} required />
              </label>
              {questionnaire ? (
                <label>
                  Descripción opcional
                  <textarea
                    name="detail"
                    className={styles.formInput}
                    rows={2}
                  />
                </label>
              ) : (
                <label>
                  Contenido
                  <textarea
                    name="detail"
                    className={styles.formInput}
                    rows={7}
                    aria-describedby="template-tokens"
                    required
                  />
                  <small id="template-tokens">
                    Usa {"{{cliente}}, {{rfc}}, {{folio}} o {{asunto}}"} para
                    los datos del expediente, y{" "}
                    {"{{respuesta: texto de la pregunta}}"} para una respuesta.
                    Empieza una línea con ## para crear una sección.
                  </small>
                </label>
              )}
            </div>
            <section
              className={styles.chatBuilderFields}
              aria-labelledby="chat-builder-fields-title"
            >
              <h3 id="chat-builder-fields-title">
                {questionnaire ? "Preguntas" : "Variables"}
              </h3>
              {items.map(({ id, type }, index) => (
                <fieldset
                  key={id}
                  aria-label={`${questionnaire ? "Pregunta" : "Variable"} ${index + 1}`}
                >
                  <input
                    name={`label-${id}`}
                    aria-label={
                      questionnaire
                        ? "Texto de la pregunta"
                        : "Nombre de la variable"
                    }
                    placeholder={
                      questionnaire ? "Escribe la pregunta" : "Nombre del campo"
                    }
                    className={styles.formInput}
                    required
                  />
                  <select
                    aria-label="Tipo de campo"
                    className={styles.formInput}
                    value={type}
                    onChange={(event) => {
                      const value = event.target.value;
                      setItems((previous) =>
                        previous.map((item) =>
                          item.id === id ? { ...item, type: value } : item,
                        ),
                      );
                    }}
                  >
                    <option value="text">Texto corto</option>
                    <option value="textarea">Texto largo</option>
                    <option value="select">Lista de opciones</option>
                    <option value={questionnaire ? "radio" : "date"}>
                      {questionnaire ? "Opción única" : "Fecha"}
                    </option>
                  </select>
                  {["select", "radio"].includes(type) && (
                    <label className={styles.chatBuilderOptions}>
                      Opciones separadas por coma
                      <input
                        name={`options-${id}`}
                        className={styles.formInput}
                        required
                      />
                    </label>
                  )}
                  <label className={styles.chatBuilderCheck}>
                    <input
                      type="checkbox"
                      name={`required-${id}`}
                      defaultChecked
                    />{" "}
                    Obligatorio
                  </label>
                  {(!questionnaire || items.length > 1) && (
                    <button
                      type="button"
                      className={styles.btnGhost}
                      onClick={() =>
                        setItems((previous) =>
                          previous.filter((item) => item.id !== id),
                        )
                      }
                    >
                      Quitar
                    </button>
                  )}
                </fieldset>
              ))}
              <button
                type="button"
                className={styles.btnSecondary}
                onClick={() => {
                  const item = { id: nextId.current++, type: "text" };
                  setItems((previous) => [...previous, item]);
                }}
              >
                {questionnaire ? "Agregar pregunta" : "Agregar variable"}
              </button>
            </section>
          </div>
          <footer>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className={styles.btnPrimary}>
              Guardar
            </button>
          </footer>
        </form>
      </dialog>
    </div>
  );
}
