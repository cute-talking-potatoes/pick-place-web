import { apiRequest, resetCsrf } from './client';

// #18 병합 전 main은 signup/snake_case 계약을 사용한다. 전환은 환경 설정으로 명시한다.
const modernContract = import.meta.env.VITE_AUTH_CONTRACT === 'camelCase';
export function normalizeUser(data) {
  return { ...data, userId: data.userId ?? data.user_id };
}
export const getCurrentUser = async () => normalizeUser(await apiRequest('/api/auth/me', { notifyUnauthorized: false }));
export async function login({ userId, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST', notifyUnauthorized: false,
    body: modernContract ? { userId, password } : { user_id: userId, password },
  });
  resetCsrf(); // 로그인 시 서버 세션이 교체된다.
  return normalizeUser(data);
}
export async function signUp({ userId, password, passwordConfirm, email, nickname }) {
  const data = await apiRequest(modernContract ? '/api/auth/sign-up' : '/api/auth/signup', {
    method: 'POST', notifyUnauthorized: false,
    body: modernContract ? { userId, password, passwordConfirm, email, nickname }
      : { user_id: userId, password, password_confirm: passwordConfirm, email, nickname },
  });
  resetCsrf();
  return normalizeUser(data);
}
export async function logout() {
  try { await apiRequest('/api/auth/logout', { method: 'POST' }); }
  catch (error) { if (error.status !== 401) throw error; }
  resetCsrf();
}
