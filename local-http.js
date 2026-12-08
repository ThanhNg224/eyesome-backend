const LOOPBACK_HOST = "127.0.0.1";

function allowLocalOrigin(origin, callback) {
  if (origin === undefined) return callback(null, true);
  if (typeof origin !== "string") return callback(null, false);
  let allowed = false;
  try {
    const parsed = new URL(origin);
    allowed = parsed.protocol === "http:" && parsed.origin === origin &&
      [LOOPBACK_HOST, "localhost", "[::1]"].includes(parsed.hostname);
  } catch {
    // Malformed or opaque origins are not local browser origins.
  }
  return callback(null, allowed);
}

function isRender(environment) {
  return environment.RENDER === "true";
}

function bindService(service, environment, callback) {
  const hosted = isRender(environment);
  const port = environment.PORT === undefined ? (hosted ? "10000" : "3001") : environment.PORT;
  if (typeof port !== "string" || !/^\d+$/.test(port) || Number(port) > 65535) {
    throw new Error("PORT must be an integer between 0 and 65535");
  }
  return service.listen(Number(port), hosted ? "0.0.0.0" : LOOPBACK_HOST, callback);
}

module.exports = { LOOPBACK_HOST, allowLocalOrigin, bindService, isRender };
