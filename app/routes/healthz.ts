import db from "../db.server";
export async function loader(){
  try{
    if(!process.env.SHOPIFY_API_KEY||!process.env.SHOPIFY_API_SECRET||!process.env.SHOPIFY_APP_URL)return new Response("unconfigured",{status:503,headers:{"Cache-Control":"no-store"}});
    await db.$queryRaw`SELECT 1`;
    await db.session.count();
    const revision=process.env.REELTAP_BUILD_SHA||"";
    const headers:Record<string,string>={"Cache-Control":"no-store"};
    if(/^[a-f0-9]{40}$/.test(revision))headers["X-ReelTap-Revision"]=revision;
    return new Response("ok",{headers});
  }catch{return new Response("unavailable",{status:503,headers:{"Cache-Control":"no-store"}});}
}
