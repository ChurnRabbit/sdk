import { build } from 'esbuild'
import { execFile } from 'node:child_process'
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
const run = promisify(execFile), all = { node: ['index.ts'], js: ['index.ts'], react: ['index.tsx', 'headless.ts', 'core.ts', 'recipes.tsx'], mcp: ['index.ts', 'bin.ts'] }
await Promise.all(Object.entries(all).map(async ([name, files]) => {
  const dir = `packages/${name}`, out = `${dir}/dist`, entryPoints = files.map((f) => `${dir}/src/${f}`), client = name === 'react' ? { js: '"use client";' } : undefined
  await rm(out, { recursive: true, force: true })
  const base = { entryPoints, bundle: true, packages: 'external', outdir: out, target: 'es2022', platform: name === 'react' || name === 'js' ? 'neutral' : 'node', jsx: 'automatic', logLevel: 'warning' }
  await Promise.all([
    build({ ...base, format: 'esm', splitting: true, banner: client }), name === 'mcp' ? null : build({ ...base, format: 'cjs', outExtension: { '.js': '.cjs' }, banner: client }),
    run(process.execPath, ['node_modules/typescript/bin/tsc', '--rootDir', `${dir}/src`, '--outDir', out, ...(await flags()), ...entryPoints]).catch((e) => { throw new Error(e.stdout || e.message) }),
  ])
  // Each kind of import reads its own type files, with the ending in every address.
  for (const f of (await readdir(out)).filter((x) => x.endsWith('.d.ts'))) {
    const text = await readFile(join(out, f), 'utf8'), to = (ext) => text.replace(/(from\s+|import\()(['"])(\.\/[^'"]+)\2/g, (_, a, q, p) => `${a}${q}${p}.${ext}${q}`)
    await writeFile(join(out, f), to('js')); if (name !== 'mcp') await writeFile(join(out, f.replace('.d.ts', '.d.cts')), to('cjs'))
  }
  if (name === 'react') { await cp(`${dir}/src/styles.css`, `${out}/styles.css`); await writeFile(`${out}/styles.css.d.ts`, 'export {}\n') }
  if (name === 'mcp') { const b = `${out}/bin.js`; await writeFile(b, `#!/usr/bin/env node\n${await readFile(b, 'utf8')}`, { mode: 0o755 }) }
  console.log(`@churnrabbit/${name} built`)
}))
/** The compiler ignores its settings file when files are named, so they are passed along. */
async function flags() { const { compilerOptions: o } = JSON.parse(await readFile('packages/tsconfig.json', 'utf8')); return Object.entries(o).flatMap(([k, v]) => [`--${k}`, Array.isArray(v) ? v.join(',') : String(v)]) }
