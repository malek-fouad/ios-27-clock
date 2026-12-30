# SVG Optical Refraction System (`<LiquidGlassFilters />`)

`<LiquidGlassFilters />` is mounted once at the application root (`src/App.tsx`) using a zero-size SVG element (`width="0" height="0"`, `aria-hidden="true"`, `position: absolute; pointer-events: none` — never `display: none`).

## Displacement Map Generation (2× Retina Biconvex Snell's Law)

Each target filter generates a **2× supersampled** offscreen `<canvas>` PNG data URI matching the target's exact aspect ratio (`cw = width * 2`, `ch = height * 2`) with smooth anti-aliased gradients:

1. Compute the rounded-box SDF (`dist`) and unit outward gradient `(nx, ny)` for `(width, height, radius)`.
2. Across the interior plateau (`dist < -bevel`), apply a subtle inward dome magnification proportional to normalized position `(vx, vy)` (`-vx * plateauMagnify`, `-vy * plateauMagnify`).
3. Across the outer bevel (`-bevel <= dist <= 1.5 * 2`), evaluate Snell's law (`IOR = 1.5`, `SLAB_THICKNESS = 0.55`, dome profile `h(u) = sqrt(1 - u^2.2)`):
   - `thetaI = atan(|dh/du|)`
   - `thetaT = asin(sin(thetaI) / 1.5)`
   - `shift(u) = (SLAB_THICKNESS + h(u)) * tan(thetaI - thetaT)`
   - Normalize by the sampled peak shift, apply a 1.5px anti-aliased outer edge fade, and bend rays **inward** (`-nx * rimWeight`, `-ny * rimWeight`) so curved glass edges visibly pull and bend underlying text like iOS 27 `world-clock.png`.
4. Encode clamped `(dx, dy)` in `[-1, 1]` into neutral-centered `R` and `G` channels (`128 + d * 127`).

## 3-Channel RGB Chromatic Dispersion

Each `<filter colorInterpolationFilters="sRGB">` feeds the displacement map via `<feImage preserveAspectRatio="none" />` into three staggered `<feDisplacementMap>` passes:

- **Red channel**: `scale * (1 + 0.12)` (`1.12×`) isolated via `<feColorMatrix>` (preserving alpha: row 4 `0 0 0 1 0`)
- **Green channel**: `scale * 1.00` (`1.00×`) isolated via `<feColorMatrix>`
- **Blue channel**: `scale * (1 - 0.12)` (`0.88×`) isolated via `<feColorMatrix>`

Channels are recombined using two `<feBlend mode="screen" />` nodes so pure `#000000` OLED blacks stay black and bright white typography acquires subtle prism fringing at curved glass rims.

## Filter Targets

| Filter ID | Target | CSS Size (`W×H`) | Map (`2×`) | Radius | Bevel Ratio | Scale | Dispersion | Plateau Magnify |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `liquid-glass-pill` | Bottom floating `TabBar` capsule | `361×62` | `722×124` | `31` | `0.25` | `26` | `±12%` | `0.08` |
| `liquid-glass-pill-sm` | Header `Edit` / `Done` pills | `68×38` | `136×76` | `19` | `0.26` | `16` | `±12%` | `0.07` |
| `liquid-glass-circle` | Circular `+`, `×`, `<`, Settings pills | `40×40` | `80×80` | `20` | `0.26` | `16` | `±12%` | `0.07` |
| `liquid-glass-control` | Stopwatch / Timer circular controls | `80×80` | `160×160` | `40` | `0.24` | `20` | `±12%` | `0.08` |
| `liquid-glass-search` | Choose a City bottom search bar | `361×44` | `722×88` | `22` | `0.25` | `18` | `±12%` | `0.06` |
| `liquid-glass-knob` | Slide to Stop circular glass knob | `64×64` | `128×128` | `32` | `0.26` | `20` | `±12%` | `0.09` |
| `liquid-glass-switch` | `LiquidSwitch` active/drag droplet thumb | `50×34` | `100×68` | `17` | `0.22` | `5.5` | `±5%` | `0.04` |

## Chromium Optical Ordering & Fallback

CSS `@supports (backdrop-filter: url(#...))` alone is unreliable because Safari and Firefox accept the syntax without rendering SVG backdrop refraction.

- **Default CSS (all browsers, incl. Safari & Firefox)**: `backdrop-filter: blur(24px) saturate(190%) brightness(1.08)` plus `-webkit-backdrop-filter`.
- **Chromium (`html[data-refraction="svg"]`)**: applies `url(#...)` **before** a lighter optical blur so refracted text stays crisp:
  - `.glassPill`, `.glassPillSm`, `.glassCircle`, `.glassControl`: `url(#...) blur(8px) saturate(200%) brightness(1.08) contrast(1.04)`
  - `.glassSearch`: `url(#liquid-glass-search) blur(10px) saturate(200%) brightness(1.08) contrast(1.04)`
  - `.glassKnob`: `url(#liquid-glass-knob) blur(6px) saturate(200%) brightness(1.08) contrast(1.04)`
- **Fresnel Specular Rims**: masked `::before` pseudo-elements (`mask-composite: exclude`) render opposing top-left/bottom-right edge caustics (plus a warm amber top-arc `conic-gradient` on the `SlideToStop` knob) paired with inner dark bevel shadows and reactive `--glass-opacity` fills.
- **`prefers-reduced-transparency: reduce`**: removes `data-refraction`, raises glass opacity, and disables backdrop filters.
