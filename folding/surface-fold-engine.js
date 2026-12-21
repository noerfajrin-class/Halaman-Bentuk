import { createVertexFoldState } from './vertex-fold-engine.js';

const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;

function symmetricEigenSystem(THREE, matrix) {
  const a = matrix.map(row => row.slice()), vectors = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let iteration = 0; iteration < 24; iteration++) {
    let p = 0, q = 1;
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (Math.abs(a[i][j]) > Math.abs(a[p][q])) [p, q] = [i, j];
    if (Math.abs(a[p][q]) < 1e-12) break;
    const angle = .5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(angle), s = Math.sin(angle);
    const app = c * c * a[p][p] - 2 * s * c * a[p][q] + s * s * a[q][q];
    const aqq = s * s * a[p][p] + 2 * s * c * a[p][q] + c * c * a[q][q];
    const apq = 0;
    for (let k = 0; k < 3; k++) if (k !== p && k !== q) {
      const akp = c * a[k][p] - s * a[k][q], akq = s * a[k][p] + c * a[k][q];
      a[k][p] = a[p][k] = akp; a[k][q] = a[q][k] = akq;
    }
    for (let k = 0; k < 3; k++) { const vkp = c * vectors[k][p] - s * vectors[k][q], vkq = s * vectors[k][p] + c * vectors[k][q]; vectors[k][p] = vkp; vectors[k][q] = vkq; }
    a[p][p] = app; a[q][q] = aqq; a[p][q] = a[q][p] = apq;
  }
  return [0, 1, 2].map(index => ({ value: a[index][index], vector: new THREE.Vector3(vectors[0][index], vectors[1][index], vectors[2][index]) })).sort((x, y) => x.value - y.value);
}

function fitSphere(points) {
  if (points.length < 6) return null;
  const sums = Array.from({ length: 4 }, () => Array(5).fill(0));
  for (const p of points) {
    const v = [p.x, p.y, p.z, 1], target = -(p.x * p.x + p.y * p.y + p.z * p.z);
    for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) sums[i][j] += v[i] * v[j]; sums[i][4] += v[i] * target; }
  }
  for (let i = 0; i < 4; i++) {
    let pivot = i; for (let j = i + 1; j < 4; j++) if (Math.abs(sums[j][i]) > Math.abs(sums[pivot][i])) pivot = j;
    if (Math.abs(sums[pivot][i]) < 1e-12) return null;
    [sums[i], sums[pivot]] = [sums[pivot], sums[i]];
    const scale = sums[i][i]; for (let k = i; k < 5; k++) sums[i][k] /= scale;
    for (let j = 0; j < 4; j++) if (j !== i) { const factor = sums[j][i]; for (let k = i; k < 5; k++) sums[j][k] -= factor * sums[i][k]; }
  }
  const center = { x: -sums[0][4] / 2, y: -sums[1][4] / 2, z: -sums[2][4] / 2 };
  const radiusSquared = center.x ** 2 + center.y ** 2 + center.z ** 2 - sums[3][4];
  if (!(radiusSquared > 0)) return null;
  const radius = Math.sqrt(radiusSquared), deviations = points.map(p => Math.abs(Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z) - radius));
  return { center, radius, error: Math.max(...deviations) };
}

function componentBoundaryCount(edges) {
  const graph = new Map();
  for (const [a, b] of edges) { if (!graph.has(a)) graph.set(a, new Set()); if (!graph.has(b)) graph.set(b, new Set()); graph.get(a).add(b); graph.get(b).add(a); }
  const seen = new Set(); let count = 0;
  for (const start of graph.keys()) {
    if (seen.has(start)) continue;
    count++; const queue = [start]; seen.add(start);
    while (queue.length) for (const next of graph.get(queue.shift())) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  }
  return count;
}

