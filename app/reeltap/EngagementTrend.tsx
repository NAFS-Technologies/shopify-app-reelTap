type Point={label:string;value:number};
export default function EngagementTrend({points}:{points:Point[]}){
 const peak=Math.max(1,...points.map(p=>p.value)),w=560,h=148;
 const coords=points.map((p,i)=>[24+i*(w-48)/Math.max(1,points.length-1),h-20-(h-42)*p.value/peak]);
 return <div className="rt-trend"><svg viewBox={"0 0 "+w+" "+h} role="img" aria-label={"Player opens by period: "+points.map(p=>p.label+" "+p.value).join(", ")}>{[0,1,2,3].map(i=><line key={i} x1="24" x2={w-24} y1={22+i*(h-42)/3} y2={22+i*(h-42)/3} stroke="#e1e3e5"/>)}<polyline points={coords.map(p=>p.join(",")).join(" ")} fill="none" stroke="#008060" strokeWidth="2.5" strokeLinejoin="round"/>{coords.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.5" fill="#008060"/>)}</svg><div className="rt-trend-labels">{points.map(p=><span key={p.label}>{p.label}</span>)}</div><details className="rt-disclosure"><summary>View values</summary><dl className="rt-values">{points.map(p=><div key={p.label}><dt>{p.label}</dt><dd>{p.value.toLocaleString()}</dd></div>)}</dl></details></div>;
}
