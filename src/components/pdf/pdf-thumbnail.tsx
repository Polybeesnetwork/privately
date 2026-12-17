"use client";

import { useEffect, useRef, useState } from "react";
import { FileWarning, LoaderCircle } from "lucide-react";
import { getPdfDocument } from "@/lib/pdf/pdfjs";
import type { RenderTask } from "pdfjs-dist";
import { cn } from "@/lib/utils";

export default function PdfThumbnail({
  sourceId,
  data,
  pageIndex,
  rotation = 0,
  width = 340,
  eager = false,
  className,
}: {
  sourceId: string;
  data: ArrayBuffer;
  pageIndex: number;
  rotation?: number;
  width?: number;
  eager?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(eager);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    if (eager || visible || !containerRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [eager, visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    setLoading(true);
    setError(false);

    const render = async () => {
      try {
        const document = await getPdfDocument(sourceId, data);
        const page = await document.getPage(pageIndex + 1);
        if (cancelled) return;
        const angle = (((page.rotate + rotation) % 360) + 360) % 360;
        const baseViewport = page.getViewport({ scale: 1, rotation: angle });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (width * pixelRatio) / baseViewport.width;
        const viewport = page.getViewport({ scale, rotation: angle });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        setRatio(viewport.height / viewport.width);
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Canvas is unavailable");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        renderTask = page.render({
          canvas: null,
          canvasContext: context,
          viewport,
          background: "#ffffff",
        });
        await renderTask.promise;
        if (!cancelled) setLoading(false);
        page.cleanup();
      } catch (renderError) {
        if (!cancelled && !(renderError instanceof Error && renderError.name === "RenderingCancelledException")) {
          setError(true);
          setLoading(false);
        }
      }
    };
    void render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [visible, sourceId, data, pageIndex, rotation, width]);

  return (
    <div
      ref={containerRef}
      className={cn("relative flex w-full items-center justify-center overflow-hidden bg-[#e7e9e2]", className)}
      style={{ aspectRatio: `1 / ${ratio}` }}
    >
      <canvas ref={canvasRef} className={cn("block h-full w-full object-contain transition-opacity duration-300", loading ? "opacity-0" : "opacity-100")} />
      {loading && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#eceee7] text-[#9ba194]">
          <div className="h-2 w-1/2 rounded bg-black/[.045]" />
          <div className="h-2 w-2/3 rounded bg-black/[.045]" />
          <div className="h-2 w-1/3 rounded bg-black/[.045]" />
          <LoaderCircle size={15} className="spin absolute bottom-3 right-3" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#f4ece8] p-4 text-center text-[#a15a47]">
          <FileWarning size={23} strokeWidth={1.6} />
          <span className="text-[10px] font-semibold">Preview unavailable</span>
        </div>
      )}
    </div>
  );
}
