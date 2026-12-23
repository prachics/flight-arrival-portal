import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { FakeAuthBackend } from '../../../testing/fake-auth-backend';
import { AUTH_BACKEND } from '../auth-backend';
import { SIGN_IN_MESSAGES } from '../auth-errors';
import { SIGN_IN_TITLE, SignIn } from './sign-in';

describe('SignIn', () => {
  let fake: FakeAuthBackend;
  let fixture: ComponentFixture<SignIn>;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const type = (id: string, value: string) => {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
  };
  const submitButton = () => el.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const submit = async () => {
    submitButton().click();
    await settle();
  };

  beforeEach(async () => {
    fake = new FakeAuthBackend();
    fake.becomeReady(null);
    TestBed.configureTestingModule({
      imports: [SignIn],
      providers: [{ provide: AUTH_BACKEND, useValue: fake }, provideRouter([])],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(SignIn);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('says which details to use before the fields, also while errors are shown', async () => {
    const hint = () =>
      [...el.querySelectorAll('p')].find((p) => p.textContent?.includes('you were given'))!;
    const before = (node: Node) =>
      !!(node.compareDocumentPosition(input('email')) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(hint().textContent!.trim()).toBe('Use the email and password you were given.');
    expect(before(hint())).toBe(true);
    await submit(); // empty: the error summary replaces the introduction
    expect(before(hint())).toBe(true);
  });

  it('empty submit: lists both errors, focuses the summary, prefixes the title, sends nothing', async () => {
    await submit();

    const summary = el.querySelector<HTMLElement>('[aria-labelledby=error-summary-title]')!;
    expect(summary.textContent).toContain('There is a problem');
    expect(summary.textContent).toContain('Enter your email address');
    expect(summary.textContent).toContain('Enter your password');
    expect(document.activeElement).toBe(summary);
    expect(input('email').getAttribute('aria-invalid')).toBe('true');
    expect(TestBed.inject(Title).getTitle()).toBe(`Error: ${SIGN_IN_TITLE}`);
    expect(fake.signInCalls).toEqual([]);
  });

  it('rejects an email in the wrong format', async () => {
    type('email', 'not-an-email');
    type('password', 'secret');
    await submit();
    expect(el.querySelector('#email-error')?.textContent).toContain(
      'Enter an email address in the correct format, like name@example.com',
    );
    expect(fake.signInCalls).toEqual([]);
  });

  it('valid details: trims the email, signs in and replaces the URL with /flight', async () => {
    type('email', '  guest@example.com ');
    type('password', 'secret');
    await submit();
    expect(fake.signInCalls).toEqual([['guest@example.com', 'secret']]);
    expect(navigate).toHaveBeenCalledWith('/flight', { replaceUrl: true });
    expect(TestBed.inject(Title).getTitle()).toBe(SIGN_IN_TITLE);
  });

  it('wrong credentials: generic message, password cleared and focused, no navigation', async () => {
    fake.signInError = { code: 'auth/invalid-credential' };
    type('email', 'guest@example.com');
    type('password', 'wrong');
    await submit();
    expect(el.querySelector('[role=alert]')?.textContent).toContain(SIGN_IN_MESSAGES.incorrect);
    expect(input('password').value).toBe('');
    expect(document.activeElement).toBe(input('password'));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('too many attempts: shows its own message', async () => {
    fake.signInError = { code: 'auth/too-many-requests' };
    type('email', 'guest@example.com');
    type('password', 'wrong');
    await submit();
    expect(el.querySelector('[role=alert]')?.textContent).toContain(
      SIGN_IN_MESSAGES.tooManyAttempts,
    );
  });

  it('repeated clicks send one sign-in request and the button is disabled while signing in', async () => {
    vi.spyOn(fake, 'signIn').mockReturnValue(new Promise(() => undefined));
    type('email', 'guest@example.com');
    type('password', 'secret');
    submitButton().click();
    submitButton().click(); // second click lands before the button is re-rendered as disabled
    await settle();
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toContain('Signing in…');
    submitButton().click();
    await settle();
    expect(fake.signIn).toHaveBeenCalledTimes(1);
  });

  it('Show toggles the password visibility and aria-pressed', async () => {
    const toggle = el.querySelector<HTMLButtonElement>('button[aria-controls=password]')!;
    expect(input('password').type).toBe('password');
    toggle.click();
    await settle();
    expect(input('password').type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Show password'); // the state is aria-pressed
    expect(toggle.querySelector('use')!.getAttribute('href')).toBe('#eyeoff');
  });

  it('help sits after Sign in, and the checklist names what to have ready', () => {
    const help = el.querySelector('.help-line')!;
    expect(help.textContent).toContain('Need help signing in?');
    expect(
      submitButton().compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(el.querySelector('#ready-title')?.textContent).toBe('Have these details ready');
    expect(el.querySelectorAll('.ready li')).toHaveLength(3);
  });
});
