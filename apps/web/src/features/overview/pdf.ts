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
    for (let i = 1; i <= Math.min(120, doc.numPages); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .flatMap((item) =>
          "str" in item ? [item.str + (item.hasEOL ? "\n" : " ")] : [],
        )
        .join("")
        .trim();
      if (text) pages.push("Página " + i + "\n" + text);
      page.cleanup();
    }
    return {
      text: pages.join("\n\n"),
      format:
        doc.numPages > 120
          ? "Primeras 120 páginas"
          : pages.length
            ? "PDF con texto"
            : "PDF sin capa de texto",
    };
  } finally {
    await task.destroy();
  }
}
