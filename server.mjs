import {join} from "node:path";
import compression from "compression";
import express from "express";
import {createRequestHandler} from "@react-router/express";
import * as build from "./build/server/index.js";

const app = express();
const appOrigin = new URL(process.env.SHOPIFY_APP_URL).origin;

app.disable("x-powered-by");
app.use((request, _response, next) => {
  const origin = request.get("origin");
  // OpenLiteSpeed can forward the same Origin twice. Keep conflicting values
  // intact so React Router still rejects those requests.
  if (origin?.includes(",") && origin.split(",").every(value => value.trim() === appOrigin)) {
    request.headers.origin = appOrigin;
  }
  next();
});
app.use(compression());
app.use(join(build.publicPath, "assets"), express.static(join(build.assetsBuildDirectory, "assets"), {
  immutable: true,
  maxAge: "1y",
}));
app.use(build.publicPath, express.static(build.assetsBuildDirectory));
app.use(express.static("public", {maxAge: "1h"}));
app.all("*", createRequestHandler({build}));

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, process.env.HOST || "0.0.0.0", () => {
  console.log(`ReelTap listening on port ${port}`);
});
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => server.close(console.error));
}
