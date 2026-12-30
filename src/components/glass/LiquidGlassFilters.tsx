import { useEffect, useMemo } from 'react';

interface FilterTarget {
  id: string;
  width: number;
  height: number;
  radius: number;
  bevelRatio: number;
  scale: number;
  dispersion: number;
  plateauMagnify: number;
}

const IOR = 1.5;
const SLAB_THICKNESS = 0.55;
const DOME_EXPONENT = 2.2;
const MAP_SUPERSAMPLE = 2;

const FILTER_TARGETS: readonly FilterTarget[] = [
  {
    id: 'liquid-glass-pill',
    width: 361,
    height: 62,
    radius: 31,
    bevelRatio: 0.25,
    scale: 26,
    dispersion: 0.12,
    plateauMagnify: 0.08,
  },
  {
    id: 'liquid-glass-pill-sm',
    width: 68,
    height: 38,
    radius: 19,
    bevelRatio: 0.26,
    scale: 16,
    dispersion: 0.12,
    plateauMagnify: 0.07,
  },
  {
    id: 'liquid-glass-circle',
    width: 40,
    height: 40,
    radius: 20,
    bevelRatio: 0.26,
    scale: 16,
    dispersion: 0.12,
    plateauMagnify: 0.07,
  },
  {
    id: 'liquid-glass-control',
    width: 80,
    height: 80,
    radius: 40,
    bevelRatio: 0.24,
    scale: 20,
    dispersion: 0.12,
    plateauMagnify: 0.08,
  },
  {
    id: 'liquid-glass-search',
    width: 361,
    height: 44,
    radius: 22,
    bevelRatio: 0.25,
    scale: 18,
    dispersion: 0.12,
    plateauMagnify: 0.06,
  },
  {
    id: 'liquid-glass-knob',
    width: 64,
    height: 64,
    radius: 32,
    bevelRatio: 0.26,
    scale: 20,
    dispersion: 0.12,
    plateauMagnify: 0.09,
  },
  {
    id: 'liquid-glass-switch',
    width: 50,
    height: 34,
    radius: 17,
    bevelRatio: 0.22,
    scale: 5.5,
    dispersion: 0.05,
    plateauMagnify: 0.04,
  },
];

function roundedRectSdfAndNormal(
  x: number,
  y: number,
  halfW: number,
  halfH: number,
  radius: number,
): { dist: number; nx: number; ny: number } {
  const bx = halfW - radius;
  const by = halfH - radius;
  const px = x - halfW;
  const py = y - halfH;
  const qx = Math.abs(px) - bx;
  const qy = Math.abs(py) - by;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const outside = Math.hypot(ox, oy);
  const inside = Math.min(Math.max(qx, qy), 0);
  const dist = outside + inside - radius;

  let nx = 0;
  let ny = 0;
  if (outside > 0.0001) {
    nx = (ox / outside) * (px >= 0 ? 1 : -1);
    ny = (oy / outside) * (py >= 0 ? 1 : -1);
  } else if (qx > qy) {
    nx = px >= 0 ? 1 : -1;
    ny = 0;
  } else {
    nx = 0;
    ny = py >= 0 ? 1 : -1;
  }

  return { dist, nx, ny };
}

/**
 * Computes Snell's-law lateral optical shift for normalized rim coordinate
 * u in [0, 1] (0 = inner bevel edge, 1 = outer glass rim).
 */
function snellShift(u: number): number {
  const clamped = Math.min(0.995, Math.max(0, u));
  const uPow = Math.pow(clamped, DOME_EXPONENT);
  const height = Math.sqrt(Math.max(0, 1 - uPow));
  const dH =
    (DOME_EXPONENT * Math.pow(clamped, DOME_EXPONENT - 1)) /
    (2 * Math.max(0.08, height));
  const thetaI = Math.atan(dH);
  const sinT = Math.min(0.999, Math.sin(thetaI) / IOR);
  const thetaT = Math.asin(sinT);
  const delta = thetaI - thetaT;
  return (SLAB_THICKNESS + height) * Math.tan(delta);
}

