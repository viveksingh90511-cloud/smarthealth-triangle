import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { assertProductionSecrets, env } from "./config/env.js";

async function startServer() {
  assertProductionSecrets();

  try {
    await connectDatabase();
    console.log("[smart-health-triage-backend] MongoDB connected successfully.");
  } catch (err) {
    console.error(`[smart-health-triage-backend] MongoDB connection failed: ${err.message}`);
    if (env.isProduction) {
      process.exit(1);
    }
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(
      `[smart-health-triage-backend] listening on http://localhost:${env.port} (${env.nodeEnv} mode)`
    );
  });
}

startServer();
