import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from './components/ui/Tooltip';
import { AppRoutes } from './App';

export function render(url: string): string {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return renderToString(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>
          <StaticRouter location={url}>
            <AppRoutes />
          </StaticRouter>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                borderRadius: '5px',
                border: '1px solid #2B2D29',
                background: '#151614',
                color: '#FDFCF9',
                fontFamily: 'var(--font-sans)',
                fontSize: '12px',
                boxShadow: '0 12px 32px rgba(21, 22, 20, 0.22)',
              },
            }}
          />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  );
}
