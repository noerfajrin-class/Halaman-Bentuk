const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFile}=require('node:child_process');
async function verify(){
  try{
    const button=id=>document.getElementById(id);
    const demo=button('foldDemo'), angle=button('demoAngle');
    if(demo.children.length!==6||!demo.clientWidth)throw Error('Missing dashboard demo');
    const positions=new Set();
    for(const value of [0,45,90,45,0]){
      angle.value=value;
      angle.dispatchEvent(new Event('input'));
      if(button('demoDegrees').value!==value+'°'||button('demoPlay').textContent!=='Putar')throw Error('Dashboard controls');
      const shape=[...demo.children].map(p=>p.getAttribute('points')).join(' ');
      if(/NaN|Infinity/.test(shape))throw Error('Invalid projection');
      positions.add(shape);
    }
    if(positions.size!==3)throw Error('Fold reversal');
    button('demoPlay').click();
    if(button('demoPlay').textContent!=='Jeda')throw Error('Resume failed');
    document.querySelector('[data-view="build"]').click();
    const change=(id,value,event='change')=>{
      button(id).value=value;
      button(id).dispatchEvent(new Event(event));
    };
    const start=button('nbStart');
    const sides=()=>document.querySelector('#nbSheet polygon').points.numberOfItems;
    change('nbType','rectangle');
    for(const [event,x,y] of [['pointerdown',90,80],['pointermove',180,110],['pointerup',250,176]]){
      const p=new DOMPoint(x,y).matrixTransform(button('nbSheet').getScreenCTM());
      button('nbSheet').dispatchEvent(new PointerEvent(event,{pointerId:2,isPrimary:true,clientX:p.x,clientY:p.y}));
    }
    if(sides()!==4||Math.abs(button('nbSize').value-5)>.1||Math.abs(button('nbHeight').value-3)>.1)throw Error('Base drawing');
    button('nbUndo').click();
    change('nbType','regular');
    for(const n of [3,4,7,8,32]){
      change('nbSides',n,'input');start.click();
      if(sides()!==n)throw Error('Polygon count');
      button('nbUndo').click();
    }
    change('nbType','semi');start.click();
    if(sides()!==73||document.querySelectorAll('#nbSheet [data-parent]').length!==1)throw Error('Semicircle');
    button('nbUndo').click();
    change('nbType','arc');change('nbWidth',9,'input');start.click();
    if(!button('nbHint').classList.contains('error'))throw Error('Invalid radius');
    change('nbWidth',2,'input');change('nbSweep',130,'input');start.click();
    if(sides()!==106||document.querySelectorAll('#nbSheet [data-parent]').length!==2)throw Error('Ring sector');
    change('nbType','rectangle');
    document.querySelector('#nbSheet [data-side="0"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    document.querySelector('[data-tool="preset"]').click();
    button('nbApply').click();
    change('nbProgress',100,'input');
    if(button('nbFace').options.length!==2)throw Error('Arc hinge');
    button('nbUndo').click();button('nbUndo').click();
    change('nbType','regular');change('nbSides',4,'input');
    start.click();
    const lock=()=>document.querySelector('#nbSheet [data-parent="0"][data-side="1"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    const point=(type,u,v)=>{
      const line=document.querySelector('#nbOverlay line');
      const [x,y,X,Y]=['x1','y1','x2','y2'].map(k=>Number(line.getAttribute(k)));
      const p=new DOMPoint(x+u*(X-x)-v*(Y-y),y+u*(Y-y)+v*(X-x)).matrixTransform(button('nbSheet').getScreenCTM());
      button('nbSheet').dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,button:0,clientX:p.x,clientY:p.y,bubbles:true}));
    };
    for(const tool of ['rectangle','apex','pen']){
      lock();document.querySelector('[data-tool="'+tool+'"]').click();
      if(tool==='pen'){
        for(const [u,v] of [[1,.8],[.5,.4],[0,.8]])point('pointerdown',u,v);
        button('nbApply').click();
      }else{
        point('pointerdown',.5,.05);point('pointermove',.4,.5);point('pointerup',.35,.85);
      }
      if(button('nbFace').options.length!==2)throw Error(tool+' failed '+button('nbLock').textContent);
      change('nbProgress',100,'input');
      button('nbUndo').click();
    }
    lock();button('nbCancel').click();
    if(button('nbFace').options.length!==1)throw Error('Cancel failed');
    for(const [parent,side] of [[0,0],[0,1],[0,2],[0,3],[3,2]]){
      const plus=document.querySelector('#nbSheet [data-parent="'+parent+'"][data-side="'+side+'"]');
      if(!plus)throw Error('Missing hinge target');
      plus.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      button('nbApply').click();
    }
    if(!button('nbScene').clientWidth||!button('nbScene').querySelector('canvas'))throw Error('Preview missing');
    const closed=()=>button('nbStatus').classList.contains('ok');
    change('nbProgress',100,'input');
    if(!closed())throw Error('Manual cube open');
    change('nbDirection','-1');
    if(closed())throw Error('Reverse direction ignored');
    button('nbUndo').click();
    button('nbRoot').click();
    if(!closed())throw Error('Re-root failed');
    change('nbProgress',0,'input');
    if(closed())throw Error('Flat sheet reported closed');
    document.querySelector('[data-view="draw"]').click();
    const report=[];
    const check=()=>{
      button('foldMethod').value='surface';
      button('generateNet').click();
      if(!button('netModal').classList.contains('open'))throw Error('net failed');
      for(const value of [50,100,0,100]){
        const input=button('netFoldProgress');
        input.value=value;input.dispatchEvent(new Event('input'));
      }
      report.push(button('netSummary').textContent);
      button('closeNet').click();
    };
    for(const kind of ['box','sphere','pipe','torus','half-cylinder','cone']){
      document.querySelector('[data-primitive="'+kind+'"]').click();
      check();
      button('modelDelete')?.click();
    }
    for(const shape of ['box','cylinder'])document.querySelector('[data-primitive="'+shape+'"]').click();
    const set=(id,v)=>{button(id).value=v;button(id).dispatchEvent(new Event('change'));};
    set('modelRole','hole');
    set('modelR',1);
    set('modelH',6);
    set('modelX',0);
    button('modelSubtractHole').click();
    for(let i=0;i<100&&!document.querySelector('[data-model-id^="csg-"]');i++)
      await new Promise(resolve=>setTimeout(resolve,25));
    if(!document.querySelector('[data-model-id^="csg-"]'))throw Error('Boolean failed');
    check();
    document.body.dataset.report=report.join(' / ');
  }catch(e){document.body.dataset.report=e.stack;}
}
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){
  const src=fs.readFileSync('index.html','utf8').replace('</head>',`<script>window.addEventListener('error',e=>document.body.dataset.error=e.message)</script></head>`).replace('</body>',`<script>window.addEventListener('load',${verify})</script></body>`);
  res.setHeader('content-type','text/html');res.end(src);
 }else if(/^\/(folding|ui|models|geometry|mathematics|styles)\/[\w.-]+\.(js|css)$/.test(p)&&fs.existsSync('.'+p)){
 res.setHeader('content-type',p.endsWith('js')?'text/javascript':'text/css');res.end(fs.readFileSync('.'+p));
 }else{res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1',()=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'draw-lab-'));
 execFile('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--user-data-dir='+profile,'--dump-dom','--virtual-time-budget=4000','http://127.0.0.1:'+server.address().port],{windowsHide:true,timeout:60000,maxBuffer:12000000},(err,out,log)=>{
 server.close();
 const report=out.match(/<body[^>]*>/)?.[0]||'';
 console.log(report);
 if(err||report.includes('data-error=')||!report.includes('Hasil potong')||(report.match(/Posisi Valid/g)||[]).length!==7){
   console.error(err?.message,log.slice(-450));process.exitCode=1;
 }
 if(path.dirname(profile)===path.resolve(os.tmpdir())&&path.basename(profile).startsWith('draw-lab-')){
   fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});
 }
 });
});
