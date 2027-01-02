import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const APPLE_SUFFIX_RE = /-(?:EncoreRemix|EncoreInfinitum)$/i;

export const DEFAULT_RINGTONE_DEFINITIONS = [
  // Reflection (Expandable Disclosure Group)
  { id: 'reflection-default', name: 'Reflection', group: 'reflection', variantLabel: 'Default' },
  { id: 'reflection-buoyant', name: 'Buoyant', group: 'reflection', variantLabel: 'Buoyant' },
  { id: 'reflection-dreamer', name: 'Dreamer', group: 'reflection', variantLabel: 'Dreamer' },
  { id: 'reflection-pond', name: 'Pond', group: 'reflection', variantLabel: 'Pond' },
  { id: 'reflection-pop', name: 'Pop', group: 'reflection', variantLabel: 'Pop' },
  { id: 'reflection-reflected', name: 'Reflected', group: 'reflection', variantLabel: 'Reflected' },
  { id: 'reflection-surge', name: 'Surge', group: 'reflection', variantLabel: 'Surge' },

  // New & Modern (Encore Infinitum) — Radial pinned first, rest alphabetical
  { id: 'radial', name: 'Radial', group: 'modern' },
  { id: 'arpeggio', name: 'Arpeggio', group: 'modern' },
  { id: 'breaking', name: 'Breaking', group: 'modern' },
  { id: 'canopy', name: 'Canopy', group: 'modern' },
  { id: 'chalet', name: 'Chalet', group: 'modern' },
  { id: 'chirp', name: 'Chirp', group: 'modern' },
  { id: 'daybreak', name: 'Daybreak', group: 'modern' },
  { id: 'departure', name: 'Departure', group: 'modern' },
  { id: 'dollop', name: 'Dollop', group: 'modern' },
  { id: 'journey', name: 'Journey', group: 'modern' },
  { id: 'kettle', name: 'Kettle', group: 'modern' },
  { id: 'little-bird', name: 'Little Bird', group: 'modern', featured: true },
  { id: 'mercury', name: 'Mercury', group: 'modern' },
  { id: 'milky-way', name: 'Milky Way', group: 'modern' },
  { id: 'quad', name: 'Quad', group: 'modern' },
  { id: 'scavenger', name: 'Scavenger', group: 'modern' },
  { id: 'seedling', name: 'Seedling', group: 'modern' },
  { id: 'shelter', name: 'Shelter', group: 'modern' },
  { id: 'sprinkles', name: 'Sprinkles', group: 'modern' },
  { id: 'steps', name: 'Steps', group: 'modern' },
  { id: 'storytime', name: 'Storytime', group: 'modern' },
  { id: 'tease', name: 'Tease', group: 'modern' },
  { id: 'tilt', name: 'Tilt', group: 'modern' },
  { id: 'unfold', name: 'Unfold', group: 'modern' },
  { id: 'valley', name: 'Valley', group: 'modern' },

  // Classic (strictly alphabetical Alarm -> Xylophone)
  { id: 'alarm', name: 'Alarm', group: 'classic' },
  { id: 'apex', name: 'Apex', group: 'classic' },
  { id: 'ascending', name: 'Ascending', group: 'classic' },
  { id: 'bark', name: 'Bark', group: 'classic' },
  { id: 'beacon', name: 'Beacon', group: 'classic' },
  { id: 'bell-tower', name: 'Bell Tower', group: 'classic' },
  { id: 'blues', name: 'Blues', group: 'classic' },
  { id: 'boing', name: 'Boing', group: 'classic' },
  { id: 'bulletin', name: 'Bulletin', group: 'classic' },
  { id: 'by-the-seaside', name: 'By The Seaside', group: 'classic' },
  { id: 'chimes', name: 'Chimes', group: 'classic' },
  { id: 'circuit', name: 'Circuit', group: 'classic' },
  { id: 'constellation', name: 'Constellation', group: 'classic' },
  { id: 'cosmic', name: 'Cosmic', group: 'classic' },
  { id: 'crickets', name: 'Crickets', group: 'classic' },
  { id: 'crystals', name: 'Crystals', group: 'classic' },
  { id: 'digital', name: 'Digital', group: 'classic' },
  { id: 'doorbell', name: 'Doorbell', group: 'classic' },
  { id: 'duck', name: 'Duck', group: 'classic' },
  { id: 'harp', name: 'Harp', group: 'classic' },
  { id: 'hillside', name: 'Hillside', group: 'classic' },
  { id: 'illuminate', name: 'Illuminate', group: 'classic' },
  { id: 'marimba', name: 'Marimba', group: 'classic' },
  { id: 'motorcycle', name: 'Motorcycle', group: 'classic' },
  { id: 'night-owl', name: 'Night Owl', group: 'classic' },
  { id: 'old-car-horn', name: 'Old Car Horn', group: 'classic' },
  { id: 'old-phone', name: 'Old Phone', group: 'classic' },
  { id: 'opening', name: 'Opening', group: 'classic' },
  { id: 'piano-riff', name: 'Piano Riff', group: 'classic' },
  { id: 'pinball', name: 'Pinball', group: 'classic' },
  { id: 'playtime', name: 'Playtime', group: 'classic' },
  { id: 'presto', name: 'Presto', group: 'classic' },
  { id: 'radar', name: 'Radar', group: 'classic' },
  { id: 'radiate', name: 'Radiate', group: 'classic' },
  { id: 'ripples', name: 'Ripples', group: 'classic' },
  { id: 'robot', name: 'Robot', group: 'classic' },
  { id: 'sci-fi', name: 'Sci-Fi', group: 'classic' },
  { id: 'sencha', name: 'Sencha', group: 'classic' },
  { id: 'signal', name: 'Signal', group: 'classic' },
  { id: 'silk', name: 'Silk', group: 'classic' },
  { id: 'slow-rise', name: 'Slow Rise', group: 'classic' },
  { id: 'sonar', name: 'Sonar', group: 'classic' },
  { id: 'stargaze', name: 'Stargaze', group: 'classic' },
  { id: 'strum', name: 'Strum', group: 'classic' },
  { id: 'summit', name: 'Summit', group: 'classic' },
  { id: 'timba', name: 'Timba', group: 'classic' },
  { id: 'time-passing', name: 'Time Passing', group: 'classic' },
  { id: 'trill', name: 'Trill', group: 'classic' },
  { id: 'twinkle', name: 'Twinkle', group: 'classic' },
  { id: 'uplift', name: 'Uplift', group: 'classic' },
  { id: 'waves', name: 'Waves', group: 'classic' },
  { id: 'xylophone', name: 'Xylophone', group: 'classic' },
];

