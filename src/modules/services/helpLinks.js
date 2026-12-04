/** Opens the EUDR Help and FAQ page at a section (the dashboard listens for the event: CropDashboardLayout). */
export const openHelp = (section = '') => {
  try { sessionStorage.setItem('fi_help_section', section); } catch { /* storage blocked: the page opens at the top */ }
  window.dispatchEvent(new CustomEvent('fi:open-help', { detail: { section } }));
};
