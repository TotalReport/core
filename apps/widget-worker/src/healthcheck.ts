import * as http from "node:http";
import { workerHealthPort } from "./config.js";

const req = http.request(
  {
    host: "127.0.0.1",
    port: workerHealthPort(),
    path: "/healthcheck",
    timeout: 1_000,
  },
  (res) => {
    process.exit(res.statusCode === 200 ? 0 : 1);
  },
);

req.on("error", () => {
  process.exit(1);
});

req.end();
