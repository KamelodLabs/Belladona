import { useLayoutEffect, useRef, useState } from "react";
import { canRestore, update, toast } from "./store";
import type { Item } from "./model";
import {
  defaultPaper,
  dimensions,
  marginIssue,
  sizes,
  type Paper,
} from "./paper";
import { Btn } from "./ui";

const margins = {
  top: "Superior",
  bottom: "Inferior",
  left: "Izquierdo",
  right: "Derecho",
};
const sides = Object.keys(margins) as (keyof typeof margins)[];
const presets = [
  ["Normal", 20],
  ["Estrecho", 15],
  ["Amplio", 30],
] as const;

function Sample({ paper, valid }: { paper: Paper; valid: boolean }) {
  const { width, height } = dimensions(paper);
  const { left, top, right, bottom, numbering } = paper;
  const body = width - left - right;
  return (
    <div className="paperSample">
      <svg viewBox={"0 0 " + width + " " + height} aria-hidden="true">
        <rect width={width} height={height} fill="white" />
        {valid && (
          <>
            <rect
              x={left}
              y={top}
              width={body}
              height={height - top - bottom}
              fill="#f9f4f6"
              stroke="#bc96a7"
              strokeDasharray="4 4"
            />
            {Array.from({ length: 9 }, (_, i) => (
              <rect
                key={i}
                x={left + 6}
                y={top + 7 + (i * (height - top - bottom - 17)) / 10}
                width={(body - 12) * (i % 4 === 3 ? 0.56 : 1)}
                height={i === 0 ? 4 : 2}
                fill={i === 0 ? "#813350" : "#c4bac0"}
              />
            ))}
            {paper.header && (
              <rect
                x={left}
                y={top / 2}
                width={body / 2}
                height="2"
                fill="#813350"
              />
            )}
            {paper.footer && (
              <rect
                x={numbering === "left" ? width - right - body * 0.4 : left}
                y={height - bottom / 2}
                width={body * 0.4}
                height="2"
                fill="#813350"
              />
            )}
            {numbering !== "none" && (
              <text
                x={
                  numbering === "left"
                    ? left + 3
                    : numbering === "right"
                      ? width - right - 3
                      : left + body / 2
                }
                y={height - bottom / 2 + 3}
                fontSize="11"
                textAnchor="middle"
                fill="#813350"
              >
                1
              </text>
            )}
          </>
        )}
      </svg>
      <div>
        <b>{paper.size}</b>
        <output aria-label="Dimensiones">
          {+(width / 10).toFixed(2)} × {+(height / 10).toFixed(2)} cm
        </output>
        {valid && (
          <small>
            Área de texto
            <br />
            {+(body / 10).toFixed(2)} ×{" "}
            {+((height - top - bottom) / 10).toFixed(2)} cm
          </small>
        )}
      </div>
    </div>
  );
}

export function PaperSettings({
  doc,
  enabled,
  close,
}: {
  doc: Item;
  enabled: boolean;
  close: () => void;
}) {
  const [options, set] = useState(doc.paper ?? defaultPaper);
  const [values, edit] = useState(() => ({
    top: String(options.top / 10),
    bottom: String(options.bottom / 10),
    left: String(options.left / 10),
    right: String(options.right / 10),
  }));
  const size = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => size.current?.focus({ preventScroll: true }), []);
  const mm = (text: string) =>
    /^\d+(?:[.,]\d)?$/.test(text)
      ? Math.round(Number(text.replace(",", ".")) * 10)
      : NaN;
  const paper = {
    ...options,
    top: mm(values.top),
    bottom: mm(values.bottom),
    left: mm(values.left),
    right: mm(values.right),
  };
  const error = marginIssue(paper);
  return (
    <form
      className="paperSettings"
      aria-label="Configurar página"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!enabled || error) return;
        if (!canRestore(doc))
          return toast(
            "El documento cambió. Revisa la versión actual antes de aplicar.",
          );
        update(
          doc.id,
          { paper, status: "Guardado" },
          "Configuración de página aplicada",
        );
        close();
      }}
    >
      <div className="paperFields stack scroll">
        <Sample paper={paper} valid={!error} />
        <label>
          Tamaño del papel
          <select
            ref={size}
            value={options.size}
            onChange={(e) =>
              set({ ...options, size: e.target.value as Paper["size"] })
            }
          >
            {Object.keys(sizes).map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <div className="paperChoices" role="group" aria-label="Orientación">
          {["Vertical", "Horizontal"].map((label, i) => (
            <Btn
              key={label}
              aria-pressed={options.landscape === !!i}
              onClick={() => set({ ...options, landscape: !!i })}
            >
              {label}
            </Btn>
          ))}
        </div>
        <b>Márgenes (cm)</b>
        <div
          className="paperChoices"
          role="group"
          aria-label="Márgenes predefinidos"
        >
          {presets.map(([label, n]) => (
            <Btn
              key={label}
              aria-pressed={sides.every((side) => paper[side] === n)}
              onClick={() => {
                const v = String(n / 10);
                edit({ top: v, right: v, bottom: v, left: v });
              }}
            >
              {label}
            </Btn>
          ))}
        </div>
        <div className="paperMargins">
          {sides.map((side) => (
            <label key={side}>
              {margins[side]}
              <input
                inputMode="decimal"
                value={values[side]}
                maxLength={6}
                onChange={(e) => edit({ ...values, [side]: e.target.value })}
              />
            </label>
          ))}
        </div>
        {(["header", "footer"] as const).map((key) => (
          <label key={key}>
            {key === "header" ? "Encabezado" : "Pie de página"}
            <input
              value={options[key]}
              maxLength={60}
              placeholder="Sin texto"
              onChange={(e) => set({ ...options, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Número de página
          <select
            value={options.numbering}
            onChange={(e) =>
              set({
                ...options,
                numbering: e.target.value as Paper["numbering"],
              })
            }
          >
            <option value="none">Sin número</option>
            <option value="left">Pie · Izquierda</option>
            <option value="center">Pie · Centro</option>
            <option value="right">Pie · Derecha</option>
          </select>
        </label>
      </div>
      <div className="paperApply">
        {error && <small role="alert">{error}</small>}
        <div className="end">
          <Btn onClick={close}>Cancelar</Btn>
          <button disabled={!!error || !enabled} className="primary">
            Aplicar
          </button>
        </div>
      </div>
    </form>
  );
}
