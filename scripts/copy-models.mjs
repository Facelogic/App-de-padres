/** Copies the face models the app uses from the pinned library, so no other server is involved. */
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../node_modules/@vladmandic/human/models/', import.meta.url));
const to = fileURLToPath(new URL('../public/models/', import.meta.url));
const MODELS = ['antispoof', 'blazeface', 'facemesh', 'faceres', 'liveness'];

mkdirSync(to, { recursive: true });
for (const name of MODELS) {
  for (const extension of ['json', 'bin']) {
    const file = `${name}.${extension}`;
    if (!existsSync(to + file)) cpSync(from + file, to + file);
  }
}
