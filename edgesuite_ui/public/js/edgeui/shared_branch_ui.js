/** Optional shared working-branch UI. EdgeSuite has no direct Foundation import. */
export function sharedBranchConfig(target = globalThis) {
  const config = target.frappe?.boot?.processedge_shared_branch_context;
  return config?.enabled === true ? config : null;
}

export function sharedBranchManagesProduct(target, product) {
  const config = sharedBranchConfig(target);
  return Boolean(config && Array.isArray(config.managed_products) && config.managed_products.includes(product));
}

/** Other products keep their own native controls or explicitly supplied slots. */
export function sharedHeaderBranchProduct(target, product, hasOwnControl = false) {
  const key = product === "veterinary" ? "vetedge" : product;
  return !hasOwnControl && ["vetedge", "eduedge"].includes(key) &&
    sharedBranchManagesProduct(target, key) ? key : null;
}

function translate(target, text) {
  return typeof target.__ === "function" ? target.__(text) : text;
}

function notify(target, text) {
  target.frappe?.msgprint?.(translate(target, text));
}

export function safeToChangeWorkingContext(target = globalThis) {
  if (target.cur_frm?.is_dirty?.()) {
    notify(target, "Save or close your changes before switching the working branch or product.");
    return false;
  }
  const open = Array.from(target.document?.querySelectorAll?.(".modal.show, .edge-modal[open], .edge-modal.is-open") || [])
    .some((element) => element.getClientRects?.().length);
  if (open) {
    notify(target, "Close the open form or dialog before switching.");
    return false;
  }
  return true;
}

export function request(target, method, args = {}, type = "POST") {
  return new Promise((resolve, reject) => {
    if (!target.frappe?.call || !method) {
      reject(new Error("The working branch service is unavailable."));
      return;
    }
    target.frappe.call({
      method, args, type,
      callback(response) { resolve(response?.message || {}); },
      error: reject,
    });
  });
}

/** Reuse EdgeSuite's existing working-branch selector in the native dialog. */
export function pickSharedBranch(runtime, target, context) {
  const choices = Array.isArray(context?.choices) ? context.choices : [];
  if (!choices.length) {
    notify(target, "No permitted working branch is available for this product. Contact your administrator.");
    return Promise.resolve(null);
  }
  const Switcher = runtime.getComponent?.("EdgeBranchContextSwitcher");
  const Vue = runtime.Vue;
  if (!Switcher || !Vue?.defineComponent || !Vue?.h || !target.frappe?.ui?.Dialog) {
    return Promise.reject(new Error("The working branch selector is unavailable."));
  }
  return new Promise((resolve, reject) => {
    let dialog, app, selected = "", settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      app?.unmount?.();
      resolve(value);
    };
    try {
      dialog = new target.frappe.ui.Dialog({
        title: translate(target, "Choose working branch"),
        fields: [{fieldname:"branch_picker",fieldtype:"HTML"}],
        primary_action_label: translate(target, "Use branch"),
        primary_action() {
          if (!selected) return;
          finish(selected);
          dialog.hide();
        },
        onhide() { finish(null); },
      });
      dialog.show();
      dialog.disable_primary_action?.();
      const host = dialog.get_field("branch_picker").$wrapper[0];
      if (!host) throw new Error("The branch dialog could not be opened.");
      const Root = Vue.defineComponent({
        data() { return {value:""}; },
        render() {
          return Vue.h(Switcher, {
            modelValue:this.value,
            options:choices,
            label:translate(target,"Working branch"),
            helper:translate(target,"Choose a branch before opening this product. Existing records keep their original branch."),
            placeholder:translate(target,"Select working branch"),
            showCompany:true,
            "onUpdate:modelValue":(id) => {
              selected = choices.some((option)=>option.value===id) ? id : "";
              this.value = selected;
              if (selected) dialog.enable_primary_action?.();
              else dialog.disable_primary_action?.();
            },
          });
        },
      });
      app = runtime.createEdgeApp(Root);
      app.mount(host);
    } catch(error) {
      if (!settled) {
        settled = true;
        app?.unmount?.();
        dialog?.hide?.();
        reject(error);
      }
    }
  });
}

/** Shared header control for explicitly supported products. */
export function createWorkingBranchControl(runtime, target = globalThis) {
  const Vue = runtime.Vue;
  return Vue.defineComponent({
    name:"EdgeSharedWorkingBranchControl",
    props:{product:{type:String,required:true}},
    data() { return {payload:null, loading:false, error:false, generation:0}; },
    mounted() { this.load(); },
    beforeUnmount() { this.generation++; },
    watch:{product(){this.load();}},
    methods:{
      async load() {
        const generation=++this.generation, config=sharedBranchConfig(target);
        if (!config || !sharedBranchManagesProduct(target,this.product)) return;
        this.loading=true;
        this.error=false;
        try {
          const payload=await request(target,config.get_context,{product_key:this.product},"GET");
          if (generation===this.generation) this.payload=payload;
        } catch (_error) {
          if (generation===this.generation) this.error=true;
        } finally {
          if (generation===this.generation) this.loading=false;
        }
      },
      async choose() {
        if (this.loading || !safeToChangeWorkingContext(target)) return;
        const config=sharedBranchConfig(target);
        if (!config) return;
        const generation=++this.generation;
        this.loading=true;
        try {
          const fresh=await request(target,config.get_context,{product_key:this.product},"GET");
          if (generation!==this.generation) return;
          this.payload=fresh;
          const value=await pickSharedBranch(runtime,target,fresh);
          if (!value || generation!==this.generation) return;
          const result=await request(target,config.choose_branch,{product_key:this.product,unit_id:value},"POST");
          if (generation!==this.generation) return;
          this.payload={...fresh,active:result.active,selection_required:false};
          // Existing product pages consume the new server context on reload.
          // The browser's existing beforeunload protection stays in force.
          target.location?.reload?.();
        } catch(_error) {
          if (generation===this.generation) {
            this.error=true;
            notify(target,"The working branch switch could not be confirmed. Refresh the page before continuing.");
          }
        } finally {
          if (generation===this.generation) this.loading=false;
        }
      },
    },
    render() {
      const label=this.payload?.active?.label ||
        translate(target,this.error ? "Branch unavailable" : this.loading ? "Loading branch…" : "Select working branch");
      return Vue.h("button",{
        type:"button", class:"edge-context-chip", disabled:this.loading,
        "aria-label":translate(target,"Change working branch"), "aria-busy":this.loading?"true":"false",
        title:translate(target,"Change working branch"), onClick:()=>this.choose(),
      },[label, Vue.h("span", {"aria-hidden":"true", class:"edge-shared-branch-chevron"}, " ▾")]);
    },
  });
}
