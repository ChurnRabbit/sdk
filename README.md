# ChurnRabbit SDK

Add a cancel flow to your app: ask why someone is leaving, offer something that fits, and let them go easily if they still want to. For Stripe, Chargebee and other billing systems, or your own.

![An offer inside a cancel flow, with a clear way to say no](docs/flow-offer.webp)

[Website](https://churnrabbit.com) · [Guide](https://churnrabbit.com/docs) · [Quick start](https://churnrabbit.com/docs/quick-start)

## Which package?

| Package | Use it when |
|---|---|
| [`@churnrabbit/js`](packages/js) | You have any web app, and want the flow you made in ChurnRabbit to open on a button |
| [`@churnrabbit/react`](packages/react) | You use React, and want the flow to be part of your page, in your own design |
| [`@churnrabbit/node`](packages/node) | You need your server to say who the customer is, or to send events |
| [`@churnrabbit/mcp`](packages/mcp) | You want an AI tool on your computer to read your results |

Most people need `node` on the server, and either `js` or `react` in the browser.

```bash
npm install @churnrabbit/node @churnrabbit/js
```

The [packages guide](https://churnrabbit.com/docs/packages) shows how to use each one.

## Try it without an account

The React package also works by itself, with your own steps and your own billing code. This runs one with made-up data:

```bash
git clone https://github.com/ChurnRabbit/sdk.git && cd sdk
npm install && npm run build
npm run dev -w examples/react
```

[`examples/express`](examples/express) shows the usual setup: a small server, a button, and the flow you published. You need a ChurnRabbit workspace for it, but no billing account.

## Safe by design

- **API keys stay on your server.** The browser only gets a signature for one customer.
- **Take the customer’s ID from your own sign-in**, never from the browser. Whoever holds a signature can change that customer’s subscription.
- **No dependencies.** Nothing else is installed with these packages. The React one needs only the React you already have.

Found a security problem? Please don’t open an issue. See [SECURITY.md](SECURITY.md).

## Help, and changes

Open an issue for anything about these packages. For your account or billing, write to [support@churnrabbit.com](mailto:support@churnrabbit.com). To suggest a change, see [CONTRIBUTING.md](CONTRIBUTING.md).

The packages here are under the [MIT license](LICENSE). The ChurnRabbit service itself is not part of this repository.
