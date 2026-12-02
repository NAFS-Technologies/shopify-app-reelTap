import test from "node:test";
import assert from "node:assert/strict";
import {matchedAssist} from "../extensions/reeltap-pixel/src/assisted.js";
const click={product:"gid://shopify/Product/1",video:"shopify-"+"a".repeat(32),widget:"home",at:1000},line={variant:{product:{id:"gid://shopify/Product/1"}},properties:[]};
test("assisted checkout is bounded, product matched and excludes direct lines",()=>{assert.deepEqual(matchedAssist(JSON.stringify(click),[line],2000),{video:click.video,widget:"home"});assert.equal(matchedAssist(JSON.stringify(click),[line],1801001),null);assert.equal(matchedAssist(JSON.stringify(click),[{...line,properties:[{key:"_reeltap_video",value:click.video}]}],2000),null);assert.equal(matchedAssist(JSON.stringify(click),[{...line,properties:undefined}],2000),null);assert.equal(matchedAssist(JSON.stringify(click),[{...line,variant:{product:{id:"2"}}}],2000),null);});
