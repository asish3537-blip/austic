/** The app opens sign-in without marketplace navigation. Public landing pages remain discoverable. */
const entryPaths = new Set([
  "/app", "/sign-in", "/password-sign-in", "/sign-up",
  "/join/mother", "/join/delivery", "/forgot-password", "/reset-password",
  "/verify-email", "/admin-sign-in", "/admin-setup", "/demo-sign-in",
]);

export function isAccountEntryPath(path: string | null) {
  return entryPaths.has(path?.replace(/\/$/, "") ?? "");
}
