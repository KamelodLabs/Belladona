import {
  Calendar,
  Check,
  Circle,
  CircleAlert,
  CircleCheck,
  Download,
  LoaderCircle,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton, ProgressBar } from "@/shared/ui";
import { errorMessage, useCall } from "@/shared/use-load";
import {
  accept,
  mail,
  maxText,
  progress,
  type PortalItem,
  type PortalView,
} from "./model";
import { dateText, sizeText, strings, timeText, type Lang } from "./strings";
import type { UploadProblem } from "./api";

export type Actions = {
  /** Keeps typed text until it is saved. */
  buffer: (itemId: string) => string;
  /** The writes reject with the reason when nothing was stored. */
  answer: (itemId: string, value: string) => Promise<void>;
  upload: (itemId: string, file: File) => Promise<UploadProblem | undefined>;
  remove: (fileId: string) => Promise<void>;
  save: (name: string, text: string) => void;
};

/** Saves on its own. What was typed stays on this device until it is stored. */
function Answer({
  item,
  lang,
  actions,
}: {
  item: PortalItem;
  lang: Lang;
  actions?: Actions;
}) {
  const t = strings[lang];
  const key = actions?.buffer(item.id) ?? "";
  const [value, set] = useState(
    () => (key && localStorage.getItem(key)) || item.value,
  );
  const [state, mark] = useState<"idle" | "saving" | "error">("idle");
  const [why, explain] = useState("");
  const timer = useRef<number>(undefined);
  async function store(next: string) {
    clearTimeout(timer.current);
    timer.current = undefined;
    mark("saving");
    try {
      await actions!.answer(item.id, next);
    } catch (error) {
      explain(errorMessage(error));
      return mark("error");
    }
    if (localStorage.getItem(key) === next) localStorage.removeItem(key);
    mark("idle");
  }
  function change(next: string, now = false) {
    set(next);
    if (!actions) return;
    localStorage.setItem(key, next);
    mark("saving");
    clearTimeout(timer.current);
    if (now) void store(next);
    else timer.current = window.setTimeout(() => void store(next), 700);
  }
  // Text left unsaved by a lost connection is sent again on arrival.
  useEffect(() => {
    if (key && localStorage.getItem(key) !== null)
      timer.current = window.setTimeout(() => void store(value));
    return () => clearTimeout(timer.current);
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const field = {
    "aria-label": item.label,
    value,
    readOnly: item.sent || !actions,
    maxLength: maxText,
    onBlur: () => {
      if (timer.current) void store(value);
    },
  };
  return (
    <>
      {item.type === "option" ? (
        <div className="pt-options" role="radiogroup" aria-label={item.label}>
          {item.options?.map((option) => (
            <label key={option} data-checked={value === option || undefined}>
              <input
                type="radio"
                name={item.id}
                checked={value === option}
                disabled={item.sent || !actions}
                onChange={() => change(option, true)}
              />
              {option}
            </label>
          ))}
        </div>
      ) : item.type === "date" ? (
        <span className="pt-date">
          <input
            type="date"
            {...field}
            onChange={(e) => change(e.target.value)}
          />
          <span aria-hidden="true">{value && dateText(value, lang)}</span>
          <Calendar aria-hidden="true" />
        </span>
      ) : (
        <textarea
          rows={value.length > 70 ? 3 : 1}
          data-long={value.length > 70 || undefined}
          {...field}
          onChange={(e) => change(e.target.value)}
        />
      )}
      {state === "saving" ? (
        <p className="pt-saved">
          <LoaderCircle className="ui-spin" aria-hidden="true" />
          {t.saving}
        </p>
      ) : state === "error" ? (
        <p className="pt-unsaved" role="alert">
          {t.unsaved} {why}{" "}
          <Button variant="link" onClick={() => void store(value)}>
            {t.retry}
          </Button>
        </p>
      ) : (
        item.value &&
        item.savedAt && (
          <p className="pt-saved">
            <Check aria-hidden="true" />
            {t.saved(timeText(item.savedAt))}
          </p>
        )
      )}
    </>
  );
}

function Files({
  item,
  lang,
  actions,
}: {
  item: PortalItem;
  lang: Lang;
  actions?: Actions;
}) {
  const t = strings[lang];
  const [busy, set] = useState(false);
  const [problem, fail] = useState<UploadProblem>();
  const [why, explain] = useState("");
  const removal = useCall();
  async function add(list: FileList | null) {
    if (!actions || !list?.length || busy) return;
    set(true);
    fail(undefined);
    explain("");
    for (const file of Array.from(list)) {
      try {
        const refused = await actions.upload(item.id, file);
        if (refused) fail(refused);
      } catch (error) {
        explain(errorMessage(error));
      }
    }
    set(false);
  }
  const input = (
    <input
      type="file"
      className="visually-hidden"
      accept={accept}
      multiple
      disabled={!actions || busy}
      aria-label={item.label}
      onChange={(e) => {
        void add(e.target.files);
        e.target.value = "";
      }}
    />
  );
  return (
    <>
      {item.files.map((f) => (
        <div className="pt-file" key={f.id}>
          <span className="pt-ext">{f.format}</span>
          <span>
            {f.name}
            <small>
              {dateText(f.at, lang, false)}, {timeText(f.at)} ·{" "}
              {sizeText(f.size)}
            </small>
          </span>
          {f.removable && actions && !item.sent && (
            <IconButton
              label={t.remove + " " + f.name}
              icon={X}
              disabled={removal.busy}
              onClick={() => void removal.run(() => actions.remove(f.id))}
            />
          )}
        </div>
      ))}
      {!item.sent &&
        (item.files.length ? (
          <label className="pt-more">
            <Plus aria-hidden="true" />
            {t.more}
            {input}
          </label>
        ) : (
          <label
            className="pt-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void add(e.dataTransfer.files);
            }}
          >
            {busy ? (
              <LoaderCircle className="ui-spin" aria-hidden="true" />
            ) : (
              <Upload aria-hidden="true" />
            )}
            <span className="pt-wide">{t.drop}</span>
            <span className="pt-narrow">{t.pick}</span>
            {input}
          </label>
        ))}
      {(problem || why || removal.failed) && (
        <p className="pt-unsaved" role="alert">
          {problem ? t.problems[problem] : why || removal.failed}
        </p>
      )}
    </>
  );
}

