import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { assertProductionSecrets, env } from "./config/env.js";
import { ACCOUNT_STATUS, User } from "./models/User.model.js";

async function startServer() {
  assertProductionSecrets();

  try {
    await connectDatabase();
    console.log("[smart-health-triage-backend] MongoDB connected successfully.");

    const healed = await User.updateMany(
      { $or: [{ accountStatus: ACCOUNT_STATUS.PENDING_VERIFICATION }, { emailVerified: false }] },
      { $set: { accountStatus: ACCOUNT_STATUS.ACTIVE, emailVerified: true } }
    );
    if (healed.modifiedCount > 0) {
      console.log(`[smart-health-triage-backend] Activated ${healed.modifiedCount} legacy pending user(s).`);
    }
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
