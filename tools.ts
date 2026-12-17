export type ToolId =
  | "merge"
  | "split"
  | "organize"
  | "pdf-to-image"
  | "image-to-pdf"
  | "compress"
  | "watermark"
  | "protect"
  | "unlock";

export type ToolCategory = "Edit" | "Convert" | "Optimize" | "Security";

export type ToolDefinition = {
  id: ToolId;
  name: string;
  shortName: string;
  description: string;
  detail: string;
  category: ToolCategory;
  icon: string;
  color: string;
  softColor: string;
  accept: "pdf" | "image";
  multiple: boolean;
  action: string;
  keywords: string[];
};

export const tools: ToolDefinition[] = [
  {
    id: "merge",
    name: "Merge PDF",
    shortName: "Merge",
    description: "Combine documents in exactly the order you need.",
    detail: "Reorder whole files or individual pages, remove extras, and export one clean PDF.",
    category: "Edit",
    icon: "merge",
    color: "#ee5b3f",
    softColor: "#fff0eb",
    accept: "pdf",
    multiple: true,
    action: "Merge PDF",
    keywords: ["combine", "join", "concatenate", "binder"],
  },
  {
    id: "split",
    name: "Split PDF",
    shortName: "Split",
    description: "Extract a range, selected pages, or every page.",
    detail: "Use visual selection or precise ranges such as 1-3, 5, 8-10. Export separate pages as a ZIP.",
    category: "Edit",
    icon: "split",
    color: "#e24b78",
    softColor: "#fff0f5",
    accept: "pdf",
    multiple: false,
    action: "Extract pages",
    keywords: ["extract", "range", "separate", "pages", "zip"],
  },
  {
    id: "organize",
    name: "Organize PDF",
    shortName: "Organize",
    description: "Rotate, duplicate, delete, and rearrange pages.",
    detail: "A visual page editor with multi-select, drag ordering, 90° rotation, and full undo history.",
    category: "Edit",
    icon: "organize",
    color: "#7957d5",
    softColor: "#f3efff",
    accept: "pdf",
    multiple: false,
    action: "Save organized PDF",
    keywords: ["rotate", "delete", "duplicate", "reorder", "arrange"],
  },
  {
    id: "pdf-to-image",
    name: "PDF to image",
    shortName: "PDF to image",
    description: "Turn pages into crisp PNG or JPG images.",
    detail: "Choose pages, format, and up to 300 DPI. Every image is rendered locally and bundled into a ZIP.",
    category: "Convert",
    icon: "image",
    color: "#188a72",
    softColor: "#e9f8f3",
    accept: "pdf",
    multiple: false,
    action: "Convert to images",
    keywords: ["png", "jpg", "jpeg", "rasterize", "export", "dpi"],
  },
  {
    id: "image-to-pdf",
    name: "Image to PDF",
    shortName: "Image to PDF",
    description: "Make a polished PDF from JPG, PNG, and WebP.",
    detail: "Arrange images and choose A4, Letter, or original dimensions with orientation and margin controls.",
    category: "Convert",
    icon: "images",
    color: "#1683b5",
    softColor: "#eaf6fc",
    accept: "image",
    multiple: true,
    action: "Create PDF",
    keywords: ["jpg", "jpeg", "png", "webp", "photo", "a4", "letter"],
  },
  {
    id: "compress",
    name: "Compress PDF",
    shortName: "Compress",
    description: "Reduce file size with transparent quality controls.",
    detail: "Pick lossless Light or image-based Balanced and Extreme presets, then compare exact bytes saved.",
    category: "Optimize",
    icon: "compress",
    color: "#c47a16",
    softColor: "#fff7e7",
    accept: "pdf",
    multiple: false,
    action: "Compress PDF",
    keywords: ["reduce", "size", "optimize", "smaller", "quality"],
  },
  {
    id: "watermark",
    name: "Watermark & numbers",
    shortName: "Watermark",
    description: "Stamp text and page numbers without uploading.",
    detail: "Control wording, color, size, opacity, angle and placement. Optionally remove common metadata.",
    category: "Edit",
    icon: "watermark",
    color: "#d15e97",
    softColor: "#fff0f7",
    accept: "pdf",
    multiple: false,
    action: "Apply & download",
    keywords: ["stamp", "confidential", "page numbers", "metadata", "privacy"],
  },
  {
    id: "protect",
    name: "Protect PDF",
    shortName: "Protect",
    description: "Encrypt sensitive documents with AES-256.",
    detail: "Set a real open password and optional printing, copying, and editing permissions using modern encryption.",
    category: "Security",
    icon: "lock",
    color: "#4258c9",
    softColor: "#eef0ff",
    accept: "pdf",
    multiple: false,
    action: "Protect PDF",
    keywords: ["password", "encrypt", "aes", "secure", "permissions"],
  },
  {
    id: "unlock",
    name: "Unlock PDF",
    shortName: "Unlock",
    description: "Remove a password you know from your own PDF.",
    detail: "Decrypt a password-protected document locally and save an unencrypted copy. Your password stays on-device.",
    category: "Security",
    icon: "unlock",
    color: "#32705e",
    softColor: "#eaf5f0",
    accept: "pdf",
    multiple: false,
    action: "Unlock PDF",
    keywords: ["decrypt", "password", "remove security", "open"],
  },
];

export const categories: Array<"All" | ToolCategory> = ["All", "Edit", "Convert", "Optimize", "Security"];

export function getTool(id: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === id);
}

export function suggestTools(pdfCount: number, imageCount: number): ToolId[] {
  if (imageCount > 0 && pdfCount === 0) return ["image-to-pdf"];
  if (pdfCount > 1) return ["merge", "organize", "compress"];
  if (pdfCount === 1) return ["split", "organize", "compress", "pdf-to-image", "watermark"];
  return [];
}
