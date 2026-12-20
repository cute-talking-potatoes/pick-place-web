import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SpotDetailPage } from './SpotDetailPage';
import { SpotsListPage } from './SpotsListPage';
import { getPlaceList } from '../api/placeList';
import { getPlaceDetail, getPlaceReviews } from '../api/placeDetail';

vi.mock('../api/placeList', async (importOriginal) => ({
  ...await importOriginal(), getPlaceList: vi.fn(),
}));

vi.mock('../api/placeDetail', () => ({ getPlaceDetail: vi.fn(), getPlaceReviews: vi.fn() }));

const detail = {
  plSrl: 7,
  plNm: '한강 공원',
  plDesc: '강변 촬영 장소',
  plAddr1: '서울 영등포구',
  plAddr2: null,
  plCd: '07228',
  plLat: 37.5,
  plLng: 127,
  tags: [{ category: 'BACKGROUND', value: '자연' }, { category: 'STYLE', value: '감성' }],
  photos: [{ photoFileSrl: 11, imageUrl: '/api/places/7/photos/11' }],
};

beforeEach(() => {
  vi.clearAllMocks();
  getPlaceDetail.mockResolvedValue(detail);
  getPlaceReviews.mockResolvedValue({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0, hasNext: false });
});

function renderDetail(path = '/spot/7') {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/spot/:id" element={<SpotDetailPage />} />
    <Route path="/spots" element={<h1>스팟 목록</h1>} />
  </Routes></MemoryRouter>);
}

it('장소 상세 정보와 등록 사진을 표시하고 리뷰를 API에서 조회한다', async () => {
  const user = userEvent.setup();
  getPlaceReviews.mockResolvedValue({
    content: [{ plReviewSrl: 5, nickname: '리뷰어', plReviewCont: '좋은 촬영 장소예요.', plReviewRating: 4.5, plVisitedAt: '2026-12-01T15:00:00' }],
    page: 0, size: 10, totalElements: 1, totalPages: 1, hasNext: false,
  });
  renderDetail();
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
  expect(screen.getByText('강변 촬영 장소')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '사진 올리기' })).toHaveAttribute('href', '/upload?source=server-spot&spotId=7');
  expect(screen.getByLabelText('장소 태그')).toHaveTextContent('자연감성');
  expect(screen.getAllByText('서울 영등포구')).toHaveLength(2);
  expect(screen.queryByText('촬영 팁')).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: '사진 1' }));
  expect(screen.getAllByRole('img', { name: /한강 공원/ })).toHaveLength(2);
  await user.click(screen.getByRole('tab', { name: '리뷰' }));
  expect(await screen.findByText('좋은 촬영 장소예요.')).toBeInTheDocument();
  expect(getPlaceReviews).toHaveBeenCalledWith('7', 0);
});

it('장소 상세 404를 목록 이동 안내로 처리한다', async () => {
  getPlaceDetail.mockRejectedValue({ status: 404 });
  renderDetail();
  expect(await screen.findByRole('heading', { name: '장소를 찾을 수 없습니다.' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '스팟 목록으로' })).toHaveAttribute('href', '/spots');
});

it('상세 조회 오류 후 다시 시도할 수 있다', async () => {
  const user = userEvent.setup();
  getPlaceDetail.mockRejectedValueOnce(new Error('장소 조회 실패'));
  renderDetail();
  expect(await screen.findByRole('alert')).toHaveTextContent('장소 조회 실패');
  await user.click(screen.getByRole('button', { name: '다시 시도' }));
  await waitFor(() => expect(getPlaceDetail).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('heading', { name: '한강 공원' })).toBeInTheDocument();
});

it('리뷰가 줄어 현재 페이지가 없어지면 남아 있는 마지막 페이지를 다시 조회한다', async () => {
  const user = userEvent.setup();
  const review = { plReviewSrl: 5, nickname: '리뷰어', plReviewCont: '남아 있는 리뷰' };
  getPlaceReviews
    .mockResolvedValueOnce({ content: [review], page: 0, totalPages: 2, hasNext: true })
    .mockResolvedValueOnce({ content: [], page: 1, totalPages: 1, hasNext: false })
    .mockResolvedValueOnce({ content: [review], page: 0, totalPages: 1, hasNext: false });
  renderDetail();
  await screen.findByRole('heading', { name: '한강 공원' });
  await user.click(screen.getByRole('tab', { name: '리뷰' }));
  await user.click(await screen.findByRole('button', { name: '다음' }));
  expect(await screen.findByText('남아 있는 리뷰')).toBeInTheDocument();
  expect(getPlaceReviews.mock.calls).toEqual([['7', 0], ['7', 1], ['7', 0]]);
});


it('상세 주소로 바로 들어와도 상단 뒤로가기로 스팟 목록을 열 수 있다', async () => {
  const user = userEvent.setup();
  renderDetail();
  await screen.findByRole('heading', { name: '한강 공원' });
  await user.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(await screen.findByRole('heading', { name: '스팟 목록' })).toBeInTheDocument();
});

it('검색 목록에서 상세로 들어갔다 돌아오면 검색 조건이 유지된다', async () => {
  const user = userEvent.setup();
  getPlaceList.mockResolvedValue({ items: [detail], page: 0, totalElements: 1, totalPages: 1 });
  render(<MemoryRouter initialEntries={['/spots?keyword=공원&sort=NAME']}><Routes>
    <Route path="/spots" element={<SpotsListPage />} />
    <Route path="/spot/:id" element={<SpotDetailPage />} />
  </Routes></MemoryRouter>);

  await user.click(await screen.findByRole('link', { name: /한강 공원/ }));
  expect(await screen.findByRole('heading', { name: '스팟 상세' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '뒤로 가기' }));
  expect(await screen.findByRole('textbox', { name: '스팟 이름 또는 설명' })).toHaveValue('공원');
  await waitFor(() => expect(getPlaceList).toHaveBeenLastCalledWith(
    expect.objectContaining({ keyword: '공원', sort: 'NAME' }),
  ));
});
