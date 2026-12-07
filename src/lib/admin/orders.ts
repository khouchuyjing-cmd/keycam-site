import { getSupabase } from '../supabase';
import { escapeAttr, round2 } from './helpers';
import { loadRevenueDashboard } from './revenue';

const ORDERS_PAGE_SIZE = 20;
let ordersPage = 0;
let ordersSearch = '';
let ordersStatusFilter = '';
export const ordersCache: Record<string, any> = {};
let ordersListenersAttached = false;

export function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  );
}

export function summarizeItems(items: any[]): string {
  if (!Array.isArray(items) || !items.length) return '—';
  const detail = (i: any) => i.variantSummary || [i.type, i.size, i.thickness].filter(Boolean).join(', ');
  const full = items.map((i) => {
    const d = detail(i);
    return `${i.name}${d ? ` (${d})` : ''} ×${i.qty}`;
  }).join('\n');
  const short = items.map((i) => `${i.name} ×${i.qty}`).join(', ');
  const display = short.length > 60 ? short.slice(0, 57) + '…' : short;
  return `<span class="order-items-summary" title="${escapeAttr(full)}">${escapeAttr(display)}</span>`;
}

export function orderRowHTML(o: any): string {
  const isPaidMode = o.paid_amount != null && Number(o.paid_amount) === Number(o.total);
  return `
      <tr data-order-id="${o.id}">
        <td data-label="Date">${formatOrderDate(o.created_at)}</td>
        <td data-label="Customer">${escapeAttr(o.customer_name || '—')}<br><span style="color:#8a9a9f;">${escapeAttr(o.customer_phone || '')}</span></td>
        <td data-label="Items">${summarizeItems(o.items)}</td>
        <td data-label="Delivery"><input type="number" class="order-input" data-action="delivery" data-order-id="${o.id}" step="0.01" min="0" value="${Number(o.delivery_fee || 0).toFixed(2)}" aria-label="Delivery fee"></td>
        <td data-label="Total"><span id="ototal-${o.id}">$${Number(o.total).toFixed(2)}</span>${Number(o.order_discount_amount) > 0 ? `<br><span style="color:#8a9a9f; font-size:11px;">incl. -$${Number(o.order_discount_amount).toFixed(2)} discount</span>` : ''}</td>
        <td data-label="Paid">
          <div class="paid-cell">
            <select class="paid-mode-select" data-action="paid-mode" data-order-id="${o.id}" aria-label="Payment mode">
              <option value="paid" ${isPaidMode ? 'selected' : ''}>Paid</option>
              <option value="amount" ${isPaidMode ? '' : 'selected'}>Enter Amount</option>
            </select>
            <input type="number" class="order-input" data-action="paid-amount" data-order-id="${o.id}" aria-label="Paid amount" step="0.01" min="0" value="${o.paid_amount != null ? Number(o.paid_amount).toFixed(2) : '0.00'}" ${isPaidMode ? 'disabled' : ''}>
          </div>
        </td>
        <td data-label="Status">
          <select class="status-select ${o.status}" data-action="status" data-order-id="${o.id}" aria-label="Order status">
            <option value="pending" ${o.status === 'pending' ? 'selected' : ''}>Pending</option>
            <option value="confirmed" ${o.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
            <option value="shipped" ${o.status === 'shipped' ? 'selected' : ''}>Shipped</option>
            <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </td>
        <td data-label="">
          <div class="admin-btn-row">
            <button class="admin-btn" data-action="save" data-order-id="${o.id}">Save</button>
            <button class="admin-btn" data-action="edit" data-order-id="${o.id}">Edit</button>
            <button class="admin-btn" data-action="invoice" data-order-id="${o.id}">Invoice</button>
            <button class="admin-btn" data-action="receipt" data-order-id="${o.id}">Receipt</button>
            <span class="admin-status" id="ostatus-msg-${o.id}"></span>
          </div>
        </td>
      </tr>
    `;
}

function applySearch(query: any): any {
  if (!ordersSearch) return query;
  const safeSearch = ordersSearch.replace(/[,%_()]/g, '');
  return query.or(`customer_name.ilike.%${safeSearch}%,customer_phone.ilike.%${safeSearch}%`);
}

