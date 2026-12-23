"use client";

import {
  Briefcase,
  Building2,
  Calendar,
  Columns2,
  Download,
  Ellipsis,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Share,
  Trash2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  Avatar,
  AvatarGroup,
  Banner,
  Breadcrumb,
  Button,
  Checkbox,
  CollapsedRail,
  CounterTile,
  DialogFrame,
  DocumentStatus,
  EmptyState,
  FieldRows,
  FilterChip,
  IconButton,
  KeyHint,
  MatterHeader,
  MenuItem,
  MobileHeader,
  Modal,
  NavItem,
  ProgressBar,
  Radio,
  SearchField,
  SegmentedControl,
  SelectField,
  SidePanel,
  SkeletonRows,
  StatusChip,
  Stepper,
  Switch,
  TabBar,
  Tabs,
  Tag,
  TextField,
  Toast,
  ToastCard,
} from "@/shared/ui";
import { CellStates } from "./cell-states";
import { CitationChip, MachineChecks, SourcePopover } from "../verification";
import type { Citation } from "../../contracts";
import "../../../../../design-system/belladona/lab.css";

/**
 * Development only: every primitive in every state, laid out like the frames
 * of page `00 Fundamentos`, so both can be compared side by side.
 */
function Frame({
  id,
  width,
  title,
  gap = 16,
  children,
}: {
  id: string;
  width: number;
  title: string;
  gap?: 16 | 20 | 24;
  children: ReactNode;
}) {
  return (
    <section
      className="lab-frame"
      id={id}
      data-gap={gap}
      style={{ inlineSize: width, gap }}
    >
      <h2>{title}</h2>
      {children}
    </section>
  );
}
const Note = ({ children }: { children: ReactNode }) => (
  <p className="lab-note">{children}</p>
);
const Row = ({
  children,
  gap = 16,
  align = "flex-start",
}: {
  children: ReactNode;
  gap?: number;
  align?: "flex-start" | "center" | "flex-end";
}) => (
  <div className="lab-row" style={{ columnGap: gap, alignItems: align }}>
    {children}
  </div>
);
const Cell = ({
  label,
  width,
  children,
}: {
  label?: string;
  width?: number;
  children: ReactNode;
}) => (
  <div className="lab-cell" style={{ inlineSize: width }}>
    {label && <span>{label}</span>}
    {children}
  </div>
);
/** The frames give a focused control the 4px its ring takes. */
const Ring = ({ children }: { children: ReactNode }) => (
  <span className="lab-ring">{children}</span>
);

const variants = [
  ["primary", "Primary", "Confirmar"],
  ["secondary", "Secondary", "Exportar"],
  ["ghost", "Ghost", "Cancelar"],
  ["danger", "Danger", "Eliminar"],
] as const;
const noop = () => {};

function Controls() {
  return (
    <Frame id="lyfxr" width={960} title="Botones y campos" gap={24}>
      <Note>
        BOTONES · normal, hover, deshabilitado, 28 compacto, con icono, foco
        (anillo 2 px accent, separación 2 px)
      </Note>
      {variants.map(([variant, , text]) => (
        <Row key={variant} align="center">
          <Button variant={variant}>{text}</Button>
          <Button variant={variant} data-state="hover">
            {text}
          </Button>
          <Button variant={variant} disabled>
            {text}
          </Button>
          <Button variant={variant} size="compact">
            {text}
          </Button>
          <Button variant={variant} icon={Plus}>
            {text}
          </Button>
          {variant === "primary" && (
            <Ring>
              <Button variant={variant} data-state="focus">
                {text}
              </Button>
            </Ring>
          )}
        </Row>
      ))}
      <Note>ICON BUTTON · normal, hover, compacto 28</Note>
      <Row align="center">
        <IconButton label="Más" icon={Ellipsis} />
        <IconButton label="Más" icon={Ellipsis} data-state="hover" />
        <IconButton label="Más" icon={Ellipsis} size="compact" />
      </Row>
      <Note>CAMPOS · texto, select, búsqueda, foco, error, solo lectura</Note>
      <Row>
        <Cell width={240}>
          <TextField
            label="Nombre del expediente"
            defaultValue="Arrendamiento Plaza Reforma"
          />
        </Cell>
        <Cell width={240}>
          <SelectField label="Materia" options={["Mercantil", "Familiar"]} />
        </Cell>
        <Cell width={240}>
          <SearchField label="Buscar documentos" value="" set={noop} />
        </Cell>
      </Row>
      <Row>
        <Cell width={240}>
          <TextField
            label="Nombre del expediente"
            defaultValue="Arrendamiento Plaza Re"
            state="focus"
          />
        </Cell>
        <Cell width={240}>
          <TextField
            label="Correo del cliente"
            defaultValue="rmendoza@grupo"
            error="Falta el dominio del correo."
          />
        </Cell>
        <Cell width={240}>
          <TextField
            label="Folio (solo lectura)"
            defaultValue="EXP-2026-0148"
            readOnly
          />
        </Cell>
      </Row>
    </Frame>
  );
}

