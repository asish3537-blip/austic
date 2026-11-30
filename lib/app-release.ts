// The build script sets this once for both the JS bundle and the version endpoint.
export const appBuild = process.env.NEXT_PUBLIC_PAUSTIK_BUILD_ID || "development";

export async function checkForAppUpdate(signal: AbortSignal) {
  const response = await fetch("/api/app-version", { cache: "no-store", signal });
  if (!response.ok) throw new Error("Update check failed");
  const { build } = await response.json();
  if (typeof build !== "string" || !build.trim()) throw new Error("Invalid build identifier");
  return build !== appBuild;
}
