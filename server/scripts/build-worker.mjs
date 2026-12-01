import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const input = join(root, 'server', 'private', 'knowledge.json');
const output = join(root, 'worker', 'knowledge.generated.mjs');
const knowledge = JSON.parse(readFileSync(input, 'utf8'));
if (!Array.isArray(knowledge.chapters) || knowledge.chapters.length !== 10 || !Array.isArray(knowledge.questions)) {
  throw new Error('Private knowledge failed structural validation');
}
writeFileSync(output, `/* Generated locally from private course material. Never commit this file. */\nexport default ${JSON.stringify(knowledge)};\n`);
console.log(`Worker knowledge prepared: ${knowledge.chapters.length} chapters, ${knowledge.questions.length} original questions.`);
