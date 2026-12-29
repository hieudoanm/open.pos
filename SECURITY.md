# Security policy

## Supported versions

The `master` branch and the rolling `latest` GitHub Release are supported.

## Reporting a vulnerability

Please do not open a public issue for security-sensitive reports. Contact the
maintainer through the private channels listed on <https://github.com/hieudoanm>
or open a private GitHub security advisory for this repository.

Include reproduction steps, affected platform versions, whether the issue
affects local business data, the Tauri desktop shell or static hosting, and any
relevant logs with secrets removed.

## Local data and secrets

Open POS stores all data locally in the application webview — business data
never leaves the user's machine. Do not commit signing certificates,
provisioning profiles, keystores, API keys or other secrets.

Because the app handles sales and financial records, extra review is required
for changes involving the persistence schema (never silently drop user data),
order and payment immutability rules, and any feature that reads or writes files
outside the webview sandbox.