function buildSnellBevelMap(target: FilterTarget): string {
  if (typeof document === 'undefined') return '';
  const cw = target.width * MAP_SUPERSAMPLE;
  const ch = target.height * MAP_SUPERSAMPLE;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(cw, ch);
  const data = img.data;
  const halfW = cw / 2;
  const halfH = ch / 2;
  const radius = target.radius * MAP_SUPERSAMPLE;
  const bevel = Math.min(cw, ch) * target.bevelRatio;

  let peakShift = 0.0001;
  for (let i = 1; i <= 128; i++) {
    const s = snellShift(i / 128);
    if (s > peakShift) peakShift = s;
  }

  for (let y = 0; y < ch; y++) {
    const vy = (y + 0.5 - halfH) / Math.max(1, halfH);
    for (let x = 0; x < cw; x++) {
      const vx = (x + 0.5 - halfW) / Math.max(1, halfW);
      const idx = (y * cw + x) * 4;
      const { dist, nx, ny } = roundedRectSdfAndNormal(
        x + 0.5,
        y + 0.5,
        halfW,
        halfH,
        radius,
      );

      // Gentle inward dome magnification across the interior plateau
      let dx = -vx * target.plateauMagnify;
      let dy = -vy * target.plateauMagnify;

      if (dist > 1.5 * MAP_SUPERSAMPLE) {
        dx = 0;
        dy = 0;
      } else if (dist >= -bevel) {
        const u = Math.min(1, Math.max(0, (dist + bevel) / bevel));
        const bevelMag = snellShift(u) / peakShift;
        // Smooth anti-aliased edge attenuation over the outermost 1.5 CSS px
        const aaWidth = 1.5 * MAP_SUPERSAMPLE;
        const edgeFade = dist <= 0 ? 1 : Math.max(0, 1 - dist / aaWidth);
        const rimWeight = bevelMag * edgeFade;
        // Inward Snell refraction bends outer backdrop rays toward the lens center
        dx = dx * (1 - u * 0.6) * edgeFade - nx * rimWeight;
        dy = dy * (1 - u * 0.6) * edgeFade - ny * rimWeight;
      }

      const clampedX = Math.max(-1, Math.min(1, dx));
      const clampedY = Math.max(-1, Math.min(1, dy));

      data[idx] = Math.round(128 + clampedX * 127);
      data[idx + 1] = Math.round(128 + clampedY * 127);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function isChromiumBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/(Firefox|FxiOS)/i.test(ua)) return false;
  return /(Chrome|Chromium|Edg)\//i.test(ua);
}

export function LiquidGlassFilters() {
  const filters = useMemo(
    () =>
      FILTER_TARGETS.map((target) => ({
        ...target,
        href: buildSnellBevelMap(target),
      })),
    [],
  );

  useEffect(() => {
    const root = document.documentElement;
    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-transparency: reduce)')
        : null;

    const applyGate = () => {
      const supportsUrlBackdrop =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('backdrop-filter', 'url(#liquid-glass-pill) blur(8px)');
      const reducedTransparency = mq?.matches ?? false;

      if (isChromiumBrowser() && supportsUrlBackdrop && !reducedTransparency) {
        root.dataset.refraction = 'svg';
      } else {
        delete root.dataset.refraction;
      }
    };

    applyGate();
    mq?.addEventListener?.('change', applyGate);
    return () => {
      mq?.removeEventListener?.('change', applyGate);
      delete root.dataset.refraction;
    };
  }, []);

  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: 'absolute', pointerEvents: 'none' }}
    >
      <defs>
        {filters.map((f) => {
          const scaleR = Number((f.scale * (1 + f.dispersion)).toFixed(2));
          const scaleG = f.scale;
          const scaleB = Number((f.scale * (1 - f.dispersion)).toFixed(2));

          return (
            <filter
              key={f.id}
              id={f.id}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              {f.href ? (
                <>
                  <feImage
                    href={f.href}
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    preserveAspectRatio="none"
                    result="disp"
                  />

                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="disp"
                    scale={scaleR}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispR"
                  />
                  <feColorMatrix
                    in="dispR"
                    type="matrix"
                    values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="chanR"
                  />

                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="disp"
                    scale={scaleG}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispG"
                  />
                  <feColorMatrix
                    in="dispG"
                    type="matrix"
                    values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                    result="chanG"
                  />

                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="disp"
                    scale={scaleB}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="dispB"
                  />
                  <feColorMatrix
                    in="dispB"
                    type="matrix"
                    values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                    result="chanB"
                  />

                  <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
                  <feBlend in="rg" in2="chanB" mode="screen" />
                </>
              ) : (
                <feBlend in="SourceGraphic" in2="SourceGraphic" mode="normal" />
              )}
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}
