# Eyesome VNPay sandbox backend

Use Node.js 22+ for local development and verification.

```sh
npm ci
npm test
cp .env.example .env
# Fill in fresh sandbox values.
node --env-file=.env vnpay-server.js
```

`POST /api/create-vnpay-url` accepts a positive whole VND `amount` and returns a
sandbox checkout URL. Integration tests use a loopback server and synthetic
credentials; they never contact the payment gateway.

Set `VNPAY_MERCHANT_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_GATEWAY_URL`, and
`VNPAY_RETURN_URL` to use a fresh sandbox configuration. Rotate any previously
shared credentials. The backend will not start without these settings. This demo is not
suitable for production payments or for trusting a client-supplied price.
