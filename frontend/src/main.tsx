import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { TooltipProvider } from './components/ui/Tooltip';
import { queryClient } from './lib/queryClient';
import './index.css';
import App from './App.tsx';

const rootEl = document.getElementById('root')!;
const appTree = (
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

const hasPrerenderedMarkup =
  rootEl.hasChildNodes() && !rootEl.innerHTML.includes('<!--app-html-->');

if (hasPrerenderedMarkup && window.location.pathname === '/') {
  hydrateRoot(rootEl, appTree);
} else {
  if (hasPrerenderedMarkup) {
    rootEl.innerHTML = '';
  }
  createRoot(rootEl).render(appTree);
}
