import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/App';
import { AppProvider } from '@/context/AppContext';
import { ServicesProvider } from '@/context/ServicesContext';
import { createMockServices } from '@/services';

function renderRoute(path: string) {
  const services = createMockServices();
  return render(
    <ServicesProvider services={services}>
      <AppProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </AppProvider>
    </ServicesProvider>,
  );
}

function ensureMockLocalStorage() {
  if (
    typeof window !== 'undefined' &&
    window.localStorage &&
    typeof window.localStorage.clear === 'function'
  ) {
    window.localStorage.clear();
    return;
  }
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

describe('Interactive UI workflows', () => {
  beforeEach(() => {
    ensureMockLocalStorage();
    document.documentElement.classList.remove('dark');
  });

  it('toggles between dark and light themes via TopBar theme button', async () => {
    renderRoute('/overview');

    const toLightBtn = await screen.findByRole('button', {
      name: /Switch to light mode/i,
    });
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(toLightBtn);

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(window.localStorage.getItem('auso.ui.theme')).toBe('light');
      expect(
        screen.getByRole('button', { name: /Switch to dark mode/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Switch to dark mode/i }),
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(window.localStorage.getItem('auso.ui.theme')).toBe('dark');
    });
  });

  it('displays explicit ProvenanceBadge indicators on OverviewPage', async () => {
    renderRoute('/overview');

    await waitFor(() => {
      expect(screen.getAllByText('Demo').length).toBeGreaterThan(0);
    });
  });

  it('displays autonomous policy and zero follower/engagement-threshold notice on PublishingCalendarPage', async () => {
    renderRoute('/calendar');

    await waitFor(() => {
      expect(
        screen.getByText(/NO minimum follower\/engagement threshold required/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Autonomous \(No follower\/engagement gate\)/i),
      ).toBeInTheDocument();
    });
  });

  it('displays before/after revision comparison on CreativeStudioPage', async () => {
    renderRoute('/creative-studio');

    await waitFor(() => {
      expect(
        screen.getByText(/Before & After Design Comparison/i),
      ).toBeInTheDocument();
    });
  });

  it('defaults approval policy to "autonomous" on SettingsPage', async () => {
    renderRoute('/settings');

    const approvalsTab = await screen.findByRole('tab', {
      name: /Approval Policies/i,
    });
    fireEvent.click(approvalsTab);

    await waitFor(() => {
      const autonomousBtn = screen.getByRole('button', {
        name: /1\. Fully autonomous publishing after quality & compliance checks/i,
      });
      expect(autonomousBtn.className).toContain('border-[var(--accent-primary)]');
      expect(autonomousBtn.className).toContain('bg-[var(--accent-subtle)]');

      const manualBtn = screen.getByRole('button', {
        name: /4\. Manual approval for high-risk categories/i,
      });
      expect(manualBtn.className).not.toContain('bg-[var(--accent-subtle)]');
    });
  });
});
