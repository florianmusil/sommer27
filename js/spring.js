// Kleine Feder-Physik nach Apples Parametern (response, dampingRatio).
// Startet immer vom aktuellen Wert und übernimmt die Geschwindigkeit, ist also jederzeit unterbrechbar.

export function animateSpring({ from, to, velocity = 0, response = 0.4, damping = 1, onUpdate, onDone }) {
  const stiffness = Math.pow((2 * Math.PI) / response, 2);
  const friction = (4 * Math.PI * damping) / response;
  let x = from;
  let v = velocity;
  let last = performance.now();
  let frame = 0;
  let stopped = false;

  const step = (now) => {
    if (stopped) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 1 / 30));
    last = now;
    const substeps = 4;
    const h = dt / substeps;
    for (let i = 0; i < substeps; i++) {
      const a = -stiffness * (x - to) - friction * v;
      v += a * h;
      x += v * h;
    }
    if (Math.abs(v) < 2 && Math.abs(x - to) < 0.5) {
      onUpdate(to);
      onDone?.();
      return;
    }
    onUpdate(x);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
    },
    get value() {
      return x;
    },
    get velocity() {
      return v;
    },
  };
}

// Wohin ein Wurf mit dieser Geschwindigkeit (px/s) ausrollen würde (Apples Formel).
export function project(velocity, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Weicher Widerstand jenseits einer Grenze.
export function rubberband(overshoot, dimension, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
