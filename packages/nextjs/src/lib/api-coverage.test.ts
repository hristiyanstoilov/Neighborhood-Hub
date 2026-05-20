import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

// SRC = packages/nextjs/src
const SRC = path.resolve(__dirname, '..')

function walkDir(dir: string, predicate: (f: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return []
  const results: string[] = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name)
    if (e.isDirectory() && e.name !== 'node_modules' && e.name !== '.next') {
      results.push(...walkDir(full, predicate))
    } else if (e.isFile() && predicate(full)) {
      results.push(full)
    }
  }
  return results
}

function buildRoutePatterns(): string[] {
  const apiDir = path.join(SRC, 'app', 'api')
  return walkDir(apiDir, (f) => path.basename(f) === 'route.ts').map((f) => {
    const segments = path.relative(apiDir, f).split(path.sep).slice(0, -1)
    return '/api/' + segments.join('/')
  })
}

function extractStaticApiCalls(sourceFiles: string[]): Array<{ call: string; file: string }> {
  const results: Array<{ call: string; file: string }> = []
  for (const f of sourceFiles) {
    const content = fs.readFileSync(f, 'utf-8')
    // Only single/double-quoted strings — skips template literals with dynamic ${} segments
    const re = /['"]\/api\/([^'"?#\s]+)/g
    let match: RegExpExecArray | null
    while ((match = re.exec(content)) !== null) {
      const call = match[0].slice(1) // strip leading quote
      if (call === '/api/' || call.endsWith('/')) continue
      results.push({ call, file: f })
    }
  }
  return results
}

function matchesPattern(call: string, patterns: string[]): boolean {
  const callSegs = call.split('/').filter(Boolean)
  for (const pattern of patterns) {
    const patSegs = pattern.split('/').filter(Boolean)
    if (patSegs.length !== callSegs.length) continue
    if (patSegs.every((seg, i) => seg.startsWith('[') || seg === callSegs[i])) return true
  }
  return false
}

describe('API coverage', () => {
  it('every static /api/ call has a matching route handler', () => {
    const patterns = buildRoutePatterns()

    const sourceFiles = [
      path.join(SRC, 'app', '(web)'),
      path.join(SRC, 'components'),
      path.join(SRC, 'contexts'),
      path.join(SRC, 'lib'),
    ].flatMap((dir) =>
      walkDir(dir, (f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts'))
    )

    const seen = new Set<string>()
    const missing: string[] = []

    for (const { call, file } of extractStaticApiCalls(sourceFiles)) {
      if (seen.has(call)) continue
      seen.add(call)
      if (!matchesPattern(call, patterns)) {
        missing.push(`  ${call}  (${path.relative(SRC, file)})`)
      }
    }

    expect(missing, `\nMissing route handlers:\n${missing.join('\n')}\n`).toHaveLength(0)
  })
})
