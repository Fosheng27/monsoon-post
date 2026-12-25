// Packs Monsoon Post for make.fun: checks the entry, copies game/ and screenshots/ to the output
// folder and writes dossier.json there. Same input, same bytes, every time.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const LONGEST_SIDE = 1280;
const SHORTEST_SIDE = 480;

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

/** Every plain file under a folder as sorted relative paths, so the copy order never depends on the disk. */
function listFiles(folder: string, inside = ''): string[] {
  return readdirSync(join(folder, inside), { withFileTypes: true })
    .filter((item) => !item.name.startsWith('.'))
    .flatMap((item) => {
      const path = inside ? `${inside}/${item.name}` : item.name;
      if (item.isDirectory()) return listFiles(folder, path);
      if (!item.isFile()) throw new Error(`${path} is a link or special file; the entry may hold plain files only`);
      return [path];
    })
    .sort();
}

/** Replace one folder of the output with a fresh copy, so nothing from an earlier run lingers. */
function copyFolder(name: string): string[] {
  const target = join(outputDir, name);
  rmSync(target, { recursive: true, force: true });
  const files = listFiles(join(entryDir, name));
  for (const file of files) {
    mkdirSync(dirname(join(target, file)), { recursive: true });
    copyFileSync(join(entryDir, name, file), join(target, file));
  }
  return files;
}

/** Width and height from the frame header of a JPEG or the first chunk of a PNG. */
function imageSize(bytes: Buffer): [number, number] {
  if (bytes.readUInt32BE(0) === 0x89504e47) return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  if (bytes.readUInt16BE(0) !== 0xffd8) throw new Error('not a PNG or JPEG');
  for (let at = 2; at < bytes.length - 9; at += 2 + bytes.readUInt16BE(at + 2)) {
    const marker = bytes[at + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)];
  }
  throw new Error('no picture size found');
}

function checkScreenshots(names: string[]): void {
  if (names.length < 3 || names.length > 4) throw new Error(`screenshots/ needs 3 or 4 pictures, it has ${names.length}`);
  for (const name of names) {
    const [width, height] = imageSize(readFileSync(join(entryDir, 'screenshots', name)));
    if (Math.max(width, height) > LONGEST_SIDE || Math.min(width, height) < SHORTEST_SIDE) throw new Error(`${name} is ${width}x${height}, outside the allowed size`);
  }
}

function pack(): void {
  mkdirSync(outputDir, { recursive: true });
  if (realpathSync(outputDir) === realpathSync(entryDir)) throw new Error('choose an output folder other than the entry itself');
  const pictures = listFiles(join(entryDir, 'screenshots'));
  checkScreenshots(pictures);
  const files = copyFolder('game');
  copyFolder('screenshots');
  const dossier = buildDossier(outputDir, LIMITS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Packed ${files.length} game files and ${pictures.length} screenshots; dossier.json is ${dossier.length} bytes`);
}

try {
  pack();
} catch (problem) {
  console.error(`main.ts: ${(problem as Error).message}`);
  process.exitCode = 1;
}
