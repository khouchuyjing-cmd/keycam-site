import { getSupabase } from '../supabase';

function isoToLocalInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function loadFestivalDiscountSettings(): Promise<void> {
  const { data, error } = await getSupabase()
    .from('store_settings')
    .select('festival_discount_mode, festival_discount_percent, festival_discount_label, festival_discount_starts_at, festival_discount_ends_at')
    .eq('id', 1)
    .maybeSingle();

  const modeEl = document.getElementById('festivalDiscountMode') as HTMLInputElement;
  const pctEl = document.getElementById('festivalDiscountPercent') as HTMLInputElement;
  const labelEl = document.getElementById('festivalDiscountLabel') as HTMLInputElement;
  const startEl = document.getElementById('festivalDiscountStart') as HTMLInputElement;
  const endEl = document.getElementById('festivalDiscountEnd') as HTMLInputElement;
  const statusEl = document.getElementById('festivalDiscountStatus') as HTMLElement;

  if (error) {
    statusEl.style.color = '#e05a5a';
    statusEl.textContent = 'Failed to load: ' + error.message;
    return;
  }
  if (modeEl) modeEl.checked = data ? !!data.festival_discount_mode : false;
  if (pctEl) pctEl.value = data && data.festival_discount_percent != null ? String(Number(data.festival_discount_percent)) : '20';
  if (labelEl) labelEl.value = (data && data.festival_discount_label) || 'Pchum Ben Festival Sale';
  if (startEl) startEl.value = isoToLocalInputValue(data?.festival_discount_starts_at ?? null);
  if (endEl) endEl.value = isoToLocalInputValue(data?.festival_discount_ends_at ?? null);
}

export function initFestivalDiscount(): void {
  const btn = document.getElementById('saveFestivalDiscountBtn') as HTMLButtonElement;
  const statusEl = document.getElementById('festivalDiscountStatus') as HTMLElement;

  btn?.addEventListener('click', async () => {
    const festival_discount_mode = (document.getElementById('festivalDiscountMode') as HTMLInputElement).checked;
    const pct = Number((document.getElementById('festivalDiscountPercent') as HTMLInputElement).value) || 0;
    const festival_discount_percent = Math.max(0, Math.min(100, pct));
    const festival_discount_label = (document.getElementById('festivalDiscountLabel') as HTMLInputElement).value.trim() || 'Pchum Ben Festival Sale';
    const startRaw = (document.getElementById('festivalDiscountStart') as HTMLInputElement).value;
    const endRaw = (document.getElementById('festivalDiscountEnd') as HTMLInputElement).value;
    const festival_discount_starts_at = startRaw ? new Date(startRaw).toISOString() : null;
    const festival_discount_ends_at = endRaw ? new Date(endRaw).toISOString() : null;

    btn.disabled = true;
    statusEl.style.color = '#8a9a9f';
    statusEl.textContent = 'Saving…';

    const { error } = await getSupabase()
      .from('store_settings')
      .update({ festival_discount_mode, festival_discount_percent, festival_discount_label, festival_discount_starts_at, festival_discount_ends_at })
      .eq('id', 1);

    btn.disabled = false;
    if (error) {
      statusEl.style.color = '#e05a5a';
      statusEl.textContent = 'Failed: ' + error.message;
    } else {
      statusEl.style.color = '#3bd1a0';
      statusEl.textContent = 'Saved ✓ — live on the storefront now';
      setTimeout(() => (statusEl.textContent = ''), 3000);
    }
  });
}