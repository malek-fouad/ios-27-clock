import type { ReactNode } from 'react';
import glass from '../../styles/glass.module.css';
import styles from './GlassPill.module.css';

interface GlassPillProps {
  variant?: 'pill' | 'circle' | 'orange-circle';
  tint?: 'default' | 'orange';
  ariaLabel?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function GlassPill({
  variant = 'pill',
  tint = 'default',
  ariaLabel,
  onClick,
  disabled = false,
  className = '',
  children,
}: GlassPillProps) {
  const classes = [
    styles.button,
    glass.interactive,
    variant === 'pill' && `${glass.glassPillSm} ${styles.pill}`,
    variant === 'circle' && `${glass.glassCircle} ${styles.circle}`,
    variant === 'orange-circle' && `${styles.circle} ${styles.orangeSolid}`,
    tint === 'orange' && variant !== 'orange-circle' && styles.orangeText,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
