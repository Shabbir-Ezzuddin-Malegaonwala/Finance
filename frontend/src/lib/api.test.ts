import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ApiError, del, get, getAccessToken, patch, put, setAccessToken } from '@/lib/api';
import { apiError, session } from '@/test/mocks/handlers';
import { server } from '@/test/mocks/server';

const expiredUnlessFresh = (bearer: string | null) =>
  bearer === 'Bearer fresh'
    ? HttpResponse.json({ data: [] })
    : apiError({ code: 'AUTH_TOKEN_EXPIRED', message: 'expired' }, 401);

describe('api refresh-on-expiry', () => {
  it('refreshes once and retries the original request', async () => {
    let refreshCalls = 0;
    server.use(
      http.get('/api/transactions', ({ request }) =>
        expiredUnlessFresh(request.headers.get('authorization')),
      ),
      http.post('/api/auth/refresh', () => {
        refreshCalls += 1;
        return HttpResponse.json(session('fresh'));
      }),
    );
    setAccessToken('stale');

    await expect(get('/transactions')).resolves.toEqual({ data: [] });
    expect(refreshCalls).toBe(1);
    expect(getAccessToken()).toBe('fresh');
  });

  it('dedupes concurrent expired requests into a single refresh call', async () => {
    let refreshCalls = 0;
    server.use(
      http.get('/api/transactions', ({ request }) =>
        expiredUnlessFresh(request.headers.get('authorization')),
      ),
      http.post('/api/auth/refresh', async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return HttpResponse.json(session('fresh'));
      }),
    );
    setAccessToken('stale');

    await Promise.all([get('/transactions'), get('/transactions'), get('/transactions')]);
    expect(refreshCalls).toBe(1);
  });

  it('rejects with AUTH_REFRESH_INVALID and clears the token when refresh fails', async () => {
    server.use(
      http.get('/api/transactions', () =>
        apiError({ code: 'AUTH_TOKEN_EXPIRED', message: 'expired' }, 401),
      ),
      http.post('/api/auth/refresh', () =>
        apiError({ code: 'AUTH_REFRESH_INVALID', message: 'revoked' }, 401),
      ),
    );
    setAccessToken('stale');

    await expect(get('/transactions')).rejects.toMatchObject({ code: 'AUTH_REFRESH_INVALID' });
    expect(getAccessToken()).toBeNull();
  });
});

describe('api refresh resilience', () => {
  it('keeps the session when the refresh call fails on the network', async () => {
    server.use(
      http.get('/api/transactions', () =>
        apiError({ code: 'AUTH_TOKEN_EXPIRED', message: 'expired' }, 401),
      ),
      http.post('/api/auth/refresh', () => HttpResponse.error()),
    );
    setAccessToken('stale');

    await expect(get('/transactions')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(getAccessToken()).toBe('stale');
  });

  it('reports a deliberate abort as REQUEST_ABORTED, not a network error', async () => {
    server.use(
      http.get('/api/transactions', async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return HttpResponse.json({ data: [] });
      }),
    );
    const controller = new AbortController();
    const pending = get('/transactions', undefined, { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ code: 'REQUEST_ABORTED' });
  });
});

describe('api error mapping', () => {
  it('parses a non-2xx body into a typed ApiError', async () => {
    server.use(
      http.get('/api/transactions', () =>
        apiError(
          {
            code: 'VALIDATION_FAILED',
            message: 'bad',
            context: { issues: [{ path: 'amountMin', message: 'amountMin must be <= amountMax' }] },
          },
          400,
        ),
      ),
    );

    const failure = await get('/transactions').catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({
      code: 'VALIDATION_FAILED',
      requestId: 'req_test',
      context: { issues: [{ path: 'amountMin', message: 'amountMin must be <= amountMax' }] },
    });
  });

  it('maps a network failure to NETWORK_ERROR', async () => {
    server.use(http.get('/api/health', () => HttpResponse.error()));

    await expect(get('/health')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: "Can't reach the server",
    });
  });

  it('sends the bearer token and query params', async () => {
    let seen: { authorization: string | null; search: string } | null = null;
    server.use(
      http.get('/api/transactions', ({ request }) => {
        seen = {
          authorization: request.headers.get('authorization'),
          search: new URL(request.url).search,
        };
        return HttpResponse.json({ data: [] });
      }),
    );
    setAccessToken('abc');

    await get('/transactions', { page: 2, q: '', status: 'Paid' });
    expect(seen).toEqual({ authorization: 'Bearer abc', search: '?page=2&status=Paid' });
  });
});

describe('api write verbs', () => {
  it('sends PATCH and PUT with a JSON body and DELETE without one', async () => {
    const seen: { method: string; body: string }[] = [];
    const record = async ({ request }: { request: Request }) => {
      seen.push({ method: request.method, body: await request.text() });
      return new HttpResponse(null, { status: 204 });
    };
    server.use(
      http.patch('/api/users/me', record),
      http.put('/api/users/me/preferences', record),
      http.delete('/api/reports/rpt_001', record),
    );

    await patch('/users/me', { name: 'Aarav' });
    await put('/users/me/preferences', { pageSize: 25 });
    await del('/reports/rpt_001');
    expect(seen).toEqual([
      { method: 'PATCH', body: '{"name":"Aarav"}' },
      { method: 'PUT', body: '{"pageSize":25}' },
      { method: 'DELETE', body: '' },
    ]);
  });
});
