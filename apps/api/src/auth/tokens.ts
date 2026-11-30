import { SignJWT, jwtVerify } from "jose";
import { ensure, AppError } from "../domain/errors.js";
export class SignedTokens {
  private key: Uint8Array;
  constructor(
    secret: string,
    private clock: () => number = Date.now,
  ) {
    ensure(
      secret.length >= 32,
      500,
      "SIGNING_CONFIG",
      "Konfigurasi penandatanganan tidak valid.",
    );
    this.key = new TextEncoder().encode(secret);
  }
  async sign(
    payload: Record<string, unknown>,
    audience: "local-identity" | "attendance",
    seconds: number,
  ) {
    const now = Math.floor(this.clock() / 1000);
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuer("campuscloud")
      .setAudience(audience)
      .setIssuedAt(now)
      .setExpirationTime(now + seconds)
      .sign(this.key);
  }
  async verify(token: string, audience: "local-identity" | "attendance") {
    try {
      return (
        await jwtVerify(token, this.key, {
          algorithms: ["HS256"],
          issuer: "campuscloud",
          audience,
          currentDate: new Date(this.clock()),
        })
      ).payload;
    } catch {
      throw new AppError(
        401,
        "TOKEN_INVALID",
        "Token tidak valid atau telah kedaluwarsa.",
      );
    }
  }
}
