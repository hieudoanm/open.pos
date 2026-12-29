# Open POS — latest

This rolling release contains the latest CI-built desktop bundles from the
`master` branch.

## Artifacts

| Platform         | Bundle                                       |
| ---------------- | -------------------------------------------- |
| macOS (Apple)    | `open-pos-aarch64-apple-darwin.dmg`          |
| macOS (Intel)    | `open-pos-x86_64-apple-darwin.dmg`           |
| Linux (deb)      | `open-pos-x86_64-unknown-linux-gnu.deb`      |
| Linux (rpm)      | `open-pos-x86_64-unknown-linux-gnu.rpm`      |
| Linux (AppImage) | `open-pos-x86_64-unknown-linux-gnu.AppImage` |
| Windows (msi)    | `open-pos-x86_64-pc-windows-msvc.msi`        |
| Windows (nsis)   | `open-pos-x86_64-pc-windows-msvc-setup.exe`  |

ARM variants (`aarch64-unknown-linux-gnu`, `aarch64-pc-windows-msvc`) are
published alongside the x86_64 ones when their runners succeed.

## Notes

The app is local-first: all data lives in the webview's `localStorage` and no
network access is required. The web landing site is deployed separately to
GitHub Pages.
