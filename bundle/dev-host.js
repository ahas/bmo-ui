import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";

// The screens as a browser test reaches them (`docs/boundary.md`, "The bundle build"): a bundle's dev app served
// by `nuxt dev` under the runtime the test runs on, its relay pointed wherever the variables say.

// How long the dev host is given to build and answer its first page.
const HOST_ANSWERS_MS = 600_000;
const ASK_EVERY_MS = 500;
// How much of what the dev host said is kept to quote when it fails.
const QUOTED_CHARS = 4_000;
const HOST = "localhost";

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", reject);
    server.listen(0, HOST, () => {
      const { port } = server.address();

      server.close(() => resolve(port));
    });
  });
}

// Ends a process's whole group and waits for its head to be gone.
async function ended(child, exited) {
  if (child.pid === undefined || exited()) return;

  const gone = new Promise((resolve) => child.once("exit", resolve));

  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    // The group is already gone.
  }

  await gone;
}

/**
 * Starts the dev app and waits until `screen` answers. `down` ends the dev host with every process it started,
 * then calls `stop`, which ends whatever stands in for the service.
 */
export async function devHost({ app, env, screen, base = "", stop, answersMs = HOST_ANSWERS_MS }) {
  const port = await freePort();
  const address = new URL("http://host.invalid");

  address.hostname = HOST;
  address.port = String(port);
  address.pathname = base;

  const page = new URL(address);

  page.pathname = `${base}${screen}`;

  const child = spawn(process.execPath, ["x", "nuxt", "dev", "--host", HOST, "--port", String(port)], {
    cwd: app,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  let said = "";
  let exited = false;
  const keep = (chunk) => {
    said = `${said}${chunk.toString()}`.slice(-QUOTED_CHARS);
  };

  child.stdout.on("data", keep);
  child.stderr.on("data", keep);
  child.once("exit", () => {
    exited = true;
  });

  const down = async () => {
    await ended(child, () => exited);
    await stop();
  };

  try {
    const deadline = Date.now() + answersMs;

    for (;;) {
      if (exited) throw new Error(`the dev host ended before it answered:\n${said}`);

      try {
        if ((await fetch(page)).ok) break;
      } catch {
        // Not listening yet.
      }

      if (Date.now() > deadline) throw new Error(`the dev host did not answer within ${answersMs} ms:\n${said}`);

      await pause(ASK_EVERY_MS);
    }

    // The root's own slash is left off, so a test writes each screen's path onto it.
    return { address: address.href.replace(/\/$/, ""), down };
  } catch (why) {
    await down();
    throw why;
  }
}
