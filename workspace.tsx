"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  LockKeyhole,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  RotateCw,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import PageGrid from "@/components/pdf/page-grid";
import PdfThumbnail from "@/components/pdf/pdf-thumbnail";
import ImageGrid from "@/components/pdf/image-grid";
import FileQueue from "@/components/pdf/file-queue";
import ToolControls, { defaultSettings, type WorkspaceSettings } from "./tool-controls";
import { ToolIcon } from "@/components/tool-icon";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { clearPdfDocumentCache, inspectPdf } from "@/lib/pdf/pdfjs";
import { processPdfJob } from "@/lib/pdf/client";
import type { JobOptions, PageItem, ProcessedFile, SourceFile } from "@/lib/pdf/types";
import type { ToolDefinition } from "@/lib/tools";
import { clearSession, loadSession, saveSession, takeStagedFiles } from "@/lib/session";
import { cn, downloadBlob, friendlyPdfError, parsePageRanges, uid } from "@/lib/utils";

function validForTool(file: File, accept: "pdf" | "image") {
  if (accept === "pdf") return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  return /^image\/(jpeg|png|webp)$/.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

function inferredType(file: File) {
  if (file.type) return file.type;
  if (/\.pdf$/i.test(file.name)) return "application/pdf";
  if (/\.png$/i.test(file.name)) return "image/png";
  if (/\.webp$/i.test(file.name)) return "image/webp";
  return "image/jpeg";
}

function reorder<T extends { id: string }>(items: T[], sourceId: string, targetId: string) {
  const sourceIndex = items.findIndex((item) => item.id === sourceId);
  const originalTargetIndex = items.findIndex((item) => item.id === targetId);
  if (sourceIndex < 0 || originalTargetIndex < 0) return items;
  const next = [...items];
  const [moved] = next.splice(sourceIndex, 1);
  let targetIndex = next.findIndex((item) => item.id === targetId);
  if (sourceIndex < originalTargetIndex) targetIndex += 1;
  next.splice(targetIndex < 0 ? next.length : targetIndex, 0, moved);
  return next;
}

function storedSettings(toolId: string): WorkspaceSettings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const value = localStorage.getItem(`privately-settings-${toolId}`);
    return value ? { ...defaultSettings, ...JSON.parse(value) as Partial<WorkspaceSettings>, protectPassword: "", protectConfirm: "", ownerPassword: "", unlockPassword: "" } : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export default function Workspace({ tool }: { tool: ToolDefinition }) {
  const { toast } = useToast();
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [imageOrder, setImageOrder] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<PageItem[][]>([]);
  const [redoStack, setRedoStack] = useState<PageItem[][]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(() => storedSettings(tool.id));
  const [zoom, setZoom] = useState(155);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("Preparing local worker");
  const [processed, setProcessed] = useState<ProcessedFile | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectionAnchor = useRef<string | null>(null);
  const pagesRef = useRef<PageItem[]>([]);
  pagesRef.current = pages;

  const editable = tool.id === "merge" || tool.id === "organize";
  const selectable = editable || tool.id === "split" || tool.id === "pdf-to-image";

  const update = useCallback((patch: Partial<WorkspaceSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(`privately-settings-${tool.id}`, JSON.stringify({
        ...settings,
        protectPassword: "",
        protectConfirm: "",
        ownerPassword: "",
        unlockPassword: "",
      }));
    } catch {
      // Preferences remain available for this tab if storage is disabled.
    }
  }, [settings, tool.id]);

  const commitPages = useCallback((change: PageItem[] | ((current: PageItem[]) => PageItem[])) => {
    const current = pagesRef.current;
    const next = typeof change === "function" ? change(current) : change;
    if (next === current) return;
    pagesRef.current = next;
    setHistory((items) => [...items.slice(-49), current]);
    setRedoStack([]);
    setPages(next);
  }, []);

  const ingestFiles = useCallback(async (incoming: File[], replace = false) => {
    const matching = incoming.filter((file) => validForTool(file, tool.accept));
    if (!matching.length) {
      toast(tool.accept === "pdf" ? "Choose a PDF document" : "Choose JPG, PNG, or WebP images", { kind: "error", description: "The dropped file type is not supported by this tool." });
      return;
    }
    if (matching.length !== incoming.length) {
      toast("Unsupported files were skipped", { description: `This tool accepts ${tool.accept === "pdf" ? "PDF documents" : "JPG, PNG, and WebP images"}.` });
    }
    const candidates = tool.multiple ? matching : matching.slice(0, 1);
    const shouldReplace = replace || !tool.multiple;
    setLoadingFiles(true);
    const sources: SourceFile[] = [];
    const newPages: PageItem[] = [];

    for (const file of candidates) {
      try {
        const data = await file.arrayBuffer();
        const id = uid("source");
        let pageCount = 1;
        let encrypted = false;
        if (tool.accept === "pdf") {
          const inspection = await inspectPdf(data);
          pageCount = inspection.pageCount;
          encrypted = inspection.encrypted;
          if (encrypted && tool.id !== "unlock") {
            toast(`“${file.name}” is password-protected`, { kind: "error", description: "Open it in Unlock PDF with the correct password, then use the unlocked copy here." });
            continue;
          }
        }
        sources.push({ id, name: file.name, type: inferredType(file), size: file.size || data.byteLength, data, pageCount, encrypted });
        if (tool.accept === "pdf" && !encrypted) {
          for (let index = 0; index < pageCount; index += 1) {
            newPages.push({ id: uid("page"), sourceId: id, sourceIndex: index, rotation: 0 });
          }
        }
      } catch (error) {
        toast(`Couldn’t open “${file.name}”`, { kind: "error", description: friendlyPdfError(error) });
      }
    }
    setLoadingFiles(false);
    if (!sources.length) return;

    setFiles((current) => shouldReplace ? sources : [...current, ...sources]);
    if (tool.accept === "pdf") {
      if (shouldReplace) {
        setPages(newPages);
        setHistory([]);
        setRedoStack([]);
      } else {
        setPages((current) => [...current, ...newPages]);
      }
      if (tool.id === "split" || tool.id === "pdf-to-image") {
        setSelected((current) => shouldReplace ? new Set(newPages.map((page) => page.id)) : new Set([...current, ...newPages.map((page) => page.id)]));
      } else if (shouldReplace) setSelected(new Set());
    } else {
      setImageOrder((current) => shouldReplace ? sources.map((source) => source.id) : [...current, ...sources.map((source) => source.id)]);
      setPages([]);
    }
    setProcessed(null);
    toast(`${sources.length} ${sources.length === 1 ? "file" : "files"} ready`, { kind: "success", description: tool.accept === "pdf" && newPages.length ? `${newPages.length} pages loaded without an upload.` : "Loaded into this browser tab only." });
  }, [tool, toast]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const staged = await takeStagedFiles();
        if (staged.length) {
          await ingestFiles(staged, true);
        } else {
          const snapshot = await loadSession(tool.id);
          if (active && snapshot?.files.length) {
            setFiles(snapshot.files);
            setPages(snapshot.pages);
            setImageOrder(snapshot.imageOrder ?? snapshot.files.map((file) => file.id));
            setZoom(snapshot.zoom ?? 155);
            if (snapshot.selectedIds) setSelected(new Set(snapshot.selectedIds));
            else if (tool.id === "split" || tool.id === "pdf-to-image") setSelected(new Set(snapshot.pages.map((page) => page.id)));
            toast("Local workspace restored", { kind: "success", description: `Resumed ${snapshot.files.length} ${snapshot.files.length === 1 ? "file" : "files"} from this browser.` });
          }
        }
      } catch {
        // A fresh workspace is still fully usable when IndexedDB is unavailable.
      } finally {
        if (active) setReady(true);
      }
    };
    void bootstrap();
    return () => {
      active = false;
      clearPdfDocumentCache();
    };
  }, [ingestFiles, toast, tool.id]);

  useEffect(() => {
    if (!ready || !files.length) return;
    const timer = window.setTimeout(() => {
      void saveSession({ tool: tool.id, files, pages, imageOrder, selectedIds: [...selected], zoom, savedAt: Date.now() }).catch(() => undefined);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [ready, files, pages, imageOrder, selected, zoom, tool.id]);

  useEffect(() => {
    setSelected((current) => {
      const existing = new Set(pages.map((page) => page.id));
      const next = new Set([...current].filter((id) => existing.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [pages]);

  const undo = useCallback(() => {
    if (!history.length) return;
    const previous = history[history.length - 1];
    pagesRef.current = previous;
    setRedoStack((current) => [pages, ...current].slice(0, 50));
    setPages(previous);
    setHistory((current) => current.slice(0, -1));
  }, [history, pages]);

  const redo = useCallback(() => {
    if (!redoStack.length) return;
    const next = redoStack[0];
    pagesRef.current = next;
    setHistory((current) => [...current, pages].slice(-50));
    setPages(next);
    setRedoStack((current) => current.slice(1));
  }, [pages, redoStack]);

  const deleteIds = useCallback((ids: Set<string>) => {
    if (!ids.size) return;
    commitPages((current) => current.filter((page) => !ids.has(page.id)));
  }, [commitPages]);

  const rotateIds = useCallback((ids: Set<string>) => {
    if (!ids.size) return;
    commitPages((current) => current.map((page) => ids.has(page.id) ? { ...page, rotation: (page.rotation + 90) % 360 } : page));
  }, [commitPages]);

  const duplicateIds = useCallback((ids: Set<string>) => {
    if (!ids.size) return;
    const duplicates = new Set<string>();
    commitPages((current) => current.flatMap((page) => {
      if (!ids.has(page.id)) return [page];
      const copy = { ...page, id: uid("page") };
      duplicates.add(copy.id);
      return [page, copy];
    }));
    setSelected(duplicates);
  }, [commitPages]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable) return;
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && event.key.toLowerCase() === "z" && editable) {
        event.preventDefault();
        if (event.shiftKey) redo(); else undo();
      } else if (modifier && event.key.toLowerCase() === "a" && selectable) {
        event.preventDefault();
        setSelected(new Set(pages.map((page) => page.id)));
      } else if ((event.key === "Delete" || event.key === "Backspace") && editable && selected.size) {
        event.preventDefault();
        deleteIds(selected);
      } else if (event.key === "Escape") {
        setPreviewId(null);
        setSidebarOpen(false);
      } else if (previewId && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        const index = pages.findIndex((page) => page.id === previewId);
        const nextIndex = index + (event.key === "ArrowRight" ? 1 : -1);
        if (pages[nextIndex]) setPreviewId(pages[nextIndex].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteIds, editable, pages, previewId, redo, selectable, selected, undo]);

  const selectPage = (id: string, event: ReactMouseEvent, toggle = false) => {
    const index = pages.findIndex((page) => page.id === id);
    if (event.shiftKey && selectionAnchor.current) {
      const anchor = pages.findIndex((page) => page.id === selectionAnchor.current);
      if (anchor >= 0) {
        const [start, end] = anchor < index ? [anchor, index] : [index, anchor];
        setSelected(new Set(pages.slice(start, end + 1).map((page) => page.id)));
        return;
      }
    }
    if (event.metaKey || event.ctrlKey || toggle) {
      setSelected((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      });
    } else setSelected(new Set([id]));
    selectionAnchor.current = id;
  };

  const applyRange = () => {
    try {
      if (!pages.length) return;
      const expression = settings.splitRange.trim() || `1-${pages.length}`;
      const numbers = parsePageRanges(expression, pages.length);
      const wanted = new Set(numbers);
      setSelected(new Set(pages.filter((page) => wanted.has(page.sourceIndex + 1)).map((page) => page.id)));
      update({ splitRange: expression });
      toast(`${numbers.length} ${numbers.length === 1 ? "page" : "pages"} selected`, { kind: "success" });
    } catch (error) {
      toast("Check the page range", { kind: "error", description: error instanceof Error ? error.message : "Use a format such as 1-3, 5, 8-10." });
    }
  };

  const reorderFiles = (sourceId: string, targetId: string) => {
    const nextFiles = reorder(files, sourceId, targetId);
    setFiles(nextFiles);
    const order = new Map(nextFiles.map((file, index) => [file.id, index]));
    commitPages((current) => [...current].sort((a, b) => (order.get(a.sourceId) ?? 0) - (order.get(b.sourceId) ?? 0)));
  };

  const removeFile = (id: string) => {
    setFiles((current) => current.filter((file) => file.id !== id));
    commitPages((current) => current.filter((page) => page.sourceId !== id));
  };

  const removeImage = (id: string) => {
    setFiles((current) => current.filter((file) => file.id !== id));
    setImageOrder((current) => current.filter((item) => item !== id));
    setProcessed(null);
  };

  const reorderImages = (sourceId: string, targetId: string) => {
    setImageOrder((current) => reorder(current.map((id) => ({ id })), sourceId, targetId).map((item) => item.id));
    setProcessed(null);
  };

  const moveImage = (sourceId: string, targetId: string) => reorderImages(sourceId, targetId);

  const startOver = async () => {
    if (processing) {
      toast("Let the current job finish", { description: "Your output is almost ready. You can clear the workspace afterward." });
      return;
    }
    if (files.length && !window.confirm("Clear this local workspace? Your original files will not be changed.")) return;
    await clearSession(tool.id).catch(() => undefined);
    clearPdfDocumentCache();
    setFiles([]);
    setPages([]);
    setImageOrder([]);
    setSelected(new Set());
    setHistory([]);
    setRedoStack([]);
    setProcessed(null);
    setPreviewId(null);
  };

  const onFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) void ingestFiles(Array.from(event.target.files));
    event.target.value = "";
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) void ingestFiles(Array.from(event.dataTransfer.files));
  };

  const process = async () => {
    if (!files.length || processing) return;
    let jobPages = pages;
    if ((tool.id === "split" && settings.splitMode === "combined") || tool.id === "pdf-to-image") {
      jobPages = pages.filter((page) => selected.has(page.id));
      if (!jobPages.length) {
        toast("Select at least one page", { kind: "error", description: "Click page cards or apply a page range first." });
        return;
      }
    }
    if (tool.id === "protect") {
      if (settings.protectPassword.length < 8) {
        toast("Use a stronger open password", { kind: "error", description: "Enter at least 8 characters; a longer passphrase is recommended." });
        return;
      }
      if (settings.protectPassword !== settings.protectConfirm) {
        toast("Passwords do not match", { kind: "error", description: "Confirm the open password before encrypting." });
        return;
      }
    }
    if (!["protect", "unlock", "image-to-pdf"].includes(tool.id) && !jobPages.length) {
      toast("There are no pages to process", { kind: "error" });
      return;
    }

    const options: JobOptions = {};
    if (tool.id === "split") options.splitMode = settings.splitMode;
    if (tool.id === "pdf-to-image") options.imageOutput = { format: settings.imageFormat, dpi: settings.dpi, quality: settings.jpegQuality };
    if (tool.id === "image-to-pdf") options.imagePdf = { pageSize: settings.pageSize, orientation: settings.orientation, margin: settings.margin };
    if (tool.id === "compress") options.compression = { preset: settings.compressionPreset };
    if (tool.id === "watermark") options.watermark = {
      text: settings.watermarkText,
      fontSize: settings.watermarkSize,
      opacity: settings.watermarkOpacity,
      rotation: settings.watermarkRotation,
      position: settings.watermarkPosition,
      color: settings.watermarkColor,
      pageNumbers: settings.pageNumbers,
      numberPosition: settings.numberPosition,
      numberFormat: settings.numberFormat,
      stripMetadata: settings.stripMetadata,
    };
    if (tool.id === "protect") options.protect = {
      password: settings.protectPassword,
      ownerPassword: settings.ownerPassword,
      allowPrinting: settings.allowPrinting,
      allowCopying: settings.allowCopying,
      allowModifying: settings.allowModifying,
    };
    if (tool.id === "unlock") options.password = settings.unlockPassword;

    setProcessing(true);
    setProgress(0);
    setStage("Starting local Web Worker");
    try {
      const result = await processPdfJob({
        kind: tool.id,
        files: files.map(({ id, name, type, data }) => ({ id, name, type, data })),
        pages: jobPages,
        imageOrder,
        options,
      }, (value, label) => { setProgress(value); setStage(label); });
      const blob = new Blob([result.data], { type: result.mime });
      const output = { blob, name: result.name, beforeSize: result.beforeSize, afterSize: result.afterSize, pageCount: result.pageCount };
      setProcessed(output);
      downloadBlob(blob, result.name);
      if (tool.id === "protect") update({ protectPassword: "", protectConfirm: "", ownerPassword: "" });
      if (tool.id === "unlock") update({ unlockPassword: "" });
      toast("Finished on your device", { kind: "success", description: `${result.name} is ready. No document data was uploaded.` });
    } catch (error) {
      toast("Couldn’t finish this document", { kind: "error", description: friendlyPdfError(error) });
    } finally {
      setProcessing(false);
    }
  };

  const previewIndex = pages.findIndex((page) => page.id === previewId);
  const previewPage = pages[previewIndex];
  const previewSource = previewPage ? files.find((file) => file.id === previewPage.sourceId) : undefined;
  const accept = tool.accept === "pdf" ? ".pdf,application/pdf" : ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
  const orderedImages = useMemo(() => imageOrder.map((id) => files.find((file) => file.id === id)).filter((file): file is SourceFile => Boolean(file)), [files, imageOrder]);

  const renderOverlay = tool.id === "watermark" ? (page: PageItem, index: number): ReactNode => {
    const [vertical, horizontal] = settings.watermarkPosition.includes("-") ? settings.watermarkPosition.split("-") : ["center", settings.watermarkPosition];
    const top = vertical === "top" ? "14%" : vertical === "bottom" ? "86%" : "50%";
    const left = horizontal === "left" ? "16%" : horizontal === "right" ? "84%" : "50%";
    const number = settings.numberFormat === "n" ? `${index + 1}` : settings.numberFormat === "page-n" ? `Page ${index + 1}` : `${index + 1} / ${pages.length}`;
    void page;
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {settings.watermarkText.trim() && <span className="absolute whitespace-nowrap font-bold leading-none" style={{ left, top, color: settings.watermarkColor, opacity: settings.watermarkOpacity, fontSize: Math.max(7, settings.watermarkSize * (zoom / 650)), transform: `translate(-50%, -50%) rotate(${settings.watermarkRotation}deg)` }}>{settings.watermarkText}</span>}
        {settings.pageNumbers && <span className="absolute bottom-[3%] text-[8px] text-black/60" style={{ left: settings.numberPosition === "bottom-left" ? "7%" : settings.numberPosition === "bottom-right" ? "auto" : "50%", right: settings.numberPosition === "bottom-right" ? "7%" : "auto", transform: settings.numberPosition === "bottom-center" ? "translateX(-50%)" : undefined }}>{number}</span>}
      </div>
    );
  } : undefined;

  return (
    <main className="h-dvh overflow-hidden bg-[#eceee7] text-[#20241e]">
      <header className="relative z-40 flex h-16 items-center gap-3 border-b border-black/[.08] bg-[#fbfcf8] px-3 sm:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-2 text-xs font-bold text-[#596151] transition hover:bg-black/[.04]" title="Back to all tools"><ArrowLeft size={16} /><span className="hidden sm:inline">All tools</span></Link>
        <div className="h-6 w-px bg-black/10" />
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ color: tool.color, background: tool.softColor }}><ToolIcon name={tool.icon} size={18} /></span>
        <div className="min-w-0"><h1 className="truncate text-sm font-bold tracking-[-.025em]">{tool.name}</h1><p className="hidden truncate text-[10px] text-[#8c9387] sm:block">{tool.description}</p></div>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="mr-2 hidden items-center gap-1.5 rounded-full bg-[#eff6e5] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.07em] text-[#63794a] xl:flex"><ShieldCheck size={12} /> 100% processed locally</span>
          {editable && <><Button variant="ghost" size="icon" onClick={undo} disabled={!history.length} title="Undo (Ctrl/⌘ Z)"><Undo2 size={17} /></Button><Button variant="ghost" size="icon" onClick={redo} disabled={!redoStack.length} title="Redo (Ctrl/⌘ Shift Z)"><Redo2 size={17} /></Button><div className="mx-1 h-6 w-px bg-black/10" /></>}
          <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => inputRef.current?.click()}><Plus size={14} /> {files.length && !tool.multiple ? "Replace" : "Add files"}</Button>
          <Button variant="ghost" size="sm" className="hidden md:inline-flex" onClick={() => void startOver()}>Start over</Button>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen((value) => !value)} title="Toggle output settings">{sidebarOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}</Button>
        </div>
      </header>

      <input ref={inputRef} type="file" accept={accept} multiple={tool.multiple} onChange={onFileInput} className="hidden" />

      <div className="grid h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="relative flex min-w-0 flex-col">
          <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-black/[.07] bg-[#f5f6f1] px-3 py-2 sm:px-5">
            {selectable && pages.length > 0 && <>
              <Button variant="ghost" size="sm" onClick={() => setSelected(selected.size === pages.length ? new Set() : new Set(pages.map((page) => page.id)))}><span className={cn("flex size-3.5 items-center justify-center rounded border", selected.size === pages.length ? "border-[#74962f] bg-[#86ad3a] text-white" : "border-black/20")}><Check size={10} /></span>{selected.size === pages.length ? "Clear" : "Select all"}</Button>
              <span className="text-[10px] font-semibold text-[#858d7e]">{selected.size} selected</span>
              <div className="mx-1 h-5 w-px bg-black/10" />
            </>}
            {editable && selected.size > 0 && <div className="flex items-center gap-1">
              <Button variant="soft" size="sm" onClick={() => rotateIds(selected)}><RotateCw size={13} /><span className="hidden sm:inline">Rotate</span></Button>
              <Button variant="soft" size="sm" onClick={() => duplicateIds(selected)}><Copy size={13} /><span className="hidden sm:inline">Duplicate</span></Button>
              <Button variant="danger" size="sm" onClick={() => deleteIds(selected)}><Trash2 size={13} /><span className="hidden sm:inline">Delete</span></Button>
            </div>}
            <div className="ml-auto flex items-center gap-2">
              <button type="button" onClick={() => setZoom((value) => Math.max(105, value - 20))} disabled={zoom <= 105} className="rounded-md p-1 text-[#737c6c] hover:bg-black/5 disabled:opacity-30" aria-label="Zoom out"><ZoomOut size={16} /></button>
              <input aria-label="Thumbnail zoom" type="range" min={105} max={255} step={10} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="h-1 w-20 cursor-pointer accent-[#66765a] sm:w-28" />
              <button type="button" onClick={() => setZoom((value) => Math.min(255, value + 20))} disabled={zoom >= 255} className="rounded-md p-1 text-[#737c6c] hover:bg-black/5 disabled:opacity-30" aria-label="Zoom in"><ZoomIn size={16} /></button>
              <span className="hidden w-9 text-[9px] font-semibold text-[#8a9283] sm:inline">{Math.round((zoom / 155) * 100)}%</span>
            </div>
          </div>

          <div
            className={cn("thin-scrollbar relative min-h-0 flex-1 overflow-y-auto p-4 transition sm:p-6", dragging && "bg-[#e7f3d4]")}
            onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDragging(true); } }}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
            onDrop={onDrop}
          >
            {dragging && <div className="pointer-events-none absolute inset-4 z-30 flex items-center justify-center rounded-3xl border-2 border-dashed border-[#7da13e] bg-[#eff9df]/90 text-sm font-bold text-[#59762e]"><Upload size={20} className="mr-2" /> Drop to add files locally</div>}

            {!ready || loadingFiles ? (
              <div className="flex h-full flex-col items-center justify-center text-center"><span className="size-8 animate-spin rounded-full border-2 border-black/10 border-t-[#789c39]" /><p className="mt-4 text-sm font-semibold text-[#6f7768]">Reading your files locally…</p><p className="mt-1 text-xs text-[#969d90]">Building page previews with PDF.js</p></div>
            ) : !files.length ? (
              <div className="mx-auto flex min-h-full max-w-2xl items-center py-8">
                <div className="w-full rounded-[26px] border border-dashed border-black/15 bg-white/55 px-6 py-12 text-center shadow-[0_15px_50px_rgba(40,45,35,.04)] sm:px-12">
                  <span className="mx-auto flex size-16 items-center justify-center rounded-[20px]" style={{ color: tool.color, background: tool.softColor }}><ToolIcon name={tool.icon} size={29} /></span>
                  <h2 className="mt-6 text-2xl font-bold tracking-[-.04em]">{tool.accept === "pdf" ? "Drop a PDF to begin" : "Drop images to create your PDF"}</h2>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#7b8375]">{tool.detail}</p>
                  <Button variant="accent" size="lg" className="mt-7" onClick={() => inputRef.current?.click()}><Plus size={17} /> Choose {tool.accept === "pdf" ? "PDF" : "images"}</Button>
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] font-semibold text-[#8c9485]"><span className="flex items-center gap-1.5"><ShieldCheck size={12} /> No upload</span><span>Local reload recovery</span><span>{tool.accept === "pdf" ? "PDF" : "JPG · PNG · WebP"}</span></div>
                </div>
              </div>
            ) : tool.id === "image-to-pdf" ? (
              <div className="mx-auto max-w-[1400px]"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-bold">Image sequence</h2><p className="mt-1 text-[10px] text-[#8b9384]">Drag to reorder · {orderedImages.length} {orderedImages.length === 1 ? "page" : "pages"} in output</p></div><Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}><Plus size={14} /> Add images</Button></div><ImageGrid files={files} order={imageOrder} zoom={zoom} onReorder={moveImage} onDelete={removeImage} /></div>
            ) : pages.length ? (
              <div className="mx-auto max-w-[1500px]">
                {tool.id === "merge" && <FileQueue files={files} onReorder={reorderFiles} onRemove={removeFile} />}
                <PageGrid
                  pages={pages}
                  files={files}
                  selected={selected}
                  zoom={zoom}
                  editable={editable}
                  selectable={selectable}
                  onSelect={selectPage}
                  onRotate={(id) => rotateIds(new Set([id]))}
                  onDuplicate={(id) => duplicateIds(new Set([id]))}
                  onDelete={(id) => deleteIds(new Set([id]))}
                  onReorder={(sourceId, targetId) => commitPages((current) => reorder(current, sourceId, targetId))}
                  onPreview={setPreviewId}
                  renderOverlay={renderOverlay}
                />
                <div className="flex justify-center py-8"><Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}><Plus size={14} /> {tool.multiple ? "Add more PDFs" : "Replace PDF"}</Button></div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center p-6"><div className="max-w-sm text-center"><span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e4e9df] text-[#64715a]"><LockKeyhole size={25} /></span><h2 className="mt-5 text-lg font-bold">This document is encrypted</h2><p className="mt-2 break-words text-xs font-semibold text-[#6f7869]">{files[0]?.name}</p><p className="mt-3 text-sm leading-6 text-[#858d7e]">Enter its existing password in Output settings. Preview remains hidden until you unlock your own copy.</p><Button variant="outline" className="mt-5 lg:hidden" onClick={() => setSidebarOpen(true)}>Open password settings</Button></div></div>
            )}
          </div>
        </section>

        {sidebarOpen && <button type="button" aria-label="Close settings" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px] lg:hidden" />}
        <div className={cn("fixed bottom-0 right-0 top-16 z-50 w-[min(340px,92vw)] border-l border-black/[.08] shadow-2xl transition-transform duration-300 lg:static lg:z-auto lg:w-auto lg:shadow-none lg:transform-none", sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0")}>
          <ToolControls
            tool={tool}
            settings={settings}
            update={update}
            fileCount={files.length}
            pageCount={tool.id === "image-to-pdf" ? imageOrder.length : pages.length}
            selectedCount={selected.size}
            processing={processing}
            progress={progress}
            stage={stage}
            processed={processed}
            onProcess={() => void process()}
            onDownload={() => { if (processed) downloadBlob(processed.blob, processed.name); }}
            onApplyRange={applyRange}
          />
        </div>
      </div>

      {previewPage && previewSource && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#151814]/85 p-4 backdrop-blur-md rise-in" role="dialog" aria-modal="true" aria-label={`Preview page ${previewIndex + 1}`} onClick={() => setPreviewId(null)}>
          <div className="relative flex h-full w-full max-w-5xl flex-col" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between py-3 text-white"><div><p className="text-sm font-semibold">Page {previewIndex + 1} of {pages.length}</p><p className="mt-0.5 text-[10px] text-white/45">{previewSource.name} · original page {previewPage.sourceIndex + 1}</p></div><Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setPreviewId(null)}><X size={20} /></Button></div>
            <div className="thin-scrollbar flex min-h-0 flex-1 items-start justify-center overflow-auto rounded-xl bg-[#2c302a] p-4 sm:p-8"><div className="w-full max-w-[820px] shadow-2xl"><PdfThumbnail sourceId={previewSource.id} data={previewSource.data} pageIndex={previewPage.sourceIndex} rotation={previewPage.rotation} width={900} eager /></div></div>
            <div className="flex items-center justify-center gap-3 py-3"><Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" disabled={previewIndex <= 0} onClick={() => setPreviewId(pages[previewIndex - 1]?.id ?? null)}><ChevronLeft size={20} /></Button><span className="text-xs text-white/55">Use arrow keys to browse</span><Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" disabled={previewIndex >= pages.length - 1} onClick={() => setPreviewId(pages[previewIndex + 1]?.id ?? null)}><ChevronRight size={20} /></Button></div>
          </div>
        </div>
      )}
    </main>
  );
}
