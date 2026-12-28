import express from 'express'
import { ChurnRabbit } from '@churnrabbit/node'

const { CHURNRABBIT_APP_ID: appId, CHURNRABBIT_API_KEY: apiKey, PORT = 4000 } = process.env
if (!appId || !apiKey) { console.error('Set CHURNRABBIT_APP_ID and CHURNRABBIT_API_KEY first. See README.md.'); process.exit(1) }

const app = express(), kit = new ChurnRabbit({ appId, apiKey, mode: 'test' })

// In your app, take this from your own sign-in. Never let the browser send it.
const signedInCustomer = () => 'cus_maya'

app.get('/api/churnrabbit', (req, res) => res.json(kit.auth(signedInCustomer())))

app.get('/', (req, res) => res.send(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Your account</title>
<script async src="https://churnrabbit.com/embed.js?appId=${encodeURIComponent(appId)}"></script>
<h1>Your account</h1><button data-cancel-flow="/api/churnrabbit" data-mode="test">Cancel subscription</button></html>`))

app.listen(PORT, () => console.log(`Open http://localhost:${PORT}`))