function recognizeLogicalSurfaces(THREE, base) {
  const triangleCount = base.triangles.length, edgeOwners = new Map(), faceForTriangle = new Array(triangleCount).fill(-1);
  base.faces.forEach((face, faceId) => face.members.forEach(triangleId => { faceForTriangle[triangleId] = faceId; }));
  base.triangles.forEach((triangle, triangleId) => {
    for (let i = 0; i < 3; i++) {
      const a = triangle.ids[i], b = triangle.ids[(i + 1) % 3], key = edgeKey(a, b);
      if (!edgeOwners.has(key)) edgeOwners.set(key, []);
      edgeOwners.get(key).push({ triangleId, a, b });
    }
  });
  const cosine = Math.cos(THREE.MathUtils.degToRad(24)), triangleSurface = new Array(triangleCount).fill(-1), surfaces = [];
  for (let seed = 0; seed < triangleCount; seed++) {
    if (triangleSurface[seed] >= 0) continue;
    const id = surfaces.length, queue = [seed], members = []; triangleSurface[seed] = id;
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor]; members.push(current);
      const triangle = base.triangles[current];
      for (let i = 0; i < 3; i++) {
        const owners = edgeOwners.get(edgeKey(triangle.ids[i], triangle.ids[(i + 1) % 3])) || [];
        if (owners.length !== 2) continue;
        const other = owners[0].triangleId === current ? owners[1].triangleId : owners[0].triangleId;
        if (triangleSurface[other] >= 0 || triangle.normal.dot(base.triangles[other].normal) < cosine) continue;
        triangleSurface[other] = id; queue.push(other);
      }
    }
    const vertexIds = [...new Set(members.flatMap(triangleId => base.triangles[triangleId].ids))], points = vertexIds.map(vertexId => base.vertices[vertexId]);
    const normals = members.map(triangleId => base.triangles[triangleId].normal), referenceNormal = normals[0];
    const planar = normals.every(normal => referenceNormal.dot(normal) > .99999) && points.every(point => Math.abs(referenceNormal.dot(point.clone().sub(points[0]))) <= base.tolerance * 8);
    let type = 'curved', approximationError = 0;
    if (planar) type = 'planar';
    else {
      const sphere = fitSphere(points), scale = Math.max(base.diagonal, 1);
      if (sphere && sphere.error <= scale * .008) { type = 'spherical'; approximationError = sphere.error; }
      else {
        const mean = normals.reduce((sum, normal) => sum.add(normal), new THREE.Vector3()).normalize();
        const covariance = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (const normal of normals) { const v = [normal.x - mean.x, normal.y - mean.y, normal.z - mean.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) covariance[i][j] += v[i] * v[j] / normals.length; }
        const eigen = symmetricEigenSystem(THREE, covariance);
        if (eigen[2].value > 1e-8 && eigen[0].value / eigen[2].value < .08) {
          const axis = eigen[0].vector;
          const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
          const axial = points.map(point => point.clone().sub(center).dot(axis)), radii = points.map((point, index) => point.clone().sub(center).addScaledVector(axis, -axial[index]).length());
          const meanRadius = radii.reduce((sum, value) => sum + value, 0) / radii.length, radialSpread = Math.sqrt(radii.reduce((sum, value) => sum + (value - meanRadius) ** 2, 0) / radii.length) / Math.max(meanRadius, 1e-9);
          const meanAxial = axial.reduce((sum, value) => sum + value, 0) / axial.length, meanR = meanRadius;
          const varianceAxial = axial.reduce((sum, value) => sum + (value - meanAxial) ** 2, 0), slope = varianceAxial > 1e-12 ? axial.reduce((sum, value, index) => sum + (value - meanAxial) * (radii[index] - meanR), 0) / varianceAxial : 0;
          const intercept = meanR - slope * meanAxial, residual = Math.sqrt(radii.reduce((sum, value, index) => sum + (value - (intercept + slope * axial[index])) ** 2, 0) / radii.length) / Math.max(meanRadius, 1e-9);
          type = radialSpread < .035 ? 'cylindrical' : (Math.abs(slope) > .015 && residual < .045 ? 'conical' : 'elliptical');
          approximationError = meanRadius * (type === 'cylindrical' ? radialSpread : residual);
        }
      }
    }
    const membersSet = new Set(members), boundaryEdges = [], adjacent = new Set();
    for (const [key, owners] of edgeOwners) {
      const inside = owners.filter(owner => membersSet.has(owner.triangleId));
      if (!inside.length) continue;
      if (inside.length !== owners.length) boundaryEdges.push(key.split(':').map(Number));
      for (const owner of owners) if (!membersSet.has(owner.triangleId)) adjacent.add(triangleSurface[owner.triangleId]);
    }
    const boundaryCount = componentBoundaryCount(boundaryEdges), center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
    const outwardScore = members.reduce((sum, triangleId) => { const triangle = base.triangles[triangleId], centroid = triangle.ids.reduce((p, vertexId) => p.add(base.vertices[vertexId]), new THREE.Vector3()).multiplyScalar(1 / 3); return sum + triangle.normal.dot(centroid.sub(center)); }, 0);
    surfaces.push({ id, surfaceId: `surface-${id + 1}`, type, approximationError, triangleIds: members, faceIds: [...new Set(members.map(triangleId => faceForTriangle[triangleId]))], vertexIds, boundaryEdges, innerBoundaries: Math.max(0, boundaryCount - 1), adjacentSurfaceIds: adjacent, originalVertices: vertexIds.map(vertexId => ({ vertexId, position: base.vertices[vertexId].clone() })), unfoldedVertices: [], transformationHistory: [], convexity: outwardScore < 0 ? 'concave' : 'convex' });
  }
  surfaces.forEach(surface => { surface.adjacentSurfaceIds = new Set(); });
  for (const owners of edgeOwners.values()) if (owners.length === 2) {
    const a = triangleSurface[owners[0].triangleId], b = triangleSurface[owners[1].triangleId];
    if (a !== b) { surfaces[a].adjacentSurfaceIds.add(surfaces[b].surfaceId); surfaces[b].adjacentSurfaceIds.add(surfaces[a].surfaceId); }
  }
  for (const surface of surfaces) surface.adjacentSurfaceIds = [...surface.adjacentSurfaceIds];
  const surfaceForTriangle = triangleSurface;
  base.faces.forEach(face => { face.logicalSurfaceId = surfaces[surfaceForTriangle[face.members[0]]]?.surfaceId || null; });
  for (const surface of surfaces) for (const faceId of surface.faceIds) {
    const face = base.faces[faceId];
    for (const vertexId of face.vertexIds) { const p = face.map.get(vertexId); surface.unfoldedVertices.push({ vertexId, faceId, position: [p[0], 0, -p[1]] }); }
  }
  return surfaces;
}

