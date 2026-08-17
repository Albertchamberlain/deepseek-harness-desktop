/** Verify the unsigned Linux artifacts after electron-builder packaging. */

import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Expected artifacts and the minimum size that proves a real payload. */
interface ExpectedArtifact {
  /** Glob-free filename suffix that identifies the artifact. */
  readonly suffix: string
  /** Minimum bytes; a truncated or empty artifact fails verification. */
  readonly minBytes: number
}

const EXPECTED_ARTIFACTS: readonly ExpectedArtifact[] = [
  { suffix: '.AppImage', minBytes: 100 * 1024 * 1024 },
  { suffix: '.deb', minBytes: 100 * 1024 * 1024 },
]

/** Files that must exist inside the unpacked linux-unpacked directory. */
const REQUIRED_UNPACKED_FILES = [
  'resources/app.asar',
]

function fail(message: string): never {
  throw new Error(`verify-linux-package: ${message}`)
}

/** Enumerate dist artifacts and assert each expected artifact exists. */
export function verifyLinuxArtifacts(
  distRoot: string = resolve(fileURLToPath(new URL('../dist', import.meta.url))),
  artifacts: readonly ExpectedArtifact[] = EXPECTED_ARTIFACTS,
): void {
  if (!existsSync(distRoot)) fail(`dist directory not found: ${distRoot}`)
  const entries = readdirSync(distRoot)
  const found = new Map<string, string>()
  for (const entry of entries) {
    const absolute = join(distRoot, entry)
    for (const expected of artifacts) {
      if (entry.endsWith(expected.suffix) && !found.has(expected.suffix)) {
        const size = statSync(absolute).size
        if (size < expected.minBytes) {
          fail(`${entry} is ${size} bytes, below the ${expected.minBytes} minimum`)
        }
        found.set(expected.suffix, absolute)
      }
    }
  }
  for (const expected of artifacts) {
    if (!found.has(expected.suffix)) {
      fail(`missing artifact matching *${expected.suffix} in ${distRoot}`)
    }
  }

  const unpackedDir = join(distRoot, 'linux-unpacked')
  if (!existsSync(unpackedDir)) fail(`unpacked directory not found: ${unpackedDir}`)
  for (const relative of REQUIRED_UNPACKED_FILES) {
    const absolute = join(unpackedDir, relative)
    if (!existsSync(absolute)) fail(`unpacked runtime missing ${relative}`)
  }
}

const invokedPath = process.argv[1]
if (invokedPath !== undefined && resolve(invokedPath) === fileURLToPath(import.meta.url)) {
  try {
    verifyLinuxArtifacts()
    console.log('[verify-linux-package] artifacts verified')
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  }
}
