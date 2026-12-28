# @churnrabbit/mcp

Lets an AI tool on your computer read your ChurnRabbit and make changes you allow. It passes messages on; the tools themselves live in your ChurnRabbit.

**If your AI tool can connect to a web address, you don't need this.** Give it `https://churnrabbit.com/mcp`.

```bash
CHURNRABBIT_API_URL=https://churnrabbit.com npx @churnrabbit/mcp auth login
```

Your browser opens, and you choose what the tool may do. Then add it to your AI tool:

```json
{ "mcpServers": { "churnrabbit": { "command": "npx", "args": ["-y", "@churnrabbit/mcp"] } } }
```

| Command | |
|---|---|
| `auth login --scopes a,b` | Ask for only these permissions |
| `auth status` | See whether you're signed in |
| `auth logout` | Sign out, here and on the server |

| Setting | |
|---|---|
| `CHURNRABBIT_API_URL` | Your ChurnRabbit. Needed the first time; after that the sign-in remembers it |
| `CHURNRABBIT_MODE` | `live` (as usual) or `test` |
| `CHURNRABBIT_CONFIG_DIR` | Where the sign-in is kept: `~/.churnrabbit`, readable only by you |

A sign-in lasts an hour and renews itself. If it isn't used for 60 days, sign in again. For your own programs: `import { bridge, login, logout } from '@churnrabbit/mcp'`.
