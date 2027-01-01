import { AttachedImage } from '../types/chat';

const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.82;
const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function processImageFile(file: File): Promise<AttachedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  // Load into an HTMLImageElement to resize oversized phone camera photos cleanly
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not process this image format.'));
    el.src = dataUrl;
  });

  let width = img.naturalWidth;
  let height = img.naturalHeight;
  const needsResize = width > MAX_DIMENSION || height > MAX_DIMENSION;
  const canKeepOriginal = ALLOWED_MIMES.includes(file.type) && !needsResize && file.size < 1_500_000;

  if (canKeepOriginal) {
    const commaIdx = dataUrl.indexOf(',');
    return {
      dataUrl,
      base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '',
      mimeType: file.type,
      name: file.name,
    };
  }

  if (width > height && width > MAX_DIMENSION) {
    height = Math.round((height * MAX_DIMENSION) / width);
    width = MAX_DIMENSION;
  } else if (height > MAX_DIMENSION) {
    width = Math.round((width * MAX_DIMENSION) / height);
    height = MAX_DIMENSION;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is unavailable in this browser.');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const outputMime = 'image/jpeg';
  const compressedUrl = canvas.toDataURL(outputMime, JPEG_QUALITY);
  const commaIdx = compressedUrl.indexOf(',');

  return {
    dataUrl: compressedUrl,
    base64: commaIdx >= 0 ? compressedUrl.slice(commaIdx + 1) : '',
    mimeType: outputMime,
    name: file.name,
  };
}
