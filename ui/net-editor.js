import {setupDrawing} from './edge-drawing.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {addFace,freeEdges,hierarchy,fold,inspect} from '../folding/net-hinges.js?v=cokelat1';

const el=name=>document.getElementById('nb'+name);
const empty=()=>({faces:[],links:[],root:0,steps:[]});
let net=empty(),selected=0,animation=0,progress=0;
const history=[];
function save(){
  history.push(structuredClone({net,selected,progress}));
  if(history.length>60)history.shift();
}
function message(text,error=false){
  el('Hint').textContent=text;
  el('Hint').classList.toggle('error',error);
}
function append(target,parent,side,type,size,height,angle=90,sweep=130,path){
  const id=addFace(target,parent,side,type,size,height,angle,sweep,path);
  target.steps.push({parent,side,type,size,height,sweep,path});
  return id;
}
function parameters(){
  const kind=el('Type').value;
  const type=kind==='regular'?el('Sides').value:kind;
  const size=net.faces.length?net.steps[0].size:el(kind==='arc'?'Width':'Size').valueAsNumber;
  const height=kind==='arc'?el('Radius').valueAsNumber:
    ['rectangle','triangle'].includes(kind)?el('Height').valueAsNumber:size;
  return [type,size,height,90,kind==='arc'?el('Sweep').valueAsNumber:130];
}
function updateForm(event){
  const kind=el('Type').value,arc=kind==='arc',first=!net.faces.length;
  el('SidesLabel').hidden=kind!=='regular';
  el('SizeLabel').hidden=!first||arc;
  el('Measure').textContent=kind==='semi'?'Diameter (cm)':kind==='triangle'?'Alas (cm)':'Panjang sisi (cm)';
  el('Start').hidden=!first;
  el('HeightLabel').hidden=!['rectangle','triangle'].includes(kind);
  el('RadiusLabel').hidden=el('SweepLabel').hidden=!arc;
  el('WidthLabel').hidden=!arc||!first;
  const sample=el('Sample');
  sample.replaceChildren();
  try{
    const model=empty(),args=parameters();
    if(!first){
      // Preview the hovered hinge, otherwise use the selected face's first free edge.
      const button=event?.target?.closest('[data-parent]');
      const parent=button?Number(button.dataset.parent):selected;
      const side=button?Number(button.dataset.side):freeEdges(net,parent)[0];
      if(side!==undefined){
        const face=net.faces[parent],a=face[side],b=face[(side+1)%face.length];
        args[1]=Math.max(.1,Math.min(1000,Math.hypot(a[0]-b[0],a[1]-b[1])));
      }
    }
    append(model,0,0,...args);
    const points=model.faces[0],xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
    const scale=Math.min(96/w,64/h);
    const preview=points.map(([x,y])=>[56+(x-Math.min(...xs)-w/2)*scale,40+(y-Math.min(...ys)-h/2)*scale]);
    sample.innerHTML='<polygon fill="#9c7341" stroke="#714f25" stroke-linejoin="round" points="'+preview.join(' ')+'"/>';
    message(first?(arc?'Tebal adalah selisih radius luar dan radius dalam.':'Tarik di kanvas untuk menggambar atau isi ukuran lalu klik Buat alas.'):(
      arc?'Klik + pada rusuk lurus. Tebal mengikuti panjang rusuk itu.':
      kind==='semi'?'Klik + pada rusuk yang akan menjadi diameter.':'Klik + untuk menyambung bidang. Panjang sisi sambungan mengikuti rusuk yang dipilih.'));
  }catch(e){message(e.message,true);}
}
function insert(parent=0,side=0){
  const next=structuredClone(net);
  try{
    const id=append(next,parent,side,...parameters());
    save();net=next;selected=id;refresh();
  }catch(e){message(e.message,true);}
}
function reset(example){
  if(net.faces.length&&!confirm('Ganti bentangan saat ini? Anda bisa mengembalikannya dengan Urungkan.'))return;
  save();net=empty();selected=0;progress=0;
  if(example){
    append(net,0,0,'4',4,4);
    for(let i=0;i<4;i++)append(net,0,i,'4',4,4);
    append(net,3,2,'4',4,4);
    selected=5;
  }
  refresh();
}
const sheet=el('Sheet');
const color=i=>i===net.root?'#8fb48c':i===selected?'#dd7f5c':'#d3b28d';
function drawSheet(frame){
  const all=net.faces.flat();
  sheet.classList.toggle('blank',!all.length);
  if(!all.length){
    sheet.innerHTML='<text x="240" y="200" fill="#7f6a52" text-anchor="middle">'+(el('Type').value==='arc'?'Tarik untuk mengatur radius luar':'Tarik di sini untuk menggambar alas')+'</text>';
    return;
  }
  if(frame){
    const d=frame.size;
    all.push(frame.world([-d*.4,d*1.55]),frame.world([d*1.4,d*1.55]));
  }
  const limits=i=>[Math.min(...all.map(p=>p[i])),Math.max(...all.map(p=>p[i]))];
  const [l,r]=limits(0),[t,b]=limits(1),scale=Math.min(388/(r-l),308/(b-t));
  const xy=([x,y])=>[240+(x-(l+r)/2)*scale,200+(y-(t+b)/2)*scale];
  const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
  const sides=[],buttons=[];
  const panels=net.faces.map((face,i)=>{
    const pts=face.map(xy);
    const mid=Math.floor(pts.length/4);
    const [x,y]=net.kinds[i]==='arc'?midpoint(pts[mid+1],pts[pts.length-mid]):
      [0,1].map(k=>pts.reduce((s,p)=>s+p[k]/pts.length,0));
    if(!frame)for(const j of freeEdges(net,i)){
      const a=pts[j],b=pts[(j+1)%pts.length],m=midpoint(a,b);
      const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
      const label=Number((d/scale).toFixed(3))+' cm';
      buttons.push(`<g role="button" tabindex="0" aria-label="Tambah di bidang ${i+1}, rusuk ${j+1}, ${label}" data-parent="${i}" data-side="${j}" transform="translate(${m[0]+dy/d*19} ${m[1]-dx/d*19})"><title>Tambah bidang · ${label}</title><circle r="13" fill="#865f2d" stroke="white" stroke-width="2"/><text text-anchor="middle" y="6" font-size="19" fill="white">+</text></g>`);
    }
    for(const link of net.links.filter(link=>link.a===i)){
      const a=pts[link.side],b=pts[(link.side+1)%pts.length];
      sides.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#5b442a" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>`);
    }
    return `<g role="button" tabindex="0" aria-label="Pilih bidang ${i+1}" data-face="${i}"><polygon points="${pts.join(' ')}" fill="${color(i)}" stroke="#6e5334" stroke-width="${i===selected?2.5:1}"/><text text-anchor="middle" x="${x}" y="${y+5}" fill="#422f19" font-size="15">${i+1}</text></g>`;
  });
  sheet.innerHTML=panels.join('')+sides.join('')+buttons.join('')+'<g id="nbOverlay"></g>';
  return {xy,world:(x,y)=>[(x-240)/scale+(l+r)/2,(y-200)/scale+(t+b)/2]};

}
// A blank sheet uses 32 SVG units per centimetre. Once the first face is
// committed, the sheet fits its contents and all new units follow the hinge.
let baseDrag=null;
const cursor=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(sheet.getScreenCTM().inverse());
function drawBase(e){
  const {x,y}=cursor(e),dx=x-baseDrag.x,dy=y-baseDrag.y;
  const type=el('Type').value;
  const width=Math.round(Math.abs(dx)*100/32)/100;
  const height=Math.round(Math.abs(dy)*100/32)/100;
  const rect=type==='rectangle'||type==='triangle';
  baseDrag.ready=false;
  if(width<.1||(rect&&height<.1)){sheet.innerHTML='';return;}
  const args=parameters();
  if(type==='arc')args[2]=width;
  else {args[1]=width;args[2]=rect?height:width;}
  const sample=empty();
  try{
    append(sample,0,0,...args);
    const p=sample.faces[0],xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
    const left=Math.min(...xs),top=Math.min(...ys);
    const startX=dx>=0?baseDrag.x:baseDrag.x-32*(Math.max(...xs)-left);
    const startY=dy>=0?baseDrag.y:baseDrag.y-32*(Math.max(...ys)-top);
    const points=p.map(([u,v])=>[startX+32*(u-left),startY+32*(v-top)]);
    sheet.innerHTML='<polygon points="'+points.join(' ')+'" fill="#8fb48c77" stroke="#4f7a4e" stroke-width="2"/>';
    el(type==='arc'?'Radius':'Size').value=width;
    if(rect)el('Height').value=height;
    updateForm();
    message((type==='arc'?'Radius luar ':'Rusuk awal ')+width+' cm'+(rect?' · Tinggi '+height+' cm':'')+' · Lepas untuk membuat alas.');
    baseDrag.ready=true;
  }catch(error){message(error.message,true);}
}
sheet.addEventListener('pointerdown',e=>{
  if(net.faces.length||!e.isPrimary||e.button!==0)return;
  const {x,y}=cursor(e);
  baseDrag={x,y,id:e.pointerId};
  if(e.isTrusted)sheet.setPointerCapture(e.pointerId);
});
sheet.addEventListener('pointermove',e=>{if(baseDrag?.id===e.pointerId)drawBase(e);});
sheet.addEventListener('pointerup',e=>{
  if(baseDrag?.id!==e.pointerId)return;
  drawBase(e);
  const ready=baseDrag.ready;
  baseDrag=null;
  if(ready)insert();else drawSheet();
});
sheet.addEventListener('pointercancel',()=>{if(baseDrag){baseDrag=null;drawSheet();}});
const drawing=setupDrawing({
  sheet,el,readPreset:parameters,
  render:frame=>frame?drawSheet(frame):refresh(),
  submit:({parent,side},...args)=>{
    const next=structuredClone(net);
    const id=append(next,parent,side,...args);
    return next.faces[id];
  },
  finish:({parent,side},...args)=>{
    const next=structuredClone(net);
    const id=append(next,parent,side,...args);
    save();net=next;selected=id;refresh();
  }
});
function choose(event){
  if(drawing.active)return;
  const g=event.target.closest('g[role=button]');
  if(!g)return;
  if(g.dataset.face!==undefined){selected=Number(g.dataset.face);refresh();}
  else {
    stop();
    const {parent,side}=g.dataset;
    drawing.begin(net.faces[Number(parent)],Number(parent),Number(side));
  }
}
sheet.onclick=choose;

