export type Lang = "es" | "en";

const months = {
  es: "ene feb mar abr may jun jul ago sep oct nov dic".split(" "),
  en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
};
const two = (n: number) => String(n).padStart(2, "0");
/** A day (`YYYY-MM-DD`) or an instant, as "7 feb 2027". */
export function dateText(value: string | number, lang: Lang, year = true) {
  const d = new Date(typeof value === "string" ? value + "T12:00" : value);
  return [
    d.getDate(),
    months[lang][d.getMonth()],
    ...(year ? [d.getFullYear()] : []),
  ].join(" ");
}
export const timeText = (at: number) => {
  const d = new Date(at);
  return two(d.getHours()) + ":" + two(d.getMinutes());
};
export const sizeText = (bytes: number) =>
  bytes < 100_000
    ? Math.max(1, Math.round(bytes / 1000)) + " KB"
    : (bytes / 1_000_000).toFixed(1) + " MB";

const es = {
  loading: "Cargando…",
  signOut: "Cerrar sesión",
  leave: "Salir",
  needs: (who: string, company: string | undefined, date: string) =>
    `${who} necesita estos datos y documentos${company ? " de " + company : ""} antes del ${date}.`,
  ask: "Lo que necesitamos de ti",
  of: (a: number, b: number) => `${a} de ${b}`,
  saving: "Guardando…",
  saved: (time: string) => "Guardado " + time,
  unsaved: "Sin guardar. Tu texto sigue en este equipo.",
  retry: "Reintentar",
  drop: "Arrastra el PDF o elige un archivo",
  pick: "Elegir archivo o foto",
  more: "Agregar otro archivo",
  remove: "Quitar",
  problems: {
    type: "Ese tipo de archivo no se admite. Usa PDF, Word, JPG o PNG.",
    size: "El archivo está vacío o pesa más de 20 MB.",
    count: "Ya hay 10 archivos en este punto.",
    closed: "No se pudo subir. Vuelve a intentarlo.",
  },
  given: "Lo que te entregamos",
  copy: (date: string) => "Copia para revisión · " + date,
  download: "Descargar",
  doubts: (name: string, title: string) => `¿Dudas? ${name}, ${title}`,
  send: (done: number, total: number) =>
    done < total
      ? `Enviar lo que tengo · ${done} de ${total}`
      : `Enviar · ${done} de ${total}`,
  open: (n: number, date: string) =>
    n === 0
      ? `Puedes revisar lo que enviaste hasta el ${date}.`
      : n === 1
        ? `El punto que falta queda abierto hasta el ${date}. Puedes completarlo con el mismo enlace.`
        : `Los ${n} puntos que faltan quedan abiertos hasta el ${date}. Puedes completarlos con el mismo enlace.`,
  notSent: "No se envió. Revisa que todo esté guardado y vuelve a intentarlo.",
  check: "Revisa tu correo",
  sentTo: (email: string) =>
    `Te enviamos un código a ${email}. Escríbelo para abrir la solicitud.`,
  code: "Código de 6 dígitos",
  enter: "Abrir solicitud",
  resendIn: (time: string) => "Reenviar código en " + time,
  resend: "Reenviar código",
  wrong: (left: number) =>
    `Código incorrecto. ${left === 1 ? "Te queda 1 intento" : `Te quedan ${left} intentos`}.`,
  locked: "Demasiados intentos",
  lockedText: (time: string) =>
    `Bloqueamos el acceso 15 minutos. Podrás pedir un código nuevo a las ${time}.`,
  personal: (name: string, date: string) =>
    `Enlace personal de ${name} · vence el ${date}`,
  expiredTitle: "Este enlace venció",
  expiredText: (date: string) =>
    `Estuvo disponible hasta el ${date}. Lo que ya enviaste se conserva. Pide un enlace nuevo al despacho.`,
  offTitle: "Este enlace ya no está activo",
  offText: (email?: string) =>
    "El despacho cerró el acceso." +
    (email ? ` Si crees que es un error, escribe a ${email}.` : ""),
  write: (name: string) => "Escribir a " + name,
  doneTitle: "Recibimos tu información",
  partTitle: "Recibimos lo que enviaste",
  sentOn: (date: string, time: string) => `Enviado el ${date}, ${time}`,
  to: (name: string) => `, a ${name}.`,
  points: (done: number, total: number) => ` · ${done} de ${total} puntos.`,
  answered: "Preguntas respondidas",
  files: (n: number) => (n === 1 ? "1 archivo" : n + " archivos"),
  pending: "Pendiente",
  complete: "Completar lo pendiente",
  until: (date: string) =>
    `Puedes completar lo que falta hasta el ${date} con el mismo enlace.`,
  // Nothing is mailed until a server confirms a send: the copy is downloaded.
  receipt: "Descargar acuse",
};

