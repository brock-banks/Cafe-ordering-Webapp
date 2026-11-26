# Cafe curbside ordering

One shared QR opens the customer menu. Customers enter their plate number, submit an order and follow its status. Staff accept, prepare and deliver orders in a separate password-protected workspace. No POS or payment processing.

## Run in XAMPP

1. Run `npm install` and `npm run build` in this folder.
2. Start Apache in XAMPP.
3. Open `http://localhost/Cafe/` for the menu.
4. Open `http://localhost/Cafe/cashier` on this computer and create a staff password (10+ characters). Initial setup is limited to localhost.
5. Replace the sample menu and prices in Menu management. Prices currently use OMR with three decimal places.
6. Click **Enable sound** after opening or reloading the cashier workspace. A double beep repeats every four seconds while any order is New, including while viewing menu settings or history. Accepting moves an order directly to Preparing; the alarm stops once every new order is accepted or cancelled. Workspace > Sound settings has a volume slider and sound test. Keep the tab open and the computer awake. New orders are fetched every three seconds; browser suspension, sleep or connection loss can delay detection. These are in-page alerts, not background push notifications.
7. In Shared QR code, enter the actual customer-facing menu URL and download the QR PNG.

Customer phones cannot access `localhost` on this computer. For LAN testing, connect them to the same Wi-Fi and use this computer's LAN IP, e.g. `http://192.168.1.20/Cafe/`. For customers using mobile data, deploy to public PHP hosting with HTTPS and configure the printed QR with that address. This project has not been published online.

## Storage and hosting

Requires PHP 8.1+ with PDO SQLite and mbstring. SQLite creates `data/cafe.sqlite` automatically. Back up that file. Apache denies access to `data/` using its `.htaccess`; keep overrides enabled. Prefer setting `CAFE_DATA_DIR` to a writable directory outside the web root in production. Other web servers must explicitly deny access to data or use that external directory. Do not serve this repository with an unrestricted static server.

Fluent UI React v9 supplies the Fluent 2 components and theme. Vite produces the frontend in `dist/`, and `index.php` serves it under the current folder. The API owns menu prices and order transitions. Customers can only track an order using its random private token. Repeated submissions with the same request key return the same order. Menu changes do not alter existing order prices. Staff mutations require a session and CSRF token. Basic per-IP order/login limits are included; public hosting should add edge rate limits appropriate to cafe traffic.

The current menu is sample content. Product photos are editable in Menu management. Individual modifier pricing is not implemented; preparation preferences can be entered in order notes. Order records remain until the operator applies a retention policy; no automatic deletion is performed. The recent completed queue is bounded to 300 records.

## Development

Run `php tests/api.php` for isolated backend checks. The CLI harness adapts the HTTP request body input and uses a temporary database; it does not touch live orders or credentials. These checks do not replace a browser test.

`npm run dev` serves the React frontend and proxies its API to Apache at `http://localhost/Cafe/api.php`. Use `npm run build` after changes for the XAMPP-served version.


## Ordering, loyalty and cashier features

- **Drink options:** Shop management > Drink options holds groups such as Size, Milk and Sugar; each choice can add to the price. Tick which groups an item uses in Menu > Edit item. Prices are always recalculated on the server.
- **Plate entry:** customers type the numbers and letters in separate boxes; Arabic digits and Omani plate letters (e.g. ط س) are converted to `123 TS`. The plate is remembered on the phone.
- **Order again:** the last order is saved on the phone and can be reordered in one tap (unavailable items are skipped).
- **Loyalty stamp card:** 1 stamp per delivered item, linked to the plate (no account). After the set number of stamps (default 10, Shop management) the customer can make the cheapest item in an order free. Anyone who knows a plate number could use its reward, so staff should check the car matches when delivering a reward order (tickets are marked "Free item reward").
- **Tracking:** shows orders ahead and a rough wait (average of the last 20 preparation times). Customers can cancel while the order is still New.
- **Cashier:** tabs for each area, a red banner when new orders arrive with sound off, a time-waiting chip on each ticket (amber after 5 min, red after 10), a bell when the customer will get a phone notification, a 5-second Undo after every status change (nothing is sent to the customer until it expires), swipe right on touch screens to advance a ticket, and today's summary in History.

## Customer order notifications

After placing an order, customers can tap **Notify me** on the tracking page. The page then plays a chime and vibrates (Android) when the order status changes. If the browser allows notifications, it also subscribes to Web Push through `sw.js`, so status changes arrive as system notifications even when the phone is locked or the browser is closed.

- Web Push only works over **HTTPS** (or on `localhost`). Over plain `http://` on a LAN IP, phones fall back to the in-page chime.
- Android Chrome/Firefox and desktop browsers are supported. On iPhone, Safari only allows push for sites added to the Home Screen, so iPhone customers get the in-page chime while the page is open.
- `push.php` sends notifications with no extra libraries (needs PHP `openssl` and `curl`). VAPID keys are generated on first use and stored in the `settings` table. Set the `CAFE_PUSH_CONTACT` environment variable to a `mailto:` or `https://` contact for the push services; it defaults to `mailto:cafe@example.com`.
- Only real browser push services (Google, Mozilla, Apple, Microsoft) are contacted. Subscriptions are deleted when the order is delivered or cancelled.
- Run `node tests/push.test.mjs` (set `PHP` to your php.exe if it is not on PATH) to check the encryption and signing against Node's crypto.

## Shop management and customer languages

Use Workspace > Shop management to upload a logo, set English/Arabic shop names and change the brand colour and page background. Menu management now supports uploaded photos or HTTPS image URLs, plus Arabic item names, descriptions and categories. Existing sample items have illustrative Unsplash photos; replace these with your actual products. Uploaded PNG/JPEG/WebP files are re-encoded as PNG and stored in the private data directory. Back up the media directory together with the database.

Customers can switch between English and Arabic. Arabic uses RTL layout, translated controls and localized currency. If a custom item's Arabic text is missing, its English text is displayed. Staff pages remain English. Order receipts retain a snapshot of item translations at submission time.

## Component structure

The reusable components live in `src/components/ui/` (`@/components/ui`), consistent with this project's `src` root. This folder keeps imported UI components separate from application screens and is configured in `components.json` so future shadcn CLI additions resolve correctly. The shared `cn` helper is in `src/lib/utils.ts`. Tailwind utilities are in `src/tailwind.css`; existing app styles remain in `src/style.css`. Tailwind Preflight is omitted to preserve Fluent styles.

TypeScript, Tailwind v4's Vite plugin, lucide-react, framer-motion, clsx and tailwind-merge are installed. This existing project has been configured manually, so no shadcn initialization or framework replacement is needed. For later components use `npx shadcn@latest add <component>` and review generated styles before applying them. Run `npx tsc --noEmit` to check typed components. The original JavaScript app remains supported alongside the TypeScript components.

The animated submit button uses controlled request phases: it shows success only after the API confirms the order, prevents repeat clicks, and returns to idle on failure. State icons use controlled values on actual order screens; automatic toggling is reserved for their standalone demo. Motion respects reduced-motion preferences.