function ButtonStates() {
  return (
    <Frame id="i3sELd" width={1200} title="Estados de botones">
      <p className="lab-text">
        Foco visible: anillo accent de 2 px con 2 px de separación (no ocupa
        espacio en producto). Presionado: escala 0.97 durante 120 ms. Cargando:
        el spinner sustituye al icono y el ancho no cambia.
      </p>
      {variants.map(([variant, name, text]) => (
        <Row key={variant} gap={20} align="flex-end">
          <Cell width={128} label={name + " · normal"}>
            <Button variant={variant}>{text}</Button>
          </Cell>
          <Cell width={128} label="hover">
            <Button variant={variant} data-state="hover">
              {text}
            </Button>
          </Cell>
          <Cell width={128} label="presionado">
            <Button variant={variant} data-state="pressed">
              {text}
            </Button>
          </Cell>
          <Cell width={128} label="deshabilitado">
            <Button variant={variant} disabled>
              {text}
            </Button>
          </Cell>
          <Cell width={128} label="foco">
            <Ring>
              <Button variant={variant} data-state="focus">
                {text}
              </Button>
            </Ring>
          </Cell>
          <Cell width={128} label="cargando">
            <Button variant={variant} icon={Plus} loading>
              {text}
            </Button>
          </Cell>
          <Cell width={128} label="con icono">
            <Button variant={variant} icon={Plus}>
              {text}
            </Button>
          </Cell>
        </Row>
      ))}
      <Note>ICON BUTTON</Note>
      <Row gap={20} align="flex-end">
        {(
          [
            ["normal", {}],
            ["hover", { "data-state": "hover" }],
            ["presionado", { "data-state": "pressed" }],
            ["deshabilitado", { disabled: true }],
            ["foco", { "data-state": "focus" }],
            ["cargando", { loading: true }],
          ] as const
        ).map(([label, props]) => (
          <Cell key={label} width={128} label={label}>
            {label === "foco" ? (
              <Ring>
                <IconButton label="Más" icon={Ellipsis} {...props} />
              </Ring>
            ) : (
              <IconButton label="Más" icon={Ellipsis} {...props} />
            )}
          </Cell>
        ))}
      </Row>
      <Note>
        CARGANDO SIN ICONO · el spinner sustituye a la etiqueta, el ancho no
        cambia (la etiqueta se conserva como aria-label)
      </Note>
      <Row gap={48} align="center">
        {variants.map(([variant, , text]) => (
          <Button key={variant} variant={variant} loading>
            {text}
          </Button>
        ))}
      </Row>
    </Frame>
  );
}

const field = "Nombre del expediente";
const value = "Arrendamiento Plaza Reforma";
const Box = ({ label, children }: { label: string; children: ReactNode }) => (
  <Cell width={240} label={label}>
    {children}
  </Cell>
);

