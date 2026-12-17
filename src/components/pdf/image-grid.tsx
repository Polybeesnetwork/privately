"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, GripVertical, Image as ImageIcon, Trash2 } from "lucide-react";
import type { SourceFile } from "@/lib/pdf/types";
import { cn, formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function ImageCard({ file, index, total, zoom, dragged, dragOver, onDragStart, onDragEnd, onDragOver, onDrop, onMove, onDelete }: {
  file: SourceFile;
  index: number;
  total: number;
  zoom: number;
  dragged: boolean;
  dragOver: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  const [url, setUrl] = useState("");
  const [dimensions, setDimensions] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(new Blob([file.data], { type: file.type }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file.data, file.type]);

  return (
    <article
      draggable
      onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; onDragStart(); }}
      onDragEnd={onDragEnd}
      onDragOver={(event) => { event.preventDefault(); onDragOver(); }}
      onDrop={(event) => { event.preventDefault(); onDrop(); }}
      className={cn("group rounded-[14px] border bg-white p-2 transition-all", dragOver ? "border-[#82a83b] ring-2 ring-[#b8f244]/50" : "border-black/[.08]", dragged && "page-dragging")}
    >
      <div className="mb-2 flex h-6 items-center gap-1.5 px-1">
        <GripVertical size={14} className="cursor-grab text-[#9ba193]" />
        <span className="text-[11px] font-bold text-[#62695d]">{index + 1}</span>
        <span className="ml-auto text-[9px] text-[#969d91]">{dimensions}</span>
      </div>
      <div className="relative flex items-center justify-center overflow-hidden rounded-lg bg-[#eceee7]" style={{ aspectRatio: zoom < 150 ? "1 / 1" : "4 / 3" }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file.name} className="h-full w-full object-contain" onLoad={(event) => setDimensions(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`)} />
        ) : <ImageIcon className="text-[#a2a99d]" />}
      </div>
      <div className="px-1 pb-1 pt-3">
        <p className="truncate text-[11px] font-semibold" title={file.name}>{file.name}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[9px] text-[#92998d]">{formatBytes(file.size, 0)}</span>
          <div className="flex gap-0.5">
            <Button variant="ghost" size="iconSm" className="size-6" disabled={index === 0} onClick={() => onMove(-1)} title="Move earlier"><ArrowLeft size={12} /></Button>
            <Button variant="ghost" size="iconSm" className="size-6" disabled={index === total - 1} onClick={() => onMove(1)} title="Move later"><ArrowRight size={12} /></Button>
            <Button variant="ghost" size="iconSm" className="size-6 text-[#ad4a37]" onClick={onDelete} title="Remove image"><Trash2 size={12} /></Button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function ImageGrid({ files, order, zoom, onReorder, onDelete }: {
  files: SourceFile[];
  order: string[];
  zoom: number;
  onReorder: (sourceId: string, targetId: string) => void;
  onDelete: (id: string) => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const move = (id: string, direction: -1 | 1) => {
    const index = order.indexOf(id);
    const target = order[index + direction];
    if (target) onReorder(id, target);
  };
  return (
    <div className="grid items-start gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${zoom}px, 1fr))` }}>
      {order.map((id, index) => {
        const file = files.find((candidate) => candidate.id === id);
        if (!file) return null;
        return (
          <ImageCard
            key={id}
            file={file}
            index={index}
            total={order.length}
            zoom={zoom}
            dragged={dragged === id}
            dragOver={over === id}
            onDragStart={() => setDragged(id)}
            onDragEnd={() => { setDragged(null); setOver(null); }}
            onDragOver={() => setOver(id)}
            onDrop={() => { if (dragged && dragged !== id) onReorder(dragged, id); setDragged(null); setOver(null); }}
            onMove={(direction) => move(id, direction)}
            onDelete={() => onDelete(id)}
          />
        );
      })}
    </div>
  );
}
