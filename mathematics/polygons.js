export function regularPolygonVertices(sides, radius, startAngle = -Math.PI / 2) {
  const n = Math.max(3, Math.floor(Number(sides) || 3));
  const r = Math.max(0.001, Number(radius) || 1);
  return Array.from({ length: n }, (_, i) => {
    const theta = startAngle + 2 * Math.PI * i / n;
    return [r * Math.cos(theta), r * Math.sin(theta)];
  });
}

export function polygonPerimeter(points) {
  return points.reduce((sum, point, i) => {
    const next = points[(i + 1) % points.length];
    return sum + Math.hypot(next[0] - point[0], next[1] - point[1]);
  }, 0);
}

export function polygonArea(points) {
  return Math.abs(points.reduce((sum, point, i) => {
    const next = points[(i + 1) % points.length];
    return sum + point[0] * next[1] - next[0] * point[1];
  }, 0)) / 2;
}