function FieldStates() {
  return (
    <Frame id="cOen5" width={1400} title="Estados de campos y selección">
      <Row gap={24}>
        <Box label="vacío (default)">
          <TextField label={field} placeholder={field} />
        </Box>
        <Box label="hover">
          <TextField label={field} defaultValue={value} state="hover" />
        </Box>
        <Box label="foco">
          <TextField label={field} defaultValue={value} state="focus" />
        </Box>
        <Box label="con valor (base)">
          <TextField label={field} defaultValue={value} />
        </Box>
      </Row>
      <Row gap={24}>
        <Box label="error con mensaje">
          <TextField
            label={field}
            placeholder={field}
            error="Escribe un nombre para el expediente."
          />
        </Box>
        <Box label="deshabilitado">
          <TextField label={field} defaultValue={value} disabled />
        </Box>
        <Box label="solo lectura">
          <TextField label={field} defaultValue={value} readOnly />
        </Box>
      </Row>
      <Row gap={24}>
        {(["", "hover", "focus", "value"] as const).map((state) => (
          <Box
            key={state}
            label={
              {
                "": "vacío (default)",
                hover: "hover",
                focus: "foco",
                value: "con valor (base)",
              }[state]
            }
          >
            <SelectField
              label="Materia"
              options={[["", "Elige una materia"], "Mercantil"]}
              defaultValue={state ? "Mercantil" : ""}
              state={state === "value" || !state ? undefined : state}
            />
          </Box>
        ))}
      </Row>
      <Row gap={24}>
        <Box label="error con mensaje">
          <SelectField
            label="Materia"
            options={[["", "Elige una materia"]]}
            error="Elige una materia."
          />
        </Box>
        <Box label="deshabilitado">
          <SelectField label="Materia" options={["Mercantil"]} disabled />
        </Box>
        <Box label="solo lectura">
          <SelectField
            label="Materia"
            options={["Mercantil"]}
            defaultValue="Mercantil"
            readOnly
          />
        </Box>
      </Row>
      <Row gap={24}>
        <Box label="búsqueda · normal">
          <SearchField label="Buscar documentos" value="" set={noop} />
        </Box>
        <Box label="hover">
          <SearchField
            label="Buscar documentos"
            value=""
            set={noop}
            state="hover"
          />
        </Box>
        <Box label="foco">
          <SearchField
            label="Buscar documentos"
            value="arrend"
            set={noop}
            state="focus"
          />
        </Box>
        <Box label="con texto y limpiar">
          <SearchField
            label="Buscar documentos"
            value="arrendamiento"
            set={noop}
          />
        </Box>
        <Box label="deshabilitado">
          <SearchField label="Buscar documentos" value="" set={noop} disabled />
        </Box>
      </Row>
      <Note>CHECKBOX · RADIO · SWITCH</Note>
      <Row gap={24}>
        <Cell label="radio vacío">
          <Radio label="radio vacío" hideLabel />
        </Cell>
        <Cell label="radio elegido">
          <Radio label="radio elegido" hideLabel defaultChecked />
        </Cell>
        <Cell label="switch apagado">
          <Switch label="switch apagado" hideLabel />
        </Cell>
        <Cell label="switch encendido">
          <Switch label="switch encendido" hideLabel defaultChecked />
        </Cell>
      </Row>
      <Row gap={24}>
        <Cell label="checkbox hover">
          <Checkbox label="hover" hideLabel state="hover" />
        </Cell>
        <Cell label="marcado hover">
          <Checkbox label="marcado" hideLabel state="hover" defaultChecked />
        </Cell>
        <Cell label="checkbox foco">
          <Ring>
            <Checkbox label="foco" hideLabel state="focus" />
          </Ring>
        </Cell>
        <Cell label="vacío deshabilitado">
          <Checkbox label="vacío" hideLabel disabled />
        </Cell>
        <Cell label="marcado deshabilitado">
          <Checkbox label="marcado" hideLabel disabled defaultChecked />
        </Cell>
      </Row>
      <Row gap={24}>
        <Cell label="radio hover">
          <Radio label="hover" hideLabel state="hover" />
        </Cell>
        <Cell label="radio foco">
          <Ring>
            <Radio label="foco" hideLabel state="focus" />
          </Ring>
        </Cell>
        <Cell label="radio deshabilitado">
          <Radio label="vacío" hideLabel disabled />
        </Cell>
        <Cell label="elegido deshabilitado">
          <Radio label="elegido" hideLabel disabled defaultChecked />
        </Cell>
        <Cell label="switch hover">
          <Switch label="hover" hideLabel state="hover" defaultChecked />
        </Cell>
        <Cell label="switch foco">
          <Ring>
            <Switch label="foco" hideLabel state="focus" />
          </Ring>
        </Cell>
        <Cell label="switch deshabilitado">
          <Switch label="apagado" hideLabel disabled />
        </Cell>
        <Cell label="encendido deshabilitado">
          <Switch label="encendido" hideLabel disabled defaultChecked />
        </Cell>
      </Row>
    </Frame>
  );
}

