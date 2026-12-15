if (
  !process.env.TEST_DB?.startsWith(
    "jdbc:mysql://localhost:33318/expense_sharing?",
  )
)
  throw Error("Use ../scripts/verify.ps1 for an isolated MySQL test run.");
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { preview } from "vite";
const secret = randomBytes(32).toString("hex");
const proxy = {};
for (const [name, port, path] of [
  ["auth", 18181, "auth"],
  ["ledger", 18182, "items"],
]) {
  const base = "http://127.0.0.1:" + port;
  const child = spawn(
    process.env.JAVA_HOME ? process.env.JAVA_HOME + "/bin/java" : "java",
    [
      "-Xmx192m",
      "-jar",
      "../backend/target/ledger-1.jar",
      "--service=" + name,
      "--server.port=" + port,
      "--spring.datasource.url=" + process.env.TEST_DB,
    ],
    { env: { ...process.env, JWT_SECRET: secret }, stdio: "inherit" },
  );
  process.on("exit", () => child.kill());
  child.on("exit", () => process.exit(1));
  for (let i = 0; i < 120; i++) {
    if (
      await fetch(base + "/health")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((r) => setTimeout(r, 500));
  }
  if(name==="ledger")proxy["/api/groups"]=base;
  proxy["/api/" + path] = base;
}
await preview({
  configFile: false,
  preview: { port: 4173, strictPort: true, host: "127.0.0.1", proxy },
});
