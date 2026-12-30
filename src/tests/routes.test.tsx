import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/App';
import { NAVIGATION_ITEMS } from '@/config/navigation';
import { AppProvider } from '@/context/AppContext';
import { ServicesProvider } from '@/context/ServicesContext';
import { createMockServices } from '@/services';

function renderAtRoute(path: string) {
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

describe('Application routes', () => {
  it('defines all 27 routes in NAVIGATION_ITEMS', () => {
    expect(NAVIGATION_ITEMS).toHaveLength(27);
  });

  it.each(NAVIGATION_ITEMS)(
    'renders route $path ($label) without throwing and displays expected heading',
    async (item) => {
      renderAtRoute(item.path);

      await waitFor(
        () => {
          const headings = screen.getAllByRole('heading');
          expect(headings.length).toBeGreaterThan(0);
          const matchingHeading = headings.some((h) =>
            h.textContent?.toLowerCase().includes(item.label.toLowerCase()),
          );
          const labelMatches = screen.queryAllByText(
            new RegExp(item.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
          );
          expect(matchingHeading || labelMatches.length > 0).toBe(true);
        },
        { timeout: 3000 },
      );
    },
  );

  it('renders root "/" alias to Overview', async () => {
    renderAtRoute('/');
    await waitFor(() => {
      expect(screen.getAllByRole('heading').length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Overview/i).length).toBeGreaterThan(0);
    });
  });

  it('renders 404 Not Found page for unknown routes', async () => {
    renderAtRoute('/non-existent-route-xyz');
    await waitFor(() => {
      expect(
        screen.getByText(/This command route does not exist/i),
      ).toBeInTheDocument();
    });
  });
});
