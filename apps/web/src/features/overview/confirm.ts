import type { ConfirmationCommand } from "../../contracts";
import { errorMessage } from "@/shared/use-load";
import { confirmationPort } from "../agent/port";
import { decide, toast } from "./store";

/** Resolves once the decision is stored, or with nothing when it was refused. */
export async function confirmAction(command: ConfirmationCommand) {
  try {
    return await decide("confirmation:" + JSON.stringify(command), () =>
      confirmationPort.send(command),
    );
  } catch (error) {
    toast(errorMessage(error));
  }
}
