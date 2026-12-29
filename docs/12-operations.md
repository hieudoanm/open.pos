# 12 — Operations

## Data custody

Workspace data remains in browser/webview localStorage. Operators can export
JSON before upgrades, device migrations or audits. Imports are schema-checked
before replacing state.

## Backup practice

- export at shift close or before material configuration changes
- keep exports outside the device running the register
- treat exported customer data as sensitive business data

## Recovery

If local data is corrupted, reset the demo workspace and import the newest valid
export. The app must not silently merge incompatible schemas.

## Support rules

- reproduce issues with an exported workspace where possible
- do not require production customer data in bug reports
- keep network integrations optional and reversible