const tabNames = ["Resumen", "Documentos", "Trabajo", "Agenda", "Actividad"];
function DemoTabs({ label }: { label: string }) {
  const [at, set] = useState("Resumen");
  return (
    <Tabs as="div" label={label}>
      {tabNames.map((name) => (
        <button
          key={name}
          type="button"
          aria-selected={name === at}
          role="tab"
          onClick={() => set(name)}
        >
          {name}
        </button>
      ))}
    </Tabs>
  );
}
function Segments({
  options,
  selected,
  states,
}: {
  options: string[];
  selected: string;
  states?: Record<string, "hover" | "focus">;
}) {
  const [at, set] = useState(selected);
  return (
    <SegmentedControl
      label="Vista"
      value={at}
      onChange={set}
      states={states}
      options={options.map((name) => [name, name])}
    />
  );
}
const menu = (
  <div className="ui-menu" role="menu" aria-label="Acciones">
    <MenuItem icon={Pencil} shortcut="F2">
      Renombrar
    </MenuItem>
    <MenuItem icon={Columns2}>Comparar versiones</MenuItem>
    <MenuItem icon={Download}>Descargar</MenuItem>
    <MenuItem icon={Trash2} shortcut="Supr" destructive>
      Eliminar
    </MenuItem>
  </div>
);

function Selection() {
  return (
    <Frame
      id="PQDUo"
      width={960}
      title="Pestañas, selección y capas flotantes"
      gap={24}
    >
      <Note>TABS</Note>
      <DemoTabs label="Secciones" />
      <div className="lab-bare">
        <Tabs as="div" label="Ejemplo">
          <button type="button" role="tab" aria-selected="true">
            Resumen
          </button>
          <button type="button">Resumen</button>
        </Tabs>
      </div>
      <Note>SEGMENTED CONTROL</Note>
      <Row>
        <Segments options={["Lista", "Semana", "Mes"]} selected="Lista" />
      </Row>
      <Row>
        <Segments options={["Lista", "Semana", "Mes"]} selected="Semana" />
      </Row>
      <p className="lab-text">
        El segmento elegido lleva fondo elevado, sombra y texto 600; el resto
        queda transparente en ink-2.
      </p>
      <Note>CHECKBOX · vacío, marcado, indeterminado, deshabilitado</Note>
      <Row gap={24}>
        <Checkbox label="vacío" hideLabel />
        <Checkbox label="marcado" hideLabel defaultChecked />
        <Checkbox label="indeterminado" hideLabel mixed />
        <Checkbox label="deshabilitado" hideLabel disabled defaultChecked />
      </Row>
      <Note>MENÚ, TOOLTIP, TOAST</Note>
      <div className="lab-floating">
        {menu}
        <span className="ui-tooltip lab-still">Copiar cita con página</span>
        <Cell width={400}>
          <ToastCard
            tone="success"
            action={{ label: "Deshacer", run: noop }}
            onClose={noop}
          >
            Cambio guardado en la versión 4
          </ToastCard>
        </Cell>
      </div>
      <Row>
        <Cell width={224}>
          <MenuItem icon={Pencil} shortcut="F2">
            Renombrar
          </MenuItem>
        </Cell>
        <Cell width={224}>
          <MenuItem icon={Pencil} shortcut="F2" state="hover">
            Fila en hover
          </MenuItem>
        </Cell>
      </Row>
    </Frame>
  );
}

const StaticSegment = ({
  checked = false,
  state,
}: {
  checked?: boolean;
  state?: "hover" | "focus";
}) => (
  <label className="ui-segment" data-state={state}>
    <input
      type="radio"
      className="visually-hidden"
      checked={checked}
      readOnly
    />
    Semana
  </label>
);
const destinations = [
  { href: "#agente", label: "Agente", icon: MessageCircle },
  { href: "#expedientes", label: "Expedientes", icon: Briefcase },
  { href: "#documentos", label: "Documentos", icon: FileText },
  { href: "#agenda", label: "Agenda", icon: Calendar },
  { href: "#despacho", label: "Despacho", icon: Building2 },
];

