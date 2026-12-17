"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Cpu,
  Download,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  WifiOff,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/controls";
import { ToolIcon } from "@/components/tool-icon";
import { useToast } from "@/components/ui/toast";
import { categories, getTool, suggestTools, tools, type ToolId } from "@/lib/tools";
import { stageFiles } from "@/lib/session";
import { cn, formatBytes } from "@/lib/utils";

const faqs = [
  {
    question: "Are my PDFs uploaded to a server?",
    answer: "No. Files are read with browser APIs and processed in local Web Workers using pdf-lib, PDF.js, and canvas. There is no file-upload endpoint. The only network requests are for the application code itself; document bytes and passwords are never included in requests.",
  },
  {
    question: "Why can a compressed PDF occasionally be larger?",
    answer: "Some PDFs are already highly optimized, and lossless rebuilding cannot guarantee a smaller file. Balanced and Extreme re-encode pages as JPEG images, which usually reduces image-heavy scans but can enlarge vector documents. Privately always reports exact before and after sizes so you can decide before downloading.",
  },
  {
    question: "Does Protect PDF create a real password?",
    answer: "Yes. It uses the PDF standard security handler with AES-256 encryption, an open password, and optional owner permissions. Unlock PDF requires the correct existing password; it does not bypass passwords, certificates, or enterprise DRM.",
  },
  {
    question: "What happens when I reload a workspace?",
    answer: "Your current files, page order, rotations, and image order are saved in this browser’s IndexedDB so you can resume after a reload. Tool preferences are stored in localStorage. Use Start over to clear that workspace. Nothing is synchronized to an account or another device.",
  },
  {
    question: "Are there file-size limits?",
    answer: "There is no imposed upload limit because there is no upload. Practical limits depend on available device memory. High-DPI image conversion and Extreme/Balanced compression are the most memory-intensive tasks, especially on phones.",
  },
];

