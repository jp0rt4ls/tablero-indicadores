import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Tablero } from './vista/Tablero.tsx';
import './vista/estilos.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Tablero />
  </StrictMode>,
);
