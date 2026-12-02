#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const registerPath = resolve(
  root,
  'design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md',
);
const EXPECTED_REGISTER_SHA =
  '78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1';

const actualSha = createHash('sha256').update(readFileSync(registerPath)).digest('hex');
if (actualSha !== EXPECTED_REGISTER_SHA) {
  process.stderr.write(`Register SHA mismatch: ${actualSha}\n`);
  process.exit(1);
}

const checks = [
  {
    file: 'src/components/stitch/v2/m01/m01-golden-desk-light.tsx',
    mustInclude: ['md:grid-cols-4', 'm01-desk-light-topology', 'bg-gradient-to-r from-primary to-secondary'],
    mustExclude: ['md:grid-cols-5', 'dangerouslySetInnerHTML', 'SOC 2', 'SG-01-VPC', '$0.042', 'href="#"'],
  },
  {
    file: 'src/components/stitch/v2/m01/m01-golden-desk-dark.tsx',
    mustInclude: ['md:grid-cols-5', 'm01-desk-dark-topology', 'from-primary via-indigo-400 to-tertiary'],
    mustExclude: ['dangerouslySetInnerHTML', 'SOC 2', 'SG-01-VPC', '$0.042', 'href="#"'],
  },
  {
    file: 'src/components/stitch/v2/m01/m01-golden-mob-light.tsx',
    mustInclude: ['grid-cols-2', 'm01-mob-bottom-nav', 'data-stitch-envelope="mkt-light"'],
    mustExclude: ['dangerouslySetInnerHTML', 'SOC 2', 'href="#"'],
  },
  {
    file: 'src/components/stitch/v2/m01/m01-golden-mob-dark.tsx',
    mustInclude: ['grid-cols-2', 'm01-mob-bottom-nav', 'data-stitch-envelope="mkt-dark"'],
    mustExclude: ['dangerouslySetInnerHTML', 'SOC 2', '12 / 15', 'href="#"'],
  },
];

let failed = 0;
for (const c of checks) {
  const src = readFileSync(resolve(root, c.file), 'utf8');
  for (const token of c.mustInclude) {
    if (!src.includes(token)) {
      process.stderr.write(`FAIL ${c.file}: missing required token "${token}"\n`);
      failed++;
    }
  }
  for (const banned of c.mustExclude) {
    if (src.includes(banned)) {
      process.stderr.write(`FAIL ${c.file}: contains banned token "${banned}"\n`);
      failed++;
    }
  }
}

if (failed > 0) process.exit(1);
process.stdout.write(`PASS: Register SHA-256 verified and all 4 M01 Golden views passed DOM parity checks.\n`);
