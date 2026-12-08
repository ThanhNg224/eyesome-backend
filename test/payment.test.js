const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { once } = require("node:events");
const test = require("node:test");
const { parseAmount } = require("../payment-amount");
const { createApp } = require("../vnpay-server");
const { bindService, isRender } = require("../local-http");

test("rejects invalid payment amounts and keeps valid VND exact", () => {
  assert.equal(parseAmount(250000), 250000);
  assert.equal(parseAmount("250000"), 250000);
  for (const value of [null, "", "1e5", 0, -1, 1.2, Infinity, {}, true, 90071992547410]) {
    assert.equal(parseAmount(value), null);
  }
});

const synthetic = {
  merchantCode: "TEST-ONLY", hashSecret: "synthetic-checkout-fixture",
  gatewayUrl: "https://gateway.invalid/checkout", returnUrl: "https://app.invalid/payment-return",
};

async function localServer(t, app) {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
}

test("health stays up and checkout fails closed without any or all credentials", async t => {
  const unavailable = Object.fromEntries(Object.keys(synthetic).map(key => [key, ""]));
  const cases = [unavailable, ...Object.keys(synthetic).map(key => ({ ...synthetic, [key]: "  " }))];
  for (const config of cases) {
    const url = await localServer(t, createApp({ ...config, hosted: false }));
    const health = await fetch(url + "/health");
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "degraded", payment: "disabled" });
    // The unavailable response happens before JSON parsing or signing.
    const payment = await fetch(url + "/api/create-vnpay-url", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "not JSON",
    });
    assert.equal(payment.status, 503);
    assert.deepEqual(await payment.json(), { error: "Sandbox payment is unavailable." });
  }
});

test("Render binds a platform port and stays health-only with or without credentials", async t => {
  const environment = { RENDER: "true", PORT: "0" };
  const configs = [synthetic, Object.fromEntries(Object.keys(synthetic).map(key => [key, ""]))];
  for (const config of configs) {
    const server = bindService(createApp({ ...config, hosted: isRender(environment) }), environment);
    t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
    await once(server, "listening");
    const address = server.address();
    assert.equal(address.address, "0.0.0.0");
    assert.ok(address.port > 0);
    const url = `http://127.0.0.1:${address.port}`;
    const health = await fetch(url + "/health");
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "degraded", payment: "disabled" });
    for (const origin of [undefined, "http://localhost:5173"]) {
      const headers = { "Content-Type": "application/json" };
      if (origin) headers.Origin = origin;
      const payment = await fetch(url + "/api/create-vnpay-url", { method: "POST", headers, body: '{"amount":1000}' });
      assert.equal(payment.status, 503);
      assert.deepEqual(await payment.json(), { error: "Sandbox payment is unavailable." });
    }
    const denied = await fetch(url + "/api/create-vnpay-url", {
      method: "POST", headers: { Origin: "https://example.invalid" },
    });
    assert.equal(denied.status, 403);
  }
});

test("sandbox route validates input and signs the generated URL with synthetic settings", async t => {
  const mockConfig = {
    merchantCode: "TEST-ONLY",
    hashSecret: "not-a-real-secret",
    gatewayUrl: "https://gateway.invalid/checkout",
    returnUrl: "https://app.invalid/payment-return",
  };
  const server = createApp({ ...mockConfig, hosted: false }).listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, "listening");
  const localUrl = `http://127.0.0.1:${server.address().port}/api/create-vnpay-url`;
  const request = body => fetch(localUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal((await fetch(localUrl, {
    method: "POST", headers: { Origin: "https://example.invalid" },
  })).status, 403);
  assert.equal((await request({ amount: -1 })).status, 400);
  const response = await request({ amount: 250000 });
  assert.equal(response.status, 200);
  const payment = new URL((await response.json()).paymentUrl);
  assert.equal(payment.origin + payment.pathname, mockConfig.gatewayUrl);
  assert.equal(payment.searchParams.get("vnp_TmnCode"), mockConfig.merchantCode);
  assert.equal(payment.searchParams.get("vnp_Amount"), "25000000");
  const signature = payment.searchParams.get("vnp_SecureHash");
  payment.searchParams.delete("vnp_SecureHash");
  const expected = crypto.createHmac("sha512", mockConfig.hashSecret)
    .update(payment.searchParams.toString()).digest("hex");
  assert.equal(signature, expected);
});
