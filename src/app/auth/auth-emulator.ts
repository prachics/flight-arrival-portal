import { Auth } from 'firebase/auth';

/** Real Firebase in every build except e2e, which swaps this file (angular.json fileReplacements). */
export const connectEmulator: (auth: Auth) => void = () => undefined;
