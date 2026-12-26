SIGNAL DESK

This app is a Node.js web server, not a .NET project. Keep its server running
with `npm start` during local testing. `http://localhost:3000` only works on
your own computer; publishing requires a hosting provider.

LOCAL RUN
1. Install Node.js 18 or newer.
2. Open PowerShell in this project folder and run `npm install` once.
3. Run `npm start` and open http://localhost:3000.
4. For local-only testing, the sample login is David / David12345.

PUBLISH TO RENDER
1. Create a GitHub repository for this project and upload the project files.
   Include `render.yaml`; do not upload `node_modules`, `.env` files, or any
   real passwords. The `.gitignore` already excludes local dependencies and
   environment files.
2. Sign in to Render and connect the GitHub account that owns the repository.
3. Select New > Blueprint, choose the repository, and deploy. Render reads
   `render.yaml`, starts the Node server, and generates a private production
   password. The production username is David.
4. Use the public `onrender.com` URL shown for the deployed web service, not
   `localhost`. The free service may sleep while idle and take a short time to
   wake up.

If a host shows 404, confirm that the Node web service finished deploying and
that you opened its service URL. The app's `/health` endpoint returns `ok`.
Market data comes from Binance and Yahoo Finance. This educational dashboard is
not financial advice.
