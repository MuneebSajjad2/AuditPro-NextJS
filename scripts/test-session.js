import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const { default: dbConnect } = await import("../lib/mongodb.js");
const { default: Session } = await import("../models/Session.js");
const { default: User } = await import("../models/User.js");
const { hashSessionToken } = await import("../lib/session-token.js");
const { createSession } = await import("../lib/session.js");

const runId = Date.now().toString();
const testEmail = (role) => `${role.toLowerCase()}-${runId}@auditpro.test`;

let passed = 0;
let failed = 0;

function report(name, success, details = "") {
  if (success) {
    passed++;
    console.log(`✅ PASS: ${name}`);
  } else {
    failed++;
    console.log(`❌ FAIL: ${name}`, details);
  }
}

const createdUserIds = [];

await dbConnect();

async function createUser(data) {
  const user = new User(data);
  await user.save();
  createdUserIds.push(user._id);
  return user;
}

const superAdmin = await createUser({
  name: "Test Super Admin",
  email: testEmail("super-admin"),
  password: "TestPassword123",
  role: "SUPER_ADMIN",
});

async function testCreateSession() {
  try {
    const sessionData = await createSession(superAdmin._id);
    console.log("Session expiry:", sessionData.expiresAt);
    console.log("Session created:", sessionData);

    return sessionData;
  } catch (error) {
    console.error("Error creating session:", error);
  }
}

const sessionData = await testCreateSession();
// fetch all sessions for the created user and find super-admin session from id
const storedSession = await Session.findOne({ user: superAdmin._id }).select(
  "+tokenHash",
);

console.log("Super Admin Session:", storedSession);

// compare stored session token hash with the hash of the original token response with report function
const originalTokenHash = hashSessionToken(sessionData.sessionToken);
if (originalTokenHash === storedSession.tokenHash) {
  report(
    "Session Token Hash",
    true,
    "Stored session token hash matches the original token hash",
  );
} else {
  report(
    "Session Token Hash",
    false,
    "Stored session token hash does not match the original token hash",
  );
}

async function testExpiryDurationValidation() {
  const savedSession = await Session.findOne({ user: superAdmin._id }).select(
    "+expiresAt +createdAt",
  );
  if (!savedSession) {
    report(
      "Session Expiry Duration Validation",
      false,
      "No session found for the user",
    );
    return;
  }
  const sessionExpiryDuration = savedSession.expiresAt;
  const sessionCreationTime = savedSession.createdAt;
  const difference = sessionExpiryDuration - sessionCreationTime;
  const expectedDuration = 7 * 24 * 60 * 60 * 1000;
  const tolerance = 1000;
  console.log(difference);

  if (Math.abs(difference - expectedDuration) <= tolerance) {
    report(
      "Session Expiry Duration Validation",
      true,
      "Session expiry duration is 7 days",
    );
  } else {
    report(
      "Session Expiry Duration Validation",
      false,
      "Session expiry duration is not 7 days",
    );
  }
}

await testExpiryDurationValidation();
