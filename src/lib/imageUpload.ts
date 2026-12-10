export const BANNER_PRESETS: Array<{
  id: string;
  label: string;
  cssBackground: string;
}> = [
  {
    id: 'purple-default',
    label: 'Collabry Violet',
    cssBackground: 'linear-gradient(125deg, #3B0764 0%, #5B21B6 42%, #7C3AED 78%, #8B5CF6 100%)',
  },
  {
    id: 'midnight-indigo',
    label: 'Midnight Indigo',
    cssBackground: 'linear-gradient(125deg, #0F172A 0%, #1E1B4B 48%, #4338CA 100%)',
  },
  {
    id: 'amethyst-dusk',
    label: 'Amethyst Dusk',
    cssBackground: 'linear-gradient(125deg, #2E1065 0%, #6D28D9 52%, #A855F7 100%)',
  },
  {
    id: 'deep-emerald',
    label: 'Deep Emerald',
    cssBackground: 'linear-gradient(125deg, #022C22 0%, #065F46 52%, #10B981 100%)',
  },
];

export function isPresetBanner(value?: string): boolean {
  return Boolean(value && value.startsWith('preset:'));
}

export function resolveBannerPreset(value?: string): string | null {
  if (!value || !value.startsWith('preset:')) return null;
  const id = value.slice('preset:'.length);
  return BANNER_PRESETS.find((p) => p.id === id)?.cssBackground || null;
}

/**
 * Validates an uploaded image File and downscales it on an offscreen canvas
 * so custom profile avatars and cover banners remain crisp while fitting
 * comfortably inside browser localStorage persistence.
 */
export function readAndResizeImageFile(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.85,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP, or GIF).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 10 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Could not decode image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be loaded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
