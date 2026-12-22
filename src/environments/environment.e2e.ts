import { HttpInterceptorFn } from '@angular/common/http';

// E2E build only (angular.json "e2e"). Like production: no mock interceptor and no demo banner. The
// submission goes to a same-origin placeholder that Playwright answers, never the real endpoint.
export const environment = {
  name: 'e2e',
  mockApi: false,
  api: { url: '/e2e-api/flightInfoChallenge', token: 'e2e-placeholder-token' },
  demoBanner: '',
  httpInterceptors: [] as HttpInterceptorFn[],
};
