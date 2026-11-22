/**
 * Demo user seed script (DEVELOPMENT ONLY).
 * Creates verified demo Patient, Doctor, and Admin accounts in MongoDB for testing RBAC.
 * Run with: cd backend && npm run seed
 */
import bcrypt from "bcryptjs";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { ACCOUNT_STATUS, USER_ROLES, User } from "../models/User.model.js";

const DEMO_ACCOUNTS = [
  {
    name: "Aarav Sharma (Demo Patient)",
    email: "patient.demo@gmail.com",
    phone: "+919876500001",
    password: "Patient@123",
    role: USER_ROLES.PATIENT,
  },
  {
    name: "Dr. Meera Iyer (Demo Doctor)",
    email: "doctor.demo@gmail.com",
    phone: "+919876500002",
    password: "Doctor@123",
    role: USER_ROLES.DOCTOR,
  },
  {
    name: "Rohan Verma (Demo Admin)",
    email: "admin.demo@gmail.com",
    phone: "+919876500003",
    password: "Admin@123",
    role: USER_ROLES.ADMIN,
  },
];

async function runSeed() {
  if (env.isProduction) {
    throw new Error("Refusing to run demo seed script in production.");
  }

  await connectDatabase();

  for (const item of DEMO_ACCOUNTS) {
    const normalizedEmail = item.email.toLowerCase();
    const existing = await User.findOne({ normalizedEmail });
    if (existing) {
      console.log(`[seed] Skipped existing account: ${item.email} (${item.role})`);
      continue;
    }

    const passwordHash = await bcrypt.hash(item.password, env.bcryptSaltRounds);
    await User.create({
      name: item.name,
      email: item.email,
      normalizedEmail,
      phone: item.phone,
      normalizedPhone: item.phone,
      passwordHash,
      role: item.role,
      emailVerified: true,
      phoneVerified: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      termsAcceptedAt: new Date(),
    });
    console.log(`[seed] Created verified demo account: ${item.email} (${item.role})`);
  }

  await disconnectDatabase();
}

runSeed().catch((err) => {
  console.error("[seed] Failed:", err.message);
  process.exit(1);
});
