export function csvCell(value){
  let s=String(value??"");
  if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function csvRows(rows){return rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";}
export function percentChange(current,prior){return prior>0?(current-prior)/prior*100:null;}
