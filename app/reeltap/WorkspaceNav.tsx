import {NavLink} from "react-router";
const groups={
 videos:[["Library","/app/videos"],["Playlists","/app/playlists"],["Schedule","/app/campaigns"],["Submissions","/app/creators"],["Coverage","/app/coverage"]],
 analytics:[["Overview","/app/analytics"],["Reports & inbox","/app/reports"]],
 settings:[["General","/app/settings"],["Connections","/app/integrations"],["System health","/app/health"],["Privacy","/app/privacy"],["Setup","/app/onboarding"],["Help","/app/help"]]
};
export default function WorkspaceNav({area}:{area:keyof typeof groups}){
 return <nav className="rt-workspace-nav" aria-label={area+" navigation"}>{groups[area].map(([label,to])=><NavLink key={to} end to={to}>{label}</NavLink>)}</nav>;
}
