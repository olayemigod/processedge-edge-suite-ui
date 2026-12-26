import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import {pathToFileURL} from "node:url";
const shellPath=process.argv[2]||"../retailedge/retailedge/public/js/retailedge_shell_context.js";
const helperPath=process.argv[3]||"edgesuite_ui/public/js/edgeui/dom_owned_identity.js";
const {identityContentHost}=await import(pathToFileURL(path.resolve(helperPath)));
function node(tag="div"){
 const n={tag,children:[],dataset:{},attributes:new Map(),isConnected:true,classList:{add(){}},ownerDocument:{createElement:tag=>node(tag)},
  setAttribute(k,v){this.attributes.set(k,v);if(k==="data-retailedge-legacy-branch-host")this.dataset.retailedgeLegacyBranchHost=v;},
  hasAttribute(k){return this.attributes.has(k)},
  appendChild(child){this.children.push(child);child.parent=this;return child},
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.isConnected=false},
  replaceChildren(...children){this.children=children;}
 };return n;
}
const mark=node();const originalIcon=node("svg");mark.appendChild(originalIcon);
const owned=identityContentHost(mark);
assert.notEqual(owned,originalIcon);assert.equal(mark.children[0],originalIcon);
assert.equal(identityContentHost(mark),owned);owned.replaceChildren(node("img"));
assert.equal(mark.children[0],originalIcon);
const src=fs.readFileSync(shellPath,"utf8");
const cleanup=src.slice(src.indexOf("\tfunction cleanup(shell) {"),src.indexOf("\tfunction clearRetailEdgeContextCaches() {"));
const ensure=src.slice(src.indexOf("\tfunction ensureShell(shell) {"),src.indexOf("\tfunction apply() {"));
assert.ok(cleanup&&ensure);
const top=node();const vueChip=node("span");top.appendChild(vueChip);
const host=node();host.setAttribute("data-edge-working-branch-host","retailedge");top.appendChild(host);
top.querySelector=selector=>top.children.find(n=>selector.includes("working-branch-host")?n.hasAttribute("data-edge-working-branch-host"):n.dataset.retailedgeLegacyBranchHost==="1");
top.replaceChildren=()=>{throw Error("attempted to replace Vue children")};
const shell={isConnected:true,querySelector:()=>top};
const current={active_branch:"HQ",branch_options:["HQ","EAST"],can_switch_branch:true};
const mounts=new Map();const ctx={document:{createElement:tag=>node(tag)},mounts,HOST_CLASS:"retailedge-topbar-branch-switcher",ensureRetailEdgeBrand(){},identity:()=>current,normalizeBranches:x=>x||[],createBranchPopover(shell,h,c,b,signature){const trigger=node("button");trigger.branch=c.active_branch;h.appendChild(trigger);return {host:h,signature,teardown:()=>trigger.remove()}}};
vm.runInNewContext(cleanup+ensure+"globalThis.ensure=ensureShell;globalThis.cleanupOwned=cleanup;",ctx);
ctx.ensure(shell);assert.equal(top.children[0],vueChip);assert.equal(mounts.get(shell).host,host);assert.equal(host.children[0].branch,"HQ");
current.active_branch="EAST";ctx.ensure(shell);assert.equal(top.children[0],vueChip);assert.equal(mounts.get(shell).host,host);assert.equal(host.children.length,1);assert.equal(host.children[0].branch,"EAST");ctx.cleanupOwned(shell);assert.equal(host.isConnected,true);assert.equal(top.children[0],vueChip);assert.equal(host.children.length,0);
const legacy=node();const original=node("span");legacy.appendChild(original);legacy.querySelector=selector=>legacy.children.find(n=>selector.includes("working-branch-host")?n.hasAttribute("data-edge-working-branch-host"):n.dataset.retailedgeLegacyBranchHost==="1");legacy.replaceChildren=()=>{throw Error("destructive legacy fallback")};
const legacyShell={isConnected:true,querySelector:()=>legacy};
ctx.ensure(legacyShell);assert.equal(legacy.children[0],original);assert.equal(mounts.get(legacyShell).host.dataset.retailedgeLegacyBranchHost,"1");
console.log("BC4I_DOM_OWNERSHIP_CONTRACT_PASS: 17 checks");
