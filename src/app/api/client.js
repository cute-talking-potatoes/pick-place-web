export class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let csrfPromise;
const expiredListeners = new Set();
export const onSessionExpired = (listener) => {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
};
export const resetCsrf = () => { csrfPromise = undefined; };

async function send(path, options) {
  let response;
  try {
    response = await fetch(path, { ...options, credentials: 'include' });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
  }
  let body;
  try { body = await response.json(); } catch { /* Security 필터는 빈 오류 응답을 반환할 수 있다. */ }
  if (!response.ok || body?.success === false) {
    const fallback = response.status === 401 ? '로그인이 필요합니다.'
      : response.status === 403 ? '요청을 확인할 수 없습니다. 다시 시도해 주세요.'
      : '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
    throw new ApiError(body?.message || fallback, response.status, body?.code);
  }
  if (body?.success !== true) throw new ApiError('서버 응답 형식이 올바르지 않습니다.', response.status);
  return body.data;
}

async function csrf() {
  if (!csrfPromise) {
    csrfPromise = send('/api/auth/csrf', { method: 'GET' }).then((data) => {
      if (!data?.headerName || !data?.token) throw new ApiError('요청 확인 정보를 가져오지 못했습니다.');
      return data;
    }).catch((error) => { resetCsrf(); throw error; });
  }
  return csrfPromise;
}

export async function apiRequest(path, { method = 'GET', body, notifyUnauthorized = true } = {}) {
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  async function execute(retry) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (mutating) {
      const token = await csrf();
      headers[token.headerName] = token.token;
    }
    try {
      return await send(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (error) {
      // 실패한 변경 요청만 한 번 재시도한다. 네트워크 오류/5xx는 중복 저장 방지를 위해 재전송하지 않는다.
      if (mutating && error.status === 403 && retry) {
        resetCsrf();
        return execute(false);
      }
      if (error.status === 401 && notifyUnauthorized) {
        resetCsrf();
        expiredListeners.forEach((listener) => listener());
      }
      throw error;
    }
  }
  return execute(true);
}