function isPdf(file: File) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}
function isImage(file: File) {
  return /^image\/(jpeg|png|webp)$/.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export default function LandingHub() {
  const router = useRouter();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [dropped, setDropped] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [opening, setOpening] = useState<ToolId | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "/" && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tools.filter((tool) => {
      const inCategory = category === "All" || tool.category === category;
      const haystack = [tool.name, tool.description, tool.detail, ...tool.keywords].join(" ").toLowerCase();
      return inCategory && (!needle || haystack.includes(needle));
    });
  }, [query, category]);

  const pdfCount = dropped.filter(isPdf).length;
  const imageCount = dropped.filter(isImage).length;
  const suggestions = suggestTools(pdfCount, imageCount);

  const receiveFiles = (list: FileList | File[]) => {
    const incoming = Array.from(list);
    const valid = incoming.filter((file) => isPdf(file) || isImage(file));
    if (valid.length !== incoming.length) {
      toast("Some files were skipped", { kind: "error", description: "Choose PDF, JPG, PNG, or WebP files." });
    }
    if (valid.length) {
      setDropped(valid);
      requestAnimationFrame(() => document.getElementById("file-suggestions")?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  };

  const openTool = async (id: ToolId) => {
    setOpening(id);
    try {
      if (dropped.length) await stageFiles(dropped);
      router.push(`/tools/${id}`);
    } catch {
      setOpening(null);
      toast("Could not prepare your workspace", { kind: "error", description: "Browser storage may be unavailable. You can still open a tool and choose files there." });
      router.push(`/tools/${id}`);
    }
  };

  return (
    <main className="overflow-hidden">
      <header className="relative z-30 mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <a href="#top" className="flex items-center gap-2.5" aria-label="Privately home">
          <span className="relative flex size-8 items-center justify-center rounded-[10px] bg-[#1d211c] text-[#b8f244]">
            <ShieldCheck size={18} strokeWidth={2.2} />
          </span>
          <span className="text-[19px] font-bold tracking-[-.04em]">privately<span className="text-[#79a422]">.</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-[13px] font-semibold text-[#62685e] md:flex" aria-label="Main navigation">
          <a className="transition hover:text-black" href="#tools">All tools</a>
          <a className="transition hover:text-black" href="#privacy">How privacy works</a>
          <a className="transition hover:text-black" href="#answers">Answers</a>
        </nav>
        <a href="#tools" className="group flex items-center gap-2 rounded-full border border-black/10 bg-white/65 px-4 py-2 text-xs font-bold transition hover:border-black/20 hover:bg-white">
          Open toolbox <ArrowDown size={14} className="transition-transform group-hover:translate-y-0.5" />
        </a>
      </header>

      <section id="top" className="relative mx-auto max-w-[1440px] px-5 pb-16 pt-8 sm:px-8 lg:px-12 lg:pb-24 lg:pt-14">
        <div className="pointer-events-none absolute -right-20 -top-32 size-[520px] rounded-full bg-[#dff5b8]/45 blur-[100px]" />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.02fr_.98fr] lg:gap-16">
          <div className="relative z-10">
            <div className="rise-in mb-7 inline-flex items-center gap-2 rounded-full border border-[#b7c69e] bg-[#f8fbeF] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.1em] text-[#53623f]" style={{ animationDelay: "60ms" }}>
              <span className="size-1.5 rounded-full bg-[#79a82b] shadow-[0_0_0_4px_rgba(121,168,43,.12)]" />
              Private by architecture, not by promise
            </div>
            <h1 className="rise-in max-w-[720px] text-balance text-[clamp(3.2rem,6.2vw,6.6rem)] font-semibold leading-[.91] tracking-[-.07em]" style={{ animationDelay: "120ms" }}>
              PDF tools.<br />
              <span className="editorial font-normal italic tracking-[-.045em] text-[#65715a]">Zero uploads.</span>
            </h1>
            <p className="rise-in mt-7 max-w-[560px] text-balance text-[17px] leading-7 text-[#656c61] sm:text-lg" style={{ animationDelay: "200ms" }}>
              Merge, compress, convert, and secure important documents without giving them to anyone. Powerful enough for real work. Private enough for your most sensitive files.
            </p>
            <div className="rise-in mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold text-[#596052]" style={{ animationDelay: "260ms" }}>
              <span className="flex items-center gap-2"><Check size={15} className="text-[#6c9820]" /> No account</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-[#6c9820]" /> No file tracking</span>
              <span className="flex items-center gap-2"><Check size={15} className="text-[#6c9820]" /> Free, local processing</span>
            </div>
          </div>

          <div className="rise-in relative" style={{ animationDelay: "220ms" }}>
            <div className="absolute -left-8 -top-10 hidden w-36 rotate-[-9deg] rounded-lg border border-black/[.06] bg-white p-3 shadow-xl xl:block float-sheet" style={{ "--sheet-rotate": "-9deg" } as React.CSSProperties}>
              <div className="mb-3 h-1.5 w-10 rounded bg-[#ee6c52]" />
              <div className="space-y-1.5"><div className="h-1 rounded bg-black/10" /><div className="h-1 w-4/5 rounded bg-black/10" /><div className="h-1 rounded bg-black/10" /><div className="h-1 w-2/3 rounded bg-black/10" /></div>
            </div>
            <div
              className={cn(
                "relative rounded-[28px] border border-white/10 bg-[#1e231e] p-3 text-white shadow-[0_35px_90px_rgba(38,45,31,.22)] transition-all duration-300",
                dragging && "drop-active",
              )}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
              onDrop={(event) => { event.preventDefault(); setDragging(false); receiveFiles(event.dataTransfer.files); }}
            >
              <div className="dot-paper relative overflow-hidden rounded-[20px] border border-dashed border-white/20 px-6 py-10 text-center sm:px-10 sm:py-12">
                <input
                  ref={inputRef}
                  type="file"
                  className="hidden"
                  multiple
                  accept=".pdf,application/pdf,.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={(event) => { if (event.target.files) receiveFiles(event.target.files); event.target.value = ""; }}
                />
                <div className="relative mx-auto mb-6 flex size-16 items-center justify-center">
                  <svg className="absolute inset-0 size-full text-[#b8f244]/40" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="29" stroke="currentColor" strokeWidth="1" strokeDasharray="4 5" className="orbit-dash" /></svg>
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-[#b8f244] text-[#1d2812] shadow-[0_8px_28px_rgba(184,242,68,.2)]"><Upload size={21} /></span>
                </div>
                <h2 className="text-[22px] font-semibold tracking-[-.035em]">Drop files. Choose a tool.</h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-white/55">PDFs and images are recognized on your device. We’ll suggest what you can do next.</p>
                <Button variant="accent" size="lg" className="mt-6" onClick={() => inputRef.current?.click()}>
                  Choose files <ArrowUpRight size={17} />
                </Button>
                <p className="mt-5 text-[10px] font-semibold uppercase tracking-[.12em] text-white/35">PDF · JPG · PNG · WEBP &nbsp;—&nbsp; nothing is uploaded</p>
              </div>
            </div>
            <div className="absolute -bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-black/[.06] bg-white px-4 py-2.5 text-[11px] font-bold text-[#4d5844] shadow-lg">
              <Lock size={13} className="text-[#719d28]" /> 100% processed locally in your browser
            </div>
          </div>
        </div>

        {dropped.length > 0 && (
          <div id="file-suggestions" className="relative z-20 mt-14 rounded-[24px] border border-[#cbd6ba] bg-[#fbfdf6] p-5 shadow-[0_18px_60px_rgba(45,60,32,.08)] rise-in sm:p-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[.12em] text-[#77816c]">Files ready on this device</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {dropped.slice(0, 4).map((file, index) => (
                    <span key={`${file.name}-${index}`} className="flex max-w-[250px] items-center gap-2 rounded-lg border border-black/[.07] bg-white px-3 py-2 text-xs font-semibold">
                      {isPdf(file) ? <FileText size={14} className="shrink-0 text-[#e15c43]" /> : <ImageIcon size={14} className="shrink-0 text-[#2783ad]" />}
                      <span className="truncate">{file.name}</span><span className="text-[#92998d]">{formatBytes(file.size, 0)}</span>
                    </span>
                  ))}
                  {dropped.length > 4 && <Badge>+{dropped.length - 4} more</Badge>}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDropped([])}><X size={14} /> Clear files</Button>
            </div>
            <div className="mt-5 border-t border-black/[.06] pt-5">
              <p className="mb-3 text-sm font-semibold">Recommended next steps</p>
              {pdfCount > 0 && imageCount > 0 && <p className="mb-3 text-xs text-[#8b641c]">Mixed files detected. Each tool will use only its supported file type.</p>}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {suggestions.map((id) => {
                  const tool = getTool(id)!;
                  return (
                    <button key={id} type="button" onClick={() => openTool(id)} className="group flex items-center gap-3 rounded-xl border border-black/[.07] bg-white p-3 text-left transition hover:-translate-y-0.5 hover:border-black/15 hover:shadow-md">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ color: tool.color, background: tool.softColor }}><ToolIcon name={tool.icon} size={19} /></span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{tool.name}</span><span className="block truncate text-xs text-[#7b8275]">{opening === id ? "Preparing local workspace…" : tool.description}</span></span>
                      <ChevronRight size={16} className="text-[#92998c] transition-transform group-hover:translate-x-1" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="border-y border-black/[.065] bg-white/45">
        <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-x divide-black/[.065] px-5 sm:px-8 lg:grid-cols-4 lg:px-12">
          {[
            { icon: WifiOff, value: "No upload traffic", label: "files stay off the network" },
            { icon: Cpu, value: "Web Workers", label: "keep the interface fluid" },
            { icon: HardDrive, value: "Local session", label: "resume after a reload" },
            { icon: Zap, value: "No waiting room", label: "your device does the work" },
          ].map(({ icon: Icon, value, label }) => (
            <div key={value} className="flex items-center gap-3 px-3 py-5 sm:px-6 lg:py-6">
              <Icon size={19} className="shrink-0 text-[#789d38]" strokeWidth={1.7} />
              <div><p className="text-xs font-bold sm:text-sm">{value}</p><p className="mt-0.5 hidden text-[11px] text-[#7d8478] sm:block">{label}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="tools" className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[.16em] text-[#78943f]">The complete local toolbox</p>
            <h2 className="text-balance text-4xl font-semibold tracking-[-.055em] sm:text-5xl">One private space for<br className="hidden sm:block" /> every PDF task.</h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-[#71786d]">Every card opens a full workspace with live page previews, precise controls, progress reporting, and a real downloadable result.</p>
        </div>

        <div className="sticky top-3 z-20 mt-10 flex flex-col gap-3 rounded-2xl border border-black/[.07] bg-[#f4f5ef]/90 p-3 shadow-[0_8px_30px_rgba(40,45,35,.05)] backdrop-blur-xl md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#858c80]" />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search merge, rotate, JPG, password…"
              aria-label="Search PDF tools"
              className="h-11 w-full rounded-xl border border-transparent bg-white pl-10 pr-16 text-sm outline-none transition placeholder:text-[#959c90] focus:border-[#b4ca8b] focus:ring-3 focus:ring-[#b8f244]/20"
            />
            {query ? <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-[#858c80] hover:bg-black/5" aria-label="Clear search"><X size={15} /></button> : <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-black/10 bg-[#f5f6f1] px-2 py-0.5 text-[10px] text-[#8b9286]">/</kbd>}
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {categories.map((item) => (
              <button key={item} onClick={() => setCategory(item)} className={cn("h-9 rounded-lg px-3.5 text-xs font-bold transition", category === item ? "bg-[#20241f] text-white shadow-sm" : "text-[#747b70] hover:bg-black/5")}>{item}</button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tool, index) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => openTool(tool.id)}
              className="group relative flex min-h-[245px] flex-col overflow-hidden rounded-[22px] border border-black/[.075] bg-white/65 p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-black/15 hover:bg-white hover:shadow-[0_20px_50px_rgba(40,45,35,.09)]"
            >
              <div className="absolute right-0 top-0 size-32 translate-x-10 -translate-y-12 rounded-full opacity-0 blur-3xl transition-opacity duration-300 group-hover:opacity-30" style={{ background: tool.color }} />
              <div className="flex items-start justify-between">
                <span className="flex size-12 items-center justify-center rounded-[15px] transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105" style={{ color: tool.color, background: tool.softColor }}><ToolIcon name={tool.icon} size={23} /></span>
                <span className="flex size-8 items-center justify-center rounded-full border border-black/[.07] text-[#777f72] transition-all group-hover:border-[#20241f] group-hover:bg-[#20241f] group-hover:text-white"><ArrowUpRight size={15} /></span>
              </div>
              <h3 className="mt-6 text-[20px] font-bold tracking-[-.035em]">{tool.name}</h3>
              <p className="mt-2 text-sm font-medium leading-6 text-[#6d7468]">{tool.description}</p>
              <p className="mt-auto pt-4 text-xs leading-5 text-[#92988e]">{tool.detail}</p>
              <span className="sr-only">Open {tool.name}</span>
              <span className="absolute bottom-0 left-0 h-[3px] w-0 transition-all duration-500 group-hover:w-full" style={{ background: tool.color, transitionDelay: `${index * 10}ms` }} />
            </button>
          ))}
        </div>
        {filtered.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-black/15 py-16 text-center">
            <Search size={28} className="mx-auto text-[#9da497]" />
            <h3 className="mt-4 font-bold">No tools match “{query}”</h3>
            <p className="mt-2 text-sm text-[#7c8377]">Try “image”, “password”, “rotate”, or clear your filters.</p>
            <Button variant="outline" className="mt-5" onClick={() => { setQuery(""); setCategory("All"); }}>Show all tools</Button>
          </div>
        )}
      </section>

      <section id="privacy" className="relative bg-[#1d211c] py-20 text-white lg:py-28">
        <div className="pointer-events-none absolute inset-0 opacity-[.055] grid-paper" />
        <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-[.85fr_1.15fr] lg:gap-20">
            <div>
              <Badge className="border-white/10 bg-white/[.06] text-[#c4cda9]"><ShieldCheck size={13} className="text-[#b8f244]" /> Verifiable by design</Badge>
              <h2 className="mt-6 text-balance text-4xl font-semibold leading-[1.04] tracking-[-.055em] sm:text-5xl">Your document’s journey ends where it started.</h2>
              <p className="mt-6 max-w-md text-[15px] leading-7 text-white/55">There is no upload spinner because there is no upload. Open your browser’s network inspector: document bytes never become a request payload.</p>
              <div className="mt-8 flex items-center gap-3 text-xs text-white/45"><Lock size={15} className="text-[#b8f244]" /> Passwords are processed in memory and never stored.</div>
            </div>
            <div className="grid gap-3">
              {[
                { step: "01", icon: FileText, title: "Read on your device", text: "The File API reads your document into browser memory. PDF.js builds page previews from that local copy." },
                { step: "02", icon: Cpu, title: "Work off the main thread", text: "A dedicated Web Worker performs copying, rendering, compression, ZIP packaging, and encryption while the editor remains responsive." },
                { step: "03", icon: Download, title: "Download directly", text: "The result becomes a local Blob. You choose where to save it; there is no server-side output folder or expiring download link." },
              ].map(({ step, icon: Icon, title, text }) => (
                <div key={step} className="group grid grid-cols-[44px_1fr] gap-4 rounded-2xl border border-white/[.08] bg-white/[.035] p-5 transition hover:bg-white/[.055] sm:grid-cols-[48px_48px_1fr] sm:items-center sm:p-6">
                  <span className="text-xs font-bold text-[#b8f244]/60">{step}</span>
                  <span className="hidden size-11 items-center justify-center rounded-xl bg-white/[.07] text-[#b8f244] sm:flex"><Icon size={20} /></span>
                  <div><h3 className="font-semibold tracking-[-.02em]">{title}</h3><p className="mt-1.5 text-sm leading-6 text-white/45">{text}</p></div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-3">
            {[
              ["Light compression", "Lossless object rebuilding; keeps text and vectors selectable."],
              ["Balanced / Extreme", "Re-encodes pages as JPEG. Text becomes part of the page image."],
              ["Unlock PDF", "Requires your valid password. No password cracking or DRM bypass."],
            ].map(([title, text]) => <div key={title} className="bg-[#22271f] p-5"><p className="text-xs font-bold text-white/85">{title}</p><p className="mt-2 text-xs leading-5 text-white/40">{text}</p></div>)}
          </div>
        </div>
      </section>

      <section id="answers" className="mx-auto max-w-[1100px] scroll-mt-10 px-5 py-20 sm:px-8 lg:py-28">
        <div className="grid gap-10 md:grid-cols-[.7fr_1.3fr] md:gap-16">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#78943f]">Good to know</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-[-.055em]">Plain answers.<br /><span className="editorial font-normal italic text-[#6f7966]">No fine print.</span></h2>
            <p className="mt-5 text-sm leading-6 text-[#757c70]">The details matter when documents are confidential. Here is exactly what each part of the local workflow means.</p>
          </div>
          <div className="divide-y divide-black/[.08] border-y border-black/[.08]">
            {faqs.map((faq, index) => (
              <details key={faq.question} className="group py-1" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-left text-[15px] font-bold tracking-[-.015em] marker:hidden">
                  {faq.question}<span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-black/10 text-lg font-normal text-[#7d8577] transition group-open:rotate-45 group-open:bg-[#e8f5d0]">+</span>
                </summary>
                <p className="max-w-2xl pb-6 pr-8 text-sm leading-7 text-[#6f766a]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 pb-8 sm:px-8 lg:px-12">
        <div className="relative overflow-hidden rounded-[28px] bg-[#dff2bd] px-6 py-12 text-center sm:px-12 lg:py-16">
          <Sparkles className="absolute left-[8%] top-8 text-[#94b65a]/50" size={32} strokeWidth={1} />
          <FileText className="absolute bottom-5 right-[9%] rotate-12 text-[#94b65a]/50" size={48} strokeWidth={1} />
          <h2 className="relative text-balance text-3xl font-semibold tracking-[-.05em] sm:text-4xl">Keep the document. Skip the upload.</h2>
          <p className="relative mx-auto mt-3 max-w-lg text-sm leading-6 text-[#64734f]">Choose a tool and finish the job on your own device. No sign-up stands between your file and the result.</p>
          <Button size="lg" className="relative mt-7" onClick={() => document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" })}>Explore all nine tools <ArrowRight size={17} /></Button>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-8 text-xs text-[#858c80] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <div className="flex items-center gap-2 font-bold text-[#30362d]"><ShieldCheck size={15} /> privately<span className="-ml-2 text-[#79a422]">.</span></div>
        <p>Built for confidential work. Files never leave your browser.</p>
        <div className="flex gap-5"><a href="#privacy" className="hover:text-black">Privacy architecture</a><a href="#tools" className="hover:text-black">Tools</a></div>
      </footer>
    </main>
  );
}
