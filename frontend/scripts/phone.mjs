// Optional short-lived preview for sample data on a trusted private Wi-Fi network.
import { networkInterfaces } from "node:os";
import { createInterface } from "node:readline/promises";
import { preview } from "vite";
const candidates = Object.entries(networkInterfaces()).flatMap(([name, ips]) =>
  ips
    .filter(
      (ip) =>
        ip.family === "IPv4" &&
        !ip.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.address),
    )
    .map((ip) => ({ name, host: ip.address })),
);
if (!candidates.length)
  throw Error("Connect the computer to a private Wi-Fi network first.");
console.log(
  "Demo only. This shares the built app and its API over HTTP. Use fictional data and a disposable password on trusted Wi-Fi. For private records use USB or HTTPS.",
);
candidates.forEach(({ name, host }, i) => console.log(i + 1, name, host));
const prompt = createInterface({
  input: process.stdin,
  output: process.stdout,
});
const selected = Number(
  await prompt.question(
    "Choose the Wi-Fi number to share, or press Enter to cancel: ",
  ),
);
prompt.close();
if (!Number.isInteger(selected) || !candidates[selected - 1]) process.exit(0);
const { host } = candidates[selected - 1];
await preview({ preview: { host, port: 5181, strictPort: true, cors: false } });
console.log(
  "Open http://" +
    host +
    ":5181/ in Android Chrome. Keep this window open. Ctrl+C stops sharing.",
);
