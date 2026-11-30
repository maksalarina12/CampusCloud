import { localContext } from "./local-context.js";
const { app, store } = await localContext();
const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Invalid PORT");
const server = app.listen(port, "127.0.0.1", () =>
  console.log(
    `CampusCloud LOCAL API http://127.0.0.1:${port}/v1 — synthetic demo only`,
  ),
);
function close() {
  server.close(() => {
    store.close();
    process.exit(0);
  });
}
process.on("SIGINT", close);
process.on("SIGTERM", close);
