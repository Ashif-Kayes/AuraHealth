import heicConvert from 'heic-convert';

export function isHeicImageDataUrl(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (/^data:image\/(heic|heif|heic-sequence|heif-sequence);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^data:application\/octet-stream;base64,/i.test(trimmed)) {
    const base64 = trimmed.split(',')[1] || '';
    const head = Buffer.from(base64.slice(0, 32), 'base64').toString('ascii');
    return /ftyp(heic|heix|hevc|hevx|mif1|msf1)/i.test(head);
  }
  return false;
}

/**
 * Converts Apple HEIC/HEIF photos into browser-universal JPEG data URLs so Chrome,
 * Edge, Android, and desktop PDFs display uploaded doctor photos reliably.
 */
export async function normalizeBrowserImageDataUrl(value: string): Promise<string> {
  const trimmed = value.trim();
  if (!isHeicImageDataUrl(trimmed)) return trimmed;

  const base64Part = trimmed.split(',')[1] || '';
  if (!base64Part) return trimmed;

  try {
    const inputBuffer = Buffer.from(base64Part, 'base64');
    const outputBuffer = await heicConvert({
      buffer: inputBuffer,
      format: 'JPEG',
      quality: 0.9,
    });
    return `data:image/jpeg;base64,${Buffer.from(outputBuffer).toString('base64')}`;
  } catch (error) {
    console.error('HEIC conversion failed:', error);
    return trimmed;
  }
}
