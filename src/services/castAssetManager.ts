import { CastAssets, CastSlotKey } from '../types/game';

const STORAGE_KEY = 'harman321_cast_assets_v1';

export const DEFAULT_CAST_ASSETS: CastAssets = {
  framing: {
    ermanZoom: 1.04,
    ermanPosX: 50,
    ermanPosY: 20,
    htalksZoom: 1.04,
    htalksPosX: 50,
    htalksPosY: 20,
  },
};

export function extractYouTubeVideoId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function getYouTubeThumbUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
}

export function loadStoredCastAssets(): CastAssets {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAST_ASSETS };
    const parsed = JSON.parse(raw) as Partial<CastAssets>;
    return {
      ...DEFAULT_CAST_ASSETS,
      ...parsed,
      framing: {
        ...DEFAULT_CAST_ASSETS.framing,
        ...(parsed.framing || {}),
      },
    };
  } catch {
    return { ...DEFAULT_CAST_ASSETS };
  }
}

export function saveStoredCastAssets(assets: CastAssets): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredCastAssets() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function probeImageUrl(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok && res.headers.get('content-type')?.startsWith('image/')) {
      return url;
    }
  } catch {
    // ignore
  }
  return undefined;
}

async function probePublicFile(baseName: string, exts: string[]): Promise<string | undefined> {
  for (const ext of exts) {
    const url = `./assets/cast/${baseName}.${ext}`;
    const found = await probeImageUrl(url);
    if (found) return found;
  }
  return undefined;
}

async function probeMediaUrl(url: string, mimePrefix: string): Promise<string | undefined> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok && res.headers.get('content-type')?.includes(mimePrefix)) {
      return url;
    }
  } catch {
    // ignore
  }
  return undefined;
}

export async function discoverBundledCastAssets(): Promise<Partial<CastAssets>> {
  const imgExts = ['png', 'webp', 'jpg', 'jpeg'];
  const [
    ermanIdle,
    ermanCelebrate,
    ermanShocked,
    htalksIdle,
    htalksCelebrate,
    htalksShocked,
    studioBg,
    ermanIdleVideo,
    ermanCelebrateVideo,
    ermanShockedVideo,
    htalksIdleVideo,
    htalksCelebrateVideo,
    htalksShockedVideo,
    countdownAudio,
    ermanCelebrateAudio,
    ermanShockedAudio,
    htalksCelebrateAudio,
    htalksShockedAudio,
  ] = await Promise.all([
    probePublicFile('erman-idle', imgExts),
    probePublicFile('erman-celebrate', imgExts),
    probePublicFile('erman-shocked', imgExts),
    probePublicFile('htalks-idle', imgExts),
    probePublicFile('htalks-celebrate', imgExts),
    probePublicFile('htalks-shocked', imgExts),
    probePublicFile('studio-bg', ['jpg', 'webp', 'png']),
    probeMediaUrl('./assets/cast/erman-idle.mp4', 'video/'),
    probeMediaUrl('./assets/cast/erman-celebrate.mp4', 'video/'),
    probeMediaUrl('./assets/cast/erman-shocked.mp4', 'video/'),
    probeMediaUrl('./assets/cast/htalks-idle.mp4', 'video/'),
    probeMediaUrl('./assets/cast/htalks-celebrate.mp4', 'video/'),
    probeMediaUrl('./assets/cast/htalks-shocked.mp4', 'video/'),
    probeMediaUrl('./assets/cast/countdown-321.mp3', 'audio/'),
    probeMediaUrl('./assets/cast/erman-celebrate.mp3', 'audio/'),
    probeMediaUrl('./assets/cast/erman-shocked.mp3', 'audio/'),
    probeMediaUrl('./assets/cast/htalks-celebrate.mp3', 'audio/'),
    probeMediaUrl('./assets/cast/htalks-shocked.mp3', 'audio/'),
  ]);

  return {
    ermanIdle,
    ermanCelebrate,
    ermanShocked,
    htalksIdle,
    htalksCelebrate,
    htalksShocked,
    studioBg,
    ermanIdleVideo,
    ermanCelebrateVideo,
    ermanShockedVideo,
    htalksIdleVideo,
    htalksCelebrateVideo,
    htalksShockedVideo,
    countdownAudio,
    ermanCelebrateAudio,
    ermanShockedAudio,
    htalksCelebrateAudio,
    htalksShockedAudio,
  };
}

// Resize image to keep localStorage lightweight and crisp
export function compressImageFile(file: File, maxDimension = 760): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Görsel yüklenemedi'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        // Preserve alpha for PNGs, use high quality webp/jpeg otherwise
        const isPng = file.type === 'image/png';
        const out = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.86);
        resolve(out);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function readAudioFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Ses dosyası okunamadı'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export const CAST_SLOT_META: {
  key: CastSlotKey;
  title: string;
  subtitle: string;
  group: 'erman' | 'htalks' | 'studio';
  fileHint: string;
}[] = [
  { key: 'ermanIdle', title: 'Normal / Stüdyo', subtitle: 'Erman Yaşar ana kadraj', group: 'erman', fileHint: 'erman-idle.png' },
  { key: 'ermanCelebrate', title: 'Sevinç / Şov', subtitle: 'Doğru bilince açılan yüz', group: 'erman', fileHint: 'erman-celebrate.png' },
  { key: 'ermanShocked', title: 'Şok / Tepki', subtitle: 'Yanlış veya rakip bilince', group: 'erman', fileHint: 'erman-shocked.png' },
  { key: 'htalksIdle', title: 'Normal / Stüdyo', subtitle: 'HTalks ana kadraj', group: 'htalks', fileHint: 'htalks-idle.png' },
  { key: 'htalksCelebrate', title: 'Sevinç / Şov', subtitle: 'Doğru bilince açılan yüz', group: 'htalks', fileHint: 'htalks-celebrate.png' },
  { key: 'htalksShocked', title: 'Şok / Tepki', subtitle: 'Yanlış veya rakip bilince', group: 'htalks', fileHint: 'htalks-shocked.png' },
  { key: 'studioBg', title: 'Harman Stüdyo Arka Planı', subtitle: 'Opsiyonel masa / dekor fotoğrafı', group: 'studio', fileHint: 'studio-bg.jpg' },
];
