export const UGC_MAX_BYTES=25*1024*1024;
export function validateUploadInput(name,type,size){
  if(typeof name!=="string"||!name.trim()||name.length>180||/[\u0000-\u001f\u007f]/.test(name)||!["video/mp4","video/quicktime","video/webm"].includes(type)||!Number.isSafeInteger(size)||size<1||size>UGC_MAX_BYTES)throw new Error("Choose an MP4, MOV or WebM video up to 25 MB.");
}
export function validStagedTarget(value){
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="storage.googleapis.com"||u.hostname.endsWith(".storage.googleapis.com"));}catch{return false;}
}
