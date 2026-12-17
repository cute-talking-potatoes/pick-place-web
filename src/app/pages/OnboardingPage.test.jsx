import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, useLocation, MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../context/AuthContext';
import { RequireAuth } from '../components/RequireAuth';
import { resetCsrf } from '../api/client';
import { OnboardingPage } from './OnboardingPage';

const ok = (data) => new Response(JSON.stringify({ success: true, data }), { status: 200 });
let currentUser;
let preferences;
let loadFailure;
let saveFailure;
let saveGate;

beforeEach(() => {
  resetCsrf();
  currentUser = { userId: 'nayoung', nickname: '나영', onboardingCompleted: false };
  preferences = [
    { category: 'BACKGROUND', value: '자연' },
    { category: 'TIME_SLOT', value: '주간' },
    { category: 'STYLE', value: '필름 느낌' },
    { category: 'MOOD', value: '차분함' },
  ];
  loadFailure = false;
  saveFailure = false;
  saveGate = null;
  vi.stubGlobal('fetch', vi.fn(async (path, options) => {
    if (path === '/api/auth/me') return ok(currentUser);
    if (path === '/api/auth/csrf') return ok({ headerName: 'X-CSRF-TOKEN', token: 'token' });
    if (path === '/api/users/me/onboarding' && (!options?.method || options.method === 'GET')) {
      return loadFailure ? new Response(JSON.stringify({ success: false, message: '불러오지 못했습니다.' }), { status: 500 })
        : ok({ onboardingCompleted: currentUser.onboardingCompleted, preferences });
    }
    if (path === '/api/users/me/onboarding' && options.method === 'PUT') {
      if (saveGate) await saveGate;
      if (saveFailure) return new Response(JSON.stringify({ success: false, message: '저장하지 못했습니다.' }), { status: 500 });
      preferences = JSON.parse(options.body).preferences;
      currentUser = { ...currentUser, onboardingCompleted: true };
      return ok({ onboardingCompleted: true, preferences });
    }
    return new Response(null, { status: 404 });
  }));
});
afterEach(() => vi.unstubAllGlobals());

function SpotsPageProbe() {
  const { search } = useLocation();
  return <h1>{search === '?tab=recommended' ? '취향 추천 화면' : '전체 스팟 화면'}</h1>;
}

function app(path = '/main') {
  return render(<AuthProvider><MemoryRouter initialEntries={[path]}><Link to="/elsewhere">다른 화면으로</Link><Routes>
    <Route path="/elsewhere" element={<h1>다른 화면</h1>} />
    <Route path="/" element={<h1>로그인 화면</h1>} />
    <Route element={<RequireAuth />}>
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/main" element={<h1>메인 화면</h1>} />
      <Route path="/profile" element={<h1>프로필 화면</h1>} />
      <Route path="/spots" element={<SpotsPageProbe />} />
    </Route>
  </Routes></MemoryRouter></AuthProvider>);
}

it('미완료 사용자를 온보딩으로 보내고 저장된 취향을 유지해 완료한다', async () => {
  const user = userEvent.setup();
  app();
  expect(await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /자연/ })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: /바다/ }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('button', { name: /주간/ })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(screen.getByRole('button', { name: '필름 느낌' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: '완료' }));
  expect(await screen.findByRole('heading', { name: '메인 화면' })).toBeInTheDocument();
  const call = fetch.mock.calls.find(([path, options]) => path === '/api/users/me/onboarding' && options?.method === 'PUT');
  expect(JSON.parse(call[1].body).preferences).toEqual([
    { category: 'BACKGROUND', value: '자연' },
    { category: 'BACKGROUND', value: '바다' },
    { category: 'TIME_SLOT', value: '주간' },
    { category: 'STYLE', value: '필름 느낌' },
    { category: 'MOOD', value: '차분함' },
  ]);
});

it('조회와 저장 실패를 보여주고 다시 시도할 수 있다', async () => {
  loadFailure = true;
  const user = userEvent.setup();
  app('/onboarding');
  expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했습니다.');
  loadFailure = false;
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  saveFailure = true;
  await user.click(screen.getByRole('button', { name: '완료' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했습니다.');
  expect(screen.getByRole('heading', { name: '어떤 스타일을 선호하시나요?' })).toBeInTheDocument();
  saveFailure = false;
  await user.click(screen.getByRole('button', { name: '완료' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: '메인 화면' })).toBeInTheDocument());
});

it('완료한 사용자가 프로필에서 취향을 다시 수정하면 프로필로 돌아간다', async () => {
  currentUser = { ...currentUser, onboardingCompleted: true };
  const user = userEvent.setup();
  app('/onboarding?from=profile');
  expect(await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '완료' }));
  expect(await screen.findByRole('heading', { name: '프로필 화면' })).toBeInTheDocument();
});

it('스팟 추천에서 취향을 저장하면 추천 탭으로 돌아간다', async () => {
  currentUser = { ...currentUser, onboardingCompleted: true };
  const user = userEvent.setup();
  app('/onboarding?from=spots');
  expect(await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '완료' }));
  expect(await screen.findByRole('heading', { name: '취향 추천 화면' })).toBeInTheDocument();
});

it('저장 중에는 취향 선택을 변경할 수 없다', async () => {
  const user = userEvent.setup();
  let releaseSave;
  saveGate = new Promise((resolve) => { releaseSave = resolve; });
  app('/onboarding');
  await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' });
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '완료' }));
  const selectedOption = screen.getByRole('button', { name: '필름 느낌' });
  expect(selectedOption).toBeDisabled();
  await user.click(selectedOption);
  expect(selectedOption).toHaveAttribute('aria-pressed', 'true');
  releaseSave();
  expect(await screen.findByRole('heading', { name: '메인 화면' })).toBeInTheDocument();
});

it('불러온 사용자 지정 취향은 선택을 해제해도 다시 선택할 수 있다', async () => {
  preferences.push({ category: 'BACKGROUND', value: '숨은 정원' });
  const user = userEvent.setup();
  app('/onboarding');
  const customOption = await screen.findByRole('button', { name: '숨은 정원' });
  expect(customOption).toHaveAttribute('aria-pressed', 'true');
  await user.click(customOption);
  expect(customOption).toHaveAttribute('aria-pressed', 'false');
  await user.click(customOption);
  expect(customOption).toHaveAttribute('aria-pressed', 'true');
});

it('온보딩 저장 응답이 늦게 도착해도 이미 떠난 화면으로 되돌리지 않는다', async () => {
  const user = userEvent.setup();
  let releaseSave;
  saveGate = new Promise((resolve) => { releaseSave = resolve; });
  app('/onboarding');
  await screen.findByRole('heading', { name: '어떤 배경을 좋아하시나요?' });
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '다음' }));
  await user.click(screen.getByRole('button', { name: '완료' }));
  await waitFor(() => expect(fetch.mock.calls.some(([path, options]) =>
    path === '/api/users/me/onboarding' && options?.method === 'PUT')).toBe(true));
  await user.click(screen.getByRole('link', { name: '다른 화면으로' }));
  await act(async () => { releaseSave(); });
  expect(currentUser.onboardingCompleted).toBe(true);
  expect(screen.getByRole('heading', { name: '다른 화면' })).toBeInTheDocument();
});
