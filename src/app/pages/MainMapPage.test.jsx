import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { MainMapPage } from './MainMapPage';
import { mockSpots } from '../data/mockData';

it('예시 장소를 선택해도 서버 장소 상세로 이동시키지 않는다', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><MainMapPage /></MemoryRouter>);
  await user.click(screen.getByRole('button', { name: new RegExp(mockSpots[0].name) }));
  expect(screen.getByText('지도에 표시된 장소는 예시입니다.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '등록된 스팟 목록 보기' })).toHaveAttribute('href', '/spots');
  expect(screen.queryByRole('link', { name: /자세히 보기/ })).not.toBeInTheDocument();
});
