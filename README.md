# PannaPop • PayU India

Six workbooks cost ₹199 together. A single book or the separate comic costs ₹79. Both the bundle and comic cost ₹278. Prices are calculated on the server.

## Local store

Keep the ZIP private. It includes all seven paid PDFs. Extract to a new folder and install Node.js 24. Run npm start there or double-click Start-PannaPop.cmd on Windows. Open http://localhost:8080. No dependency installation is needed. Run npm test for offline simulations. Run npm run check for configuration and book availability. Blank keys intentionally pause payments and make that check exit with code 1.

## Connect PayU Hosted Checkout

1. Edit the private .env beside node-server.mjs. Keep PAYU_ENV=sandbox. Enter PAYU_TEST_KEY and PAYU_TEST_SALT from the PayU India test dashboard. Never put the salt in public files. PayU receives the merchant key and signed fields through the browser.
2. Deploy the Node app behind a public HTTPS reverse proxy. Set SITE_URL to its exact origin without a path. Use one persistent server with a writable DATA_DIR. Set HOST=0.0.0.0 when required by your host. Hosting environment variables override .env. Restart after changes. A private preview or localhost alone cannot receive public webhooks.
3. Register https://YOUR-DOMAIN/api/payu/webhook for successful and failed payment events in PayU. The app sets both browser return URLs to /api/payu/return. Test successful, cancelled and failed payments with PayU test details. Confirm records in My orders and the dashboard. Test payments never unlock PDFs or send receipts.
4. Once PayU approves your live account and domain, configure the live webhook, PAYU_LIVE_KEY and PAYU_LIVE_SALT. Switch PAYU_ENV to production and restart. Confirm with a controlled purchase before advertising. Return to sandbox and restart to pause new real purchases. Keep the live credentials configured for previous purchases. A switch cannot cancel transactions already initiated.
5. Set SUPPORT_EMAIL and optionally RESEND_API_KEY and EMAIL_FROM with a verified sender. Without receipts buyers need their original browser. Review contact information, privacy, delivery and refund policies before launch. Handle refunds manually in PayU and reconcile access separately.

## Operations

Run npm run customers for the last 100 customer orders in the selected environment. Use npm run customers -- --full only in a private terminal. Run npm run support for enquiries. Customer records include unpaid attempts. Only PAID in production is a sale. Protect data/store.sqlite, WAL files and backups with restricted permissions and encrypted storage. Use SQLite online backups and verify restores. Establish a retention schedule for contacts and abandoned orders.

Never publish this folder as static files or a public Docker image. Mount durable storage at /srv/data for Docker and inject secrets at runtime. The managed preview uses separate server settings, D1 and private R2 storage. Local settings and orders do not sync to it. Keep previous gateway records backed up separately. This version handles PayU orders only.
