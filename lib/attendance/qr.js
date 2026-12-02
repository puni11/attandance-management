
import "server-only";

import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "crypto";

export function generateQrToken() {
  return randomBytes(32).toString("hex");
}

export function hashQrToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function verifyQrToken(token, storedHash) {
  if (
    typeof token !== "string" ||
    typeof storedHash !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    !/^[a-f0-9]{64}$/i.test(storedHash)
  ) {
    return false;
  }

  const suppliedHash = Buffer.from(hashQrToken(token), "hex");
  const expectedHash = Buffer.from(storedHash, "hex");

  return timingSafeEqual(suppliedHash, expectedHash);
}
