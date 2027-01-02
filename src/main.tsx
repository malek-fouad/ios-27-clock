import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initDesktopDocumentAttribute } from './platform/desktopBridge';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/reset.css';
import App from './App.tsx';

initDesktopDocumentAttribute();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
