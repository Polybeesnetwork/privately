"use client";

import type { ReactNode } from "react";
import { Check, ChevronRight, Download, FileCheck2, Info, LoaderCircle, Lock, ShieldCheck } from "lucide-react";
import type { ProcessedFile } from "@/lib/pdf/types";
import type { ToolDefinition } from "@/lib/tools";
import { Button } from "@/components/ui/button";
import { Input, Label, Progress, Select, Slider, Switch } from "@/components/ui/controls";
import { cn, formatBytes } from "@/lib/utils";

export type WorkspaceSettings = {
  splitMode: "combined" | "separate";
  splitRange: string;
  imageFormat: "png" | "jpeg";
  dpi: number;
  jpegQuality: number;
  pageSize: "a4" | "letter" | "fit";
  orientation: "auto" | "portrait" | "landscape";
  margin: number;
  compressionPreset: "light" | "balanced" | "extreme";
  watermarkText: string;
  watermarkSize: number;
  watermarkOpacity: number;
  watermarkRotation: number;
  watermarkPosition: string;
  watermarkColor: string;
  pageNumbers: boolean;
  numberPosition: "bottom-left" | "bottom-center" | "bottom-right";
  numberFormat: "n" | "n-of-total" | "page-n";
  stripMetadata: boolean;
  protectPassword: string;
  protectConfirm: string;
  ownerPassword: string;
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModifying: boolean;
  unlockPassword: string;
};

export const defaultSettings: WorkspaceSettings = {
  splitMode: "combined",
  splitRange: "",
  imageFormat: "png",
  dpi: 144,
  jpegQuality: 0.88,
  pageSize: "a4",
  orientation: "auto",
  margin: 24,
  compressionPreset: "balanced",
  watermarkText: "CONFIDENTIAL",
  watermarkSize: 52,
  watermarkOpacity: 0.18,
  watermarkRotation: -35,
  watermarkPosition: "center",
  watermarkColor: "#d9382b",
  pageNumbers: false,
  numberPosition: "bottom-center",
  numberFormat: "n-of-total",
  stripMetadata: false,
  protectPassword: "",
  protectConfirm: "",
  ownerPassword: "",
  allowPrinting: true,
  allowCopying: false,
  allowModifying: false,
  unlockPassword: "",
};