export async function loadOrders(): Promise<void> {
  const body = document.getElementById('ordersBody')!;
  const pendingBox = document.getElementById('pendingOrdersBox')!;
  const pendingBody = document.getElementById('pendingOrdersBody')!;
  const otherTitle = document.getElementById('otherOrdersTitle')!;
  body.innerHTML = `<tr><td colspan="8">Loading…</td></tr>`;

  const groupPending = !ordersStatusFilter;

  let query = getSupabase()
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .range(ordersPage * ORDERS_PAGE_SIZE, ordersPage * ORDERS_PAGE_SIZE + ORDERS_PAGE_SIZE - 1);

  if (ordersStatusFilter) {
    query = query.eq('status', ordersStatusFilter);
  } else {
    query = query.or('status.is.null,status.neq.pending');
  }
  query = applySearch(query);

  let pendingRows: any[] = [];
  if (groupPending) {
    const pres = await applySearch(
      getSupabase()
        .from('orders')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(200)
    );
    if (pres.error) console.error('Failed to load pending orders:', pres.error);
    else pendingRows = pres.data || [];
  }

  const { data, error } = await query;

  if (error) {
    body.innerHTML = `<tr><td colspan="8">Failed to load orders: ${error.message}</td></tr>`;
    return;
  }
  Object.keys(ordersCache).forEach((k) => delete ordersCache[k]);
  pendingRows.forEach((o) => (ordersCache[o.id] = o));
  (data || []).forEach((o) => (ordersCache[o.id] = o));

  const showPending = groupPending && pendingRows.length > 0;
  pendingBox.style.display = showPending ? '' : 'none';
  otherTitle.style.display = showPending ? '' : 'none';
  const pendingCountEl = document.getElementById('pendingOrdersCount');
  if (pendingCountEl) pendingCountEl.textContent = String(pendingRows.length);
  pendingBody.innerHTML = showPending ? pendingRows.map(orderRowHTML).join('') : '';

  if (!data?.length) {
    body.innerHTML = `<tr><td colspan="8">${showPending ? 'No other orders.' : 'No orders found.'}</td></tr>`;
  } else {
    body.innerHTML = data.map(orderRowHTML).join('');
  }

  const pageLabel = document.getElementById('ordersPageLabel');
  if (pageLabel) pageLabel.textContent = `Page ${ordersPage + 1}`;

  attachOrdersListeners();
}

export function orderTotalWithDelivery(order: any, deliveryFee: number): number {
  return round2((Number(order.total) || 0) - (Number(order.delivery_fee) || 0) + (Number(deliveryFee) || 0));
}

export function rowDeliveryFee(id: string): number {
  const el = document.querySelector(`[data-action="delivery"][data-order-id="${id}"]`) as HTMLInputElement;
  return el ? Math.max(0, Number(el.value) || 0) : 0;
}

export function rowTotal(id: string): number {
  const order = ordersCache[id];
  return order ? orderTotalWithDelivery(order, rowDeliveryFee(id)) : 0;
}

function handleDeliveryInput(id: string): void {
  const totalEl = document.getElementById(`ototal-${id}`);
  if (totalEl) totalEl.textContent = '$' + rowTotal(id).toFixed(2);
  const modeEl = document.querySelector(`[data-action="paid-mode"][data-order-id="${id}"]`) as HTMLSelectElement;
  if (modeEl?.value === 'paid') {
    const paidEl = document.querySelector(`[data-action="paid-amount"][data-order-id="${id}"]`) as HTMLInputElement;
    if (paidEl) paidEl.value = rowTotal(id).toFixed(2);
  }
}

export function autoConfirmIfPaid(id: string): void {
  const statusEl = document.querySelector(`[data-action="status"][data-order-id="${id}"]`) as HTMLSelectElement;
  if (!statusEl || statusEl.value !== 'pending') return;
  const modeEl = document.querySelector(`[data-action="paid-mode"][data-order-id="${id}"]`) as HTMLSelectElement;
  const inputEl = document.querySelector(`[data-action="paid-amount"][data-order-id="${id}"]`) as HTMLInputElement;
  const mode = modeEl?.value;
  const paid = mode === 'paid' ? rowTotal(id) : Number(inputEl?.value) || 0;
  if (paid > 0) {
    statusEl.value = 'confirmed';
    statusEl.className = 'status-select confirmed';
  }
}

function handlePaidAmountInput(id: string): void {
  autoConfirmIfPaid(id);
}

function handlePaidModeChange(id: string): void {
  const modeEl = document.querySelector(`[data-action="paid-mode"][data-order-id="${id}"]`) as HTMLSelectElement;
  const inputEl = document.querySelector(`[data-action="paid-amount"][data-order-id="${id}"]`) as HTMLInputElement;
  if (!modeEl || !inputEl) return;
  const mode = modeEl.value;
  if (mode === 'paid') {
    inputEl.value = rowTotal(id).toFixed(2);
    inputEl.disabled = true;
  } else {
    inputEl.disabled = false;
    inputEl.focus();
  }
  autoConfirmIfPaid(id);
}

function handleStatusChange(id: string): void {
  const statusEl = document.querySelector(`[data-action="status"][data-order-id="${id}"]`) as HTMLSelectElement;
  if (statusEl) {
    statusEl.className = 'status-select ' + statusEl.value;
  }
}

