import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { GlassPill } from '../../components/glass/GlassPill';
import { GlassSheet } from '../../components/glass/GlassSheet';
import {
  computeDarkGlassConfig,
  paintVisibleRowsToCanvas,
  useLiquidGlass,
} from '../../components/glass/useLiquidGlass';
import { useClock } from '../../state/clockStore';
import glass from '../../styles/glass.module.css';
import type { WorldClockEntry } from '../../types/clock';
import {
  buildCityCatalog,
  groupCitiesByLetter,
  isDuplicateCity,
  searchCityCatalog,
  type CityCatalogItem,
} from './cityCatalog';
import styles from './ChooseCitySheet.module.css';

interface ChooseCitySheetProps {
  open: boolean;
  existingClocks: readonly WorldClockEntry[];
  onSelectCity: (entry: WorldClockEntry) => void;
  onClose: () => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function ChooseCitySheet({
  open,
  existingClocks,
  onSelectCity,
  onClose,
}: ChooseCitySheetProps) {
  const { state } = useClock();
  const { glassOpacity } = state.persisted.settings;
  const [query, setQuery] = useState('');

  const searchRootRef = useRef<HTMLDivElement | null>(null);
  const backdropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const searchBarRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const railRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);

  const glassRefs = useMemo(() => [searchBarRef], []);
  const searchConfig = useMemo(
    () =>
      JSON.stringify(
        computeDarkGlassConfig(glassOpacity, {
          bevelMode: 0,
          cornerRadius: 22,
          zRadius: 18,
          refraction: 0.72,
          chromAberration: 0.05,
          edgeHighlight: 0.09,
          specular: 0.14,
          fresnel: 1.0,
          shadowOpacity: 0.35,
          shadowSpread: 10,
          saturation: 0.12,
          tintStrength: 0.04,
        }),
      ),
    [glassOpacity],
  );

  const { isActive, markChanged } = useLiquidGlass({
    enabled: open,
    rootRef: searchRootRef,
    glassRefs,
  });

