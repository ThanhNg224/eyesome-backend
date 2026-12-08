function parseAmount(value) {
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) value = Number(value);
  if (!Number.isSafeInteger(value) || value <= 0 || !Number.isSafeInteger(value * 100)) return null;
  return value;
}

module.exports = { parseAmount };
