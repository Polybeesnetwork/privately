"use client";

import dynamic from "next/dynamic";
import type { ToolDefinition } from "@/lib/tools";

const Workspace = dynamic(() => import("./workspace"), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center bg-[#f4f5ef]">
      <div className="text-center"><span className="mx-auto block size-8 animate-spin rounded-full border-2 border-black/10 border-t-[#789c39]" /><p className="mt-4 text-sm font-semibold text-[#6f7768]">Preparing your private workspace…</p></div>
    </div>
  ),
});

export default function WorkspaceLoader({ tool }: { tool: ToolDefinition }) {
  return <Workspace tool={tool} />;
}
