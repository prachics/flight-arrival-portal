import { MOCK_CHALLENGE_URL, mockApiInterceptor } from '../app/flight/mock-api.interceptor';

// Mock mode: submissions go to a same-origin placeholder URL that the mock interceptor answers.
// Even without the interceptor, nothing can reach the assessment endpoint from this build.
export const environment = {
  name: 'development',
  mockApi: true,
  api: { url: MOCK_CHALLENGE_URL, token: 'mock-token' },
  demoBanner: 'Demo mode: nothing you submit is sent.',
  httpInterceptors: [mockApiInterceptor],
};
