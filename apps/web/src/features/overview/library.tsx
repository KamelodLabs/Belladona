import { seesInternal } from "./model";
/** The Documentos screens over the workspace data. */
import { FolderInput } from "lucide-react";
import { useState } from "react";
import type { Document } from "../../contracts";
import {
  Library,
  PhoneList,
  PhoneReading,
  Preview,
  PurgeDialog,
  purged,
  TrashDialog,
  trashRows,
  TrashTable,
  type Filters,
  type TrashRow,
} from "../documents";
import { Button, Modal, SelectField, Toast } from "@/shared/ui";
import { useMedia } from "./media";
import { OriginalDownload } from "./original-download";
import { askAbout, go, inspect, save, toast, update, useApp } from "./store";
import { Header } from "./ui";
import { enqueue } from "./uploads";
import { useView } from "./view";

const none: Filters = { types: [], matters: [], people: [], modified: "" };

export function LibraryScreen() {
  const { db, p, get, list, id, query } = useApp();
  const phone = useMedia("(max-width: 768px)");
  const [now] = useState(() => Date.now());
  const [text, search] = useView<string>("q", query.get("q") ?? "");
  const [stored, filter] = useView<string>("filters", JSON.stringify(none));
  const [chosen, select] = useState<string[]>([]);
  const [expanded, expand] = useState<string[]>([]);
  const [removing, ask] = useState<string[]>([]);
  const [purging, purge] = useState<TrashRow>();
  const [incoming, hold] = useState<File[]>([]);
  const [tagged, say] = useState<{ tag: string; ids: string[] }>();
  const filters: Filters = JSON.parse(stored);

  const guest = p.guest;
  const readOnly = p.role === "Lector" || !!guest;
  const admin =
    ["Propietario", "Administrador"].includes(p.role!) &&
    p.external !== "Sí" &&
    !guest;
  const docs = list("doc").filter((d) => !guest || d.matter === guest);
  const matters = list("case").filter((m) => !guest || m.id === guest);
  const view = query.get("view");
  const folder = get(id);
  const open =
    view === "recent"
      ? "recent"
      : (query.get("matter") ??
        (folder?.kind === "folder" ? folder.matter : undefined));
  const previewing = docs.find((d) => d.id === query.get("doc"));
  const here = () =>
    "/library" + (view ? "?view=" + view : open ? "?matter=" + open : "");
  const close = () => go(here());
  const read = (d: Document, page?: number) =>
    go("/read/" + d.id + (page ? "?page=" + page : ""));
  const openDoc = (d: Document) =>
    seesInternal(p) && /\.docx?$/i.test(d.name)
      ? go("/studio/" + d.id)
      : read(d);
  const bring = (files: File[]) => files.length && !readOnly && hold(files);
  const ids = () => chosen.filter((i) => docs.some((d) => d.id === i));

  if (view === "trash" && !guest) {
    const rows = trashRows(db.items, now, admin);
    return (
      <>
        <Header title="Documentos · Papelera" />
        <TrashTable
          rows={rows}
          readOnly={readOnly}
          onRestore={({ doc }) => {
            update(
              doc.id,
              { trash: false, deleted: undefined },
              "Documento restaurado",
              true,
            );
            toast(doc.name + " volvió a Documentos");
          }}
          onPurge={purge}
        />
        {purging && (
          <PurgeDialog
            row={purging}
            onCancel={() => purge(undefined)}
            onConfirm={() => {
              // The server checks the role again and records who did it.
              if (!admin) return;
              void save(
                purged(purging.doc),
                "Documento eliminado para siempre",
              );
              purge(undefined);
            }}
          />
        )}
      </>
    );
  }

  const status =
    p.documentsStatus === "loading" || p.documentsStatus === "error"
      ? p.documentsStatus
      : "ready";
  const dialogs = (
    <>
      {removing.length > 0 && (
        <TrashDialog
          names={removing.map((i) => get(i)!.name)}
          onCancel={() => ask([])}
          onConfirm={() => {
            removing.forEach((i) =>
              update(
                i,
                { trash: true, deleted: { by: p.name!, at: Date.now() } },
                "Documento en la papelera",
                true,
              ),
            );
            ask([]);
            select([]);
            if (previewing && removing.includes(previewing.id)) close();
          }}
        />
      )}
      {incoming.length > 0 && (
        <Destination
          count={incoming.length}
          matters={matters}
          initial={open && open !== "recent" ? open : ""}
          cancel={() => hold([])}
          done={(matter) => {
            enqueue(incoming, matter || undefined);
            hold([]);
          }}
        />
      )}
      <div className="dc-toast">
        <Toast
          tone="success"
          text={
            tagged
              ? `Etiqueta «${tagged.tag}» añadida a ${tagged.ids.length} ${tagged.ids.length === 1 ? "documento" : "documentos"}`
              : ""
          }
          action={{
            label: "Deshacer",
            run: () => {
              tagged?.ids.forEach((i) => {
                const d = get(i);
                if (d?.kind === "doc")
                  update(
                    i,
                    { tags: d.tags?.filter((t) => t !== tagged.tag) },
                    "",
                    true,
                  );
              });
              say(undefined);
            },
          }}
          onClose={() => say(undefined)}
        />
      </div>
    </>
  );

  if (phone) {
    if (previewing)
      return (
        <>
          <Header
            title={previewing.title ?? previewing.name.replace(/\.[^.]+$/, "")}
          />
          <PhoneReading doc={previewing} internal={seesInternal(p)} />
        </>
      );
    return (
      <>
        <Header title="Documentos" />
        <PhoneList
          docs={docs}
          matters={matters}
          first={matters.toSorted((a, b) => b.at - a.at)[0]?.id}
          query={text}
          onQuery={search}
          onOpen={(d) => go("/library?doc=" + d.id)}
        />
        {dialogs}
      </>
    );
  }

  const owner = matters.find((m) => m.id === guest);
  return (
    <>
      <Header title="Documentos" />
      <div className="dc-screen" data-preview={previewing ? "" : undefined}>
        <Library
          docs={docs}
          matters={matters}
          folders={matters.toSorted((a, b) => b.at - a.at).slice(0, 5)}
          now={now}
          status={status}
          readOnly={readOnly}
          guest={
            guest
              ? { matter: owner?.name ?? "", owner: owner?.owner ?? "" }
              : undefined
          }
          folder={open}
          query={text}
          filters={filters}
          selected={chosen}
          expanded={expanded}
          previewing={previewing?.id}
          on={{
            query: search,
            filters: (f) => filter(JSON.stringify(f)),
            select,
            expand,
            preview: (i) =>
              go(here() + (here().includes("?") ? "&" : "?") + "doc=" + i),
            open: openDoc,
            read,
            upload: bring,
            retry: () => go("/library"),
            move: (moved, matter) => {
              moved.forEach((i) =>
                update(
                  i,
                  { matter, parent: undefined },
                  "Documento movido",
                  true,
                ),
              );
              select([]);
              toast("Documentos movidos");
            },
            tag: (moved, tag) => {
              const added = moved.filter((i) => {
                const d = get(i);
                if (d?.kind !== "doc" || d.tags?.includes(tag)) return false;
                update(i, { tags: [...(d.tags ?? []), tag] }, "", true);
                return true;
              });
              if (added.length) say({ tag, ids: added });
            },
            review: () => {
              const first = get(ids()[0])?.matter ?? "";
              go(`/reviews/new?matter=${first}&docs=${ids().join(",")}`);
            },
            ask: (asked) => askAbout(undefined, asked),
            remove: ask,
            requestAccess: () =>
              toast(
                "Escribe a " + (owner?.owner ?? "") + " para pedir acceso.",
              ),
          }}
        />
        {previewing && (
          <Preview
            key={previewing.id}
            doc={previewing}
            readOnly={readOnly}
            onClose={close}
            download={
              previewing.file && !guest ? (
                <OriginalDownload doc={previewing} />
              ) : undefined
            }
            onOpen={() => openDoc(previewing)}
            // A guest frame offers no comparison. The server repeats this.
            onCompare={
              guest
                ? undefined
                : () => inspect("compare", undefined, [previewing.id])
            }
            onAsk={
              guest
                ? undefined
                : () => askAbout(previewing.matter, [previewing.id])
            }
            onConfirm={(label) =>
              update(
                previewing.id,
                {
                  facts: previewing.facts?.map((f) =>
                    f.label === label ? { ...f, proposed: false } : f,
                  ),
                },
                "Dato confirmado",
                true,
              )
            }
          />
        )}
      </div>
      {dialogs}
    </>
  );
}

/** Which matter the files go to, asked before saving any of them. */
function Destination({
  count,
  matters,
  initial,
  cancel,
  done,
}: {
  count: number;
  matters: { id: string; name: string }[];
  initial: string;
  cancel: () => void;
  done: (matter: string) => void;
}) {
  const [matter, set] = useState(initial);
  return (
    <Modal
      title={"Subir " + count + (count === 1 ? " archivo" : " archivos")}
      exit={cancel}
    >
      <SelectField
        label="Expediente"
        value={matter}
        onChange={(e) => set(e.target.value)}
        options={[
          ["", "Sin expediente"],
          ...matters.map((m): [string, string] => [m.id, m.name]),
        ]}
      />
      <Button variant="primary" icon={FolderInput} onClick={() => done(matter)}>
        Subir
      </Button>
    </Modal>
  );
}
