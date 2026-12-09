import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SpotsListPage } from './SpotsListPage';
import { getPlaceList } from '../api/placeList';

vi.mock('../api/placeList', () => ({ getPlaceList: vi.fn() }));

const place = {
  plSrl: 7,
  plNm: '한강 공원',
  plDesc: '강변 풍경을 찍기 좋은 곳',
  plAddr1: '서울 영등포구',
  plAddr2: null,
  coverImageUrl: '/api/place/photos/11',
};

beforeEach(() => {
  vi.clearAllMocks();
  getPlaceList.mockResolvedValue({ items: [place], page: 0, size: 20, totalElements: 1, totalPages: 1, hasNext: false });
});

function renderList(path = '/spots') {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/spots" element={<SpotsListPage />} />
    <Route path="/spot/:id" element={<h1>장소 상세</h1>} />
  </Routes></MemoryRouter>);
}

it('실제 장소 목록을 표시하고 검색 조건을 서버에 전달한다', async () => {
  const user = userEvent.setup();
  renderList();
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /한강 공원/ })).toHaveAttribute('href', '/spot/7');
  expect(screen.getByText('총 1개 스팟')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: '스팟 이름 또는 설명' }), '공원');
  await user.type(screen.getByRole('textbox', { name: '지역' }), '서울');
  await user.click(screen.getByRole('button', { name: '검색' }));
  await waitFor(() => expect(getPlaceList).toHaveBeenLastCalledWith({
    keyword: '공원', region: '서울', sort: 'NEWEST', page: 0,
  }));
});

it('페이지와 정렬을 URL에서 복원하고 다음 페이지로 이동한다', async () => {
  const user = userEvent.setup();
  getPlaceList.mockImplementation(({ page }) => Promise.resolve({
    items: [{ ...place, plSrl: page + 7 }], page, size: 20,
    totalElements: 21, totalPages: 2, hasNext: page === 0,
  }));
  renderList('/spots?sort=NAME');
  expect(await screen.findByText('1 / 2')).toBeInTheDocument();
  expect(getPlaceList).toHaveBeenCalledWith({ keyword: '', region: '', sort: 'NAME', page: 0 });
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(await screen.findByText('2 / 2')).toBeInTheDocument();
  expect(getPlaceList).toHaveBeenLastCalledWith({ keyword: '', region: '', sort: 'NAME', page: 1 });
});

it('실패 후 재시도할 수 있고 방문 기록 탭에서는 목업 장소를 표시하지 않는다', async () => {
  const user = userEvent.setup();
  getPlaceList.mockRejectedValueOnce(new Error('목록을 불러오지 못했습니다.'));
  renderList();
  expect(await screen.findByRole('alert')).toHaveTextContent('목록을 불러오지 못했습니다.');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: '방문 기록' }));
  expect(screen.getByText('방문 기록은 준비 중이에요.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: '한강 공원' })).not.toBeInTheDocument();
});