function NavigationStates() {
  return (
    <Frame
      id="uCFm7"
      width={1400}
      title="Estados de pestañas, segmentos, menús y navegación"
    >
      <Note>
        PESTAÑAS · variantes de estado; en Tabs/Navegable se elige con variant
        {' {state:"selected"}'}
      </Note>
      <div className="lab-bare">
        <Tabs as="div" label="Estados">
          <button type="button">Documentos</button>
          <button type="button" role="tab" aria-selected="true">
            Documentos
          </button>
          <button type="button" data-state="hover">
            Documentos
          </button>
          <button type="button" data-state="focus">
            Documentos
          </button>
        </Tabs>
      </div>
      <div style={{ inlineSize: 560 }}>
        <DemoTabs label="Expediente" />
      </div>
      <Note>
        SEGMENTOS · 2 y 3 opciones, cualquiera seleccionada (variant
        {' {state:"selected"}'})
      </Note>
      <div className="lab-segments">
        <StaticSegment />
        <StaticSegment checked />
        <StaticSegment state="hover" />
        <StaticSegment state="focus" />
      </div>
      <Row gap={24}>
        <Cell label="2 segmentos">
          <Segments options={["Lista", "Semana"]} selected="Lista" />
        </Cell>
        <Cell label="3 segmentos">
          <Segments options={["Lista", "Semana", "Mes"]} selected="Lista" />
        </Cell>
      </Row>
      <Note>NAVEGACIÓN LATERAL</Note>
      <Row gap={24}>
        {(
          [
            ["normal", {}],
            ["hover", { state: "hover" }],
            ["seleccionado", { current: true }],
            ["con pendientes", { count: 3 }],
            ["foco", { state: "focus" }],
          ] as const
        ).map(([label, props]) => (
          <Cell key={label} width={220} label={label}>
            <NavItem href="#expedientes" icon={Briefcase} {...props}>
              Expedientes
            </NavItem>
          </Cell>
        ))}
      </Row>
      <Note>ÍTEM DE MENÚ</Note>
      <Row gap={24}>
        {(
          [
            ["normal", { icon: Pencil }],
            ["hover", { icon: Pencil, state: "hover" }],
            ["seleccionado", { selection: "radio", checked: true }],
            ["deshabilitado", { icon: Pencil, disabled: true }],
            ["destructivo", { icon: Trash2, destructive: true }],
            [
              "destructivo hover",
              { icon: Trash2, destructive: true, state: "hover" },
            ],
          ] as const
        ).map(([label, props]) => {
          const gone = "destructive" in props;
          return (
            <Cell key={label} width={196} label={label}>
              <MenuItem {...props} shortcut={gone ? "Supr" : "F2"}>
                {gone ? "Eliminar" : "Renombrar"}
              </MenuItem>
            </Cell>
          );
        })}
      </Row>
    </Frame>
  );
}

