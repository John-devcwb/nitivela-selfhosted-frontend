import NitivelaMark from './NitivelaMark';

interface LoadingSpinnerProps {
  size?: number;
  className?: string;
}

/**
 * App loader: the continuous ribbon settling with a damped tilt.
 * With reduced motion it only fades gently.
 */
export const LoadingSpinner = ({ size = 48, className = '' }: LoadingSpinnerProps) => (
  <div className={`flex items-center justify-center ${className}`} role="status">
    <NitivelaMark className="animate-mark-level text-content" style={{ width: size * 1.45, height: 'auto' }} />
  </div>
);
