import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withNavigationErrorHandler, withRouterConfig } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { PageLoad } from './page-load';

/** Exported for the tests, which use them with their own routes. */
export const routerFeatures = [
  withNavigationErrorHandler((error) => inject(PageLoad).handle(error)),
  // A failed navigation resolves to false instead of throwing, so a page that fails to load is
  // never reported as a sign-in error.
  withRouterConfig({ resolveNavigationPromiseOnError: true }),
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, ...routerFeatures),
    // Development and uat add the mock interceptor here; production adds none.
    provideHttpClient(withInterceptors(environment.httpInterceptors)),
  ],
};
