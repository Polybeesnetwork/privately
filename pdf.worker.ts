import {
  PDFDocument,
  PDFDict,
  PDFName,
  StandardFonts,
  degrees,
  rgb,
  type PDFPage,
} from "pdf-lib";
import { PDFDocument as SecurePDFDocument } from "@cantoo/pdf-lib";
import JSZip from "jszip";
import * as pdfjs from "pdfjs-dist";
import type {
  ImageOutputOptions,
  PageItem,
  WatermarkOptions,
  WorkerFile,
  WorkerRequest,
  WorkerResponse,
  WorkerResult,
} from "@/lib/pdf/types";
import { baseName } from "@/lib/utils";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse, transfer?: Transferable[]) => void;
};

function arrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function report(id: string, progress: number, stage: string) {
  scope.postMessage({
    id,
    type: "progress",
    progress: Math.max(0, Math.min(100, Math.round(progress))),
    stage,
  });
}

function finish(id: string, result: WorkerResult) {
  scope.postMessage({ id, type: "result", result }, [result.data]);
}

async function buildFromPages(
  files: WorkerFile[],
  pages: PageItem[],
  onPage?: (completed: number, total: number) => void,
) {
  if (!pages.length) throw new Error("Choose at least one page to export.");
  const output = await PDFDocument.create();
  const sources = new Map<string, PDFDocument>();
  let completed = 0;

  for (const item of pages) {
    const file = files.find((candidate) => candidate.id === item.sourceId);
    if (!file) throw new Error("A source file is missing. Add it again and retry.");
    let source = sources.get(file.id);
    if (!source) {
      source = await PDFDocument.load(new Uint8Array(file.data.slice(0)), {
        updateMetadata: false,
      });
      sources.set(file.id, source);
    }
    if (item.sourceIndex < 0 || item.sourceIndex >= source.getPageCount()) {
      throw new Error(`Page ${item.sourceIndex + 1} is outside ${file.name}.`);
    }
    const [copied] = await output.copyPages(source, [item.sourceIndex]);
    const angle = (((copied.getRotation().angle + item.rotation) % 360) + 360) % 360;
    copied.setRotation(degrees(angle));
    output.addPage(copied);
    completed += 1;
    onPage?.(completed, pages.length);
    if (completed % 4 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return output;
}

function colorFromHex(hex: string) {
  const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "d9382b";
  return rgb(
    parseInt(normalized.slice(0, 2), 16) / 255,
    parseInt(normalized.slice(2, 4), 16) / 255,
    parseInt(normalized.slice(4, 6), 16) / 255,
  );
}

function stampPosition(page: PDFPage, position: string, textWidth: number, fontSize: number) {
  const { width, height } = page.getSize();
  const margin = Math.max(24, Math.min(width, height) * 0.055);
  const horizontal = position.includes("left")
    ? margin
    : position.includes("right")
      ? width - textWidth - margin
      : (width - textWidth) / 2;
  const vertical = position.includes("top")
    ? height - fontSize - margin
    : position.includes("bottom")
      ? margin
      : (height - fontSize) / 2;
  return { x: horizontal, y: vertical };
}

function removeMetadata(document: PDFDocument) {
  const infoRef = document.context.trailerInfo.Info;
  if (infoRef) {
    const info = document.context.lookup(infoRef);
    if (info instanceof PDFDict) {
      for (const key of info.keys()) info.delete(key);
    }
  }
  document.catalog.delete(PDFName.of("Metadata"));
}

async function applyWatermark(document: PDFDocument, options: WatermarkOptions) {
  const font = await document.embedFont(StandardFonts.HelveticaBold);
  const numberFont = await document.embedFont(StandardFonts.Helvetica);
  const pages = document.getPages();
  const text = options.text.trim();

  pages.forEach((page, index) => {
    if (text) {
      const size = Math.max(6, Math.min(240, options.fontSize));
      const textWidth = font.widthOfTextAtSize(text, size);
      const position = stampPosition(page, options.position, textWidth, size);
      page.drawText(text, {
        ...position,
        size,
        font,
        color: colorFromHex(options.color),
        opacity: Math.max(0.03, Math.min(1, options.opacity)),
        rotate: degrees(options.rotation),
      });
    }
    if (options.pageNumbers) {
      const label = options.numberFormat === "n-of-total"
        ? `${index + 1} / ${pages.length}`
        : options.numberFormat === "page-n"
          ? `Page ${index + 1}`
          : `${index + 1}`;
      const size = 11;
      const width = numberFont.widthOfTextAtSize(label, size);
      const pageWidth = page.getSize().width;
      const x = options.numberPosition === "bottom-left"
        ? 28
        : options.numberPosition === "bottom-right"
          ? pageWidth - width - 28
          : (pageWidth - width) / 2;
      page.drawText(label, {
        x,
        y: 22,
        size,
        font: numberFont,
        color: rgb(0.2, 0.22, 0.25),
      });
    }
  });
  if (options.stripMetadata) removeMetadata(document);
}

async function mergeAndOrganize(request: WorkerRequest): Promise<WorkerResult> {
  report(request.id, 4, "Reading source documents");
  const output = await buildFromPages(request.files, request.pages, (done, total) => {
    report(request.id, 5 + (done / total) * 78, `Copying page ${done} of ${total}`);
  });
  report(request.id, 90, "Writing optimized PDF");
  const bytes = await output.save({ useObjectStreams: true });
  const suffix = request.kind === "merge" ? "merged" : "organized";
  return {
    data: arrayBuffer(bytes),
    name: `${request.kind === "merge" ? "merged" : baseName(request.files[0]?.name ?? "document") + "-" + suffix}.pdf`,
    mime: "application/pdf",
    pageCount: output.getPageCount(),
  };
}

async function splitDocument(request: WorkerRequest): Promise<WorkerResult> {
  const filename = baseName(request.files[0]?.name ?? "document");
  if (request.options.splitMode === "separate") {
    const zip = new JSZip();
    for (let index = 0; index < request.pages.length; index += 1) {
      const item = request.pages[index];
      report(request.id, 4 + (index / request.pages.length) * 80, `Extracting page ${index + 1}`);
      const document = await buildFromPages(request.files, [item]);
      const bytes = await document.save({ useObjectStreams: true });
      const pageNumber = String(item.sourceIndex + 1).padStart(3, "0");
      zip.file(`${filename}-page-${pageNumber}.pdf`, bytes);
    }
    report(request.id, 90, "Compressing ZIP archive");
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }, (meta) => {
      report(request.id, 90 + meta.percent * 0.09, "Compressing ZIP archive");
    });
    return { data: arrayBuffer(bytes), name: `${filename}-pages.zip`, mime: "application/zip" };
  }

  const output = await buildFromPages(request.files, request.pages, (done, total) => {
    report(request.id, 8 + (done / total) * 75, `Extracting page ${done} of ${total}`);
  });
  const bytes = await output.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: `${filename}-extracted.pdf`,
    mime: "application/pdf",
    pageCount: output.getPageCount(),
  };
}