export function createSurfaceFoldState(THREE, root, options = {}) {
  const meshState = createVertexFoldState(THREE, root, options), surfaces = recognizeLogicalSurfaces(THREE, meshState);
  const state = {
    ...meshState,
    mode: 'surface',
    meshState,
    surfaces,
    logicalSurfaceCount: surfaces.length,
    panelCount: meshState.faces.length,
    get validation() { return meshState.validation; },
    set validation(value) { meshState.validation = value; },
    apply(progress, targetMeshes = []) {
      const matrices = meshState.apply(progress, targetMeshes);
      const t = Math.max(0, Math.min(1, progress));
      for (const surface of surfaces) {
        const history = surface.transformationHistory, last = history.at(-1);
        if (!last || t === 0 || t === 1 || Math.abs(t - last.progress) >= .05) {
          history.push({ progress: t, faceMatrices: surface.faceIds.map(faceId => matrices[faceId].clone()) });
          if (history.length > 24) history.splice(1, history.length - 24);
        }
      }
      if (t === 1 && meshState.validation) {
        let sourceArea = 0, flatArea = 0;
        for (const face of meshState.faces) for (const triangle of face._triangles) {
          sourceArea += triangle.area;
          const points = triangle.ids.map(vertexId => face.map.get(vertexId));
          flatArea += Math.abs((points[1][0] - points[0][0]) * (points[2][1] - points[0][1]) - (points[1][1] - points[0][1]) * (points[2][0] - points[0][0])) * .5;
        }
        meshState.validation.surfaceAreaError = Math.abs(sourceArea - flatArea);
      }
      return matrices;
    },
    getSurfaceSummary() {
      const counts = surfaces.reduce((result, surface) => { result[surface.type] = (result[surface.type] || 0) + 1; return result; }, {});
      const kinds = Object.entries(counts).map(([type, count]) => `${count} ${type}`).join(', ');
      const approximation = surfaces.filter(surface => surface.type !== 'planar').reduce((max, surface) => Math.max(max, surface.approximationError), 0);
      return `Surface-Based: ${surfaces.length} logical surface (${kinds}); ${meshState.faces.length} panel mesh; ${meshState.components.length} sheet. Vertex ID tetap dipertahankan. Permukaan lengkung memakai panel mesh sebagai aproksimasi; error fit permukaan maksimum ${approximation.toExponential(2)} cm.`;
    }
  };
  return state;
}
