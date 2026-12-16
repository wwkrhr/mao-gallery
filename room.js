function prepareRenderer(){
 if(mode!=='cover'||world||document.hidden||folio.open||dlg.open)return;
 try{world=makeRoom($('room'),i=>go(i,'reading'),advance)}catch{} // Retry on entry using the normal fallback path.
}
function makeRoom(host,openArt,advance){
 const mobile=mobileHall,ahead=mobile?4:7;
 const T=THREE,gl=new T.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:'low-power'}),scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1,.08,95);
 let prepared=mode==='cover';
 scene.background=new T.Color('#a15b32');scene.fog=new T.FogExp2('#a46539',.032);
 const rows=new Map(),ray=new T.Raycaster(),unit=new T.PlaneGeometry(1,1),block=new T.BoxGeometry(1,1,1);
 let phase=0,tilt=0,spin=0,drag=null,side=false,selected=0,raf=0,warming=false,lane=0;
 const idle=window.requestIdleCallback?.bind(window) || (fn=>setTimeout(fn,30));
 const curve=d=>2.75*Math.sin(.066*d),step=6.4,X=4.25,Y=6.65;
 function material(color,map,opacity=1){
  return new T.MeshBasicMaterial({color,map:map||null,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide});
 }
 function put(parent,mat,x,y,z,w,h,d){
  const m=new T.Mesh(d?block:unit,mat);m.position.set(x,y,z);m.scale.set(w,h,d||1);parent.add(m);return m
 }
 function paint(w,h,draw){
  const c=document.createElement('canvas');
  const scale=!mobile||w<512?1:w===1080?2/3:.5;
  c.width=w*scale;c.height=h*scale;
  const ctx=c.getContext('2d');ctx.scale(scale,scale);draw(ctx,w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(mobile?2:6,gl.capabilities.getMaxAnisotropy());return t
 }
 function grain(g,w,h,amount){
  if(mobile)return;
  const data=g.getImageData(0,0,w,h),a=data.data;
  for(let i=0;i<a.length;i+=4){const n=(Math.random()-.5)*amount;for(let j=0;j<3;j++)a[i+j]+=n}
  g.putImageData(data,0,0)
 }
 const wall=material('white',paint(768,768,(g,w,h)=>{
  const l=g.createRadialGradient(384,160,20,384,305,525);['#c9854c','#8d3926','#511d16','#321613','#160d0a'].forEach((v,i)=>l.addColorStop(i/4,v));g.fillStyle=l;g.fillRect(0,0,w,h);
  g.strokeStyle='#c8915366';g.lineWidth=2;g.strokeRect(45,99,678,589);g.lineWidth=1;g.strokeRect(52,106,664,575);
  for(let i=0;i<4;i++){g.save();g.translate(i%2?715:53,i>1?680:107);g.scale(i%2?-1:1,i>1?-1:1);g.strokeRect(5,5,21,21);g.strokeRect(11,11,9,9);g.restore()}
  grain(g,w,h,13)
 }));
 const top=material('white',paint(768,512,(g,w,h)=>{
  g.fillStyle='#160f0c';g.fillRect(0,0,w,h);
  for(let r=0;r<3;r++)for(let q=0;q<2;q++){
   const x=r*256,y=q*256;
   for(const [a,v] of [[5,'#40251b'],[10,'#78502f'],[12,'#231512'],[19,'#412319'],[24,'#1d110e']]){g.fillStyle=v;g.fillRect(x+a,y+a,256-2*a,256-2*a)}
   g.strokeStyle='#76512d';g.beginPath();g.arc(x+128,y+128,55,0,2*Math.PI);g.stroke();
   for(let j=0;j<8;j++){g.save();g.translate(x+128,y+128);g.rotate(j*Math.PI/4);g.strokeRect(-15,-15,30,61);g.restore()}
  }
  grain(g,w,h,9)
 }));
 const floor=material('white',paint(1024,768,(g,w,h)=>{
  let gradient=g.createLinearGradient(0,0,w,0);
  ['#543723','#211914','#38211b','#571e13','#602012','#571e13','#38211b','#211914','#543723'].forEach((v,i)=>gradient.addColorStop(i/8,v));
  g.fillStyle=gradient;g.fillRect(0,0,w,h);
  g.fillStyle='#120c09';for(let i=0;i<=w;i+=128)g.fillRect(i,0,2,h);for(let i=0;i<=h;i+=128)g.fillRect(0,i,w,2);
  g.fillStyle='#541d17';g.fillRect(329,0,366,h);
  for(const a of [104,109,338,342,360]){g.fillStyle='#bd8543';g.fillRect(a,0,2,h);g.fillRect(w-a,0,2,h)}
  for(let j=0;j<h;j+=24)for(const x of [352,672]){g.save();g.translate(x,j+12);g.rotate(Math.PI/4);g.fillRect(-3,-3,6,6);g.restore()}
  grain(g,w,h,20)
 }),.8);
 const glow=material('white',paint(256,256,(g,w,h)=>{
  let grad=g.createRadialGradient(128,128,0,128,128,128);grad.addColorStop(0,'#fff6c4');grad.addColorStop(.24,'#ffb341bb');grad.addColorStop(1,'#ff9b2400');g.fillStyle=grad;g.fillRect(0,0,w,h)
 }),.68);glow.blending=T.AdditiveBlending;
 const gold=material('#c78b4b'),dark=material('#311a0f'),black=material('#110906'),light=material('#ffdfa2'),rim=material('#764125'),shine=material('#ffe0a6');
 const door=put(scene,material('white',paint(512,512,(g,w,h)=>{
  const grad=g.createRadialGradient(256,296,22,256,274,248);
  ['#fff8cd','#ffc46c','#8d3318','#28120e'].forEach((v,i)=>grad.addColorStop(i/3,v));g.fillStyle=grad;g.fillRect(0,0,w,h)
 })),0,3,-40,30,17);
 door.material.fog=false;
 function makeRow(n,visible=true){
  const g=new T.Group(),d=n*step;g.position.set(curve(d),0,-d);g.rotation.y=-Math.atan(.1815*Math.cos(.066*d));scene.add(g);
  g.visible=visible;
  const targets=[],disposables=[],edges=[],pictures=[];
  put(g,top,0,Y,0,9.3,step+.42).rotation.x=Math.PI/2;
  put(g,floor,0,0,0,9.3,step+.42).rotation.x=-Math.PI/2;
  if(n<0){
   for(const s of [-1,1]){
    const f=new T.Group();f.position.x=X*s;f.rotation.y=-s*Math.PI/2;g.add(f);
    put(f,wall,0,Y/2,0,step+.53,Y);
    for(const y of [.5,6.18])put(f,gold,0,y,.07,6.95,.044,.09);
    put(f,glow,0,5.43,.2,4.3,2.4);
    put(f,light,0,5.65,.39,1.48,.06,.17);
   }
   if(n===-2)put(g,wall,0,Y/2,step/2,10,Y+.6);
   return
  }
  const era=book.items[2*n].year,eraR=book.items[2*n+1]?.year;
  const stamp=paint(512,256,(ctx,w,h)=>{
   ctx.fillStyle='#552017';ctx.fillRect(0,0,w,h);
   ctx.textAlign='center';ctx.fillStyle='#efd09e';ctx.font='100px Georgia,SimSun';
   ctx.fillText(eraR&&eraR!==era?era+'  /  '+eraR:era,256,158,455);
   for(const y of [26,230]){ctx.fillRect(78,y,356,3);ctx.save();ctx.translate(256,y);ctx.rotate(.7854);ctx.fillRect(-10,-10,20,20);ctx.restore()}
  }),stampMat=material('white',stamp);
  put(g,stampMat,0,.013,-1.73,2.14,1.68).rotation.x=-Math.PI/2;
  disposables.push(stampMat,stamp);
  for(const s of [-1,1]){
   const f=new T.Group();f.position.x=X*s;f.rotation.y=-s*Math.PI/2;g.add(f);
   const id=n*2+(s===1?1:0),p=book.items[id];
   put(f,wall,0,Y/2,0,step+.45,Y);
   put(f,dark,step/2,Y/2,.01,.23,Y,.36);put(f,gold,step/2,Y/2,.2,.027,Y);
   for(const [y,h,z,m] of [[.25,.5,.13,dark],[.52,.04,.16,gold],[.12,.025,.17,light],[5.98,.034,.05,gold],[6.36,.34,.21,dark],[6.17,.03,.24,light],[6.52,.02,.23,gold]])put(f,m,0,y,.04,6.78,h,z);
   put(f,glow,0,5.43,.26,4.3,2.4);put(f,black,0,5.72,.38,1.56,.09,.16);put(f,light,0,5.65,.39,1.48,.06,.17);
   if(!p)continue;
   const y=3.86,W=4.32,H=2.86;
   let edge=material('#bc8c55');edges.push([edge,id]);disposables.push(edge);
   for(const [a,z,m] of [[.44,.03,black],[.36,.07,edge],[.31,.10,dark],[.25,.13,gold],[.19,.15,rim],[.11,.17,black],[.054,.185,shine]])put(f,m,0,y,z,W+a,H+a);
   // Keep the correct thumbnail bound until a decoded replacement is available.
   const tex=paint(144,96,(ctx,w,h)=>{
    if(!drawTile(ctx,p,w,h)){
     const shade=ctx.createLinearGradient(0,0,w,h);
     shade.addColorStop(0,'#c89b56');shade.addColorStop(1,'#743425');
     ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffedc7';
     ctx.font='18px Georgia';ctx.textAlign='center';ctx.fillText(p.year,72,54,132)
    }
   });
   const art=material('white',tex),mirror=material('#daa37a',tex);
   if(!previewSheet.naturalWidth)warmPictures().then(ok=>{
    if(!ok||!g.parent||art.map!==tex)return;
    if(drawTile(tex.image.getContext('2d'),p,144,96)){tex.needsUpdate=true;if(g.visible)kick()}
   });
   let pending=null,attempts=0,retry;
   const cancel=()=>{
    clearTimeout(retry);
    if(pending){pending.onload=pending.onerror=null;pending.removeAttribute('src');pending=null}
    attempts=0
   };
   const loadPicture=()=>{
    if(!g.parent||pending||art.map!==tex||attempts>=3)return;
    const im=pending=new Image();im.decoding='async';
    im.fetchPriority=Math.abs(id-selected)<3?'high':Math.abs(id-selected)<9?'auto':'low';
    im.onerror=()=>{
     if(im!==pending)return;
     if(g.parent&&++attempts<3)retry=setTimeout(()=>{pending=null;loadPicture()},900*attempts);
     else pending=null
    };
    im.onload=()=>{
     if(im!==pending||!g.parent||!im.naturalWidth)return;
     pending=null;
     const hd=new T.Texture(im);hd.colorSpace=T.SRGBColorSpace;hd.anisotropy=Math.min(mobile?2:8,gl.capabilities.getMaxAnisotropy());
     hd.needsUpdate=true;disposables.push(hd);
     art.map=mirror.map=hd;tex.dispose();
     if(g.visible)kick();else idle(()=>{if(g.parent&&!g.visible)gl.initTexture(hd)})
    };
    im.src=p.img
   };
   pictures.push({loadPicture,cancel});
   if(!mobile)loadPicture();
   const pic=put(f,art,0,y,.2,W,H);pic.userData.id=id;targets.push(pic);
   put(f,mirror,0,-y,.2,W,-H);
   const label=paint(1080,366,(ctx,w,h)=>{
    ctx.fillStyle='#21140f';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#bb915e';ctx.lineWidth=4;ctx.strokeRect(3,3,w-6,h-6);
    ctx.fillStyle='#e3ba80';ctx.fillRect(38,89,w-76,2);
    ctx.font='bold 51px SimSun,serif';ctx.fillStyle='#fff3d4';ctx.fillText(p.title,38,66,663);
    ctx.textAlign='right';ctx.font='38px Georgia, SimSun';ctx.fillStyle='#ebc689';
    ctx.fillText(String(id+1).padStart(3,'0')+'    /    '+p.year,w-38,64,315);
    ctx.textAlign='left';ctx.fillStyle='#ffeaca';
    let lines=[];
    for(let sz=46;sz>=24;sz-=2){
     ctx.font=sz+'px "Microsoft YaHei",sans-serif';lines=[];let line='';
     for(const c of p.body){
      if(ctx.measureText(line+c).width>w-87&&!/[，。？！、；：》”）]/.test(c)){lines.push(line);line=''}
      line+=c;
     }
     if(line)lines.push(line);
     if(lines.length<=4)break;
    }
    const spacing=244/Math.max(4,lines.length);
    lines.forEach((t,j)=>ctx.fillText(t,38,102+(244-spacing*lines.length)/2+spacing*(j+.78),w-76))
   }),plaque=material('white',label);
   const sign=put(f,plaque,0,1.39,.14,4.78,1.62);sign.userData.id=id;sign.userData.kind='label';targets.push(sign);
   disposables.push(tex,art,mirror,label,plaque)
  }
  rows.set(n,{g,targets,edges,disposables,pictures})
  if(!visible)for(const obj of disposables)if(obj.isCanvasTexture)gl.initTexture(obj);
 }
 makeRow(-2);makeRow(-1);
 function removeRow(n){const r=rows.get(n);scene.remove(r.g);r.pictures?.forEach(p=>p.cancel());r.disposables.forEach(x=>x.dispose());rows.delete(n)}
 // Prepare upcoming rows outside the render pass, including the return path.
 function prefetch(){
  if(warming)return;
  warming=true;
  idle(()=>{
   warming=false;if(mode!=='hall')return;
   const n=Math.floor(phase);
   for(const k of rows.keys())if(k>=0&&(k<n-(mobile?3:4)||k>n+ahead+(mobile?1:3)))removeRow(k);
   for(const k of mobile?[n+ahead+1,n-3]:[n+8,n-3,n+9,n-4]){
    if(k<0||2*k>=book.items.length||rows.has(k))continue;
    makeRow(k,false);prefetch();break
   }
  },{timeout:180})
 }
 function size(){
  const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;gl.setPixelRatio(Math.min(mobile?1.35:1.6,devicePixelRatio));gl.setSize(w,h,false);camera.aspect=w/h;
  camera.fov=Math.max(50,Math.min(83,2*Math.atan(1.05/camera.aspect)*180/Math.PI));camera.updateProjectionMatrix();kick()
 }
 function kick(){if(!raf&&mode==='hall')raf=requestAnimationFrame(draw)}
 function draw(){
  raf=0;if(mode!=='hall')return;
  const n=Math.floor(phase),last=Math.ceil(book.items.length/2);
  for(const [k,r] of rows)r.g.visible=k>=n-2&&k<=n+ahead;
  for(let k=Math.max(0,n-2);k<=n+ahead&&k<last;k++)if(!rows.has(k))makeRow(k);
  if(mobile){
   // Only the current pair needs full resolution. Start the next pair as we approach.
   const focus=Math.floor(selected/2),next=Math.abs(phase-focus)>.18?focus+Math.sign(phase-focus):focus;
   for(const [k,r] of rows)if(k!==focus&&k!==next)r.pictures?.forEach(p=>p.cancel());
   rows.get(focus)?.pictures.forEach(p=>p.loadPicture());
   if(next!==focus)rows.get(next)?.pictures?.forEach(p=>p.loadPicture())
  }
  for(const r of rows.values())for(const [mat,id] of r.edges)mat.color.set(id===selected?'#fff5b4':'#ac7844');
  const facing=selected%2?-1:1,portrait=camera.aspect<1;
  const yaw=facing*(side?Math.PI/2:portrait?.59:0);
  const d=phase*step-(side?0:portrait?5.8:6.95);
  const angle=-Math.atan(.1815*Math.cos(d*.066));
  const normalDistance=Math.max(2.77/camera.aspect,2.8)/Math.tan(camera.fov*Math.PI/360);
  const offset=side?facing*Math.min(3.05,Math.max(1.25,normalDistance-4.08)):lane;
  camera.position.set(curve(d)+offset*Math.cos(angle),side?2.80:3.02,-d-offset*Math.sin(angle));camera.rotation.order='YXZ';
  camera.rotation.set(tilt,angle+Math.max(-1.77,Math.min(1.77,yaw+spin)),0);
  const far=Math.min((phase+(mobile?3.45:6.8))*step,(last-.46)*step);
  door.position.set(curve(far),3.1,-far);
  gl.render(scene,camera);
  const actual=bounds(selected);
  host.dataset.artwork=String(selected+1);
  checkNarration(selected,!!actual&&actual.width>Math.min(75,innerWidth*.18)&&actual.height>55);
  prefetch()
 }
 function aim(i){
  if(prepared){prepared=false;size()}
  selected=i;phase=Math.floor(i/2);
  spin=tilt=lane=0;kick()
 }
 function strafe(x){
  if(side)return;
  lane=Math.min(2.45,Math.max(-2.45,lane+x));
  const desired=lane<0?0:1;
  if(Math.abs(lane)>.48&&selected%2!==desired&&book.items[selected^1]){
   spin=0;selected^=1;selectWall(selected)
  }
  kick()
 }
 // Wheel distance is authoritative. Never snap to a row or integrate a velocity.
 function scroll(pixels,keepWall=false){
  const last=Math.floor((book.items.length-1)/2);
  const next=Math.max(0,Math.min(last,phase+pixels/720));
  if(next===phase)return selected;
  phase=next;
  const row=Math.round(phase);
 const wall=selected%2;
  selected=Math.min(book.items.length-1,2*row+wall);
  kick();return selected
 }
 function hit(e){
  const rect=host.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},camera);
  return ray.intersectObjects([...rows.values()].flatMap(r=>r.g.visible?r.targets:[]),false)[0]?.object.userData.id
 }
 host.onpointerdown=e=>{
  if(!e.isPrimary)return;
  const r=host.getBoundingClientRect();
  drag={x:e.clientX,y:e.clientY,a:spin,b:tilt,lastX:e.clientX,lastY:e.clientY,floor:!side&&e.clientY>r.top+r.height*.79&&hit(e)==null};
  host.setPointerCapture(e.pointerId)
 };
 host.onpointermove=e=>{
  if(!drag){host.style.cursor=hit(e)!=null?'pointer':'grab';return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.axis&&Math.hypot(dx,dy)>7)drag.axis=Math.abs(dy)>Math.abs(dx)?'y':'x';
  if(!drag.axis)return;
  if(drag.floor||e.pointerType==='touch'&&drag.axis==='y'){
   if(drag.floor&&drag.axis==='x')strafe((e.clientX-drag.lastX)*5/host.clientWidth);
   if(drag.axis==='y'||Math.abs(dy)>20)moveInHall((drag.lastY-e.clientY)*2.5);
   drag.lastX=e.clientX;drag.lastY=e.clientY;return
  }
  spin=Math.max(-1.31,Math.min(1.31,drag.a+dx*.004));tilt=Math.max(-.21,Math.min(.21,drag.b+dy*.002));
  if(!side&&camera.aspect>=1&&Math.abs(spin)>.22&&((spin<0)!==!!(selected%2))){
   selected=selected^1;selectWall(selected)
  }
  kick()
 };
 host.onpointerup=e=>{
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,was=drag;drag=null;
  if(!was.axis&&Math.hypot(dx,dy)<7){const id=hit(e);if(id!=null)openArt(id)}
  else if(!was.floor&&e.pointerType==='touch'&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)&&camera.aspect<1)opposite()
 };
 host.onpointercancel=()=>drag=null;
 host.append(gl.domElement);
 window.addEventListener('resize',size);size();
 // Prime shader variants while the cover is idle. No audio or HD requests until entry.
 if(prepared){
  makeRow(0);
  if(gl.compileAsync)gl.compileAsync(scene,camera).catch(()=>{});
  const warmRow=n=>idle(()=>{
   if(!prepared||mode!=='cover'||document.hidden||folio.open||dlg.open)return;
   if(!rows.has(n))makeRow(n,false);
   if(n<ahead)warmRow(n+1)
  });
  warmRow(1)
 }
 function bounds(id){
  const pic=rows.get(Math.floor(id/2))?.targets.find(t=>t.userData.id===id);
  if(!pic)return;
  // Clip the frame against the view frustum; partially visible art must retain its anchor.
  let polygon=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>new T.Vector4(x,y,0,1).applyMatrix4(pic.matrixWorld).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix));
  for(const distance of [v=>v.w-.0001,v=>v.w+v.x,v=>v.w-v.x,v=>v.w+v.y,v=>v.w-v.y,v=>v.w+v.z,v=>v.w-v.z]){
   const clipped=[];
   for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(a),db=distance(b);
    if(da>=0)clipped.push(a);
    if((da>=0)!==(db>=0))clipped.push(a.clone().lerp(b,da/(da-db)));
   }
   polygon=clipped;if(!polygon.length)return;
  }
  const view=host.getBoundingClientRect();
  const points=polygon.map(v=>({x:view.left+(v.x/v.w+1)*view.width/2,y:view.top+(1-v.y/v.w)*view.height/2}));
  const xs=points.map(v=>v.x),ys=points.map(v=>v.y),x=Math.min(...xs),y=Math.min(...ys),width=Math.max(...xs)-x,height=Math.max(...ys)-y;
  if(width<12||height<12)return;
  const upper=points.filter(v=>v.y<=y+2),anchor={x:upper.reduce((s,v)=>s+v.x,0)/upper.length,y};
  return {x,y,width,height,points,anchor,id}
 }
 function opposite(){if(!book.items[selected^1])return;selected=selected^1;spin=tilt=0;selectWall(selected);kick()}
 return {aim,scroll,bounds,opposite,strafe,travel(){return {phase,lane,last:Math.floor((book.items.length-1)/2)}},refresh(){for(const k of rows.keys())removeRow(k);kick()},view(){side=!side;spin=tilt=lane=0;kick();return side},size}
}
