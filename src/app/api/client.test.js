import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, onSessionExpired, resetCsrf } from './client';
const ok = (data) => new Response(JSON.stringify({ success: true, data }), { status: 200 });
beforeEach(() => { resetCsrf(); vi.stubGlobal('fetch', vi.fn()); });
afterEach(() => vi.unstubAllGlobals());
describe('공통 API 클라이언트', () => {
  it('쿠키와 CSRF 헤더를 전송한다', async () => {
    fetch.mockResolvedValueOnce(ok({ headerName: 'X-CSRF-TOKEN', token: 'first' })).mockResolvedValueOnce(ok({ nickname: '나영' }));
    expect(await apiRequest('/api/test', { method: 'POST', body: { value: 1 } })).toEqual({ nickname: '나영' });
    expect(fetch.mock.calls[1][1]).toMatchObject({ credentials: 'include', headers: { 'X-CSRF-TOKEN': 'first' }, body: '{"value":1}' });
  });
  it('403에서 토큰을 재발급하고 한 번만 재시도한다', async () => {
    fetch.mockResolvedValueOnce(ok({ headerName: 'X-CSRF-TOKEN', token: 'old' }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(ok({ headerName: 'X-CSRF-TOKEN', token: 'new' }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(apiRequest('/api/test', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls[3][1].headers['X-CSRF-TOKEN']).toBe('new');
  });
  it('네트워크 실패는 변경 요청을 재전송하지 않는다', async () => {
    fetch.mockResolvedValueOnce(ok({ headerName: 'X-CSRF-TOKEN', token: 'token' })).mockRejectedValueOnce(new TypeError('offline'));
    await expect(apiRequest('/api/test', { method: 'POST' })).rejects.toMatchObject({ status: 0 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('401은 세션 만료를 알리되 로그인 실패는 알리지 않는다', async () => {
    const listener = vi.fn(); const unsubscribe = onSessionExpired(listener);
    fetch.mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(apiRequest('/api/me')).rejects.toMatchObject({ status: 401 });
    await expect(apiRequest('/api/me', { notifyUnauthorized: false })).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1); unsubscribe();
  });
  it('서버 오류 메시지를 보존한다', async () => {
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: '이미 가입된 이메일입니다.' }), { status: 409 }));
    await expect(apiRequest('/api/me')).rejects.toMatchObject({ status: 409, message: '이미 가입된 이메일입니다.' });
  });
});
