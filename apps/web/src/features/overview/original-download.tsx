/** The untouched file, as it was uploaded. */
import { Download } from "lucide-react";
import type { Document } from "../../contracts";
import { Button } from "@/shared/ui";
import { downloadOriginal } from "./files";

export const OriginalDownload = ({ doc }: { doc: Document }) => (
  <Button variant="ghost" icon={Download} onClick={() => downloadOriginal(doc)}>
    Descargar original
  </Button>
);
