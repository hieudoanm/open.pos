# 07 — UI/UX design

## Layout

- persistent left module navigation on desktop and overlay navigation on mobile
- header with restaurant identity, shift state, theme toggle and new-sale action
- operational modules: overview, register, tables, kitchen, inventory,
  customers, reservations, reports and settings

## Visual rules

- grayscale-first interface with semantic colors only for status and validation
- dense but readable operational tables and cards
- monospace numerals for money, quantities and order numbers
- touch-friendly menu buttons and explicit primary actions
- icons come from `react-icons/pi`; the brand mark is `PiStorefront`

## Interaction rules

- destructive or invalid operations surface immediate inline notices
- kitchen work cannot be silently edited after production starts
- low-stock, kitchen-queue and shift states remain visible across modules
- dark and light DaisyUI themes use the same information hierarchy
