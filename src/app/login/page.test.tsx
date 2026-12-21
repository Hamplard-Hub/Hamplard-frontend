import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { getApiUrl } from '@/lib/api/config';
import { mockUser } from '@/test/msw/handlers';
import { server } from '@/test/msw/server';
import LoginPage from './page';
import { useAuthStore } from '@/lib/hooks/use-auth-store';

const apiUrl = getApiUrl().replace(/\/+$/, '');

const mockPush = vi.fn();
const mockGetSearchParam = vi.fn();
let submittedCredentials: { email: string; password: string } | undefined;

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: mockGetSearchParam }),
}));

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('LoginPage integration', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockGetSearchParam.mockReset();
    mockGetSearchParam.mockReturnValue(null);
    submittedCredentials = undefined;
    useAuthStore.getState().logout();
    localStorage.clear();
  });

  it('shows validation errors for both fields when the form is submitted empty', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /login/i }));

    expect(await screen.findByText('Email is required.')).toBeInTheDocument();
    expect(await screen.findByText('Password is required.')).toBeInTheDocument();
    expect(loginWithEmailMock).not.toHaveBeenCalled();
  });

  it('shows an email validation error for invalid email formats', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
  });

  it('shows a password validation error for short passwords', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /login/i }));

    expect(await screen.findByText('Password must be at least 8 characters.')).toBeInTheDocument();
  });

  it('submits valid credentials and redirects to the dashboard', async () => {
    server.use(
      http.post(`${apiUrl}/auth/email/login`, async ({ request }) => {
        submittedCredentials = (await request.json()) as {
          email: string;
          password: string;
        };
        return HttpResponse.json({
          success: true,
          data: {
            accessToken: 'token-123',
            user: { ...mockUser, email: 'student@example.com' },
          },
        });
      }),
    );
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(submittedCredentials).toEqual({
        email: 'student@example.com',
        password: 'password123',
      });
    });
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
    expect(localStorage.getItem('hamplard_token')).toBe('token-123');
  });

  it('redirects to /dashboard when callbackUrl is an external URL', async () => {
    const user = userEvent.setup();
    mockGetSearchParam.mockReturnValue('https://evil.example');
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
    expect(mockPush).not.toHaveBeenCalledWith('https://evil.example');
  });

  it('redirects to the requested same-origin path when callbackUrl is valid', async () => {
    const user = userEvent.setup();
    mockGetSearchParam.mockReturnValue('/dashboard/courses/123');
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard/courses/123');
    });
  });

  it('shows an inline error message when the API rejects with invalid credentials', async () => {
    server.use(
      http.post(`${apiUrl}/auth/email/login`, () =>
        HttpResponse.json({ message: 'Invalid credentials' }, { status: 401 }),
      ),
    );
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
  });
});
