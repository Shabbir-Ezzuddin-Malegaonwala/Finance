import { ApiError } from '@/lib/api';

const FILENAME_PATTERN = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i;

export async function downloadBlob(response: Response, fallbackFilename: string): Promise<string> {
  try {
    const blob = await response.blob();
    const filename =
      response.headers.get('Content-Disposition')?.match(FILENAME_PATTERN)?.[1] ?? fallbackFilename;
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    return filename;
  } catch {
    throw new ApiError({ code: 'DOWNLOAD_FAILED', message: 'Download failed' });
  }
}
