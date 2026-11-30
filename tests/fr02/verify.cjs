const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { setTimeout: wait } = require("node:timers/promises");

const lockMessage = "Account locked. Try again in 15 minutes.";

async function verify() {
  const { apiUrl, apiKey, mode } = JSON.parse(readFileSync(0, "utf8"));
  const origin = new URL(apiUrl).origin;
  assert.ok(
    ["http://127.0.0.1:55421", "http://localhost:55421"].includes(origin),
    "FR-02 tests must target the isolated local Supabase API on port 55421.",
  );
  assert.ok(apiKey, "A local public API key is required.");

  async function authRequest(path, credentials) {
    const response = await fetch(origin + "/auth/v1/" + path, {
      method: "POST",
      headers: { apikey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
      signal: AbortSignal.timeout(15000),
    });
    const body = await response.json();
    return {
      status: response.status,
      code: body.error_code ?? body.code,
      message: body.msg ?? body.message ?? body.error_description,
      authenticated: Boolean(body.access_token),
    };
  }

  const email = "fr02-" + randomUUID().slice(0, 12) + "@example.test";
  const password = randomUUID() + "-Aa1!";
  const wrongPassword = randomUUID() + "-Bb2!";
  const login = (candidate) => authRequest("token?grant_type=password", { email, password: candidate });
  const signup = await authRequest("signup", { email, password });
  assert.ok(signup.authenticated, "Local signup must issue a session. " + JSON.stringify(signup));

  function reject(result, locked) {
    assert.equal(result.status, 400, JSON.stringify(result));
    assert.equal(result.code, "invalid_credentials", JSON.stringify(result));
    assert.equal(result.authenticated, false, JSON.stringify(result));
    if (locked) assert.equal(result.message, lockMessage);
    else assert.notEqual(result.message, lockMessage);
  }

  reject(await login(wrongPassword), false);
  reject(await login(wrongPassword), false);
  assert.ok((await login(password)).authenticated, "Correct login before the third failure must succeed.");
  console.log("PASS: successful login resets the consecutive-failure counter");

  reject(await login(wrongPassword), false);
  reject(await login(wrongPassword), false);
  reject(await login(wrongPassword), true);
  const lockedAt = Date.now();
  console.log("PASS: third consecutive failure locks the account at " + new Date(lockedAt).toISOString());
  reject(await login(password), true);
  console.log("PASS: the server rejects the correct password during the lockout");

  if (mode === "quick") {
    console.log("PARTIAL: expiry was not checked. Run without -Quick for the full result.");
    return;
  }

  const recoveryAt = lockedAt + 15 * 60 * 1000 + 1000;
  console.log("Checking automatic recovery after " + new Date(recoveryAt).toISOString());
  while (Date.now() < recoveryAt) {
    await wait(Math.min(60000, Math.max(0, recoveryAt - Date.now())));
  }
  assert.ok((await login(password)).authenticated, "Correct password must work after the lock expires.");
  console.log("PASS: local FR-02 lockout expired and authentication succeeded at " + new Date().toISOString());
}

verify().catch((error) => {
  console.error("FAIL: " + error.message);
  process.exitCode = 1;
});
