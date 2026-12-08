const STEPS: Record<string, number> = {
  ArrowLeft: -5,
  ArrowDown: -5,
  ArrowRight: 5,
  ArrowUp: 5,
  PageDown: -10,
  PageUp: 10,
};

const clamp = (n: number) => Math.min(100, Math.max(0, n));

export function nextSliderValue(current: number, key: string): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return 100;
  const step = STEPS[key];
  return step === undefined ? null : clamp(current + step);
}

export function percentFromPointer(clientX: number, left: number, width: number): number {
  if (width <= 0) return 0;
  return Math.round(clamp(((clientX - left) / width) * 100) * 10) / 10;
}
