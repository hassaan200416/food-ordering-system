const assert = require("node:assert/strict");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");
const edge = require("selenium-webdriver/edge");

const base = process.env.CANTEEN_URL || "http://localhost:4173";
const browser = process.env.CANTEEN_BROWSER || "chrome";
const invalidOnly = process.argv.includes("--invalid-only");

async function run() {
  const builder = new Builder().forBrowser(browser);
  if (browser === "chrome") builder.setChromeOptions(new chrome.Options().addArguments("--headless=new"));
  if (browser === "MicrosoftEdge") builder.setEdgeOptions(new edge.Options().addArguments("--headless=new"));
  const driver = await builder.build();
  try {
    await driver.get(base + "/register");
    await driver.findElement(By.id("fullName")).sendKeys("Test Customer");
    await driver.findElement(By.id("email")).sendKeys("notanemail");
    await driver.findElement(By.id("phone")).sendKeys("03001234567");
    await driver.findElement(By.id("password")).sendKeys("Test-Password-1234");
    await driver.findElement(By.css("button[type=submit]")).click();
    const inlineError = await driver.wait(until.elementLocated(By.id("email-error")), 5000);
    assert.equal(await inlineError.getText(), "Please enter a valid email address.");
    assert.equal(new URL(await driver.getCurrentUrl()).pathname, "/register");
    console.log("PASS TC-18 registration email validation");

    if (invalidOnly) return;
    const { CANTEEN_TEST_EMAIL: email, CANTEEN_TEST_PASSWORD: password } = process.env;
    assert.ok(email && password, "Provide verified staging customer credentials in the environment.");
    await driver.get(base + "/login");
    await driver.findElement(By.id("login-email")).sendKeys(email);
    await driver.findElement(By.id("login-password")).sendKeys(password);
    await driver.findElement(By.css("button[type=submit]")).click();
    await driver.wait(until.urlIs(base + "/dashboard"), 15000);
    const heading = await driver.wait(until.elementLocated(By.css("h1")), 5000);
    assert.equal(await heading.getText(), "Customer Dashboard");
    console.log("PASS TC-19 customer login");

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
    console.log("PASS TC-11 empty-cart checkout validation");
  } finally {
    await driver.quit();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