function Primitives() {
  const [filter, set] = useState<string[]>([]);
  const [layer, open] = useState<"dialog" | "panel" | "sheet">();
  const [toast, notify] = useState("");
  return (
    <>
      <Frame id="xUxdo" width={1256} title="Primitivas compartidas" gap={20}>
        <Note>CHIP DE FILTRO · normal, activo con valor, abierto</Note>
        <Row gap={24}>
          <FilterChip
            label="Tipo"
            options={["Contrato", "Demanda"]}
            selected={filter}
            set={set}
          />
          <FilterChip
            label="Tipo"
            options={["Contrato"]}
            selected={["Contrato"]}
            set={noop}
          />
          <FilterChip
            label="Tipo"
            options={["Contrato"]}
            selected={[]}
            set={noop}
            state="open"
          />
        </Row>
        <Note>ESTADO DE DOCUMENTO</Note>
        <Row gap={24}>
          <DocumentStatus status="draft" />
          <DocumentStatus status="review" />
          <DocumentStatus status="final" />
          <DocumentStatus status="shared" />
        </Row>
        <Note>CABECERA DE EXPEDIENTE</Note>
        <MatterHeader
          title="Arrendamiento Plaza Reforma"
          tags={<Tag>Mercantil</Tag>}
          team={["Mariana Solís", "Fernanda Rueda", "Luis Campos"]}
          meta={[
            "Exp. 2026-0148",
            "Cliente: Grupo Altavista, S.A. de C.V.",
            "Contraparte: Inmobiliaria Reforma 222",
          ]}
          actions={
            <>
              <span className="lab-share">
                <StatusChip status="info" label="1 solicitud abierta" />
                <Button icon={Share}>Compartir</Button>
              </span>
              <Button variant="primary" icon={MessageCircle}>
                Preguntar al agente
              </Button>
              <IconButton label="Más" icon={Ellipsis} />
            </>
          }
          stepper={<Stepper stages={stages} current="Negociación" />}
          tabs={<DemoTabs label="Secciones del expediente" />}
        />
        <Note>MIGAS DE PAN</Note>
        <Breadcrumb
          items={[["Expedientes", "#"], ["Arrendamiento Plaza Reforma"]]}
        />
        <Note>AVISOS EN PÁGINA · información, advertencia, solo lectura</Note>
        <Banner action={{ label: "Abrir v4", run: noop }}>
          Hay una versión más reciente de este documento.
        </Banner>
        <Banner tone="warning" action={{ label: "Ampliar plazo", run: noop }}>
          El enlace del cliente vence mañana.
        </Banner>
        <Banner tone="readonly" action={{ label: "Pedir acceso", run: noop }}>
          Tienes acceso de Lector: puedes leer y preguntar, no editar ni
          compartir.
        </Banner>
        <Note>
          DIÁLOGO Y PANEL LATERAL · cabecera, cuerpo (reemplazable), pie
        </Note>
        <div className="lab-row lab-top">
          <div
            className="lab-dialog ui-dialog"
            role="group"
            aria-label="Muestra de diálogo"
          >
            <DialogFrame
              title="Exportar Addendum 2026"
              onClose={noop}
              footer={<Actions />}
            >
              <p className="lab-body">
                Contenido del cuerpo (se reemplaza por instancia).
              </p>
            </DialogFrame>
          </div>
          <div className="lab-panel ui-panel">
            <DialogFrame title="Versiones" onClose={noop} footer={<Actions />}>
              <p className="lab-body">
                Contenido del cuerpo (se reemplaza por instancia).
              </p>
            </DialogFrame>
          </div>
        </div>
        <Note>
          TECLA, PROGRESO, ETAPAS, FILA DE PROPIEDAD, GRUPO DE AVATARES
        </Note>
        <Row gap={24}>
          <KeyHint>Ctrl K</KeyHint>
          <Cell width={240}>
            <ProgressBar value={62.5} label="Subiendo" />
          </Cell>
          <Cell width={300}>
            <FieldRows rows={[["Cliente", "Grupo Altavista, S.A. de C.V."]]} />
          </Cell>
          <AvatarGroup
            names={["Mariana Solís", "Fernanda Rueda", "Luis Campos"]}
          />
        </Row>
        <Stepper stages={stages} current="Negociación" />
        <Note>MARCO: riel colapsado y móvil</Note>
        <Row gap={24}>
          <div className="lab-rail">
            <CollapsedRail
              firm="Ibarra Solís"
              user="Mariana Solís"
              items={destinations}
              current="#expedientes"
            />
          </div>
          <div style={{ inlineSize: 390 }}>
            <TabBar items={destinations} />
          </div>
          <div style={{ inlineSize: 390 }}>
            <MobileHeader
              title="Título"
              back={noop}
              pending={4}
              onInbox={noop}
            />
          </div>
        </Row>
      </Frame>
      <section className="lab-frame" id="layers" style={{ inlineSize: 1256 }}>
        <Note>CAPAS · abre y cierra cada una</Note>
        <Row>
          <Button onClick={() => open("dialog")}>Abrir diálogo</Button>
          <Button onClick={() => open("panel")}>Abrir panel</Button>
          <Button onClick={() => notify("Cambio guardado en la versión 4")}>
            Mostrar aviso
          </Button>
        </Row>
        {layer === "dialog" && (
          <Modal title="Exportar Addendum 2026" exit={() => open(undefined)}>
            <form className="stack" onSubmit={(e) => e.preventDefault()}>
              <TextField label="Nombre del archivo" />
              <div className="end">
                <Button variant="ghost" onClick={() => open(undefined)}>
                  Cancelar
                </Button>
                <Button variant="primary" type="submit">
                  Guardar
                </Button>
              </div>
            </form>
          </Modal>
        )}
        {layer === "panel" && (
          <div className="lab-docked">
            <SidePanel title="Versiones" onClose={() => open(undefined)}>
              <FilterChip
                label="Tipo"
                options={["Contrato"]}
                selected={[]}
                set={noop}
              />
            </SidePanel>
          </div>
        )}
        <Toast text={toast} tone="success" onClose={() => notify("")} />
      </section>
    </>
  );
}
const stages = [
  "Apertura",
  "Revisión contractual",
  "Negociación",
  "Firma",
  "Cierre",
];
const Actions = () => (
  <>
    <Button variant="ghost">Cancelar</Button>
    <Button variant="primary">Guardar</Button>
  </>
);