const en: typeof es = {
  loading: "Loading…",
  signOut: "Sign out",
  leave: "Sign out",
  needs: (who, company, date) =>
    `${who} needs this information and these documents${company ? " from " + company : ""} by ${date}.`,
  ask: "What we need from you",
  of: (a, b) => `${a} of ${b}`,
  saving: "Saving…",
  saved: (time) => "Saved " + time,
  unsaved: "Not saved. Your text stays on this device.",
  retry: "Try again",
  drop: "Drag a file here or choose one",
  pick: "Choose a file or photo",
  more: "Add another file",
  remove: "Remove",
  problems: {
    type: "That file type is not accepted. Use PDF, Word, JPG or PNG.",
    size: "The file is empty or larger than 20 MB.",
    count: "This item already has 10 files.",
    closed: "The upload failed. Try again.",
  },
  given: "Shared with you",
  copy: (date) => "Copy for your review · " + date,
  download: "Download",
  doubts: (name, title) => `Questions? ${name}, ${title}`,
  send: (done, total) =>
    done < total
      ? `Send what I have · ${done} of ${total}`
      : `Send · ${done} of ${total}`,
  open: (n, date) =>
    n === 0
      ? `You can review what you sent until ${date}.`
      : n === 1
        ? `The remaining item stays open until ${date}. You can complete it with the same link.`
        : `The ${n} remaining items stay open until ${date}. You can complete them with the same link.`,
  notSent: "Not sent. Check that everything is saved and try again.",
  check: "Check your email",
  sentTo: (email) =>
    `We sent a code to ${email}. Enter it to open the request.`,
  code: "6-digit code",
  enter: "Open request",
  resendIn: (time) => "Resend code in " + time,
  resend: "Resend code",
  wrong: (left) =>
    `Wrong code. ${left === 1 ? "1 attempt left" : left + " attempts left"}.`,
  locked: "Too many attempts",
  lockedText: (time) =>
    `Access is locked for 15 minutes. You can ask for a new code at ${time}.`,
  personal: (name, date) => `Personal link of ${name} · expires ${date}`,
  expiredTitle: "This link has expired",
  expiredText: (date) =>
    `It was available until ${date}. What you already sent is kept. Ask the firm for a new link.`,
  offTitle: "This link is no longer active",
  offText: (email) =>
    "The firm closed the access." +
    (email ? ` If you think this is a mistake, write to ${email}.` : ""),
  write: (name) => "Write to " + name,
  doneTitle: "We received your information",
  partTitle: "We received what you sent",
  sentOn: (date, time) => `Sent ${date}, ${time}`,
  to: (name) => `, to ${name}.`,
  points: (done, total) => ` · ${done} of ${total} items.`,
  answered: "Questions answered",
  files: (n) => (n === 1 ? "1 file" : n + " files"),
  pending: "Pending",
  complete: "Complete what is pending",
  until: (date) =>
    `You can complete the rest until ${date} with the same link.`,
  receipt: "Download receipt",
};

export const strings = { es, en };
