import { Gauge, LogOut, Settings } from "lucide-react";
import { Avatar, Menu, MenuItem } from "@/shared/ui";
import { go, useApp } from "./store";

export function AccountMenu() {
  const { p } = useApp();
  const job = [p.title, p.area].filter(Boolean).join(" · ") || p.role;
  const plan = p.plan ? `Plan ${p.plan} · ${p.firm}` : p.firm;
  return (
    <Menu
      label="Cuenta"
      trigger={(props) => (
        <button type="button" className="appAccount" {...props}>
          <Avatar name={p.name} large decorative />
          <span>
            <b title={p.name}>{p.name}</b>
            <small>{job}</small>
          </span>
          <Settings aria-hidden="true" />
        </button>
      )}
    >
      <div className="appIdentity" role="presentation">
        <b>{p.name}</b>
        <small>{plan}</small>
      </div>
      <MenuItem icon={Gauge} onClick={() => go("/firm/settings/usage")}>
        Plan y uso
      </MenuItem>
      <MenuItem icon={Settings} onClick={() => go("/firm/settings/profile")}>
        Ajustes
      </MenuItem>
      <MenuItem icon={LogOut} onClick={() => go("/login")}>
        Cerrar sesión
      </MenuItem>
    </Menu>
  );
}
