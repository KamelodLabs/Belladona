import { mayWrite } from "./model";
import {
  Bell,
  CalendarClock,
  CalendarX,
  CirclePause,
  CircleX,
  CreditCard,
  FileText,
  Gauge,
  Inbox,
  RefreshCw,
  Play,
  RotateCw,
  Send,
  Table2,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button, EmptyState, KeyHint } from "@/shared/ui";
import {
  inboxItems,
  text,
  when,
  type InboxItem,
  type InboxType,
} from "./inbox";
import { openUsage, resetAsk } from "../usage";
import { usagePort } from "../usage/port";
import { errorMessage } from "@/shared/use-load";
import { confirmAction } from "./confirm";
import { inboxPort } from "./inbox-port";
import {
  decide,
  go,
  inspect,
  toast,
  update,
  useApp,
  useStateDB,
} from "./store";

export function useInbox() {
  const { db } = useApp();
  return inboxItems(db);
}

async function archive(id: string) {
  try {
    await decide("archive:" + id, () => inboxPort.archive(id));
  } catch (error) {
    toast(errorMessage(error));
  }
}

async function withdrawReset() {
  try {
    return await decide("usage:withdraw", () =>
      usagePort.send({ type: "withdraw" }),
    );
  } catch (error) {
    toast(errorMessage(error));
  }
}

type Action = [string, () => void];
const icons: Record<InboxType, LucideIcon> = {
  confirmation: Send,
  approval: UserCheck,
  review_finished: Table2,
  client_response: Inbox,
  read_failed: CircleX,
  deadline_soon: CalendarClock,
  deadline_recalculated: RefreshCw,
  usage_notice: Gauge,
  usage_warning: Gauge,
  limit_reached: Gauge,
  ceiling_reached: Gauge,
  reset_request: RotateCw,
  runs_ready: CirclePause,
  schedule_skipped: CalendarX,
  payment_failed: CreditCard,
  report: FileText,
};

/**
 * The buttons of each type. The first one opens the notice, except on an
 * approval, where the first one decides it.
 */
function actions(item: InboxItem, done: () => void, writes: boolean): Action[] {
  const to = (href: string) => () => go(href);
  const usage = to("/firm/settings/plan");
  // The notice leaves, and says so, only once the answer is stored.
  const resolve = (label: string, send: () => Promise<unknown>) => () => {
    void send().then((stored) => {
      if (!stored) return;
      done();
      toast(label);
    });
  };
  const answer = (type: "approve" | "reject") => () =>
    confirmAction({ type, chatId: item.targetId, noticeId: item.id });
  const share = "/cases/" + item.matterId + "/summary?share=1";
  switch (item.type) {
    case "confirmation":
      return [
        [
          item.values.boton ?? "Revisar",
          // Dates the agent read wait in the Agenda, not in a conversation.
          to(
            (item.values.propuestas ? "/calendar?proposals=" : "/assistant/") +
              item.targetId,
          ),
        ],
      ];
    case "approval": {
      const see: Action = ["Ver", to("/assistant/" + item.targetId)];
      return writes
        ? [
            ["Aprobar", resolve("Aprobado", answer("approve"))],
            ["Rechazar", resolve("Rechazado", answer("reject"))],
            see,
          ]
        : [see];
    }
    case "review_finished":
      return [["Abrir revisión", to("/reviews/" + item.targetId)]];
    case "client_response":
      return [["Ver entrega", to(share)]];
    case "read_failed":
      return [["Subir otra copia", to("/library")]];
    case "deadline_soon":
      return [
        [
          "Ver plazo",
          () => go("/calendar?deadline=" + encodeURIComponent(item.targetId!)),
        ],
        ...(writes
          ? ([
              [
                "Marcar cumplido",
                () =>
                  update(item.targetId, { status: "Hecha" }, "Plazo cumplido"),
              ],
            ] as Action[])
          : []),
      ];
    case "deadline_recalculated":
      return [["Revisar cambio", to("/calendar?recalc=" + item.targetId)]];
    case "usage_notice":
    case "usage_warning":
    case "limit_reached":
      return [["Ver uso", usage]];
    case "ceiling_reached":
      return [["Cambiar tope", usage]];
    case "reset_request":
      return [
        ["Aprobar y comprar", () => openUsage(resetAsk(item))],
        ["Rechazar", resolve("Rechazado", withdrawReset)],
      ];
    case "runs_ready":
      return [];
    case "schedule_skipped":
      return [["Ver programación", to("/firm/scheduled")]];
    case "payment_failed":
      return [["Actualizar método de pago", usage]];
    case "report":
      return [["Ver informe", () => inspect("doc", item.targetId)]];
  }
}

/** Nothing here starts by itself: each run waits for its button. */
function PausedRuns({
  runs,
  writes,
}: {
  runs: NonNullable<InboxItem["runs"]>;
  writes: boolean;
}) {
  const resume = async (ids: string[]) => {
    for (const chatId of ids) await confirmAction({ type: "resume", chatId });
  };
  return (
    <div className="appRuns">
      {writes && (
        <Button
          variant="primary"
          icon={Play}
          onClick={() => resume(runs.map((r) => r.id))}
        >
          Reanudar todos
        </Button>
      )}
      <ul>
        {runs.map((run) => (
          <li key={run.id}>
            <span>
              {run.name}
              <small>{run.detail}</small>
            </span>
            {writes && (
              <Button
                size="compact"
                aria-label={"Reanudar " + run.name}
                onClick={() => resume([run.id])}
              >
                Reanudar
              </Button>
            )}
          </li>
        ))}
      </ul>
      <p>Las tareas programadas corren en su próxima hora programada.</p>
    </div>
  );
}

