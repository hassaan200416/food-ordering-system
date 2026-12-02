const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");
const edge = require("selenium-webdriver/edge");

const base = process.env.CANTEEN_URL || "http://localhost:4173";
const browser = process.env.CANTEEN_BROWSER || "chrome";
const invalidOnly = process.argv.includes("--invalid-only");
const loginOnly = process.argv.includes("--login-only");
const showBrowser = process.argv.includes("--show");

async function demoPause(milliseconds) {
  if (showBrowser) await delay(milliseconds);
}

async function checkRegistration(driver) {
  await driver.get(base + "/register");
  await driver.findElement(By.id("fullName")).sendKeys("Test Customer");
  await driver.findElement(By.id("email")).sendKeys("notanemail");
  await driver.findElement(By.id("phone")).sendKeys("03001234567");
  await driver.findElement(By.id("password")).sendKeys("Test-Password-1234");
  await demoPause(1500);
  await driver.findElement(By.css("button[type=submit]")).click();
  const inlineError = await driver.wait(until.elementLocated(By.id("email-error")), 5000);
  assert.equal(await inlineError.getText(), "Please enter a valid email address.");
  assert.equal(new URL(await driver.getCurrentUrl()).pathname, "/register");
  console.log("PASS TC-17 registration email validation");
  await demoPause(7500);
}

async function checkLogin(driver) {
  const { CANTEEN_TEST_EMAIL: email, CANTEEN_TEST_PASSWORD: password } = process.env;
  assert.ok(email && password, "Enter the email and password for a confirmed customer account.");
  await driver.get(base + "/login");
  await driver.findElement(By.id("login-email")).sendKeys(email);
  await driver.findElement(By.id("login-password")).sendKeys(password);
  await demoPause(1500);
  await driver.findElement(By.css("button[type=submit]")).click();
  await driver.wait(async () => {
    if (new URL(await driver.getCurrentUrl()).pathname === "/dashboard") return true;
    const [loginError] = await driver.findElements(By.css("form [role=alert]"));
    if (loginError) throw new Error(await loginError.getText());
    return false;
  }, 15000, "Expected to reach the Customer Dashboard after sign-in.");
  const dashboard = By.xpath("//h1[normalize-space()='Customer Dashboard']");
  const heading = await driver.wait(until.elementLocated(dashboard), 5000);
  await driver.wait(until.elementIsVisible(heading), 5000);
  console.log("PASS TC-18 customer login");
  await demoPause(7500);
}

async function checkEmptyCart(driver) {
  await driver.get(base + "/cart");
  const placeOrder = await driver.wait(
    until.elementLocated(By.xpath("//button[normalize-space()='Place Order']")),
    5000,
  );
  const emptyCartAlert = By.xpath(
    "//*[@role='alert' and normalize-space()='Your cart is empty. Please add items before placing an order.']",
  );
  assert.equal((await driver.findElements(emptyCartAlert)).length, 0);
  await placeOrder.click();
  await driver.wait(until.elementLocated(emptyCartAlert), 5000);
  assert.equal(new URL(await driver.getCurrentUrl()).pathname, "/cart");
  console.log("PASS TC-11 empty-cart checkout validation (repeat check)");
}

async function run() {
  const builder = new Builder().forBrowser(browser);
  const browserMode = showBrowser ? "--start-maximized" : "--headless=new";
  if (browser === "chrome") builder.setChromeOptions(new chrome.Options().addArguments(browserMode));
  if (browser === "MicrosoftEdge") builder.setEdgeOptions(new edge.Options().addArguments(browserMode));
  const driver = await builder.build();
  try {
    if (!loginOnly) await checkRegistration(driver);
    if (!invalidOnly) await checkLogin(driver);
    if (!invalidOnly && !loginOnly) await checkEmptyCart(driver);
  } catch (error) {
    console.error(error.message);
    await demoPause(7500);
    process.exitCode = 1;
  } finally {
    await driver.quit();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
