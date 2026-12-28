import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'
import { access, SignInNeeded } from './auth'
export { access, load, login, logout, SignInNeeded, type Session } from './auth'
interface Message { jsonrpc: '2.0'; id?: string | number | null; method?: string; params?: { protocolVersion?: string } }
/** Passes messages between an AI tool on this computer and your ChurnRabbit, which holds the tools themselves. */
export function bridge(o: { input?: Readable; output?: Writable; mode?: string } = {}) {
  const out = o.output ?? process.stdout, lines = createInterface({ input: o.input ?? process.stdin, crlfDelay: Infinity }), open = new Set<Promise<void>>(), stop = new Map<string | number, AbortController>()
  const write = (m: unknown) => { out.write(`${JSON.stringify(m)}\n`) }, fail = (id: Message['id'], code: number, message: string) => { if (id !== undefined && id !== null) write({ jsonrpc: '2.0', id, error: { code, message } }) }
  let version: string | undefined, hello: Promise<void> | null = null
  async function send(raw: string, m: Message, signal: AbortSignal) {
    const go = async (stale?: string) => { const s = await access(stale); return { s, r: await fetch(`${s.apiUrl}/mcp`, { method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${s.accessToken}`, ...(o.mode ? { 'x-rk-mode': o.mode } : {}), ...(version ? { 'mcp-protocol-version': version } : {}) }, body: raw }) } }
    try {
      let { s, r } = await go()
      if (r.status === 401) ({ s, r } = await go(s.accessToken))
      if (r.status === 202) return
      const text = await r.text(); let j: any
      try { j = JSON.parse(text) } catch { return fail(m.id, -32603, `ChurnRabbit answered ${r.status}. Please try again.`) }
      if (r.status === 401) return fail(m.id, -32001, new SignInNeeded('Your sign-in has ended. Run: npx @churnrabbit/mcp auth login').message)
      if (m.method === 'initialize' && j?.result?.protocolVersion) version = j.result.protocolVersion
      // A refusal of the whole request has no number of its own, so it gets the one that was asked.
      if (j?.error && (j.id === null || j.id === undefined)) return fail(m.id, j.error.code ?? -32603, j.error.message ?? 'Something went wrong.')
      write(j)
    } catch (e) { if (signal.aborted) return; fail(m.id, e instanceof SignInNeeded ? -32001 : -32603, e instanceof SignInNeeded ? e.message : e instanceof Error && e.name === 'TimeoutError' ? 'ChurnRabbit took too long to answer.' : 'Couldn’t reach ChurnRabbit. Check your connection and try again.') }
  }
  lines.on('line', (line) => {
    if (!line.trim()) return
    let m: Message
    try { m = JSON.parse(line) } catch { return write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'That isn’t JSON.' } }) }
    if (m.method === 'notifications/cancelled') { const id = (m.params as { requestId?: string | number })?.requestId; if (id !== undefined) stop.get(id)?.abort(); return }
    const c = new AbortController(), id = m.id ?? undefined; if (id !== undefined) stop.set(id, c)
    // Everything else waits for the first greeting, so the agreed version is known.
    const p: Promise<void> = (m.method === 'initialize' ? Promise.resolve() : hello ?? Promise.resolve()).then(() => send(line, m, c.signal)).finally(() => { open.delete(p); if (id !== undefined && stop.get(id) === c) stop.delete(id) })
    if (m.method === 'initialize') hello = p
    open.add(p)
  })
  return new Promise<void>((done) => lines.on('close', () => { void Promise.allSettled([...open]).then(() => done()) }))
}
