const all = [
  ["Buscar una acción", "Ctrl/⌘ K"],
  ["Insertar campo", "@"],
  ["Agente en línea vacía", "/"],
  ["Editar con el agente", "Ctrl/⌘ J"],
  ["Comentar selección", "Ctrl/⌘ Alt M"],
  ["Ir a herramientas", "Alt F10"],
];

export const Shortcuts = () => (
  <dl className="ed-shortcuts">
    {all.map(([name, keys]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>
          <kbd>{keys}</kbd>
        </dd>
      </div>
    ))}
  </dl>
);