sheet.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(e);}};

const mount=el('Scene'),scene=new T.Scene();
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,1000000);
camera.position.set(4,5,6);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
mount.append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enablePan=false;orbit.minZoom=.25;orbit.maxZoom=8;
orbit.addEventListener('change',()=>renderer.render(scene,camera));
scene.add(new T.HemisphereLight(0xffffff,0xf6e0c8,1.8));
const light=new T.DirectionalLight(0xffffff,2);light.position.set(4,7,2);scene.add(light);
const group=new T.Group();scene.add(group);
function rebuild(){
  for(const obj of [...group.children]){
    obj.geometry.dispose();obj.material.dispose();group.remove(obj);
  }
  net.faces.forEach((face,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(face.length*3),3));
    const contour=face.map(([x,y])=>new T.Vector2(x,y));
    const triangles=T.ShapeUtils.triangulateShape(contour,[]);
    g.setIndex(triangles.flatMap(([a,b,c])=>[a,c,b]));
    const outline=new T.BufferGeometry();
    outline.setAttribute('position',g.attributes.position);
    group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:color(i),side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})),
      new T.LineLoop(outline,new T.LineBasicMaterial({color:0x553e23})));
  });
}
function drawModel(){
  const w=mount.clientWidth,h=mount.clientHeight;
  if(!w||!h)return;
  const faces=fold(net,progress/100);
  const box=new T.Box3();
  faces.forEach((poly,i)=>{
    const g=group.children[i*2].geometry;
    poly.forEach(([x,y,z],j)=>{
      g.attributes.position.setXYZ(j,x,z,y);
      box.expandByPoint(new T.Vector3(x,z,y));
    });
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    group.children[i*2+1].geometry.computeBoundingSphere();
  });
  group.position.copy(box.getCenter(new T.Vector3())).negate();
  const radius=Math.max(.01,box.getSize(new T.Vector3()).length()*.55);
  const half=radius*Math.max(1,h/w);
  camera.position.setLength(3*radius+1);
  camera.left=-half*w/h;camera.right=-camera.left;
  camera.top=half;camera.bottom=-half;
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  const status=el('Status');
  status.classList.remove('ok');
  if(!faces.length)status.textContent='Buat alas untuk memulai simulasi.';
  else if(progress===100){
    const result=inspect(faces,net.kinds);
    status.classList.toggle('ok',result.paired);
    status.textContent=result.collision?'Ada bidang berhimpit atau berpotongan. Periksa sudut dan arah.':result.paired?'Semua rusuk berpasangan.':result.open?result.open+' rusuk belum berpasangan. Periksa sudut dan arah.':'Bentuk masih datar.';
  }else status.textContent='Alas tetap di bidang '+(net.root+1)+'. Lipat hingga 100% untuk memeriksa rusuk.';
}
new ResizeObserver(()=>{
  if(mount.clientWidth){renderer.setSize(mount.clientWidth,mount.clientHeight,false);drawModel();}
}).observe(mount);
function stop(){
  cancelAnimationFrame(animation);animation=0;
  el('Play').textContent=progress===100?'Bentangkan':'Lipat';
}
function show(value){
  progress=value;el('Progress').value=value;
  el('Percent').value=Math.round(value)+'%';drawModel();
}
el('Play').onclick=()=>{
  if(animation){stop();return;}
  const start=progress,target=start===100?0:100,now=performance.now();
  el('Play').textContent='Jeda';
  function tick(time){
    const u=Math.min(1,Math.max(0,(time-now)/1800));
    show(u===1?target:start+(target-start)*u*u*(3-2*u));
    if(u<1)animation=requestAnimationFrame(tick);else stop();
  }
  animation=requestAnimationFrame(tick);
};
el('Progress').oninput=e=>{show(Number(e.target.value));stop();};
const hinge=()=>hierarchy(net).find(item=>item.child===selected)?.link;
function refresh(){
  drawing.cancel();
  stop();
  const count=net.faces.length,link=hinge();
  el('Count').textContent=count+' bidang · '+net.links.length+' engsel';
  el('Face').replaceChildren(...net.faces.map((_,i)=>new Option('Bidang '+(i+1)+(i===net.root?' · Alas':''),i)));
  el('Face').value=selected;
  el('Angle').disabled=el('Direction').disabled=el('Root').disabled=!link;
  el('Angle').value=link?Math.abs(link.angle):0;
  el('Direction').value=link&&(link.angle<0||Object.is(link.angle,-0))?'-1':'1';
  el('Remove').disabled=!count||net.links.some(l=>l.a===selected);
  el('Remove').title=el('Remove').disabled?'Hapus bidang ujung terlebih dahulu.':'Hapus bidang yang dipilih';
  el('Undo').disabled=!history.length;
  el('Download').disabled=el('Face').disabled=!count;
  el('Progress').disabled=el('Play').disabled=count<2;
  updateForm();
  el('Form').hidden=!!count;
  drawSheet();rebuild();show(progress);
}
el('Form').oninput=updateForm;
el('Type').onchange=()=>{updateForm();if(!net.faces.length)drawSheet();};
el('Form').onsubmit=e=>{e.preventDefault();if(!net.faces.length)insert();};
el('Face').onchange=e=>{selected=Number(e.target.value);refresh();};
el('Root').onclick=()=>{save();net.root=selected;refresh();};
el('Angle').onchange=el('Direction').onchange=()=>{
  const link=hinge(),angle=el('Angle').valueAsNumber;
  if(!link)return;
  if(!Number.isFinite(angle)||angle<0||angle>180){refresh();message('Gunakan sudut antara 0° dan 180°.',true);return;}
  save();link.angle=angle*Number(el('Direction').value);refresh();
};
el('Undo').onclick=()=>{if(history.length){({net,selected,progress}=history.pop());refresh();}};
el('New').onclick=()=>reset(false);
el('Example').onclick=()=>reset(true);
el('Remove').onclick=()=>{
  save();
  const id=selected,parent=net.steps[id].parent;
  net.faces.splice(id,1);net.kinds.splice(id,1);net.steps.splice(id,1);
  net.links=net.links.filter(l=>l.b!==id);
  for(const l of net.links){if(l.a>id)l.a--;if(l.b>id)l.b--;}
  for(const step of net.steps)if(step.parent>id)step.parent--;
  if(net.root===id)net.root=parent;else if(net.root>id)net.root--;
  selected=parent;if(net.faces.length<2)progress=0;refresh();
};
el('Download').onclick=()=>{
  const steps=net.steps.map((step,i)=>({...step,angle:net.links[i-1]?.angle}));
  const data=JSON.stringify({format:'halaman-bentuk-net-v1',root:net.root,steps},null,2);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download='bentangan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
el('Upload').onclick=()=>el('File').click();
el('File').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>500000)throw Error();
    const data=JSON.parse(await file.text()),next=empty();
    if(data.format!=='halaman-bentuk-net-v1'||!Array.isArray(data.steps)||data.steps.length>80)throw Error();
    for(const {parent,side,type,size,height,angle,sweep,path} of data.steps){
      if(!Number.isInteger(parent)||parent<0||parent>=Math.max(1,next.faces.length)||!Number.isInteger(side)||typeof type!=='string')throw Error();
      append(next,parent,side,type,size,height,angle,sweep,path);
    }
    if(!Number.isInteger(data.root)||!next.faces[data.root])throw Error();
    save();net=next;selected=net.root=data.root;progress=0;refresh();
  }catch{message('Gunakan file JSON yang diunduh dari 2D to 3D.',true);}
};
refresh();
