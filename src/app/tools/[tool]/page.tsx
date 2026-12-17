import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WorkspaceLoader from "@/components/tools/workspace-loader";
import { getTool, tools } from "@/lib/tools";

export function generateStaticParams() {
  return tools.map((tool) => ({ tool: tool.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const tool = getTool((await params).tool);
  if (!tool) return { title: "Tool not found" };
  return { title: tool.name, description: `${tool.detail} Processed entirely on your device with no uploads.` };
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const tool = getTool((await params).tool);
  if (!tool) notFound();
  return <WorkspaceLoader tool={tool} />;
}
