import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { AuthProvider, useAuth } from './AuthContext';
import { LoginPage, loginDestination } from '../pages/LoginPage';
import { RequireAuth } from '../components/RequireAuth';
import { apiRequest, resetCsrf } from '../api/client';
const ok = (data) => new Response(JSON.stringify({ success: true, data }), { status: 200 });
const modernContract = import.meta.env.VITE_AUTH_CONTRACT === 'camelCase';
const signUpPath = modernContract ? '/api/auth/sign-up' : '/api/auth/signup';
let currentUser;
let loginFailure;
let logoutFailure;
beforeEach(() => {
  currentUser = null; loginFailure = false; logoutFailure = false; resetCsrf();
  vi.stubGlobal('fetch', vi.fn(async (path, options) => {
    if (path === '/api/auth/csrf') return ok({ headerName: 'X-CSRF-TOKEN', token: 'token' });
    if (path === '/api/auth/me') return currentUser ? ok(currentUser) : new Response(null, { status: 401 });
    if (path === '/api/auth/login') {
      if (loginFailure) return new Response(JSON.stringify({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' }), { status: 401 });
      currentUser = { user_id: 'nayoung', nickname: '나영', onboardingCompleted: true }; return ok(currentUser);
    }
    if (path === signUpPath) {
      const body = JSON.parse(options.body);
      currentUser = { user_id: body.user_id ?? body.userId, nickname: body.nickname, onboardingCompleted: false }; return ok(currentUser);
    }
    if (path === '/api/auth/logout') {
      if (logoutFailure) throw new TypeError('offline');
      currentUser = null; return ok(null);
    }
    return new Response(null, { status: 401 });
  }));
});
afterEach(() => vi.unstubAllGlobals());
function ProtectedPage() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  return <><h1>보호 화면 {user.nickname}</h1><span data-testid="current-path">{location.pathname + location.search + location.hash}</span>
    <button onClick={async () => { try { await logout(); navigate('/'); } catch { /* 세션 유지 검증 */ } }}>나가기</button>
    <button onClick={() => apiRequest('/api/expired').catch(() => {})}>만료 요청</button></>;
}
function app(path = '/') {
  return render(<AuthProvider><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/" element={<LoginPage />} />
    <Route element={<RequireAuth />}><Route path="/spots" element={<ProtectedPage />} /><Route path="/main" element={<ProtectedPage />} />
      <Route path="/onboarding" element={<h1>취향 설정 화면</h1>} /></Route>
  </Routes></MemoryRouter></AuthProvider>);
}
it('보호 경로에서 로그인 후 원래 경로로 돌아간다', async () => {
  const user = userEvent.setup(); app('/spots?sort=popular#list');
  await user.type(await screen.findByLabelText('아이디'), ' Nayoung ');
  await user.type(screen.getByLabelText('비밀번호'), 'password1');
  await user.click(screen.getByRole('button', { name: '로그인하기' }));
  expect(await screen.findByRole('heading', { name: '보호 화면 나영' })).toBeInTheDocument();
  expect(screen.getByTestId('current-path')).toHaveTextContent('/spots?sort=popular#list');
  const call = fetch.mock.calls.find(([path]) => path === '/api/auth/login');
  expect(JSON.parse(call[1].body)).toEqual(modernContract
    ? { userId: 'nayoung', password: 'password1' }
    : { user_id: 'nayoung', password: 'password1' });
});
it('로그인 실패 메시지를 표시하고 이동하지 않는다', async () => {
  loginFailure = true; const user = userEvent.setup(); app();
  await user.type(await screen.findByLabelText('아이디'), 'nayoung');
  await user.type(screen.getByLabelText('비밀번호'), 'password1');
  await user.click(screen.getByRole('button', { name: '로그인하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('아이디 또는 비밀번호');
  expect(screen.getByLabelText('로그인 폼')).toBeInTheDocument();
});
it('회원가입의 비밀번호 확인을 검증하고 성공 시 온보딩으로 이동한다', async () => {
  const user = userEvent.setup(); app();
  await user.click(await screen.findByRole('button', { name: '회원가입' }));
  expect(screen.getByText(/이용약관 및 개인정보처리방침/)).toBeInTheDocument();
  for (const [label, value] of [['아이디', 'nayoung'], ['이메일', 'n@example.com'], ['닉네임', '나영'], ['비밀번호', 'password'], ['비밀번호 확인', 'password2']]) await user.type(screen.getByLabelText(label), value);
  await user.click(screen.getByRole('button', { name: '가입하기' }));
  expect(screen.getByRole('alert')).toHaveTextContent('비밀번호 확인이 일치하지 않습니다.');
  expect(fetch.mock.calls.some(([path]) => path === signUpPath)).toBe(false);
  await user.clear(screen.getByLabelText('비밀번호 확인'));
  await user.type(screen.getByLabelText('비밀번호 확인'), 'password');
  await user.click(screen.getByRole('button', { name: '가입하기' }));
  expect(await screen.findByText('취향 설정 화면')).toBeInTheDocument();
  const call = fetch.mock.calls.find(([path]) => path === signUpPath);
  expect(JSON.parse(call[1].body)).toMatchObject(modernContract
    ? { userId: 'nayoung', passwordConfirm: 'password' }
    : { user_id: 'nayoung', password_confirm: 'password' });
});
it('세션을 복원하고 로그아웃 실패 시 유지하다 성공 후 해제한다', async () => {
  currentUser = { userId: 'nayoung', nickname: '나영', onboardingCompleted: true }; const user = userEvent.setup(); app('/spots');
  expect(await screen.findByRole('heading')).toHaveTextContent('보호 화면 나영');
  logoutFailure = true; await user.click(screen.getByText('나가기'));
  await waitFor(() => expect(fetch.mock.calls.some(([path]) => path === '/api/auth/logout')).toBe(true));
  expect(screen.getByRole('heading')).toHaveTextContent('보호 화면 나영');
  logoutFailure = false; await user.click(screen.getByText('나가기'));
  expect(await screen.findByLabelText('로그인 폼')).toBeInTheDocument();
});
it('세션 만료 응답 후 로그인 화면으로 돌아간다', async () => {
  currentUser = { nickname: '나영' }; const user = userEvent.setup(); app('/spots');
  await user.click(await screen.findByText('만료 요청'));
  expect(await screen.findByLabelText('로그인 폼')).toBeInTheDocument();
});
it('중복 제출을 막는다', async () => {
  const user = userEvent.setup(); app();
  await user.type(await screen.findByLabelText('아이디'), 'nayoung');
  await user.type(screen.getByLabelText('비밀번호'), 'password1');
  const previous = fetch.getMockImplementation();
  let release;
  fetch.mockImplementation((path, options) => path === '/api/auth/login' ? new Promise((resolve) => { release = () => resolve(ok({ nickname: '나영' })); }) : previous(path, options));
  const form = screen.getByLabelText('로그인 폼');
  fireEvent.submit(form); fireEvent.submit(form);
  await waitFor(() => expect(release).toBeDefined());
  expect(fetch.mock.calls.filter(([path]) => path === '/api/auth/login')).toHaveLength(1);
  release(); await screen.findByRole('heading', { name: '보호 화면 나영' });
});
it('외부 복귀 경로를 차단하고 온보딩 상태를 우선한다', () => {
  expect(loginDestination({}, '//evil.example')).toBe('/main');
  expect(loginDestination({}, '/\\evil.example')).toBe('/main');
  expect(loginDestination({ onboardingCompleted: false }, '/spots')).toBe('/onboarding');
  expect(loginDestination({}, '/spots?sort=popular#list')).toBe('/spots?sort=popular#list');
});
