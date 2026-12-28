/** A download name from a title: no paths, reserved or control characters. */
export function downloadName(title: string) {
  const name = title
    .replace(/\.docx$/i, "")
    .replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  return name || "documento";
}
