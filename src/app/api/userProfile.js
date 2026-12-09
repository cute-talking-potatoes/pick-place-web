import { apiRequest } from './client';

export const getOnboarding = () => apiRequest('/api/users/me/onboarding');

export const saveOnboarding = (preferences) => apiRequest('/api/users/me/onboarding', {
  method: 'PUT',
  body: { preferences },
});

export const getProfile = () => apiRequest('/api/users/me');

export const saveProfile = (profile) => apiRequest('/api/users/me', {
  method: 'PUT',
  body: profile,
});
