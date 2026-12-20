import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SpotsListPage } from './SpotsListPage';
import { getPlaceList, getPlaceRecommendations } from '../api/placeList';

vi.mock('../api/placeList', async (importOriginal) => ({
  ...await importOriginal(), getPlaceList: vi.fn(), getPlaceRecommendations: vi.fn(),
}));

const place = {
  plSrl: 7,
  plNm: '한강 공원',
  plDesc: '강변 풍경을 찍기 좋은 곳',
  plAddr1: '서울 영등포구',
  plAddr2: null,
  coverImageUrl: '/api/places/7/photos/11',
};

beforeEach(() => {
  vi.clearAllMocks();
  getPlaceList.mockResolvedValue({ items: [place], page: 0, size: 20, totalElements: 1, totalPages: 1, hasNext: false });
  getPlaceRecommendations.mockResolvedValue({ items: [], reason: 'NO_MATCHES' });
});

const emptyFilters = { backgrounds: [], timeSlots: [], styles: [] };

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
    keyword: '공원', region: '서울', sort: 'NEWEST', page: 0, ...emptyFilters,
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
  expect(getPlaceList).toHaveBeenCalledWith({ keyword: '', region: '', sort: 'NAME', page: 0, ...emptyFilters });
  await user.click(screen.getByRole('button', { name: '다음' }));
  expect(await screen.findByText('2 / 2')).toBeInTheDocument();
  expect(getPlaceList).toHaveBeenLastCalledWith({ keyword: '', region: '', sort: 'NAME', page: 1, ...emptyFilters });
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

it('배경과 시간대 태그를 함께 선택하면 서버 필터에 전달한다', async () => {
  const user = userEvent.setup();
  renderList();
  await screen.findByRole('heading', { name: '한강 공원' });
  await user.click(screen.getByText('취향 태그로 좁히기'));
  await user.click(screen.getByRole('checkbox', { name: '자연' }));
  await user.click(screen.getByRole('checkbox', { name: '야간' }));
  await waitFor(() => expect(getPlaceList).toHaveBeenLastCalledWith({
    keyword: '', region: '', sort: 'NEWEST', page: 0,
    backgrounds: ['자연'], timeSlots: ['야간'], styles: [],
  }));
});

it('취향 추천은 실제 일치 태그만 보여주고 미설정 상태를 안내한다', async () => {
  const user = userEvent.setup();
  getPlaceRecommendations.mockResolvedValueOnce({
    items: [{ ...place, matchCount: 2, matchingTags: [
      { category: 'BACKGROUND', value: '자연' }, { category: 'TIME_SLOT', value: '노을' },
    ] }], reason: null,
  });
  renderList('/spots?tab=recommended');
  expect(await screen.findByText('내 취향 2개 일치')).toBeInTheDocument();
  expect(screen.getByLabelText('일치한 취향')).toHaveTextContent('자연노을');
  expect(getPlaceRecommendations).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('tab', { name: '전체 스팟' }));
  await user.click(screen.getByRole('tab', { name: '취향 추천' }));
  expect(await screen.findByText('일치하는 장소가 아직 없어요.')).toBeInTheDocument();
  expect(screen.queryByText('내 취향 2개 일치')).not.toBeInTheDocument();
  getPlaceRecommendations.mockResolvedValueOnce({ items: [], reason: 'NO_PREFERENCES' });
  await user.click(screen.getByRole('tab', { name: '전체 스팟' }));
  await user.click(screen.getByRole('tab', { name: '취향 추천' }));
  expect(await screen.findByRole('link', { name: '취향 설정하기' })).toHaveAttribute('href', '/onboarding?from=spots');
});

it('다른 추천 응답 형식이 오면 빈 화면 대신 재시도를 안내한다', async () => {
  const user = userEvent.setup();
  getPlaceRecommendations
    .mockResolvedValueOnce({ appliedSort: 'LATEST', places: [place] })
    .mockResolvedValueOnce({ items: [{ ...place, matchCount: 1 }], reason: null });

  renderList('/spots?tab=recommended');

  expect(await screen.findByRole('alert')).toHaveTextContent('추천 장소를 불러오지 못했어요.');
  expect(screen.queryByRole('heading', { name: '한강 공원' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
  expect(getPlaceRecommendations).toHaveBeenCalledTimes(2);
});

it('저장된 URL의 페이지가 범위를 벗어나면 검색 조건을 유지한 채 마지막 페이지로 돌아간다', async () => {
  getPlaceList.mockResolvedValueOnce({
    items: [], page: 5, size: 20, totalElements: 1, totalPages: 1, hasNext: false,
  });
  renderList('/spots?keyword=공원&sort=NAME&page=5');
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
  expect(getPlaceList).toHaveBeenCalledTimes(2);
  expect(getPlaceList).toHaveBeenLastCalledWith({
    keyword: '공원', region: '', sort: 'NAME', page: 0, ...emptyFilters,
  });
});

it.each([
  ['107374182', 107374182],
  ['107374183', 0],
  ['2147483648', 0],
])('스팟 URL 페이지 %s를 API가 허용하는 범위로 처리한다', async (input, page) => {
  renderList(`/spots?keyword=공원&sort=NAME&page=${input}`);
  await waitFor(() => expect(getPlaceList).toHaveBeenNthCalledWith(1, {
    keyword: '공원', region: '', sort: 'NAME', page, ...emptyFilters,
  }));
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
});
