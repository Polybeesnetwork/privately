import type { ToolId } from "@/lib/tools";

export type SourceFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  data: ArrayBuffer;
  pageCount: number;
  encrypted?: boolean;
};

export type PageItem = {
  id: string;
  sourceId: string;
  sourceIndex: number;
  rotation: number;
};

export type WorkerFile = Pick<SourceFile, "id" | "name" | "type" | "data">;

export type WatermarkOptions = {
  text: string;
  fontSize: number;
  opacity: number;
  rotation: number;
  position: string;
  color: string;
  pageNumbers: boolean;
  numberPosition: "bottom-left" | "bottom-center" | "bottom-right";
  numberFormat: "n" | "n-of-total" | "page-n";
  stripMetadata: boolean;
};

export type ImagePdfOptions = {
  pageSize: "a4" | "letter" | "fit";
  orientation: "auto" | "portrait" | "landscape";
  margin: number;
};

export type ImageOutputOptions = {
  format: "png" | "jpeg";
  dpi: number;
  quality: number;
};

export type CompressionOptions = {
  preset: "light" | "balanced" | "extreme";
};

export type ProtectOptions = {
  password: string;
  ownerPassword: string;
  allowPrinting: boolean;
  allowCopying: boolean;
  allowModifying: boolean;
};

export type JobOptions = {
  splitMode?: "combined" | "separate";
  watermark?: WatermarkOptions;
  imagePdf?: ImagePdfOptions;
  imageOutput?: ImageOutputOptions;
  compression?: CompressionOptions;
  protect?: ProtectOptions;
  password?: string;
};

export type WorkerRequest = {
  id: string;
  kind: ToolId;
  files: WorkerFile[];
  pages: PageItem[];
  imageOrder?: string[];
  options: JobOptions;
};

export type WorkerResult = {
  data: ArrayBuffer;
  name: string;
  mime: string;
  beforeSize?: number;
  afterSize?: number;
  pageCount?: number;
};

export type WorkerProgress = {
  id: string;
  type: "progress";
  progress: number;
  stage: string;
};

export type WorkerSuccess = {
  id: string;
  type: "result";
  result: WorkerResult;
};

export type WorkerFailure = {
  id: string;
  type: "error";
  message: string;
};

export type WorkerResponse = WorkerProgress | WorkerSuccess | WorkerFailure;

export type SessionSnapshot = {
  tool: ToolId;
  files: SourceFile[];
  pages: PageItem[];
  imageOrder: string[];
  selectedIds?: string[];
  zoom?: number;
  savedAt: number;
};

export type ProcessedFile = {
  blob: Blob;
  name: string;
  beforeSize?: number;
  afterSize?: number;
  pageCount?: number;
};
