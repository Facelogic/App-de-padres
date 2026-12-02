import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './adapters/driving/ui/styles/tokens.css';
import './adapters/driving/ui/styles/base.css';
import './adapters/driving/ui/styles/components.css';
import './adapters/driving/ui/styles/face.css';
import { startServiceWorker } from './adapters/driving/pwa/service-worker';
import { AppProvider } from './adapters/driving/ui/hooks/app-context';
import { router } from './adapters/driving/ui/router';
import { app, demo } from './composition/app';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');

void app.refresh();

createRoot(root).render(
  <StrictMode>
    <AppProvider value={{ app, demo }}>
      <RouterProvider router={router} />
    </AppProvider>
  </StrictMode>,
);

startServiceWorker((path) => void router.navigate(path));
