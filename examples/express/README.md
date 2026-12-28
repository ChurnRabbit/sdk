# A button that opens your published flow

1. Create a workspace at [churnrabbit.com](https://churnrabbit.com/signup) and publish a cancel flow.
2. Copy the app ID and an API key from **Settings, Install**.
3. From the top folder, run `npm install && npm run build`, then:

```bash
CHURNRABBIT_APP_ID=app_… CHURNRABBIT_API_KEY=… npm start -w examples/express
```

Open http://localhost:4000 and press the button. It opens as Maya, one of the practice customers in every new workspace, in test mode. No real billing is touched.
