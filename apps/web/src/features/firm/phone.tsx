/** Despacho on a phone: read only. */
import {
  BookOpen,
  ChevronRight,
  CreditCard,
  Gauge,
  Lock,
  User,
} from "lucide-react";
import Link from "next/link";
import { Banner } from "@/shared/ui";
import { Header } from "../overview/ui";
import { roleLabel } from "./model";
import type { Firm } from "./use-firm";

export function PhoneFirm({ firm }: { firm: Firm }) {
  const { data, outsider } = firm;
  return (
    <>
      <Header title="Despacho" />
      <Banner icon={Lock}>Para editar, abre Galeeuz en una computadora</Banner>
      <div className="fm-phone">
        {!outsider && (
          <>
            <h2>Playbooks</h2>
            {data.playbooks.slice(0, 2).map((b) => (
              <a key={b.id} href={"/firm/playbooks/" + b.id}>
                <BookOpen aria-hidden="true" />
                <span>
                  <b>{b.name}</b>
                  <small>
                    {b.rules.length} reglas
                    {b.version > 1 && ` · v${b.version}`}
                  </small>
                </span>
                <ChevronRight aria-hidden="true" />
              </a>
            ))}
            <h2>Equipo</h2>
            {data.members.slice(0, 3).map((m) => (
              <Link key={m.id} href="/firm/team">
                <span>
                  <b>{m.name || m.email}</b>
                  <small>
                    {[
                      m.title,
                      m.billing && m.id !== data.ownerId
                        ? "Administrador de facturación"
                        : roleLabel(data, m),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                <ChevronRight aria-hidden="true" />
              </Link>
            ))}
          </>
        )}
        <h2>Ajustes</h2>
        {(
          [
            ["profile", "Perfil", User],
            ["plan", "Plan", CreditCard],
            ["usage", "Uso", Gauge],
          ] as const
        )
          .filter(([key]) => !outsider || key === "profile")
          .map(([key, label, Icon]) => (
            <a key={key} href={"/firm/settings/" + key}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight aria-hidden="true" />
            </a>
          ))}
      </div>
    </>
  );
}
