
import assert from "node:assert/strict";

const { generateSessionToken, hashSessionToken } =
  await import("../lib/session-token.js");




async function testSessionTokens() {
  try {
    

    const token = generateSessionToken();
    const secondToken = generateSessionToken();
    const hash = hashSessionToken(token);
    const secondHash = hashSessionToken(secondToken);

    console.log("✓ Token generation passed");
    console.log("Hashed token:", hash);

    assert.strictEqual(typeof token, "string", "Token should be a string");
    assert.strictEqual(token.length, 64, "Token should be 64 characters long");
    assert.strictEqual(typeof hash, "string", "Hash should be a string");
    assert.strictEqual(hash.length, 64, "Hash should be 64 characters long");
    assert.notStrictEqual(token, hash, "Token and hash should not be the same");
    assert.notStrictEqual(token, secondToken , "Two tokens should not be deeply equal");
    assert.notStrictEqual(hash, secondHash, "Two hashes should not be deeply equal");
    assert.strictEqual(hashSessionToken(token), hash, "Hashing the same token should produce the same hash");

  } catch (error) {
    console.error("Session token test failed:", error);
    process.exitCode = 1;
  } 
}

await testSessionTokens();
