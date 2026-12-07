export interface CompressedPhotoResult {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB raw phone camera photo
const MAX_OUTPUT_DATA_URL_LEN = 500_000; // Strictly under 560,000 rule limit & Firestore 1 MiB doc cap
const MAX_OUTPUT_RAW_BYTES = 360_000; // Strictly under 400,000 rule limit

const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeImageDataUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  if (url.length < 30 || url.length > 560_000) return false;
  return SAFE_IMAGE_DATA_URL_REGEX.test(url);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(1, Math.floor((b64.length * 3) / 4) - padding);
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName.replace(/[^a-zA-Z0-9._\-\s]/g, '').trim();
  const base = cleaned || 'photo.jpg';
  return base.slice(0, 120);
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file. Please select a valid JPEG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses and resizes a user-selected image file client-side so it fits safely
 * inside a dedicated Firestore message_media document without quality loss on mobile/desktop.
 */
export async function compressPhotoForMessage(file: File): Promise<CompressedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, or WebP).');
  }
  if (file.size === 0) {
    throw new Error('Selected image file is empty.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Image is too large (maximum 15 MB before compression).');
  }

  const img = await loadImageFromFile(file);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    throw new Error('Invalid image dimensions.');
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser does not support image compression.');
  }

  const dimensionSteps = [1280, 1024, 800, 640];
  const qualitySteps = [0.82, 0.7, 0.58, 0.46, 0.36];
  const targetMime: 'image/jpeg' = 'image/jpeg';

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const width = Math.max(1, Math.round(origW * scale));
    const height = Math.max(1, Math.round(origH * scale));
    canvas.width = width;
    canvas.height = height;

    // Paint white background in case source PNG/WebP has alpha transparency
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualitySteps) {
      const dataUrl = canvas.toDataURL(targetMime, quality);
      const sizeBytes = estimateBase64Bytes(dataUrl);
      if (dataUrl.length <= MAX_OUTPUT_DATA_URL_LEN && sizeBytes <= MAX_OUTPUT_RAW_BYTES) {
        const safeName = sanitizeFileName(file.name.replace(/\.[^.]+$/, '') + '.jpg');
        return {
          dataUrl,
          mimeType: targetMime,
          fileName: safeName,
          width,
          height,
          sizeBytes,
        };
      }
    }
  }

  throw new Error('Unable to compress photo below size limit. Please choose a smaller image.');
}
