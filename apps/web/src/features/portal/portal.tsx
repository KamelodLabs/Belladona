/**
 * The page of a request link: no shell, no account. It reads nothing but the
 * view built for this one request.
 */
import { CalendarX, CircleCheck, CircleDot, Mail, Unlink } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Delivery, Share } from "../../contracts";
import { Button } from "@/shared/ui";
import { day } from "../overview/model";
import { download, useStateDB } from "../overview/store";
import { RequestBody, type Actions } from "./form";
import {
  linkState,
  mail,
  maxAttempts,
  portalCode,
  portalView,
  progress,
  tryCode,
  type Attempts,
  type PortalView,
} from "./model";
import { dateText, strings, timeText, type Lang } from "./strings";
import { addFile, markOpened, removeFile, saveAnswer, submit } from "./writes";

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

const attemptsKey = (id: string) => "galeeuz-code:" + id;
const resendSeconds = 60;

function CodeScreen({
  share,
  firm,
  lang,
  unlock,
}: {
  share: Share;
  firm: string;
  lang: Lang;
  unlock: () => void;
}) {
  const t = strings[lang];
  const [code, type] = useState("");
  const [attempts, set] = useState<Attempts>(() =>
    JSON.parse(localStorage.getItem(attemptsKey(share.id)) || '{"failed":0}'),
  );
  const [wrong, fail] = useState(false);
  const [wait, tick] = useState(resendSeconds);
  const [now, clock] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      tick((s) => Math.max(0, s - 1));
      clock(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const locked = !!attempts.until && now < attempts.until;
  function check(value: string) {
    if (value.length !== 6) return;
    const result = tryCode(attempts, value, portalCode(), Date.now());
    set(result.attempts);
    localStorage.setItem(
      attemptsKey(share.id),
      JSON.stringify(result.attempts),
    );
    clock(Date.now());
    if (result.ok) return unlock();
    fail(true);
  }
  const [user = "", domain = ""] = (share.email ?? "").split("@");
  return (
    <form
      className="pt-code"
      onSubmit={(e) => {
        e.preventDefault();
        check(code);
      }}
    >
      <b>{firm}</b>
      <div>
        <h1>{t.check}</h1>
        <p>{t.sentTo(user.slice(0, 1) + "••••@" + domain)}</p>
        <label className="pt-boxes" data-wrong={wrong || undefined}>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label={t.code}
            aria-invalid={wrong || undefined}
            disabled={locked}
            value={code}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, "").slice(0, 6);
              fail(false);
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
        {locked ? (
          <div className="pt-locked" role="alert">
            <b>{t.locked}</b>
            <p>{t.lockedText(timeText(attempts.until!))}</p>
          </div>
        ) : (
          <>
            {wrong && (
              <p className="pt-wrong" role="alert">
                {t.wrong(maxAttempts - attempts.failed)}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              size="large"
              disabled={code.length !== 6}
            >
              {t.enter}
            </Button>
            {/* The server sends the new code; here the wait starts again. */}
            <Button
              variant="ghost"
              disabled={wait > 0}
              onClick={() => tick(resendSeconds)}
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
      <small>
        {t.personal(share.recipient ?? "", dateText(share.expires!, lang))}
      </small>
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
  return (
    <StateCard
      firm={view.firm}
      icon={all ? CircleCheck : CircleDot}
      tone={all ? "verified" : "accent"}
      title={all ? t.doneTitle : t.partTitle}
    >
      <p>
        {t.sentOn(dateText(at, lang), timeText(at))}
        {all ? t.to(view.contact?.name ?? view.firm) : t.points(done, total)}
      </p>
      <dl>
        {questions.length > 0 && (
          <div>
            <dt>{t.answered}</dt>
            <dd>
              {t.of(questions.filter((i) => i.done).length, questions.length)}
            </dd>
          </div>
        )}
        {view.items
          .filter((i) => i.type === "file")
          .map((i) => (
            <div key={i.id}>
              <dt>{i.short ?? i.label}</dt>
              <dd data-pending={!i.done || undefined}>
                {i.done ? t.files(i.files.length) : t.pending}
              </dd>
            </div>
          ))}
      </dl>
      {all ? (
        <small>{t.receipt}</small>
      ) : (
        <>
          <Button onClick={complete}>{t.complete}</Button>
          <small>{t.until(dateText(view.expires, lang))}</small>
        </>
      )}
    </StateCard>
  );
}

export function Portal() {
  const { db, path } = useStateDB()!;
  const [lang, speak] = useState<Lang>("es");
  const [unlocked, unlock] = useState(false);
  const [completing, complete] = useState(false);
  const [busy, set] = useState(false);
  const [failed, fail] = useState(false);
  const t = strings[lang];
  const token = path.split("/")[2];
  const share = db.items.find(
    (d): d is typeof d & Share =>
      d.kind === "share" && !!token && d.token === token,
  );
  const state = linkState(share, day());
  const firm = db.prefs.firm ?? "";

  let page: ReactNode;
  if (!share || state === "invalid")
    // An unknown link says nothing: no firm, no contact, no matter.
    page = (
      <StateCard icon={Unlink} title={t.offTitle}>
        <p>{t.offText()}</p>
      </StateCard>
    );
  else if (state !== "open") {
    const email = share.contact?.email;
    page = (
      <StateCard
        firm={firm}
        icon={state === "expired" ? CalendarX : Unlink}
        title={state === "expired" ? t.expiredTitle : t.offTitle}
      >
        <p>
          {state === "expired"
            ? t.expiredText(dateText(share.expires!, lang))
            : t.offText(email)}
        </p>
        {mail(email) && (
          <a className="ui-btn ui-btn-secondary" href={mail(email)}>
            <Mail aria-hidden="true" />
            {t.write(share.contact!.name)}
          </a>
        )}
      </StateCard>
    );
  } else if (!unlocked)
    page = (
      <CodeScreen
        share={share}
        firm={firm}
        lang={lang}
        unlock={() => {
          unlock(true);
          void markOpened(share.id);
        }}
      />
    );
  else {
    const view = portalView(
      share,
      db.items.filter((d): d is typeof d & Delivery => d.kind === "delivery"),
      firm,
    );
    const { done, total } = progress(view);
    const returned = view.items.some((i) => i.reopened);
    const buffer = (itemId: string) =>
      "galeeuz-portal:" + share.id + ":" + itemId;
    const actions: Actions = {
      buffer,
      answer: (itemId, value) => saveAnswer(share.id, itemId, value),
      upload: (itemId, file) =>
        addFile(share.id, itemId, file).catch(() => "closed" as const),
      remove: (id) => void removeFile(share.id, id),
      save: download,
    };
    async function send() {
      set(true);
      const sent = await submit(share!.id);
      // Text still waiting to be stored is not sent: say so.
      const waiting = view.items.some(
        (i) => !i.sent && localStorage.getItem(buffer(i.id)) !== null,
      );
      fail(!sent || waiting);
      if (sent && !waiting) complete(false);
      set(false);
    }
    page =
      view.submitted && !completing && !returned && !failed && !view.unsent ? (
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
              <button type="button" onClick={() => unlock(false)}>
                <span className="pt-wide">{t.signOut}</span>
                <span className="pt-narrow">{t.leave}</span>
              </button>
            </span>
          </header>
          <RequestBody view={view} lang={lang} actions={actions} />
          {view.items.some((i) => !i.sent) && (
            <div className="pt-send">
              {failed && (
                <p className="pt-unsaved" role="alert">
                  {t.notSent}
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
