/** An imperative identity decoration may only replace its own children.
 * Keep the Vue-rendered icon and its anchors intact.
 */
export function identityContentHost(mark) {
  if (!mark) return null;
  let host = Array.from(mark.children || []).find(child => child.hasAttribute("data-edge-identity-owned"));
  if (!host) {
    host = mark.ownerDocument.createElement("span");
    host.setAttribute("data-edge-identity-owned", "");
    host.className = "edge-identity-owned-content";
    mark.appendChild(host);
  }
  mark.classList.add("edge-identity-owned-mark-active");
  return host;
}
