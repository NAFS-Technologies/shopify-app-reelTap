import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {suggestProducts} from "../reeltap/suggest.server";
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData();
  try{await requireActivePlan(admin,session.shop);return {suggestions:await suggestProducts(admin,String(f.get("text")||"")),error:""};}
  catch(e){return {suggestions:[],error:e instanceof Error?e.message:"Could not suggest products."};}
}