/** The request as the client reads it; without actions it is a preview. */
export function RequestBody({
  view,
  lang,
  actions,
}: {
  view: PortalView;
  lang: Lang;
  actions?: Actions;
}) {
  const t = strings[lang];
  const { done, total } = progress(view);
  const contact = view.contact;
  return (
    <>
      <h1>{view.title}</h1>
      <p className="pt-lead">
        {t.needs(
          contact?.name ?? view.firm,
          view.company,
          dateText(view.expires, lang),
        )}
      </p>
      {total > 0 && (
        <>
          <div className="pt-section">
            <h2>{t.ask}</h2>
            <b>{t.of(done, total)}</b>
          </div>
          <ProgressBar
            value={Math.round((done / total) * 100)}
            label={t.of(done, total)}
          />
          <ol className="pt-card">
            {view.items.map((item) => {
              const Mark = item.note
                ? CircleAlert
                : item.done
                  ? CircleCheck
                  : Circle;
              return (
                <li
                  key={item.id}
                  data-mark={
                    item.note ? "review" : item.done ? "done" : undefined
                  }
                >
                  <Mark aria-hidden="true" />
                  <div>
                    <h3>{item.label}</h3>
                    {item.help && <p className="pt-help">{item.help}</p>}
                    {item.note && <p className="pt-note">{item.note}</p>}
                    {item.type === "file" ? (
                      <Files item={item} lang={lang} actions={actions} />
                    ) : (
                      <Answer item={item} lang={lang} actions={actions} />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {view.delivered.length > 0 && (
        <>
          <div className="pt-section">
            <h2>{t.given}</h2>
          </div>
          <ul className="pt-card pt-given">
            {view.delivered.map((d) => (
              <li key={d.id}>
                <span className="pt-ext">TXT</span>
                <span>
                  <b>{d.name}</b>
                  <small>{t.copy(dateText(view.sentAt, lang))}</small>
                </span>
                {d.text !== undefined && (
                  <Button
                    icon={Download}
                    disabled={!actions}
                    onClick={() => actions?.save(d.name + ".txt", d.text!)}
                  >
                    <span className="pt-wide">{t.download}</span>
                    <span className="visually-hidden pt-narrow">
                      {t.download}
                    </span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {contact && (
        <footer className="pt-doubts">
          <b>{t.doubts(contact.name, contact.title)}</b>
          <p>
            {mail(contact.email) ? (
              <a href={mail(contact.email)}>{contact.email}</a>
            ) : (
              contact.email
            )}
            {contact.phone && " · " + contact.phone}
          </p>
        </footer>
      )}
    </>
  );
}
