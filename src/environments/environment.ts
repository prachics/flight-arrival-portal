import { HttpInterceptorFn } from '@angular/common/http';
import { CHALLENGE_URL } from '../app/flight/challenge-contract';
import { challenge } from './challenge';

// Production settings. The development and uat builds swap this file (angular.json fileReplacements).
export const environment = {
  name: 'production',
  mockApi: false,
  api: { url: CHALLENGE_URL, token: challenge.token },
  demoBanner: '',
  httpInterceptors: [] as HttpInterceptorFn[],
};
