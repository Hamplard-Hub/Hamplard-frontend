'use client';

import React from 'react';
import Link from 'next/link';
import { useState } from 'react';

// â”€â”€â”€ Newsletter form â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type NewsletterStatus = 'idle' | 'loading' | 'success' | 'error';

function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState('');
  const [status, setStatus] = useState<NewsletterStatus>('idle');
  const [serverError, setServerError] = useState('');

  const validate = (value: string) => {
    if (!value.trim()) return 'Email address is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Please enter a valid email address.';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate(email);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError('');
    setStatus('loading');
    try {
      // Replace with real API call when available
      await new Promise<void>((resolve, reject) =>
        setTimeout(() => (Math.random() > 0.15 ? resolve() : reject(new Error('Server error'))), 900),
      );
      setStatus('success');
    } catch {
      setStatus('error');
      setServerError('Something went wrong. Please try again shortly.');
    }
  };

  if (status === 'success') {
    return (
      <p className="text-sm font-medium text-[#7F77DD]" role="status">
        You&apos;re in! Thanks for subscribing â€” great things are heading your way.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="flex flex-col gap-1">
        <label htmlFor="footer-newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="footer-newsletter-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (validationError) setValidationError(validate(e.target.value));
            if (status === 'error') setStatus('idle');
          }}
          aria-describedby={validationError ? 'nl-email-error' : serverError ? 'nl-server-error' : undefined}
          aria-invalid={!!(validationError || status === 'error')}
          disabled={status === 'loading'}
          className="w-64 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-[#7F77DD] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7F77DD] disabled:opacity-60"
        />
        {validationError && (
          <p id="nl-email-error" role="alert" className="text-xs text-rose-400">
            {validationError}
          </p>
        )}
        {status === 'error' && !validationError && (
          <p id="nl-server-error" role="alert" className="text-xs text-rose-400">
            {serverError}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={status === 'loading'}
        className="inline-flex items-center justify-center rounded-lg bg-[#7F77DD] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#6B63C9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7F77DD] disabled:opacity-60"
      >
        {status === 'loading' ? 'Subscribingâ€¦' : 'Subscribe'}
      </button>
    </form>
  );
}

// â”€â”€â”€ Data â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const FOOTER_COLUMNS = [
  {
    title: 'About Hamplard',
    links: [
      { label: 'Our story', href: '/about' },
      { label: 'Teach on Hamplard', href: '/teach' },
      { label: 'Team plans', href: '/teams' },
      { label: 'Careers', href: '/#careers' },
      { label: 'Partner with us', href: '/#partners' },
    ],
  },
  {
    title: 'Courses',
    links: [
      { label: 'All courses', href: '/dashboard/courses' },
      { label: 'Free courses', href: '/courses/free' },
      { label: 'Tailoring', href: '/dashboard/courses?category=tailoring' },
      { label: 'Makeup Artistry', href: '/dashboard/courses?category=makeup' },
      { label: 'Baking', href: '/dashboard/courses?category=baking' },
      { label: 'Photography', href: '/dashboard/courses?category=photography' },
    ],
  },
  {
    title: 'Support',
    links: [
      { label: 'Help center', href: '/help' },
      { label: 'Verify certificate', href: '/verify' },
      { label: 'Contact us', href: '/contact' },
      { label: 'Community', href: '/#community' },
      { label: 'FAQs', href: '/#faqs' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of service', href: '/terms' },
      { label: 'Privacy policy', href: '/privacy' },
      { label: 'Cookie policy', href: '/privacy#cookies' },
      { label: 'Refund policy', href: '/terms' },
      { label: 'Sitemap', href: '/sitemap.xml' },
      { label: 'Accessibility', href: '/#accessibility' },
    ],
  },
] as const;