function Verification() {
  const [at, set] = useState("review");
  return (
    <Frame
      id="hlAsn"
      width={960}
      title="Verificación, citas y fuentes"
      gap={24}
    >
      <Note>CHIPS DE ESTADO</Note>
      <Row gap={12}>
        <StatusChip status="unverified" />
        <StatusChip status="verified" />
        <StatusChip status="review" />
        <StatusChip status="issue" />
        <StatusChip status="info" label="En revisión" />
      </Row>
      <Note>
        CONTADORES DE VERIFICACIÓN · filtran la lista; el seleccionado lleva
        borde
      </Note>
      <Row gap={12}>
        {(
          [
            ["unverified", 12],
            ["verified", 31],
            ["review", 4],
            ["issue", 2],
          ] as const
        ).map(([status, count]) => (
          <CounterTile
            key={status}
            status={status}
            count={count}
            pressed={at === status}
            onClick={() => set(at === status ? "" : status)}
          />
        ))}
      </Row>
      <Note>CITA · chip numerado: normal, activo, con problema</Note>
      <Row gap={16}>
        {[1, 2, 3].map((number) => (
          <CitationChip
            key={number}
            citation={{
              ...sample,
              number,
              location: number === 3 ? "not_located" : "located",
            }}
            source={sampleSource}
            total={5}
            active={number === 2}
            open={noop}
          />
        ))}
      </Row>
      <Note>POPOVER DE FUENTE</Note>
      <div className="sourcePopover lab-popover" data-plain>
        <SourcePopover
          citation={sample}
          name={sampleSource.name}
          text={sampleSource.text}
          version={1}
          total={5}
          onOpen={noop}
          checks={false}
        />
      </div>
    </Frame>
  );
}

const passed = { result: "passed" } as const;
const sample: Citation = {
  id: "c2",
  number: 2,
  source: {
    type: "document",
    docId: "d",
    version: 1,
    page: 7,
    clause: "Cláusula Décima Segunda",
  },
  quote:
    "el ARRENDATARIO pagará como pena convencional el equivalente a tres meses de renta vigente, sin perjuicio del pago de las rentas vencidas.",
  language: "es",
  location: "located",
  checks: {
    origin: passed,
    verbatim: passed,
    support: passed,
    currency: { result: "passed", asOf: "2027-01-12" },
    at: 0,
  },
  human: { state: "unverified" },
};
const sampleSource = {
  name: "Contrato de arrendamiento Plaza Reforma.pdf",
  label: 1,
  text: "…en caso de rescisión anticipada, " + sample.quote,
};
const skipped = { result: "not_checked" } as const;
const failed = { result: "failed" } as const;

/** The four samples of the frame: all passed, partial, failed, not checked. */
function CheckSamples() {
  const of = (checks: Partial<Citation["checks"]>) => ({
    ...sample.checks,
    ...checks,
  });
  return (
    <Frame id="f1SO1" width={1256} title="Internacional y verificación">
      <Note>CITA · popover con comprobaciones, sin fuente</Note>
      <Row gap={24}>
        <div className="sourcePopover lab-popover">
          <SourcePopover
            citation={sample}
            name={sampleSource.name}
            text={sampleSource.text}
            version={1}
            total={5}
            reviewer={{ by: "m1", name: () => "Mariana Solís", onReview: noop }}
            onOpen={noop}
          />
        </div>
        <StatusChip status="no-source" />
      </Row>
      <Note>COMPROBACIONES AUTOMÁTICAS</Note>
      <Row gap={16}>
        {[
          sample.checks,
          of({ support: { result: "partial" }, currency: skipped }),
          of({
            origin: failed,
            verbatim: failed,
            support: failed,
            currency: skipped,
          }),
          of({
            origin: skipped,
            verbatim: skipped,
            support: skipped,
            currency: skipped,
          }),
        ].map((checks, i) => (
          <div key={i} style={{ inlineSize: 284 }}>
            <MachineChecks checks={checks} />
          </div>
        ))}
      </Row>
    </Frame>
  );
}

const documents = [
  [
    "DOCX",
    "Contrato de arrendamiento Plaza Reforma",
    "Arrendamiento Plaza Reforma",
    "11 ene 2027",
    "review",
  ],
  [
    "PDF",
    "Demanda ordinaria mercantil",
    "Grupo Altavista vs. Comercial Nébula",
    "8 ene 2027",
    "verified",
  ],
  [
    "DOCX",
    "Contrato de prestación de servicios",
    "Servicios Lumbre",
    "18 dic 2026",
    "review",
  ],
] as const;

