# @churnrabbit/node

For your server: tokens for the React package, signatures for the script, and events. No dependencies. Node 18 or later.

```ts
import { ChurnRabbit } from '@churnrabbit/node'

const kit = new ChurnRabbit({
  appId: process.env.CHURNRABBIT_APP_ID,
  apiKey: process.env.CHURNRABBIT_API_KEY, // never in the browser
  apiBase: 'https://churnrabbit.com',    // your ChurnRabbit; only needed for events
  mode: 'live',                          // or 'test', 'sandbox'
})
```

| Call | What it does |
|---|---|
| `kit.createToken({ customerId, subscriptionId?, mode? })` | A token for `session` in `@churnrabbit/react`. Works for 24 hours. Made on the spot, with no request. |
| `kit.auth(customerId, { subscriptionId?, mode? })` | Everything a `data-cancel-flow` button needs. Send it to your page as JSON. |
| `kit.authHash(customerId)` | The `authHash` for `churnrabbit.init(…)`. |
| `await kit.track({ event, customerId?, uid?, userUid?, properties?, timestamp? })` | Sends one event. Give `customerId` or `uid`. |
| `await kit.trackBatch(events)` | Sends many, 100 at a time and in order. All are checked before the first is sent. |

**Take the customer's ID from your own login, never from the browser.** Whoever holds a token can change that customer's subscription.

When sending fails, you get an `ApiError` with `status`, `body` and `sent`: how many events are known to be stored, so you can carry on from there. `status` is 0 when there was no answer; the last group may or may not have arrived. Nothing is tried again by itself.
