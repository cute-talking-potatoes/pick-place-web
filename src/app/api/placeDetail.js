import { apiRequest } from './client';

export const getPlaceDetail = (placeId) => apiRequest(`/api/places/${encodeURIComponent(placeId)}`);

export function getPlaceReviews(placeId, page = 0) {
  const params = new URLSearchParams({ page: String(page), size: '10' });
  return apiRequest(`/api/places/${encodeURIComponent(placeId)}/reviews?${params}`);
}
