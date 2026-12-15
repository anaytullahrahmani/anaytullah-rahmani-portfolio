import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatIconModule],
  templateUrl: './contact.html',
})
export class Contact {
  // ---- Contact details: fill these in and the email / WhatsApp actions switch on. ----
  /** e.g. 'name@example.com' */
  protected readonly email = '';
  /** International format, digits only, e.g. '919999999999' */
  protected readonly whatsapp = '';
  // -------------------------------------------------------------------------------------

  protected readonly linkedin = 'https://linkedin.com/in/anaytrahman';
  protected readonly github = 'https://github.com/anaytrahman';
  protected readonly portfolio = 'https://anayttech.vercel.app/';

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    company: ['', Validators.maxLength(80)],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1500)]],
  });
  protected readonly prepared = signal<string | null>(null);

  protected get hasDirectChannel(): boolean {
    return !!this.email || !!this.whatsapp;
  }

  /** No direct channel yet: copy the message, then open LinkedIn to paste it. */
  protected async sendViaLinkedIn(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, company, message } = this.form.getRawValue();
    const text = `${message}\n\n— ${name}${company ? `, ${company}` : ''}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      /* clipboard blocked — LinkedIn still opens */
    }
    window.open(this.linkedin, '_blank', 'noopener');
    this.prepared.set(
      copied ? 'Message copied — paste it into a LinkedIn message.' : 'LinkedIn opened in a new tab — send me a message there.',
    );
  }

  /** No backend: prepares a message in the visitor's own email or WhatsApp app. */
  protected send(channel: 'email' | 'whatsapp'): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, company, message } = this.form.getRawValue();
    const body = `${message}\n\n— ${name}${company ? `, ${company}` : ''}`;
    if (channel === 'email' && this.email) {
      const subject = `Portfolio enquiry from ${name}`;
      window.location.href = `mailto:${this.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      this.prepared.set('Your email app should open with the message ready to send.');
    } else if (channel === 'whatsapp' && this.whatsapp) {
      window.open(`https://wa.me/${this.whatsapp}?text=${encodeURIComponent(body)}`, '_blank', 'noopener');
      this.prepared.set('WhatsApp opened in a new tab with your message ready to send.');
    }
  }
}
