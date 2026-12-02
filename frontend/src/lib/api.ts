import type {
  CaseInput,
  CasesResponse,
  DiagnoseResponse,
  MetaResponse,
  RetainResponse,
  ReviseItem,
  ReviseUpdate,
} from '../types/cbr';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getMeta: () => request<MetaResponse>('/api/meta'),
  diagnose: (payload: CaseInput) =>
    request<DiagnoseResponse>('/api/diagnose', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listRevise: () => request<{ items: ReviseItem[] }>('/api/revise'),
  updateRevise: (id: string, payload: ReviseUpdate) =>
    request<{ item: ReviseItem; message: string }>(`/api/revise/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteRevise: (id: string) =>
    request<{ message: string }>(`/api/revise/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  retainRevise: (id: string) =>
    request<RetainResponse>(`/api/revise/${encodeURIComponent(id)}/retain`, {
      method: 'POST',
    }),
  listCases: (limit = 2000, offset = 0) =>
    request<CasesResponse>(`/api/cases?limit=${limit}&offset=${offset}`),
};

