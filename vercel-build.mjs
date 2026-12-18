import { cpSync, writeFileSync } from "node:fs";

const backend = new URL(process.env.ODOO_ORIGIN);
if (backend.protocol !== "https:" || backend.href !== backend.origin + "/") {
  throw new Error("Set ODOO_ORIGIN to the HTTPS origin of the dedicated ParkPilot server.");
}

const output = ".vercel/output";
cpSync("parkpilot/static", output + "/static/parkpilot/static", { recursive: true });
writeFileSync(output + "/config.json", JSON.stringify({
  version: 3,
  routes: [
    { handle: "filesystem" },
    { src: "^/$", status: 307, headers: { Location: "/park" } },
    { src: "^/((?:park|my|pp|web|auth_oauth)(?:/.*)?)$", dest: backend.origin + "/$1",
      headers: { "Cache-Control": "private, no-store" } }
  ]
}, null, 2));
