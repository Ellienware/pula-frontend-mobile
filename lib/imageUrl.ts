import { API_BASE_URL } from './config';

/**
 * Images uploaded from the web app are stored as a server path (/api/images/{id}); a phone has no "current
 * origin", so turn those into full URLs. https links entered by sellers are returned unchanged.
 */
export function resolveImageUrl(url: string): string {
  return url.startsWith('/') && !url.startsWith('//') ? `${API_BASE_URL}${url}` : url;
}
