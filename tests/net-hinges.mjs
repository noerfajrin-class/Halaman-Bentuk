import assert from 'node:assert/strict';
import {cube,addFace,fold,inspect,hierarchy,intersects} from '../folding/net-hinges.js';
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
