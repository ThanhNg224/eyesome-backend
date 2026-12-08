const assert = require("node:assert/strict");
const test = require("node:test");
const { LOOPBACK_HOST, allowLocalOrigin, bindLocal } = require("../local-http");

function accepted(origin) {
  const answers = [];
  allowLocalOrigin(origin, (error, allowed) => answers.push([error, allowed]));
  assert.equal(answers.length, 1);
  assert.equal(answers[0][0], null);
  return answers[0][1];
}

test("local CLI and exact local browser origins are accepted", () => {
  for (const origin of [undefined, "http://127.0.0.1:5173", "http://localhost:5173", "http://[::1]:5173"]) {
    assert.equal(accepted(origin), true);
  }
});

test("non-local and malformed browser origins are rejected", () => {
  for (const origin of ["https://example.invalid", "http://127.0.0.1/checkout", "null", null, []]) {
    assert.equal(accepted(origin), false);
  }
});

test("valid local port is passed as a number with an explicit loopback host", () => {
  const server = {};
  const listener = () => {};
  const service = { listen: (...params) => {
    assert.deepEqual(params, [3001, LOOPBACK_HOST, listener]);
    assert.equal(LOOPBACK_HOST, "127.0.0.1");
    return server;
  } };
  assert.equal(bindLocal(service, "3001", listener), server);
});

test("misconfigured port never starts the service", () => {
  const service = { listen: () => assert.fail("unexpected listen") };
  for (const port of [null, "3001.5", "invalid", "65536", "-1", ""]) {
    assert.throws(() => bindLocal(service, port), /PORT must be an integer/);
  }
});
