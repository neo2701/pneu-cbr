import type {
  AuthUser,
  CaseInput,
  CasesResponse,
  DiagnoseResponse,
  MetaResponse,
  RetainResponse,
  ReviseItem,
  YesNo,
} from '../types/cbr';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'PneuCBR',
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    if (res.status === 401 && unauthorizedHandler && !url.startsWith('/api/auth/')) {
      unauthorizedHandler();
    }
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function login(username: string, password: string): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logout(): Promise<{ message: string }> {
  return request<{ message: string }>('/api/auth/logout', {
    method: 'POST',
  });
}

export function fetchMe(): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>('/api/auth/me');
}

export function fetchMeta(): Promise<MetaResponse> {
  return request<MetaResponse>('/api/meta');
}

export function diagnoseCase(payload: CaseInput): Promise<DiagnoseResponse> {
  return request<DiagnoseResponse>('/api/diagnose', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchReviseCases(): Promise<{ items: ReviseItem[] }> {
  return request<{ items: ReviseItem[] }>('/api/revise');
}

export function updateReviseCase(
  caseId: string,
  payload: CaseInput & { Diagnosis: YesNo },
): Promise<{ item: ReviseItem; retrained?: boolean; message: string }> {
  return request<{ item: ReviseItem; retrained?: boolean; message: string }>(
    `/api/revise/${encodeURIComponent(caseId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteReviseCase(
  caseId: string,
): Promise<{ retrained?: boolean; message: string }> {
  return request<{ retrained?: boolean; message: string }>(
    `/api/revise/${encodeURIComponent(caseId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function retainReviseCase(caseId: string): Promise<RetainResponse> {
  return request<RetainResponse>(`/api/revise/${encodeURIComponent(caseId)}/retain`, {
    method: 'POST',
  });
}

export function fetchCases(limit = 500, offset = 0): Promise<CasesResponse> {
  return request<CasesResponse>(`/api/cases?limit=${limit}&offset=${offset}`);
}

export function updateCaseBase(
  patientId: string,
  payload: CaseInput & { Diagnosis: YesNo },
): Promise<{ item: import('../types/cbr').CaseRecord; message: string }> {
  return request<{ item: import('../types/cbr').CaseRecord; message: string }>(
    `/api/cases/${encodeURIComponent(patientId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteCaseBase(
  patientId: string,
): Promise<{ total_cases: number; message: string }> {
  return request<{ total_cases: number; message: string }>(
    `/api/cases/${encodeURIComponent(patientId)}`,
    {
      method: 'DELETE',
    },
  );
}
