import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from './components/ui/Tooltip';
import './index.css';
import App from './App.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <App />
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
