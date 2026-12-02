const { spawn } = require("node:child_process");
const { access, mkdir, readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
const readline = require("node:readline/promises");
const { Writable } = require("node:stream");

const hostedUrl = "https://food-ordering-system-one-beige.vercel.app";
const evidence = path.join("tests", "evidence", "automated");
const savedReport = path.join(evidence, "TC-19-local-report", "index.html");
const jmeter = "D:\\Tools\\apache-jmeter-5.6.3\\bin\\jmeter.bat";
const javaHome = "D:\\Tools\\temurin-21-extracted\\PFiles64\\Eclipse Adoptium\\jdk-21.0.13.10002-hotspot";

let hideInput = false;
const output = new Writable({
  write(chunk, encoding, callback) {
    if (hideInput) callback();
    else process.stdout.write(chunk, encoding, callback);
  },
});
const prompt = readline.createInterface({
  input: process.stdin,
  output,
  terminal: Boolean(process.stdin.isTTY),
  historySize: 0,
});

function run(command, args, env, onOutput = (chunk) => process.stdout.write(chunk)) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    child.stdout.on("data", onOutput);
    child.stderr.on("data", onOutput);
    child.on("error", reject);
    child.on("close", resolve);
  });
}

async function openReport(file) {
  const report = path.resolve(file);
  await access(report);
  const code = await run("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-Command", "Invoke-Item -LiteralPath $env:FOODORDER_REPORT -ErrorAction Stop",
  ], { ...process.env, FOODORDER_REPORT: report });
  if (code !== 0) throw new Error("Open this report in File Explorer: " + report);
}

function runName(name) {
  const time = new Date().toISOString().replaceAll(":", "-");
  return path.join(evidence, `${name}-${time}`);
}

async function readPassword() {
  process.stdout.write("Customer password (typing is hidden): ");
  hideInput = true;
  try {
    return await prompt.question("");
  } finally {
    hideInput = false;
    console.log();
  }
}

async function runSelenium(testId) {
  const login = testId === "TC-18";
  const email = login ? (await prompt.question("Confirmed FoodOrder customer email: ")).trim() : "";
  const password = login && email ? await readPassword() : "";
  if (login && (!email || !password)) throw new Error("Enter both the email and password to run TC-18.");

  console.log("Watch the Chrome window. It closes a few seconds after the result.");
  const log = runName(testId) + ".txt";
  let transcript = "";
  const code = await run(process.execPath, [
    "tests/selenium.cjs", login ? "--login-only" : "--invalid-only", "--show",
  ], {
    ...process.env,
    CANTEEN_URL: hostedUrl,
    CANTEEN_BROWSER: "chrome",
    CANTEEN_TEST_EMAIL: email,
    CANTEEN_TEST_PASSWORD: password,
  }, (chunk) => {
    transcript += chunk.toString();
    process.stdout.write(chunk);
  });
  await writeFile(log, transcript);
  console.log("Result saved in " + log);
  if (code !== 0) throw new Error(testId + " did not pass. Read the message above.");
}

async function runLocalLoad() {
  await access(jmeter);
  await access(path.join(javaHome, "bin", "java.exe"));
  await access(path.join("dist", "index.html"));
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
  const runPath = runName("TC-19-local");
  const reportDir = runPath + "-report";

  try {
    const { port } = server.httpServer.address();
    console.log("Running 50 simulated users against the local FoodOrder preview. Please wait.");
    const code = await run("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-Command",
      "& $env:FOODORDER_JMETER -n -t tests/menu-load.jmx -l $env:FOODORDER_JTL -j $env:FOODORDER_JMETER_LOG" +
      " -e -o $env:FOODORDER_REPORT \"-Jport=$env:FOODORDER_PORT\" '-Jhost=127.0.0.1'" +
      " '-Jprotocol=http' '-Jusers=50' '-Jloops=10' '-Jmax_ms=3000'; exit $LASTEXITCODE",
    ], {
      ...process.env,
      JAVA_HOME: javaHome,
      PATH: path.join(javaHome, "bin") + path.delimiter + process.env.PATH,
      FOODORDER_JMETER: jmeter,
      FOODORDER_JTL: runPath + ".jtl",
      FOODORDER_JMETER_LOG: runPath + ".log",
      FOODORDER_REPORT: reportDir,
      FOODORDER_PORT: String(port),
    });
    if (code !== 0) throw new Error("JMeter could not finish. Check " + runPath + ".log");

    const stats = JSON.parse(await readFile(path.join(reportDir, "statistics.json"), "utf8"))["GET /menu"];
    if (!stats) throw new Error("JMeter did not report any menu samples.");
    console.log(`Local result: ${stats.sampleCount} requests, ${Math.round(stats.meanResTime)} ms average, ${stats.errorPct}% errors.`);
    await openReport(path.join(reportDir, "index.html"));
  } finally {
    await server.close();
  }
}

async function main() {
  await mkdir(evidence, { recursive: true });
  console.log("FoodOrder automated test demo");

  while (true) {
    console.log([
      "",
      "1  Run TC-17 in Chrome (invalid registration email)",
      "2  Run TC-18 in Chrome (customer login)",
      "3  Open the saved 50-user JMeter report",
      "4  Run the 50-user JMeter test again locally",
      "0  Exit",
    ].join("\n"));
    const choice = (await prompt.question("Type a number and press Enter: ")).trim();
    try {
      if (choice === "0") return;
      if (choice === "1") await runSelenium("TC-17");
      else if (choice === "2") await runSelenium("TC-18");
      else if (choice === "3") await openReport(savedReport);
      else if (choice === "4") await runLocalLoad();
      else console.log("Choose 0, 1, 2, 3, or 4.");
    } catch (error) {
      console.error(error.message);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prompt.close());
