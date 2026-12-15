import { getConfig } from './runtimeConfig';
import { useAuthStore } from '../store/authStore';

async function request<T>(
  path: string,
  method: string,
  body?: any,
  options: RequestInit = {}
): Promise<T> {
  const config = await getConfig();
  const baseUrl = config.apiBaseUrl || '';
  const url = `${baseUrl.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = new Headers(options.headers || {});
  
  // The signaling backend accepts only Cognito ACCESS tokens (it checks the
  // access token's `client_id`); an ID token is rejected with 401
  // invalid_audience, which used to sign the user out seconds after login.
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  if (body !== undefined && !headers.has('Content-Type') && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const fetchOptions: RequestInit = {
    ...options,
    method,
    headers,
  };

  if (body !== undefined) {
    fetchOptions.body = body instanceof FormData ? body : JSON.stringify(body);
  }

  const response = await fetch(url, fetchOptions);

  if (!response.ok) {
    if (response.status === 401) {
      // Trigger token refresh or logout
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        try {
          await useAuthStore.getState().refreshSession();
          // Retry the request once with the refreshed access token
          const newAccessToken = useAuthStore.getState().accessToken;
          if (newAccessToken) {
            headers.set('Authorization', `Bearer ${newAccessToken}`);
          }
          const retryResponse = await fetch(url, {
            ...fetchOptions,
            headers,
          });
          if (retryResponse.ok) {
            const retryContentType = retryResponse.headers.get('content-type');
            if (retryContentType && retryContentType.includes('application/json')) {
              return retryResponse.json() as Promise<T>;
            }
            return {} as Promise<T>;
          }
          // Only a still-rejected token means the session is really over;
          // any other failure (404, 500...) is just this request failing.
          if (retryResponse.status !== 401) {
            throw new Error(`HTTP error ${retryResponse.status}: ${retryResponse.statusText}`);
          }
          throw new Error('This service did not accept your sign-in. Please try again later.');
        } catch (refreshError) {
          if (refreshError instanceof Error && (refreshError.message.startsWith('HTTP error') || refreshError.message.startsWith('This service'))) {
            throw refreshError;
          }
          // Only a failed refresh of the sign-in itself means the session
          // is over.
          console.error('Failed to refresh Cognito session on 401:', refreshError);
          useAuthStore.getState().signOut();
        }
      }
      // Medium round 11 (TRM-B14): a 401 from this one service (which isn't
      // the main server) no longer signs you out of a healthy session; the
      // request just fails.
    }
    
    let errorMessage = `HTTP error ${response.status}: ${response.statusText}`;
    try {
      const errBody = await response.json();
      if (errBody && errBody.message) {
        errorMessage = errBody.message;
      }
    } catch (_) {}
    throw new Error(errorMessage);
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json() as Promise<T>;
  }
  return {} as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestInit) => request<T>(path, 'GET', undefined, options),
  post: <T>(path: string, body?: any, options?: RequestInit) => request<T>(path, 'POST', body, options),
  put: <T>(path: string, body?: any, options?: RequestInit) => request<T>(path, 'PUT', body, options),
  delete: <T>(path: string, options?: RequestInit) => request<T>(path, 'DELETE', undefined, options),
};
