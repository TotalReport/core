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

/** Plugin users may read the API. Writes stay with people until roles exist. */
export const canCallApi = (user: UserSystemAccess, method: string): boolean => {
  if (!canUseSystem(user)) {
    return false;
  }
  if (user.type === "plugin" && method !== "GET") {
    return false;
  }
  return true;
};
