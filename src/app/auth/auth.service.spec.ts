import { TestBed } from '@angular/core/testing';
import { browserSessionPersistence } from 'firebase/auth';
import { FakeAuthBackend } from '../../testing/fake-auth-backend';
import { AUTH_BACKEND, authOptions } from './auth-backend';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let fake: FakeAuthBackend;
  let service: AuthService;

  beforeEach(() => {
    fake = new FakeAuthBackend();
    TestBed.configureTestingModule({ providers: [{ provide: AUTH_BACKEND, useValue: fake }] });
    service = TestBed.inject(AuthService);
  });
  afterEach(() => sessionStorage.clear());

  it('uses session persistence: survives a refresh in the tab, ends when the tab closes', () => {
    expect(authOptions.persistence).toBe(browserSessionPersistence);
  });

  it('is not ready until Firebase has restored the session', async () => {
    expect(service.ready()).toBe(false);
    fake.becomeReady('uid-1');
    await service.whenReady();
    expect(service.ready()).toBe(true);
    expect(service.uid()).toBe('uid-1');
  });

  it('sign-out clears the guest data before signing out of Firebase', async () => {
    fake.emit('uid-1');
    sessionStorage.setItem('fap.submission', '{}');

    await service.signOut();

    expect(sessionStorage.getItem('fap.submission')).toBeNull();
    expect(fake.signOutCalls).toBe(1);
    expect(service.uid()).toBeNull();
  });

  it("email: the signed-in guest's, restored with the session, null after sign-out", async () => {
    fake.email = 'guest@example.com';
    fake.becomeReady('uid-1');
    await service.whenReady();
    expect(service.email()).toBe('guest@example.com');
    await service.signOut();
    expect(service.email()).toBeNull();
    await service.signIn('next@example.com', 'x');
    expect(service.email()).toBe('next@example.com');
  });

  it('a different user signing in clears the previous guest data', () => {
    fake.emit('uid-1');
    sessionStorage.setItem('fap.submission', '{}');
    fake.emit('uid-2');
    expect(sessionStorage.getItem('fap.submission')).toBeNull();
  });

  it('the same user being reported again (token refresh) keeps the data', () => {
    fake.emit('uid-1');
    sessionStorage.setItem('fap.submission', '{}');
    fake.emit('uid-1');
    expect(sessionStorage.getItem('fap.submission')).toBe('{}');
  });
});
