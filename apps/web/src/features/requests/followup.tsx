import {
  Check,
  Circle,
  CircleDot,
  Download,
  TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import type { Delivery, Matter, Share } from "../../contracts";
import { Avatar, Button, IconButton, StatusChip } from "@/shared/ui";
import { errorMessage } from "@/shared/use-load";
import { day } from "../overview/model";
import { getFile } from "../overview/files";
import {
  copy,
  decide,
  find,
  saveTogether,
  toast,
  useApp,
} from "../overview/store";
import { Header } from "../overview/ui";
import { dateText, portalView, progress, sizeText, timeText } from "../portal";
import { Confirm } from "./confirm";
import { useFirm } from "../firm/use-firm";
import { canSend, mayChange } from "./model";
import { linkPort } from "./port";

const when = (at: number, year = true) =>
  dateText(at, "es", year) + ", " + timeText(at);
type Ask =
  | { kind: "extend" }
  | { kind: "revoke" }
  | { kind: "return"; delivery: Delivery };

export function FollowUp({ matter, share }: { matter: Matter; share: Share }) {
  const { p, list } = useApp();
  const [ask, set] = useState<Ask>();
  const base = "/cases/" + matter.id;
  // What the client has only saved is still theirs: it is not shown.
  const received = list("delivery").filter(
    (d) =>
      d.parent === share.id &&
      d.matter === matter.id &&
      d.status !== "Borrador" &&
      d.status !== "Sustituido",
  );
  const view = portalView(share, received, p.firm ?? "");
  const { done, total } = progress(view);
  // What the last send counted: a file with a problem does not count there.
  const sentDone = share.submitted?.done ?? done;
  const questions = view.items
    .filter((i) => i.type !== "file")
    .toSorted((a, b) => Number(b.done) - Number(a.done));
  const issue = (id: string) =>
    received.find(
      (d) => d.item === id && d.issue && d.status === "Por revisar",
    );
  const rank = (i: (typeof view.items)[number]) =>
    issue(i.id) ? 1 : i.done ? 0 : 2;
  const files = view.items
    .filter((i) => i.type === "file")
    .toSorted((a, b) => rank(a) - rank(b));
  const revoked = share.status === "Revocado";
  const expired = !!share.expires && share.expires < day();
  const firm = useFirm();
  const may = canSend(firm.data, firm.me);
  const activity = list("event")
    .filter((e) => e.parent === share.id)
    .toSorted((a, b) => b.at - a.at);
  const steps = [
    {
      title: "Enviada",
      detail: share.sentAt ? when(share.sentAt) : "",
      done: !!share.sentAt,
    },
    {
      title: "Abierta",
      detail: share.openedAt ? when(share.openedAt) : "Sin abrir",
      done: !!share.openedAt,
    },
    {
      title: "Envío parcial",
      detail: share.submitted ? `${sentDone} de ${total} puntos` : "Sin envíos",
      current: !!share.submitted && sentDone < total,
      done: !!share.submitted && sentDone === total,
    },
    {
      title: "Completa",
      detail:
        sentDone === total ? "Recibido todo" : `Faltan ${total - sentDone}`,
      done: !!share.submitted && sentDone === total,
    },
  ];

  /**
   * Every change that reaches the client is written here, behind the gate, on
   * the request as it is now and not as the dialog found it.
   */
  function apply() {
    const what = ask!;
    set(undefined);
    if (!may) return toast("Tu perfil no puede cambiar la solicitud.");
    const now = find(share.id) as Share | undefined;
    if (!now || !mayChange(now, what.kind, day()))
      return toast("La solicitud cambió. Revisa su estado actual.");
    if (what.kind === "revoke")
      void decide("revoke:" + now.id, () => linkPort.revoke(now.id)).then(
        () => toast("Enlace revocado"),
        (error) => toast(errorMessage(error)),
      );
    if (what.kind === "extend") {
      const from = now.expires! > day() ? now.expires! : day();
      saveTogether([
        {
          item: { ...now, expires: day(30, new Date(from + "T12:00")) },
          event: "Enlace extendido",
        },
      ]);
    }
    if (what.kind === "return")
      saveTogether([
        {
          item: { ...what.delivery, status: "Corregir" },
          event: "Corrección pedida",
        },
        { item: { ...now, status: "Activo" }, event: "" },
      ]);
  }
  const shortName = (i: (typeof files)[number]) =>
    (i.short ?? i.label).split(" ")[0]!.toLowerCase();

  return (
    <>
      <Header
        title={"Enviada el " + dateText(share.sentAt!, "es")}
        crumbs={[
          [matter.name, base],
          ["Solicitudes", base + "/summary?share=1"],
          ["Enviada el " + dateText(share.sentAt!, "es")],
        ]}
      />
      <div className="rq-page">
        <div className="rq-main">
          <ol className="rq-steps">
            {steps.map((s) => {
              const Mark = s.current ? CircleDot : s.done ? Check : Circle;
              return (
                <li key={s.title} data-current={s.current || undefined}>
                  <Mark aria-hidden="true" />
                  <span>
                    <b>{s.title}</b>
                    <small>{s.detail}</small>
                  </span>
                </li>
              );
            })}
          </ol>
          {questions.length > 0 && (
            <>
              <h2 className="rq-sub">Preguntas</h2>
              <ul className="rq-answers">
                {questions.map((i) => (
                  <li key={i.id}>
                    <span>
                      <b>{i.label}</b>
                      {i.done && (
                        <small>
                          {i.type === "date"
                            ? dateText(i.value, "es")
                            : i.value}
                        </small>
                      )}
                    </span>
                    <StatusChip
                      status={i.done ? "verified" : "unverified"}
                      label={i.done ? "Respondida" : "Pendiente"}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
          {files.length > 0 && (
            <>
              <h2 className="rq-sub">Documentos</h2>
              <ul className="rq-answers">
                {files.map((i) => {
                  const found = issue(i.id);
                  return (
                    <li key={i.id} className="rq-doc">
                      <div>
                        <b>{i.label}</b>
                        <StatusChip
                          status={
                            found || i.note
                              ? "issue"
                              : i.done
                                ? "verified"
                                : "unverified"
                          }
                          label={
                            found
                              ? "No vigente"
                              : i.note
                                ? "Devuelta"
                                : i.done
                                  ? "Recibido"
                                  : "Pendiente"
                          }
                        />
                      </div>
                      {found ? (
                        <div className="rq-issue">
                          <TriangleAlert aria-hidden="true" />
                          <div>
                            <b>{found.issue}</b>
                            <small>
                              {found.name} · recibido {when(found.at, false)} ·
                              señalado por el agente
                            </small>
                            <div>
                              {found.cite && (
                                <span className="rq-cite" aria-hidden="true">
                                  1
                                </span>
                              )}
                              {found.cite && (
                                <Button
                                  variant="link"
                                  onClick={() => void getFile(found, true)}
                                >
                                  {found.cite}
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                disabled={!may}
                                onClick={() =>
                                  may &&
                                  saveTogether([
                                    {
                                      item: { ...found, status: "Aceptado" },
                                      event: "Entrega aceptada",
                                    },
                                  ])
                                }
                              >
                                Aceptar así
                              </Button>
                              <Button
                                variant="primary"
                                disabled={!may || revoked || expired}
                                onClick={() =>
                                  set({ kind: "return", delivery: found })
                                }
                              >
                                {`Pedir ${shortName(i)} vigente`}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        i.files.map((f) => (
                          <p key={f.id} className="rq-file">
                            <span className="pt-ext">{f.format}</span>
                            <span>{f.name}</span>
                            <small>
                              {when(f.at, false)} · {sizeText(f.size)}
                            </small>
                            <IconButton
                              label={"Descargar " + f.name}
                              icon={Download}
                              size="compact"
                              onClick={() =>
                                void getFile(
                                  received.find((d) => d.id === f.id)!,
                                  true,
                                )
                              }
                            />
                          </p>
                        ))
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        <aside className="rq-rail">
          <section>
            <h3>Enlace del cliente</h3>
            {/* The token is a secret: copied, never written on the page. */}
            <div className="rq-link">
              <span>{location.host}/p/••••••••</span>
              <Button
                variant="ghost"
                size="compact"
                disabled={!may || revoked || expired}
                onClick={() => copy(location.origin + "/p/" + share.token)}
              >
                Copiar
              </Button>
            </div>
            <small>
              {revoked
                ? "Enlace revocado"
                : `${expired ? "Venció" : "Vence"} el ${dateText(share.expires!, "es")} · pide código por correo`}
            </small>
            {!revoked && (
              <div className="rq-row">
                <Button disabled={!may} onClick={() => set({ kind: "extend" })}>
                  Extender 30 días
                </Button>
                <Button
                  variant="danger"
                  disabled={!may}
                  onClick={() => set({ kind: "revoke" })}
                >
                  Revocar
                </Button>
              </div>
            )}
          </section>
          <section>
            <h3>Destinatario</h3>
            <div className="rq-person">
              <Avatar name={share.recipient ?? ""} decorative />
              <span>
                <b>{share.recipient}</b>
                <small>
                  {[matter.contact?.split(" · ")[1], share.company]
                    .filter(Boolean)
                    .join(", ") || share.email}
                </small>
              </span>
            </div>
          </section>
          <section>
            <h3>Actividad</h3>
            <ul className="rq-activity">
              {activity.map((e) => (
                <li key={e.id}>
                  <b>{e.name}</b>
                  <small>{when(e.at, false)}</small>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      {ask && mayChange(share, ask.kind, day()) && (
        <Confirm
          title={
            {
              extend: `Extender 30 días el enlace de ${share.recipient}`,
              revoke: `Revocar el enlace de ${share.recipient}`,
              return: `Pedir un documento nuevo a ${share.recipient}`,
            }[ask.kind] + ` (${share.email})`
          }
          action={
            { extend: "Extender", revoke: "Revocar", return: "Enviar" }[
              ask.kind
            ]
          }
          cancel={() => set(undefined)}
          confirm={apply}
        >
          <p>
            {ask.kind === "extend"
              ? "Podrá seguir abriendo la solicitud con un código enviado a su correo."
              : ask.kind === "revoke"
                ? "El enlace deja de abrir. Lo que ya envió se conserva."
                : "Verá este mensaje junto al punto: «" +
                  (ask.delivery.review ?? "Sube un documento vigente.") +
                  "»"}
          </p>
        </Confirm>
      )}
    </>
  );
}
