export async function celebrateInquiry(dialog: HTMLDialogElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  if (!dialog.open || dialog.querySelector<HTMLElement>('[data-success]')!.hidden) return;

  const canvas = dialog.querySelector('canvas')!;
  const burst = confetti.create(canvas, { resize: true });
  dialog.addEventListener('close', () => burst.reset(), { once: true });
  const bounds = dialog.getBoundingClientRect();
  const compact = canvas.clientWidth <= 620;
  const x = (bounds.left + 8) / canvas.clientWidth;
  const y = Math.min(bounds.bottom / canvas.clientHeight, 0.62);
  const options = {
    colors: ['#0092fd', '#66befe', '#005898', '#27d7bd', '#ffbf47', '#ff6484'],
    particleCount: compact ? 26 : 42,
    spread: 74,
    startVelocity: compact ? 28 : 36,
    ticks: 100,
    scalar: 0.85,
  };
  const angle = compact ? 65 : 92;
  burst({ ...options, angle, origin: { x, y } });
  burst({ ...options, angle: 180 - angle, origin: { x: 1 - x, y } });
}
