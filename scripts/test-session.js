
import {createSession} from "../lib/session.js";




async function testCreateSession() {
  try {
    const userId = "64b7f8e2f1c2a3b4d5e6f7g8"; // Example user ID
    const sessionData = await createSession(userId);
    console.log("Session created:", sessionData);
  } catch (error) {
    console.error("Error creating session:", error);
  }
}

testCreateSession();