  useEffect(() => {
    if (!isActive) return;
    const scrollEl = scrollAreaRef.current;
    const rootEl = searchRootRef.current;
    const canvasEl = backdropCanvasRef.current;
    if (!scrollEl || !rootEl || !canvasEl) return;

    const paint = () => {
      paintVisibleRowsToCanvas(
        rootEl,
        scrollEl,
        '#18181c',
        window.devicePixelRatio || 1,
        canvasEl,
      );
      markChanged(canvasEl);
    };

    let rafId = 0;
    const schedulePaint = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        paint();
      });
    };

    schedulePaint();
    scrollEl.addEventListener('scroll', schedulePaint, { passive: true });
    window.addEventListener('resize', schedulePaint, { passive: true });
    return () => {
      scrollEl.removeEventListener('scroll', schedulePaint);
      window.removeEventListener('resize', schedulePaint);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [isActive, query, existingClocks, markChanged]);

  const catalog = useMemo(() => buildCityCatalog(), []);
  const filtered = useMemo(
    () => searchCityCatalog(catalog, query),
    [catalog, query],
  );
  const groups = useMemo(() => groupCitiesByLetter(filtered), [filtered]);
  const availableLetters = useMemo(
    () => new Set(groups.map((g) => g.letter)),
    [groups],
  );

  const jumpToLetter = (letter: string) => {
    let targetEl = sectionRefs.current.get(letter);
    if (!targetEl) {
      const idx = ALPHABET.indexOf(letter);
      for (let i = idx + 1; i < ALPHABET.length; i++) {
        const nextEl = sectionRefs.current.get(ALPHABET[i]);
        if (nextEl) {
          targetEl = nextEl;
          break;
        }
      }
    }
    if (targetEl && scrollAreaRef.current) {
      targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  };

  const handleRailPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rail = railRef.current;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    const ratio = Math.min(
      0.9999,
      Math.max(0, (event.clientY - rect.top) / Math.max(1, rect.height)),
    );
    const letter = ALPHABET[Math.floor(ratio * ALPHABET.length)];
    if (letter) jumpToLetter(letter);
  };

  const handlePick = (item: CityCatalogItem) => {
    if (isDuplicateCity(existingClocks, item.timeZone)) return;
    onSelectCity({
      id: `${item.id}-${Date.now()}`,
      city: item.city,
      country: item.country,
      timeZone: item.timeZone,
    });
    setQuery('');
    onClose();
  };

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  return (
    <GlassSheet
      open={open}
      onClose={handleClose}
      title="Choose a City"
      flushBody
      onEntered={() => {
        const scrollEl = scrollAreaRef.current;
        const rootEl = searchRootRef.current;
        const canvasEl = backdropCanvasRef.current;
        if (!scrollEl || !rootEl || !canvasEl) return;
        paintVisibleRowsToCanvas(
          rootEl,
          scrollEl,
          '#18181c',
          window.devicePixelRatio || 1,
          canvasEl,
        );
        markChanged(canvasEl);
      }}
      leftAction={
        <GlassPill
          variant="circle"
          ariaLabel="Close Choose a City"
          onClick={handleClose}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
            <path
              d="M3.5 3.5l9 9M12.5 3.5l-9 9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </GlassPill>
      }
    >
      <div className={styles.container}>
        <div className={styles.glassBackdrop} aria-hidden="true" />

        <div
          ref={scrollAreaRef}
          className={styles.scrollArea}
        >
          <div data-glass-scroll-content="true">
            {groups.length === 0 ? (
              <div className={styles.emptyState}>
                No cities matching &ldquo;{query.trim()}&rdquo;
              </div>
            ) : (
              groups.map((group) => (
                <div
                  key={group.letter}
                  ref={(el) => {
                    if (el) {
                      sectionRefs.current.set(group.letter, el);
                    } else {
                      sectionRefs.current.delete(group.letter);
                    }
                  }}
                >
                  <div className={styles.sectionHeader} data-glass-row="true">
                    {group.letter}
                  </div>
                  {group.items.map((item) => {
                    const alreadyAdded = isDuplicateCity(
                      existingClocks,
                      item.timeZone,
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={styles.cityBtn}
                        disabled={alreadyAdded}
                        onClick={() => handlePick(item)}
                      >
                        <span className={styles.cityText}>
                          {item.city}, {item.country}
                        </span>
                        {alreadyAdded ? (
                          <span className={styles.addedTag}>Added</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>

        <div
          ref={railRef}
          className={styles.indexRail}
          aria-label="Alphabetical index"
          onPointerDown={(e) => {
            scrubbingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            handleRailPointer(e);
          }}
          onPointerMove={(e) => {
            if (scrubbingRef.current) handleRailPointer(e);
          }}
          onPointerUp={() => {
            scrubbingRef.current = false;
          }}
          onPointerCancel={() => {
            scrubbingRef.current = false;
          }}
        >
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              className={`${styles.indexLetter} ${
                availableLetters.has(letter) ? '' : styles.indexLetterDim
              }`}
              aria-label={`Jump to ${letter}`}
              onClick={() => jumpToLetter(letter)}
            >
              {letter}
            </button>
          ))}
        </div>

        <div ref={searchRootRef} className={styles.searchGlassRoot}>
          <canvas
            ref={backdropCanvasRef}
            className={styles.searchBackdropCanvas}
            aria-hidden="true"
          />
          <div
            ref={searchBarRef}
            data-webgl-glass={isActive ? 'true' : undefined}
            data-config={searchConfig}
            className={`${styles.searchBar} ${glass.glassSearch}`}
          >
            <span className={styles.searchIcon} aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
                <circle
                  cx="8"
                  cy="8"
                  r="5.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M12.2 12.2L15.8 15.8"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Search"
              aria-label="Search cities"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query ? (
              <button
                type="button"
                className={styles.clearBtn}
                aria-label="Clear search"
                onClick={() => setQuery('')}
              >
                <svg width="9" height="9" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </GlassSheet>
  );
}
