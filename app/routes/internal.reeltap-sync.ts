import { timingSafeEqual } from "node:crypto";
import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { unauthenticated } from "../shopify.server";
import { listSources,getField,syncInstagram,instagramConfigured } from "../reeltap/shopify-content.server";

// Invoke from a managed scheduler. No customer-facing access.
export async function action({request}:ActionFunctionArgs){
  const secret=process.env.REELTAP_SYNC_SECRET||"";
  const supplied=request.headers.get("authorization")||"";
  const expected=Buffer.from("Bearer "+secret), actual=Buffer.from(supplied);
  if(secret.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response("Unauthorized",{status:401});
  if(!instagramConfigured())return Response.json({error:"Meta discovery unavailable"},{status:503});
  const shop=new URL(request.url).searchParams.get("shop")||"";
  if(!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop))return Response.json({error:"Provide a valid installed shop"},{status:400});
  if(!await db.session.findFirst({where:{shop,isOnline:false},select:{id:true}}))return Response.json({error:"Shop not installed"},{status:404});
  const {admin}=await unauthenticated.admin(shop);
  const sources=await listSources(admin);
  const results=[];
  for(const source of sources.nodes){
    const username=getField(source,"username");
    try{results.push({username,...await syncInstagram(admin,username)});}catch{results.push({username,error:"Sync failed"});}
  }
  return Response.json({results,hasMore:sources.pageInfo.hasNextPage});
}
