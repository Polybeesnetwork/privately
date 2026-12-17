"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, FileText, GripVertical, Trash2 } from "lucide-react";
import type { SourceFile } from "@/lib/pdf/types";
import { cn, formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export default function FileQueue({ files, onReorder, onRemove }: {
  files: SourceFile[];
  onReorder: (sourceId: string, targetId: string) => void;
  onRemove: (id: string) => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const move = (id: string, direction: -1 | 1) => {
    const index = files.findIndex((file) => file.id === id);
    const target = files[index + direction];
    if (target) onReorder(id, target.id);
  };
  return (
    <div className="mb-6 rounded-2xl border border-black/[.07] bg-white/65 p-3">
      <div className="mb-3 flex items-center justify-between px-1">
        <p className="text-[11px] font-bold uppercase tracking-[.1em] text-[#747c6f]">Document order</p>
        <p className="text-[10px] text-[#969d90]">Drag files or pages independently</p>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {files.map((file, index) => (
          <div
            key={file.id}
            draggable
            onDragStart={() => setDragged(file.id)}
            onDragEnd={() => { setDragged(null); setOver(null); }}
            onDragOver={(event) => { event.preventDefault(); setOver(file.id); }}
            onDrop={(event) => { event.preventDefault(); if (dragged && dragged !== file.id) onReorder(dragged, file.id); setDragged(null); setOver(null); }}
            className={cn("flex min-w-[250px] max-w-[310px] flex-1 items-center gap-2 rounded-xl border bg-white p-2.5 transition", over === file.id ? "border-[#83a944]" : "border-black/[.07]", dragged === file.id && "opacity-40")}
          >
            <GripVertical size={14} className="shrink-0 cursor-grab text-[#a0a69a]" />
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#fff0eb] text-[#df6046]"><FileText size={16} /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-bold" title={file.name}>{index + 1}. {file.name}</p><p className="mt-0.5 text-[9px] text-[#939a8e]">{file.pageCount} pages · {formatBytes(file.size, 0)}</p></div>
            <div className="flex shrink-0">
              <Button variant="ghost" size="iconSm" className="size-6" disabled={index === 0} onClick={() => move(file.id, -1)} title="Move file left"><ArrowLeft size={12} /></Button>
              <Button variant="ghost" size="iconSm" className="size-6" disabled={index === files.length - 1} onClick={() => move(file.id, 1)} title="Move file right"><ArrowRight size={12} /></Button>
              {files.length > 1 && <Button variant="ghost" size="iconSm" className="size-6 text-[#ae4b39]" onClick={() => onRemove(file.id)} title="Remove file"><Trash2 size={12} /></Button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
