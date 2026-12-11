import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import { WordAddinApp } from './WordAddinApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WordAddinApp />
  </StrictMode>,
);
