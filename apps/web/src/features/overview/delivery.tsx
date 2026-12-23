import { isBinary } from "./reader";
import { Download, FileText, Printer } from "lucide-react";
import { type Item } from "./model";
import { download } from "./store";
import { getFile, plain, word } from "./files";
import { pendingFields } from "./legal-fields";
import { EditorMenu } from "./editor-menu";
import { A, Btn } from "./ui";

export function DeliveryMenu({
  d,
  studio = false,
}: {
  d: Item;
  studio?: boolean;
}) {
  const pending = pendingFields(d);
  const template = d.kind === "template";
  const binary = isBinary(d);
  return (
    <EditorMenu
      title={template ? "Exportar" : "Descargar"}
      icon={template ? undefined : <Download />}
    >
      {template ? (
        <small>
          Prepara un borrador con los datos del expediente para descargarlo en
          Word o imprimirlo.
        </small>
      ) : (
        !binary && (
          <>
            {pending && (
              <p role="alert">
                Completa los campos pendientes antes de descargar la versión
                final, imprimir o compartir.
              </p>
            )}
            <Btn
              disabled={pending}
              onClick={() =>
                download(d.name.replace(/\.docx$/i, "") + ".docx", word(d))
              }
            >
              <FileText />
              Word (.docx)
            </Btn>
            <small>Conserva texto, tablas y formato básico.</small>
            {studio ? (
              <>
                <Btn disabled={pending} onClick={() => window.print()}>
                  <Printer />
                  Imprimir o guardar PDF
                </Btn>
                {d.paper && (
                  <small>
                    Verifica el tamaño del papel y la numeración en la vista
                    previa del navegador.
                  </small>
                )}
              </>
            ) : (
              <A to={"/studio/" + d.id}>
                Abrir en Estudio para imprimir o guardar PDF
              </A>
            )}
          </>
        )
      )}
      {d.file && (
        <Btn onClick={() => getFile(d, true)}>
          <Download />
          Descargar original
        </Btn>
      )}
      {!binary && (
        <details className="advancedDelivery">
          <summary>Avanzado</summary>
          {!template && (
            <Btn
              disabled={pending}
              onClick={() => download(d.name + ".txt", d.text || "")}
            >
              Texto
            </Btn>
          )}
          <Btn
            onClick={() =>
              download(
                d.name + ".json",
                JSON.stringify(d.json || plain(d.text || d.name)),
              )
            }
          >
            Copia editable (.json)
          </Btn>
        </details>
      )}
    </EditorMenu>
  );
}
