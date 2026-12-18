export const loginPage = location.pathname === "/park/login";
const next = new URLSearchParams(location.search).get("next");
// Only return to a local ParkPilot route.
export const destination =
  /^\/(?:my\/)?park(?:\/[a-zA-Z0-9_-]+)*$/.test(next) && next !== "/park/login"
    ? next
    : "/my/park";

export function loginView(demo, icon, btn) {
  const roles = {
    driver: "Driver",
    guest2: "Driver 2",
    operator: "Atrium operator",
    junction: "Junction operator",
    manager: "Administrator",
  };
  return `<div class="access wrap">
 <div class="access-photo">
 <div class="photo-tag">${icon("ParkingSquare")} Atrium Garage</div>
 <div><div class="eyebrow">ParkPilot</div><h2>Stop Searching.<br><em>Start Parking.</em></h2></div>
 </div>
 <div class="access-content">
 <h1>Welcome back</h1><p>Log in to manage your parking.</p>
 <form id="authenticate" method="post" action="/pp/login" novalidate>
 <label for="email">Email address</label>
 <div class="auth-field">${icon("Mail")}<input type="email" id="email" name="login" autocomplete="username" placeholder="name@example.com" autocapitalize="off" required aria-describedby="email-error"></div>
 <div id="email-error" class="feedback"></div>
 <div class="split row"><label for="password">Password</label><a href="/web/reset_password?redirect=/park/login">Forgot password?</a></div>
 <div class="auth-field">${icon("LockKeyhole")}<input type="password" id="password" name="password" autocomplete="current-password" placeholder="Enter your password" required aria-describedby="password-error"><button class="reveal" type="button" aria-label="Show password">${icon("Eye")}</button></div>
 <div id="password-error" class="feedback"></div>
 <button class="primary" type="submit"><span>Log in</span>${icon("ArrowRight")}</button>
 <div role="alert" class="feedback"></div>
 </form>
 <a class="secondary" href="/pp/odoo?redirect=${encodeURIComponent(destination)}">Continue with Odoo.com</a>
 <p>New to ParkPilot? <a href="/web/signup?redirect=${encodeURIComponent(destination)}">Create account</a></p>
 ${
   demo
     ? `<div class="demo-login"><h3>Try a demo account</h3><p>Payments and gate actions are simulated.</p><div class="row">${Object.entries(
         roles,
       )
         .map(([key, name]) => btn(name, "demo:" + key, "secondary"))
         .join("")}</div></div>`
     : ""
 }
 </div></div>`;
}
export function bindLogin(icon) {
  const form = document.querySelector("#authenticate"),
    pass = form.elements.password,
    email = form.elements.login,
    eye = form.querySelector(".reveal"),
    submit = form.querySelector("[type=submit]"),
    alert = form.querySelector("[role=alert]");
  const validate = (input) => {
    const msg = input.validity.valueMissing
      ? input === pass
        ? "Enter your password."
        : "Enter your email address."
      : input.validity.typeMismatch
        ? "Enter a valid email address."
        : "";
    document.getElementById(input.id + "-error").textContent = msg;
    input.setAttribute("aria-invalid", String(Boolean(msg)));
    return !msg;
  };
  for (const input of [email, pass]) {
    input.onblur = () => validate(input);
    input.oninput = () => {
      alert.textContent = "";
      if (input.hasAttribute("aria-invalid")) validate(input);
    };
  }
  eye.onclick = () => {
    const show = pass.type === "password";
    pass.type = show ? "text" : "password";
    eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
    eye.innerHTML = icon(show ? "EyeOff" : "Eye");
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const invalid = [email, pass].filter((input) => !validate(input));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }
    alert.textContent = "";
    submit.disabled = true;
    submit.querySelector("span").textContent = "Logging in…";
    form.setAttribute("aria-busy", "true");
    try {
      const body = new URLSearchParams(new FormData(form));
      body.set("csrf_token", document.querySelector("[name=csrf]").content);
      body.set("next", destination);
      const response = await fetch(form.action, { method: "POST", body });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.redirect) {
        location.replace(result.redirect);
        return;
      }
      alert.textContent =
        "Check the email address and password. Then try again.";
      pass.focus();
    } catch {
      alert.textContent = "Cannot log in. Reload the page and try again.";
    } finally {
      submit.disabled = false;
      submit.querySelector("span").textContent = "Log in";
      form.removeAttribute("aria-busy");
    }
  };
}
