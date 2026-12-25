// The one way a screen asks Galeeuz for something: the person confirms first.
import type { VendorRequest } from "../../contracts";
import { errorMessage } from "@/shared/use-load";
import { askText, toast } from "../overview/store";
import { vendorPort } from "./vendor";

/** With `detail` it only asks to confirm; without, the person writes it. */
export async function requestVendor(
  kind: VendorRequest["kind"],
  title: string,
  detail?: string,
) {
  const answer = await askText(title, "", detail !== undefined);
  if (!answer) return;
  try {
    const result = await vendorPort.send({ kind, detail: detail ?? answer });
    toast(
      result === "sent"
        ? "Solicitud enviada a Galeeuz."
        : "Solicitud registrada en este equipo. Todavía no se envía a Galeeuz.",
    );
  } catch (error) {
    toast(errorMessage(error));
  }
}