function openRenderDocument(file: WorkerFile) {
  return pdfjs.getDocument({
    data: new Uint8Array(file.data.slice(0)),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
}

async function renderPage(
  document: pdfjs.PDFDocumentProxy,
  item: PageItem,
  scale: number,
  format: "png" | "jpeg",
  quality: number,
) {
  const page = await document.getPage(item.sourceIndex + 1);
  const viewport = page.getViewport({
    scale,
    rotation: (((page.rotate + item.rotation) % 360) + 360) % 360,
  });
  const width = Math.max(1, Math.ceil(viewport.width));
  const height = Math.max(1, Math.ceil(viewport.height));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Your browser could not create a local rendering canvas.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  await page.render({
    canvas: null,
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
    background: "#ffffff",
  }).promise;
  const blob = await canvas.convertToBlob({
    type: format === "png" ? "image/png" : "image/jpeg",
    quality,
  });
  page.cleanup();
  return { data: await blob.arrayBuffer(), width, height, scale };
}

async function pdfToImages(request: WorkerRequest): Promise<WorkerResult> {
  const options = request.options.imageOutput ?? { format: "png" as const, dpi: 144, quality: 0.9 };
  const zip = new JSZip();
  const documents = new Map<string, Promise<pdfjs.PDFDocumentProxy>>();
  const filename = baseName(request.files[0]?.name ?? "document");
  const scale = options.dpi / 72;

  for (let index = 0; index < request.pages.length; index += 1) {
    const item = request.pages[index];
    const file = request.files.find((candidate) => candidate.id === item.sourceId);
    if (!file) throw new Error("The source PDF is missing.");
    let documentPromise = documents.get(file.id);
    if (!documentPromise) {
      documentPromise = openRenderDocument(file);
      documents.set(file.id, documentPromise);
    }
    report(request.id, 3 + (index / request.pages.length) * 84, `Rendering page ${index + 1} at ${options.dpi} DPI`);
    const document = await documentPromise;
    const rendered = await renderPage(document, item, scale, options.format, options.quality);
    const pageNumber = String(item.sourceIndex + 1).padStart(3, "0");
    zip.file(
      `${filename}-page-${pageNumber}.${options.format === "png" ? "png" : "jpg"}`,
      rendered.data,
    );
  }
  report(request.id, 90, "Packaging images into ZIP");
  const bytes = await zip.generateAsync(
    { type: "uint8array", compression: options.format === "png" ? "STORE" : "DEFLATE" },
    (meta) => report(request.id, 90 + meta.percent * 0.09, "Packaging images into ZIP"),
  );
  return {
    data: arrayBuffer(bytes),
    name: `${filename}-${options.format === "png" ? "png" : "jpg"}-${options.dpi}dpi.zip`,
    mime: "application/zip",
    pageCount: request.pages.length,
  };
}

async function decodeWebp(file: WorkerFile) {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(file.data)], { type: file.type }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error(`Could not decode ${file.name}.`);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return new Uint8Array(await blob.arrayBuffer());
}

async function imagesToPdf(request: WorkerRequest): Promise<WorkerResult> {
  const options = request.options.imagePdf ?? {
    pageSize: "a4" as const,
    orientation: "auto" as const,
    margin: 24,
  };
  const output = await PDFDocument.create();
  const order = request.imageOrder?.length
    ? request.imageOrder
    : request.files.map((file) => file.id);
  if (!order.length) throw new Error("Add at least one JPG, PNG, or WebP image.");

  for (let index = 0; index < order.length; index += 1) {
    const file = request.files.find((candidate) => candidate.id === order[index]);
    if (!file) continue;
    report(request.id, 5 + (index / order.length) * 78, `Embedding ${file.name}`);
    const extension = file.name.split(".").pop()?.toLowerCase();
    const isWebp = file.type === "image/webp" || extension === "webp";
    const isPng = file.type === "image/png" || extension === "png";
    const bytes = isWebp ? await decodeWebp(file) : new Uint8Array(file.data);
    const image = isPng || isWebp
      ? await output.embedPng(bytes)
      : await output.embedJpg(bytes);

    let pageWidth: number;
    let pageHeight: number;
    if (options.pageSize === "fit") {
      pageWidth = (image.width * 72) / 96;
      pageHeight = (image.height * 72) / 96;
    } else {
      const a4 = options.pageSize === "a4";
      const portraitWidth = a4 ? 595.28 : 612;
      const portraitHeight = a4 ? 841.89 : 792;
      const landscape = options.orientation === "landscape" ||
        (options.orientation === "auto" && image.width > image.height);
      pageWidth = landscape ? portraitHeight : portraitWidth;
      pageHeight = landscape ? portraitWidth : portraitHeight;
    }
    const margin = options.pageSize === "fit" ? 0 : Math.max(0, options.margin);
    const availableWidth = Math.max(1, pageWidth - margin * 2);
    const availableHeight = Math.max(1, pageHeight - margin * 2);
    const fit = Math.min(availableWidth / image.width, availableHeight / image.height);
    const drawWidth = image.width * fit;
    const drawHeight = image.height * fit;
    const page = output.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: (pageWidth - drawWidth) / 2,
      y: (pageHeight - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }
  report(request.id, 90, "Writing PDF pages");
  const bytes = await output.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: "images-to-pdf.pdf",
    mime: "application/pdf",
    pageCount: output.getPageCount(),
  };
}

async function watermarkDocument(request: WorkerRequest): Promise<WorkerResult> {
  const options = request.options.watermark;
  if (!options) throw new Error("Watermark settings are missing.");
  if (!options.text.trim() && !options.pageNumbers) {
    throw new Error("Enter watermark text or turn on page numbers.");
  }
  report(request.id, 5, "Preparing pages");
  const output = await buildFromPages(request.files, request.pages, (done, total) => {
    report(request.id, 5 + (done / total) * 55, `Preparing page ${done} of ${total}`);
  });
  report(request.id, 70, "Drawing local vector stamps");
  await applyWatermark(output, options);
  report(request.id, 90, "Writing finished PDF");
  const bytes = await output.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: `${baseName(request.files[0]?.name ?? "document")}-stamped.pdf`,
    mime: "application/pdf",
    pageCount: output.getPageCount(),
  };
}

