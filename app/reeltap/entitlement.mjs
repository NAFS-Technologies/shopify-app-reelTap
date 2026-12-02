// Separate configuration, verified absence, and provider failures. Only a
// confirmed active subscription may authorize a paid mutation.
export function subscriptionDecision(enforce,status){
  if(!enforce)return "allow";
  if(status==="active")return "allow";
  if(status==="none")return "select_plan";
  return "unavailable";
}
export function subscriptionMessage(decision){
  if(decision==="select_plan")return "Choose an active ReelTap plan in Settings before continuing.";
  if(decision==="unavailable")return "We could not verify your subscription. Try again later or contact support. Your existing storefront remains unchanged.";
  return "";
}
