const edgeKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`;

function collectTriangles(THREE, root, weldTolerance) {
  root.updateWorldMatrix?.(true, true);
  const meshes = [];
  if (root.isMesh) meshes.push(root);
  else root.traverse?.(node => { if (node.isMesh) meshes.push(node); });
  const positions = [], faces = [], pointMap = new Map();
  for (const mesh of meshes) {
    mesh.updateWorldMatrix?.(true, false);
    const attr = mesh.geometry?.attributes?.position;
    if (!attr) continue;
    const indices = mesh.geometry.index?.array;
    const count = indices?.length ?? attr.count;
    const read = i => new THREE.Vector3(attr.getX(indices ? indices[i] : i), attr.getY(indices ? indices[i] : i), attr.getZ(indices ? indices[i] : i)).applyMatrix4(mesh.matrixWorld);
    const vertex = point => {
      const key = [point.x, point.y, point.z].map(v => Math.round(v / weldTolerance)).join(':');
      if (!pointMap.has(key)) { pointMap.set(key, positions.length); positions.push(point); }
      return pointMap.get(key);
    };
    const { start, count: visible } = mesh.geometry.drawRange;
    for (let i = start; i + 2 < Math.min(count, start + visible); i += 3) {
      const ids = [vertex(read(i)), vertex(read(i + 1)), vertex(read(i + 2))];
      if (new Set(ids).size < 3) continue;
      const a = positions[ids[0]], b = positions[ids[1]], c = positions[ids[2]];
      if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() < weldTolerance ** 4) continue;
      faces.push({ ids });
    }
  }
  const unique = new Map();
  for (const face of faces) unique.set([...face.ids].sort((a, b) => a - b).join(':'), face);
  return { vertices: positions, triangles: [...unique.values()] };
}

// Boolean operations may leave a long edge opposite several shorter edges.
// Split only unmatched edges, preserving triangle winding and all source points.
function joinBoundaryEdges(vertices,triangles,tolerance){
  const edges=new Map();
  for(const {ids} of triangles)for(let i=0;i<3;i++){
    const a=ids[i],b=ids[(i+1)%3],key=edgeKey(a,b);
    if(edges.has(key))edges.set(key,null);
    else edges.set(key,[a,b]);
  }
  const boundary=[...edges.values()].filter(Boolean);
  const ends=[...new Set(boundary.flat())];
  const splits=new Map();
  for(const [a,b] of boundary){
    const p=vertices[a],axis=vertices[b].clone().sub(p),length=axis.length();
    axis.normalize();
    const cuts=[];
    for(const id of ends){
      if(id===a||id===b)continue;
      const v=vertices[id];
      const dx=v.x-p.x,dy=v.y-p.y,dz=v.z-p.z;
      const t=dx*axis.x+dy*axis.y+dz*axis.z;
      if(t<=tolerance||t>=length-tolerance)continue;
      if((dx-t*axis.x)**2+(dy-t*axis.y)**2+(dz-t*axis.z)**2<tolerance**2)cuts.push({id,t});
    }
    if(cuts.length)splits.set(edgeKey(a,b),[a,...cuts.sort((x,y)=>x.t-y.t).map(v=>v.id),b]);
  }
  for(let i=0;i<triangles.length;i++){
    const ids=triangles[i].ids;
    for(let j=0;j<3;j++){
      const a=ids[j],b=ids[(j+1)%3],opposite=ids[(j+2)%3];
      const line=splits.get(edgeKey(a,b));
      if(!line||line.includes(opposite))continue;
      splits.delete(edgeKey(a,b));
      if(line[0]!==a)line.reverse();
      triangles[i]={ids:[line[0],line[1],opposite]};
      for(let k=2;k<line.length;k++)triangles.push({ids:[line[k-1],line[k],opposite]});
      i--;
      break;
    }
  }
}

function buildTopology(THREE, vertices, triangles, tolerance, keepLink) {
  const edges = new Map();
  triangles.forEach((face, faceId) => {
    for (let i = 0; i < 3; i++) {
      const a = face.ids[i], b = face.ids[(i + 1) % 3], key = edgeKey(a, b);
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push({ faceId, a, b });
    }
  });
  const adjacency = triangles.map(() => []);
  for (const [key, owners] of edges) if (owners.length === 2) {
    const [a, b] = owners;
    adjacency[a.faceId].push({ faceId: b.faceId, sameDirection: a.a === b.a, key });
    adjacency[b.faceId].push({ faceId: a.faceId, sameDirection: a.a === b.a, key });
  }
  const flip = Array(triangles.length).fill(null), components = [];
  for (let seed = 0; seed < triangles.length; seed++) {
    if (flip[seed] !== null) continue;
    flip[seed] = false;
    const queue = [seed], members = [];
    while (queue.length) {
      const id = queue.shift(); members.push(id);
      for (const link of adjacency[id]) {
        const expected = flip[id] !== link.sameDirection;
        if (flip[link.faceId] === null) { flip[link.faceId] = expected; queue.push(link.faceId); }
      }
    }
    components.push(members);
  }
  triangles.forEach((face, id) => {
    if (flip[id]) [face.ids[1], face.ids[2]] = [face.ids[2], face.ids[1]];
    const [a, b, c] = face.ids.map(vertex => vertices[vertex]);
    face.normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    face.area = b.clone().sub(a).cross(c.clone().sub(a)).length() * .5;
  });

  const patchOf = Array(triangles.length).fill(-1), patches = [];
  for (let seed = 0; seed < triangles.length; seed++) {
    if (patchOf[seed] >= 0) continue;
    const id = patches.length, queue = [seed], members = [seed];
    patchOf[seed] = id;
    const origin = vertices[triangles[seed].ids[0]], normal = triangles[seed].normal;
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      for (const link of adjacency[current]) {
        const other = link.faceId, candidate = triangles[other];
        if (patchOf[other] >= 0 || normal.dot(candidate.normal) < 1 - 1e-7) continue;
        if (Math.abs(normal.dot(vertices[candidate.ids[0]].clone().sub(origin))) > tolerance * 4) continue;
        patchOf[other] = id; queue.push(other); members.push(other);
      }
    }
    const vertexIds = [...new Set(members.flatMap(faceId => triangles[faceId].ids))];
    const patchNormal = members.reduce((sum, faceId) => sum.add(triangles[faceId].normal), new THREE.Vector3()).normalize();
    const patchArea = members.reduce((sum, faceId) => sum + triangles[faceId].area, 0);
    const frameOrigin = vertices[vertexIds[0]], u = vertices[vertexIds[1]].clone().sub(frameOrigin).normalize(), v = patchNormal.clone().cross(u).normalize();
    const map = new Map(vertexIds.map(vertexId => {
      const delta = vertices[vertexId].clone().sub(frameOrigin);
      return [vertexId, [delta.dot(u), delta.dot(v)]];
    }));
    patches.push({ id, members, vertexIds, normal: patchNormal, area: patchArea, origin: frameOrigin, u, v, map, links: [], parent: -1, parentLink: null });
  }
  const patchLinks = new Map();
  for (const [key, owners] of edges) {
    if (owners.length !== 2) continue;
    const a = patchOf[owners[0].faceId], b = patchOf[owners[1].faceId];
    if (a === b) continue;
    const [u, v] = key.split(':').map(Number);
    const link = { id: key, a, b, u, v, length: vertices[u].distanceTo(vertices[v]) };
    patchLinks.set(key, link); patches[a].links.push(link); patches[b].links.push(link);
  }
  if (keepLink) {
    const retained=new Set();
    for(const link of patchLinks.values())if(keepLink(link,patches,vertices))retained.add(link);
    for(const patch of patches)patch.links=patch.links.filter(link=>retained.has(link));
  }
  const patchComponents = [], seenPatches = new Set();
  for (const patch of patches) {
    if (seenPatches.has(patch.id)) continue;
    const queue = [patch.id], members = []; seenPatches.add(patch.id);
    while (queue.length) {
      const current = patches[queue.shift()]; members.push(current.id);
      for (const link of current.links) {
        const next = link.a === current.id ? link.b : link.a;
        if (!seenPatches.has(next)) { seenPatches.add(next); queue.push(next); }
      }
    }
    patchComponents.push(members);
  }
  return { edges, adjacency, patches, components: patchComponents, triangleComponents: components, patchOf, patchLinks };
}

function boundaryLoops(patch, edges, triangles, patchOf) {
  const boundary = [];
  for (const faceId of patch.members) {
    const ids = triangles[faceId].ids;
    for (let i = 0; i < 3; i++) {
      const a = ids[i], b = ids[(i + 1) % 3], owners = edges.get(edgeKey(a, b)) || [];
      if (owners.filter(owner => patchOf[owner.faceId] === patch.id).length === 1) boundary.push([a, b]);
    }
  }
  const incident = new Map();
  boundary.forEach((edge, i) => edge.forEach(id => { if (!incident.has(id)) incident.set(id, []); incident.get(id).push(i); }));
  const unused = new Set(boundary.map((_, i) => i)), loops = [];
  while (unused.size) {
    const index = unused.values().next().value, edge = boundary[index], loop = [edge[0], edge[1]];
    unused.delete(index);
    let current = edge[1], guard = 0;
    while (current !== loop[0] && guard++ <= boundary.length + 1) {
      const next = (incident.get(current) || []).find(i => unused.has(i));
      if (next === undefined) break;
      const nextEdge = boundary[next]; current = nextEdge[0] === current ? nextEdge[1] : nextEdge[0];
      if (current !== loop[0]) loop.push(current);
      unused.delete(next);
    }
    if (loop.length >= 3 && current === loop[0]) loops.push(loop);
  }
  return loops;
}

function unfoldPatches(THREE, patches, components, vertices, tolerance) {
  const treeLinks = [];
  let offsetX = 0;
  for (const component of components) {
    const rootId = component.reduce((best, id) => patches[id].area > patches[best].area ? id : best, component[0]);
    const root = patches[rootId]; root.parent = -1;
    const first = root.map.get(root.vertexIds[0]);
    for (const id of root.vertexIds) { const p = root.map.get(id); root.map.set(id, [p[0] - first[0] + offsetX, p[1] - first[1]]); }
    const visited = new Set([rootId]), queue = [rootId];
    let right = Math.max(...root.vertexIds.map(id => root.map.get(id)[0]));
    while (queue.length) {
      const parent = patches[queue.shift()];
      for (const link of [...parent.links].sort((a, b) => b.length - a.length)) {
        const childId = link.a === parent.id ? link.b : link.a;
        if (visited.has(childId)) continue;
        const child = patches[childId], pa = parent.map.get(link.u), pb = parent.map.get(link.v), ca = child.map.get(link.u), cb = child.map.get(link.v);
        if (!pa || !pb || !ca || !cb) continue;
        const sourceAngle = Math.atan2(cb[1] - ca[1], cb[0] - ca[0]), targetAngle = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
        const angle = targetAngle - sourceAngle, c = Math.cos(angle), s = Math.sin(angle);
        for (const id of child.vertexIds) { const [x, y] = child.map.get(id), dx = x - ca[0], dy = y - ca[1]; child.map.set(id, [pa[0] + dx * c - dy * s, pa[1] + dx * s + dy * c]); }
        const aligned = child.map.get(link.v), sx = pb[0] - aligned[0], sy = pb[1] - aligned[1];
        for (const id of child.vertexIds) { const p = child.map.get(id); child.map.set(id, [p[0] + sx, p[1] + sy]); }
        child.parent = parent.id; child.parentLink = link; visited.add(childId); queue.push(childId); treeLinks.push({ ...link, parent: parent.id, child: childId });
        right = Math.max(right, ...child.vertexIds.map(id => child.map.get(id)[0]));
      }
    }
    component.rootId = rootId;
    offsetX = right + Math.max(2, Math.sqrt(root.area) * .3, tolerance * 10);
  }
  return treeLinks;
}

function targetMatrix(THREE, patch, vertices) {
  const ids = patch.vertexIds.slice(0, 3);
  const flatPoints = ids.map(id => { const point = patch.map.get(id); return new THREE.Vector3(point[0], 0, -point[1]); });
  const sourcePoints = ids.map(id => vertices[id]);
  const flatU = flatPoints[1].clone().sub(flatPoints[0]).normalize();
  const flatNormal = flatPoints[1].clone().sub(flatPoints[0]).cross(flatPoints[2].clone().sub(flatPoints[0])).normalize();
  const flatV = flatNormal.clone().cross(flatU).normalize();
  const sourceU = sourcePoints[1].clone().sub(sourcePoints[0]).normalize();
  const sourceNormal = sourcePoints[1].clone().sub(sourcePoints[0]).cross(sourcePoints[2].clone().sub(sourcePoints[0])).normalize();
  const sourceV = sourceNormal.clone().cross(sourceU).normalize();
  const from = new THREE.Matrix4().makeBasis(flatU, flatNormal, flatV);
  const to = new THREE.Matrix4().makeBasis(sourceU, sourceNormal, sourceV);
  const matrix = to.multiply(from.invert());
  const mapped = flatPoints[0].clone().applyMatrix4(matrix);
  matrix.setPosition(sourcePoints[0].clone().sub(mapped));
  return matrix;
}

function flatNormal(THREE, patch, triangles) {
  const ids = triangles[0].ids.map(id => patch.map.get(id));
  const a = new THREE.Vector3(ids[0][0], 0, -ids[0][1]), b = new THREE.Vector3(ids[1][0], 0, -ids[1][1]), c = new THREE.Vector3(ids[2][0], 0, -ids[2][1]);
  return b.sub(a).cross(c.sub(a)).normalize();
}

function signedAngle(axis, from, to) { return Math.atan2(axis.dot(from.clone().cross(to)), from.dot(to)); }

function buildTransforms(THREE, faces, components, progress, moveRoots) {
  const matrices = Array(faces.length);
  for (const component of components) {
    const root = faces[component.rootId]; matrices[root.id] = root.target.clone();
    if (moveRoots && progress < 1) {
      const q = new THREE.Quaternion().setFromRotationMatrix(root.target);
      const [x,y] = root.map.get(root.vertexIds[0]);
      const pivot = new THREE.Vector3(x,0,-y);
      const pos = pivot.clone().lerp(pivot.clone().applyMatrix4(root.target),progress);
      const turn = new THREE.Quaternion().slerp(q,progress);
      matrices[root.id].makeRotationFromQuaternion(turn).setPosition(pos.sub(pivot.applyQuaternion(turn)));
    }
    const queue = [root.id];
    while (queue.length) {
      const parent = faces[queue.shift()];
      for (const child of parent.children) {
        const link = child.parentLink, a2 = parent.map.get(link.u), b2 = parent.map.get(link.v);
        const p0 = new THREE.Vector3(a2[0], 0, -a2[1]).applyMatrix4(parent.target), p1 = new THREE.Vector3(b2[0], 0, -b2[1]).applyMatrix4(parent.target);
        const axisTarget = p1.sub(p0).normalize(), normalAtTarget = flatNormal(THREE, child, child._triangles).transformDirection(parent.target);
        child.hingeAngle = signedAngle(axisTarget, normalAtTarget, child.normal);
        const ca = new THREE.Vector3(a2[0], 0, -a2[1]), cb = new THREE.Vector3(b2[0], 0, -b2[1]);
        const axisFlat = cb.sub(ca).normalize(), originFlat = new THREE.Vector3(a2[0], 0, -a2[1]);
        const localRotation = new THREE.Matrix4().makeTranslation(originFlat.x, originFlat.y, originFlat.z)
          .multiply(new THREE.Matrix4().makeRotationAxis(axisFlat, child.hingeAngle * progress))
          .multiply(new THREE.Matrix4().makeTranslation(-originFlat.x, -originFlat.y, -originFlat.z));
        matrices[child.id] = matrices[parent.id].clone().multiply(localRotation);
        queue.push(child.id);
      }
    }
  }
  return matrices;
}

function makeSvg(faces, surface, scale = 38, padding = 24) {
  const all = faces.flatMap(face => face.vertexIds.map(id => face.map.get(id)));
  const minX = Math.min(...all.map(p => p[0])), maxX = Math.max(...all.map(p => p[0])), minY = Math.min(...all.map(p => p[1])), maxY = Math.max(...all.map(p => p[1]));
  const width = (maxX - minX) * scale + padding * 2, height = (maxY - minY) * scale + padding * 2;
  const x = value => padding + (value - minX) * scale, y = value => padding + (maxY - value) * scale;
  const paths = faces.map((face, i) => {
    const d = face.loops.map(loop => loop.map((id, j) => { const p = face.map.get(id); return `${j ? 'L' : 'M'} ${x(p[0])} ${y(p[1])}`; }).join(' ') + ' Z').join(' ');
    if (surface) return `<path d="${d}" fill="#c9e4f6" fill-rule="evenodd" stroke="#405c73" stroke-width=".55"/>`;
    const cx = face.vertexIds.reduce((sum, id) => sum + face.map.get(id)[0] / face.vertexIds.length, 0), cy = face.vertexIds.reduce((sum, id) => sum + face.map.get(id)[1] / face.vertexIds.length, 0);
    return `<path d="${d}" fill="#c9e4f6" fill-opacity=".9" fill-rule="evenodd" stroke="#405c73" stroke-width="1.8"/><text x="${x(cx)}" y="${y(cy)}" text-anchor="middle" font-size="9" font-weight="700" fill="#294760">Bidang ${i + 1}</text>`;
  }).join('');
  const creases = faces.filter(face => face.parent >= 0).map(face => { const a = face.map.get(face.parentLink.u), b = face.map.get(face.parentLink.v); return `<line x1="${x(a[0])}" y1="${y(a[1])}" x2="${x(b[0])}" y2="${y(b[1])}" stroke="#df8438" stroke-width="2" stroke-dasharray="6 4"/>`; }).join('');
  if (surface) return `<svg xmlns="http://www.w3.org/2000/svg" width="${width/scale}cm" height="${height/scale}cm" viewBox="0 0 ${width} ${height}">${paths}${creases}</svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="white"/>${paths}${creases}</svg>`;
}

function validate(THREE, state, matrices) {
  let maxVertexError = 0, maxEdgeLengthError = 0, checkedVertices = 0;
  for (const face of state.faces) {
    const matrix = matrices[face.id];
    for (const id of face.vertexIds) {
      const p = face.map.get(id), actual = new THREE.Vector3(p[0], 0, -p[1]).applyMatrix4(matrix);
      maxVertexError = Math.max(maxVertexError, actual.distanceTo(state.vertices[id])); checkedVertices++;
    }
    for (const triangle of face._triangles) for (let i = 0; i < 3; i++) {
      const a = triangle.ids[i], b = triangle.ids[(i + 1) % 3], pa = face.map.get(a), pb = face.map.get(b);
      maxEdgeLengthError = Math.max(maxEdgeLengthError, Math.abs(state.vertices[a].distanceTo(state.vertices[b]) - Math.hypot(pa[0] - pb[0], pa[1] - pb[1])));
    }
  }
  let maxHingeError = 0;
  for (const link of state.treeLinks) for (const id of [link.u, link.v]) {
    const face = state.faces[link.child], parent = state.faces[link.parent], p = face.map.get(id), q = parent.map.get(id);
    const a = new THREE.Vector3(p[0], 0, -p[1]).applyMatrix4(matrices[link.child]), b = new THREE.Vector3(q[0], 0, -q[1]).applyMatrix4(matrices[link.parent]);
    maxHingeError = Math.max(maxHingeError, a.distanceTo(b));
  }
  const tolerance = state.tolerance * 16;
  return { checkedVertices, maxVertexError, maxEdgeLengthError, maxHingeError, tolerance,
    status: maxVertexError <= tolerance && maxEdgeLengthError <= tolerance && maxHingeError <= tolerance ? 'Valid' : 'Needs review' };
}

export function createVertexFoldState(THREE, root, options = {}) {
  const bounds = new THREE.Box3().setFromObject(root), diagonal = Math.max(bounds.getSize(new THREE.Vector3()).length(), 1), tolerance = Math.max(diagonal * (options.weldTolerance ?? 1e-7), 1e-8);
  const { vertices, triangles } = collectTriangles(THREE, root, tolerance);
  if (!triangles.length) throw new Error('Objek tidak mempunyai segitiga permukaan yang bisa dilipat.');
  if(options.joinBoundary)joinBoundaryEdges(vertices,triangles,tolerance*2);
  const topology = buildTopology(THREE, vertices, triangles, tolerance, options.keepLink);
  const treeLinks = unfoldPatches(THREE, topology.patches, topology.components, vertices, tolerance);
  options.layout?.(topology.patches, topology.components);
  const faces = topology.patches.map(patch => ({ ...patch, _triangles: patch.members.map(id => triangles[id]), target: targetMatrix(THREE, patch, vertices), loops: boundaryLoops(patch, topology.edges, triangles, topology.patchOf) }));
  topology.components.forEach((component, componentId) => component.forEach(id => { faces[id].componentId = componentId; }));
  for (const face of faces) face.children = [];
  for (const link of treeLinks) { faces[link.child].parentLink = link; faces[link.parent].children.push(faces[link.child]); }
  const state = {
    vertices, triangles, faces, treeLinks, components: topology.components, tolerance, diagonal,
    topology: { edgeCount: topology.edges.size, boundaryEdges: [...topology.edges.values()].filter(owner => owner.length === 1).length, nonManifoldEdges: [...topology.edges.values()].filter(owner => owner.length > 2).length, components: topology.components.length, triangleComponents: topology.triangleComponents.length },
    validation: null,
    getSvg() { return makeSvg(faces, options.moveRoots); },
    apply(progress, targetMeshes = []) {
      const t = Math.max(0, Math.min(1, progress)), matrices = buildTransforms(THREE, faces, topology.components, t, options.moveRoots);
      for (const face of faces) {
        const mesh = targetMeshes[face.id]; if (!mesh) continue;
        const position = mesh.geometry.attributes.position; let cursor = 0;
        for (const triangle of face._triangles) for (const vertexId of triangle.ids) {
          const p = face.map.get(vertexId), point = new THREE.Vector3(p[0], 0, -p[1]).applyMatrix4(matrices[face.id]);
          position.setXYZ(cursor++, point.x, point.y, point.z);
        }
        position.needsUpdate = true; mesh.geometry.computeVertexNormals();
        mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere();
      }
      this.validation = t === 1 ? validate(THREE, this, matrices) : null;
      return matrices;
    }
  };
  return state;
}
