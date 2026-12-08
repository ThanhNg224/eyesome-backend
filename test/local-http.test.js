const assert = require("node:assert/strict");
const test = require("node:test");
const { LOOPBACK_HOST, allowLocalOrigin, bindService } = require("../local-http");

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
  assert.equal(bindService(service, { PORT: "3001" }, listener), server);
});

test("misconfigured port never starts the service", () => {
  const service = { listen: () => assert.fail("unexpected listen") };
  for (const port of [null, "3001.5", "invalid", "65536", "-1", ""]) {
    assert.throws(() => bindService(service, { PORT: port }), /PORT must be an integer/);
  }
});

test("Render binds the platform port on all interfaces, without changing local defaults", () => {
  const service = { listen: (...args) => args.slice(0, 2) };
  assert.deepEqual(bindService(service, { RENDER: "true", PORT: "23456" }), [23456, "0.0.0.0"]);
  assert.deepEqual(bindService(service, { RENDER: "true" }), [10000, "0.0.0.0"]);
  assert.deepEqual(bindService(service, { RENDER: "false" }), [3001, "127.0.0.1"]);
});
