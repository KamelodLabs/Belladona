import { Check, ChevronsUpDown } from "lucide-react";
import { initials, Menu } from "@/shared/ui";
import { errorMessage, useLoad } from "@/shared/use-load";
import type { Membership } from "../../contracts";
import { auth } from "../access";
import { toast, useApp } from "./store";

/** The firm mark and name; it opens the switcher. */
export function WorkspaceSwitcher() {
  const { p } = useApp();
  const { data, error, retry } = useLoad(auth.workspaces);
  const firms = data?.items ?? [];
  const inside = (
    <>
      <span className="appMark" aria-hidden="true">
        {initials(p.firm)}
      </span>
      <b title={p.firm}>{p.firm}</b>
    </>
  );
  const current = data?.current ?? "";
  const change = async (id: string) => {
    try {
      await auth.switchWorkspace(id);
    } catch (failed) {
      return toast(errorMessage(failed));
    }
    // A full load on purpose: no cache of the previous firm may survive.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/");
  };
  return (
    <Menu
      label="Cambiar de despacho"
      trigger={(props) => (
        <button type="button" className="appFirm" {...props}>
          {inside}
          <ChevronsUpDown aria-hidden="true" />
        </button>
      )}
    >
      <p role="presentation">Tus despachos · {p.email}</p>
      {!data && <p role="presentation">{error ?? "Cargando…"}</p>}
      {error && (
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="appFirmRow"
          onClick={retry}
        >
          Reintentar
        </button>
      )}
      {(!data
        ? []
        : firms.length
          ? firms
          : [{ id: current, name: p.firm, job: p.title }]
      ).map((firm: Membership) => (
        <button
          key={firm.id}
          type="button"
          role="menuitemradio"
          aria-checked={firm.id === current}
          tabIndex={-1}
          className="appFirmRow"
          onClick={() => {
            if (firm.id !== current) void change(firm.id);
          }}
        >
          <span>
            <b>{firm.name}</b>
            <small>
              {firm.pending
                ? `${firm.job} · ${firm.pending} avisos pendientes`
                : firm.job}
            </small>
          </span>
          {firm.id === current && <Check aria-hidden="true" />}
        </button>
      ))}
      <p role="presentation">
        Cada despacho tiene sus propios expedientes, plan y límite de uso. Nada
        pasa de uno a otro.
      </p>
    </Menu>
  );
}
