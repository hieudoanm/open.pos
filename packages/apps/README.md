# packages/apps — Open POS applications

Applications live here by platform family. `cross/` holds the cross-platform
client: the restaurant point-of-sale workspace (register, tables, kitchen
display, inventory, reports) embedded in a Tauri 2 native shell.

The app is local-first — sales data never leaves the device. Future platform
shells must stay thin shells over the same product logic, never
reimplementations.
