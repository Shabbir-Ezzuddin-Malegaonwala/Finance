import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, getForResponse, post } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import { queryKeys } from '@/lib/queryKeys';
import type {
  ApiEnvelope,
  ExportRequest,
  Report,
  ReportListParams,
  ReportsResponse,
} from '@/types/api';

type ReportDownloadResult = { rowCount: number; filename: string };

export function useReports(params: ReportListParams = {}) {
  return useQuery({
    queryKey: queryKeys.reports.list(params),
    queryFn: ({ signal }) => get<ReportsResponse>('/reports', params, { signal }),
    placeholderData: (previous) => previous,
  });
}

export function useCreateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ExportRequest) =>
      post<ApiEnvelope<Report>>('/reports', request).then((envelope) => envelope.data),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.reports.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all }),
      ]),
  });
}

export function useDownloadReport() {
  return useMutation({
    mutationFn: async (report: Pick<Report, 'id' | 'filename'>): Promise<ReportDownloadResult> => {
      const response = await getForResponse(`/reports/${report.id}/download`);
      const filename = await downloadBlob(response, report.filename);
      return { rowCount: Number(response.headers.get('X-Row-Count') ?? '0'), filename };
    },
  });
}

export function useDeleteReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/reports/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}
