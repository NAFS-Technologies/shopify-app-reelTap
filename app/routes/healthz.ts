import db from "../db.server";
export async function loader(){
  try{
    if(!process.env.SHOPIFY_API_KEY||!process.env.SHOPIFY_API_SECRET||!process.env.SHOPIFY_APP_URL)return new Response("unconfigured",{status:503,headers:{"Cache-Control":"no-store"}});
    await db.$queryRaw`SELECT 1`;
    await db.session.count();
    return new Response("ok",{headers:{"Cache-Control":"no-store"}});
  }catch{return new Response("unavailable",{status:503,headers:{"Cache-Control":"no-store"}});}
}
