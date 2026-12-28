/**
 * The page of a request link: no shell, no account. It reads nothing but the
 * view built for this one request.
 */
import { CalendarX, CircleCheck, CircleDot, Mail, Unlink } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RepositoryError, type PortalGate } from "../../contracts";
import { Button } from "@/shared/ui";
import { errorMessage, useCall, useLoad } from "@/shared/use-load";
import { download } from "../overview/store";
import { portal } from "./api";
import { RequestBody, type Actions } from "./form";
import { mail, progress, type PortalView } from "./model";
import { dateText, strings, timeText, type Lang } from "./strings";

function StateCard({
  firm,
  icon: Icon,
  title,
  children,
  tone,
}: {
  firm?: string;
  icon: typeof Mail;
  title: string;
  children: ReactNode;
  tone?: string;
}) {
  return (
    <div className="pt-state">
      {firm && <b>{firm}</b>}
      <Icon aria-hidden="true" data-tone={tone} />
      <h1>{title}</h1>
      {children}
    </div>
  );
}

const resendSeconds = 60;

type Open = Extract<PortalGate, { state: "open" }>;

function CodeScreen({
  token,
  gate,
  lang,
  unlock,
}: {
  token: string;
  gate: Open;
  lang: Lang;
  unlock: () => void;
}) {
  const t = strings[lang];
  const [code, type] = useState("");
  const [wrong, fail] = useState<number>();
  const [until, lock] = useState(gate.lockedUntil);
  const [wait, tick] = useState(resendSeconds);
  const [now, clock] = useState(() => Date.now());
  // Sending a code must not swallow one the guest types meanwhile.
  const sending = useCall();
  const { busy, failed, run } = useCall();
  const locked = !!until && now < until;
  useEffect(() => {
    const timer = setInterval(() => {
      tick((s) => Math.max(0, s - 1));
      clock(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  // The first code goes out when this screen opens, not when the link is read,
  // so a mail scanner that opens the address sends nothing.
  useEffect(() => {
    if (!gate.lockedUntil) void sending.run(() => portal.sendCode(token));
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const check = (value: string) => {
    if (value.length !== 6) return;
    void run(async () => {
      const answer = await portal.verify(token, value);
      clock(Date.now());
      if (answer.result === "ok") return unlock();
      if (answer.result === "locked") return lock(answer.until);
      fail(answer.left);
    });
  };
  return (
    <form
      className="pt-code"
      onSubmit={(e) => {
        e.preventDefault();
        check(code);
      }}
    >
      <b>{gate.firm}</b>
      <div>
        <h1>{t.check}</h1>
        <p>{t.sentTo(gate.sentTo)}</p>
        <label
          className="pt-boxes"
          data-wrong={wrong !== undefined || undefined}
        >
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label={t.code}
            aria-invalid={wrong !== undefined || undefined}
            disabled={locked}
            readOnly={busy}
            value={code}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, "").slice(0, 6);
              fail(undefined);
              type(next);
              check(next);
            }}
          />
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} aria-hidden="true" data-next={i === code.length}>
              {code[i]}
            </span>
          ))}
        </label>
        {(failed || sending.failed) && (
          <p className="pt-wrong" role="alert">
            {failed || sending.failed}
          </p>
        )}
        {locked ? (
          <div className="pt-locked" role="alert">
            <b>{t.locked}</b>
            <p>{t.lockedText(timeText(until))}</p>
          </div>
        ) : (
          <>
            {wrong !== undefined && (
              <p className="pt-wrong" role="alert">
                {t.wrong(wrong)}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              size="large"
              loading={busy}
              disabled={code.length !== 6}
            >
              {t.enter}
            </Button>
            <Button
              variant="ghost"
              disabled={wait > 0 || sending.busy}
              onClick={() =>
                void sending.run(async () => {
                  await portal.sendCode(token);
                  tick(resendSeconds);
                })
              }
            >
              {wait > 0
                ? t.resendIn(
                    Math.floor(wait / 60) +
                      ":" +
                      String(wait % 60).padStart(2, "0"),
                  )
                : t.resend}
            </Button>
          </>
        )}
      </div>
      <small>{t.personal(gate.recipient, dateText(gate.expires, lang))}</small>
    </form>
  );
}

function Receipt({
  view,
  lang,
  complete,
}: {
  view: PortalView;
  lang: Lang;
  complete: () => void;
}) {
  const t = strings[lang];
  const { at, done, total } = view.submitted!;
  const all = done === total;
  const questions = view.items.filter((i) => i.type !== "file");
  const sent =
    t.sentOn(dateText(at, lang), timeText(at)) +
    (all ? t.to(view.contact?.name ?? view.firm) : t.points(done, total));
  const rows: [string, string, boolean][] = [
    ...(questions.length > 0
      ? [
          [
            t.answered,
            t.of(questions.filter((i) => i.done).length, questions.length),
            false,
          ] as [string, string, boolean],
        ]
      : []),
    ...view.items
      .filter((i) => i.type === "file")
      .map((i): [string, string, boolean] => [
        i.short ?? i.label,
        i.done ? t.files(i.files.length) : t.pending,
        !i.done,
      ]),
  ];
  const keep = () =>
    download(
      "acuse.txt",
      [
        view.firm,
        sent,
        ...rows.map(([name, value]) => name + ": " + value),
      ].join("\n"),
    );
  return (
    <StateCard
      firm={view.firm}
      icon={all ? CircleCheck : CircleDot}
      tone={all ? "verified" : "accent"}
      title={all ? t.doneTitle : t.partTitle}
    >
      <p>{sent}</p>
      <dl>
        {rows.map(([name, value, pending]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd data-pending={pending || undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      {!all && (
        <>
          <Button onClick={complete}>{t.complete}</Button>
          <small>{t.until(dateText(view.expires, lang))}</small>
        </>
      )}
      <Button variant="ghost" onClick={keep}>
        {t.receipt}
      </Button>
    </StateCard>
  );
}

export function Portal({ token }: { token: string }) {
  const [lang, speak] = useState<Lang>("es");
  const [unlocked, unlock] = useState(false);
  const [completing, complete] = useState(false);
  const [busy, set] = useState(false);
  /** `""` is our own notice; anything else adds the server's reason. */
  const [failed, fail] = useState<string>();
  const t = strings[lang];
  const load = useCallback(async () => {
    const gate = await portal.open(token);
    if (gate.state !== "open" || !unlocked) return { gate };
    try {
      return { gate, view: await portal.view(token) };
    } catch (error) {
      // The guest session ended: ask for the code again.
      if (error instanceof RepositoryError && error.code === "unauthorized")
        unlock(false);
      throw error;
    }
  }, [token, unlocked]);
  const { data, error, reload, retry } = useLoad(load);
  useEffect(() => portal.watch(() => void reload()), [reload]);
  useEffect(() => {
    document.title = "Portal · Galeeuz";
  }, []);
  const gate = data?.gate;
  const view = data?.view;

  let page: ReactNode;
  if (!gate || (gate.state === "open" && unlocked && !view))
    page = error ? (
      <StateCard icon={Unlink} title={error}>
        <Button onClick={retry}>{t.retry}</Button>
      </StateCard>
    ) : (
      <p className="pt-state" role="status">
        {t.loading}
      </p>
    );
  else if (gate.state === "invalid")
    // An unknown link says nothing: no firm, no contact, no matter.
    page = (
      <StateCard icon={Unlink} title={t.offTitle}>
        <p>{t.offText()}</p>
      </StateCard>
    );
  else if (gate.state !== "open") {
    const email = gate.contact?.email;
    page = (
      <StateCard
        firm={gate.firm}
        icon={gate.state === "expired" ? CalendarX : Unlink}
        title={gate.state === "expired" ? t.expiredTitle : t.offTitle}
      >
        <p>
          {gate.state === "expired"
            ? t.expiredText(dateText(gate.expires, lang))
            : t.offText(email)}
        </p>
        {mail(email) && (
          <a className="ui-btn ui-btn-secondary" href={mail(email)}>
            <Mail aria-hidden="true" />
            {t.write(gate.contact!.name)}
          </a>
        )}
      </StateCard>
    );
  } else if (!view)
    page = (
      <CodeScreen
        token={token}
        gate={gate}
        lang={lang}
        unlock={() => unlock(true)}
      />
    );
  else {
    const { done, total } = progress(view);
    const firm = view.firm;
    const returned = view.items.some((i) => i.reopened);
    const buffer = (itemId: string) => "galeeuz-portal:" + token + ":" + itemId;
    // A write is shown once the server answers with what it now holds.
    const after = async <T,>(write: Promise<T>) => {
      try {
        return await write;
      } finally {
        await reload();
      }
    };
    const actions: Actions = {
      buffer,
      answer: (itemId, value) => after(portal.answer(token, itemId, value)),
      upload: (itemId, file) => after(portal.upload(token, itemId, file)),
      remove: (id) => after(portal.remove(token, id)),
      save: download,
    };
    async function send() {
      set(true);
      // Text still waiting to be stored is not sent: say so.
      const waiting = view!.items.some(
        (i) => !i.sent && localStorage.getItem(buffer(i.id)) !== null,
      );
      try {
        await after(portal.submit(token));
        fail(waiting ? "" : undefined);
        if (!waiting) complete(false);
      } catch (error) {
        fail(errorMessage(error));
      }
      set(false);
    }
    page =
      view.submitted &&
      !completing &&
      !returned &&
      failed === undefined &&
      !view.unsent ? (
        <Receipt view={view} lang={lang} complete={() => complete(true)} />
      ) : (
        <div className="pt-column">
          <header className="pt-head">
            <b>
              <span className="pt-wide">{firm}</span>
              {/* A phone has no room for the firm's legal form. */}
              <span className="pt-narrow">
                {firm.replace(/ Abogados$/, "")}
              </span>
            </b>
            <span className="pt-lang" role="group" aria-label="Idioma">
              {(
                [
                  ["es", "Español"],
                  ["en", "English"],
                ] as const
              ).map(([code, name]) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-pressed={lang === code}
                  onClick={() => speak(code)}
                >
                  {name}
                </button>
              ))}
            </span>
            <span className="pt-who">
              <span className="pt-wide">{view.recipient} · </span>
              <button
                type="button"
                onClick={() => {
                  void portal
                    .leave(token)
                    .then(() => unlock(false))
                    .catch((error) => fail(errorMessage(error)));
                }}
              >
                <span className="pt-wide">{t.signOut}</span>
                <span className="pt-narrow">{t.leave}</span>
              </button>
            </span>
          </header>
          <RequestBody view={view} lang={lang} actions={actions} />
          {view.items.some((i) => !i.sent) && (
            <div className="pt-send">
              {failed !== undefined && (
                <p className="pt-unsaved" role="alert">
                  {t.notSent} {failed}
                </p>
              )}
              <Button
                variant="primary"
                size="large"
                loading={busy}
                disabled={!done}
                onClick={() => void send()}
              >
                {t.send(done, total)}
              </Button>
              <small>
                {t.open(total - done, dateText(view.expires, lang))}
              </small>
            </div>
          )}
        </div>
      );
  }
  return (
    <main id="main-content" className="pt" lang={lang}>
      {page}
    </main>
  );
}
