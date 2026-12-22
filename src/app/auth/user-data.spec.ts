import { clearUserData } from './user-data';

describe('clearUserData', () => {
  afterEach(() => sessionStorage.clear());

  it('removes every fap.* key and keeps unrelated keys', () => {
    sessionStorage.setItem('fap.submission', '{"uid":"a","status":"submitted"}');
    sessionStorage.setItem('fap.other', 'x');
    sessionStorage.setItem('unrelated', 'keep');

    clearUserData();

    expect(sessionStorage.getItem('fap.submission')).toBeNull();
    expect(sessionStorage.getItem('fap.other')).toBeNull();
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
  });
});
