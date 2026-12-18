import type { CSSProperties } from 'react';
import { useId } from 'react';

interface NitivelaMarkProps {
  className?: string;
  style?: CSSProperties;
  /** Uma cor só, usando currentColor. Serve para fundo escuro, marca d'água e impressão. */
  mono?: boolean;
  opacity?: number;
}

/**
 * Fita contínua da Nitivela: um caminho único que sobe, dobra e termina em luz.
 * Lê como presente, rota e futuro sem depender de letra, moeda ou gráfico.
 */
const NitivelaMark = ({ className = 'h-8 w-auto', style, mono = false, opacity }: NitivelaMarkProps) => {
  const gradientId = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="6 4 94 96"
      className={className}
      style={style}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      {!mono && (
        <defs>
          <linearGradient id={gradientId} x1="18" y1="88" x2="90" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0B3D42" />
            <stop offset="0.42" stopColor="#15917B" />
            <stop offset="0.76" stopColor="#8FCB80" />
            <stop offset="1" stopColor="#E9A94A" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M24 84C18 50 30 20 52 20c20 0 26 18 12 32-14 14-30 18-28 32 2 10 22 8 32-6 10-14 12-36 20-54"
        stroke={mono ? 'currentColor' : `url(#${gradientId})`}
        strokeWidth="17"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
      />
    </svg>
  );
};

export default NitivelaMark;
