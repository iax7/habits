import confetti from "canvas-confetti";

export function burst(el: HTMLElement, color: string) {
  const rect = el.getBoundingClientRect();
  const x = (rect.left + rect.width / 2) / window.innerWidth;
  const y = (rect.top + rect.height / 2) / window.innerHeight;
  const colors = [color, color, "#ffffff", "#fde68a", "#fca5a5"];

  confetti({
    particleCount: 70,
    spread: 80,
    startVelocity: 34,
    gravity: 0.9,
    drift: 0.1,
    scalar: 0.9,
    ticks: 180,
    shapes: ["square", "circle"],
    colors,
    origin: { x, y },
    disableForReducedMotion: true,
  });

  for (const angle of [60, 120]) {
    confetti({
      particleCount: 28,
      spread: 55,
      angle,
      startVelocity: 42,
      gravity: 0.9,
      scalar: 0.75,
      ticks: 160,
      shapes: ["square", "circle"],
      colors,
      origin: { x, y },
      disableForReducedMotion: true,
    });
  }
}

export function celebrateAll(color = "#22c55e") {
  const colors = [color, "#ffffff", "#fde68a", "#a7f3d0", "#fca5a5"];
  const common = {
    gravity: 0.9,
    shapes: ["square", "circle"] as ("square" | "circle")[],
    colors,
    disableForReducedMotion: true,
  };

  confetti({
    ...common,
    particleCount: 130,
    spread: 100,
    startVelocity: 46,
    scalar: 1,
    ticks: 240,
    origin: { x: 0.5, y: 0.65 },
  });

  for (const [angle, x] of [
    [60, 0],
    [120, 1],
  ] as const) {
    confetti({
      ...common,
      particleCount: 55,
      angle,
      spread: 65,
      startVelocity: 55,
      scalar: 0.9,
      ticks: 200,
      origin: { x, y: 0.85 },
    });
  }
}
