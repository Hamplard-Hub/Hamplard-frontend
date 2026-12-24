import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContactPage from '@/app/contact/page';

const { submit, success, error } = vi.hoisted(() => ({
  submit: vi.fn(), success: vi.fn(), error: vi.fn(),
}));

vi.mock('@/components/layout/TopBar', () => ({ TopBar: () => null }));
vi.mock('@/components/ui/ToastProvider', () => ({
  useToastContext: () => ({ success, error }),
}));
vi.mock('@/lib/api/services', () => ({ contactApi: { submitContactForm: submit } }));

function fillForm() {
  fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Ada Example' } });
  fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: 'ada@example.com' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please help with my course.' } });
}

describe('contact form error handling', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows Zod issues and focuses the first invalid field without submitting', () => {
    render(<ContactPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Message is required.')).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name')).toHaveFocus();
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Ada' } });
    expect(screen.queryByText('Name is required.')).not.toBeInTheDocument();
  });

  it('preserves the payload and success feedback for a valid submission', async () => {
    submit.mockResolvedValueOnce(undefined);
    render(<ContactPage />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(await screen.findByText('Message sent successfully!')).toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith({
      name: 'Ada Example', email: 'ada@example.com', subject: 'General',
      message: 'Please help with my course.',
    });
    expect(success).toHaveBeenCalledWith(expect.objectContaining({ title: 'Message sent!' }));
  });

  it.each<[unknown, string]>([
    [{ isAxiosError: true, response: { data: { message: 'Please try later.' } } }, 'Please try later.'],
    [new Error('Network failed'), 'Failed to send message. Please try again.'],
    [null, 'Failed to send message. Please try again.'],
    [{ isAxiosError: true, response: { data: { message: { invalid: true } } } }, 'Failed to send message. Please try again.'],
  ])('handles a rejected API value safely: %j', async (failure, message) => {
    submit.mockRejectedValueOnce(failure);
    render(<ContactPage />);
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith({ title: 'Error', description: message }));
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled();
    expect(screen.getByLabelText('Message')).toHaveValue('Please help with my course.');
  });
});
