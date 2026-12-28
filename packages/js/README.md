# @churnrabbit/js

Loads ChurnRabbit into any web app: Vue, Svelte, Angular, React or none of them. It has types, and no dependencies.

```ts
import { churnRabbit } from '@churnrabbit/js'

const rabbit = churnRabbit({ appId: 'app_…', url: 'https://churnrabbit.com' })

button.onclick = () => rabbit.openCancelFlow({
  auth: '/api/churnrabbit',           // your server answers { customerId, authHash }
  onClose: (r) => console.log(r.result), // 'pause', 'discount', 'cancel', 'abort' …
})
```

`auth` can be an address on your server, the details themselves, or a function that finds them. Make the answer with `kit.auth(customerId)` from `@churnrabbit/node`.

| Call | What it does |
|---|---|
| `rabbit.openCancelFlow({ auth, … })` | Opens the flow you published |
| `rabbit.checkPaused({ auth, … })` | Welcomes paused customers back |
| `rabbit.checkPayment({ auth, … })` | Asks for a new card when a payment has failed |
| `rabbit.load()` | Loads the script early, so the first opening is quicker |
| `rabbit.close()` | Closes whatever is open |

It loads the script from your ChurnRabbit, so changes you publish there show up without a new release of your app.
