# ParkPilot

ParkPilot is an Odoo 18 Community addon for a private parking demonstration. It uses PostgreSQL 17.10. All parking spaces, gate actions and payments are simulated. Use test data only.

## Start on this machine

The prepared server listens on port 8069. Use the path `/park` or `/`. Select **Log in** to choose a demo account. Use a separate browser profile for each role. A new tab in the same profile shares the session.

If the server has stopped, run `npm start` in the project folder. Use `npm run build` after changes to the JavaScript source. To upgrade, stop Odoo and run `./run.sh -u parkpilot`. PostgreSQL can stay on.

## Install a separate demo

Use a private Linux x86-64 machine. Use a regular user account. Install Node.js 24, npm, uv, Python 3.12, curl, unzip and OpenSSL. Install Chromium at /usr/bin/chromium for browser tests. Use an empty database directory. Keep secrets outside the source tree.

```bash
export DBDIR="$HOME/.parkpilot-demo"
export ODOO_DATA="$HOME/.parkpilot-data"
export ODOO=/tmp/odoo-18.0
./setup.sh
npm start
```

Use the same variables each time. The current cloud instance uses the default /tmp/parkdb and ~/.local/share/Odoo. Files in /tmp can disappear after a reset. The script downloads Odoo revision b9b673cba4ee3c0129a1133af4b2296beac16331 if needed. It reuses an existing Odoo directory. It uses the Odoo requirements with psycopg2-binary 2.9.13. It omits optional LDAP and rl-renderPM packages. It runs npm ci, builds the browser files, initializes a local database and installs the addon. Stop the server and its database before you replace node_modules.

The runner starts PostgreSQL on a private Unix socket in the database directory. It uses local trust authentication. It generates a random demo password and saves it in demo-key with restricted permissions. The default Odoo administrator password is randomized once by demo.py. Do not use this script on an existing business database. Use the Odoo shell for local maintenance. The ParkPilot Administrator is a portal user with garage permissions.

To reset without deleting data, stop Odoo. Stop the private database with the command below. Set DBDIR and ODOO_DATA to two new empty paths. Run the installation again.

```bash
node_modules/@embedded-postgres/linux-x64/native/bin/pg_ctl -D "${DBDIR:-/tmp/parkdb}" stop
```

To disable the demo account buttons, start with `PARK_DEMO='' ./run.sh`. This does not revoke existing sessions. Do not expose the demo to the public. Before deployment, remove the demo accounts, revoke sessions, restrict signup, configure TLS and mail, separate database roles, provision btree_gist, secure the Odoo master password, back up the database and filestore, and review the endpoints and logs. A configuration example for a separate deployment follows.

```ini
[options]
db_name = parkpilot
db_user = <restricted-service-role>
db_password = <secret-from-your-secret-store>
admin_passwd = <unique-private-master-password>
list_db = False
```

## Three-minute demonstration

| Account | Permissions |
| --- | --- |
| Guest | Search and inspect bays |
| Driver or Driver 2 | Save up to five vehicles, reserve, pay, cancel, extend and see own passes and receipts |
| Atrium operator or Junction operator | Review bookings, verify plates, operate the assigned gate and resolve blocked arrivals |
| Administrator | Review both garages, operate gates, set rates, switch maintenance on or off and export CSV |

1. Open the home page in three profiles. Choose Driver, Atrium operator and Administrator. Record the initial net revenue.
2. In the driver profile, select Central Gate, Now, 1 hour and Car. Select **Find Parking**.
3. Select Atrium Garage. Select floor B. Switch between 3D and 2D. Select B07.
4. Select **Hold bay**. Check the operator monitor. An optional fourth profile can try the same bay with Driver 2.
5. Confirm the ₹30 demo payment. Show the entry pass.
6. In the operator profile, enter the reference. Select **Check reference**. Enter the plate from the vehicle. Confirm entry.
7. In the driver profile, add one hour for ₹30. Show the exit pass.
8. In the operator profile, review the reference again. Verify the plate. Settle the fee and exit.
9. Check the ₹60 receipt and the change in net revenue. Reload the receipt.
10. Make a separate reservation. Cancel it within five minutes of instant payment. Check the refund.

Camera scanning needs HTTPS or localhost, permission and browser support for BarcodeDetector with QR codes. Use the reference and plate if the camera is unavailable. The tests used the manual path and submitted a valid QR payload directly. No physical camera was tested.

## Data and actions

```mermaid
erDiagram
    park_site ||--o{ park_bay : contains
    park_site ||--o{ park_booking : hosts
    res_users ||--o{ park_vehicle : owns
    park_vehicle ||--o{ park_booking : uses
    park_bay ||--o{ park_booking : receives
    park_booking ||--o{ park_event : records
```

The diagram uses PostgreSQL table names. The Odoo models are park.site, park.bay, park.vehicle, park.booking, park.event and res.users. The seed creates two garages with 25 bays on each of two floors. It creates no historical trips. Demo transactions remain in history until reset.

