import {
  ArrowLeftRight,
  Briefcase,
  Check,
  CreditCard,
  Ellipsis,
  Lock,
  Minus,
  Send,
  UserMinus,
} from "lucide-react";
import { useState } from "react";
import type { FirmMember, Role } from "../../contracts";
import {
  Avatar,
  Banner,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Modal,
  SelectField,
  SidePanel,
  TextField,
} from "@/shared/ui";
import { actions, emailDomain, roleAuthority, roleLabel, roles } from "./model";
import type { Firm } from "./use-firm";
import { Grid, Note, shortDay } from "./ui";

const roleNames: [Role, string][] = [
  ["admin", "Administrador"],
  ["member", "Miembro"],
  ["restricted", "Restringido"],
];

function Invite({ firm }: { firm: Firm }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");
  const domain = emailDomain(email.trim());
  const external = !!domain && domain !== firm.data.domain;
  return (
    <form
      className="fm-invite"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (await firm.act({ type: "invite", email, role })) setEmail("");
      }}
    >
      <TextField
        label="Invitar por correo"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={"nombre@" + (firm.data.domain ?? "despacho.mx")}
        help={external ? `${domain} queda marcado como Externo.` : undefined}
      />
      <SelectField
        label="Rol"
        value={role}
        onChange={(e) => setRole(e.target.value as Role)}
        options={roleNames.filter(([r]) => !(external && r === "admin"))}
      />
      <Button type="submit" variant="primary">
        Enviar invitación
      </Button>
    </form>
  );
}

export function Approvals() {
  const marks = {
    confirm: [Check, "Confirma"],
    ask: [Send, "Pide aprobación"],
    none: [Minus, "No puede"],
  } as const;
  return (
    <section className="fm-approvals">
      <h2>Aprobaciones</h2>
      <Note>
        Quién puede confirmar cada acción. Quien solo puede pedirla envía la
        solicitud a la Bandeja de quien aprueba.
      </Note>
      <Grid
        label="Aprobaciones"
        rows={[...actions]}
        keyOf={([key]) => key}
        columns={[
          ["Acción", ([, label]) => label],
          ...roles.map(
            (
              role,
              i,
            ): [string, (a: (typeof actions)[number]) => React.ReactNode] => [
              roleNames[i]![1],
              ([key]) => {
                const authority = roleAuthority(role, key);
                const [Icon, text] = marks[authority];
                return (
                  <span className="fm-may" data-may={authority}>
                    <Icon aria-hidden="true" />
                    {key === "buy" && authority === "confirm"
                      ? "Con facturación"
                      : text}
                  </span>
                );
              },
            ],
          ),
        ]}
      />
      <Note>
        Hay un solo propietario. El propietario y quienes tienen el permiso de
        administrador de facturación compran restablecimientos; los demás los
        piden. Una persona marcada como Externo nunca confirma envíos fuera del
        despacho, no aprueba, no publica playbooks ni compra restablecimientos,
        sea cual sea su rol.
      </Note>
    </section>
  );
}

