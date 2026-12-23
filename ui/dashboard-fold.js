(() => {
  const svg = document.getElementById('foldDemo');
  const slider = document.getElementById('demoAngle');
  const play = document.getElementById('demoPlay');
  const output = document.getElementById('demoDegrees');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#c6e5ff','#2869bf','#83c6fa','#47c3ba','#4498ef','#a0dcff'];
  const faces = colors.map(fill => {
    const face = document.createElementNS(svg.namespaceURI,'polygon');
    face.setAttribute('fill',fill);
    face.setAttribute('stroke','#174f92');
    face.setAttribute('stroke-width','1.6');
    face.setAttribute('stroke-linejoin','round');
    svg.append(face);
    return face;
  });

  // Coordinates in units of one edge. The lid rotates about the moving
  // outer edge of the right wall, so its absolute angle is twice the fold.
  function draw(degrees) {
    const a = degrees*Math.PI/180;
    const r = .5+Math.cos(a), h = Math.sin(a);
    const end = r+Math.cos(2*a), z = h+Math.sin(2*a);
    const A=[-.5,-.5,0], B=[.5,-.5,0], C=[.5,.5,0], D=[-.5,.5,0];
    const E=[r,-.5,h], F=[r,.5,h];
    const panels = [
      [A,B,C,D], [B,E,F,C], [A,D,[-r,.5,h],[-r,-.5,h]],
      [A,[-.5,-r,h],[.5,-r,h],B], [D,C,[.5,r,h],[-.5,r,h]],
      [E,[end,-.5,z],[end,.5,z],F]
    ];
    const yaw = -.68*h, tilt = .94*h;
    const project = ([x,y,z]) => {
      const u=x*Math.cos(yaw)-y*Math.sin(yaw), v=x*Math.sin(yaw)+y*Math.cos(yaw);
      return [u,v*Math.cos(tilt)-z*Math.sin(tilt),v*Math.sin(tilt)+z*Math.cos(tilt)];
    };
    const projected = panels.map(panel=>panel.map(project));
    const points = projected.flat();
    const extent = i => {
      const values=points.map(p=>p[i]);
      return [Math.min(...values),Math.max(...values)];
    };
    const [left,right]=extent(0), [top,bottom]=extent(1);
    const scale=Math.min(390/(right-left),254/(bottom-top));
    const depth = i=>projected[i].reduce((sum,p)=>sum+p[2],0);
    const order=faces.map((_,i)=>i).sort((i,j)=>depth(i)-depth(j));
    order.forEach((i,index)=>{
      faces[i].setAttribute('points',projected[i].map(([x,y])=>
        [220+(x-(left+right)/2)*scale,148+(y-(top+bottom)/2)*scale].join(',')).join(' '));
      if(svg.children[index]!==faces[i])svg.insertBefore(faces[i],svg.children[index]);
    });
    slider.value=Math.round(degrees);
    output.value=slider.value+'°';
    slider.setAttribute('aria-valuetext',slider.value+' derajat');
  }

  let running=!reduced.matches, visible=false, frame, previous, time=0;
  function tick(now) {
    time=(time+Math.min(64,now-(previous??now)))%10000;
    previous=now;
    const phase=Math.max(0,Math.min(1,(Math.min(time,10000-time)-650)/3650));
    draw(45*(1-Math.cos(Math.PI*phase)));
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous=null;
    play.textContent=running?'Jeda':'Putar';
    if(visible && running && !document.hidden)frame=requestAnimationFrame(tick);
  }
  slider.addEventListener('input',()=>{
    running=false;
    const degrees=Number(slider.value);
    const phase=650+3650*Math.acos(1-degrees/45)/Math.PI;
    time=time>5000?10000-phase:phase;
    draw(degrees);
    sync();
  });
  play.addEventListener('click',()=>{running=!running;sync();});
  reduced.addEventListener('change',()=>{running=!reduced.matches;sync();});
  document.addEventListener('visibilitychange',sync);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(svg);
  draw(0);
  sync();
})();