```mermaid
stateDiagram-v2
    [*] --> held
    held --> expired
    held --> cancelled
    held --> confirmed
    confirmed --> cancelled
    confirmed --> no_show
    confirmed --> parked
    parked --> completed
```

GET /park, /park/search and /park/site/{id}/bays show public views. GET /my/park and /my/park/{checkout,pass,trip,receipt}/{ref} load the session view. Odoo handles /web/login, /web/signup and /web/reset_password. POST /pp/action takes form fields csrf_token and payload. The payload is JSON. Each request uses an Odoo session. Include kind and hours with each operation except demo. Use the optional arrival field for local time in India, with the format YYYY-MM-DDTHH:mm.

| Operation | Inputs | Response |
| --- | --- | --- |
| read | Search interval, covered, access, ev | Server time, role, garages, bays and permitted records |
| demo | login | Demo session |
| vehicle | plate | Vehicle ID |
| hold | site, bay, car, search fields | Reference |
| pay | site, ref, method | Confirmation |
| cancel | site, ref, refund in paise | Cancellation |
| extend | site, ref, previousEnd in UTC | One extra hour |
| review | site, ref | Session review for 60 seconds |
| enter, exit | site, ref, plate, optional scan, exit fee in paise | Updated visit |
| resolve, refund | site, ref | Reassigned bay or site refund |
| rate, maintenance | site and rate in rupees or bay ID | Updated garage |

Successful changes with no new identifier return an empty object. Read again to see the result. A business error returns an error string in the error field. Examples include a stale fee, an expired review, a wrong plate or an overlapping reservation. Odoo rejects invalid CSRF tokens. Models have no portal CRUD grants. The controller checks roles and records before using elevated access.

### Time and charges

The server stores UTC. The interface shows India Standard Time. A hold lasts five minutes. Enter within 15 minutes of the start. A scheduled job checks missed deadlines each minute. The service also checks deadlines on writes. A blocked arrival pauses no-show processing. Staff can reassign the bay or refund the payment.

The hourly rate is locked at hold time. Two hours at ₹30 cost ₹60. Cancellation before a scheduled start gives a full refund. An instant booking has a five-minute refund period after payment. Later cancellation and no-show retain payment. Entry ends the cancellation option. Early departure gives no refund. Each started 15-minute overtime block costs one quarter of the locked rate. The server rounds the combined charge half up to paise. At ₹30 per hour, 900 seconds cost ₹7.50 and 901 seconds cost ₹15. Charges and refunds are signed entries in park.event.

The service changes a facility revision to serialize capacity writes. It locks the vehicle for holds and locks the bays in ID order. Odoo retries transactions after serialization failures. PostgreSQL GiST exclusions enforce half-open time ranges for each bay and vehicle. Partial unique indexes limit each vehicle and bay to one parked visit.

## Validation record

Run from the repository root. Use an idle demo with both driver vehicles free. Browser tests create real demo records.

| Command | Observed result |
| --- | --- |
| ./setup.sh | Passed with the existing Odoo source and a clean isolated database |
| ./run.sh -u parkpilot | Upgrade passed |
| npm run build | esbuild produced the main bundle and lazy 3D module |
| npm test | Four browser sessions, 100 bays, 3D plan, simultaneous holds with one winner, ownership denial, wrong plate, entry, extension, stale token denial, manual exit, receipt and refund passed |
| npm run keyboard | Keyboard-only booking and cancellation passed at 390 px |
| npm run visual | Home page at 390, 820 and 1440 px, demo render and close passed |
| ./run.sh shell --no-http < verify.py | Both database exclusion tests, adjacent intervals, expiry, overtime, overstay, reassignment and no-show passed with rollback |

One local Chromium run showed the search in 207 ms and opened the demo in 286 ms. Initial layout shift was 0.0011. These are single observations on this machine. The scene renders on motion and camera changes. Idle GPU use was not measured.

## Source and limitations

The addon is in parkpilot. Edit src/main.js and src/scene.js. The stylesheet and generated garage poster are in parkpilot/static/app. The custom Three.js demo runs from **How it works**. The home page plays a four-second driving sequence. Reduced motion, deep links and blocked autoplay use the final frame. CSS and GSAP handle the other transitions. Owl renders the countdown. The package lock records exact versions. Odoo and Owl use LGPL-3.0. Three.js, qrcode and esbuild use MIT. Lucide uses ISC and MIT. GSAP uses the GSAP standard license. Space Grotesk uses SIL OFL. See FONT-LICENSE.txt and the installed package notices. PostgreSQL uses the PostgreSQL license.

The project uses short instructions based on ASD-STE100. No formal compliance audit was performed. Skills used were Frontend Design, Playwright, GSAP Core, ScrollTrigger, GSAP Performance, Supabase Postgres Best Practices, Security Best Practices, Web Design Guidelines and Cloud Runtime. Odoo source, Three.js APIs and direct integration tests covered areas without a matching installed skill.

