import assert from "node:assert/strict";
import {createProductContextController} from "../edgesuite_ui/public/js/edgeui/product_context.js";
import {installProductContextBridge} from "../edgesuite_ui/public/js/edgeui/product_context_bridge.js";
import {pickSharedBranch, safeToChangeWorkingContext} from "../edgesuite_ui/public/js/edgeui/shared_branch_ui.js";

const branchConfig={enabled:true, managed_products:["retailedge","vetedge","eduedge"]};
const products=[
 {key:"retailedge",label:"Retail",home_route:"/app/retailedge-business-hub",route_patterns:["/app/retailedge*"]},
 {key:"vetedge",label:"Vet",home_route:"/desk/vetedge",route_patterns:["/desk/vetedge*"]},
 {key:"eduedge",label:"Edu",home_route:"/app/eduedge-home",route_patterns:["/app/eduedge*"]},
];
const context={managed:true,selection_required:true,choices:[{value:"unit-hq",label:"HQ",company:"QA"}]};
let navigated=[];
const target={frappe:{boot:{processedge_shared_branch_context:branchConfig},get_route:()=>["vetedge-executive-dashboard"]},
 document:{dispatchEvent(){}},CustomEvent:class{},location:{assign(route){navigated.push(route)}}};
const controller=createProductContextController({target});
controller.setAvailableProducts({available_products:products,active_product:"retailedge"});
assert.equal(controller.resolveProductFromRoute().key,"vetedge");
assert.equal(controller.resolveProductFromRoute("/desk/eduedge-home").key,"eduedge");
assert.equal(controller.resolveProductFromRoute("/app/retailedge-business-hub").key,"retailedge");
controller.setSwitchHandler(async()=>({cancelled:true}));
await controller.switchProduct("vetedge");
assert.equal(controller.getActiveProduct().key,"retailedge");
assert.deepEqual(navigated,[]);
let calls=0;
controller.setSwitchHandler(async()=>{calls++;return {active_product:"retailedge",home_route:"/app/retailedge-business-hub"}});
await controller.switchProduct("retailedge");
assert.equal(calls,1,"managed active product must still revalidate working branch");
console.log("PRODUCT_ROUTE_AND_CANCEL_PASS");

function harness({cancel=false, empty=false, dirty=false}={}){
 let handler, dialog, calls=[], messages=[], updates=0;
 class Dialog{
  constructor(options){this.options=options;dialog=this}
  show(){}
  hide(){this.options.onhide?.()}
  get_field(){return {$wrapper:[{}]}}
  disable_primary_action(){}
  enable_primary_action(){}
 }
 const t={
  cur_frm:dirty?{is_dirty:()=>true}:null,
  document:{readyState:"loading",addEventListener(){},querySelectorAll(){return []}},
  frappe:{boot:{processedge_shared_branch_context:branchConfig},ui:{Dialog},msgprint:m=>messages.push(m),
   call(args){
    calls.push(args);
    if(args.args.branch_unit_id){
     args.callback({message:{active_product:"vetedge",available_products:products,home_route:"/desk/vetedge",branch_context:{managed:true,active:{value:"unit-hq"},selection_required:false}}});
    }else args.callback({message:{active_product:"retailedge",available_products:products,branch_context:empty?{...context,choices:[]}:context}});
   }},
 };
 const runtime={Vue:{defineComponent:x=>x,h:(component,props)=>({component,props})},
  getComponent(name){assert.equal(name,"EdgeBranchContextSwitcher");return {}},
  createEdgeApp(root){return {
   mount(){
    const state=root.data();
    const rendered=root.render.call(state);
    if(cancel) queueMicrotask(()=>dialog.hide());
    else queueMicrotask(()=>{
     rendered.props["onUpdate:modelValue"]("unit-hq");
     dialog.options.primary_action();
    });
   },
   unmount(){},
  }},
  setAvailableProducts(){updates++},
  setProductSwitchHandler(fn){handler=fn},
 };
 installProductContextBridge(runtime,t);
 return {handler,calls,messages,updates:()=>updates,t,runtime};
}
let h=harness();
let result=await h.handler({product:{key:"vetedge"}});
assert.equal(result.active_product,"vetedge");
assert.equal(h.calls.length,2);
assert.equal(h.calls[1].args.branch_unit_id,"unit-hq");
assert.equal(h.calls[1].type,"POST");
assert.equal(h.updates(),1);
console.log("BRANCH_PICKER_RETRY_PASS");

h=harness({cancel:true});
result=await h.handler({product:{key:"vetedge"}});
assert.equal(result.cancelled,true);
assert.equal(h.calls.length,1);
assert.equal(h.updates(),0);
console.log("DIALOG_CANCELLATION_NO_ACTIVATION_PASS");

h=harness({empty:true});
result=await h.handler({product:{key:"vetedge"}});
assert.equal(result.cancelled,true);
assert.equal(h.calls.length,1);
assert.equal(h.messages.length,1);
console.log("NO_PERMITTED_BRANCH_NO_ACTIVATION_PASS");

h=harness({dirty:true});
result=await h.handler({product:{key:"vetedge"}});
assert.equal(result.cancelled,true);
assert.equal(h.calls.length,0);
console.log("NATIVE_DIRTY_FORM_GUARD_PASS");
console.log("BC4_JS_CONTRACT_PASS");
