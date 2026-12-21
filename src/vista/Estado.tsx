export type NivelEstado = 'normal' | 'atencion' | 'critica' | 'sin-datos';

export const NOMBRE_ESTADO: Record<NivelEstado, string> = {
  normal: 'Normal',
  atencion: 'Atención',
  critica: 'Crítica',
  'sin-datos': 'Sin datos',
};

/** Cada estado tiene forma propia además de color, para quien no distingue los colores. */
export function IconoEstado({ nivel }: { nivel: NivelEstado }) {
  return (
    <svg className={`icono icono-${nivel}`} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {nivel === 'normal' && <circle cx="8" cy="8" r="4" />}
      {nivel === 'atencion' && <path d="M8 1.5 15 14H1Z" />}
      {nivel === 'critica' && <path d="M5 1h6l4 4v6l-4 4H5l-4-4V5Z" />}
      {nivel === 'sin-datos' && <circle cx="8" cy="8" r="5.5" className="hueco" />}
    </svg>
  );
}
