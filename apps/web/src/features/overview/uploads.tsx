/** The files on their way in. The queue outlives the page that started it. */
import { useSyncExternalStore } from "react";
import {
  duplicateOf,
  parseUploads,
  settledUpload,
  uploadProblem,
  UploadTray,
  type Upload,
} from "../documents";
import { level } from "../usage/model";
import { readUsage } from "../usage/read";
import { addVersion, importFiles } from "./files";
import { currentWorkspace, update, useApp } from "./store";

type Queued = Upload & { file: File; matter?: string; doc?: string };
let queue: Queued[] = [];
const listeners = new Set<() => void>();
const set = (next: Queued[]) => {
  queue = next;
  listeners.forEach((l) => l());
};
const patch = (id: string, fields: Partial<Queued>) =>
  set(queue.map((f) => (f.id === id ? { ...f, ...fields } : f)));
const documents = () =>
  currentWorkspace().items.filter((d) => d.kind === "doc" && !d.trash);

/** A scan without text is kept, and said to be unsearchable. */
function settle(id: string, doc: string) {
  const saved = documents().find((d) => d.id === doc);
  if (saved && !saved.text?.trim())
    update(doc, { review: "no_text" }, "", true);
  const usage = readUsage(currentWorkspace().prefs.usage);
  patch(id, {
    doc,
    ...settledUpload(saved, !!usage && level(usage.used) === "reached"),
  });
}

async function run(id: string) {
  const item = queue.find((f) => f.id === id);
  if (!item) return;
  patch(id, { state: "uploading", detail: "Subiendo", progress: 0 });
  const fail = (detail: string) => patch(id, { state: "failed", detail });
  try {
    if (item.doc) {
      await addVersion(item.doc, item.file);
      settle(id, item.doc);
    } else {
      const [doc] = await importFiles(
        [item.file],
        item.matter,
        undefined,
        (message) => fail(message.slice(item.file.name.length + 3)),
      );
      if (doc) settle(id, doc);
    }
  } catch (error) {
    fail(error instanceof Error ? error.message : "No se pudo importar");
  }
}

export function enqueue(files: File[], matter?: string) {
  const added = files.map((file): Queued => {
    const item = { id: crypto.randomUUID(), name: file.name, file, matter };
    const problem = uploadProblem(file);
    if (problem) return { ...item, state: "failed", detail: problem };
    const twin = duplicateOf(documents() as never, file.name, matter);
    return twin
      ? {
          ...item,
          doc: twin.id,
          state: "duplicate",
          detail: `Ya existe «${twin.name}» (v${(twin.versions?.length ?? 0) + 1})`,
        }
      : { ...item, state: "uploading" };
  });
  set([...queue, ...added]);
  added.forEach((f) => f.state === "uploading" && void run(f.id));
}

const useQueue = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => queue,
    () => queue,
  );

/** How many stored files wait to be processed, here or in another session. */
export function useQueuedUploads() {
  const { p } = useApp();
  return [...parseUploads(p.uploads), ...useQueue()].filter(
    (f) => f.state === "queued",
  ).length;
}

export function Uploads() {
  const { p, get } = useApp();
  const items = useQueue();
  // What another session is uploading, as the server reports it.
  const served = parseUploads(p.uploads);
  const matter = get(items[0]?.matter ?? p.uploadMatter);
  return (
    <UploadTray
      title={matter ? "Subiendo a " + matter.name : "Subiendo documentos"}
      estimate={p.uploadEstimate}
      items={[...served, ...items]}
      on={{
        version: (id) => void run(id),
        keep: (id) => {
          patch(id, { doc: undefined });
          void run(id);
        },
        retry: (id) => void run(id),
        drop: (id) => set(queue.filter((f) => f.id !== id)),
      }}
    />
  );
}