function Person({
  firm,
  m,
  close,
}: {
  firm: Firm;
  m: FirmMember;
  close: () => void;
}) {
  // Nobody edits themself or the owner; `run` refuses it too.
  const locked =
    !firm.admin || m.id === firm.me?.id || m.id === firm.data.ownerId;
  return (
    <SidePanel
      title={
        <span className="fm-who">
          <Avatar name={m.name || m.email} decorative />
          <span>
            {m.name || m.email}
            <small>
              {[m.title, roleLabel(firm.data, m)].filter(Boolean).join(" · ")}
            </small>
          </span>
        </span>
      }
      onClose={close}
    >
      <SelectField
        label="Rol"
        value={m.role}
        disabled={locked}
        onChange={(e) =>
          firm.act({ type: "role", id: m.id, role: e.target.value as Role })
        }
        options={roleNames.filter(([r]) => !(m.external && r === "admin"))}
      />
      <SelectField
        label="Tope de uso (del límite semanal)"
        value={String(m.ceiling)}
        disabled={locked}
        onChange={(e) =>
          firm.act({
            type: "ceiling",
            id: m.id,
            ceiling: Number(e.target.value),
          })
        }
        options={[...new Set([10, 25, 40, 50, 75, 100, m.ceiling])]
          .sort((a, b) => a - b)
          .map((n): [string, string] => [String(n), n + " %"])}
      />
      {m.barriers.length > 0 && (
        <section className="fm-list">
          <h3>No puede ver · barrera de confidencialidad</h3>
          {m.barriers.map((b) => (
            <div key={b.matter}>
              <Lock aria-hidden="true" data-tone="problem" />
              <span>
                <b>{b.matter}</b>
                <small>
                  {b.reason} · desde {shortDay(b.since)}
                </small>
              </span>
              <Button
                variant="link"
                disabled={locked}
                onClick={() =>
                  firm.act({ type: "unbar", id: m.id, matter: b.matter })
                }
              >
                Quitar barrera
              </Button>
            </div>
          ))}
        </section>
      )}
      <section className="fm-list">
        <h3>Con acceso · {m.access.length} expedientes</h3>
        {m.access.map((a) => (
          <div key={a.matter}>
            <Briefcase aria-hidden="true" />
            <span>
              <b>{a.matter}</b>
              <small>{a.write ? "Lectura y edición" : "Solo lectura"}</small>
            </span>
            <Button
              variant="link"
              disabled={locked}
              onClick={() =>
                firm.act({ type: "revoke", id: m.id, matter: a.matter })
              }
            >
              Quitar
            </Button>
          </div>
        ))}
      </section>
      <Note>
        Lo que no puede ver no aparece en búsquedas ni en las respuestas del
        agente.
      </Note>
    </SidePanel>
  );
}

function Transfer({
  firm,
  to,
  close,
}: {
  firm: Firm;
  to: FirmMember;
  close: () => void;
}) {
  const [typed, type] = useState("");
  return (
    <Modal title={"Transferir la propiedad a " + to.name} exit={close}>
      <p>
        {to.name} será el propietario del despacho. Tú quedarás como
        administrador con permiso de facturación.
      </p>
      <Note>
        El plan, la tarjeta, los expedientes y los documentos no cambian. Solo
        el nuevo propietario puede devolver la propiedad.
      </Note>
      <TextField
        label="Escribe el nombre del despacho para confirmar"
        value={typed}
        onChange={(e) => type(e.target.value)}
        autoComplete="off"
      />
      <div className="fm-foot">
        <Button variant="ghost" onClick={close}>
          Cancelar
        </Button>
        <Button
          variant="primary"
          disabled={typed !== firm.data.name}
          onClick={async () => {
            if (
              await firm.act({ type: "transfer", to: to.id, typedName: typed })
            )
              close();
          }}
        >
          Transferir propiedad
        </Button>
      </div>
    </Modal>
  );
}

