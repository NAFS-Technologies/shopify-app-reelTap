export function sampleTimes(duration,count=6){
  if(!Number.isFinite(duration)||duration<=0||duration>3600||!Number.isInteger(count)||count<1||count>6)throw new Error("Unsupported video duration.");
  return Array.from({length:count},(_,i)=>Math.min(duration*.96,duration*(i+1)/(count+1)));
}
export function coverScore(pixels,width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||pixels.length!==width*height*4)throw new Error("Invalid frame pixels.");
  const luminance=(i)=>pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;
  let sum=0,detail=0,clipped=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,l=luminance(i);sum+=l;
    if(l<12||l>243)clipped++;
    if(x)detail+=Math.abs(l-luminance(i-4));
    if(y)detail+=Math.abs(l-luminance(i-width*4));
  }
  const n=width*height,mean=sum/n;
  return detail/n-Math.abs(mean-127)*.2-clipped/n*30;
}
