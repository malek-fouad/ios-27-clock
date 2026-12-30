import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_RINGTONE_DEFINITIONS } from './build-ringtone-manifest.mjs';

const audioDir = path.resolve(process.cwd(), 'public/audio');
const hasLocalMp3 =
  existsSync(audioDir) &&
  readdirSync(audioDir).some((file) => file.toLowerCase().endsWith('.mp3'));

if (hasLocalMp3) {
  console.log('Local MP3 ringtones detected in public/audio; keeping existing manifest.json.');
} else {
  mkdirSync(audioDir, { recursive: true });
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    tones: DEFAULT_RINGTONE_DEFINITIONS.map((def) => ({
      ...def,
      file: `/audio/${def.id}.mp3`,
      hasAudioFile: false,
    })),
  };
  const manifestPath = path.join(audioDir, 'manifest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(
    `Emitted fallback ${path.relative(process.cwd(), manifestPath)} (${manifest.tones.length} tones, hasAudioFile=false).`,
  );
}
