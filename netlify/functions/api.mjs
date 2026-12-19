import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
const COOKIE="owl_eagle_admin", DAY=86400000;
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json","cache-control":"no-store",...headers}});
const env=k=>{if(!process.env[k])throw Error(`${k} is not configured in Netlify environment variables.`);return process.env[k]};
const sign=x=>crypto.createHmac("sha256",env("SESSION_SECRET")).update(x).digest("base64url");
function token(req){return (req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||""}
function authorized(req){try{let [p,s]=token(req).split("."),expected=sign(p);if(!p||!s||s.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(s),Buffer.from(expected)))return false;return JSON.parse(Buffer.from(p,"base64url").toString()).exp>Date.now()}catch{return false}}
const clear=`${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
function session(){let p=Buffer.from(JSON.stringify({exp:Date.now()+DAY})).toString("base64url");return `${COOKIE}=${p}.${sign(p)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`}
const clean=(v,n=250)=>typeof v==="string"?v.trim().slice(0,n):"";
const arr=v=>Array.isArray(v)?v.map(x=>clean(x)).filter(Boolean).slice(0,100):[];
function validate(b){let categories=["Main Dishes","Vegetarian Mains","Desserts","Goûter","Drinks"],title=clean(b.title,100),category=clean(b.category,40),ingredients=arr(b.ingredients),steps=arr(b.steps),photo=typeof b.photo==="string"&&b.photo.startsWith("data:image/")?b.photo:"";if(!title||!categories.includes(category)||!ingredients.length||!steps.length)throw Error("Add a title, valid category, ingredients and instructions.");if(photo.length>3000000)throw Error("Photo is too large; please use an image under 2 MB.");return {title,category,description:clean(b.description,300),ingredients,steps,keywords:arr(b.keywords),photo}}
async function all(store){return await store.get("recipes",{type:"json"})||[]}
export default async req=>{const store=getStore("owl-eagle-cooks");let path=new URL(req.url).pathname.replace(/^\/\.netlify\/functions\/api\/?/,"").replace(/^\/api\/?/,""),method=req.method;try{
 if(path==="recipes"&&method==="GET")return json({recipes:await all(store)});
 if(path==="login"&&method==="POST"){let b=await req.json(),a=Buffer.from(String(b.password||"")),e=Buffer.from(env("ADMIN_PASSWORD"));if(a.length!==e.length||!crypto.timingSafeEqual(a,e))return json({error:"Password does not match. Please try again."},401);return json({ok:true},200,{"set-cookie":session()})}
 if(path==="logout"&&method==="POST")return json({ok:true},200,{"set-cookie":clear});
 if(!authorized(req))return json({error:"Admin access required. Please unlock the kitchen first."},401);
 if(path==="recipes"&&method==="POST"){let item={id:crypto.randomUUID(),...validate(await req.json()),createdAt:new Date().toISOString()},items=await all(store);items.unshift(item);await store.setJSON("recipes",items);return json({recipe:item},201)}
 let m=path.match(/^recipes\/([^/]+)$/);if(m){let id=decodeURIComponent(m[1]),items=await all(store),i=items.findIndex(x=>x.id===id);if(i<0)return json({error:"Recipe not found."},404);if(method==="PUT"){items[i]={...items[i],...validate(await req.json()),updatedAt:new Date().toISOString()};await store.setJSON("recipes",items);return json({recipe:items[i]})}if(method==="DELETE"){items.splice(i,1);await store.setJSON("recipes",items);return json({ok:true})}}
 return json({error:"Not found."},404)
 }catch(e){return json({error:e.message||"Server error."},500)}};
