export function submissionName(value){const name=String(value||"").trim().replace(/\s+/g," ");if(!name||name.length>100||/[\u0000-\u001f\u007f]/.test(name))throw new Error("Enter a creator name of 1–100 characters.");return name;}
export function validSubmissionToken(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{43}$/.test(value);}
export function eligibleLink(link,now=Date.now()){return Boolean(link&&!link.revoked&&new Date(link.expiresAt).getTime()>now&&link.count<200);}