function Section({ title, children, description }: { title: string; children?: ReactNode; description?: string }) {
  return (
    <section className="border-b border-black/[.07] px-5 py-5">
      <h3 className="text-xs font-bold tracking-[-.01em] text-[#363c33]">{title}</h3>
      {description && <p className="mt-1.5 text-[11px] leading-[1.65] text-[#878e81]">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function ToggleRow({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div><p className="text-xs font-semibold text-[#4d5549]">{label}</p>{description && <p className="mt-1 text-[10px] leading-4 text-[#92998d]">{description}</p>}</div>
      <Switch checked={checked} onCheckedChange={onChange} label={label} />
    </div>
  );
}

function Choice({ active, title, text, onClick }: { active: boolean; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn("w-full rounded-xl border p-3 text-left transition", active ? "border-[#88aa4b] bg-[#f4f9e9] ring-1 ring-[#b8f244]/45" : "border-black/[.08] bg-white hover:border-black/20")}>
      <span className="flex items-center justify-between text-xs font-bold"><span>{title}</span><span className={cn("flex size-4 items-center justify-center rounded-full border", active ? "border-[#749632] bg-[#86ad3a] text-white" : "border-black/15 text-transparent")}><Check size={10} strokeWidth={3} /></span></span>
      <span className="mt-1 block text-[10px] leading-4 text-[#858d7f]">{text}</span>
    </button>
  );
}

export default function ToolControls({
  tool,
  settings,
  update,
  fileCount,
  pageCount,
  selectedCount,
  processing,
  progress,
  stage,
  processed,
  onProcess,
  onDownload,
  onApplyRange,
}: {
  tool: ToolDefinition;
  settings: WorkspaceSettings;
  update: (patch: Partial<WorkspaceSettings>) => void;
  fileCount: number;
  pageCount: number;
  selectedCount: number;
  processing: boolean;
  progress: number;
  stage: string;
  processed: ProcessedFile | null;
  onProcess: () => void;
  onDownload: () => void;
  onApplyRange: () => void;
}) {
  const saved = processed?.beforeSize && processed.afterSize !== undefined
    ? ((processed.beforeSize - processed.afterSize) / processed.beforeSize) * 100
    : null;

  return (
    <aside className="flex h-full min-h-0 flex-col bg-[#fbfcf8]">
      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-black/[.07] px-5 py-5">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-[#78826c]"><ShieldCheck size={13} className="text-[#7b9e3e]" /> Output settings</div>
          <p className="mt-2 text-[11px] leading-5 text-[#8b9285]">{fileCount || 0} {fileCount === 1 ? "file" : "files"} · {pageCount} {pageCount === 1 ? "page" : "pages"} ready locally</p>
        </div>

        {tool.id === "merge" && (
          <Section title="Combine in visual order" description="The page canvas is the final document order. Drag individual pages across file boundaries or use the document-order row above it.">
            <div className="rounded-xl bg-[#f0f2eb] p-3 text-[11px] leading-5 text-[#727a6d]">Rotations and deleted pages are included in the merged output. Duplicated pages remain independent.</div>
          </Section>
        )}

        {tool.id === "split" && (
          <>
            <Section title="Extraction mode">
              <Choice active={settings.splitMode === "combined"} title="One PDF from selected pages" text="Keeps selected pages in their current visual order." onClick={() => update({ splitMode: "combined" })} />
              <Choice active={settings.splitMode === "separate"} title="Every page as a separate PDF" text="Creates one PDF per page and packages all pages in a ZIP." onClick={() => update({ splitMode: "separate" })} />
            </Section>
            {settings.splitMode === "combined" && (
              <Section title="Page ranges" description="Use original page numbers. Combine commas and ranges, for example 1-3, 5, 8-10.">
                <Label htmlFor="page-ranges">Range expression</Label>
                <div className="flex gap-2">
                  <Input id="page-ranges" value={settings.splitRange} onChange={(event) => update({ splitRange: event.target.value })} placeholder={`1-${Math.max(1, pageCount)}`} onKeyDown={(event) => { if (event.key === "Enter") onApplyRange(); }} />
                  <Button variant="soft" onClick={onApplyRange}>Apply</Button>
                </div>
                <p className="text-[11px] text-[#7e8678]"><strong className="text-[#3e4638]">{selectedCount}</strong> of {pageCount} pages selected. You can also click page cards.</p>
              </Section>
            )}
          </>
        )}

        {tool.id === "organize" && (
          <Section title="Page editing" description="All changes are non-destructive until export. Use the canvas controls or select several pages for bulk actions.">
            <div className="grid grid-cols-2 gap-2 text-[10px] text-[#737b6e]">
              <div className="rounded-lg bg-[#f0f2eb] p-3"><strong className="mb-1 block text-[#343b30]">Delete</strong>Remove selected pages</div>
              <div className="rounded-lg bg-[#f0f2eb] p-3"><strong className="mb-1 block text-[#343b30]">Ctrl / ⌘ Z</strong>Undo last page edit</div>
              <div className="rounded-lg bg-[#f0f2eb] p-3"><strong className="mb-1 block text-[#343b30]">Drag</strong>Reorder any page</div>
              <div className="rounded-lg bg-[#f0f2eb] p-3"><strong className="mb-1 block text-[#343b30]">Double-click</strong>Open a large preview</div>
            </div>
          </Section>
        )}

        {tool.id === "pdf-to-image" && (
          <>
            <Section title="Image format" description={`${selectedCount} selected ${selectedCount === 1 ? "page" : "pages"} will be rendered. The download is a ZIP containing one image per page.`}>
              <div className="grid grid-cols-2 gap-2">
                <Choice active={settings.imageFormat === "png"} title="PNG" text="Lossless; ideal for text and interface pages." onClick={() => update({ imageFormat: "png" })} />
                <Choice active={settings.imageFormat === "jpeg"} title="JPG" text="Smaller; ideal for scans and photographs." onClick={() => update({ imageFormat: "jpeg" })} />
              </div>
            </Section>
            <Section title="Resolution & quality">
              <div><div className="mb-2 flex justify-between"><Label className="mb-0">Output resolution</Label><span className="text-xs font-bold">{settings.dpi} DPI</span></div><Slider min={72} max={300} step={36} value={settings.dpi} onChange={(event) => update({ dpi: Number(event.target.value) })} /><div className="mt-2 flex justify-between text-[9px] text-[#92998c]"><span>72 · screen</span><span>300 · print</span></div></div>
              {settings.imageFormat === "jpeg" && <div><div className="mb-2 flex justify-between"><Label className="mb-0">JPEG quality</Label><span className="text-xs font-bold">{Math.round(settings.jpegQuality * 100)}%</span></div><Slider min={0.4} max={1} step={0.02} value={settings.jpegQuality} onChange={(event) => update({ jpegQuality: Number(event.target.value) })} /></div>}
            </Section>
          </>
        )}

        {tool.id === "image-to-pdf" && (
          <>
            <Section title="Page size" description="Each image becomes one page. Images are scaled proportionally and centered without cropping.">
              <Label htmlFor="page-size">Paper format</Label>
              <Select id="page-size" value={settings.pageSize} onChange={(event) => update({ pageSize: event.target.value as WorkspaceSettings["pageSize"] })}>
                <option value="a4">A4 · 210 × 297 mm</option><option value="letter">US Letter · 8.5 × 11 in</option><option value="fit">Fit to each image · 96 DPI</option>
              </Select>
              {settings.pageSize !== "fit" && <>
                <div><Label htmlFor="orientation">Orientation</Label><Select id="orientation" value={settings.orientation} onChange={(event) => update({ orientation: event.target.value as WorkspaceSettings["orientation"] })}><option value="auto">Automatic per image</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></Select></div>
                <div><div className="mb-2 flex justify-between"><Label className="mb-0">Page margin</Label><span className="text-xs font-bold">{settings.margin} pt</span></div><Slider min={0} max={72} step={6} value={settings.margin} onChange={(event) => update({ margin: Number(event.target.value) })} /></div>
              </>}
            </Section>
            <Section title="Image handling" description="JPG and PNG data is embedded directly. WebP is decoded to lossless PNG in the worker so every common PDF reader can display it." />
          </>
        )}

        {tool.id === "compress" && (
          <Section title="Compression preset" description="The result is never called smaller unless the bytes are smaller. Every result includes an exact before-and-after comparison.">
            <Choice active={settings.compressionPreset === "light"} title="Light · lossless" text="Rebuilds objects and streams. Keeps selectable text and vectors; savings may be modest." onClick={() => update({ compressionPreset: "light" })} />
            <Choice active={settings.compressionPreset === "balanced"} title="Balanced · 120 DPI" text="Re-encodes pages as 78% quality JPEG. Best for typical scanned documents." onClick={() => update({ compressionPreset: "balanced" })} />
            <Choice active={settings.compressionPreset === "extreme"} title="Extreme · 80 DPI" text="Re-encodes pages as 52% quality JPEG for the strongest size reduction." onClick={() => update({ compressionPreset: "extreme" })} />
            {settings.compressionPreset !== "light" && <div className="flex gap-2 rounded-xl bg-[#fff6e5] p-3 text-[10px] leading-[1.65] text-[#886627]"><Info size={14} className="mt-0.5 shrink-0" /><p>This preset rasterizes every page. Text will no longer be selectable and links or form fields will not remain interactive.</p></div>}
          </Section>
        )}

        {tool.id === "watermark" && (
          <>
            <Section title="Watermark text">
              <div><Label htmlFor="watermark-text">Text</Label><Input id="watermark-text" value={settings.watermarkText} maxLength={80} onChange={(event) => update({ watermarkText: event.target.value })} placeholder="CONFIDENTIAL" /></div>
              <div className="grid grid-cols-[1fr_54px] gap-3"><div><div className="mb-2 flex justify-between"><Label className="mb-0">Font size</Label><span className="text-xs font-bold">{settings.watermarkSize} pt</span></div><Slider min={10} max={144} value={settings.watermarkSize} onChange={(event) => update({ watermarkSize: Number(event.target.value) })} /></div><div><Label htmlFor="stamp-color">Color</Label><input id="stamp-color" type="color" value={settings.watermarkColor} onChange={(event) => update({ watermarkColor: event.target.value })} className="h-10 w-full cursor-pointer rounded-lg border border-black/10 bg-white p-1" /></div></div>
              <div><div className="mb-2 flex justify-between"><Label className="mb-0">Opacity</Label><span className="text-xs font-bold">{Math.round(settings.watermarkOpacity * 100)}%</span></div><Slider min={0.03} max={1} step={0.01} value={settings.watermarkOpacity} onChange={(event) => update({ watermarkOpacity: Number(event.target.value) })} /></div>
              <div><div className="mb-2 flex justify-between"><Label className="mb-0">Rotation</Label><span className="text-xs font-bold">{settings.watermarkRotation}°</span></div><Slider min={-180} max={180} step={5} value={settings.watermarkRotation} onChange={(event) => update({ watermarkRotation: Number(event.target.value) })} /></div>
              <div><Label>Position on page</Label><div className="grid w-[126px] grid-cols-3 gap-1 rounded-xl bg-[#eef0e9] p-2">{["top-left","top-center","top-right","center-left","center","center-right","bottom-left","bottom-center","bottom-right"].map((position) => <button key={position} type="button" aria-label={position.replace("-", " ")} onClick={() => update({ watermarkPosition: position })} className={cn("flex aspect-square items-center justify-center rounded-md border transition", settings.watermarkPosition === position ? "border-[#8dac4c] bg-white shadow-sm" : "border-transparent hover:bg-white/60")}><span className={cn("size-1.5 rounded-full", settings.watermarkPosition === position ? "bg-[#71952f]" : "bg-black/20")} /></button>)}</div></div>
            </Section>
            <Section title="Page numbers">
              <ToggleRow label="Add page numbers" description="Vector text placed inside the bottom margin." checked={settings.pageNumbers} onChange={(value) => update({ pageNumbers: value })} />
              {settings.pageNumbers && <div className="grid grid-cols-2 gap-2"><div><Label htmlFor="number-format">Format</Label><Select id="number-format" value={settings.numberFormat} onChange={(event) => update({ numberFormat: event.target.value as WorkspaceSettings["numberFormat"] })}><option value="n">1</option><option value="n-of-total">1 / 10</option><option value="page-n">Page 1</option></Select></div><div><Label htmlFor="number-position">Alignment</Label><Select id="number-position" value={settings.numberPosition} onChange={(event) => update({ numberPosition: event.target.value as WorkspaceSettings["numberPosition"] })}><option value="bottom-left">Left</option><option value="bottom-center">Center</option><option value="bottom-right">Right</option></Select></div></div>}
            </Section>
            <Section title="Document privacy"><ToggleRow label="Strip common metadata" description="Removes Info dictionary fields and the XMP metadata stream." checked={settings.stripMetadata} onChange={(value) => update({ stripMetadata: value })} /></Section>
          </>
        )}

        {tool.id === "protect" && (
          <>
            <Section title="AES-256 encryption" description="Creates a real open password using the PDF 2.0 standard security handler. Passwords are never included in local session storage.">
              <div><Label htmlFor="protect-password">Open password</Label><Input id="protect-password" type="password" autoComplete="new-password" value={settings.protectPassword} onChange={(event) => update({ protectPassword: event.target.value })} placeholder="At least 8 characters" /></div>
              <div><Label htmlFor="protect-confirm">Confirm password</Label><Input id="protect-confirm" type="password" autoComplete="new-password" value={settings.protectConfirm} onChange={(event) => update({ protectConfirm: event.target.value })} placeholder="Repeat password" /></div>
              {settings.protectPassword && <p className={cn("text-[10px]", settings.protectPassword.length >= 12 ? "text-[#668d2c]" : "text-[#9b762c]")}>{settings.protectPassword.length < 8 ? "Use at least 8 characters; 12+ is recommended." : settings.protectPassword.length < 12 ? "Valid length. A longer passphrase is more resistant to guessing." : "Good passphrase length. Store it somewhere safe."}</p>}
              <div><Label htmlFor="owner-password">Owner password <span className="font-normal normal-case tracking-normal">(optional)</span></Label><Input id="owner-password" type="password" autoComplete="new-password" value={settings.ownerPassword} onChange={(event) => update({ ownerPassword: event.target.value })} placeholder="Defaults to open password" /></div>
            </Section>
            <Section title="Reader permissions" description="Conforming PDF readers honor these restrictions. Accessibility extraction remains enabled.">
              <ToggleRow label="Allow high-resolution printing" checked={settings.allowPrinting} onChange={(value) => update({ allowPrinting: value })} />
              <ToggleRow label="Allow copying text & images" checked={settings.allowCopying} onChange={(value) => update({ allowCopying: value })} />
              <ToggleRow label="Allow editing & form filling" checked={settings.allowModifying} onChange={(value) => update({ allowModifying: value })} />
            </Section>
          </>
        )}

        {tool.id === "unlock" && (
          <Section title="Your existing password" description="The document is decrypted in this tab and saved without its encryption dictionary. This does not crack passwords or bypass DRM.">
            <div><Label htmlFor="unlock-password">PDF password</Label><Input id="unlock-password" type="password" autoComplete="current-password" value={settings.unlockPassword} onChange={(event) => update({ unlockPassword: event.target.value })} placeholder="Leave blank for owner-only locks" onKeyDown={(event) => { if (event.key === "Enter") onProcess(); }} /></div>
            <div className="flex gap-2 rounded-xl bg-[#edf4e8] p-3 text-[10px] leading-[1.65] text-[#66755a]"><Lock size={14} className="mt-0.5 shrink-0" /><p>Your password is used only for this job and is never saved with the resumable workspace.</p></div>
          </Section>
        )}

        {processed && (
          <div className="m-4 rounded-2xl border border-[#c8d9ae] bg-[#f0f8e4] p-4 rise-in">
            <div className="flex items-center gap-2 text-xs font-bold text-[#496527]"><FileCheck2 size={17} /> Your file is ready</div>
            <p className="mt-2 break-words text-[11px] font-semibold text-[#5c6c4c]">{processed.name}</p>
            <p className="mt-1 text-[10px] text-[#819071]">{formatBytes(processed.blob.size)}{processed.pageCount ? ` · ${processed.pageCount} ${processed.pageCount === 1 ? "item" : "items"}` : ""}</p>
            {saved !== null && processed.beforeSize !== undefined && processed.afterSize !== undefined && <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[#d6e3c4] py-3 text-center"><div><p className="text-[9px] uppercase text-[#87967a]">Before</p><p className="mt-1 text-[11px] font-bold">{formatBytes(processed.beforeSize)}</p></div><div><p className="text-[9px] uppercase text-[#87967a]">After</p><p className="mt-1 text-[11px] font-bold">{formatBytes(processed.afterSize)}</p></div><div><p className="text-[9px] uppercase text-[#87967a]">Change</p><p className={cn("mt-1 text-[11px] font-bold", saved >= 0 ? "text-[#568021]" : "text-[#a26127]")}>{saved >= 0 ? `${saved.toFixed(1)}% saved` : `${Math.abs(saved).toFixed(1)}% larger`}</p></div></div>}
            <Button variant="outline" size="sm" className="mt-3 w-full border-[#b8cda0] bg-white/70" onClick={onDownload}><Download size={14} /> Download again</Button>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-black/[.08] bg-white/80 p-4 backdrop-blur-xl">
        {processing && <div className="mb-3"><div className="mb-2 flex items-center justify-between text-[10px]"><span className="truncate font-semibold text-[#6e7766]">{stage}</span><span className="ml-2 font-bold">{progress}%</span></div><Progress value={progress} /></div>}
        <Button variant="accent" size="lg" className="w-full" disabled={!fileCount || processing} onClick={onProcess}>
          {processing ? <LoaderCircle size={17} className="spin" /> : processed ? <ChevronRight size={17} /> : <Download size={17} />}
          {processing ? "Processing locally…" : processed ? `Run ${tool.shortName} again` : tool.action}
        </Button>
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[9px] font-semibold text-[#8a9283]"><ShieldCheck size={11} /> No upload · no server copy · no account</p>
      </div>
    </aside>
  );
}
