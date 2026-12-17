"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";

const documentCache = new Map<string, Promise<PDFDocumentProxy>>();

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }
  return pdfjs;
}

export async function getPdfDocument(sourceId: string, data: ArrayBuffer) {
  const cached = documentCache.get(sourceId);
  if (cached) return cached;
  const promise = getPdfJs().then(async (pdfjs) => {
    const task = pdfjs.getDocument({
      data: new Uint8Array(data.slice(0)),
      isEvalSupported: false,
      useSystemFonts: true,
    });
    return task.promise;
  });
  documentCache.set(sourceId, promise);
  promise.catch(() => documentCache.delete(sourceId));
  return promise;
}

export async function inspectPdf(data: ArrayBuffer) {
  const pdfjs = await getPdfJs();
  try {
    const task = pdfjs.getDocument({
      data: new Uint8Array(data.slice(0)),
      isEvalSupported: false,
    });
    const document = await task.promise;
    const pageCount = document.numPages;
    await document.destroy();
    return { pageCount, encrypted: false };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") return { pageCount: 0, encrypted: true };
    throw error;
  }
}

export function clearPdfDocumentCache() {
  const documents = [...documentCache.values()];
  documentCache.clear();
  for (const document of documents) {
    void document.then((pdf) => pdf.destroy()).catch(() => undefined);
  }
}