async function handleSave(id: string, btn: HTMLButtonElement): Promise<void> {
  const statusEl = document.querySelector(`[data-action="status"][data-order-id="${id}"]`) as HTMLSelectElement;
  const paidModeEl = document.querySelector(`[data-action="paid-mode"][data-order-id="${id}"]`) as HTMLSelectElement;
  const paidInputEl = document.querySelector(`[data-action="paid-amount"][data-order-id="${id}"]`) as HTMLInputElement;
  const order = ordersCache[id];
  const deliveryFee = rowDeliveryFee(id);
  const deliveryChanged = !!order && round2(deliveryFee) !== round2(Number(order.delivery_fee) || 0);
  const newTotal = order ? (deliveryChanged ? orderTotalWithDelivery(order, deliveryFee) : Number(order.total)) : 0;
  const paid_amount =
    paidModeEl.value === 'paid'
      ? order
        ? newTotal
        : Number(paidInputEl?.value) || 0
      : Number(paidInputEl?.value) || 0;
  const msgEl = document.getElementById(`ostatus-msg-${id}`) as HTMLElement;
  btn.disabled = true;

  const changes: Record<string, any> = { status: statusEl.value, paid_amount };
  if (deliveryChanged) {
    changes.delivery_fee = round2(deliveryFee);
    changes.total = newTotal;
  }

  const { error } = await getSupabase().from('orders').update(changes).eq('id', id);

  btn.disabled = false;
  if (error) {
    msgEl.style.color = '#e05a5a';
    msgEl.textContent = 'Failed: ' + error.message + (/delivery_fee/i.test(error.message) ? ' (run tools/migration-orders-delivery-discount.sql first)' : '');
  } else {
    const wasPending = !!order && order.status === 'pending';
    if (order) Object.assign(order, changes);
    msgEl.style.color = '#3bd1a0';
    msgEl.textContent = 'Saved ✓';
    setTimeout(() => (msgEl.textContent = ''), 2000);
    loadRevenueDashboard();
    if (!ordersStatusFilter && order && wasPending !== (statusEl.value === 'pending')) {
      setTimeout(loadOrders, 700);
    }
  }
}

// Stubs for 2B/2C buttons — keep layout intact
export function editOrder(_orderId: string): void {
  alert('Edit order — coming in the next step');
}

export function openInvoicePreview(orderId: string): void {
  // Uses window global set by InvoiceModal.astro script
  (window as any).openInvoicePreview?.(orderId);
}

export function openThermalReceipt(orderId: string): void {
  // Uses window global set by InvoiceModal.astro script
  (window as any).openThermalReceipt?.(orderId);
}

function attachOrdersListeners(): void {
  if (ordersListenersAttached) return;
  ordersListenersAttached = true;

  const ordersBody = document.getElementById('ordersBody')!;
  const pendingBody = document.getElementById('pendingOrdersBody')!;

  function getOrderId(target: Element): string | null {
    const row = target.closest('tr[data-order-id]');
    return row?.getAttribute('data-order-id') ?? null;
  }

  // Click delegation for buttons
  function onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const action = target.getAttribute('data-action');
    const orderId = getOrderId(target);
    if (!orderId) return;

    switch (action) {
      case 'save':
        handleSave(orderId, target as HTMLButtonElement);
        break;
      case 'edit':
        editOrder(orderId);
        break;
      case 'invoice':
        openInvoicePreview(orderId);
        break;
      case 'receipt':
        openThermalReceipt(orderId);
        break;
    }
  }

  // Input delegation for delivery fee and paid amount
  function onInput(e: Event): void {
    const target = e.target as HTMLInputElement;
    const action = target.getAttribute('data-action');
    const orderId = getOrderId(target);
    if (!orderId) return;

    if (action === 'delivery') {
      handleDeliveryInput(orderId);
    } else if (action === 'paid-amount') {
      handlePaidAmountInput(orderId);
    }
  }

  // Change delegation for paid mode and status selects
  function onChange(e: Event): void {
    const target = e.target as HTMLSelectElement;
    const action = target.getAttribute('data-action');
    const orderId = getOrderId(target);
    if (!orderId) return;

    if (action === 'paid-mode') {
      handlePaidModeChange(orderId);
    } else if (action === 'status') {
      handleStatusChange(orderId);
    }
  }

  [ordersBody, pendingBody].forEach((container) => {
    container.addEventListener('click', onClick);
    container.addEventListener('input', onInput);
    container.addEventListener('change', onChange);
  });
}

export function initOrders(): void {
  const searchEl = document.getElementById('orderSearch') as HTMLInputElement;
  const filterEl = document.getElementById('orderStatusFilter') as HTMLSelectElement;
  const prevEl = document.getElementById('ordersPrevPage') as HTMLButtonElement;
  const nextEl = document.getElementById('ordersNextPage') as HTMLButtonElement;

  searchEl?.addEventListener('input', (e) => {
    ordersSearch = (e.target as HTMLInputElement).value.trim();
    ordersPage = 0;
    loadOrders();
  });

  filterEl?.addEventListener('change', (e) => {
    ordersStatusFilter = (e.target as HTMLSelectElement).value;
    ordersPage = 0;
    loadOrders();
  });

  prevEl?.addEventListener('click', () => {
    if (ordersPage > 0) {
      ordersPage--;
      loadOrders();
    }
  });

  nextEl?.addEventListener('click', () => {
    ordersPage++;
    loadOrders();
  });
}