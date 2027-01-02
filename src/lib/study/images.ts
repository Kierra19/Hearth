export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB upload cap

export function isValidImageDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("data:image/") &&
    value.length <= 450_000
  );
}

export async function readImageAsDataUrl(
  file: File,
  options?: { maxSize?: number; preserveTransparency?: boolean },
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please pick an image file (PNG, JPG, WebP, or SVG).");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("That image is larger than 15 MB. Pick a smaller image.");
  }

  // Keep small SVGs verbatim so vector logos stay crisp without rasterizing.
  if (file.type === "image/svg+xml" && file.size <= 90_000) {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Could not read that SVG."));
      };
      reader.onerror = () => reject(new Error("Could not read that SVG."));
      reader.readAsDataURL(file);
    });
    if (rawDataUrl.length <= 120_000) return rawDataUrl;
  }

  // Decode via object URL to avoid holding a large raw base64 string in RAM for big photos.
  const objectUrl = URL.createObjectURL(file);
  try {
    const maxSize = options?.maxSize ?? 256;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode that image."));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || maxSize;
    const height = img.naturalHeight || maxSize;
    const scale = Math.min(1, maxSize / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not resize that image on this device.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const mime =
      options?.preserveTransparency || file.type === "image/png" || file.type === "image/webp"
        ? "image/png"
        : "image/jpeg";
    const output =
      mime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.85);
    const finalDataUrl = output.length > 450_000 ? canvas.toDataURL("image/jpeg", 0.72) : output;

    // Release canvas backing memory immediately.
    canvas.width = 0;
    canvas.height = 0;
    return finalDataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
