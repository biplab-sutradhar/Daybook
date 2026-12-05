/** @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LoginScreen } from './AuthScreen';

describe('LoginScreen', () => {
  it('keeps account restrictions out of the sign-in screen', () => {
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);
    expect(screen.queryByText(/portfolio demo|10 accounts|100 MB|deleted.*7 days/i)).toBeNull();
  });

  it('allows showing and hiding the password', () => {
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);

    const passwordInput = screen.getByLabelText('Password');
    fireEvent.change(passwordInput, { target: { value: 'secret1' } });

    expect(passwordInput.getAttribute('type')).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.getAttribute('type')).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput.getAttribute('type')).toBe('password');
  });

  it('requires matching passwords before creating an account', async () => {
    const onSignUp = vi.fn(async () => undefined);
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={onSignUp} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'visitor@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different1' } });
    fireEvent.submit(screen.getByLabelText('Email address').closest('form')!);

    expect((await screen.findByRole('alert')).textContent).toMatch(/passwords don’t match/i);
    expect(onSignUp).not.toHaveBeenCalled();
  });

  it('creates an account with the confirmed password', async () => {
    const onSignUp = vi.fn(async () => undefined);
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={onSignUp} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'visitor@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'secret1' } });
    fireEvent.submit(screen.getByLabelText('Email address').closest('form')!);

    expect(onSignUp).toHaveBeenCalledWith('visitor@example.com', 'secret1');
  });

  it('asks users to confirm their account from email when required', async () => {
    const onSignUp = vi.fn(async () => true);
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={onSignUp} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'visitor@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'secret1' } });
    fireEvent.submit(screen.getByLabelText('Email address').closest('form')!);

    expect((await screen.findByRole('status')).textContent).toMatch(/check your email for a confirmation link/i);
  });

  it('lets visitors enter the app without an account', () => {
    const onExploreGuest = vi.fn();
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onExploreGuest={onExploreGuest} onShowFeatures={() => undefined} />);

    fireEvent.click(screen.getByRole('button', { name: 'Explore without an account' }));
    expect(onExploreGuest).toHaveBeenCalledOnce();
  });

  it('lets visitors open the public features page', () => {
    const onShowFeatures = vi.fn();
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onExploreGuest={() => undefined} onShowFeatures={onShowFeatures} />);

    fireEvent.click(screen.getByRole('button', { name: 'See all features' }));
    expect(onShowFeatures).toHaveBeenCalledOnce();
  });

  it('credits Biplab once with a link on the sign-in page', () => {
    render(<LoginScreen onSignIn={async () => undefined} onSignUp={async () => undefined} onExploreGuest={() => undefined} onShowFeatures={() => undefined} />);

    expect(screen.getByRole('link', { name: 'Biplab' }).getAttribute('href')).toBe('https://biplab-portfolio.vercel.app/');
  });
});
