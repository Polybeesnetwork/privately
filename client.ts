"use client";

import type { WorkerRequest, WorkerResponse, WorkerResult } from "./types";
import { uid } from "@/lib/utils";

export type ProgressHandler = (progress: number, stage: string) => void;

export function processPdfJob(
  request: Omit<WorkerRequest, "id">,
  onProgress: ProgressHandler,
): Promise<WorkerResult> {
  const id = uid("job");
  const worker = new Worker(new URL("../../workers/pdf.worker.ts", import.meta.url), {
    type: "module",
  });

  return new Promise((resolve, reject) => {
    const cleanup = () => worker.terminate();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.id !== id) return;
      if (message.type === "progress") {
        onProgress(message.progress, message.stage);
      } else if (message.type === "result") {
        cleanup();
        resolve(message.result);
      } else {
        cleanup();
        reject(new Error(message.message));
      }
    };
    worker.onerror = (event) => {
      cleanup();
      reject(new Error(event.message || "The local processing worker stopped unexpectedly."));
    };

    const files = request.files.map((file) => ({ ...file, data: file.data.slice(0) }));
    const payload: WorkerRequest = { ...request, files, id };
    const transfer = files.map((file) => file.data);
    worker.postMessage(payload, transfer);
  });
}
