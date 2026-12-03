import {build} from "vite";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("./admin-fixture",import.meta.url));
await build({root,configFile:false,base:"./",build:{outDir:"/tmp/reeltap-admin-fixture",emptyOutDir:true}});
