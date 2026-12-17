import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { ProfilePage } from './ProfilePage';
import { EditProfilePage } from './EditProfilePage';
import { getProfile, saveProfile } from '../api/userProfile';

const { updateUser } = vi.hoisted(() => ({ updateUser: vi.fn() }));
vi.mock('../api/userProfile', () => ({ getProfile: vi.fn(), saveProfile: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ updateUser }) }));

const profile = {
  userSrl: 1,
  userId: 'nayoung',
  nickname: '나영',
  email: 'nayoung@example.com',
  onboardingCompleted: true,
  preferredTransport: 'PUBLIC_TRANSIT',
  startPoint: '서울특별시 중구',
  startCode: '04524',
  latitude: 37.5665,
  longitude: 126.978,
  preferences: [
    { category: 'BACKGROUND', value: '자연' },
    { category: 'TIME_SLOT', value: '노을' },
    { category: 'STYLE', value: '감성' },
  ],
  profileImage: { fileSrl: 11, fileName: 'avatar.jpg' },
};

beforeEach(() => {
  vi.clearAllMocks();
  getProfile.mockResolvedValue(profile);
  saveProfile.mockResolvedValue(profile);
});

function renderPage(path) {
  return render(<MemoryRouter initialEntries={[path]}><Link to="/elsewhere">다른 화면으로</Link><Routes>
    <Route path="/elsewhere" element={<h1>다른 화면</h1>} />
    <Route path="/profile" element={<ProfilePage />} />
    <Route path="/profile/edit" element={<EditProfilePage />} />
  </Routes></MemoryRouter>);
}

it('내 프로필에 서버 회원 정보만 표시하고 방문·북마크 메뉴를 연결한다', async () => {
  renderPage('/profile');
  expect(await screen.findByRole('heading', { name: '나영' })).toBeInTheDocument();
  expect(screen.getByText('nayoung@example.com')).toBeInTheDocument();
  expect(screen.getByText('서울특별시 중구')).toBeInTheDocument();
  expect(screen.getByText('대중교통')).toBeInTheDocument();
  expect(screen.getByText('배경 · 자연')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '📍 방문 기록' })).toHaveAttribute('href', '/visited');
  expect(screen.getByRole('link', { name: '💚 북마크' })).toHaveAttribute('href', '/bookmarks');
  expect(screen.getByRole('link', { name: '👥 친구' })).toHaveAttribute('href', '/friends');
  expect(screen.queryByText('김포토')).not.toBeInTheDocument();
  expect(screen.queryByText('📸 내 사진')).not.toBeInTheDocument();
});

it('전체 교체 요청에 기존 취향을 포함하고 닉네임을 인증 상태와 동기화한다', async () => {
  const user = userEvent.setup();
  saveProfile.mockResolvedValue({ ...profile, nickname: '새 이름' });
  renderPage('/profile/edit');
  await screen.findByRole('form', { name: '프로필 수정 폼' });
  await user.clear(screen.getByLabelText('닉네임'));
  await user.type(screen.getByLabelText('닉네임'), '새 이름');
  await user.selectOptions(screen.getByLabelText('선호 교통수단'), 'WALK');
  await user.click(screen.getByRole('button', { name: '저장하기' }));
  await waitFor(() => expect(saveProfile).toHaveBeenCalledWith({
    nickname: '새 이름',
    preferredTransport: 'WALK',
    startPoint: '서울특별시 중구',
    startCode: '04524',
    latitude: 37.5665,
    longitude: 126.978,
    preferences: profile.preferences,
  }));
  expect(updateUser).toHaveBeenCalledWith({ nickname: '새 이름' });
});

it('좌표가 한쪽만 입력되면 저장하지 않고 안내한다', async () => {
  renderPage('/profile/edit');
  await screen.findByRole('form', { name: '프로필 수정 폼' });
  fireEvent.change(screen.getByLabelText('경도'), { target: { value: '' } });
  fireEvent.submit(screen.getByRole('form', { name: '프로필 수정 폼' }));
  expect(screen.getByRole('alert')).toHaveTextContent('위도와 경도를 함께');
  expect(saveProfile).not.toHaveBeenCalled();
});

it('저장 실패 시 입력 내용을 유지하고 다시 저장할 수 있다', async () => {
  const user = userEvent.setup();
  saveProfile.mockRejectedValueOnce(new Error('프로필을 저장하지 못했습니다.'));
  renderPage('/profile/edit');
  await screen.findByRole('form', { name: '프로필 수정 폼' });
  await user.clear(screen.getByLabelText('닉네임'));
  await user.type(screen.getByLabelText('닉네임'), '수정한 이름');
  await user.click(screen.getByRole('button', { name: '저장하기' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('프로필을 저장하지 못했습니다.');
  expect(screen.getByLabelText('닉네임')).toHaveValue('수정한 이름');
  expect(updateUser).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '저장하기' }));
  await waitFor(() => expect(saveProfile).toHaveBeenCalledTimes(2));
});

it('프로필 조회 실패 시 다시 시도할 수 있다', async () => {
  const user = userEvent.setup();
  getProfile.mockRejectedValueOnce(new Error('프로필을 읽지 못했습니다.'));
  renderPage('/profile');
  expect(await screen.findByRole('alert')).toHaveTextContent('프로필을 읽지 못했습니다.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('heading', { name: '나영' })).toBeInTheDocument();
  expect(getProfile).toHaveBeenCalledTimes(2);
});

it('프로필 저장 응답이 늦게 도착해도 이미 떠난 화면으로 되돌리지 않는다', async () => {
  const user = userEvent.setup();
  let releaseSave;
  saveProfile.mockReturnValueOnce(new Promise((resolve) => { releaseSave = resolve; }));
  renderPage('/profile/edit');
  await screen.findByRole('form', { name: '프로필 수정 폼' });
  await user.click(screen.getByRole('button', { name: '저장하기' }));
  expect(saveProfile).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('link', { name: '다른 화면으로' }));
  await act(async () => { releaseSave(profile); });
  expect(screen.getByRole('heading', { name: '다른 화면' })).toBeInTheDocument();
  expect(updateUser).not.toHaveBeenCalled();
});
