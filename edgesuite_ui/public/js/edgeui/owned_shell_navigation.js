/** Merchant-local product navigation recovery, not a permission authority. */
export function hasNavigation(items) {
  return Array.isArray(items) && items.some(item => item && item.visible !== false &&
    item.hidden !== true && item.hidden !== 1 &&
    (Array.isArray(item.items) ? item.items.length > 0 : Boolean(item.route)));
}

export function shouldRecoverNavigation(product, items, showSidebar, customSidebar) {
  return String(product || "").trim().toLowerCase() === "retailedge" && showSidebar !== false && !customSidebar && !hasNavigation(items);
}

export async function readOwnedNavigation(runtime, product, target = globalThis) {
  const key = String(product || "").trim().toLowerCase();
  if (key !== "retailedge" || !runtime?.getAdapter) return [];
  const name = `shell:${key}`;
  let adapter = runtime.getAdapter(name);
  // The product hook can register just after the shell mounts.
  for (let n = 0; !adapter && n < 40; n++) {
    await new Promise(resolve => target.setTimeout(resolve, 25));
    adapter = runtime.getAdapter(name);
  }
  if (typeof adapter?.getContext !== "function") return [];
  const data = await adapter.getContext({force:true});
  const items = Array.isArray(data?.menuItems) ? data.menuItems : [];
  const guard = target.__edgeSuiteDeskAccessGuard;
  if (target.frappe?.boot?.edgesuite_ui_access?.mode === "edgesuite_only") {
    // A late product menu must pass the same Desk access presentation filter.
    if (typeof guard?.filterNavigationItems !== "function") return [];
    return guard.filterNavigationItems(items);
  }
  return items;
}
