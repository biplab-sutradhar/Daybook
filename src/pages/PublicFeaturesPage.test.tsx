/** @vitest-environment jsdom */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PublicFeaturesPage } from './PublicFeaturesPage';

describe('PublicFeaturesPage', () => {
  it('explains the app features and provides public navigation actions', () => {
    const onExplore = vi.fn();
    const onBack = vi.fn();
    const onSignIn = vi.fn();
    render(<PublicFeaturesPage onExplore={onExplore} onBack={onBack} onSignIn={onSignIn} backLabel="Back to sign in" />);

    expect(screen.getByRole('heading', { name: 'Features made for everyday thinking' })).toBeTruthy();
    expect(screen.getByText('A daily log')).toBeTruthy();
    expect(screen.getByText('Data exports')).toBeTruthy();
    expect(screen.getByText('Try it without an account')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Biplab' }).getAttribute('href')).toBe('https://biplab-portfolio.vercel.app/');

    fireEvent.click(screen.getByRole('button', { name: 'Explore the workspace' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to save online' }));
    expect(onExplore).toHaveBeenCalledOnce();
    expect(onSignIn).toHaveBeenCalledOnce();
  });
});
