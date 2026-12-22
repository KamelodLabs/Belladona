import { Check, ChevronsUpDown } from "lucide-react";
import { initials, Menu } from "@/shared/ui";
import { useApp } from "./store";
import { currentWorkspace, memberships, switchWorkspace } from "./workspaces";

/** The firm mark and name; with more than one firm it opens the switcher. */
export function WorkspaceSwitcher() {
  const { p } = useApp();
  const firms = memberships();
  const inside = (
    <>
      <span className="appMark" aria-hidden="true">
        {initials(p.firm)}
      </span>
      <b title={p.firm}>{p.firm}</b>
    </>
  );
  if (firms.length < 2) return <div className="appFirm">{inside}</div>;
  const current = currentWorkspace();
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
      {firms.map((firm) => (
        <button
          key={firm.id}
          type="button"
          role="menuitemradio"
          aria-checked={firm.id === current}
          tabIndex={-1}
          className="appFirmRow"
          onClick={() => {
            if (firm.id === current) return;
            switchWorkspace(firm.id);
            // A full load on purpose: no cache of the previous firm may survive.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.assign("/");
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