const SOCIAL_LINKS = [
  {
    label: 'LinkedIn',
    href: 'https://linkedin.com/company/hamplard',
    // LinkedIn logo path
    icon: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z M4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  },
  {
    label: 'X (Twitter)',
    href: 'https://x.com/hamplard',
    // X / Twitter logo
    icon: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
  {
    label: 'YouTube',
    href: 'https://youtube.com/@hamplard',
    // YouTube logo path
    icon: 'M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29.94 29.94 0 0 0 1 12a29.94 29.94 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29.94 29.94 0 0 0 23 12a29.94 29.94 0 0 0-.46-5.58zM9.75 15.02V8.98L15.5 12l-5.75 3.02z',
  },
  {
    label: 'Instagram',
    href: 'https://instagram.com/hamplard',
    // Instagram logo path
    icon: 'M17 2H7a5 5 0 0 0-5 5v10a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5V7a5 5 0 0 0-5-5Zm-5 14a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm5.5-9.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  },
] as const;

// â”€â”€â”€ Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function Footer() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#26215C] text-white" aria-label="Site footer">
      <div className="mx-auto max-w-7xl px-6 py-14 sm:px-8 lg:px-10">

        {/* â”€â”€ Brand + Social column (always visible, above columns on mobile) â”€â”€ */}
        <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between lg:hidden">
          <div className="space-y-1">
            <p className="font-display text-xl font-semibold tracking-tight text-white">
              Hamplard
            </p>
            <p className="max-w-xs text-sm leading-relaxed text-slate-300">
              Empowering ambitious learners across Africa with practical online courses.
            </p>
          </div>
          <SocialRow />
        </div>

        {/* â”€â”€ Desktop 4-column grid â”€â”€ */}
        <div className="hidden lg:grid lg:grid-cols-[2fr_1fr_1fr_1fr] lg:gap-10">
          {/* Brand column */}
          <div className="space-y-6">
            <div className="space-y-3">
              <p className="font-display text-xl font-semibold tracking-tight text-white">
                Hamplard
              </p>
              <p className="text-sm leading-7 text-slate-300">
                Hamplard empowers ambitious learners across Africa with practical online courses
                in tailoring, makeup, baking, and photography.
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Follow us
              </p>
              <SocialRow />
            </div>
          </div>

          {/* Link columns */}
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                {col.title}
              </h2>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-300 transition-colors hover:text-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* â”€â”€ Mobile accordion â”€â”€ */}
        <div className="space-y-0 divide-y divide-white/10 lg:hidden">
          {FOOTER_COLUMNS.map((col, index) => {
            const isOpen = openIndex === index;
            return (
              <div key={col.title}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`footer-section-${index}`}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left"
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                >
                  <span className="text-sm font-semibold text-white">{col.title}</span>
                  <span
                    className="text-lg leading-none text-slate-400 transition-transform duration-300"
                    aria-hidden="true"
                    style={{ transform: isOpen ? 'rotate(45deg)' : 'rotate(0deg)' }}
                  >
                    +
                  </span>
                </button>
                <div
                  id={`footer-section-${index}`}
                  className="overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out"
                  style={{
                    maxHeight: isOpen ? '16rem' : '0',
                    opacity: isOpen ? 1 : 0,
                  }}
                >
                  <ul className="space-y-3 pb-5">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          href={link.href}
                          className="text-sm text-slate-300 transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>

        {/* â”€â”€ Newsletter â”€â”€ */}
        <div className="mt-12 rounded-xl border border-white/10 bg-white/5 px-6 py-8 sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Stay in the loop
          </p>
          <h2 className="mt-2 text-lg font-semibold text-white">
            Get course drops and career tips in your inbox
          </h2>
          <p className="mt-1 text-sm text-slate-400">No spam, unsubscribe any time.</p>
          <div className="mt-4">
            <NewsletterForm />
          </div>
        </div>

        {/* â”€â”€ Bottom bar â”€â”€ */}
        <div className="mt-8 border-t border-white/10 pt-8 sm:flex sm:items-center sm:justify-between">
          <p className="text-sm text-slate-400">
            Â© {currentYear} Hamplard. All rights reserved.
          </p>
          {/* Social row visible on mobile bottom bar */}
          <div className="mt-6 sm:mt-0 lg:hidden">
            <SocialRow />
          </div>
        </div>
      </div>
    </footer>
  );
}

// â”€â”€â”€ Social icon row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function SocialRow() {
  return (
    <div className="flex items-center gap-3" aria-label="Social media links">
      {SOCIAL_LINKS.map((social) => (
        <a
          key={social.label}
          href={social.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Follow Hamplard on ${social.label}`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:border-[#7F77DD] hover:bg-[#7F77DD]/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7F77DD]"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 fill-current"
            aria-hidden="true"
            focusable="false"
          >
            <path d={social.icon} />
          </svg>
        </a>
      ))}
    </div>
  );
}
