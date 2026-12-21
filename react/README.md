# Bitcoin Connect React

A React wrapper for Bitcoin Connect

## Axios and L402

`createL402AxiosClient` creates an Axios instance that handles standard L402
payment challenges. On a `402` response with a valid
`WWW-Authenticate: L402 macaroon="...", invoice="..."` header, it asks the
connected WebLN wallet to pay the invoice, then retries the original request
once with the L402 authorization token. Point `baseURL` at an OmniRoute
endpoint that supports this standard challenge format.

```ts
import {createL402AxiosClient} from '@getalby/bitcoin-connect-react';

const api = createL402AxiosClient({baseURL: 'https://api.example.com'});
const response = await api.get('/paid-resource');
```

The API server must expose the `WWW-Authenticate` response header to browser
clients and permit the `Authorization` request header via CORS. Axios is a peer
dependency; install it alongside this package.

## Development

`yarn install`
`yarn dev`

### Viewing changes

Run `yarn link` then in `../demos/react` run `yarn link @getalby/bitcoin-connect-react`. The component changes can be seen in the demo app
