import { apiRequest } from './client';

export const PLACE_LIST_PAGE_SIZE = 20;

export function getPlaceList({ keyword = '', region = '', sort = 'NEWEST', page = 0, size = PLACE_LIST_PAGE_SIZE,
  backgrounds = [], timeSlots = [], styles = [] } = {}) {
  const params = new URLSearchParams({ sort, page: String(page), size: String(size) });
  if (keyword) params.set('keyword', keyword);
  if (region) params.set('region', region);
  backgrounds.forEach((value) => params.append('background', value));
  timeSlots.forEach((value) => params.append('timeSlot', value));
  styles.forEach((value) => params.append('style', value));
  return apiRequest(`/api/places/search?${params}`);
}

export function getPlaceRecommendations(size = 12) {
  return apiRequest(`/api/places/recommendations?size=${size}`);
}
