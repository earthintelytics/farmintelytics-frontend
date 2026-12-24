/**
 * Escape closes the window on top (a dialog with role="dialog" or "alertdialog" and aria-modal), as clicking beside it
 * does. A window that closes itself on Escape is left to do so: the backdrop is clicked only if the window is still
 * open a moment later, so one key press never closes two windows.
 */
export function installEscapeCloses() {
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const open = document.querySelectorAll('[aria-modal="true"][role="dialog"], [aria-modal="true"][role="alertdialog"]');
    const top = open[open.length - 1];
    if (!top) return;
    setTimeout(() => {
      // The backdrop closes the window when it is the element clicked; a panel inside it ignores the click.
      if (top.isConnected) top.click();
    }, 0);
  });
}
