import React from 'react';
import { render } from '@testing-library/react-native';

let mockAuth = { isAuthenticated: false, isInitialLoading: false };
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth }));
const mockRedirect = jest.fn((_p: { href: string }) => null);
jest.mock('expo-router', () => ({ Redirect: (p: { href: string }) => mockRedirect(p) }));

import Root from '../index';

describe('app entry', () => {
  beforeEach(() => mockRedirect.mockClear());
  it('signed-in students go straight to the dashboard', () => {
    mockAuth = { isAuthenticated: true, isInitialLoading: false };
    render(<Root />);
    expect(mockRedirect).toHaveBeenCalledWith(expect.objectContaining({ href: '/dashboard' }));
  });
  it('signed-out go to Welcome', () => {
    mockAuth = { isAuthenticated: false, isInitialLoading: false };
    render(<Root />);
    expect(mockRedirect).toHaveBeenCalledWith(expect.objectContaining({ href: '/auth/WelcomeScreen' }));
  });
  it('waits while the saved login is restored', () => {
    mockAuth = { isAuthenticated: false, isInitialLoading: true };
    render(<Root />);
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
