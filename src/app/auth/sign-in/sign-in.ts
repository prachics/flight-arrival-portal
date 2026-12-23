import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { signInErrorMessage } from '../auth-errors';
import { loadFlightPage } from '../../page-load';
import { AuthService } from '../auth.service';

type Field = 'email' | 'password';
interface FieldError {
  field: Field;
  message: string;
}

export const SIGN_IN_TITLE = 'Sign in – Flight Arrival Details';

@Component({
  selector: 'app-sign-in',
  imports: [ReactiveFormsModule],
  templateUrl: './sign-in.html',
})
export class SignIn {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  /** Snapshot taken on submit, so messages only change when the guest submits again. */
  protected readonly errors = signal<FieldError[]>([]);
  protected readonly authError = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly showPassword = signal(false);

  private readonly summary = viewChild<ElementRef<HTMLElement>>('summary');
  private readonly passwordInput =
    viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');

  protected errorFor(field: Field): string | null {
    return this.errors().find((e) => e.field === field)?.message ?? null;
  }

  protected focusField(event: Event, field: Field): void {
    event.preventDefault(); // a plain #id link would resolve against <base href> and leave the page
    document.getElementById(field)?.focus();
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    const { email, password } = this.form.controls;
    email.setValue(email.value.trim());
    this.authError.set(null);
    this.errors.set(this.validate());

    if (this.errors().length) {
      this.title.setTitle(`Error: ${SIGN_IN_TITLE}`);
      afterNextRender(() => this.summary()?.nativeElement.focus(), { injector: this.injector });
      return;
    }
    this.title.setTitle(SIGN_IN_TITLE);

    this.busy.set(true);
    // Start downloading the form now, alongside the sign-in request, so it is usually ready by the
    // time sign-in succeeds. A failure here is handled when the page is opened (see PageLoad).
    loadFlightPage().catch(() => undefined);
    try {
      await this.auth.signIn(email.value, password.value);
      await this.router.navigateByUrl('/flight', { replaceUrl: true });
    } catch (error) {
      this.authError.set(signInErrorMessage(error));
      password.reset();
      afterNextRender(() => this.passwordInput().nativeElement.focus(), {
        injector: this.injector,
      });
    } finally {
      this.busy.set(false);
    }
  }

  private validate(): FieldError[] {
    const { email, password } = this.form.controls;
    const errors: FieldError[] = [];
    if (email.hasError('required'))
      errors.push({ field: 'email', message: 'Enter your email address' });
    else if (email.hasError('email'))
      errors.push({
        field: 'email',
        message: 'Enter an email address in the correct format, like name@example.com',
      });
    if (password.hasError('required'))
      errors.push({ field: 'password', message: 'Enter your password' });
    return errors;
  }
}
