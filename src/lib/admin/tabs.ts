const TAB_TITLES: Record<string, string> = {
  overview: 'Overview',
  products: 'Products',
  inventory: 'Inventory',
  addproduct: 'Add Product',
  resin: 'Resin',
};

export function switchTab(tab: string): void {
  document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn as HTMLElement).dataset.tab === tab);
  });
  document.querySelectorAll('.admin-tab-panel').forEach((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  const panel = document.getElementById(`tab-${tab}`);
  if (panel) panel.style.display = 'block';
  const titleEl = document.getElementById('adminPageTitle');
  if (titleEl) titleEl.textContent = TAB_TITLES[tab] || '';
}

export function initTabs(): void {
  document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab((btn as HTMLElement).dataset.tab!);
    });
  });
}