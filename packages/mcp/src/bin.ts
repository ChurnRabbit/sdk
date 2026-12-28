import { bridge, load, login, logout } from './index'
const [a, b, ...rest] = process.argv.slice(2), say = (s: string) => console.log(s), flag = (n: string) => { const i = rest.findIndex((x) => x === n || x.startsWith(`${n}=`)); return i < 0 ? undefined : rest[i]!.includes('=') ? rest[i]!.slice(n.length + 1) : rest[i + 1] }
const HELP = `ChurnRabbit for AI tools

  npx @churnrabbit/mcp                 run it (your AI tool does this for you)
  npx @churnrabbit/mcp auth login      sign in with your browser
      --scopes a,b                   ask for only these permissions
  npx @churnrabbit/mcp auth status     see whether you're signed in
  npx @churnrabbit/mcp auth logout     sign out and remove what is stored here

  CHURNRABBIT_API_URL      the address of your ChurnRabbit, such as https://churnrabbit.com
  CHURNRABBIT_MODE         live (as usual) or test
  CHURNRABBIT_CONFIG_DIR   where the sign-in is kept (~/.churnrabbit)`
async function run() {
  if (a === 'auth' && b === 'login') {
    const apiUrl = process.env.CHURNRABBIT_API_URL || (await load())?.apiUrl
    if (!apiUrl) throw new Error('Set CHURNRABBIT_API_URL to the address of your ChurnRabbit first, such as https://churnrabbit.com.')
    const s = await login({ apiUrl, scopes: flag('--scopes')?.split(',').map((x) => x.trim()).filter(Boolean) }); say(`You’re signed in to ${s.apiUrl}, with ${s.scope.split(' ').filter(Boolean).length} permissions.`)
  } else if (a === 'auth' && b === 'status') { const s = await load(); if (!s) { say('You’re not signed in.'); process.exitCode = 1 } else say(`Signed in to ${s.apiUrl}.\nPermissions: ${s.scope.split(' ').join(', ')}`) }
  else if (a === 'auth' && b === 'logout') say((await logout()) ? 'You’re signed out.' : 'You weren’t signed in.')
  else if (!a) { if (process.stdin.isTTY) return say(HELP); const mode = process.env.CHURNRABBIT_MODE?.toLowerCase(); if (mode && mode !== 'live' && mode !== 'test') throw new Error('CHURNRABBIT_MODE must be live or test.'); await bridge({ mode }) }
  else { say(HELP); if (!['help', '--help', '-h'].includes(a)) process.exitCode = 1 }
}
run().then(() => { if (!a) process.exit() }, (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1) })
