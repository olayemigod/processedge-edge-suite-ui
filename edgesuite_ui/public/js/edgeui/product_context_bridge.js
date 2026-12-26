import { pickSharedBranch, safeToChangeWorkingContext, sharedBranchManagesProduct } from "./shared_branch_ui.js";

const GET_CONTEXT_METHOD = "edgesuite_ui.api.product_context.get_product_context";
const SWITCH_PRODUCT_METHOD = "edgesuite_ui.api.product_context.switch_product";

function callFrappe(target, method, args = {}, type = "POST") {
  return new Promise((resolve, reject) => {
    if (!target.frappe?.call) {
      reject(new Error("Frappe product context API is unavailable."));
      return;
    }
    target.frappe.call({
      method,
      args,
      type,
      callback(response) {
        resolve(response?.message || {});
      },
      error(error) {
        reject(error);
      },
    });
  });
}

export function installProductContextBridge(runtime, target = globalThis) {
  if (!runtime?.setAvailableProducts || !runtime?.setProductSwitchHandler) return null;
  let loading = null;

  async function refresh() {
    if (loading) return loading;
    loading = callFrappe(target, GET_CONTEXT_METHOD)
      .then((context) => {
        runtime.setAvailableProducts(context || {});
        runtime.refreshActiveProductFromRoute?.();
        runtime.refreshProductMenu?.();
        return runtime.getProductContextState?.() || context;
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  }

  runtime.setProductSwitchHandler(async ({ product }) => {
    const key = product.key || product.product_key;
    if (sharedBranchManagesProduct(target,key) && !safeToChangeWorkingContext(target)) {
      return { cancelled:true };
    }
    let context = await callFrappe(target, SWITCH_PRODUCT_METHOD, {product_key:key});
    if (context?.branch_context?.selection_required) {
      const branch = await pickSharedBranch(runtime,target,context.branch_context);
      if (!branch) return { cancelled:true };
      context = await callFrappe(target, SWITCH_PRODUCT_METHOD, {
        product_key:key, branch_unit_id:branch,
      });
      if (context?.branch_context?.selection_required) {
        throw new Error("The selected working branch is no longer available.");
      }
    }
    if (context?.active_product !== key) {
      throw new Error("The requested product could not be opened.");
    }
    runtime.setAvailableProducts(context || {});
    return context;
  });

  runtime.refreshAvailableProducts = refresh;

  const start = () => {
    refresh().catch((error) => {
      target.console?.warn?.("[EdgeSuiteUI] Product availability could not be loaded", error);
    });
  };

  if (target.document?.readyState === "loading") {
    target.document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

  ["desktop_screen", "toolbar_setup"].forEach((eventName) => {
    target.document?.addEventListener?.(eventName, start);
  });

  return { refresh };
}

export { GET_CONTEXT_METHOD, SWITCH_PRODUCT_METHOD };
