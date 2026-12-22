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

  it('does not throw when the browser blocks storage, so sign-out still works', () => {
    const blocked = {
      get length(): number {
        throw new DOMException('blocked', 'SecurityError');
      },
    } as unknown as Storage;
    expect(() => clearUserData(blocked)).not.toThrow();
  });
});