const SUPPORTED_EXTENSIONS = new Set(['.m4r', '.m4a', '.mp3']);

function printHelp() {
  console.log(`Usage: node scripts/build-ringtone-manifest.mjs [options]

Scans raw-audio/ for local .m4r, .m4a, and .mp3 ringtones, converts and
normalizes them to web-safe .mp3 files in public/audio/ (via ffmpeg if
available), and emits public/audio/manifest.json matching the iOS 26/27 catalog.

Options:
  --input <dir>   Source directory for local audio files (default: raw-audio)
  --output <dir>  Output directory for .mp3 files and manifest.json (default: public/audio)
  --dry-run       Inspect files and print actions without writing .mp3 or manifest.json
  --help, -h      Show this help text
`);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/\(default\)/g, 'default')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function titleFromFilename(baseName) {
  return baseName
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function walkAudioFiles(dir) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAudioFiles(full));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTENSIONS.has(ext)) {
        results.push(full);
      }
    }
  }
  return results.sort();
}

function stripAppleSuffix(baseName) {
  return baseName.replace(APPLE_SUFFIX_RE, '').trim();
}

function hasEncoreSuffix(baseName) {
  return APPLE_SUFFIX_RE.test(baseName);
}

function resolveFfmpegBin() {
  const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  if (probe.status === 0) return 'ffmpeg';
  try {
    const bin = require('ffmpeg-static');
    if (
      typeof bin === 'string' &&
      existsSync(bin) &&
      spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0
    ) {
      return bin;
    }
  } catch {
    // ffmpeg-static not installed
  }
  return null;
}

function parseArgs(argv) {
  let inputDir = 'raw-audio';
  let outputDir = 'public/audio';
  let dryRun = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--input' && argv[i + 1]) {
      inputDir = argv[++i];
    } else if (arg === '--output' && argv[i + 1]) {
      outputDir = argv[++i];
    }
  }

  return { inputDir, outputDir, dryRun, help };
}

