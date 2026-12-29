import { memo, type CSSProperties } from 'react';

interface SnowflakeSpec {
  id: number;
  left: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
}

const SNOWFLAKES: SnowflakeSpec[] = [
  // Left edge zone (0.6% – 14.5%)
  { id: 1, left: 0.8, size: 5, opacity: 0.45, duration: 13.5, delay: -2.1, drift: 10 },
  { id: 2, left: 1.9, size: 8, opacity: 0.65, duration: 11.2, delay: -6.4, drift: -14 },
  { id: 3, left: 2.8, size: 4, opacity: 0.32, duration: 17.4, delay: -11.8, drift: 12 },
  { id: 4, left: 3.7, size: 7, opacity: 0.56, duration: 12.6, delay: -4.2, drift: -8 },
  { id: 5, left: 4.9, size: 6, opacity: 0.48, duration: 14.9, delay: -14.1, drift: 15 },
  { id: 6, left: 5.8, size: 9, opacity: 0.68, duration: 10.6, delay: -8.3, drift: -12 },
  { id: 7, left: 6.7, size: 4, opacity: 0.28, duration: 18.2, delay: -1.3, drift: 9 },
  { id: 8, left: 7.6, size: 7, opacity: 0.52, duration: 13.1, delay: -10.5, drift: -15 },
  { id: 9, left: 8.5, size: 5, opacity: 0.4, duration: 15.8, delay: -5.7, drift: 11 },
  { id: 10, left: 9.4, size: 6, opacity: 0.46, duration: 12.3, delay: -16.2, drift: -9 },
  { id: 11, left: 10.3, size: 8, opacity: 0.55, duration: 11.8, delay: -3.6, drift: 14 },
  { id: 12, left: 11.4, size: 4, opacity: 0.26, duration: 18.6, delay: -9.9, drift: -10 },
  { id: 13, left: 12.3, size: 6, opacity: 0.38, duration: 14.2, delay: -7.1, drift: 13 },
  { id: 14, left: 13.2, size: 5, opacity: 0.3, duration: 16.5, delay: -13.4, drift: -7 },
  { id: 15, left: 14.4, size: 4, opacity: 0.25, duration: 17.9, delay: -0.6, drift: 8 },

  // Right edge zone (85.5% – 99.2%)
  { id: 16, left: 85.6, size: 4, opacity: 0.25, duration: 17.6, delay: -3.2, drift: -8 },
  { id: 17, left: 86.7, size: 5, opacity: 0.31, duration: 15.9, delay: -12.7, drift: 10 },
  { id: 18, left: 87.6, size: 6, opacity: 0.39, duration: 13.8, delay: -6.8, drift: -13 },
  { id: 19, left: 88.8, size: 4, opacity: 0.27, duration: 18.9, delay: -15.3, drift: 9 },
  { id: 20, left: 89.7, size: 8, opacity: 0.54, duration: 11.6, delay: -1.9, drift: -14 },
  { id: 21, left: 90.6, size: 6, opacity: 0.44, duration: 12.8, delay: -9.1, drift: 11 },
  { id: 22, left: 91.5, size: 5, opacity: 0.38, duration: 15.4, delay: -4.8, drift: -10 },
  { id: 23, left: 92.4, size: 7, opacity: 0.53, duration: 12.9, delay: -13.9, drift: 16 },
  { id: 24, left: 93.3, size: 4, opacity: 0.29, duration: 17.2, delay: -7.5, drift: -9 },
  { id: 25, left: 94.2, size: 9, opacity: 0.7, duration: 10.2, delay: -11.1, drift: 12 },
  { id: 26, left: 95.1, size: 6, opacity: 0.47, duration: 14.5, delay: -2.6, drift: -15 },
  { id: 27, left: 96.3, size: 7, opacity: 0.57, duration: 12.1, delay: -8.9, drift: 8 },
  { id: 28, left: 97.2, size: 4, opacity: 0.33, duration: 16.8, delay: -14.8, drift: -11 },
  { id: 29, left: 98.1, size: 8, opacity: 0.64, duration: 11.4, delay: -5.2, drift: 14 },
  { id: 30, left: 99.1, size: 5, opacity: 0.46, duration: 13.7, delay: -17.1, drift: -10 },
];

export const WinterSnow = memo(function WinterSnow() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden select-none"
    >
      {SNOWFLAKES.map((flake) => {
        const style = {
          left: `${flake.left}%`,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          animationDuration: `${flake.duration}s`,
          animationDelay: `${flake.delay}s`,
          background:
            'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(186,230,253,0.45) 60%, transparent 100%)',
          '--snow-drift': `${flake.drift}px`,
        } as CSSProperties;

        return <span key={flake.id} className="winter-snowflake" style={style} />;
      })}
    </div>
  );
});
