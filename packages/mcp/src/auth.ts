import { createHash, randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

export interface Session { apiUrl: string; clientId: string; accessToken: string; refreshToken: string; expiresAt: number; scope: string }
export class SignInNeeded extends Error { constructor(m = 'You’re not signed in. Run: npx @churnrabbit/mcp auth login') { super(m); this.name = 'SignInNeeded' } }
const dir = () => process.env.CHURNRABBIT_CONFIG_DIR || join(homedir(), '.churnrabbit'), file = () => join(dir(), 'mcp-auth.json'), clean = (u: string) => u.replace(/\/+$/, '')
export async function load(): Promise<Session | null> { try { return JSON.parse(await readFile(file(), 'utf8')) as Session } catch { return null } }
/** Written beside the old file and swapped in, so a crash never leaves half a file. Only you can read it. */
async function save(s: Session) { await mkdir(dir(), { recursive: true, mode: 0o700 }); const tmp = `${file()}.${process.pid}`; await writeFile(tmp, JSON.stringify(s, null, 2), { mode: 0o600 }); await chmod(tmp, 0o600); await rename(tmp, file()) }
export const forget = () => rm(file(), { force: true })
async function post(url: string, body: unknown, form = false) {
  let r: Response
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, body: form ? new URLSearchParams(body as Record<string, string>).toString() : JSON.stringify(body), signal: AbortSignal.timeout(30_000) }) } catch { throw new Error(`Couldn’t reach ${new URL(url).origin}. Check CHURNRABBIT_API_URL and your connection.`) }
  const j = (await r.json().catch(() => ({}))) as Record<string, any>
  if (!r.ok) throw Object.assign(new Error(j.error_description ?? j.error?.message ?? `The server answered ${r.status}.`), { code: j.error })
  return j
}
const keep = (apiUrl: string, clientId: string, j: Record<string, any>): Session => ({ apiUrl, clientId, accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: Date.now() + Number(j.expires_in ?? 3600) * 1000, scope: j.scope ?? '' })

/** A refresh token works once, and using it twice ends the sign-in. Several tools may share this file, so they take turns. */
async function alone<T>(fn: () => Promise<T>): Promise<T> {
  const lock = `${file()}.lock`
  for (let i = 0; ; i++) {
    try { await mkdir(lock); break } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      const age = await stat(lock).then((s) => Date.now() - s.mtimeMs, () => 0)
      // Left behind by a tool that was stopped halfway.
      if (age > 60_000) { await rm(lock, { recursive: true, force: true }); continue }
      if (i > 400) throw new Error('Another ChurnRabbit tool is busy signing in. Please try again.')
      await new Promise((r) => setTimeout(r, 100))
    }
  }
  try { return await fn() } finally { await rm(lock, { recursive: true, force: true }) }
}
export async function access(stale?: string): Promise<Session> {
  const fresh = (s: Session) => s.accessToken !== stale && s.expiresAt - Date.now() > 60_000, s = await load()
  if (!s) throw new SignInNeeded()
  if (fresh(s)) return s
  return alone(async () => {
    const now = await load()
    if (!now) throw new SignInNeeded()
    if (fresh(now)) return now
    try { const next = keep(now.apiUrl, now.clientId, await post(`${now.apiUrl}/oauth/token`, { grant_type: 'refresh_token', refresh_token: now.refreshToken, client_id: now.clientId }, true)); await save(next); return next }
    catch (e) { if ((e as { code?: string }).code === 'invalid_grant') { await forget(); throw new SignInNeeded('Your sign-in has ended. Run: npx @churnrabbit/mcp auth login') } throw e }
  })
}

function openBrowser(url: string) { const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]]; try { const p = spawn(cmd as string, args as string[], { stdio: 'ignore', detached: true }); p.on('error', () => {}); p.unref() } catch { /* the address is printed as well */ } }
const page = (title: string, text: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font:18px/1.5 system-ui;max-width:32rem;margin:15vh auto;padding:0 1.5rem;color:#172033;background:#fff"><h1 style="font-size:1.6rem">${title}</h1><p>${text}</p></body></html>`
export async function login(o: { apiUrl: string; scopes?: string[]; say?: (line: string) => void; open?: (url: string) => void; waitMs?: number }): Promise<Session> {
  const apiUrl = clean(o.apiUrl), say = o.say ?? ((l) => console.error(l)), verifier = randomBytes(48).toString('base64url'), state = randomBytes(16).toString('base64url')
  if (o.scopes?.length) {
    const known = await fetch(`${apiUrl}/.well-known/oauth-authorization-server`).then((r) => r.json() as Promise<{ scopes_supported?: string[] }>, () => null), odd = known?.scopes_supported ? o.scopes.filter((s) => !known.scopes_supported!.includes(s)) : []
    if (odd.length) throw new Error(`Unknown permission: ${odd.join(', ')}. You can use: ${known!.scopes_supported!.join(', ')}.`)
  }
  const server = createServer(); await new Promise<void>((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok) })
  let timer: NodeJS.Timeout | undefined
  try {
    const redirect = `http://127.0.0.1:${(server.address() as { port: number }).port}/callback`, client = await post(`${apiUrl}/oauth/register`, { client_name: 'ChurnRabbit command line', redirect_uris: [redirect] })
    const url = `${apiUrl}/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: redirect, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', state, ...(o.scopes?.length ? { scope: o.scopes.join(' ') } : {}) })}`
    const code = new Promise<string>((ok, no) => {
      timer = setTimeout(() => no(new Error('Nobody signed in within 5 minutes. Run it again when you’re ready.')), o.waitMs ?? 300_000)
      server.on('request', (req, res) => {
        const u = new URL(req.url ?? '/', redirect), send = (status: number, a: string, b: string) => { res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', connection: 'close' }); res.end(page(a, b)) }
        if (u.pathname !== '/callback') { res.writeHead(404).end(); return }
        // Someone else's page can't finish a sign-in it didn't start.
        if (u.searchParams.get('state') !== state) return send(400, 'That didn’t work', 'This link doesn’t belong to the sign-in you started.')
        const c = u.searchParams.get('code')
        if (!c) { send(200, 'Not connected', 'Nothing was allowed. You can close this page.'); no(new Error('You chose not to connect.')); return }
        send(200, 'You’re connected', 'You can close this page and go back to your AI tool.'); ok(c)
      })
    })
    say(`Opening your browser to sign in. If nothing happens, open this address:\n\n${url}\n`); (o.open ?? openBrowser)(url)
    const s = keep(apiUrl, client.client_id, await post(`${apiUrl}/oauth/token`, { grant_type: 'authorization_code', code: await code, client_id: client.client_id, redirect_uri: redirect, code_verifier: verifier }, true))
    await save(s); return s
  } finally { clearTimeout(timer); server.close(); server.closeAllConnections() }
}
export async function logout() { const s = await load(); if (!s) return false; await fetch(`${s.apiUrl}/oauth/revoke`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: s.refreshToken }).toString(), signal: AbortSignal.timeout(10_000) }).catch(() => {}); await forget(); return true }
