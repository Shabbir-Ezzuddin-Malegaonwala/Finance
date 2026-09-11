import { useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { postForResponse } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import type { ExportRequest } from '@/types/api';

export type ExportResult = { rowCount: number; filename: string };

export function useExport() {
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const mutation = useMutation({
    mutationFn: async (request: ExportRequest): Promise<ExportResult> => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const response = await postForResponse('/exports/transactions', request, {
        signal: controller.signal,
      });
      const fallbackFilename = `${request.filename ?? 'transactions'}.csv`;
      const filename = await downloadBlob(response, fallbackFilename);
      return { rowCount: Number(response.headers.get('X-Row-Count') ?? '0'), filename };
    },
  });

  return {
    generate: mutation.mutateAsync,
    isGenerating: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
}
