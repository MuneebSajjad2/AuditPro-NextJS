
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

// Load .env.local
loadEnvConfig(process.cwd());

// Import database modules AFTER loading environment variables
const { default: dbConnect } = await import("../lib/mongodb.js");
const { default: Department } = await import("../models/Department.js");
const { default: mongoose } = await import("mongoose");

async function seedDatabase() {
  try {
    await dbConnect();

    const department = await Department.findOneAndUpdate(
      { code: "IA" },
      {
        $setOnInsert: {
          name: "Internal Audit",
          code: "IA",
          description: "Internal Audit Department",
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    console.log("Department ready:", department);

  } catch (error) {
    console.error("Seeding failed:", error);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}

await seedDatabase();


