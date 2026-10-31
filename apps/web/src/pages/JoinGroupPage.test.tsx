// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import JoinGroupPage from './JoinGroupPage';

const mocks = vi.hoisted(() => ({
  join: vi.fn(),
  preview: vi.fn(),
}));

vi.mock('@/shared/hooks/useUser', () => ({
  useUserProfile: () => ({ data: { id: 'me', isOnboarded: true }, isPending: false, error: null }),
}));
vi.mock('@/features/groups/hooks/useGroups', () => ({
  useInvitePreview: (code: string, enabled: boolean) => {
    mocks.preview(code, enabled);
    return {
      data: { group: { id: 'group-1', name: 'Weekend away', category: 'TRIP', description: null, memberCount: 4, alreadyMember: false, isFull: false } },
      isPending: false,
      isError: false,
    };
  },
  useJoinGroup: () => ({ mutate: mocks.join, isPending: false, isError: false }),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

it('verifies the group and waits for an explicit join confirmation', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/groups/join/ab12cd']}>
        <Routes>
          <Route path="/groups/join/:inviteCode" element={<JoinGroupPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(mocks.preview).toHaveBeenCalledWith('AB12CD', true);
  expect(screen.getByRole('heading', { name: 'Weekend away' })).toBeTruthy();
  expect(screen.getByText('Travel · 4 members')).toBeTruthy();
  expect(mocks.join).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Join Weekend away' }));
  expect(mocks.join).toHaveBeenCalledWith('AB12CD', expect.objectContaining({ onSuccess: expect.any(Function) }));
});
