export const TAU = 2 * Math.PI;

export function degreesToRadians(degrees) {
  return Number(degrees) * Math.PI / 180;
}

export function radiansToDegrees(radians) {
  return Number(radians) * 180 / Math.PI;
}

export function polarPoint(radius, angle, center = [0, 0]) {
  return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
}

export function regularPolygonCoordinates(sides, radius, startAngle = -Math.PI / 2) {
  const n = Math.max(3, Math.floor(Number(sides) || 3));
  return Array.from({ length: n }, (_, i) => polarPoint(radius, startAngle + TAU * i / n));
}

export function arcLength(radius, angleRadians) {
  return Math.abs(Number(radius) * Number(angleRadians));
}

export function angleFromArcLength(radius, length) {
  if (!(Number(radius) > 0)) throw new Error('Radius harus lebih besar dari nol.');
  return Number(length) / Number(radius);
}
