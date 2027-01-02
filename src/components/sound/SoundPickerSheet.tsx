import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { audioEngine } from '../../audio/audioEngine';
import {
  decodeBlobDurationSeconds,
  deleteCustomRingtoneBlob,
  saveCustomRingtoneBlob,
  validateCustomRingtoneFile,
} from '../../audio/customRingtoneDb';
import {
  CUSTOM_SOUND_PREFIX,
  DEFAULT_RINGTONE_CATALOG,
  SOUND_ID_NONE,
  SOUND_ID_STOP_PLAYING,
  getOrderedClassicRingtones,
  getOrderedPrimaryRingtones,
  loadRingtoneManifest,
  type RingtoneEntry,
} from '../../audio/ringtoneCatalog';
import { useClock } from '../../state/clockStore';
import { GlassPill } from '../glass/GlassPill';
import { GlassSheet } from '../glass/GlassSheet';
import styles from './SoundPickerSheet.module.css';

interface SoundPickerSheetProps {
  open: boolean;
  mode: 'alarm' | 'timer';
  presentation?: 'sheet' | 'push';
  selectedSoundId: string;
  onSelect: (soundId: string) => void;
  onClose: () => void;
}

function OrangeCheck() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 8.5l3.2 3.2L13 4.8"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
      <path
        d="M5 2.5L9.5 7 5 11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path
        d="M3 5l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SoundPickerSheet({
  open,
  mode,
  presentation = 'sheet',
  selectedSoundId,
  onSelect,
  onClose,
}: SoundPickerSheetProps) {
  const isSheet = presentation === 'sheet';
  const { state, dispatch } = useClock();
  const { customRingtones } = state.persisted;
  const [catalog, setCatalog] = useState<readonly RingtoneEntry[]>(
    DEFAULT_RINGTONE_CATALOG,
  );
  const [draftSoundId, setDraftSoundId] = useState(selectedSoundId);
  const activeSoundId = isSheet ? draftSoundId : selectedSoundId;
  const [reflectionOpen, setReflectionOpen] = useState(() =>
    selectedSoundId.startsWith('reflection'),
  );
  const [classicPageOpen, setClassicPageOpen] = useState(false);
  const [activePreviewId, setActivePreviewId] = useState<string | null>(() =>
    audioEngine.getActivePreviewId(),
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => audioEngine.subscribeActivePreview(setActivePreviewId), []);

  useEffect(() => {
    if (!open) {
      audioEngine.stopPreview();
      return;
    }
    let active = true;
    void loadRingtoneManifest().then((entries) => {
      if (active) setCatalog(entries);
    });
    return () => {
      active = false;
      audioEngine.stopPreview();
    };
  }, [open]);

  const primaryItems = useMemo(
    () => getOrderedPrimaryRingtones(catalog),
    [catalog],
  );
  const reflectionTones = useMemo(
    () => catalog.filter((t) => t.group === 'reflection'),
    [catalog],
  );
  const classicTones = useMemo(
    () => getOrderedClassicRingtones(catalog),
    [catalog],
  );

  const selectedReflection = reflectionTones.find(
    (t) => t.id === activeSoundId,
  );
  const selectedClassic = classicTones.find((t) => t.id === activeSoundId);

  const handleChoose = (soundId: string) => {
    if (isSheet) {
      setDraftSoundId(soundId);
    } else {
      onSelect(soundId);
    }
    if (soundId === SOUND_ID_NONE || soundId === SOUND_ID_STOP_PLAYING) {
      audioEngine.stopPreview();
    } else {
      void audioEngine.togglePreview(soundId, catalog);
    }
  };

  const handleCancel = () => {
    audioEngine.stopPreview();
    setClassicPageOpen(false);
    setDraftSoundId(selectedSoundId);
    onClose();
  };

  const handleConfirm = () => {
    audioEngine.stopPreview();
    setClassicPageOpen(false);
    if (isSheet) {
      onSelect(draftSoundId);
    }
    onClose();
  };

  const handleCloseClassic = () => {
    audioEngine.stopPreview();
    setClassicPageOpen(false);
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setImportError(null);
    setImporting(true);
    try {
      const validation = await validateCustomRingtoneFile(file, () =>
        decodeBlobDurationSeconds(file),
      );
      if (!validation.ok) {
        setImportError(validation.error);
        return;
      }

      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tone-${Date.now()}-${Math.round(Math.random() * 1e6)}`;

      await saveCustomRingtoneBlob(id, file);
      dispatch({
        type: 'ADD_CUSTOM_RINGTONE',
        ringtone: {
          id,
          name: validation.cleanName,
          durationSec: validation.durationSec,
          mimeType: file.type || 'audio/mpeg',
          createdAtWallMs: Date.now(),
        },
      });
      const soundId = `${CUSTOM_SOUND_PREFIX}${id}`;
      handleChoose(soundId);
    } catch {
      setImportError('Failed to save custom ringtone to device storage.');
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    const soundId = `${CUSTOM_SOUND_PREFIX}${id}`;
    if (activeSoundId === soundId) {
      audioEngine.stopPreview();
      setDraftSoundId('radial');
    }
    if (selectedSoundId === soundId) {
      onSelect('radial');
    }
    await deleteCustomRingtoneBlob(id).catch(() => undefined);
    dispatch({ type: 'DELETE_CUSTOM_RINGTONE', id });
  };

  const bottomOptionId =
    mode === 'timer' ? SOUND_ID_STOP_PLAYING : SOUND_ID_NONE;
  const bottomOptionLabel = mode === 'timer' ? 'Stop Playing' : 'None';

  const confirmAction = isSheet ? (
    <GlassPill
      variant="orange-circle"
      ariaLabel="Set sound"
      onClick={handleConfirm}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M3.2 8.4l3.2 3.2 6.4-6.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </GlassPill>
  ) : undefined;

  return (
    <>
      <GlassSheet
        open={open}
        onClose={handleCancel}
        title={isSheet ? (mode === 'timer' ? 'When Timer Ends' : 'Sound') : 'Sound'}
        presentation={presentation}
        leftAction={
          isSheet ? (
            <GlassPill
              variant="circle"
              ariaLabel="Cancel"
              onClick={handleCancel}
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
          ) : (
            <GlassPill
              variant="pill"
              className={styles.backPill}
              ariaLabel="Back"
              onClick={handleCancel}
            >
              <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
                <path
                  d="M8.5 1.5L2 8l6.5 6.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Back</span>
            </GlassPill>
          )
        }
        rightAction={confirmAction}
      >
        <div className={styles.section}>
          <h3 className={styles.sectionLabel}>Custom</h3>
          <div className={styles.group}>
            {customRingtones.map((custom) => {
              const soundId = `${CUSTOM_SOUND_PREFIX}${custom.id}`;
              const selected = activeSoundId === soundId;
              return (
                <div key={custom.id} className={styles.customRowWrap}>
                  <button
                    type="button"
                    className={`${styles.row} ${selected ? styles.rowSelected : ''}`}
                    data-preview-playing={
                      activePreviewId === soundId ? 'true' : undefined
                    }
                    onClick={() => handleChoose(soundId)}
                  >
                    <span className={styles.checkSlot} aria-hidden="true">
                      {selected ? <OrangeCheck /> : null}
                    </span>
                    <span className={styles.rowLabel}>{custom.name}</span>
                    <span className={styles.rowMeta}>
                      {custom.durationSec.toFixed(1)}s
                    </span>
                  </button>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    aria-label={`Delete ${custom.name}`}
                    onClick={() => void handleDeleteCustom(custom.id)}
                  >
                    Delete
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className={`${styles.row} ${styles.importRow}`}
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className={styles.checkSlot} aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 2.5v11M2.5 8h11"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className={styles.rowLabel}>
                {importing ? 'Importing…' : 'Import Ringtone (≤ 30s)'}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp3,.m4a,.wav,audio/*"
              className={styles.hiddenInput}
              onChange={(e) => void handleImportFile(e)}
            />
          </div>
          {importError ? (
            <div className={styles.errorBanner} role="alert">
              {importError}
            </div>
          ) : null}
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionLabel}>Ringtones</h3>
          <div className={styles.group}>
            {primaryItems.map((item) => {
              if (item.kind === 'reflection-group') {
                return (
                  <div key="reflection-group" className={styles.rowDivider}>
                    <button
                      type="button"
                      className={styles.row}
                      aria-expanded={reflectionOpen}
                      onClick={() => setReflectionOpen((prev) => !prev)}
                    >
                      <span className={styles.checkSlot} aria-hidden="true">
                        {!reflectionOpen && selectedReflection ? (
                          <OrangeCheck />
                        ) : null}
                      </span>
                      <span className={styles.rowLabel}>Reflection</span>
                      {selectedReflection?.variantLabel &&
                      selectedReflection.variantLabel !== 'Default' ? (
                        <span className={styles.rowMeta}>
                          {selectedReflection.variantLabel}
                        </span>
                      ) : null}
                      <span
                        className={`${styles.chevron} ${reflectionOpen ? styles.chevronDownOpen : ''}`}
                        aria-hidden="true"
                      >
                        <ChevronDown />
                      </span>
                    </button>

                    {reflectionOpen
                      ? item.entries.map((tone) => {
                          const selected = activeSoundId === tone.id;
                          const subLabel =
                            tone.id === 'reflection-default'
                              ? 'Original'
                              : (tone.variantLabel ?? tone.name);
                          return (
                            <button
                              key={tone.id}
                              type="button"
                              className={`${styles.row} ${styles.subRow} ${styles.rowDivider} ${selected ? styles.rowSelected : ''}`}
                              data-preview-playing={
                                activePreviewId === tone.id ? 'true' : undefined
                              }
                              onClick={() => handleChoose(tone.id)}
                            >
                              <span
                                className={styles.checkSlot}
                                aria-hidden="true"
                              >
                                {selected ? <OrangeCheck /> : null}
                              </span>
                              <span className={styles.rowLabel}>{subLabel}</span>
                            </button>
                          );
                        })
                      : null}
                  </div>
                );
              }

              const { entry: tone, displayLabel } = item;
              const selected = activeSoundId === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  className={`${styles.row} ${selected ? styles.rowSelected : ''}`}
                  data-preview-playing={
                    activePreviewId === tone.id ? 'true' : undefined
                  }
                  onClick={() => handleChoose(tone.id)}
                >
                  <span className={styles.checkSlot} aria-hidden="true">
                    {selected ? <OrangeCheck /> : null}
                  </span>
                  <span className={styles.rowLabel}>{displayLabel}</span>
                  {tone.featured ? (
                    <span className={styles.badgeNew}>iOS 26</span>
                  ) : null}
                </button>
              );
            })}

            <button
              type="button"
              className={styles.row}
              onClick={() => {
                audioEngine.stopPreview();
                setClassicPageOpen(true);
              }}
            >
              <span className={styles.checkSlot} aria-hidden="true">
                {selectedClassic ? <OrangeCheck /> : null}
              </span>
              <span className={styles.rowLabel}>Classic</span>
              {selectedClassic ? (
                <span className={styles.rowMeta}>{selectedClassic.name}</span>
              ) : null}
              <span className={styles.chevron} aria-hidden="true">
                <ChevronRight />
              </span>
            </button>
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.group}>
            <button
              type="button"
              className={`${styles.row} ${activeSoundId === bottomOptionId ? styles.rowSelected : ''}`}
              onClick={() => handleChoose(bottomOptionId)}
            >
              <span className={styles.checkSlot} aria-hidden="true">
                {activeSoundId === bottomOptionId ? <OrangeCheck /> : null}
              </span>
              <span className={styles.rowLabel}>{bottomOptionLabel}</span>
            </button>
          </div>
        </div>
      </GlassSheet>

      <GlassSheet
        open={open && classicPageOpen}
        onClose={handleCloseClassic}
        title="Classic"
        presentation="push"
        leftAction={
          <GlassPill
            variant="pill"
            className={styles.backPill}
            ariaLabel={presentation === 'push' ? 'Sound' : 'Back'}
            onClick={handleCloseClassic}
          >
            <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
              <path
                d="M8.5 1.5L2 8l6.5 6.5"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{presentation === 'push' ? 'Sound' : 'Back'}</span>
          </GlassPill>
        }
        rightAction={confirmAction}
      >
        <div className={styles.section}>
          <div className={styles.group}>
            {classicTones.map((tone) => {
              const selected = activeSoundId === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  className={`${styles.row} ${selected ? styles.rowSelected : ''}`}
                  data-preview-playing={
                    activePreviewId === tone.id ? 'true' : undefined
                  }
                  onClick={() => handleChoose(tone.id)}
                >
                  <span className={styles.checkSlot} aria-hidden="true">
                    {selected ? <OrangeCheck /> : null}
                  </span>
                  <span className={styles.rowLabel}>{tone.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </GlassSheet>
    </>
  );
}