export function Team({ firm, id }: { firm: Firm; id?: string }) {
  const { data, admin } = firm;
  const [open, setOpen] = useState(id);
  const [moving, move] = useState<FirmMember>();
  const [removing, remove] = useState<FirmMember>();
  const person = data.members.find((m) => m.id === open);
  return (
    <div className="fm-team">
      {admin ? (
        <Invite firm={firm} />
      ) : (
        <Banner icon={Lock}>
          Solo lectura. Un administrador invita personas, cambia roles y define
          quién aprueba.
        </Banner>
      )}
      <Note>
        Miembros ilimitados. Invitar no cambia el precio. Quien invita elige el
        rol.{" "}
        {data.domain &&
          `Un correo fuera de ${data.domain} queda marcado como Externo. `}
        El tope es la parte máxima del límite semanal que puede usar cada
        persona.
      </Note>
      <Grid
        label="Equipo"
        rows={data.members}
        keyOf={(m) => m.id}
        selected={person?.id}
        columns={[
          [
            "Persona",
            (m) => (
              <span className="fm-person">
                <Avatar name={m.name || m.email} decorative />
                <span>
                  {admin ? (
                    <button type="button" onClick={() => setOpen(m.id)}>
                      {m.name || m.email}
                    </button>
                  ) : (
                    <b>{m.name || m.email}</b>
                  )}
                  <small>{m.email}</small>
                </span>
              </span>
            ),
          ],
          [
            "Rol",
            (m) => (
              <>
                {roleLabel(data, m)}
                {m.external && <span className="fm-external">Externo</span>}
                {m.billing && m.id !== data.ownerId && (
                  <small>Administrador de facturación</small>
                )}
              </>
            ),
          ],
          ["Tope de uso", (m) => m.ceiling + " %"],
          ["Expedientes", (m) => m.matters],
          ["Último acceso", (m) => m.lastSeen || "Pendiente"],
          [
            "",
            (m) =>
              admin && (
                <Menu
                  label={"Acciones de " + (m.name || m.email)}
                  align="end"
                  trigger={(props) => (
                    <IconButton
                      {...props}
                      label={"Acciones de " + (m.name || m.email)}
                      icon={Ellipsis}
                      size="compact"
                    />
                  )}
                >
                  {firm.buyer &&
                    m.role === "admin" &&
                    !m.external &&
                    m.id !== data.ownerId &&
                    m.id !== firm.me?.id && (
                      <MenuItem
                        icon={CreditCard}
                        onClick={() =>
                          firm.act({
                            type: "billing",
                            id: m.id,
                            on: !m.billing,
                          })
                        }
                      >
                        {m.billing ? "Quitar facturación" : "Dar facturación"}
                      </MenuItem>
                    )}
                  {firm.owner && !m.external && m.id !== firm.me?.id && (
                    <MenuItem icon={ArrowLeftRight} onClick={() => move(m)}>
                      Transferir propiedad
                    </MenuItem>
                  )}
                  <MenuItem icon={Lock} onClick={() => setOpen(m.id)}>
                    Barreras y accesos
                  </MenuItem>
                  {m.id !== data.ownerId && m.id !== firm.me?.id && (
                    <MenuItem
                      icon={UserMinus}
                      destructive
                      onClick={() => remove(m)}
                    >
                      Quitar del despacho
                    </MenuItem>
                  )}
                </Menu>
              ),
          ],
        ]}
      />
      {data.invitations.some((i) => i.state === "pending") && (
        <ul className="fm-pending" aria-label="Invitaciones pendientes">
          {data.invitations
            .filter((i) => i.state === "pending")
            .map((i) => (
              <li key={i.id}>
                {i.email} · {roleNames.find(([r]) => r === i.role)![1]}
                {i.external && <span className="fm-external">Externo</span>} ·
                vence el {shortDay(i.expires)}
              </li>
            ))}
        </ul>
      )}
      <Note>
        Restringido: solo ve los expedientes que se le asignan. Miembro: ve los
        del despacho salvo los que tengan barrera.
      </Note>
      <Approvals />
      {person && admin && (
        <Person firm={firm} m={person} close={() => setOpen(undefined)} />
      )}
      {moving && (
        <Transfer firm={firm} to={moving} close={() => move(undefined)} />
      )}
      {removing && (
        <Modal
          title={"Quitar a " + (removing.name || removing.email)}
          exit={() => remove(undefined)}
        >
          <p>Deja de entrar al despacho. Su trabajo se conserva.</p>
          <div className="fm-foot">
            <Button variant="ghost" onClick={() => remove(undefined)}>
              Cancelar
            </Button>
            <Button
              variant="destroy"
              onClick={async () => {
                if (await firm.act({ type: "remove", id: removing.id }))
                  remove(undefined);
              }}
            >
              Quitar del despacho
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