function findMatchingDefinition(filePath, bySlug) {
  const rawBase = path.basename(filePath, path.extname(filePath));
  const cleanBase = stripAppleSuffix(rawBase);
  const slug = slugify(cleanBase);
  if (bySlug.has(slug)) return bySlug.get(slug);
  if (slug === 'reflection') return bySlug.get('reflection-default');
  if (slug.startsWith('reflection-') && bySlug.has(slug)) return bySlug.get(slug);
  const reflectionPrefixed = `reflection-${slug}`;
  if (bySlug.has(reflectionPrefixed)) return bySlug.get(reflectionPrefixed);
  return null;
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    printHelp();
    return;
  }

  const inputDir = path.resolve(process.cwd(), options.inputDir);
  const outputDir = path.resolve(process.cwd(), options.outputDir);
  const sourceFiles = walkAudioFiles(inputDir);
  const ffmpegBin = resolveFfmpegBin();
  const ffmpegAvailable = ffmpegBin !== null;

  const definitions = DEFAULT_RINGTONE_DEFINITIONS.map((def) => ({
    ...def,
    file: `/audio/${def.id}.mp3`,
    hasAudioFile: false,
  }));

  const byId = new Map(definitions.map((d) => [d.id, d]));
  const bySlug = new Map();
  for (const def of definitions) {
    bySlug.set(def.id, def);
    bySlug.set(slugify(def.name), def);
  }

  if (!options.dryRun) {
    mkdirSync(outputDir, { recursive: true });
  }

  // Deduplicate source files by target.id, preferring -EncoreRemix/-EncoreInfinitum variants
  const selectedByTargetId = new Map();
  for (const src of sourceFiles) {
    const ext = path.extname(src).toLowerCase();
    const rawBase = path.basename(src, ext);
    const cleanBase = stripAppleSuffix(rawBase);
    let target = findMatchingDefinition(src, bySlug);
    if (!target) {
      const id = slugify(cleanBase);
      target = {
        id,
        name: titleFromFilename(cleanBase),
        group: hasEncoreSuffix(rawBase) ? 'modern' : 'classic',
        file: `/audio/${id}.mp3`,
        hasAudioFile: false,
      };
      definitions.push(target);
      byId.set(id, target);
      bySlug.set(id, target);
    }

    const prefer = hasEncoreSuffix(rawBase);
    const existing = selectedByTargetId.get(target.id);
    if (!existing || (prefer && !existing.prefer)) {
      selectedByTargetId.set(target.id, { src, ext, target, prefer });
    }
  }

  let convertedCount = 0;
  let copiedCount = 0;
  let skippedCount = 0;

  for (const { src, ext, target } of selectedByTargetId.values()) {
    const destPath = path.join(outputDir, `${target.id}.mp3`);

    if (options.dryRun) {
      console.log(`[dry-run] ${path.relative(process.cwd(), src)} -> ${path.relative(process.cwd(), destPath)}`);
      target.hasAudioFile = true;
      continue;
    }

    if (ffmpegAvailable) {
      const res = spawnSync(
        ffmpegBin,
        [
          '-y',
          '-i',
          src,
          '-vn',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-b:a',
          '192k',
          '-af',
          'loudnorm=I=-16:TP=-1.5:LRA=11',
          destPath,
        ],
        { stdio: 'ignore' },
      );
      if (res.status === 0) {
        target.hasAudioFile = true;
        convertedCount++;
      } else {
        console.warn(`[warn] ffmpeg failed for ${src}; skipping.`);
        skippedCount++;
      }
    } else if (ext === '.mp3') {
      copyFileSync(src, destPath);
      target.hasAudioFile = true;
      copiedCount++;
    } else {
      console.warn(
        `[warn] ffmpeg not found — cannot convert ${path.basename(src)}. Install ffmpeg to transcode ${ext} files.`,
      );
      skippedCount++;
    }
  }

  // Also detect any pre-existing .mp3 files already placed in outputDir
  for (const def of definitions) {
    const destPath = path.join(outputDir, `${def.id}.mp3`);
    if (existsSync(destPath)) {
      def.hasAudioFile = true;
    }
  }

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    tones: definitions,
  };

  if (options.dryRun) {
    console.log(
      `[dry-run] Found ${sourceFiles.length} source audio file(s); manifest would list ${definitions.length} tone(s).`,
    );
    return;
  }

  const manifestPath = path.join(outputDir, 'manifest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  const readyCount = definitions.filter((d) => d.hasAudioFile).length;
  console.log(
    `Emitted ${path.relative(process.cwd(), manifestPath)} (${definitions.length} tones, ${readyCount} local MP3s ready; converted=${convertedCount}, copied=${copiedCount}, skipped=${skippedCount}, ffmpeg=${ffmpegAvailable ? 'yes' : 'no'}).`,
  );
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main();
}
