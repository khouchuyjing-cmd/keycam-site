# Migration Notes

## Sub-step 2A: Admin Shell + Auth + Orders Overview

### Bugs found in legacy code (not fixed per rules):

1. **admin-catalog.html:899** - `window._orderSearchDebounce` is used but never declared with `let/const/var` - creates implicit global
2. **admin-catalog.html:1233** - Same issue with `window._searchDebounce`
3. **admin-catalog.html:1379** - `idleTimer` is assigned without `let/const/var` in `startIdleTimer()` - creates implicit global
4. **admin-catalog.html:903-911** - `applySearch` function uses `ordersSearch` from outer scope but also takes `q` parameter; the `ordersSearch` variable is mutated globally
5. **admin-catalog.html:1043** - `Object.assign(order, changes)` mutates the cached order but `changes` may not include all fields
6. **admin-catalog.html:1173** - `loadFestivalDiscountSettings()` uses `window.KEYCAM_SUPABASE` global instead of module import
7. **Multiple places** - Direct DOM access at module top level (e.g., `document.querySelector` calls outside functions)

### Architecture decisions for Astro port:

- Split into components under `src/components/admin/`
- Client-side logic in `src/lib/admin/` as ES modules
- Use `getSupabase()` from `src/lib/supabase.ts` instead of `window.KEYCAM_SUPABASE`
- All DOM manipulation inside client `<script>` blocks or functions called from them
- Keep all existing IDs and classes for CSS compatibility

### Files created:

**Client modules (`src/lib/admin/`):**
- `helpers.ts` — `escapeAttr`, `round2`
- `auth.ts` — `showAdmin`, `showLogin`, `checkSession`, full idle timer (10 min, all reset listeners, pagehide/pageshow)
- `tabs.ts` — `switchTab`
- `revenue.ts` — `loadRevenueDashboard`, `setRevenueCard`
- `orders.ts` — `loadOrders`, `orderRowHTML` (returns HTML string), `summarizeItems`, `formatOrderDate`, `onDeliveryInput`, `onPaidAmountInput`, `updatePaidMode`, `autoConfirmIfPaid`, `saveOrderStatus`, `rowTotal`, `orderTotalWithDelivery`, stubs for `editOrder`, `openInvoicePreview`, `openThermalReceipt`
- `festival-discount.ts` — `loadFestivalDiscountSettings`, save handler

**Components (`src/components/admin/`):**
- `AdminLogin.astro` — Login form (`#loginView`)
- `AdminSidebar.astro` — Sidebar with tab buttons
- `AdminTopbar.astro` — Top bar with sign out + view store links
- `AdminBody.astro` — Main content wrapper with tab panels
- `OverviewTab.astro` — Contains RevenueDashboard + OrdersList + FestivalDiscountSettings
- `RevenueDashboard.astro` — 4 revenue cards (today/week/month/all-time)
- `OrdersList.astro` — Search/filter/pagination + pending orders box + orders table
- `FestivalDiscountSettings.astro` — Collapsible discount settings form
- `PlaceholderTab.astro` — "Coming next" placeholder for products/inventory/addproduct/resin
- `InvoiceModal.astro` — Empty markup only (no logic, for step 2B)

**Page:**
- `src/pages/admin/index.astro` — Composes all components, client script initializes everything and calls `checkSession()`

### Not ported (per brief):
- Products, Inventory, Add Product, Resin tabs — rendered as "coming next" placeholders
- Invoice/Receipt logic — buttons present in order rows but wired to stub alerts
- Create Order / Edit Order — button present in overview but wired to stub alert

### Manual test steps:
1. Open `/admin` in browser
2. Verify login form appears
3. Sign in with valid Supabase credentials
4. Verify admin view shows with sidebar, topbar, overview tab active
5. Verify revenue dashboard cards show $0.00 / 0 orders (or real data if orders exist)
6. Verify orders list loads with search, status filter, pagination
7. Verify pending orders box appears at top when there are pending orders
8. Change delivery fee on a row → total updates, paid amount updates if "Paid" selected
9. Change paid mode to "Paid" → paid input fills with total, disabled
10. Enter paid amount > 0 on pending order → status auto-switches to Confirmed
11. Click Save on a row → shows "Saved ✓", data persists
12. Switch between tabs → content changes, tab button active state updates
13. Resize browser to mobile width (<700px) → tables become stacked cards with labels, sidebar becomes horizontal scroll
14. Wait 10 minutes without activity → auto sign out, login shows "Signed out after 10 minutes of inactivity."
15. Save festival discount settings → shows "Saved ✓ — live on the storefront now"