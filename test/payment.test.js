const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { once } = require("node:events");
const test = require("node:test");
const { parseAmount } = require("../payment-amount");
const { createApp } = require("../vnpay-server");

test("rejects invalid payment amounts and keeps valid VND exact", () => {
  assert.equal(parseAmount(250000), 250000);
  assert.equal(parseAmount("250000"), 250000);
  for (const value of [null, "", "1e5", 0, -1, 1.2, Infinity, {}, true, 90071992547410]) {
    assert.equal(parseAmount(value), null);
  }
});

test("backend fails closed when payment configuration is missing", () => {
  assert.throws(
    () => createApp({ merchantCode: "", hashSecret: "", gatewayUrl: "", returnUrl: "" }),
    /Missing configuration: VNPAY_MERCHANT_CODE, VNPAY_HASH_SECRET/
  );
});

test("sandbox route validates input and signs the generated URL with synthetic settings", async t => {
  const mockConfig = {
    merchantCode: "TEST-ONLY",
    hashSecret: "not-a-real-secret",
    gatewayUrl: "https://gateway.invalid/checkout",
    returnUrl: "https://app.invalid/payment-return",
  };
  const server = createApp(mockConfig).listen(0, "127.0.0.1");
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