async function compressDocument(request: WorkerRequest): Promise<WorkerResult> {
  const preset = request.options.compression?.preset ?? "balanced";
  const beforeSize = request.files.reduce((sum, file) => sum + file.data.byteLength, 0);
  if (preset === "light") {
    report(request.id, 8, "Removing unused objects and rebuilding streams");
    const output = await buildFromPages(request.files, request.pages, (done, total) => {
      report(request.id, 8 + (done / total) * 72, `Optimizing page ${done} of ${total}`);
    });
    const bytes = await output.save({ useObjectStreams: true });
    return {
      data: arrayBuffer(bytes),
      name: `${baseName(request.files[0]?.name ?? "document")}-compressed.pdf`,
      mime: "application/pdf",
      beforeSize,
      afterSize: bytes.byteLength,
      pageCount: output.getPageCount(),
    };
  }

  const settings = preset === "extreme"
    ? { dpi: 80, quality: 0.52 }
    : { dpi: 120, quality: 0.78 };
  const output = await PDFDocument.create();
  const documents = new Map<string, Promise<pdfjs.PDFDocumentProxy>>();
  for (let index = 0; index < request.pages.length; index += 1) {
    const item = request.pages[index];
    const file = request.files.find((candidate) => candidate.id === item.sourceId);
    if (!file) throw new Error("The source PDF is missing.");
    let documentPromise = documents.get(file.id);
    if (!documentPromise) {
      documentPromise = openRenderDocument(file);
      documents.set(file.id, documentPromise);
    }
    report(request.id, 3 + (index / request.pages.length) * 82, `Re-encoding page ${index + 1} at ${settings.dpi} DPI`);
    const document = await documentPromise;
    const rendered = await renderPage(document, item, settings.dpi / 72, "jpeg", settings.quality);
    const image = await output.embedJpg(rendered.data);
    const width = rendered.width / rendered.scale;
    const height = rendered.height / rendered.scale;
    const page = output.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }
  report(request.id, 90, "Writing compressed PDF");
  const bytes = await output.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: `${baseName(request.files[0]?.name ?? "document")}-compressed.pdf`,
    mime: "application/pdf",
    beforeSize,
    afterSize: bytes.byteLength,
    pageCount: output.getPageCount(),
  };
}

