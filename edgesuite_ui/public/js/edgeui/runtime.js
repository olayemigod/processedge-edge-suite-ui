import * as Vue from "vue";

import { openCreateSurface, openExistingDocument } from "./create_navigation";
import { createProductContextController } from "./product_context";
import { createProductMenuController } from "./product_menu";

function assertName(name, kind) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError(`${kind} name must be a non-empty string`);
  }
  return name.trim();
}

export function createEdgeSuiteRuntime({ version, components = {} } = {}) {
  if (typeof version !== "string" || !version.trim()) {
    throw new TypeError("EdgeSuite UI runtime requires a version");
  }

  const componentRegistry = Object.create(null);
  const adapterRegistry = Object.create(null);
  const target = typeof globalThis !== "undefined" ? globalThis : {};
  const productContext = createProductContextController({ target });
  const productMenu = createProductMenuController({ target, productContext });

  const runtime = {
    version: version.trim(),
    Vue,
    createApp: Vue.createApp,
    components: componentRegistry,
    adapters: adapterRegistry,

    install(app) {
      if (!app || typeof app.component !== "function") {
        throw new TypeError("EdgeSuite UI install() requires a Vue application instance");
      }

      Object.entries(componentRegistry).forEach(([name, component]) => {
        app.component(name, component);
      });

      return app;
    },

    createEdgeApp(rootComponent, rootProps = null) {
      if (!rootComponent) {
        throw new TypeError("createEdgeApp() requires a root Vue component");
      }

      const app = Vue.createApp(rootComponent, rootProps || {});
      runtime.install(app);
      return app;
    },

    registerComponent(name, component, { replace = false } = {}) {
      const normalizedName = assertName(name, "Component");
      if (!component) {
        throw new TypeError(`Component ${normalizedName} is required`);
      }
      if (componentRegistry[normalizedName] && !replace) {
        throw new Error(`Component ${normalizedName} is already registered`);
      }

      componentRegistry[normalizedName] = component;
      runtime[normalizedName] = component;
      return component;
    },

    hasComponent(name) {
      return Boolean(componentRegistry[name]);
    },

    getComponent(name) {
      return componentRegistry[name] || null;
    },

    registerAdapter(name, adapter, { replace = false } = {}) {
      const normalizedName = assertName(name, "Adapter");
      if (!adapter || typeof adapter !== "object") {
        throw new TypeError(`Adapter ${normalizedName} must be an object`);
      }
      if (adapterRegistry[normalizedName] && !replace) {
        throw new Error(`Adapter ${normalizedName} is already registered`);
      }

      adapterRegistry[normalizedName] = adapter;
      return adapter;
    },

    getAdapter(name) {
      return adapterRegistry[name] || null;
    },

    openCreateSurface(doctype, options = {}) {
      return openCreateSurface(doctype, { ...options, target });
    },

    openExistingDocument(doctype, name, options = {}) {
      return openExistingDocument(doctype, name, { ...options, target });
    },

    registerProduct(descriptor) {
      return productContext.registerProduct(descriptor);
    },

    setAvailableProducts(payload) {
      return productContext.setAvailableProducts(payload);
    },

    clearAvailableProducts() {
      return productContext.clearAvailableProducts();
    },

    setProductSwitchHandler(handler) {
      return productContext.setSwitchHandler(handler);
    },

    getAvailableProducts() {
      return productContext.getAvailableProducts();
    },

    getActiveProduct() {
      return productContext.getActiveProduct();
    },

    getProductContextState() {
      return productContext.getState();
    },

    switchProduct(productKey, options = {}) {
      return productContext.switchProduct(productKey, options);
    },

    resolveProductFromRoute(route) {
      return productContext.resolveProductFromRoute(route);
    },

    refreshActiveProductFromRoute(route) {
      return productContext.activateFromRoute(route);
    },

    onProductContextChange(listener) {
      return productContext.onChange(listener);
    },

    registerProductMenu(config) {
      return productMenu.register(config);
    },

    mountProductMenu() {
      return productMenu.mount();
    },

    refreshProductMenu() {
      return productMenu.refresh();
    },

    openProductMenu() {
      return productMenu.open();
    },

    closeProductMenu() {
      return productMenu.close();
    },

    toggleProductMenu() {
      return productMenu.toggle();
    },

    destroyProductMenu() {
      return productMenu.destroy();
    },

    getProductMenuConfig() {
      return productMenu.getConfig();
    },
  };

  Object.entries(components).forEach(([name, component]) => {
    runtime.registerComponent(name, component);
  });

  return runtime;
}

// A bench can contain both the canonical and legacy bundle aliases. They
// contain separate compiled Vue runtimes, so evaluating both must never
// replace the Vue instance already used by mounted/cached product bundles.
const STANDALONE_RUNTIME_OWNER = "__processedgeStandaloneRuntimeVersion";

export function acquireStandaloneRuntime(options, target = globalThis) {
  const existing = target.EdgeSuiteUI;
  if (existing) {
    if (existing[STANDALONE_RUNTIME_OWNER] !== options.version ||
        existing.version !== options.version ||
        typeof existing.createEdgeApp !== "function" || !existing.Vue) {
      throw new Error("EdgeSuite runtime ownership conflict; reload the page with one compatible standalone runtime.");
    }
    return { runtime: existing, created: false };
  }
  const runtime = createEdgeSuiteRuntime(options);
  Object.defineProperty(runtime, STANDALONE_RUNTIME_OWNER, {
    value: options.version, enumerable: false, configurable: false,
  });
  return { runtime, created: true };
}

export function exposeEdgeSuiteRuntime(runtime, target = globalThis) {
  if (!runtime || typeof runtime.createEdgeApp !== "function") {
    throw new TypeError("A valid EdgeSuite UI runtime is required");
  }

  if (target.EdgeSuiteUI && target.EdgeSuiteUI !== runtime) {
    throw new Error("EdgeSuite runtime is already owned by another instance; replacement is not permitted.");
  }
  target.EdgeSuiteUI = runtime;

  // Temporary migration alias for product bundles that still read window.EdgeUI.
  target.EdgeUI = runtime;

  return runtime;
}