const groups = [
  ["decision", "Requiere tu decisión"],
  ["review", "Para revisar"],
] as const;

/** Arrows move between notices, Enter opens one and E archives it. */
function keys(e: KeyboardEvent<HTMLElement>) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("li")];
  const at = items.findIndex((li) => li.contains(document.activeElement));
  const onItem = items[at] === document.activeElement;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const next = at + (e.key === "ArrowDown" ? 1 : -1);
    items[(next + items.length) % items.length]?.focus();
  } else if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    items.at(e.key === "Home" ? 0 : -1)?.focus();
  } else if (e.key === "Enter" && onItem) {
    e.preventDefault();
    items[at]!.querySelector<HTMLElement>("[data-opens]")?.click();
  } else if (e.key.toLowerCase() === "e" && at >= 0) {
    e.preventDefault();
    (items[at + 1] ?? items[at - 1])?.focus();
    items[at]!.dispatchEvent(new CustomEvent("archive"));
  }
}

function Notices({ items, close }: { items: InboxItem[]; close: () => void }) {
  const { get, p } = useApp();
  const writes = mayWrite(p);
  const running = useStateDB()!.running ?? [];
  const root = useRef<HTMLDivElement>(null);
  // Opening starts on the first notice.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>("li[tabindex='0']")?.focus();
  }, []);
  if (!items.length && !running.length)
    return (
      <EmptyState icon={Inbox} title="Nada pendiente">
        Aquí aparece solo lo que necesita tu acción.
      </EmptyState>
    );
  const first = items.find((i) => i.group === "decision") ?? items[0];
  return (
    <div className="appNotices" ref={root} onKeyDown={keys}>
      {running.map(({ name, controller }, i) => (
        <div className="appRunning" key={i}>
          <span>{name}</span>
          <Button size="compact" onClick={() => controller.abort()}>
            Detener objetivo
          </Button>
        </div>
      ))}
      {groups.map(([group, label]) => {
        const shown = items.filter((i) => i.group === group);
        if (!shown.length) return null;
        return (
          <section key={group} aria-label={label}>
            {shown.some((i) => !i.runs) && <h3>{label}</h3>}
            <ul>
              {shown.map((item) => {
                const Icon = icons[item.type];
                const done = () => void archive(item.id);
                // Such a notice also writes its whole second line.
                const line =
                  item.runs || item.values.titulo
                    ? [item.values.detalle]
                    : [
                        item.values.detalle ??
                          (item.from?.type === "agent"
                            ? "Agente, para ti"
                            : item.from?.name),
                        get(item.matterId)?.name,
                        when(item.at),
                      ].filter(Boolean);
                return (
                  <li
                    key={item.id}
                    tabIndex={item === first ? 0 : -1}
                    data-type={item.type}
                    ref={(el) => {
                      el?.addEventListener("archive", done);
                      return () => el?.removeEventListener("archive", done);
                    }}
                  >
                    <Icon aria-hidden="true" />
                    <div>
                      <b>{text(item)}</b>
                      <small>{line.join(" · ")}</small>
                      {item.runs && (
                        <PausedRuns runs={item.runs} writes={writes} />
                      )}
                      <span>
                        {actions(item, done, writes).map(([label, run], i) => (
                          <Button
                            key={label}
                            data-opens={
                              label ===
                                (item.type === "approval"
                                  ? "Ver"
                                  : actions(item, done, writes)[0]![0]) ||
                              undefined
                            }
                            size="compact"
                            variant={
                              i === 0 && item.group === "decision"
                                ? "primary"
                                : i === 2 ||
                                    (i === 1 &&
                                      [
                                        "deadline_soon",
                                        "reset_request",
                                      ].includes(item.type))
                                  ? "ghost"
                                  : "secondary"
                            }
                            onClick={() => {
                              close();
                              run();
                            }}
                          >
                            {label}
                          </Button>
                        ))}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

const count = (n: number) =>
  n ? `${n} ${n === 1 ? "pendiente" : "pendientes"}` : "Al día";

/** The bell of the top bar and its popover. */
export function Bandeja() {
  const items = useInbox();
  const id = useId();
  const [shown, set] = useState(false);
  const close = () => document.getElementById(id)?.hidePopover();
  return (
    <>
      <button
        type="button"
        className="appBell"
        aria-label={"Bandeja, " + count(items.length)}
        title="Bandeja"
        popoverTarget={id}
        aria-expanded={shown}
      >
        <Bell aria-hidden="true" />
        {!!items.length && <b>{items.length}</b>}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label="Bandeja"
        className="appInbox"
        onToggle={(e) => set(e.newState === "open")}
      >
        <header>
          <h2>Bandeja</h2>
          <span>
            {items[0]?.runs && items.length === 1
              ? items[0].runs.length + " en pausa"
              : count(items.length)}
          </span>
        </header>
        {shown && <Notices items={items} close={close} />}
        <footer>
          <KeyHint>↑ ↓</KeyHint>
          <span>Moverse</span>
          <KeyHint>Enter</KeyHint>
          <span>Abrir</span>
          <KeyHint>E</KeyHint>
          <span>Archivar</span>
          <KeyHint>Esc</KeyHint>
          <span>Cerrar</span>
        </footer>
      </div>
    </>
  );
}

/** On a phone the inbox is a page. */
export function InboxPage({ close }: { close: () => void }) {
  return (
    <section className="appInboxPage">
      <Notices items={useInbox()} close={close} />
    </section>
  );
}
