import { cpSync, readFileSync, writeFileSync } from "node:fs";

const backend = new URL(process.env.ODOO_ORIGIN);
if (backend.protocol !== "https:" || backend.href !== backend.origin + "/") {
  throw new Error("Set ODOO_ORIGIN to the HTTPS origin of the dedicated ParkPilot server.");
}

const output = ".vercel/output";
cpSync("parkpilot/static", output + "/static/parkpilot/static", { recursive: true });
// Serve the public landing page without waiting for the Odoo host.
// The availability response supplies the visitor's session-specific CSRF token.
const template = readFileSync("parkpilot/site.xml", "utf8");
const page = template.match(/<html lang="en">[\s\S]*?<\/html>/)?.[0];
if (!page || !page.includes('name="csrf"')) throw Error("Missing ParkPilot page");
const html = page
  .replace('t-att-content="request.csrf_token()"', 'content=""')
  .replace(/<script ([^>]+)\/>/g, "<script $1></script>");
if (html.includes("t-att-") || html.includes("request.")) throw Error("Unexpected dynamic content");
writeFileSync(output + "/static/index.html", "<!doctype html>\n" + html);

writeFileSync(output + "/config.json", JSON.stringify({
  version: 3,
  routes: [
    { handle: "filesystem" },
    { src: "^/(?:park)?$", dest: "/index.html" },
    { src: "^/park/$", status: 307, headers: { Location: "/park" } },
    { src: "^/((?:park|my|pp|web|auth_oauth)(?:/.*)?)$", dest: backend.origin + "/$1",
      headers: { "Cache-Control": "private, no-store" } }
  ]
}, null, 2));
