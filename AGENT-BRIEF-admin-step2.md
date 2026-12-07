# Keycam migration: Step 2 brief (Admin port)

**Context.** `site/` is a fresh Astro + TypeScript + Supabase + Netlify foundation (static output, `npm run build` green). The legacy static project is in the repo root (`admin-catalog.html`, `shared/*.js`, `deskmat/admin.html`). Port by **copying behavior exactly**, not redesigning. Keep the existing look (`src/styles/admin.css` + `site.css` are already copied; keep all IDs/classes the CSS expects).

**Rules**
1. `npm run build` must stay green after every sub-step. Commit after each.
2. No `window` / `document` / `localStorage` at module top level of shared modules; touch the DOM only inside client `<script>` blocks or functions called from them.
3. Convert the old globals (`window.KeycamInvoice`, `KeycamReceipt`, `KeycamCreateOrder`, `KEYCAM_SUPABASE`) into typed ES modules in `src/lib/admin/`. Import `getSupabase()` from `src/lib/supabase.ts` instead of the global.
4. Load `jspdf` from npm (not CDN) and import it lazily, only when an invoice is built.
5. Logic changes are out of scope. If you find a bug, note it in `MIGRATION_NOTES.md` and move on.
6. Admin is a single page at `src/pages/admin/index.astro` using `AdminLayout`, split into components in `src/components/admin/` (one per tab / modal). Do not paste the 185 KB file into one component.

## Sub-step 2A: Shell + auth + Orders overview
Source: `admin-catalog.html` login view, `showAdmin/showLogin/checkSession`, idle timer, `switchTab`, tabs markup (`overview`, `products`, `inventory`, `addproduct`, `resin`), then the **overview tab**: revenue dashboard (`loadRevenueDashboard`, `setRevenueCard`), orders list (`loadOrders`, `orderRowHTML`, `summarizeItems`, `formatOrderDate`), per-row delivery fee / paid amount / status (`onDeliveryInput`, `onPaidAmountInput`, `updatePaidMode`, `autoConfirmIfPaid`, `saveOrderStatus`, `rowTotal`, `orderTotalWithDelivery`), and the festival discount settings (`loadFestivalDiscountSettings`).
Must keep: paid or Paid button auto-sets status to confirmed; pending orders in a separate container at the top; scrollable orders table and tab row on mobile; 15-minute-style idle logout as the old code does.
Other tabs render a "coming next" placeholder for now.
**Done when:** login works against live Supabase, orders load, a status/paid/delivery save works, tabs switch, mobile view scrolls.

## Sub-step 2B: Invoice + thermal receipt (can run before Create Order)
Source: `shared/invoice.js` (`build`, `invoiceNumberFor`, `reconstructLinePricing`, `BUSINESS`), `shared/thermal-receipt.js`, and the invoice preview modal (`openInvoicePreview`, `closeInvoicePreview`, `openThermalReceipt`).
Must keep: discount amount shown on invoices (per line and order level), Khmer names, text wrapping and page breaks, Paid/Balance. Note `deskmat/admin.html` also uses `invoice.js`: keep one shared module so both admins use the same file.

## Sub-step 2C: Create Order + Edit + paste Telegram order
Source: `shared/admin-create-order.js` (50 KB; `calcLine`, `calcOrder`, `buildItems`, `discountAmount`, `parseOrderText`, `matchLine`, `tokenize`, `open`) and `editOrder`.
Must keep: product pick, qty, per-line discount (flat or %), order-level discount (flat or %), delivery fee, Paid/Balance, **Edit** reopens with the same order and invoice number, and paste-Telegram-text auto-matches products (no quantity parsing).
Split the pure maths and parsing (`calc*`, `parse*`, `match*`, `tokenize`) into `src/lib/admin/order-math.ts` and `order-paste.ts` with small unit tests (Vitest) using real lines like `Switch 2box 12$ x2`, `Delivery 1.5$`, `Total 93$`.

## Out of scope for this brief
Products / inventory / add-product tabs, resin tab, storefront, deskmat. They come in later briefs.

## Report back
At the end of each sub-step write: files created, anything not ported, anything that looks like a bug, and the exact manual test steps you ran.
