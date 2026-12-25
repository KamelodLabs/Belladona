import { ChevronRight, Gauge, LogOut, Settings } from "lucide-react";
import { Avatar, initials, Menu, MenuItem } from "@/shared/ui";
import { errorMessage } from "@/shared/use-load";
import { auth } from "../access";
import { planOf, UsageMeter, useUsage } from "../usage";
import { apiBase } from "./config";
import { go, toast, useApp } from "./store";

export function AccountMenu({
  compact,
}: {
  /** The rail and the phone header show the initials alone. */
  compact?: boolean;
}) {
  const { p } = useApp();
  const job = p.guest
    ? "Invitado · solo lectura"
    : [p.title, p.area].filter(Boolean).join(" · ") || p.role;
  const { data } = useUsage();
  const name = !p.guest && data && planOf(data.planId)?.name;
  // The narrow menu has no room for the firm's legal form.
  const plan = name
    ? `Plan ${name} · ${p.firm.replace(/ Abogados$/, "")}`
    : p.firm;
  return (
    <Menu
      label="Cuenta"
      trigger={(props) =>
        compact ? (
          <button
            type="button"
            className="appAccountMark"
            // The initials it shows are part of its name.
            aria-label={`${initials(p.name)} · ${p.name}`}
            title={p.name}
            {...props}
          >
            <Avatar name={p.name} large decorative />
          </button>
        ) : (
          <button type="button" className="appAccount" {...props}>
            <Avatar name={p.name} large decorative />
            <span>
              <b title={p.name}>{p.name}</b>
              <small>{job}</small>
            </span>
            {!p.guest && <Settings aria-hidden="true" />}
          </button>
        )
      }
    >
      <div className="appIdentity" role="presentation">
        <Avatar name={p.name} large decorative />
        <b>{p.name}</b>
        <small>{plan}</small>
      </div>
      {!p.guest && (
        <>
          <UsageMeter />
          <MenuItem icon={Gauge} onClick={() => go("/firm/settings/plan")}>
            Plan y uso
            <ChevronRight className="appSheetOnly" aria-hidden="true" />
          </MenuItem>
          <MenuItem
            icon={Settings}
            onClick={() => go("/firm/settings/profile")}
          >
            Ajustes
          </MenuItem>
        </>
      )}
      <MenuItem
        icon={LogOut}
        onClick={async () => {
          try {
            await auth.signOut();
          } catch (error) {
            return toast(errorMessage(error));
          }
          // A full load, so nothing of the session stays in memory.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          if (apiBase) location.assign("/login");
          else go("/login");
        }}
      >
        Cerrar sesión
      </MenuItem>
    </Menu>
  );
}
