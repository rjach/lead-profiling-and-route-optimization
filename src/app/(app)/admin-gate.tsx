import { requireAdminPage } from "@/server/session";

/**
 * Sends a field rep away from an admin screen whose content is not loaded per request (settings,
 * the design reference). Screens that load data call `requireAdminPage` in their own loaders too.
 */
export async function AdminGate() {
  await requireAdminPage();
  return null;
}
