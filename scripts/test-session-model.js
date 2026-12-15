import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const { default: dbConnect } = await import("../lib/mongodb.js");
const { default: Session } = await import("../models/Session.js");

async function testSessionModel() {
  try {
    await dbConnect();

    // Ensure indexes are created
    await Session.init();

    const indexes = await Session.collection.indexes();

    console.log("Session indexes:", indexes);

    console.log("Token hash excluded by default:",
      Session.schema.path("tokenHash").options.select === false
    );

    console.log("Session model test passed!");
  } catch (error) {
    console.error("Session model test failed:", error);
    process.exitCode = 1;
  } finally {
    await Session.db.close();
  }
}

await testSessionModel();

