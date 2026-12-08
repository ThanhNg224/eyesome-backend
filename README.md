# Eyesome VNPay Sandbox Backend

A small Express service that prepares a **VNPay sandbox checkout URL** for the Eyesome storefront demo. It validates whole-VND amounts before constructing and signing payment parameters with HMAC-SHA512. Creating a URL does not submit or confirm a payment.

## Local setup

Use Node.js 22+ and npm.

```sh
npm ci
npm test
cp .env.example .env
```

Fill in fresh sandbox settings using [`.env.example`](.env.example) as the template, then run:

```sh
node --env-file=.env vnpay-server.js
```

The default port is `3001`. If the environment already supplies the settings, use `npm start` instead.

| Environment variable | Purpose |
| --- | --- |
| `VNPAY_MERCHANT_CODE` | Sandbox terminal identifier |
| `VNPAY_HASH_SECRET` | Server-side signing value |
| `VNPAY_GATEWAY_URL` | Approved sandbox checkout destination |
| `VNPAY_RETURN_URL` | Application return destination |

The service refuses to start when any setting is missing. Keep `.env` out of version control, and rotate any settings previously shared in source or logs.

## API at a glance

| Request | Result |
| --- | --- |
| `POST /api/create-vnpay-url` with `{"amount":250000}` | A JSON object containing `paymentUrl` |
| Same request with an invalid amount | HTTP 400 with a validation error |

[`vnpay-server.js`](vnpay-server.js) contains the route and signing logic; [`payment-amount.js`](payment-amount.js) handles validation.

## Verification and scope

The [test suite](test/payment.test.js) exercises amount validation, missing configuration, and signed URL generation using a loopback server and synthetic credentials. It never calls VNPay.

This is a sandbox demo, not a production payment service. It does not verify provider callbacks, reconcile payment state, or compute an authoritative order total on the server. Do not use it to accept real payments.

## Render health-only deployment

Set the service health check path to `/health`. Render supplies `PORT` and sets `RENDER=true`; the process listens on `0.0.0.0` there. No payment configuration is needed for the health endpoint. It returns HTTP 200 with `status: degraded` and `payment: disabled` on Render so deployment health is distinct from payment readiness. Checkout is deliberately disabled for hosted instances because this demo has no authenticated checkout client. For local sandbox use, keep the loopback bind and set the four approved sandbox values; missing values return HTTP 503 rather than stopping the process.
