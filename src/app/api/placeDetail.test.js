import { beforeEach, expect, it, vi } from 'vitest';
import { getPlaceDetail, getPlaceReviews } from './placeDetail';
import { apiRequest } from './client';

vi.mock('./client', () => ({ apiRequest: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

it('장소 상세와 리뷰를 복수형 장소 API 경로에서 조회한다', () => {
  getPlaceDetail(7);
  expect(apiRequest).toHaveBeenLastCalledWith('/api/places/7');

  getPlaceReviews(7, 2);
  expect(apiRequest).toHaveBeenLastCalledWith('/api/places/7/reviews?page=2&size=10');
});
