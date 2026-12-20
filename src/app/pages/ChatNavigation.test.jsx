import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { expect, it, vi } from 'vitest';
import { router as appRouter } from '../../routes';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({}) }));

const chatPaths = ['/friends', '/profile/:id', '/chat', '/chat/:id', '/chat/direct/:userId'];
const routes = appRouter.routes
  .flatMap((route) => route.children ?? [])
  .filter((route) => chatPaths.includes(route.path))
  .map(({ path, element }) => ({ path, element }));

function LocationProbe() {
  return <output aria-label="현재 경로">{useLocation().pathname}</output>;
}

function renderRoute(path) {
  return { user: userEvent.setup(), ...render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>
        {routes.map((route) => <Route key={route.path} {...route} />)}
      </Routes>
    </MemoryRouter>,
  ) };
}

it('친구 목록에서 사용자 2번과 같은 번호의 채팅방을 열지 않는다', async () => {
  const { user } = renderRoute('/friends');
  const links = screen.getAllByRole('link', { name: /메시지/ });
  const friendLink = links.find((link) => link.getAttribute('href') === '/chat/direct/2');
  expect(friendLink).toBeDefined();
  await user.click(friendLink);
  expect(screen.getByLabelText("현재 경로")).toHaveTextContent('/chat/direct/2');
  expect(screen.getByRole('heading', { name: '이사진님과의 대화' })).toBeInTheDocument();
  expect(screen.queryByText('박사진')).not.toBeInTheDocument();
  expect(screen.getByText('아직 1:1 채팅을 시작할 수 없어요.')).toBeInTheDocument();
});

it('친구 프로필도 채팅방 번호 대신 상대 사용자 경로를 사용한다', async () => {
  const { user } = renderRoute('/profile/3');
  await user.click(screen.getByRole('link', { name: '메시지' }));
  expect(screen.getByLabelText("현재 경로")).toHaveTextContent('/chat/direct/3');
  expect(screen.getByRole('heading', { name: '박여행님과의 대화' })).toBeInTheDocument();
});

it('채팅 목록은 기존 방을 열고 그 방의 메시지만 보여준다', async () => {
  const { user } = renderRoute('/chat');
  await user.click(screen.getByRole('link', { name: /박사진/ }));
  expect(screen.getByLabelText("현재 경로")).toHaveTextContent('/chat/2');
  expect(screen.getByRole('heading', { name: '박사진' })).toBeInTheDocument();
  expect(screen.getByText('표시할 메시지가 없어요.')).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: '채팅 목록으로 돌아가기' }));
  const group = screen.getByRole('link', { name: /한강 노을 모임/ });
  expect(within(group).getByText('한강 노을 모임')).toBeInTheDocument();
  await user.click(group);
  expect(screen.getByText('이번 주말에 같이 가실 분~')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('없는 채팅방과 존재하지 않는 상대를 이름 없는 대화로 표시하지 않는다', () => {
  const first = renderRoute('/chat/999');
  expect(screen.getByRole('heading', { name: '채팅을 찾을 수 없어요' })).toBeInTheDocument();
  first.unmount();
  renderRoute('/chat/direct/999');
  expect(screen.getByRole('heading', { name: '채팅을 찾을 수 없어요' })).toBeInTheDocument();
});
