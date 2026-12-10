import { beforeEach, expect, it, vi } from 'vitest';
import { getPlaceList, getPlaceRecommendations } from './placeList';
import { apiRequest } from './client';

vi.mock('./client', () => ({ apiRequest: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

it('태그별 여러 선택값을 반복 쿼리로 전달한다', () => {
  getPlaceList({ backgrounds: ['자연', '바다'], timeSlots: ['노을'], styles: ['감성'] });
  const url = new URL(apiRequest.mock.calls[0][0], 'http://localhost');
  expect(url.pathname).toBe('/api/places/search');
  expect(url.searchParams.getAll('background')).toEqual(['자연', '바다']);
  expect(url.searchParams.getAll('timeSlot')).toEqual(['노을']);
  expect(url.searchParams.getAll('style')).toEqual(['감성']);
});

it('취향 추천은 기본 12개를 요청한다', () => {
  getPlaceRecommendations();
  expect(apiRequest).toHaveBeenLastCalledWith('/api/places/recommendations?size=12');
});
