import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from '@/lib/download';

describe('downloadBlob', () => {
  afterEach(() => vi.restoreAllMocks());

  it('names the file from Content-Disposition and clicks a temporary anchor', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('transactions-2024.csv');
      expect(this.href).toBe('blob:mock');
    });
    const response = new Response('id,date', {
      headers: { 'Content-Disposition': 'attachment; filename="transactions-2024.csv"' },
    });

    await downloadBlob(response, 'fallback.csv');

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(document.querySelector('a')).toBeNull();
  });

  it('falls back to the given filename when the header is missing', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }),
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('fallback.csv');
    });

    await downloadBlob(new Response('id'), 'fallback.csv');
    expect(click).toHaveBeenCalledOnce();
  });

  it('rejects with DOWNLOAD_FAILED when the blob cannot be created', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: () => {
          throw new Error('boom');
        },
        revokeObjectURL: () => {},
      }),
    );

    await expect(downloadBlob(new Response('id'), 'x.csv')).rejects.toMatchObject({
      code: 'DOWNLOAD_FAILED',
    });
  });
});
