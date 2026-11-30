import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { roles, type User } from "@campuscloud/shared";
import type { Store } from "../repositories/store.js";
import { ensure, AppError } from "../domain/errors.js";
export function cognitoIdentity(
  store: Store,
  region: string,
  poolId: string,
  clientId: string,
  keys?: JWTVerifyGetKey,
) {
  const issuer = `https://cognito-idp.${region}.amazonaws.com/${poolId}`;
  const jwks =
    keys ?? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
  return async (token: string) => {
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer,
        algorithms: ["RS256"],
      });
      ensure(
        payload.token_use === "access" &&
          payload.client_id === clientId &&
          typeof payload.sub === "string" &&
          typeof payload.scope === "string" &&
          payload.scope.split(" ").includes("campuscloud/api"),
        401,
        "TOKEN_INVALID",
        "Access token tidak valid.",
      );
      const groups = payload["cognito:groups"];
      ensure(
        Array.isArray(groups),
        403,
        "GROUP_REQUIRED",
        "Grup akun belum diprovisikan.",
      );
      const matches = roles.filter((role) => groups.includes(role));
      ensure(
        matches.length === 1,
        403,
        "GROUP_REQUIRED",
        "Akun harus memiliki tepat satu grup peran.",
      );
      const user = await store.get<User>("users", payload.sub);
      ensure(
        user && user.campusId === "usk" && user.role === matches[0],
        403,
        "USER_NOT_PROVISIONED",
        "Profil kampus belum diprovisikan administrator.",
      );
      return user;
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError(
        401,
        "TOKEN_INVALID",
        "Access token Cognito tidak valid atau kedaluwarsa.",
      );
    }
  };
}
