import { apiRequest } from './client';

export function getPlaceList({ keyword = '', region = '', sort = 'NEWEST', page = 0, size = 20 } = {}) {
  const params = new URLSearchParams({ sort, page: String(page), size: String(size) });
  if (keyword) params.set('keyword', keyword);
  if (region) params.set('region', region);
  return apiRequest(`/api/places/search?${params}`);
}
