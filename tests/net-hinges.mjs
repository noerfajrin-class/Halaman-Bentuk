import assert from 'node:assert/strict';
import {cube,addFace,fold,inspect,hierarchy,intersects,freeEdges} from '../folding/net-hinges.js';
const net=cube();
for(let i=0;i<6;i++){
  net.root=i;
  for(const t of [0,.15,.5,.9,1,0]){
    const polys=fold(net,t);
    if(t===1)assert.ok(inspect(polys).paired);
    if(!t)assert.deepEqual(polys,net.faces);
    for(const {parent,child,side} of hierarchy(net)){
      for(const j of [side,(side+1)%4]){
        const p=polys[child][j];
        assert.ok(polys[parent].some(q=>Math.hypot(...p.map((x,i)=>x-q[i]))<1e-8));
      }
    }
  }
}
net.links[4].angle=-90;
assert.ok(!inspect(fold(net,1)).paired);
addFace(net,3,1,'4',4,4);
assert.throws(()=>addFace(net,2,3,'4',4,4),/bertumpuk/);
const box={faces:[],links:[],root:0};
addFace(box,0,0,'rectangle',5,3);
for(let i=0;i<4;i++)addFace(box,0,i,'rectangle',5,2);
addFace(box,3,2,'rectangle',5,3);
assert.ok(inspect(fold(box,1)).paired);
const tetra={faces:[],links:[],root:0};
addFace(tetra,0,0,'3',4,4);
for(let i=0;i<3;i++)addFace(tetra,0,i,'3',4,4,Math.acos(-1/3)*180/Math.PI);
assert.ok(inspect(fold(tetra,1)).paired);
console.log('Cube, reversed hinge, planar overlap, box and tetrahedron passed');

const sq=[[0,0,0],[2,0,0],[2,2,0],[0,2,0]];
assert.ok(intersects(sq,sq));
assert.ok(intersects(sq,[[1,0,-1],[1,2,-1],[1,2,1],[1,0,1]]));
assert.ok(!intersects(sq,sq.map(([x,y,z])=>[x+2,y,z])));
assert.ok(!intersects(sq,sq.map(([x,y,z])=>[x,y,z+1])));
console.log('Final intersections and shared edges passed');

for(const sweep of [1,90,130,180,270,359]){
  const ring={faces:[],links:[],root:0};
  addFace(ring,0,0,'arc',2,8,90,sweep);
  const p=ring.faces[0];
  assert.deepEqual(freeEdges(ring,0),[0,p.length/2]);
  const area=p.reduce((a,[x,y],i)=>a+x*p[(i+1)%p.length][1]-y*p[(i+1)%p.length][0],0)/2;
  assert.ok(Math.abs(area/(28*Math.PI*sweep/360)-1)<.001);
  if(sweep<=180){
    addFace(ring,0,0,'rectangle',2,3);
    const end=fold(ring,1);
    assert.equal(inspect(end,ring.kinds).collision,false);
    assert.ok(Math.abs(end[1][2][2]-3)<1e-7);
  }
}
const semi={faces:[],links:[],root:0};
addFace(semi,0,0,'semi',6,6);
assert.deepEqual(freeEdges(semi,0),[0]);
assert.throws(()=>addFace(semi,0,1,'4',4,4),/bebas/);
console.log('Annular sectors, hinge constraints and semicircle passed');

const custom={faces:[],links:[],root:0};
addFace(custom,0,0,'5',4,4);
addFace(custom,0,2,'pen',4,4,90,130,[[4,3],[2,1],[0,3]]);
addFace(custom,1,1,'pen',4,4,90,130,[[1,2]]);
for(const t of [0,.3,.8,1,0]){
  const folded=fold(custom,t);
  for(const {a,b,side} of custom.links){
    for(const i of [0,1]){
      const p=folded[a][(side+1-i)%folded[a].length],q=folded[b][i];
      assert.ok(Math.hypot(...p.map((x,j)=>x-q[j]))<1e-8);
    }
  }
}
assert.throws(()=>addFace(custom,0,0,'pen',4,4,90,130,[[0,3],[4,3]]),/memotong/);
console.log('Manual contour and oblique hinge passed');