async function protectDocument(request: WorkerRequest): Promise<WorkerResult> {
  const options = request.options.protect;
  if (!options?.password) throw new Error("Enter an open password.");
  const file = request.files[0];
  if (!file) throw new Error("Add a PDF to protect.");
  report(request.id, 18, "Reading document permissions");
  const document = await SecurePDFDocument.load(new Uint8Array(file.data.slice(0)), {
    updateMetadata: false,
  });
  report(request.id, 48, "Deriving AES-256 encryption keys");
  document.encrypt({
    userPassword: options.password,
    ownerPassword: options.ownerPassword || options.password,
    algorithm: "AES-256",
    permissions: {
      printing: options.allowPrinting ? "highResolution" : false,
      copying: options.allowCopying,
      modifying: options.allowModifying,
      annotating: options.allowModifying,
      fillingForms: options.allowModifying,
      contentAccessibility: true,
      documentAssembly: options.allowModifying,
    },
  });
  report(request.id, 82, "Encrypting document streams");
  const bytes = await document.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: `${baseName(file.name)}-protected.pdf`,
    mime: "application/pdf",
    pageCount: document.getPageCount(),
  };
}

async function unlockDocument(request: WorkerRequest): Promise<WorkerResult> {
  const file = request.files[0];
  if (!file) throw new Error("Add a PDF to unlock.");
  report(request.id, 20, "Checking document encryption");
  let document: SecurePDFDocument;
  try {
    document = await SecurePDFDocument.load(new Uint8Array(file.data.slice(0)), {
      password: request.options.password ?? "",
      updateMetadata: false,
    });
  } catch {
    throw new Error("The password is incorrect, or this PDF uses unsupported enterprise DRM.");
  }
  report(request.id, 65, "Writing an unencrypted copy");
  const bytes = await document.save({ useObjectStreams: true });
  return {
    data: arrayBuffer(bytes),
    name: `${baseName(file.name)}-unlocked.pdf`,
    mime: "application/pdf",
    pageCount: document.getPageCount(),
  };
}

scope.onmessage = async (event) => {
  const request = event.data;
  try {
    let result: WorkerResult;
    switch (request.kind) {
      case "merge":
      case "organize":
        result = await mergeAndOrganize(request);
        break;
      case "split":
        result = await splitDocument(request);
        break;
      case "pdf-to-image":
        result = await pdfToImages(request);
        break;
      case "image-to-pdf":
        result = await imagesToPdf(request);
        break;
      case "watermark":
        result = await watermarkDocument(request);
        break;
      case "compress":
        result = await compressDocument(request);
        break;
      case "protect":
        result = await protectDocument(request);
        break;
      case "unlock":
        result = await unlockDocument(request);
        break;
    }
    report(request.id, 100, "Finished locally");
    finish(request.id, result);
  } catch (error) {
    scope.postMessage({
      id: request.id,
      type: "error",
      message: error instanceof Error ? error.message : "The document could not be processed.",
    });
  }
};
