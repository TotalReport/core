import type { UserType } from "@total-report/core-contract/client/types";

export type { UserType };

export type UserSystemAccess = {
  type: UserType;
  isActive: boolean;
  isEmailVerified: boolean;
};

export const canUseSystem = (user: UserSystemAccess): boolean => {
  if (!user.isActive) {
    return false;
  }
  if (user.type === "user") {
    return user.isEmailVerified;
  }
  return true;
};

export const canSignIn = (user: UserSystemAccess): boolean =>
  user.type === "user" && canUseSystem(user);

const SAVED_FILTER_ITEM = /^\/v1\/saved-filters\/[^/]+\/?$/;

/**
 * Plugin users may read the API and manage their own saved filters.
 * Other writes stay with people until roles exist.
 */
export const canCallApi = (
  user: UserSystemAccess,
  method: string,
  path = "",
): boolean => {
  if (!canUseSystem(user)) {
    return false;
  }
  if (user.type === "plugin" && method !== "GET") {
    if (
      method === "POST" &&
      (path === "/v1/saved-filters" || path === "/v1/saved-filters/")
    ) {
      return true;
    }
    if (method === "DELETE" && SAVED_FILTER_ITEM.test(path)) {
      return true;
    }
    return false;
  }
  return true;
};
