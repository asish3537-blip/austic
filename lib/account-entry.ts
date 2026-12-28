/** The app opens sign-in without marketplace navigation. Support and policy pages stay available before login. */
const entryPaths = new Set([
  "/app", "/sign-in", "/password-sign-in", "/sign-up",
  "/join/mother", "/join/delivery", "/forgot-password", "/reset-password",
  "/verify-email", "/admin-sign-in", "/admin-setup", "/demo-sign-in",
]);

export function isAccountEntryPath(path: string | null) {
  return entryPaths.has(path?.replace(/\/$/, "") ?? "");
}

export function needsWebsiteLogin(path: string) {
  const normalized = path.replace(/\/+$/, "") || "/";
  return !isAccountEntryPath(normalized) &&
    !/^\/(help|user-guide|privacy|terms|disclaimer|refund-policy|contact|delete-account|account-deletion|support|install)$/.test(normalized) &&
    !/^\/(admin|customer|mother|delivery|account|notifications|school-desk|school-tiffins)(\/|$)/.test(normalized);
}
