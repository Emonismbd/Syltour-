/**
 * Compresses an uploaded raster image file on the client using HTMLCanvasElement
 * into a compact WebP or JPEG Data URI suitable for direct Firestore persistence.
 */
export async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPEG, PNG, or WebP).');
  }
  if (file.type === 'image/svg+xml') {
    throw new Error('SVG files are not permitted. Please upload a JPEG, PNG, or WebP photo.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image file must be smaller than 12 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.82, 0.68, 0.54, 0.4];
    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const q of qualities) {
        const dataUrl = canvas.toDataURL(mime, q);
        if (
          (dataUrl.startsWith('data:image/webp;base64,') ||
            dataUrl.startsWith('data:image/jpeg;base64,')) &&
          dataUrl.length <= 240000
        ) {
          return dataUrl;
        }
      }
    }

    // Final downscaled fallback for unusually complex textures
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = Math.max(1, Math.round(width * 0.65));
    fallbackCanvas.height = Math.max(1, Math.round(height * 0.65));
    const fCtx = fallbackCanvas.getContext('2d');
    if (fCtx) {
      fCtx.drawImage(canvas, 0, 0, fallbackCanvas.width, fallbackCanvas.height);
      const compact = fallbackCanvas.toDataURL('image/jpeg', 0.55);
      if (compact.length <= 280000) {
        return compact;
      }
    }

    throw new Error('Compressed photo is still too large. Please pick a smaller image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
