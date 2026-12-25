import {
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ArrowUp,
  BriefcaseBusiness,
  ChevronDown,
  Files,
  Lock,
  Paperclip,
  Square,
  Upload,
} from "lucide-react";
import { Menu, MenuItem } from "../../shared/ui";

export type ComposerProps = {
  value: string;
  onChange?: (value: string) => void;
  onSend?: () => void;
  onStop?: () => void;
  running?: boolean;
  /** Set once the conversation started: the matter cannot change. */
  locked?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** Names the scope instead of counting it. */
  sourceLabel?: string;
  matters: { id: string; name: string; short?: string }[];
  matter: string;
  onMatter?: (id: string) => void;
  docs: { id: string; name: string }[];
  ids: string[];
  onIds?: (ids: string[]) => void;
  /** Documents in scope when none was picked by hand. */
  count?: number;
  onFiles?: (files: File[]) => void;
  phone?: boolean;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  /** Attachments and errors, above the field. */
  children?: ReactNode;
};

const documents = (n: number) => n + (n === 1 ? " documento" : " documentos");

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  running,
  locked,
  disabled,
  placeholder,
  sourceLabel,
  matters,
  matter,
  onMatter,
  docs,
  ids,
  onIds,
  count,
  onFiles,
  phone,
  textareaRef,
  children,
}: ComposerProps) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  // Entering a child fires before leaving its parent, so the depth is counted.
  const depth = useRef(0);
  const [dragging, drag] = useState(false);
  const current = matters.find((m) => m.id === matter);
  const total = ids.length || count || 0;
  const sources =
    sourceLabel ?? (total ? documents(total) : "Leyes y criterios");
  const scope = current?.name ?? "Sin expediente";

  const matterItems = (
    <>
      {[
        // With no way to choose, there is only the matter it already has.
        ...(onMatter ? [{ id: "", name: "Sin expediente" }] : []),
        ...matters,
      ].map((m) => (
        <MenuItem
          key={m.id}
          selection="radio"
          checked={m.id === matter}
          onClick={() => onMatter?.(m.id)}
        >
          {m.name}
        </MenuItem>
      ))}
    </>
  );
  const sourceItems = docs.map((d) => (
    <MenuItem
      key={d.id}
      selection="checkbox"
      checked={ids.includes(d.id)}
      onClick={() =>
        onIds?.(
          ids.includes(d.id) ? ids.filter((x) => x !== d.id) : [...ids, d.id],
        )
      }
    >
      {d.name}
    </MenuItem>
  ));
  const matterChip = locked ? (
    <span
      className="agChip"
      data-locked
      role="note"
      aria-label={"Expediente fijo: " + scope}
    >
      <BriefcaseBusiness aria-hidden="true" />
      {scope}
      <Lock aria-hidden="true" />
    </span>
  ) : (
    <Menu
      label="Alcance de la consulta"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="agChip"
          aria-label={"Expediente: " + scope}
        >
          <BriefcaseBusiness aria-hidden="true" />
          {scope}
          <ChevronDown aria-hidden="true" />
        </button>
      )}
    >
      {matterItems}
    </Menu>
  );
  const sourceChip = (
    <Menu
      label="Fuentes"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="agChip"
          aria-label={
            phone
              ? "Alcance: " + (current ? scope + ", " : "") + sources
              : "Fuentes: " + sources
          }
        >
          {phone ? (
            <BriefcaseBusiness aria-hidden="true" />
          ) : (
            <Files aria-hidden="true" />
          )}
          {phone && current
            ? (current.short ?? current.name) + " · " + sources
            : sources}
          {phone && locked && running ? (
            <Lock aria-hidden="true" />
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </button>
      )}
    >
      {phone && !locked && matterItems}
      {sourceItems.length ? (
        sourceItems
      ) : (
        <MenuItem disabled>Leyes y criterios</MenuItem>
      )}
    </Menu>
  );
  const paste = (e: ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files);
    if (!files.length || !onFiles) return;
    e.preventDefault();
    onFiles(files);
  };
  const empty = !value.trim();
  return (
    <form
      className="agComposer"
      aria-label="Consulta al agente"
      onSubmit={(e) => {
        e.preventDefault();
        if (!empty && !disabled) onSend?.();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        depth.current++;
        drag(true);
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) drag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        depth.current = 0;
        drag(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles?.(files);
      }}
    >
      <div className="agScope">
        {!phone && matterChip}
        {sourceChip}
      </div>
      {dragging && (
        <div className="dropOverlay" aria-hidden="true">
          <Upload />
          Suelta los archivos para adjuntarlos
        </div>
      )}
      {children}
      <textarea
        id={id}
        ref={textareaRef}
        rows={1}
        aria-label="Consulta"
        placeholder={
          placeholder ??
          (running
            ? "Añade una indicación" + (phone ? "…" : " mientras trabaja…")
            : phone
              ? "Pregunta o pide una redacción"
              : "Pide una revisión, una redacción o una búsqueda")
        }
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onPaste={paste}
        onKeyDown={(e) => {
          // Safari reports 229 for the Enter that confirms an IME phrase.
          const composing = e.nativeEvent.isComposing || e.keyCode === 229;
          if (e.key === "Enter" && !e.shiftKey && !composing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
          // Only when no layer is open: Esc closes the top layer first.
          if (
            e.key === "Escape" &&
            running &&
            !document.querySelector("dialog[open], :popover-open")
          ) {
            e.preventDefault();
            onStop?.();
          }
        }}
      />
      <div className="agBar2">
        <button
          type="button"
          className="agAttach"
          disabled={running || !onFiles}
          aria-label="Adjuntar documentos"
          title="Adjuntar documentos"
          onClick={() => file.current?.click()}
        >
          <Paperclip aria-hidden="true" />
        </button>
        <input
          ref={file}
          type="file"
          multiple
          hidden
          aria-label="Subir archivos"
          onChange={(e) => {
            onFiles?.(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        {running ? (
          <button
            type="button"
            className="agStop"
            aria-label="Detener"
            title="Detener"
            onClick={onStop}
          >
            <Square aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            className="agSend"
            aria-label="Enviar"
            title="Enviar"
            disabled={empty || disabled}
          >
            <ArrowUp aria-hidden="true" />
          </button>
        )}
      </div>
    </form>
  );
}
