import { useRef, useState } from "react";
import styles from "./overview.module.css";

type CaseOption = { id: string; numeroExpediente: string; titulo: string };

type CasePickerProps = {
  current: CaseOption;
  cases: CaseOption[];
  onSelect: (id: string) => void;
  matter?: string;
  searchable?: boolean;
};

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function CasePicker({
  current,
  cases,
  onSelect,
  matter,
  searchable = false,
}: CasePickerProps) {
  const picker = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const query = normalize(search.trim());
  const options = cases.filter(
    (item) =>
      item.id !== current.id &&
      normalize(`${item.numeroExpediente} ${item.titulo}`).includes(query),
  );

  function select(id: string) {
    if (picker.current) picker.current.open = false;
    trigger.current?.focus();
    onSelect(id);
  }

  return (
    <details
      className={styles.driveCasePicker}
      ref={picker}
      onToggle={(event) => {
        if (event.currentTarget.open)
          searchInput.current?.focus({ preventScroll: true });
        else setSearch("");
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          trigger.current?.focus();
        }
      }}
    >
      <summary
        ref={trigger}
        aria-label={`Cambiar expediente. Actual: ${current.titulo}`}
      >
        <span className={styles.driveCaseLabel}>
          <span className={styles.caseNumber}>
            {current.numeroExpediente}
            {matter && ` · ${matter}`}
          </span>
          <strong>{current.titulo}</strong>
        </span>
        <span className={styles.driveCaseChevron} aria-hidden="true" />
      </summary>
      <div className={styles.casePickerPanel}>
        {searchable && (
          <div className={styles.casePickerSearch}>
            <input
              type="search"
              ref={searchInput}
              className={styles.formInput}
              aria-label="Filtrar por folio o asunto"
              placeholder="Busca por folio o asunto…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  picker.current
                    ?.querySelector<HTMLButtonElement>("li button")
                    ?.focus();
                }
                if (event.key === "Enter" && options.length === 1) {
                  event.preventDefault();
                  select(options[0].id);
                }
              }}
            />
            <p role="status">
              {options.length}{" "}
              {options.length === 1
                ? "expediente disponible"
                : "expedientes disponibles"}
            </p>
          </div>
        )}
        {options.length ? (
          <ul aria-label="Otros expedientes">
            {options.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => select(item.id)}>
                  <span className={styles.caseNumber}>
                    {item.numeroExpediente}
                  </span>
                  <span>{item.titulo}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.casePickerEmpty}>
            {query
              ? "No encontramos expedientes con esa búsqueda."
              : "No hay otros expedientes disponibles."}
          </p>
        )}
      </div>
    </details>
  );
}