function DocumentRow({
  index,
  state,
  selected,
  disabled,
}: {
  index: number;
  state?: "hover" | "focus";
  selected?: boolean;
  disabled?: boolean;
}) {
  const [type, name, matter, date, status] = documents[index]!;
  return (
    <tr
      data-state={state}
      data-disabled={disabled || undefined}
      aria-selected={selected || undefined}
    >
      <td>
        <Checkbox
          label={"Elegir " + name}
          hideLabel
          defaultChecked={selected}
          disabled={disabled}
        />
      </td>
      <td>
        <span className="ui-cell-name">
          <Tag>{type}</Tag>
          {name}
        </span>
      </td>
      <td data-secondary>{matter}</td>
      <td data-secondary>{date}</td>
      <td>
        <StatusChip status={status} />
      </td>
    </tr>
  );
}
function Table({
  head,
  busy,
  children,
}: {
  head?: boolean;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <table className="ui-table" aria-busy={busy || undefined}>
      <colgroup>
        {[34, undefined, 252, 108, 148].map((width, i) => (
          <col key={i} style={{ inlineSize: width }} />
        ))}
      </colgroup>
      {head && (
        <thead>
          <tr>
            <th scope="col">
              <Checkbox label="Elegir todo" hideLabel />
            </th>
            <th scope="col">Documento</th>
            <th scope="col">Expediente</th>
            <th scope="col">Modificado</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
      )}
      <tbody>{children}</tbody>
    </table>
  );
}

function TableAndStates() {
  return (
    <Frame
      id="bUXf0"
      width={960}
      title="Tabla, etiquetas y estados de carga"
      gap={24}
    >
      <Note>ETIQUETA DE TIPO Y AVATAR</Note>
      <Row gap={12} align="center">
        <Tag>DOCX</Tag>
        <Tag>PDF</Tag>
        <Avatar name="Mariana Solís" />
      </Row>
      <Note>TABLA · encabezado, fila, seleccionada, hover</Note>
      <Table head>
        <DocumentRow index={0} />
        <DocumentRow index={1} selected />
        <DocumentRow index={2} state="hover" />
      </Table>
      <Note>FILA ESQUELETO · carga</Note>
      <Table busy>
        <SkeletonRows />
      </Table>
      <Note>ESTADO VACÍO</Note>
      <EmptyState
        title="Aún no hay documentos en este expediente"
        action={<Button>Añadir</Button>}
      >
        Arrastra archivos aquí o súbelos desde tu equipo. PDF y DOCX.
      </EmptyState>
    </Frame>
  );
}

function TableStates() {
  return (
    <Frame
      id="eJxHP"
      width={1400}
      title="Estados de filas, citas, alcance, avisos y tarjetas"
    >
      <Note>FILA DE TABLA</Note>
      <div className="lab-rows">
        {(
          [
            ["normal", {}],
            ["hover", { state: "hover" }],
            ["seleccionada", { selected: true }],
            ["foco de teclado", { state: "focus" }],
            ["deshabilitada", { disabled: true }],
          ] as const
        ).map(([label, props]) => (
          <Cell key={label} label={label}>
            <Table>
              <DocumentRow index={0} {...props} />
            </Table>
          </Cell>
        ))}
      </div>
      <Note>TOAST · neutro, éxito, error, con deshacer</Note>
      <Row gap={24}>
        {(
          [
            ["neutro", "neutral", "Se copió el enlace.", ""],
            ["éxito", "success", "Versión 4 guardada.", ""],
            ["error", "error", "No se pudo enviar.", "Reintentar"],
            ["con deshacer", "success", "Plazo archivado.", "Deshacer"],
          ] as const
        ).map(([label, tone, text, action]) => (
          <Cell key={label} width={310} label={label}>
            <ToastCard
              tone={tone}
              action={action ? { label: action, run: noop } : undefined}
              onClose={noop}
            >
              {text}
            </ToastCard>
          </Cell>
        ))}
      </Row>
    </Frame>
  );
}

export function Gallery() {
  return (
    <main id="main-content" className="lab-gallery">
      <h1 className="visually-hidden">Catálogo de componentes</h1>
      <Button
        onClick={() => {
          const root = document.documentElement;
          root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
        }}
      >
        Cambiar tema
      </Button>
      <Controls />
      <ButtonStates />
      <FieldStates />
      <Selection />
      <NavigationStates />
      <Primitives />
      <Verification />
      <CheckSamples />
      <TableAndStates />
      <TableStates />
      <CellStates />
    </main>
  );
}
