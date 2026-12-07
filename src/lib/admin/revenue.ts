import { getSupabase } from '../supabase';

export async function loadRevenueDashboard(): Promise<void> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('orders')
    .select('total, created_at')
    .in('status', ['confirmed', 'shipped']);

  if (error) {
    console.error('Failed to load revenue:', error);
    return;
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const today = { rev: 0, count: 0 };
  const week = { rev: 0, count: 0 };
  const month = { rev: 0, count: 0 };
  const all = { rev: 0, count: 0 };

  (data || []).forEach((o) => {
    const d = new Date(o.created_at);
    const total = Number(o.total) || 0;
    all.rev += total;
    all.count++;
    if (d >= startOfMonth) {
      month.rev += total;
      month.count++;
    }
    if (d >= startOfWeek) {
      week.rev += total;
      week.count++;
    }
    if (d >= startOfToday) {
      today.rev += total;
      today.count++;
    }
  });

  setRevenueCard('today', today);
  setRevenueCard('week', week);
  setRevenueCard('month', month);
  setRevenueCard('all', all);
}

export function setRevenueCard(key: string, { rev, count }: { rev: number; count: number }): void {
  const revEl = document.getElementById(`rev-${key}`);
  const countEl = document.getElementById(`rev-${key}-count`);
  if (revEl) revEl.textContent = '$' + rev.toFixed(2);
  if (countEl) countEl.textContent = `${count} order${count === 1 ? '' : 's'}`;
}