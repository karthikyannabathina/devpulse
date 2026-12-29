import app from "./app.js";
import { env } from "./config/env.js";
import "dotenv/config";

app.listen(env.port, () => {
  console.log(
    `[devpulse-api] Running in ${env.nodeEnv} mode on http://localhost:${env.port}`
  );
});