This is a working demo. The full 102-case acceptance plan remains incomplete. The map uses a fixed grid and lane guidance. It lacks a route graph, a floor editor and full map controls. Staff use web dashboards instead of native Odoo client actions. Full staffing and facility administration, date-filtered reports, historical fixtures, automated reminders, universal request deduplication and timed gate hardware animation remain open. Receipts use browser printing. Production deployment, email delivery, hardware scanning and real payments are outside the verified workflow.

### Driving sequence

The hero uses a 48 fps render of a Three.js scene. It includes a custom garage, moving camera, rotating wheels and a reflective floor. The browser synchronizes GSAP to the video clock. The search remains available while the car approaches. Scroll down to drive the second car along the illustrated route. Use Replay intro to start the film again.

The original Car Concept model is © 2024 Darmstadt Graphics Group GmbH. Model and textures by Eric Chadwick under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [the source](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) and parkpilot/static/app/credits.txt for adaptation details.

The encoded assets are included. To rebuild them on the development machine, install FFmpeg, ImageMagick and Chromium. Run the following commands from the repository root. The renderer checks the input SHA-256 before loading the model.

```bash
curl -fL https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb -o /tmp/car.glb
bash motion/encode.sh
npm run build
node motion/test.mjs
```

## Themes, sign-in and motion

Open /park/login to sign in with an email address and password. The form posts to /pp/login with the Odoo CSRF token. Odoo authenticates the session and selects the next step, including a second factor if configured. ParkPilot restricts the return path to local parking pages. The demo account buttons remain separate. Never enter personal credentials in the demo.

Use the sun or moon button in the header to change the theme. The first visit uses your system setting. The browser saves the choice under parkpilot.theme. If storage is unavailable, the choice lasts until navigation. The theme script runs before the CSS loads. It also applies to the linked Odoo signup, login, reset and profile pages. The live garage renderer updates its lights when the theme changes.

The entrance uses the same vehicle geometry, camera and timeline. The renderer in motion/finish.js generates a high dynamic range lighting texture. It uses a clear coat, metallic dark green paint, tinted glass, rubber and metal materials. The floor shader adds contact shadows. The intro remains a pre-rendered 48 fps clip. The 3D garage renders on demand. Reduced motion disables automatic playback, tilt and scroll reveals. Select Replay intro to play the clip manually.

Run the following checks with the local demo server on port 8069.

- `node experience.mjs` checks theme selection and persistence at five widths, account forms, error handling, real Odoo password authentication, return to a selected bay, staff dialogs and the driver profile. It uses the local demo key. Use only the isolated demo database.
- `node interactions.mjs` checks scroll motion, card tilt, theme changes, live 3D, date selection and search filters.
- `node motion/test.mjs` checks automatic playback, replay and skip at three widths.
- `npm run visual`, `npm test` and `npm run keyboard` check the landing page, transactional flow and keyboard access.

These checks use Chromium and simulated viewport sizes. They do not certify physical device performance, other browser engines, email delivery, multi-factor authentication or formal ASD-STE100 compliance.

## Virtual garage

Open /park/search. Watch a coupe, an SUV and a sedan enter the garage. Select **Follow car**, **Top view** or **Eye level**. Drag to rotate. Right-drag to pan. Use the wheel or pinch to zoom. Select a car or use **Next car**. Use the expand button to fill the browser window. Press Escape to return. Select **Replay** to start again. This scene shows sample traffic. It does not change the bay count.

Select a garage. Select a free bay and open **3D view**. The gold car shows the route to the selected bay. The selection does not reserve the bay. Use the 2D plan for keyboard access or if WebGL is unavailable.

The browser uses GET /pp/availability for updates. A successful response refreshes the session token. After two failed updates, the page shows one warning. The warning clears when the connection returns. Booking changes still require a protected POST request.

Run `node tour-test.mjs` to check the virtual garage. Run `node recovery.mjs` to simulate two failed updates and check the selected bay view.

## Car model and camera tests

The homepage uses two blue headlight pulses during the four-second intro. Reduced motion keeps the car stationary until you start playback. The interactive garage loads a compact version of the coupe. The other body styles use procedural geometry. The garage is a simulation.

To rebuild the interactive coupe, download the same Car Concept file to /tmp/car.glb as for the intro. Run `node motion/compact.mjs`. This writes parkpilot/static/app/coupe.bin. Run `node camera.mjs` with the server running to check all seven views, rotation, pan, zoom and expanded mode.

## Homepage paint

After the car stops, move the pointer onto the car. Move off the car and back on to change the color again. On a touchscreen, tap the car. You can also select a color with the four buttons. The buttons work with a keyboard.

The page saves the paint ID in localStorage under `parkpilot.paint`. The selection applies to this browser profile and site address. If the browser blocks storage, you can still change the color on the current page. Clear site data to reset the color to emerald green. The city map is decorative.

Run `node paint-test.mjs` to check desktop hover, reload, replay, touch and small screens. To rebuild the alternate clips and stills, use the source model from the intro instructions and run `bash motion/finishes.sh` after the emerald render. Run the two render jobs separately because they share a temporary frame directory.
