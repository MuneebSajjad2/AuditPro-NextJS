import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

// Load environment variables first
loadEnvConfig(process.cwd());

// Import modules after environment loading
const { default: dbConnect } = await import("../lib/mongodb.js");
const { default: Department } = await import("../models/Department.js");
const { default: User } = await import("../models/User.js");
const { default: mongoose } = await import("mongoose");

const runId = Date.now().toString();
const testEmail = (role) => `${role.toLowerCase()}-${runId}@auditpro.test`;

const createdUserIds = [];
const createdDepartmentIds = [];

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

async function expectSuccess(name, operation) {
  try {
    await operation();
    report(name, true, "Operation succeeded as expected");
  } catch (error) {
    report(name, false, `Unexpected error: ${error.message}`);
  }
}

async function expectFailure(name, operation) {
  try {
    await operation();

    report(name, false, "Operation unexpectedly succeeded");
  } catch (error) {
    const isValidationError = error instanceof mongoose.Error.ValidationError;

    const isDuplicateKeyError = error.code === 11000;

    if (isValidationError || isDuplicateKeyError) {
      report(name, true, error.message);
    } else {
      report(name, false, `Unexpected error: ${error.message}`);
    }
  }
}

async function runTests() {
  try {
    await dbConnect();

    // Ensure MongoDB indexes exist, including unique email
    await Department.init();
    await User.init();

    console.log("\n===== AUDITPRO USER MODEL TESTS =====\n");

    // 1. Find existing Internal Audit department
    const ia = await Department.findOne({ code: "IA" });

    if (!ia) {
      throw new Error("Internal Audit department (IA) not found.");
    }

    // 2. Create temporary test departments
    const finance = await Department.create({
      name: `Test Finance ${runId}`,
      code: `TF${runId}`,
      description: "Temporary testing department",
    });

    createdDepartmentIds.push(finance._id);

    const production = await Department.create({
      name: `Test Production ${runId}`,
      code: `TP${runId}`,
      description: "Temporary testing department",
    });

    createdDepartmentIds.push(production._id);

    console.log("Test departments ready.\n");

    // Helper for creating users
    async function createUser(data) {
      const user = new User(data);
      await user.save();
      createdUserIds.push(user._id);
      return user;
    }

    // 3. Test all five valid roles

    const superAdmin = await createUser({
      name: "Test Super Admin",
      email: testEmail("super-admin"),
      password: "TestPassword123",
      role: "SUPER_ADMIN",
    });

    report("Create SUPER_ADMIN without department", !superAdmin.department);

    const auditHead = await createUser({
      name: "Test Audit Head",
      email: testEmail("audit-head"),
      password: "TestPassword123",
      role: "AUDIT_HEAD",
    });

    report("Create AUDIT_HEAD without department", !auditHead.department);

    const auditor = await createUser({
      name: "Test Auditor",
      email: testEmail("auditor"),
      password: "TestPassword123",
      role: "AUDITOR",
      department: ia._id,
      assignedDepartments: [finance._id, production._id],
    });

    report(
      "Create AUDITOR with multiple assignments",
      auditor.assignedDepartments.length === 2,
    );

    const departmentHead = await createUser({
      name: "Test Department Head",
      email: testEmail("department-head"),
      password: "TestPassword123",
      role: "DEPARTMENT_HEAD",
      department: production._id,
    });

    await expectSuccess("Create DEPARTMENT_HEAD with department", async () => {
      await createUser({
        name: "Valid Department Head",
        email: testEmail("valid-head"),
        password: "TestPassword123",
        role: "DEPARTMENT_HEAD",
        department: production._id,
      });
    });

    const actionOwner = await createUser({
      name: "Test Action Owner",
      email: testEmail("action-owner"),
      password: "TestPassword123",
      role: "ACTION_OWNER",
      department: finance._id,
    });

    await expectSuccess("Create ACTION_OWNER with department", async () => {
      await createUser({
        name: "Valid Action Owner",
        email: testEmail("valid-owner"),
        password: "TestPassword123",
        role: "ACTION_OWNER",
        department: finance._id,
      });
    });

    // 4. Test invalid roles and department rules

    await expectFailure("Reject invalid role", async () => {
      await new User({
        name: "Invalid Role",
        email: testEmail("invalid-role"),
        password: "TestPassword123",
        role: "MANAGER",
      }).validate();
    });

    await expectFailure("Reject Auditor without department", async () => {
      await new User({
        name: "Missing Department Auditor",
        email: testEmail("missing-auditor"),
        password: "TestPassword123",
        role: "AUDITOR",
      }).validate();
    });

    await expectFailure(
      "Reject Department Head without department",
      async () => {
        await new User({
          name: "Missing Department Head",
          email: testEmail("missing-head"),
          password: "TestPassword123",
          role: "DEPARTMENT_HEAD",
        }).validate();
      },
    );
    await expectFailure(
      "Reject Auditor assigning home department as additional department",
      async () => {
        await new User({
          name: "Invalid IA Assignment Auditor",
          email: testEmail("invalid-ia-assignment"),
          password: "TestPassword123",
          role: "AUDITOR",
          department: ia._id,
          assignedDepartments: [ia._id], // <-- Includes IA, so validator returns false
        }).validate();
      }
    );

    await expectFailure("Reject Super Admin with home department", async () => {
      await new User({
        name: "Invalid Super Admin",
        email: testEmail("invalid-admin"),
        password: "TestPassword123",
        role: "SUPER_ADMIN",
        department: ia._id,
      }).validate();
    });

    await expectFailure("Reject non-Auditor assignments", async () => {
      await new User({
        name: "Invalid Department Head",
        email: testEmail("invalid-assignment"),
        password: "TestPassword123",
        role: "DEPARTMENT_HEAD",
        department: finance._id,
        assignedDepartments: [production._id],
      }).validate();
    });

    await expectFailure("Reject duplicate Auditor assignments", async () => {
      await new User({
        name: "Duplicate Assignment Auditor",
        email: testEmail("duplicate-assignment"),
        password: "TestPassword123",
        role: "AUDITOR",
        department: ia._id,
        assignedDepartments: [finance._id, finance._id],
      }).validate();
    });

    // 01 DEC 2026 Start:
    await expectFailure(
      "Reject Auditor assigned to IA department",

      async () => {
        await new User({
          name: "Invalid IA Assignment Auditor",
          email: testEmail("invalid-ia-assignment"),
          password: "TestPassword123",
          role: "AUDITOR",
          department: ia._id,
          assignedDepartments: [finance._id, ia._id], // <-- Includes IA, so validator returns false
        }).validate();
      },
    );

    await expectFailure(
      "Reject Auditor assigned to non-existent department",
      async () => {
        const fakeDepartmentId = new mongoose.Types.ObjectId(); // <-- Generates a valid ID not in DB

        await new User({
          name: "Non-Existent Dept Auditor",
          email: testEmail("invalid-nonexistent-dept"),
          password: "TestPassword123",
          role: "AUDITOR",
          department: ia._id,
          assignedDepartments: [fakeDepartmentId], // <-- Department.findById returns null, so validator returns false
        }).validate();
      },
    );
    // 1 DEC 2026 End

    // 3 DEC 2026 Start: Test Auditor

    let validAuditor;

    await expectSuccess("Create Auditor with valid assignments", async () => {
      validAuditor = await createUser({
        name: "Valid Assignment Auditor",
        email: testEmail("valid-assignment"),
        password: "TestPassword123",
        role: "AUDITOR",
        department: ia._id,
        assignedDepartments: [finance._id, production._id],
      });
    });

    // Test 1: Home department
    report(
      "Auditor home department is IA",
      validAuditor.department.toString() === ia._id.toString(),
    );

    // Test 2: Number of assigned departments
    report(
      "Auditor has two assigned departments",
      validAuditor.assignedDepartments.length === 2,
    );

    // Test 3: Correct assigned departments
    const assignedDepartmentIds = validAuditor.assignedDepartments.map((id) =>
      id.toString(),
    );

    report(
      "Auditor has Finance and Production assignments",
      assignedDepartmentIds.includes(finance._id.toString()) &&
        assignedDepartmentIds.includes(production._id.toString()),
    );

    // 3 DEC 2026 End

    // 4 DEC 2026 Start

    // Reject Finance as home department for Auditor

    await expectFailure(
      "Reject Auditor with Finance as home department",
      async () => {
        await new User({
          name: "Invalid Finance Home Auditor",
          email: testEmail("finance-home-auditor"),
          password: "TestPassword123",
          role: "AUDITOR",
          department: finance._id, // <-- Invalid home department
          assignedDepartments: [production._id],
        }).validate();
      },
    );

    await expectFailure(
      "Reject Auditor with non-existent home department",
      async () => {
        const fakeDepartmentId = new mongoose.Types.ObjectId();

        await new User({
          name: "Invalid Home Department Auditor",
          email: testEmail("invalid-home-department"),
          password: "TestPassword123",
          role: "AUDITOR",
          department: fakeDepartmentId,
          assignedDepartments: [finance._id],
        }).validate();
      },
    );

    // report

    // 5. Test duplicate email
    await expectFailure("Reject duplicate email", async () => {
      await createUser({
        name: "Duplicate Email",
        email: superAdmin.email,
        password: "TestPassword123",
        role: "SUPER_ADMIN",
      });
    });

    // 6. Test password hashing
    const storedUser = await User.findById(auditor._id).select("+password");

    report("Password is hashed", storedUser.password !== "TestPassword123");

    report(
      "Password hash uses bcrypt",
      /^\$2[aby]\$/.test(storedUser.password),
    );

    // 7. Test password comparison
    const correctPassword = await storedUser.comparePassword("TestPassword123");

    const wrongPassword = await storedUser.comparePassword("WrongPassword123");

    report("Correct password comparison", correctPassword === true);
    report("Incorrect password comparison", wrongPassword === false);

    // 8. Test password hidden by default
    const normalUser = await User.findById(auditor._id);

    report(
      "Password hidden in normal query",
      normalUser.password === undefined,
    );

    // 9. Test department population
    const populatedAuditor = await User.findById(auditor._id)
      .populate("department")
      .populate("assignedDepartments");

    report(
      "Home department populated",
      populatedAuditor.department?.code === "IA",
    );

    report(
      "Assigned departments populated",
      populatedAuditor.assignedDepartments.length === 2 &&
        populatedAuditor.assignedDepartments.every((d) => d.name),
    );
  } catch (error) {
    console.error("\nTesting process encountered an error:", error);
    failed++;
  } finally {
    // Delete only records created by this test run
    try {
      if (createdUserIds.length) {
        await User.deleteMany({
          _id: { $in: createdUserIds },
        });
      }

      if (createdDepartmentIds.length) {
        await Department.deleteMany({
          _id: { $in: createdDepartmentIds },
        });
      }

      console.log("\nTemporary test records cleaned up.");
    } catch (cleanupError) {
      console.error("Cleanup failed:", cleanupError);
      failed++;
    }

    console.log("\n===== FINAL TEST REPORT =====");
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Total: ${passed + failed}`);

    await mongoose.disconnect();

    process.exitCode = failed > 0 ? 1 : 0;
  }
}

await runTests();
