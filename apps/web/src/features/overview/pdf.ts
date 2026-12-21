export async function readPDF(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWorkerFetch: false,
  });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    let characters = 0;
    for (let i = 1; i <= Math.min(120, doc.numPages); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .flatMap((item) =>
          "str" in item ? [item.str + (item.hasEOL ? "\n" : " ")] : [],
        )
        .join("")
        .trim();
      if (text) {
        const section = "Página " + i + "\n" + text;
        characters += section.length;
        if (characters > 300000)
          throw new RangeError(
            "El texto supera los 300 000 caracteres de la demo",
          );
        pages.push(section);
      }
      page.cleanup();
    }
    return {
      text: pages.join("\n\n"),
      format:
        doc.numPages > 120
          ? "Primeras 120 páginas"
          : pages.length
            ? pages.length === doc.numPages
              ? "PDF con texto"
              : "PDF con texto parcial"
            : "PDF sin capa de texto",
    };
  } catch (error) {
    if (error instanceof RangeError) throw error;
    if (error instanceof Error && error.name === "PasswordException")
      throw Error("PDF protegido. Usa una copia sin contraseña");
    throw Error("No se pudo leer el PDF. Revisa el archivo original");
  } finally {
    await task.destroy();
  }
}
