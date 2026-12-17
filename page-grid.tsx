"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { Check, Copy, Expand, GripVertical, RotateCw, Trash2 } from "lucide-react";
import PdfThumbnail from "./pdf-thumbnail";
import type { PageItem, SourceFile } from "@/lib/pdf/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function PageGrid({
  pages,
  files,
  selected,
  zoom,
  editable,
  selectable,
  onSelect,
  onRotate,
  onDuplicate,
  onDelete,
  onReorder,
  onPreview,
  renderOverlay,
}: {
  pages: PageItem[];
  files: SourceFile[];
  selected: Set<string>;
  zoom: number;
  editable: boolean;
  selectable: boolean;
  onSelect: (id: string, event: MouseEvent, toggle?: boolean) => void;
  onRotate: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onReorder: (sourceId: string, targetId: string) => void;
  onPreview: (id: string) => void;
  renderOverlay?: (page: PageItem, index: number) => ReactNode;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);

  return (
    <div className="grid items-start gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${zoom}px, 1fr))` }}>
      {pages.map((page, index) => {
        const source = files.find((file) => file.id === page.sourceId);
        if (!source) return null;
        const isSelected = selected.has(page.id);
        return (
          <article
            key={page.id}
            draggable={editable}
            onDragStart={(event) => {
              setDragged(page.id);
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", page.id);
            }}
            onDragEnd={() => { setDragged(null); setDragOver(null); }}
            onDragOver={(event) => {
              if (!editable || !dragged || dragged === page.id) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setDragOver(page.id);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged && dragged !== page.id) onReorder(dragged, page.id);
              setDragged(null);
              setDragOver(null);
            }}
            className={cn(
              "group relative min-w-0 select-none rounded-[14px] border bg-[#e9ebe4] p-2 shadow-[0_2px_5px_rgba(30,35,27,.04)] transition-all duration-200",
              isSelected ? "border-[#779b32] ring-2 ring-[#a5d74b]/45" : "border-black/[.08] hover:border-black/20 hover:shadow-[0_8px_20px_rgba(30,35,27,.08)]",
              dragged === page.id && "page-dragging",
              dragOver === page.id && "page-drag-over",
            )}
          >
            <div className="mb-2 flex h-6 items-center gap-1.5 px-0.5">
              {selectable && (
                <button
                  type="button"
                  aria-label={isSelected ? `Deselect page ${index + 1}` : `Select page ${index + 1}`}
                  aria-pressed={isSelected}
                  onClick={(event) => { event.stopPropagation(); onSelect(page.id, event, true); }}
                  className={cn(
                    "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition",
                    isSelected ? "border-[#789f31] bg-[#91bd39] text-white" : "border-black/20 bg-white text-transparent hover:border-[#789f31]",
                  )}
                >
                  <Check size={12} strokeWidth={3} />
                </button>
              )}
              {editable && <GripVertical size={14} className="shrink-0 cursor-grab text-[#9ba193] active:cursor-grabbing" />}
              <span className="text-[11px] font-bold text-[#62695d]">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate text-right text-[9px] font-medium text-[#93998e]" title={source.name}>
                {files.length > 1 ? source.name : `Original ${page.sourceIndex + 1}`}
              </span>
              {page.rotation !== 0 && <span className="rounded bg-black/[.06] px-1 py-0.5 text-[8px] font-bold text-[#69715f]">{page.rotation}°</span>}
            </div>

            <div
              className="relative cursor-pointer overflow-hidden rounded-[8px] bg-white shadow-sm"
              onClick={(event) => selectable && onSelect(page.id, event)}
              onDoubleClick={() => onPreview(page.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPreview(page.id); } }}
              aria-label={`Preview page ${index + 1}`}
            >
              <PdfThumbnail sourceId={source.id} data={source.data} pageIndex={page.sourceIndex} rotation={page.rotation} width={Math.max(260, zoom * 2)} />
              {renderOverlay?.(page, index)}
              <div className="absolute inset-x-0 bottom-0 flex translate-y-2 items-center justify-center gap-1 bg-gradient-to-t from-black/45 to-transparent p-2 pt-7 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <Button type="button" variant="ghost" size="iconSm" className="size-7 bg-white/90 text-[#30362d] hover:bg-white" onClick={(event) => { event.stopPropagation(); onPreview(page.id); }} title="Large preview"><Expand size={13} /></Button>
                {editable && (
                  <>
                    <Button type="button" variant="ghost" size="iconSm" className="size-7 bg-white/90 text-[#30362d] hover:bg-white" onClick={(event) => { event.stopPropagation(); onRotate(page.id); }} title="Rotate 90° clockwise"><RotateCw size={13} /></Button>
                    <Button type="button" variant="ghost" size="iconSm" className="size-7 bg-white/90 text-[#30362d] hover:bg-white" onClick={(event) => { event.stopPropagation(); onDuplicate(page.id); }} title="Duplicate page"><Copy size={13} /></Button>
                    <Button type="button" variant="ghost" size="iconSm" className="size-7 bg-white/90 text-[#a74431] hover:bg-white" onClick={(event) => { event.stopPropagation(); onDelete(page.id); }} title="Delete page"><Trash2 size={13} /></Button>
                  </>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
