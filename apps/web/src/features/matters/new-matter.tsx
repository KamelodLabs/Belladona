/** The new matter form: a sheet on the desktop, a page on the phone. */
import {
  FileCheck,
  Plus,
  ShieldCheck,
  TriangleAlert,
  Upload,
  CircleDashed,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { Client, ConflictCheck, Matter } from "../../contracts";
import { Button, SelectField, TextField, type Options } from "@/shared/ui";
import {
  canCreate,
  checkConflict,
  clock,
  currencyNames,
  date,
  dayOf,
  forums,
  types,
  areas,
} from "./model";
import { conflictPort, type ConflictPort } from "./port";
import { useCall } from "@/shared/use-load";

export type NewMatterValues = {
  name: string;
  /** Id of the client, or empty when `clientName` names a new one. */
  client: string;
  clientName?: string;
  counterparty: string;
  related: string;
  typeId: string;
  area: string;
  representedParty: string;
  folio: string;
  forum: string;
  language: string;
  currency: string;
  owner: string;
  access: "team" | "firm";
  conflict: ConflictCheck;
  files: File[];
};

const tones = {
  clear: ["Sin conflicto", ShieldCheck],
  possible: ["Posible conflicto", TriangleAlert],
  not_run: ["No realizada", CircleDashed],
  waived: ["Dispensada con motivo", FileCheck],
} as const;

export function ConflictResult({
  check,
  full,
  missing = [],
  about,
  onNames,
  onReview,
  onWaive,
  onComplete,
}: {
  check: ConflictCheck;
  /** Shows the names and the whole text instead of one line. */
  full?: boolean;
  /** The parties still to be written before the check can run. */
  missing?: ("cliente" | "contraparte")[];
  /** Folio and owner of a matter that matched. */
  about?: (matter: string) => string;
  onNames: () => void;
  onReview: (matter: string) => void;
  onWaive: () => void;
  onComplete?: () => void;
}) {
  const [title, Icon] = tones[check.result];
  const clear = check.result === "clear";
  return (
    <div
      className="mx-conflict"
      data-result={check.result}
      data-full={full || !clear || undefined}
      role="status"
    >
      <p className="mx-conflict-title">
        <Icon aria-hidden="true" />
        <b>
          {title}
          {clear &&
            !full &&
            ` · ${check.searched.length} ${check.searched.length === 1 ? "nombre revisado" : "nombres revisados"}`}
        </b>
        {clear && !full && (
          <button type="button" onClick={onNames}>
            Ver nombres
          </button>
        )}
      </p>
      {clear && full && check.searched.map((name) => <p key={name}>{name}</p>)}
      {check.result === "possible" && (
        <>
          {check.matches.map((m) => (
            <p key={m.name + m.role + m.matter}>
              {m.role === "nombre incompleto"
                ? `«${m.name}» no basta para verificar: escribe el nombre completo.`
                : `«${m.name}» coincide con ${
                    m.matter
                      ? `la ${m.role} de ${m.matter}${about?.(m.matter) ?? ""}`
                      : `un ${m.role} del despacho`
                  }.`}
            </p>
          ))}
          <p className="mx-conflict-actions">
            {check.matches.some((m) => m.matter) && (
              <Button
                size="compact"
                onClick={() =>
                  onReview(check.matches.find((m) => m.matter)!.matter!)
                }
              >
                Revisar
              </Button>
            )}
            {check.matches.some((m) => m.role !== "nombre incompleto") && (
              <Button size="compact" variant="ghost" onClick={onWaive}>
                Dispensar con motivo
              </Button>
            )}
          </p>
        </>
      )}
      {check.result === "not_run" && (
        <>
          <p>
            {missing.length === 1
              ? `Falta el nombre ${missing[0] === "cliente" ? "del cliente" : "de la contraparte"}.`
              : "Faltan el cliente y la contraparte."}{" "}
            La verificación se ejecuta al completar las partes.
          </p>
          <p className="mx-conflict-actions">
            <Button size="compact" onClick={onComplete}>
              Completar partes
            </Button>
          </p>
        </>
      )}
      {check.result === "waived" && check.waiver && (
        <p>
          Motivo: {check.waiver.reason.replace(/\.$/, "")}. Dispensó{" "}
          {check.waiver.by} el {date(dayOf(check.waiver.at))},{" "}
          {clock(check.waiver.at)}.
        </p>
      )}
    </div>
  );
}

const languages = ["Español", "Inglés", "Inglés y español", "Português"];

export function NewMatterForm({
  matters,
  clients,
  members,
  me,
  number,
  phone,
  initial,
  areaName = (area) => area,
  firmAreas = [],
  verify = conflictPort.check,
  onCancel,
  onSubmit,
}: {
  matters: Matter[];
  clients: Client[];
  members: string[];
  me: string;
  number: string;
  phone?: boolean;
  initial?: Partial<NewMatterValues>;
  /** The firm's name for a case type's area; nothing when archived. */
  areaName?: (area: string) => string | undefined;
  /** The firm's own areas still offered, with or without a case type. */
  firmAreas?: string[];
  /** The check that counts, run when the matter is created. */
  verify?: ConflictPort["check"];
  onCancel: () => void;
  onSubmit: (values: NewMatterValues) => void;
}) {
  // The first case type whose area the firm still offers.
  const [first] = useState(
    () => Object.keys(types).find((k) => areaName(types[k]!.area)) ?? "lease",
  );
  const [v, set] = useState<Omit<NewMatterValues, "conflict" | "files">>({
    name: "",
    client: "",
    counterparty: "",
    related: "",
    typeId: first,
    area: types[first]!.area,
    representedParty: types[first]!.sides[0]!,
    folio: number,
    forum: "mx-cdmx",
    language: forums["mx-cdmx"]!.language,
    currency: forums["mx-cdmx"]!.currency,
    owner: me,
    access: "team",
    ...initial,
  });
  const sent = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const [files, add] = useState<File[]>([]);
  const [newClient, create] = useState(!!initial?.clientName);
  const [waiver, waive] = useState<{ reason: string; open?: boolean }>({
    reason: "",
  });
  const [waived, setWaived] = useState<ConflictCheck["waiver"]>();
  const [names, showNames] = useState(false);
  const patch = (p: Partial<typeof v>) => {
    // A changed party needs a new check, so a waiver does not survive it.
    if (
      "client" in p ||
      "clientName" in p ||
      "counterparty" in p ||
      "related" in p
    )
      setWaived(undefined);
    set((was) => ({ ...was, ...p }));
  };
  const clientName = newClient
    ? (v.clientName ?? "")
    : (clients.find((c) => c.id === v.client)?.legal ??
      clients.find((c) => c.id === v.client)?.name ??
      "");
  const parties = {
    client: clientName,
    counterparty: v.counterparty,
    related: v.related,
  };
  const searched = JSON.stringify(parties);
  // What the server found for these names replaces what is on this screen.
  const [served, serve] = useState<{ of: string; check: ConflictCheck }>();
  const { busy, failed, run } = useCall();
  const found =
    served?.of === searched
      ? served.check
      : checkConflict(
          parties,
          matters,
          clients.flatMap((c) => [c.name, c.legal ?? c.name]),
          0,
        );
  const check: ConflictCheck =
    waived && found.result === "possible"
      ? { ...found, result: "waived", waiver: waived }
      : found;
  const ready = !!v.name.trim() && canCreate(check);
  const forum = forums[v.forum]!;
  function submit(e: FormEvent) {
    e.preventDefault();
    // A second submit before the form closes must not create a second one.
    if (!ready || sent.current) return;
    sent.current = true;
    void run(async () => {
      try {
        const answer = await verify(parties);
        const at = Date.now();
        // A waiver covers only the matches the person was shown.
        const conflict: ConflictCheck =
          check.result === "waived" &&
          JSON.stringify(answer.matches) === JSON.stringify(check.matches)
            ? { ...answer, result: "waived", waiver: check.waiver, at }
            : { ...answer, at };
        if (canCreate(conflict)) return onSubmit({ ...v, conflict, files });
        serve({ of: searched, check: answer });
        setWaived(undefined);
        sent.current = false;
      } catch (error) {
        sent.current = false;
        throw error;
      }
    });
  }
  const refused = failed && (
    <p className="mx-help" role="alert">
      {failed}
    </p>
  );
  const text = (key: keyof typeof v, label: string, props = {}) => (
    <TextField
      name={key}
      label={label}
      value={String(v[key] ?? "")}
      onChange={(e) => patch({ [key]: e.target.value })}
      {...props}
    />
  );
  const select = (
    key: keyof typeof v,
    label: string,
    options: Options,
    onChange?: (value: string) => void,
  ) => (
    <SelectField
      name={key}
      label={label}
      options={options}
      value={String(v[key] ?? "")}
      onChange={(e) =>
        (onChange ?? ((value) => patch({ [key]: value })))(e.target.value)
      }
    />
  );
  const clientField = newClient
    ? text("clientName", "Nombre del cliente", { autoFocus: true })
    : select(
        "client",
        "Cliente",
        [
          ["", "Selecciona un cliente"],
          ...clients.map((c): [string, string] => [c.id, c.legal ?? c.name]),
          // The phone has no room for a second control under the field.
          ...(phone ? [["+", "Crear cliente nuevo"] as [string, string]] : []),
        ],
        (id) => (id === "+" ? create(true) : patch({ client: id })),
      );
  const toggleClient = (
    <button
      type="button"
      className="mx-newclient"
      onClick={() => {
        create(!newClient);
        patch({ client: "", clientName: "" });
      }}
    >
      {newClient ? (
        "Elegir un cliente existente"
      ) : (
        <>
          <Plus aria-hidden="true" />
          Crear cliente nuevo
        </>
      )}
    </button>
  );
  const offered = areas.flatMap((a): [string, string][] => {
    const label = areaName(a);
    return label ? [[a, label]] : [];
  });
  for (const a of firmAreas)
    if (!offered.some(([, label]) => label === a)) offered.push([a, a]);
  const typed = Object.entries(types)
    .filter(([, t]) => t.area === v.area)
    .map(([k, t]): [string, string] => [k, t.label]);
  // An area the firm added has no catalogue of types or parties yet.
  const sides = types[v.typeId]?.sides ?? ["Cliente", "Contraparte"];
  const areaSelect = select("area", "Área", offered, (area) => {
    const typeId =
      Object.keys(types).find((k) => types[k]!.area === area) ?? "";
    patch({
      area,
      typeId,
      representedParty: types[typeId]?.sides[0] ?? "Cliente",
    });
  });
  const lawSelect = select(
    "forum",
    "Ley aplicable",
    Object.entries(forums).map(([k, f]): [string, string] => [k, f.law]),
    (key) =>
      patch({
        forum: key,
        language: forums[key]!.language,
        currency: forums[key]!.currency,
      }),
  );
  const languageSelect = select("language", "Idioma de trabajo", languages);
  const ownerSelect = select("owner", "Responsable", members);
  const conflict = (
    <ConflictResult
      check={check}
      full={names}
      missing={[
        ...(clientName.trim() ? [] : ["cliente" as const]),
        ...(v.counterparty.trim() ? [] : ["contraparte" as const]),
      ]}
      about={(name) => {
        const m = matters.find((other) => other.name === name);
        return m
          ? `${m.folio ? ` (${m.folio})` : ""}, responsable ${m.owner}`
          : "";
      }}
      onComplete={() =>
        form.current
          ?.querySelector<HTMLElement>(
            clientName.trim()
              ? "[name=counterparty]"
              : newClient
                ? "[name=clientName]"
                : "[name=client]",
          )
          ?.focus()
      }
      onNames={() => showNames(true)}
      onReview={(name) => {
        const other = matters.find((m) => m.name === name);
        if (other) window.open("/cases/" + other.id, "_blank", "noopener");
      }}
      onWaive={() => waive({ reason: "", open: true })}
    />
  );
  const waiverField = waiver.open && check.result === "possible" && (
    <div className="mx-waiver">
      <TextField
        area
        rows={2}
        label="Motivo de la dispensa"
        value={waiver.reason}
        onChange={(e) => waive({ ...waiver, reason: e.target.value })}
      />
      <Button
        size="compact"
        disabled={!waiver.reason.trim()}
        onClick={() =>
          setWaived({ reason: waiver.reason.trim(), by: me, at: Date.now() })
        }
      >
        Registrar dispensa
      </Button>
    </div>
  );
  if (phone)
    return (
      <form ref={form} className="mx-form mx-form-phone" onSubmit={submit}>
        {text("name", "Nombre del expediente")}
        {clientField}
        {newClient && toggleClient}
        {text("counterparty", "Contraparte")}
        {areaSelect}
        {lawSelect}
        {languageSelect}
        {ownerSelect}
        {check.result === "clear" ? (
          <p className="mx-help">
            Sin conflicto · {check.searched.length} nombres revisados. Acceso:{" "}
            {v.access === "team"
              ? "solo equipo del expediente"
              : "todo el despacho"}
            .
          </p>
        ) : (
          <>
            {conflict}
            {waiverField}
          </>
        )}
        {refused}
        <Button
          type="submit"
          variant="primary"
          size="large"
          loading={busy}
          disabled={!ready}
        >
          Crear expediente
        </Button>
      </form>
    );
  return (
    <form ref={form} className="mx-form" onSubmit={submit}>
      {text("name", "Nombre del expediente", { autoFocus: true })}
      <div className="mx-pair">
        <div className="mx-client-field">
          {clientField}
          {toggleClient}
        </div>
        {text("counterparty", "Contraparte")}
      </div>
      {text("related", "Partes relacionadas (opcional)")}
      {conflict}
      {waiverField}
      <div className="mx-pair">
        {areaSelect}
        {select(
          "typeId",
          "Tipo",
          typed.length ? typed : [["", "General"]],
          (typeId) =>
            patch({ typeId, representedParty: types[typeId]?.sides[0] ?? "" }),
        )}
      </div>
      <div className="mx-pair">
        {select("representedParty", "Parte representada", sides)}
        {text("folio", "Número (opcional)")}
      </div>
      <div className="mx-pair">
        {lawSelect}
        <SelectField
          label="Foro o sede"
          options={Object.entries(forums).map(([k, f]): [string, string] => [
            k,
            f.venue,
          ])}
          value={v.forum}
          onChange={(e) =>
            patch({
              forum: e.target.value,
              language: forums[e.target.value]!.language,
              currency: forums[e.target.value]!.currency,
            })
          }
        />
      </div>
      <div className="mx-pair">
        {languageSelect}
        {select(
          "currency",
          "Moneda",
          Object.entries(currencyNames).map(([k, n]): [string, string] => [
            k,
            `${k} · ${n}`,
          ]),
        )}
      </div>
      <p className="mx-help">
        {forum.coverage
          ? "Valores predeterminados del despacho. Cámbialos si este asunto es distinto."
          : "Sin cobertura de reglas para este foro: los plazos se registran a mano."}
      </p>
      <div className="mx-pair">
        {ownerSelect}
        {select("access", "Acceso", [
          ["team", "Solo equipo del expediente"],
          ["firm", "Todo el despacho"],
        ])}
      </div>
      <label
        className="mx-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...files, ...e.dataTransfer.files]);
        }}
      >
        <Upload aria-hidden="true" />
        <b>
          {files.length
            ? files.map((f) => f.name).join(", ")
            : "Arrastra documentos para empezar"}
        </b>
        <small>PDF y DOCX</small>
        <input
          type="file"
          multiple
          accept=".pdf,.docx"
          className="visually-hidden"
          onChange={(e) => add([...files, ...(e.target.files ?? [])])}
        />
      </label>
      {refused}
      <div className="mx-form-end">
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          disabled={!ready}
        >
          Crear expediente
        </Button>
      </div>
    </form>
  );
}
