import {
  Check,
  CircleAlert,
  CircleCheck,
  Eye,
  GripVertical,
  MailCheck,
  PencilLine,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Matter, RequestItem, Share } from "../../contracts";
import {
  Avatar,
  Button,
  IconButton,
  Menu,
  MenuItem,
  SelectField,
  TextField,
} from "@/shared/ui";
import { day, row } from "../overview/model";
import { useMedia } from "../overview/media";
import { go, prefs, saveTogether, toast, useApp } from "../overview/store";
import { Header, Modal } from "../overview/ui";
import { copyName, dateText, portalView, RequestBody } from "../portal";
import { Confirm } from "./confirm";
import { useFirm } from "../firm/use-firm";
import {
  canSend,
  checks,
  deliverable,
  keepDraft,
  parts,
  savedDraft,
  sendable,
  type Draft,
} from "./model";

const spans = [7, 15, 30, 60];
const now = () => Date.now();
const typeNames = { text: "Texto", date: "Fecha", option: "Opción" };
const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

export function RequestBuilder({ matter }: { matter: Matter }) {
  const { p, get, list } = useApp();
  const firm = useFirm();
  const phone = useMedia("(max-width: 768px)");
  const client = get(matter.client);
  const base = "/cases/" + matter.id;
  // ponytail: the server holds the agent's draft; the local adapter reads a
  // fixture from the `requestDraft` preference.
  const [agent] = useState(() => {
    const d = JSON.parse(p.requestDraft || "null") as {
      matter: string;
      items: RequestItem[];
      ids: string[];
      unverified?: string;
    } | null;
    return d?.matter === matter.id ? d : null;
  });
  const [contactName, role] = (matter.contact ?? "").split(" · ");
  const knownEmail = client?.kind === "client" ? (client.email ?? "") : "";
  // Read once: what was being written the last time the builder was open.
  const [saved] = useState(() => savedDraft(p.builderDrafts, matter.id));
  const [name, setName] = useState(
    saved?.name ?? (contactName || client?.name || ""),
  );
  const [email, setEmail] = useState(saved?.email ?? knownEmail);
  const [span, setSpan] = useState(saved?.span ?? 30);
  const [items, set] = useState<RequestItem[]>(
    () =>
      saved?.items ??
      agent?.items ?? [
        { id: "q1", label: "", type: "text" },
        { id: "f1", label: "", type: "file" },
      ],
  );
  const [ids, choose] = useState<string[]>(saved?.ids ?? agent?.ids ?? []);
  // ponytail: one write per change; debounce it when the store is remote.
  const form = JSON.stringify({ name, email, span, items, ids });
  const written = useRef(form);
  useEffect(() => {
    if (form === written.current) return;
    written.current = form;
    prefs({
      builderDrafts: keepDraft(p.builderDrafts, matter.id, JSON.parse(form)),
    });
  }, [form, matter.id, p.builderDrafts]);
  const [layer, show] = useState<"preview" | "send">();
  const [dragged, drag] = useState("");

  const publishable = deliverable(list("doc"), matter.id);
  const delivered = publishable.filter((d) => ids.includes(d.id));
  const rest = publishable.filter((d) => !ids.includes(d.id));
  const draft: Draft = {
    name,
    email,
    expires: day(span),
    items,
    ids: delivered.map((d) => d.id),
  };
  const questions = items.filter((i) => i.type !== "file");
  const files = items.filter((i) => i.type === "file");
  const drafts = items.filter((i) => i.draft).length;
  const title = "Solicitud a " + (client?.name ?? name);

  const change = (id: string, next: Partial<RequestItem>) =>
    set((all) => all.map((i) => (i.id === id ? { ...i, ...next } : i)));
  const remove = (id: string) => set((all) => all.filter((i) => i.id !== id));
  const add = (type: "text" | "file") =>
    set((all) => [...all, { id: crypto.randomUUID(), label: "", type }]);
  function move(id: string, to: string) {
    set((all) => {
      const from = all.findIndex((i) => i.id === id);
      const at = all.findIndex((i) => i.id === to);
      if (from < 0 || at < 0) return all;
      const next = [...all];
      next.splice(at, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function request(sentAt: number): Share {
    const sent = sendable(draft, day());
    return {
      ...row("share", matter.name, { matter: matter.id }),
      token: newToken(),
      // Only the portal can ask for the code: nothing else opens this share.
      requiresCode: true,
      recipient: name.trim(),
      email: email.trim(),
      company: client?.name,
      contact: {
        name: p.name ?? "",
        title: p.title ?? "",
        email: p.email ?? "",
        phone: p.phone ?? "",
      },
      expires: draft.expires,
      items: sent.items,
      ids: draft.ids,
      copies: delivered,
      download: true,
      status: "Activo",
      sentAt,
    } as Share;
  }
  function ask() {
    const { problem } = sendable(draft, day());
    if (problem) return toast(problem);
    show("send");
  }
  // The gate is here, where the request is written, not on the button.
  function send() {
    show(undefined);
    if (!canSend(firm.data, firm.me))
      return toast("Tu perfil no puede enviar solicitudes.");
    if (matter.archived)
      return toast("El expediente está archivado: no admite solicitudes.");
    const share = request(now());
    const { problem } = sendable(draft, day());
    if (problem) return toast(problem);
    const { questions, files } = parts(share.items!);
    share.text = `${questions + files} puntos · enlace vence ${dateText(share.expires!, "es", false)}`;
    if (
      !saveTogether(
        [
          { item: share, event: "" },
          {
            item: row("event", p.name + " envió la solicitud", {
              matter: matter.id,
              parent: share.id,
              owner: p.name,
            }),
            event: "",
          },
        ],
        true,
      )
    )
      return;
    prefs({
      builderDrafts: keepDraft(p.builderDrafts, matter.id),
      ...(agent && { requestDraft: "" }),
    });
    toast("Solicitud enviada a " + share.recipient);
    go(base + "/requests/" + share.id);
  }

  const counts = parts(sendable(draft, day()).items);
  const what = [
    counts.questions &&
      `${counts.questions} ${counts.questions === 1 ? "pregunta" : "preguntas"}`,
    counts.files &&
      `${counts.files} ${counts.files === 1 ? "documento" : "documentos"} por subir`,
  ].filter(Boolean);
  const expiry = (
    <SelectField
      label="El enlace vence"
      value={String(span)}
      onChange={(e) => setSpan(Number(e.target.value))}
      options={spans.map((n) => [
        String(n),
        `${dateText(day(n), "es")} (${n} días)`,
      ])}
    />
  );
  const blocked = !canSend(firm.data, firm.me) || !!matter.archived;
  const dialogs = (
    <>
      {layer === "preview" && (
        <Modal title="Vista previa como cliente" exit={() => show(undefined)}>
          <div className="pt pt-preview">
            <RequestBody
              view={portalView(
                request(new Date(day() + "T12:00").getTime()),
                [],
                p.firm ?? "",
              )}
              lang="es"
            />
          </div>
        </Modal>
      )}
      {layer === "send" && (
        <Confirm
          title={`Enviar la solicitud a ${name} (${email})`}
          action="Confirmar envío"
          cancel={() => show(undefined)}
          confirm={send}
          above={
            <div className="rq-checks">
              <h2>Revisión antes de enviar</h2>
              <ul>
                {checks({
                  name,
                  email,
                  contact: knownEmail,
                  items: sendable(draft, day()).items,
                  delivered: delivered.map(
                    (d) => copyName(d) + " (copia en texto)",
                  ),
                  unverified: agent?.unverified,
                }).map((c) => (
                  <li key={c.title} data-ok={c.ok}>
                    {c.ok ? (
                      <CircleCheck aria-label="Correcto" />
                    ) : (
                      <CircleAlert aria-label="Por revisar" />
                    )}
                    <span>
                      <b>{c.title}</b>
                      <small>{c.detail}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          }
        >
          <h3>Qué sucederá</h3>
          <ul>
            <li>
              <Check aria-hidden="true" />
              Recibe un enlace con{" "}
              {new Intl.ListFormat("es").format([
                ...what.map(String),
                ...delivered.map((d) => `la copia publicada de ${copyName(d)}`),
              ])}
              .
            </li>
            <li>
              <Check aria-hidden="true" />
              El enlace vence el {dateText(draft.expires, "es")} y pide un
              código enviado a su correo.
            </li>
          </ul>
          <h3>Qué no sucederá</h3>
          <ul>
            <li>
              <X aria-hidden="true" />
              No ve el expediente, tus comentarios ni otras versiones de los
              documentos.
            </li>
          </ul>
        </Confirm>
      )}
    </>
  );

  if (phone)
    return (
      <div className="rq-phone">
        <header>
          <IconButton label="Cerrar" icon={X} onClick={() => go(base)} />
          <h1>Nueva solicitud</h1>
        </header>
        <div>
          {knownEmail ? (
            <SelectField
              label="Destinatario"
              value={name}
              onChange={() => {}}
              options={[name]}
            />
          ) : (
            <>
              <TextField
                label="Destinatario"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField
                label="Correo"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </>
          )}
          {[...questions, ...files].map((i) => (
            <TextField
              key={i.id}
              label={
                i.type === "file"
                  ? "Documento que necesitamos"
                  : "Pregunta " + (questions.indexOf(i) + 1)
              }
              value={i.label}
              onChange={(e) =>
                change(i.id, { label: e.target.value, draft: false })
              }
            />
          ))}
          {expiry}
          <p>
            Entra con un código de un solo uso enviado a su correo. Antes de
            enviar confirmas qué se comparte y con quién.
          </p>
          <Button
            variant="primary"
            size="large"
            disabled={blocked}
            onClick={ask}
          >
            Revisar y enviar
          </Button>
        </div>
        {dialogs}
      </div>
    );

  const line = (i: RequestItem) => (
    <li
      key={i.id}
      data-draft={i.draft || undefined}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => move(dragged, i.id)}
    >
      <button
        type="button"
        className="rq-grip"
        draggable
        aria-label={"Mover " + (i.label || "punto") + " con las flechas"}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", i.id);
          drag(i.id);
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const group = i.type === "file" ? files : questions;
          const to = group[group.indexOf(i) + (e.key === "ArrowUp" ? -1 : 1)];
          if (to) move(i.id, to.id);
        }}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <input
        value={i.label}
        aria-label={i.type === "file" ? "Documento" : "Pregunta"}
        placeholder={
          i.type === "file" ? "Nombre del documento" : "Escribe la pregunta"
        }
        maxLength={300}
        onChange={(e) => change(i.id, { label: e.target.value })}
      />
      {i.draft && (
        <IconButton
          label={"Aceptar " + i.label}
          icon={PencilLine}
          size="compact"
          onClick={() => change(i.id, { draft: false })}
        />
      )}
      {i.type === "file" ? (
        <span className="rq-type">Archivo</span>
      ) : (
        <select
          className="rq-type"
          aria-label={"Tipo de " + (i.label || "la pregunta")}
          value={i.type}
          onChange={(e) => {
            const type = e.target.value as keyof typeof typeNames;
            change(i.id, {
              type,
              options:
                type === "option" ? (i.options ?? ["Sí", "No"]) : undefined,
            });
          }}
        >
          {Object.entries(typeNames).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
      <IconButton
        label={"Quitar " + (i.label || "punto")}
        icon={X}
        size="compact"
        onClick={() => remove(i.id)}
      />
    </li>
  );
  return (
    <>
      <Header
        title="Nueva"
        crumbs={[
          [matter.name, base],
          ["Solicitudes", base + "/summary?share=1"],
          ["Nueva"],
        ]}
      />
      <div className="rq-page">
        <div className="rq-main">
          <h2 className="rq-title">{title}</h2>
          <p className="rq-lead">
            El cliente verá preguntas, archivos por subir y lo que le entregas,
            en una sola página.
          </p>
          <div className="rq-head">
            <h3>Preguntas</h3>
            <span>{questions.length}</span>
            {drafts > 0 && (
              <>
                <b className="rq-agent">
                  <PencilLine aria-hidden="true" />
                  Borrador del agente
                </b>
                <Button
                  variant="link"
                  onClick={() =>
                    set((all) => all.map((i) => ({ ...i, draft: false })))
                  }
                >
                  {drafts === 1 ? "Aceptar 1" : `Aceptar las ${drafts}`}
                </Button>
              </>
            )}
          </div>
          <ul className="rq-list">{questions.map(line)}</ul>
          <Button variant="link" icon={Plus} onClick={() => add("text")}>
            Agregar pregunta
          </Button>
          <div className="rq-head">
            <h3>Documentos que necesitamos</h3>
            <span>{files.length}</span>
          </div>
          <ul className="rq-list">{files.map(line)}</ul>
          <Button variant="link" icon={Plus} onClick={() => add("file")}>
            Pedir otro documento
          </Button>
          <div className="rq-head">
            <h3>Entregas</h3>
            <span>Solo copias publicadas</span>
          </div>
          <ul className="rq-list rq-copies">
            {delivered.map((d) => (
              <li key={d.id}>
                <span className="pt-ext">TXT</span>
                <span>{copyName(d)} (copia en texto)</span>
                <small>Publicada el {dateText(d.at, "es")}</small>
                <IconButton
                  label={"Quitar " + copyName(d)}
                  icon={X}
                  size="compact"
                  onClick={() => choose(ids.filter((id) => id !== d.id))}
                />
              </li>
            ))}
          </ul>
          <Menu
            label="Copias publicables"
            trigger={(props) => (
              <Button {...props} variant="link" icon={Plus}>
                Agregar copia publicada
              </Button>
            )}
          >
            {rest.map((d) => (
              <MenuItem key={d.id} onClick={() => choose([...ids, d.id])}>
                {copyName(d)}
              </MenuItem>
            ))}
            {!rest.length && (
              <MenuItem disabled>No hay más documentos publicables</MenuItem>
            )}
          </Menu>
        </div>
        <aside className="rq-rail">
          <section>
            <h3>Destinatario</h3>
            {knownEmail ? (
              <div className="rq-person">
                <Avatar name={name} decorative />
                <span>
                  <b>{name}</b>
                  <small>{email}</small>
                </span>
              </div>
            ) : (
              <>
                <TextField
                  label="Nombre"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <TextField
                  label="Correo"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {role && <small>{role}</small>}
              </>
            )}
          </section>
          <section>{expiry}</section>
          <section>
            <h3>Acceso</h3>
            <p className="rq-access">
              <MailCheck aria-hidden="true" />
              Código de un solo uso enviado a su correo cada vez que abra el
              enlace. No necesita crear cuenta.
            </p>
          </section>
          <section>
            <Button icon={Eye} onClick={() => show("preview")}>
              Vista previa como cliente
            </Button>
            <Button variant="primary" disabled={blocked} onClick={ask}>
              Enviar solicitud
            </Button>
            <small>
              {blocked
                ? "Tu perfil no puede enviar solicitudes."
                : "Antes de enviar confirmas qué se comparte y con quién."}
            </small>
          </section>
        </aside>
      </div>
      {dialogs}
    </>
  );
}
