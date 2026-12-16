'use strict';
const $=s=>document.getElementById(s);
const template=location.protocol==='file:'?'<!doctype html>\n'+document.documentElement.outerHTML.replace($('data').textContent,'__BOOK__'):'';
let book=JSON.parse($('data').textContent),mode='cover',pos=0,world,playing=false,side=false,timer,toastTimer,delay=15,ac,score,muted=true,dirty=false;
const dlg=$('dialog'),panel=$('panel'),undo=[],digits='一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ');
let flat=false;
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',edit:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4 M3 22h18',sound:'M3 9h5l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',mute:'M3 9h5l5-4v14l-5-4H3z M16 9l6 6m0-6l-6 6',full:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',play:'M6 3l14 9-14 9z',pause:'M7 4v16 M17 4v16',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M5 5l14 14 M5 19L19 5',view:'M2 12Q12 -3 22 12Q12 27 2 12 M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',help:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',read:'M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',back:'M21 12H3m7-7-7 7 7 7'};
function icon(k){return '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const safe=s=>String(s).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const pad=i=>String(i).padStart(3,'0'),item=()=>book.items[pos],total=()=>book.items.length;
function btn(id,k,label,show=true,css='',disabled=false){
 return '<button data-act="'+id+'" class="'+css+'" title="'+label+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+(k?icon(k):'')+(show?'<span>'+label+'</span>':'')+'</button>'
}
function msg(t){$('toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2900)}
function age(p){
 if(!/^\d{4}(—\d{4})?$/.test(p.year))return '';
 let [a,b=a]=p.year.split('—').map(Number);
 if(a<1893||b>1976||b<a)return '';
 if(b===1893)return '初生';
 const lo=Math.max(0,a-1894),hi=Math.min(82,b-1893);
 return lo===hi?lo+'岁':lo+'–'+hi+'岁';
}
function cover(){
 document.title=book.name+' · 历史长廊';
 $('hero').style.backgroundImage='url("'+book.cover+'")';
 $('name').className=book.name==='毛泽东的一生'?'brush':'';
 $('name').style.setProperty('--title','url("'+book.logo+'")');
 $('name').setAttribute('aria-label',book.name);$('name').textContent=$('name').className?'':book.name;
 $('subtitle').textContent=book.subtitle;
 $('summary').innerHTML='<strong>'+book.chapters.length+'</strong> 章　/　<strong>'+total()+'</strong> 幅油画　/　<strong>'+book.archive.events.length+'</strong> 件事　';
 document.querySelector('.screening').innerHTML=icon('play')+'自动播放';
 $('timeline').innerHTML=book.chapters.map((c,i)=>'<button data-ch="'+i+'" title="'+safe(c.name)+'"><b></b><span>'+safe(c.range)+'</span>'+safe(c.name)+'</button>').join('');
}
function chromeUI(){
 let view=mode==='reading',hall=mode==='hall';
 $('tools').innerHTML=barTools(view,hall);
 $('controls').innerHTML=btn('prev','prev','后退',true,'',!pos)+'<div id="count">'+pad(pos+1)+' <i>/ '+pad(total())+'</i></div>'+btn('next','next','前进',true,'',pos===total()-1)+btn('play',playing?'pause':'play',playing?'暂停':'自动播放',false)+(hall?btn('open','read','读画'):btn('return','back','回长廊'));
 for(const b of $('timeline').children){
  const current=mode!=='cover'&&+b.dataset.ch===item().c;b.classList.toggle('now',current);
  b.disabled=!book.items.some(p=>p.c===+b.dataset.ch);
  if(current)b.scrollIntoView({block:'nearest',inline:'center'})
 }
 if(mode==='cover')$('timeline').scrollLeft=0;syncWalkControls();updateBar();
}
function hallTitle(){
 const p=item();savePainting();
 $('hallChapter').textContent='第'+digits[p.c]+'章　'+book.chapters[p.c].name+'　 /　'+p.year+ (age(p)?'　·　'+age(p):'');
 $('focus').textContent=p.title; wallUI(p,false);
}
function render(jump=false){
 document.body.dataset.mode=mode;if(mode!=='hall')quietGuide();
 if(mode!=='cover')savePainting();else offerResume();const p=item(),chapter='第'+digits[p.c]+'章　'+book.chapters[p.c].name;
 if(mode==='hall'){
  if(flat){mode='reading';return render()}
  try{
   if(!window.THREE){startEngine(pos);return} if(!world)world=makeRoom($('room'),i=>go(i,'reading'),advance);
   world.aim(pos);
   hallTitle();
   $('hint').textContent=innerWidth<720?'按住前进／后退行走　·　松手停下　·　左右环视':'按住前进／后退或滚轮行走　·　拖动环视　·　点画展开';
  }catch(err){
   console.warn('3D unavailable',err);flat=true;mode='reading';msg('当前设备无法开启 WebGL，已进入平面读画模式');return render()
  }
 }else if(mode==='reading'){
  paintReading(p);
  $('credit').textContent=p.custom?'自选配图':'AI 油画 · 历史情境示意';
  $('chapter').textContent=chapter;$('heading').textContent=p.title;
  $('period').textContent=[p.year,age(p),p.place].filter(Boolean).join('　·　');$('story').innerHTML=linkText(p.body,{});
  $('cite').innerHTML=icon('read')+' 查阅出处　'+p.links.length;
  $('portrait').innerHTML=portrait(book.chapters[p.c])+'分期肖像';
  wallUI(p,true);$('stage').scrollTop=$('essay').scrollTop=0;
 }
 chromeUI();
}
function pause(){clearTimeout(timer);playing=false}
function go(i,target=mode,jump=false){
 stopWalking();
 engineRequest++;
 if(target==='hall'&&!window.THREE&&!flat){pause();startEngine(i);return}
 pause();const old=mode;
 if(flat&&target==='hall'&&old==='reading'&&i===pos&&!jump)target='cover';
 const entering=old==='hall'&&target==='reading',leaving=old==='reading'&&target==='hall';
 const before=entering?world?.bounds(i):leaving?$('framed').getBoundingClientRect():null;
 pos=Math.max(0,Math.min(total()-1,i));mode=target;
 if(old!==mode)$('reading').classList.remove('bare');
 render(jump||old!=='hall');
 if(before&&!jump&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const after=entering?$('framed').getBoundingClientRect():world?.bounds(pos);
  if(!after||after.width<1||before.width<1)return;
  const outline=document.createElement('div');outline.className='trackFrame';
  document.body.append(outline);
  const bounds=r=>({left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'});
  const effect=outline.animate([{...bounds(before),opacity:.92},{...bounds(after),opacity:0}],{duration:420,easing:'ease-out'});
  effect.onfinish=()=>outline.remove()
 }
}
function advance(delta){if(mode==='hall'&&world){moveInHall(delta*180);return}go(pos+delta,mode==='cover'?'hall':mode)}
function play(){
 if(playing){pause();chromeUI();return}
 go(mode==='cover'||pos===total()-1?0:pos,'reading');
 playing=true;chromeUI();
 timer=setTimeout(function tick(){
  if(!playing)return;
  if(pos===total()-1){pause();chromeUI();msg('已到尾声');return}
  pos++;render();timer=setTimeout(tick,delay*1000)
 },delay*1000)
}
function popup(title,html){quietGuide();
 pause();chromeUI();
 panel.innerHTML='<div class="bar"><h3>'+safe(title)+'</h3>'+btn('close','close','关闭',false,'close')+'</div>'+html;
 if(!dlg.open)dlg.showModal();panel.scrollTop=0
}
function grid(){
 popup('历史图录','<div class="row"><input id="query" type="search" placeholder="查找年份、人物、地点或事件" aria-label="搜索图录"><select id="filter" aria-label="章节"><option value="-1">全部章节</option>'+book.chapters.map((c,i)=>'<option value="'+i+'">'+safe(c.name)+'</option>').join('')+'</select><small id="hits"></small><button id="findEvents" class="outlined">查找事件</button></div><div id="grid"></div>');
 const list=()=>{
  const q=$('query').value.trim().toLowerCase(),f=+$('filter').value;
  let html='',hits=0;book.items.forEach((p,i)=>{
   const [a,b=a]=p.year.split('—').map(Number);
   if(f!==-1&&p.c!==f||!([p.place,p.year,p.title,p.body,book.chapters[p.c].name].join(' ').toLowerCase().includes(q)||(/^\d{4}$/.test(q)&&q>=a&&q<=b)))return;
   hits++;
   html+='<button class="card" data-id="'+i+'"><img loading="lazy" alt="" src="'+p.img+'"><small>'+pad(i+1)+'　'+safe(p.year)+'</small><span>'+safe(p.title)+'</span></button>'
  });
  $('findEvents').textContent='相关事件 · '+events.filter(v=>matches(v,q)).length;$('hits').textContent=hits+' 幅';$('grid').innerHTML=html||'未找到匹配画作'
 };
 $('findEvents').onclick=()=>{const q=$('query').value;dlg.close();openIndex({q})};$('filter').onchange=$('query').oninput=list;list()
}
function cite(){
 const p=item();
 popup(p.title+' · 资料出处','<p>本幅为传记叙述。点击资料名可联网查阅，画面、人物姿态和场景布置仅供理解时代背景。</p>'+p.links.map(k=>{
  const [a,b,u]=book.sources[k];return '<a href="'+safe(u)+'" target="_blank" rel="noopener noreferrer">'+safe(a)+'　·　'+safe(b)+'</a>'
 }).join('')+(p.links.length?'':'<p>本幅暂未附出处。</p>'))
}
function help(){
 popup('观展指南','<p>点击「人生年表」或按 Y 检索事件。◆ 表示重点深读。点击姓名读人物小传，点有下划线的篇名读作品。按人物、年龄或故事线筛选，点开专题串读。返回上页保留筛选，按 Esc 或点右上角关闭回原处。插画与路线图为示意，出处链接需联网。</p><p>滚轮或按住前后按钮行走。左右拖动地面或按 A、D 横移，拖动画面环视。点「换侧」看对面，点「看墙」正对画作。停在画前自动讲解，点「讲解」可静音。</p><p>点击画作或按 Enter 读画。按 Esc 回长廊，再按一次回封面。点底部年份直达章节。全局搜索 S　图录 G　全屏 F　配乐 M　读画时隐藏文字 T　。</p><p>空格开始或暂停自动读画。切换画作、查看出处或打开菜单会暂停播放。</p><label>每幅停留时间　<select id="interval">'+[6,10,15,20,30,45].map(n=>'<option '+(n===delay?'selected':'')+' value="'+n+'">'+n+' 秒</option>').join('')+'</select></label><p>年龄按画面所列年份内可能的周岁范围显示。生日为 1893 年 12 月 26 日，逝世于 1976 年 9 月 9 日。跨年条目取整个区间。尾声按主题回望。</p><p>画作由 AI 绘制，人物相貌、衣饰、建筑与场景可能有偏差。史料入口附在各幅展签后。配乐为浏览器合成的原创旋律。阅读进度和收藏仅保存在本机当前浏览器。</p>');
 $('interval').onchange=e=>delay=+e.target.value
}
async function music(){
 try{
  if(!ac)ac=new AudioContext();
  if(!muted){await ac.suspend();muted=true;chromeUI();return}
  await ac.resume();muted=false;
  if(!score){
   const master=ac.createGain();master.gain.value=.14;master.connect(ac.destination);
   let beat=0,t=ac.currentTime;
   const melody=[0,7,12,14,16,14,12,7,9,12,7,4,2,4,7,null,7,9,12,16,19,16,14,12,9,7,4,2,0,null,null,null];
   function note(p,start,length,level){
    const o=ac.createOscillator(),v=ac.createGain();o.type='sine';o.frequency.value=146.83*2**(p/12);
    v.gain.setValueAtTime(.0001,start);v.gain.exponentialRampToValueAtTime(level,start+.19);v.gain.exponentialRampToValueAtTime(.0001,start+length);
    o.connect(v);v.connect(master);o.start(start);o.stop(start+length+.1)
   }
   score=setInterval(()=>{
    if(muted)return;t=Math.max(ac.currentTime,t);
    while(t<ac.currentTime+.5){let v=melody[beat%32];if(v!=null){note(v,t,3.8,.52);note(v+12,t,2,.07)}
    if(beat%4===0)note([-12,-8,-10,-15,-12,-8,-15,-12][beat%32/4],t,5,.65);t+=.83;beat++}
   },160)
  }
  chromeUI()
 }catch{msg('此浏览器未能启动音频')}
}
function exportBook(){
 const payload=JSON.stringify(book).replaceAll('<','\\u003c');
 const html=template.replace('__BOOK__',()=>payload);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
 a.download=book.name+'·历史长廊·传记版_编辑版.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);dirty=false
}
function commit(){
 dirty=true;world?.refresh();cover();render(true)
}
function remember(){
 undo.push({book:{...book,items:book.items.slice(),chapters:book.chapters.slice(),sources:{...book.sources}},pos});
 if(undo.length>24)undo.shift()
}
function restore(){
 const state=undo.pop();if(!state)return;book=state.book;pos=state.pos;commit()
}
function editor(isCover=mode==='cover'){
 const p=item(),c=book.chapters[p.c],src=(isCover?book.cover:p.img);
 const field=(k,a,v,len=48)=>'<label>'+a+'<input id="'+k+'" maxlength="'+len+'" value="'+safe(v)+'"></label>';
 const action=(id,label,disabled=false)=>btn(id,null,label,true,'outlined',disabled);
 const ids=book.items.map((it,i)=>[it,i]).filter(([it])=>it.c===p.c);
 const index=ids.findIndex(([,i])=>i===pos);
 popup(isCover?'编辑封面':'编辑第 '+pad(pos+1)+' 幅','<div class="editor"><section><img id="preview" alt="配图预览" src="'+src+'"><label>更换图片 · 可拖入预览区<input type="file" id="upload" accept="image/png,image/jpeg,image/webp"></label>'+
 (isCover?'':('<label>本章顺序 · 拖动缩略图或使用前移、后移</label><div id="order">'+ids.map(([q,i])=>'<button title="'+safe(q.title)+'" draggable="true" data-order="'+i+'" class="'+(pos===i?'current':'')+'"><img draggable="false" alt="'+pad(i+1)+'" src="'+q.img+'"></button>').join('')+'</div>'))+
 '</section><section>'+(isCover?field('ename','主标题',book.name,12)+field('esub','副标题',book.subtitle,32):
 '<div class="row">'+field('ec','章名 · 全章生效',c.name,12)+field('er','时间轴标签',c.range,14)+'</div><div class="row">'+field('ey','年份',p.year,18)+field('ep','地点',p.place)+'</div>'+field('et','标题',p.title,28)+'<label>展签<textarea id="eb" rows="5">'+safe(p.body)+'</textarea></label><label>出处 · 每行填写名称、竖线和 https 网址<textarea id="el" rows="2">'+safe(p.links.map(k=>{const [a,b,u]=book.sources[k];return a+' · '+b+'|'+u}).join('\n'))+'</textarea></label>')+
 '</section></div><div class="row">'+(isCover?'':action('left','前移',!index)+action('right','后移',index===ids.length-1)+action('duplicate','复制')+action('new','新增')+action('delete','删除',ids.length===1))+
 action('swap',isCover?'编辑画作':'编辑封面')+action('undo','撤销',!undo.length)+'</div><p class="note" id="warning">应用后可预览。刷新或关闭会丢失修改，请导出留存。</p><div class="row">'+action('apply','应用并预览')+btn('export',null,'应用并导出 HTML',true,'primary')+'</div>');
 let fileBusy=false;
 const warn=s=>{$('warning').textContent=s;$('warning').scrollIntoView({block:'nearest'})};
 async function upload(f){
  if(!f)return;
  if(!['image/png','image/jpeg','image/webp'].includes(f.type))return warn('请选择 PNG、JPEG 或 WebP 图片。');
  const preview=$('preview');fileBusy=true;
  try{
   const url=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)});
   const image=new Image();image.src=url;await image.decode();preview.src=url
  }catch{if(preview.isConnected)warn('图片无法读取')}finally{fileBusy=false}
 }
 $('upload').onchange=e=>upload(e.target.files[0]);$('preview').ondragover=e=>e.preventDefault();$('preview').ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files[0])};
 function save(){
  if(fileBusy){warn('正在读取图片');return false}
  const img=$('preview').src,val=id=>$(id).value.trim();
  if(isCover){
   if(!val('ename')){warn('请填写标题');return false}
   if(val('ename')===book.name&&val('esub')===book.subtitle&&img===src)return true;
   remember();book.name=val('ename');book.subtitle=val('esub');book.cover=img
  }else{
   if(!val('et')||!val('ec')||!val('ey')){warn('请填写章名、年份和标题');return false}
   const updated={...p,year:val('ey'),place:val('ep'),title:val('et'),body:val('eb'),img};
   if(img!==src)updated.custom=true;
   const list=val('el').split('\n').filter(Boolean).map(s=>s.split('|').map(v=>v.trim()));
   if(list.some(x=>x.length!==2||!x[0]||!/^https:\/\/[^ ]+$/i.test(x[1]))){warn('请按“资料名|https://网址”填写出处。');return false}
   const additions={};
   updated.links=list.map(([name,url],i)=>{
    const original=Object.keys(book.sources).find(k=>{const [a,b,u]=book.sources[k];return a+' · '+b===name&&u===url});
    if(original)return original;
    const k='ref'+Date.now()+'_'+i;additions[k]=['补充资料',name,url];return k
   });
   if(Object.keys(updated).every(k=>k==='links'?p.links.join()===updated.links.join():p[k]===updated[k])&&val('ec')===c.name&&val('er')===c.range)return true;
   remember();Object.assign(book.sources,additions);book.items[pos]=updated;book.chapters[p.c]={...c,name:val('ec'),range:val('er')}
  }
  commit();return true
 }
 function move(from,to){
  if(from===to||book.items[from]?.c!==book.items[to]?.c||!save())return;
  remember();book.items.splice(to,0,book.items.splice(from,1)[0]);pos=to;commit();editor(false)
 }
 let dragging;
 panel.querySelectorAll('[data-order]').forEach(b=>{
  b.ondragstart=()=>dragging=+b.dataset.order;b.ondragover=e=>e.preventDefault();
  b.ondrop=e=>{e.preventDefault();if(dragging!=null)move(dragging,+b.dataset.order)};
  b.onclick=()=>{if(save()){pos=+b.dataset.order;render(true);editor(false)}}
 });
 panel.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
  const a=b.dataset.act;
  if(a==='close')return;
  if(a==='undo'){restore();editor(isCover);return}
  if(a==='left'||a==='right')return move(pos,pos+(a==='left'?-1:1));
  if(!save())return;
  if(a==='swap')return editor(!isCover);
  if(a==='apply'||a==='export'){
   dlg.close();go(isCover?0:pos,isCover?'cover':'reading');
   if(a==='export')exportBook();else msg('已应用，记得导出 HTML 留存');return
  }
  if(a==='delete'){
   if(ids.length===1||!confirm('删除当前画作？可用撤销恢复。'))return;
   remember();book.items.splice(pos,1);if(index===ids.length-1)pos--
  }else if(a==='duplicate'||a==='new'){
   remember();const q={...item(),uid:Math.max(...book.items.map(z=>z.uid),108)+1};
   if(a==='new')Object.assign(q,{title:'新增画作',body:'',links:[]});
   book.items.splice(++pos,0,q)
  }else return;
  commit();editor(false)
 })
}
function portrait(ch){
 const [x,y]=ch.focus;
 return '<span class="bust"><img alt="本章油画局部" style="left:'+(50-x*2.35)+'%;top:'+(50-y*1.56)+'%" src="'+ch.portrait+'"></span>'
}
function act(a){
 if(handleTop(a))return;switch(a){case 'years':openIndex();break;case 'stories':openIndex({page:'stories'});break;case 'wall':openIndex({wall:item().uid||0});break;
  case 'start':go(0,'hall');break;
  case 'home':go(0,'cover');break;
  case 'prev':advance(-1);break;
  case 'next':advance(1);break;
  case 'open':go(pos,'reading');break;
  case 'return':go(pos,'hall');break;
  case 'grid':grid();break;
  case 'cite':cite();break;
  case 'portrait':{
   const ch=book.chapters[item().c];
   popup(ch.name+' · 分期肖像','<div class="portraitView">'+portrait(ch)+'<p>'+safe(ch.range)+'　·　AI 油画<br>选自初版《'+safe(ch.label)+'》局部<br>人物形象为本章示意，非历史照片。</p></div><div class="portraits">'+book.chapters.map((q,i)=>'<button data-portrait="'+i+'" title="'+safe(q.name)+'">'+portrait(q)+'<small>'+(i+1)+'</small></button>').join('')+'</div>');
   panel.querySelectorAll('[data-portrait]').forEach(b=>b.onclick=()=>{dlg.close();go(book.items.findIndex(p=>p.c===+b.dataset.portrait),'reading')});break
  }
  case 'edit':if(template)editor();break;
  case 'close':dlg.close();break;
  case 'view':if(mode==='hall'){side=world.view();chromeUI()}break;
  case 'text':if(mode==='reading'){$('reading').classList.toggle('bare');chromeUI()}break;
  case 'play':play();break;
  case 'help':help();break;
  case 'music':music();break;
  case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>msg('浏览器未允许全屏'));break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-ch'))go(book.items.findIndex(p=>p.c===+b.dataset.ch),mode==='reading'?'reading':'hall',true);
 else if(b.hasAttribute('data-id')){dlg.close();go(+b.dataset.id,'reading')}
 else if(b.dataset.act)act(b.dataset.act)
});
document.addEventListener('fullscreenchange',chromeUI);
document.addEventListener('keydown',e=>{
 if(folio.open||dlg.open||e.altKey||e.metaKey||e.ctrlKey)return;
 const key=e.key.toLowerCase();if(key==='s'){e.preventDefault();openIndex({page:'search'});return}
 if(key==='enter'&&document.activeElement?.tagName==='BUTTON')return;
 const a=({arrowleft:'prev',arrowup:'prev',arrowright:'next',arrowdown:'next',' ':'play',f:'full',y:'years',v:'view',g:'grid',m:'music',e:'edit',t:'text','?':'help',enter:mode==='cover'?'start':'open',escape:mode==='reading'?'return':'home'})[key];
 if(a){e.preventDefault();act(a)}
});
window.addEventListener('wheel',e=>{
 if(folio.open||mode!=='hall'||e.ctrlKey||dlg.open||!world||!e.deltaY)return;
 e.preventDefault();
 const unit=e.deltaMode===1?32:e.deltaMode===2?720:1;
 moveInHall(e.deltaY*unit,false);
},{passive:false});
let touch;
$('reading').ontouchstart=e=>touch=e.touches[0];
$('reading').ontouchend=e=>{const t=e.changedTouches[0];if(touch&&Math.abs(t.clientX-touch.clientX)>65&&Math.abs(t.clientY-touch.clientY)<40)advance(t.clientX<touch.clientX?1:-1);touch=null};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
// The archive lives entirely in the exported book. Painting uid stays stable during editing.
paths.story='M4 5h16M4 12h16M4 19h16M8 3v4M16 10v4M10 17v4';
const folio=$('folio'),{events,links,topics,sources:library}=book.archive,allTopics=Object.values(topics);
const ev=i=>events[i-1],art=id=>book.items.find(p=>p.uid===+id),byArt=id=>(links[id]||[]).map(ev);
const important=events.filter(e=>e.deep);
const extras={
'彭德怀':[88,141,151,223,258,259,275,316,317,318],
'周恩来':[69,130,133,134,158,161,168,199,200,201,209,211,216,222,235,252,258,322,327,359,370,372,376,377,393,395],
'朱德':[88,89,95,141,168,199,222,235,244,388,398],
'刘少奇':[53,222,312,333,350,353,360,365],
'邓小平':[277,379,381,386,388,389,392,396],
'杨开慧':[46,54,107,217],'毛岸英':[54,107,217,250,261],'贺子珍':[90,156,169,315],
'江青':[173,181,354,359,380,384,387,390],'陈毅':[88,97,100,101,237,356,375],
'林彪':[363,367,371,372,382],'蒋介石':[69,75,158,199,201,208,209,211],
'张国焘':[141,143],'蔡和森':[19,26,28,44,47],'刘思齐':[250,261],
'尼赫鲁':[283,322,335,336,337,338],'赫尔利':[199,200,201,209],
'斯诺':[153,368],'尼克松':[368,370,376,377],'袁文才':[84,85,86],'黄炎培':[205]};
const directory=[...new Set([...Object.keys(extras),...'毛顺生 文氏 文运昌 毛泽民 毛泽覃 毛泽建 毛楚雄 李敏 李讷 杨昌济 萧子升 何叔衡 周世钊 李大钊 陈独秀 易礼容 王佐 李立三 张学良 杨虎城 王稼祥 刘伯承 斯特朗 任弼时 史沫特莱 斯大林 赫鲁晓夫 陈云 聂荣臻 基辛格 田中角荣 华国锋'.split(' ')])];
const aliases={80:'民兵 民团 差点被捉 抓捕 脱险 逃脱 铜鼓遇险',199:'延安谈判 联合政府',200:'延安谈判',201:'延安谈判',322:'中印战争 对印战争',335:'中印战争 对印战争',336:'中印战争 对印战争 中印边界冲突',337:'中印战争 对印战争',338:'中印战争 对印战争',339:'中印战争 对印战争',351:'文革',319:'三年困难时期 大饥荒',372:'林彪事件 913',395:'天安门事件'};
const normalize=s=>String(s||'').toLowerCase().replace(/[\s年月日.\/·，、\-—]/g,'');
const pathsByLife=new Set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,35,37,38,44,46,54,60,61,62,80,90,99,107,114,137,145,150,153,156,169,170,173,181,194,214,217,221,225,233,243,250,257,261,262,292,294,313,315,320,352,368,375,387,393,397,398,399,400,401]);
function period(e){
 if(!e.y)return {label:e.d==='幼年'?'幼年':'少年',lo:-1,hi:-1};
 const y=e.y,last=+(e.d.match(/—(\d{4})/)?.[1]||y);
 const bound=end=>{
  let when=end&&e.d.includes('—')?e.d.split('—')[1]:e.d;
  const year=end?last:y;
  const a=when.match(/^(?:\d{4}\.)?(\d\d)(?:\.(\d\d))?$/);
  let mo=+(a?.[1]||0),day=+(a?.[2]||0);
  if(/^\d\d$/.test(when)&&e.d.split('—')[0].length===10){mo=+e.d.slice(5,7);day=+when}
  if(!mo&&/春|夏|秋|年初/.test(when)&&!when.includes('冬'))mo=6;
  if(!mo&&/^\d{4}\.\d{2}/.test(when))mo=+when.slice(5,7);
  const before=mo?mo<12||mo===12&&(day?day<26:!end):!end;
  return Math.max(0,Math.min(82,year-1893-(before?1:0)));
 };
 const lo=bound(false),hi=Math.max(lo,bound(true));
 return{lo,hi,last,label:lo===hi?lo+'岁':lo+'–'+hi+'岁'};
}
const aux=events.map(e=>{
 const raw=[e.title,e.text,...(e.deep||[])].join(' ');
 const names=directory.filter(n=>extras[n]?.includes(e.i)||raw.includes(n));
 const terms=normalize([e.d,raw,e.p,e.ch,e.t,...names,aliases[e.i],e.i>=350&&e.i<=396?'文化大革命时期 文革':'',...e.ts.map(k=>topics[k].title)].join(' '));
 return {names,terms,...period(e)};
});
const about=e=>aux[e.i-1],people=directory.filter(n=>aux.some(a=>a.names.includes(n)));
const matches=(e,q)=>String(q||'').trim().split(/\s+/).every(word=>{
 if(/^M\d{3}$/i.test(word))return e.i===+word.slice(1);
 if(/^\d{4}$/.test(word))return !!e.y&&+word>=e.y&&+word<=about(e).last;
 return about(e).terms.includes(normalize(word))||normalize(art(e.a)?.title).includes(normalize(word))
});
const entry=e=>'<button class="eventRow" data-event="'+e.i+'"><time>'+safe(e.d)+'</time><i class="'+(e.deep?'ruby':'')+'"></i><b>'+safe(e.title)+'</b><small>'+safe(e.t)+'</small><span>›</span></button>';
function wallUI(p,reading){
 const es=byArt(p.uid);
 const w=$('atWall');w.textContent=es.length?'相关事件　'+es.length+'':'人生年表';
 if(!reading)return;
 const lead=es.find(e=>e.deep&&e.a===p.uid)||es.find(e=>e.deep);
 const featured=lead?'<button class="featureEvent" data-event="'+lead.i+'"><small>◆ 重点深读</small><span>'+safe(lead.title)+'</span></button>':'';
 $('associated').innerHTML=es.length?featured+'<div class="assocTitle"><button data-act="wall">画中与画外　'+es.length+'</button><small>◆ 重点深读</small></div>'+es.map(entry).join(''):'<button data-act="years">查看人生年表</button>';
}
$('associated').addEventListener('click',e=>{const el=e.target.closest('[data-event]');if(el)openIndex({page:'detail',id:+el.dataset.event,sequence:byArt(item().uid).map(x=>x.i)})});
function choose(field,name,opts,v){
 return '<select aria-label="'+name+'" data-s="'+field+'"><option value="">'+name+'</option>'+opts.map(x=>'<option '+(String(x)===String(v)?'selected ':'')+'value="'+safe(x)+'">'+safe(x)+(field==='age'?'岁':field==='yr'?'年':'')+'</option>').join('')+'</select>'
}
const uniqueVals=key=>[...new Set(events.map(e=>e[key]))];
function sourceHTML(keys){
 return keys.map(k=>{const [who,title,url]=library[k];return '<a href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">'+safe(who)+' · '+safe(title)+'</a>'}).join('')
}
const topicArt={T01:9,T02:20,T03:36,T04:37,T05:38,T06:41,T07:43,T08:48,T09:49,T10:61,T11:63,T12:65,T13:68,T14:66,T15:75,T16:86,T17:87,T18:89,T19:92,T20:95,T21:96,T22:98};
// Distances on these diagrams do not encode distances on the ground.
const routes=[
 {title:'湘赣边界 · 两段行程',ids:[80,81,82,83,85,86],names:['安源至张家坊','铜鼓等地','文家市','三湾','大仓村','茅坪'],xy:[[58,47],[184,47],[325,47],[325,159],[184,159],[58,159]]},
 {title:'长征 · 由赣入黔',ids:[126,127,128,129,130,131],names:['于都','湘江','通道','黎平','遵义','土城'],xy:[[55,47],[184,47],[324,47],[324,159],[184,159],[55,159]]},
 {title:'赤水河 · 四次往返',ids:[131,132,135,136],names:['土城一带','太平渡等','茅台一带','太平渡等'],river:true},
 {title:'从金沙江到陕北',ids:[138,139,140,141,142,146],names:['金沙江','大渡河','夹金山','懋功','草地','吴起镇'],xy:[[54,47],[184,47],[324,47],[324,159],[184,159],[54,159]]},
 {title:'离开延安之后',ids:[222,225,229,231,233,234],names:['延安','佳县','黄河','城南庄','花山村','西柏坡'],xy:[[55,47],[184,47],[324,47],[324,159],[184,159],[55,159]]}
];
const compare=[
 [[199,200,201],'两份方案的先后次序','赫尔利带来的方案','强调先统一军令，解决军队归属。','中共另提的五点','先组成联合政府，由新政府统一各方力量。'],
 [[208,209,211,212,216],'重庆会谈留下了什么','写进纪要','和平建国，召开政治协商会议。','继续交涉','解放区政权的地位、军队整编的具体条件。'],
 [[322,335,336,337,338,339],'回到哪条线？','10月24日 · 中方建议','以实际控制线为后撤依据，双方各退二十公里。','10月27日 · 印方回信','尼赫鲁主张先恢复9月8日以前的状态。'],
 [[314,316,317,318],'庐山会议的转折','7月14日 · 彭德怀来信','写下对经济建设成绩和问题的看法。','7月23日 · 毛泽东讲话','把不同意见同右倾相联系，会议转向批判。'],
 [[256,265,277,286,319,330,332],'同一块田，三个问题','1950—1955 · 谁来种','土地分到户后，互助和入社又改变了经营方式。','1961 · 怎么分、在哪里吃','食堂由社员讨论去留，基本核算单位向生产队下放。'],
 [[296,297,298,299],'相距十五天的判断','4月30日','请民主党派负责人帮助整风，提出批评。','5月15日','毛泽东撰文，对部分意见的政治性质作出新判断。'],
 [[389,392,395,396],'整顿的起落','1975年初','支持邓小平主持整顿，先从铁路等部门开始。','1975年11月后','转向批邓。次年4月邓小平被撤职。'],
 [[367,371,372,363],'接班安排的破裂','1969年4月','林彪作为接班人被写入党章。','1971年9月','林彪等人乘坐的飞机坠毁在蒙古境内。'],
 [[368,369,370,376,377],'一场会谈，两份记录','2月21日 · 北京','中美元首在书房会面，商谈国际形势与双边关系。','2月28日 · 上海','公报分别陈述立场，保留分歧，开启关系正常化进程。']
];
const curated={T04:0,T05:0,T08:1,T09:2,T13:4};
function stripDiagram(route,cur){
 const r=routes[route];
 const path='<defs><marker id="tip" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#9b3925"/></marker></defs>';
 let svg='';
 if(r.river){
  svg=terrain()+'<path d="M177 235 Q220 230 239 202 T218 158 Q210 147 227 131 T210 94 Q186 87 189 62 T157 34 L146 4" stroke="#377377" stroke-width="6" fill="none"/>'+
   '<g font-size="21" fill="#967b54" letter-spacing="6"><text x="57" y="98">川南</text><text x="311" y="156">黔北</text></g>'+
   '<text x="117" y="22" fill="#317172">赤水河</text><text x="215" y="32">土城</text><text x="299" y="82">太平渡</text><text x="312" y="111">二郎滩</text><text x="278" y="215">茅台</text><text x="316" y="194">· 遵义</text>'+
   '<path d="M173 45Q6 189 166 100 M259 97 Q351 176 274 183 M196 179 Q121 158 182 126 M262 127 Q352 125 347 230" fill="none" stroke="#ab704d" stroke-width="1.5" stroke-dasharray="4 4"/>';
  [[228,51,127,51],[164,100,257,100],[277,182,197,182],[183,129,266,129]].forEach(([x,y,u,z],i)=>{
   svg+='<g opacity="'+(cur===i?1:.56)+'"><path d="M'+x+' '+y+' L'+u+' '+z+'" stroke="#9b3925" stroke-width="'+(cur===i?3.5:2)+'" marker-end="url(#tip)"/><circle cx="'+x+'" cy="'+y+'" r="13" fill="#952e1d"/><text x="'+x+'" y="'+(y+5)+'" fill="white">'+(i+1)+'</text></g>'
  })
 }else if(route===1||route===3){
  const pts=route===1?[[329,153],[211,162],[171,125],[143,94],[93,59],[47,32]]:[[88,205],[80,161],[99,124],[120,95],[117,49],[289,29]];
  const labels=route===1?[[328,182],[222,193],[196,123],[156,76],[112,41],[46,13]]:[[129,214],[36,154],[145,148],[165,104],[151,40],[290,59]];
  svg=terrain()+'<g font-size="21" fill="#b09977" letter-spacing="5">'+(route===1?'<text x="306" y="88">江西</text><text x="215" y="66">湖南</text><text x="61" y="118">贵州</text><text x="135" y="210">广西</text>':'<text x="228" y="194">云南</text><text x="222" y="131">四川</text><text x="216" y="75">甘肃</text><text x="317" y="97">陕北</text>')+'</g>'+
   '<path d="M'+pts.map(a=>a.join(' ')).join(' L')+'" fill="none" stroke="#93361f" stroke-width="2" stroke-dasharray="5 3"/>';
  pts.forEach(([x,y],i)=>{svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(cur===i?13:10)+'" fill="'+(cur===i?'#942817':'#7e613d')+'"/><text x="'+x+'" y="'+(y+4)+'" fill="white" font-size="13">'+(i+1)+'</text><text x="'+labels[i][0]+'" y="'+labels[i][1]+'">'+r.names[i]+'</text>'})
 }else{
  svg='<path d="M'+r.xy.map(a=>a.join(' ')).join(' L')+'" stroke="#ac8b5b" fill="none" stroke-width="1.5" stroke-dasharray="4 3"/>';
  r.xy.forEach(([x,y],i)=>{svg+='<circle cx="'+x+'" cy="'+y+'" r="15" fill="'+(i===cur?'#9c301b':'#785a38')+'"/><text x="'+x+'" y="'+(y+5)+'" fill="white">'+(i+1)+'</text><text x="'+x+'" y="'+(y+35)+'">'+r.names[i]+'</text>'})
 }
 return '<div class="diagram"><h4>'+r.title+'</h4><svg aria-label="'+r.title+' 路线示意" role="img" viewBox="0 0 372 238" text-anchor="middle" fill="#503928" font-size="15">'+path+svg+'</svg><div class="routeButtons">'+r.ids.map((n,j)=>'<button data-route="'+route+'" data-idx="'+j+'" aria-pressed="'+(j===cur)+'" class="'+(j===cur?'picked':'')+'">'+(r.river?'一二三四'[j]+'渡':j+1)+'</button>').join('')+'</div><div class="routeText"><b>'+ev(r.ids[cur]).d+'　'+r.names[cur]+'</b>'+safe(ev(r.ids[cur]).text)+'</div><small>行程示意 · 仅示节点关系，不按比例，不复原具体道路</small></div>'
}
function terrain(){
 return '<g stroke="#ad9669" opacity=".19" fill="none">'+Array.from({length:18},(_,i)=>'<path d="M0 '+(60+i*7)+' Q74 '+(-26+i*7)+' 125 '+(36+i*8)+' T265 '+(72+i*7)+' T372 '+(49+i*9)+'"/>').join('')+'</g><path d="M350 17l-5 18 5-4 5 4Z" fill="#745938"/><text x="350" y="14" font-size="11">北</text>'
}
function nextPrev(id,list,isTopic){
 const i=list.indexOf(id);
 return '<div class="turns">'+[-1,1].map(d=>{
  const n=list[i+d];if(!n||i<0)return '<span></span>';
  return '<button data-next="'+n+'"><small>'+(d===-1?'上一':'下一')+(isTopic?'篇':'件')+(d===1?'':'')+'</small>'+safe(isTopic?topics[n].title:ev(n).title)+'</button>'
 }).join('')+'</div>'
}
function detailHTML(s){
 const topic=s.page==='topic',v=topic?topics[s.id]:ev(s.id),anchor=topic?topicArt[s.id]:v.a;
 const first=topic?ev(v.ids[0]):v;
 const aid=art(anchor)?anchor:book.items.find(p=>links[p.uid]?.includes(first.i))?.uid,p=art(aid);
 const route=topic?curated[v.id]??-1:routes[2].ids.includes(v.i)?2:routes.findIndex(r=>r.ids.includes(v.i));
 const cr=compare.find(c=>topic?v.ids.some(i=>c[0].includes(i)):c[0].includes(v.i));
 const peopleNames=[...new Set((topic?v.ids:[v.i]).flatMap(i=>about(ev(i)).names))].slice(0,12);
 const d=topic?v.focus+'　·　'+v.ids.length+' 件关联事件':v.d+'　·　'+about(v).label;
 let graphic='';
 if(route>=0)graphic=stripDiagram(route,Math.max(0,routes[route].ids.indexOf(v.i)));
 else if(cr)graphic='<div class="ledger"><h4>'+cr[1]+'</h4><b>'+cr[2]+'</b><p>'+cr[3]+'</p><b>'+cr[4]+'</b><p>'+cr[5]+'</p></div>';
 const poster=p?'<figure class="plate"><img loading="lazy" src="'+p.img+'" alt="'+safe(p.title)+'"><figcaption>'+safe(p.title)+' · 情境示意</figcaption></figure>':'';
 const series=topic?s.chain||Object.keys(topics):s.sequence||events.map(e=>e.i);
 const ids=topic?[...v.ids,...v.more]:[...new Set(v.ts.flatMap(k=>topics[k].ids))].filter(i=>i!==v.i).sort((a,b)=>a-b);
 const txt=v.deep?v.deep.map((t,i)=>'<section><h4><em>0'+(i+1)+'</em>'+['背景与处境','事情的经过','结果与影响'][i]+'</h4><p>'+linkText(t,s)+'</p></section>').join(''):'<p class="standalone">'+linkText(v.text,s)+'</p>';
 const keyNames=[...v.src];
 if(route>=0)for(const n of routes[route].ids)keyNames.push(...ev(n).src);
 if(cr?.[0].includes(335))keyNames.push('S031','india2');
 const more=!topic?v.ts.map(k=>'<button data-topic="'+k+'" class="nextTopic"><small>专题 '+k.slice(1)+'　 /　串读 '+topics[k].ids.length+' 件事</small>'+safe(topics[k].title)+'</button>').join(''):'';
 return '<div class="pageSpread"><aside class="folioArt">'+graphic+poster+'</aside><article class="prose"><div class="eyebrow">'+(topic?'专题 '+s.id.slice(1):safe(v.ch)+'　 /　'+safe(v.t))+'</div><h2>'+safe(v.title)+'</h2><div class="dateStamp">'+safe(d)+(topic?'':'　·　'+safe(v.p))+'</div>' +linkedWorks(s,topic?v.ids:[v.i])+txt+
 (topic?'<section class="crossRead"><h4>'+safe(v.side)+'</h4><p>'+linkText(v.after,s)+'</p></section><div class="evidence"><b>史料辨读</b>　'+safe(v.note)+'</div>':'')+more+
 (peopleNames.length?'<div class="miniCast">'+peopleNames.map(personButton).join('')+'</div>':'')+
 (ids.length?'<section><h4>相关事件</h4>'+ids.map(i=>entry(ev(i))).join('')+'</section>':'')+
 '<details><summary>查阅史料　'+new Set(keyNames).size+'</summary>'+sourceHTML([...new Set(keyNames)])+'</details>'+
 nextPrev(s.id,series,topic)+'</article></div>'
}
// Hall buttons translate along the corridor, not between the left/right paintings.
// The only accumulated value is distance; releasing input never leaves velocity behind.
let walking=null,walkFrame=0,skipWalkClickUntil=0;
const walkControls=$('controls');
const hallCanWalk=()=>mode==='hall'&&!!world&&!folio.open&&!dlg.open;
function syncWalkControls(){
 const travel=mode==='hall'&&world?world.travel():null;
 for(const [act,dir] of [['prev',-1],['next',1]]){
  const b=walkControls.querySelector('[data-act='+act+']');if(!b)continue;
  b.disabled=travel?(dir<0?travel.phase<=0:travel.phase>=travel.last):(dir<0?!pos:pos===total()-1);
  b.classList.toggle('walking',walking?.dir===dir);
  const label=mode==='hall'?(dir<0?'按住后退，松手停止':'按住前进，松手停止'):(dir<0?'上一幅':'下一幅');
  b.title=label;b.setAttribute('aria-label',label);
 }
}
function moveInHall(pixels,keepWall=true){
 if(!hallCanWalk())return false;
 const before=world.travel().phase,next=world.scroll(pixels,keepWall);
 if(next!==pos){
  const chapter=item().c;pos=next;hallTitle();
  $('count').firstChild.nodeValue=pad(pos+1)+' ';
  if(chapter!==item().c)for(const b of $('timeline').children){
   const current=+b.dataset.ch===item().c;b.classList.toggle('now',current);
   if(current)b.scrollIntoView({block:'nearest',inline:'center'});
  }
 }
 syncWalkControls();return world.travel().phase!==before;
}
function stopWalking(){
 if(walkFrame)cancelAnimationFrame(walkFrame);walkFrame=0;
 const held=walking;walking=null;
 if(held){
  skipWalkClickUntil=performance.now()+500;
  if(held.pointerId!==undefined&&walkControls.hasPointerCapture(held.pointerId))walkControls.releasePointerCapture(held.pointerId);
  if(hallCanWalk())checkNarration(pos,!!world.bounds(pos));
 }
 syncWalkControls();
}
function startWalking(dir,input){
 if(!hallCanWalk()||walking)return;
 pause();walking={dir,...input,time:performance.now()};skipWalkClickUntil=Infinity;
 if(!moveInHall(dir*48)){stopWalking();return}
 const tick=time=>{
  walkFrame=0;if(!walking||!hallCanWalk()){stopWalking();return}
  const dt=Math.min(50,Math.max(0,time-walking.time));walking.time=time;
  if(dt&&!moveInHall(walking.dir*dt*.6)){stopWalking();return}
  const {phase,last}=world.travel();if(phase<=0||phase>=last){stopWalking();return}
  walkFrame=requestAnimationFrame(tick);
 };
 walkFrame=requestAnimationFrame(tick);
}
const walkButton=e=>e.target.closest?.('#controls [data-act=prev],#controls [data-act=next]');
walkControls.addEventListener('pointerdown',e=>{
 const b=walkButton(e);if(!b||b.disabled||!hallCanWalk()||e.button!==0||e.isPrimary===false)return;
 e.preventDefault();if(walking)return;
 b.focus({preventScroll:true});
 // Capture on the stable container, not a button that a toolbar refresh may replace.
 walkControls.setPointerCapture(e.pointerId);
 startWalking(b.dataset.act==='next'?1:-1,{pointerId:e.pointerId});
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
 if(walking?.pointerId===e.pointerId)stopWalking();
},true);
walkControls.addEventListener('click',e=>{
 const b=walkButton(e);if(!b||mode!=='hall')return;
 e.preventDefault();e.stopImmediatePropagation();
 if(!b.disabled&&performance.now()>skipWalkClickUntil)moveInHall(b.dataset.act==='next'?180:-180);
},true);
walkControls.addEventListener('contextmenu',e=>{if(walkButton(e)&&mode==='hall')e.preventDefault()});
document.addEventListener('keydown',e=>{
 if(!hallCanWalk()||e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable)return;
 const key=e.key.toLowerCase(),b=walkButton(e);
 const dir=({arrowup:-1,arrowleft:-1,arrowdown:1,arrowright:1})[key]||((key===' '||key==='enter')&&b?(b.dataset.act==='next'?1:-1):0);
 if(!dir)return;e.preventDefault();e.stopImmediatePropagation();
 if(!e.repeat&&!walking&&(!b||![' ','enter'].includes(key)||!b.disabled))startWalking(dir,{key});
},true);
document.addEventListener('keyup',e=>{
 if(walking?.key===e.key.toLowerCase()){e.preventDefault();e.stopImmediatePropagation();stopWalking()}
},true);
for(const type of ['blur','pagehide','resize'])window.addEventListener(type,stopWalking);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalking()});
// The audio files and wall panels use the same painting records as the reader.
const narrator=new Audio();
narrator.preload='none';
let narrated=true,heard=-1,nearby=-1,voiceTimer=0,voiceRun=0,welcoming=false;
try{narrated=localStorage.getItem('gallery4.voice')!=='off'}catch{}
function voiceUI(){
 const b=document.querySelector('[data-act=voice]');
 if(!b)return;
 b.classList.toggle('speaking',!narrator.paused);
 b.setAttribute('aria-pressed',String(narrated));
 b.title=narrated?'关闭自动讲解':'开启自动讲解';
 b.setAttribute('aria-label',b.title);
 b.innerHTML=icon(narrated?'sound':'mute')+'<span>'+(narrated?'讲解':'静音')+'</span>';
}
function quietGuide(){
 clearTimeout(voiceTimer);voiceRun++;welcoming=false;nearby=-1;
 narrator.pause();narrator.onended=null;narrator.onerror=null;voiceUI()
}
function canNarrate(){
 return narrated&&mode==='hall'&&!document.hidden&&!folio.open&&!dlg.open
}
function say(id){
 const run=++voiceRun;
 const src=id<0?book.introAudio:book.items[id]?.audio;
 if(!src)return;
 const current=()=>run===voiceRun;
 const fail=()=>{
  if(!current())return;
  narrator.onerror=null;welcoming=false;
  if(id<0){if(nearby>=0)checkNarration(nearby,true);return}
  narrated=false;voiceUI();msg('轻点「静音」开启讲解')
 };
 narrator.onended=()=>{
  if(!current())return;
  welcoming=false;voiceUI();
  if(id<0&&canNarrate()&&nearby>=0)checkNarration(nearby,true)
 };
 narrator.onerror=fail;
 narrator.src=src;narrator.play().then(()=>{if(current())voiceUI()}).catch(fail)
}
function welcome(){
 if(narrated&&mode==='cover'&&!welcoming){welcoming=true;heard=-1;say(-1)}
}
function checkNarration(id,visible){
 if(!canNarrate())return;
 if(id!==nearby||!visible){
  if(!welcoming||nearby!==-1)quietGuide();
  heard=-1;nearby=visible?id:-1
 }
 clearTimeout(voiceTimer);
 if(!visible||welcoming||heard===id)return;
 voiceTimer=setTimeout(()=>{
  if(!canNarrate()||id!==pos||nearby!==id||walking)return;
  heard=id;say(id)
 },700)
}
function toggleVoice(){
 narrated=!narrated;quietGuide();heard=-1;
 try{localStorage.setItem('gallery4.voice',narrated?'on':'off')}catch{}
 if(narrated){nearby=heard=pos;say(pos)}
 voiceUI()
}
function selectWall(id){
 pos=id;hallTitle();syncWalkControls();
 $('count').firstChild.nodeValue=pad(pos+1)+' ';
 for(const b of $('timeline').children)b.classList.toggle('now',+b.dataset.ch===item().c)
}
document.addEventListener('keydown',e=>{
 if(!hallCanWalk()||e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable)return;
 const k=e.key.toLowerCase();
 if(k==='a'||k==='d'){
  e.preventDefault();world.strafe(k==='a'?-.2:.2)
 }
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)quietGuide();
 else if(canNarrate())checkNarration(pos,!!world?.bounds(pos))
});
window.addEventListener('pagehide',quietGuide);
dlg.addEventListener('close',()=>{if(canNarrate())checkNarration(pos,!!world?.bounds(pos))});
function chapterMenu(){
 popup('选择篇章','<div class="chapterList">'+book.chapters.map((c,i)=>'<button data-jump="'+i+'" class="'+(item().c===i?'active':'')+'"><small>'+safe(c.range)+'</small>'+safe(c.name)+'</button>').join('')+'</div>');
 panel.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
  dlg.close();go(book.items.findIndex(p=>p.c===+b.dataset.jump),mode==='reading'?'reading':'hall',true)
 })
}
function updateBar(){
 const menu=$('extras')?.querySelector('div');
 if(menu){
  for(const name of ['stars','grid']){
   const b=document.querySelector('#tools>[data-act='+name+']');
   if(b&&!b.offsetWidth){b.innerHTML+='<span>'+b.title+'</span>';menu.prepend(b)}
  }
 }
 if(mode==='cover')return;
 const prev=$('controls').querySelector('[data-act=prev] span'),next=$('controls').querySelector('[data-act=next] span');
 if(mode==='reading'){prev.textContent='上一幅';next.textContent='下一幅'}
 if(mode==='hall'){
  $('controls').insertAdjacentHTML('beforeend',btn('across','','换侧')+btn('wall','','事件'));
  voiceUI()
 }
}
// Display an already decoded frame, or the matching tile, in the same task as the caption.
let imageStamp=0;
const photoCache=new Map();
function photograph(p){
 if(!p)return;
 if(photoCache.has(p.img))return photoCache.get(p.img);
 const im=new Image();im.decoding='async';im.src=p.img;
 const task=im.decode?im.decode():new Promise((yes,no)=>{im.onload=yes;im.onerror=no});
 const entry={im,ready:false,task:null};
 entry.task=task.then(()=>{entry.ready=true;return im}).catch(()=>{photoCache.delete(p.img);return null});
 photoCache.set(p.img,entry);
 if(photoCache.size>6)photoCache.delete(photoCache.keys().next().value);
 return entry
}
function paintReading(p){
 const stamp=++imageStamp;
 const entry=photograph(p);
 const show=node=>{
  node.id='picture';node.setAttribute('aria-label',p.title);node.dataset.uid=p.uid;
  if(node.tagName==='IMG')node.alt=p.title;
  $('picture').replaceWith(node)
 };
 if(entry.ready)show(entry.im);
 else{
  const c=document.createElement('canvas');c.width=720;c.height=480;c.setAttribute('role','img');
  const g=c.getContext('2d');g.fillStyle='#372116';g.fillRect(0,0,720,480);g.font='34px serif';g.fillStyle='#dfbf94';g.textAlign='center';g.fillText('正在载入画作',360,250);
  const preview=()=>{
   if(stamp!==imageStamp||entry.ready)return;
   drawTile(g,p,720,480)
  };
  preview();show(c);
  if(!previewSheet.naturalWidth)warmPictures().then(preview);
  entry.task.then(im=>{
   if(stamp!==imageStamp||mode!=='reading'||item()!==p)return;
   if(im)show(im);else if(!previewSheet.naturalWidth||p.custom){g.fillStyle='#372116';g.fillRect(0,0,720,480);g.fillStyle='#f7e3bb';g.fillText('画作暂未加载',360,250)}
  })
 }
 for(const i of [pos+1,pos-1])photograph(book.items[i])
}
// Reading routes share one dialog and one trail, including searches and positions.
const {bios,works}=book.archive,profiles=new Map(bios.map(x=>[x.name,x])),keyFor=w=>works.indexOf(w);
const pages={list:'人生年表',stories:'历史专题',cast:'人物传记',works:'著作诗词',search:'全局搜索',stars:'我的收藏',person:'人物传记',work:'著作诗词',detail:'历史事件',topic:'历史专题'};
const bookTabs=['list','stories','cast','works'],pageParent={detail:'list',topic:'stories',person:'cast',work:'works'};
const blank={page:'list',q:'',ch:'',t:'',who:'',age:'',yr:'',line:'',wall:0,only:false,era:'',group:''};
const getSave=(k,def)=>{try{return JSON.parse(localStorage.getItem('gallery4.'+k))??def}catch{return def}};
function persist(k,v){try{localStorage.setItem('gallery4.'+k,JSON.stringify(v));return true}catch{return false}}
let trail=[],state,shown=[],engineRequest=0,lastPaint=-1,positionTimer,restoring=false;
let fav=getSave('stars',[]),pref=getSave('preference',{size:18,dark:false}),last=getSave('last',null);
const detailPage=s=>s&&Object.prototype.hasOwnProperty.call(pageParent,s.page);
const record=s=>({page:s.page,id:s.id});
const naming=s=>({detail:()=>ev(s.id)?.title,topic:()=>topics[s.id]?.title,person:()=>profiles.get(s.id)?.name,work:()=>works[s.id]?.title,painting:()=>art(s.id)?.title})[s.page]?.();
const starred=s=>fav.some(x=>x.page===s.page&&x.id===s.id);
const command=(a,t,c='')=>`<button type="button" class="${c}" data-cmd="${a}">${t}</button>`;
const direct=(page,id,body,c='')=>`<button type="button" data-open="${page}" data-arg="${safe(id)}" class="${c}">${body}</button>`;
const byPerson=n=>direct('person',n,safe(n));
const personButton=byPerson;
paths.find='M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6';
paths.save='M5 3h14v18l-7-5-7 5z';
paths.user='M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0';
paths.home='M2 9l10-6 10 6H2M5 12v7m5-7v7m4-7v7m5-7v7M2 22h20';
paths.calendar='M3 5h18v16H3z M3 10h18M8 3v4m8-4v4M7 14h2m4 0h3m-9 3h2';
paths.more='M4 12h1m6.5 0h1m6.5 0h1';
const tabs=(mobile,s)=>`<div class="bookTabs ${mobile?'low':'high'}">${(mobile?['home',...bookTabs]:bookTabs).map((k,i)=>command(k,(mobile?icon(['home','calendar','story','user','read'][i]):'')+(mobile?['长廊','年表','专题','人物','著作'][i]:pages[k]),k===(pageParent[s]||s)?'picked':'')).join('')}</div>`;
function barTools(v,h){
 const normal=[btn('years','calendar','人生年表'),btn('stories','story','历史专题'),btn('cast','user','人物传记'),btn('works','read','著作诗词')].join('');
 return (h?btn('voice','sound','讲解开')+btn('view','view',side?'全景':'看墙'):v?btn('text','view',$('reading').classList.contains('bare')?'显示文字':'隐藏文字'):'')+((h||v)?btn('chapters','calendar','篇章',true,'compactChapters'):'')+`<div class="wideNav">${normal}</div>`+
 btn('search','find','全局搜索',false)+btn('stars','save','我的收藏',false)+btn('grid','grid','图录',false)+'<details id="extras"><summary aria-label="更多工具" title="更多工具">'+icon('more')+'</summary><div>'+(template?btn('edit','edit','编辑'):'')+btn('music',muted?'mute':'sound',muted?'开启配乐':'关闭配乐')+btn('full','full',document.fullscreenElement?'退出全屏':'全屏')+btn('help','help','使用说明')+'</div></details>';
}
document.addEventListener('pointerdown',e=>{const el=$('extras');if(el&&!el.contains(e.target))el.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('extras')?.open){$('extras').open=false;e.stopImmediatePropagation()}},true);
function handleTop(k){
 if(k==='start')welcome();
 if(k==='voice'){toggleVoice();return true}
 if(k==='across'&&world){stopWalking();world.opposite();return true}
 if(k==='chapters'){stopWalking();chapterMenu();return true}
 if(k!=='prev'&&k!=='next')stopWalking();
 if($('extras'))$('extras').open=false;
 if(['search','stars','cast','works'].includes(k)){openIndex({page:k});return true}
 if(k==='wall'&&!byArt(item().uid).length){openIndex();return true}
 if(k==='home'&&mode==='hall')engineRequest++;
 return false
}
const mobileHall=matchMedia('(max-width:760px), (pointer:coarse)').matches;
const previewSheet=new Image();
let sheetReady,engineLoading;
function drawTile(ctx,p,w,h){
 if(!previewSheet.naturalWidth||p.tile==null||p.custom)return false;
 const tw=previewSheet.naturalWidth/12,th=tw*2/3;
 ctx.drawImage(previewSheet,p.tile%12*tw,Math.floor(p.tile/12)*th,tw,th,0,0,w,h);
 return true
}
function warmPictures(){
 if(!sheetReady)sheetReady=new Promise(done=>{
  previewSheet.onload=()=>done(true);
  previewSheet.onerror=()=>{
   if(previewSheet.getAttribute('src')!==book.previews)previewSheet.src=book.previews;
   else done(false)
  };
  previewSheet.src=mobileHall&&book.mobilePreviews||book.previews;
 });
 return sheetReady;
}
function prepareEngine(){
 if(window.THREE)return Promise.resolve();
 if(!engineLoading){
  const tag=document.createElement('script');
  engineLoading=new Promise((ok,no)=>{
   tag.onload=()=>window.THREE?ok():no();
   tag.onerror=no;tag.src='engine.js';document.head.append(tag);
  }).catch(err=>{engineLoading=null;tag.remove();throw err});
 }
 return engineLoading;
}
if(template||mobileHall)warmPictures();
if(mobileHall){
 prepareEngine().then(()=>{
  if(window.requestIdleCallback)requestIdleCallback(prepareRenderer);
  else setTimeout(prepareRenderer,180)
 }).catch(()=>{}); // A tap retries if the speculative request failed.
}else if(!template){
 for(const name of ['pointerenter','focus','pointerdown'])document.querySelector('[data-act=start]').addEventListener(name,warmPictures,{once:true});
}
function startEngine(i){
 const serial=++engineRequest;
 $('toast').textContent='正在载入长廊…';
 warmPictures();
 const timer=setTimeout(()=>fallback(),11000);
 function fallback(){
  clearTimeout(timer);
  if(serial!==engineRequest)return;
  go(i,'reading',true);msg('长廊暂未加载，已切换为图文阅读')
 }
 prepareEngine().then(()=>{
  clearTimeout(timer);
  if(serial!==engineRequest)return;
  $('toast').textContent='';go(i,'hall',true)
 },fallback)
}
function savePainting(){
 if(folio.open||lastPaint===item().uid&&last?.page==='painting')return;
 lastPaint=item().uid;last={page:'painting',id:item().uid};persist('last',last)
}
function offerResume(){
 const resume=$('resume'),n=last&&naming(last);
 resume.hidden=!n;resume.textContent=n?'继续阅读　'+n:'';
 resume.onclick=()=>{if(!n)return;if(last.page==='painting')go(book.items.findIndex(p=>p.uid===last.id),'reading',true);else openIndex(record(last),last.y||0)}
}
function saveLast(){
 if(!folio.open||!detailPage(state))return;
 last={...record(state),y:$('leaves').scrollTop};persist('last',last);
}
const keywords=new Map();
for(const n of people)keywords.set(n,['person',n]);
for(const [i,w] of works.entries())for(const title of [w.title,w.alias].filter(Boolean))keywords.set('《'+title.replace(/^《|》$/g,'')+'》',['work',i]);
for(const t of allTopics)keywords.set(t.title,['topic',t.id]);
for(const [k,v] of Object.entries({'大跃进':303,'七千人大会':333,'西安事变':158,'文家市会议':82,'秋收起义':81,'三湾改编':83,'中共一大':48,'井冈山会师':88,'苟坝会议':133,'遵义会议':130,'淮海战役':237,'文化大革命':351,'反右派斗争':299,'宁都会议':117,'皖南事变':182,'朝鲜战争':255,'洛川会议':167,'中共七大':203,'八七会议':79,'三线建设':344,'双十协定':211,'七届二中全会':241,'五一六通知':351}))keywords.set(k,['detail',v]);
const rx=new RegExp([...keywords.keys()].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')).join('|'),'g');
function linkText(str,s){
 let out='',i=0;
 for(const z of str.matchAll(rx)){
  const [page,id]=keywords.get(z[0]);out+=safe(str.slice(i,z.index));
  out+=s.page===page&&s.id===id?safe(z[0]):direct(page,id,safe(z[0]),'word');i=z.index+z[0].length
 }
 return out+safe(str.slice(i))
}
function sourceLink(row){
 return /^https?:\/\//.test(row.url)?`<a class="sourceLink" href="${safe(row.url)}" target="_blank" rel="noopener noreferrer">${safe(row.label||'查阅出处')}　·　${safe(row.source)}</a>`:''
}
function linkedWorks(s,ids){
 const list=works.filter(w=>w.ids.some(n=>ids.includes(n)));
 return list.length?`<div class="seeWorks">${list.map(w=>direct('work',keyFor(w),icon('read')+'阅读《'+safe(w.title)+'》')).join('')}</div>`:''
}
function openIndex(opt={},y=0){
 stopWalking();quietGuide();
 engineRequest++;$('toast').textContent='';pause();chromeUI();trail=[];state={...blank,...opt};
 if(!folio.open){folio.showModal();try{history.pushState({gallery:true},'')}catch{}}
 renderPage(y)
}
function step(opt,replace=false){
 if(!replace){saveLast();trail.push({state,y:$('leaves').scrollTop,opened:[...folio.querySelectorAll('details')].map(x=>x.open)})}
 state={...blank,...opt};renderPage()
}
function back(){
 if(!trail.length)return exitBook();
 const old=trail.pop();saveLast();state=old.state;renderPage(old.y,old.opened)
}
function exitBook(pop=false){
 saveLast();folio.close();trail=[];folio.replaceChildren();if(mode==='cover')offerResume();
 if(canNarrate())checkNarration(pos,!!world?.bounds(pos));
 if(!pop&&history.state?.gallery)history.back()
}
window.addEventListener('popstate',()=>{
 if(!folio.open)return;
 if(folio.querySelector('.zoomed')){try{history.pushState({gallery:true},'')}catch{}cmd('enlarge');return}
 if(trail.length){try{history.pushState({gallery:true},'')}catch{}back()}else exitBook(true)
});
folio.addEventListener('cancel',e=>{e.preventDefault();if(folio.querySelector('.zoomed'))cmd('enlarge');else exitBook()});
function renderPage(y=0,opened=[]){
 const s=state,detail=detailPage(s);
 const topBack=trail.length?command('back','返回'):'';
 folio.innerHTML=`<div class="foliohead">${topBack}<strong>${s.wall?'画中与画外':pages[s.page]}</strong>${tabs(false,s.page)}<div class="rightTools">${detail?command('font','字号')+command('star',starred(s)?'已收藏':'收藏'):command('search',icon('find'),'findBtn')+command('stars',icon('save'),'favBtn')}${command('theme',pref.dark?'浅色':'深色')}<button data-cmd="exit" aria-label="关闭阅读">${icon('close')}</button></div></div><div id="leaves" tabindex="-1"></div>${tabs(true,s.page)}`;
 const el=$('leaves');el.className=detail?'leafDetail':'';
 folio.querySelector('.findBtn')?.setAttribute('aria-label','全局搜索');folio.querySelector('.favBtn')?.setAttribute('aria-label','我的收藏');
 applyPref();
 if(s.page==='person')el.innerHTML=personPage(s);
 else if(s.page==='work')el.innerHTML=workPage(s);
 else if(detail)el.innerHTML=detailHTML(s);
 else if(s.page==='list')drawList(el);
 else drawLibrary(el);
 el.querySelectorAll('details').forEach((x,i)=>x.open=!!opened[i]);
 el.focus({preventScroll:true});el.scrollTop=y;
 if(s.page==='search'&&!s.q&&!y)$('seek').focus({preventScroll:true});
 if(detail){
  saveLast();el.addEventListener('scroll',()=>{clearTimeout(positionTimer);positionTimer=setTimeout(()=>{if(state===s)saveLast()},150)},{passive:true})
 }
}
function applyPref(){folio.classList.toggle('night',!!pref.dark);folio.style.setProperty('--bodySize',pref.size+'px')}
const portraitName=n=>n==='文氏'?'文氏（毛泽东母亲）':n;
const personTile=p=>direct('person',p.name,(p.photo?'<img loading="lazy" decoding="async" src="'+p.photo+'" alt="">':'<i>'+safe(p.name[0])+'</i>')+'<span><b>'+safe(portraitName(p.name))+'</b><small>'+safe(p.years)+'</small></span>');
const workScope=w=>w.original?.scope==='full'?'全文':w.original?.text||w.excerpt?'选读':'解读';
const workTile=w=>direct('work',keyFor(w),'<span>'+safe(w.type)+'</span><b>《'+safe(w.title)+'》'+(w.facsimile?'<small class="available">手迹</small>':workScope(w)==='全文'?'<small class="available">全文</small>':w.type==='书信'?'<small class="available">选段 · 原信链接</small>':'')+'</b><time>'+safe(w.date)+'</time>','workTile');
const topicTile=t=>{const p=art(topicArt[t.id]);return direct('topic',t.id,`${p?'<img loading="lazy" src="'+p.img+'" alt="">':''}<small>${safe(t.focus)}</small><b>${safe(t.title)}</b>`)};
function related(ids){return ids.length?'<section><h4>相关事件</h4>'+ids.map(i=>entry(ev(i))).join('')+'</section>':''}
function personPage(s){
 const p=profiles.get(s.id);const ids=events.filter(e=>about(e).names.includes(s.id)).map(e=>e.i);
 s.related=ids;
 const cc=(p.credit||'').match(/CC (BY(?:-SA)?) (\d\.\d)/i);
 const license=cc?'<a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/'+cc[1].toLowerCase()+'/'+cc[2]+'/">'+cc[0]+'</a>':'';
 const portrait=p.photo?'<figure class="historical"><button data-cmd="enlarge" aria-label="放大人物肖像"><img alt="'+safe(p.name)+'" src="'+p.photo+'"></button></figure>':'';
 const note=p.name==='王佐'?['据后人回忆，王佐未留下照片。','https://www.chinawriter.com.cn/n1/2025/0403/c404018-40452777.html']:['文运昌与毛泽东等人的合影见原报道。','https://www.sxfj.gov.cn/jing_cai_zhuan_ti/267e63/10932913.shtml'];
 const credit=p.photo?'<div class="photoNote"><a target="_blank" rel="noopener noreferrer" href="'+safe(p.photoSource)+'">肖像来源</a>　'+safe(p.credit)+' '+license+'</div>':'<div class="photoNote"><a target="_blank" rel="noopener noreferrer" href="'+note[1]+'">'+note[0]+'</a></div>';
 return `<article class="prose essayPage"><div class="lifeHead">${portrait}<div><div class="eyebrow">${safe(p.group)}</div><h2>${safe(portraitName(p.name))}</h2><div class="dateStamp">${safe(p.years)}</div></div></div><p class="standalone">${linkText(p.bio,s)}</p><section><h4>生平大事</h4><div class="life">${p.timeline.map(([y,t])=>'<p><b>'+safe(y)+'</b><span>'+linkText(t,s)+'</span></p>').join('')}</div></section><section><h4>与毛泽东的交集</h4><p>${linkText(p.relation,s)}</p></section>${credit}${sourceLink(p)}${related(ids)}${turnOther('person',p.name,s.chain||bios.map(z=>z.name))}</article>`
}
function workPage(s){
 const w=works[s.id];s.related=w.ids;
 const text=w.original?.text||w.excerpt||'',full=w.original?.scope==='full';
 const paras=t=>String(t).split(/\n+/).filter(Boolean).map(p=>'<p>'+linkText(p,s)+'</p>').join('');
 const pieces=(w.analysis||w.sections||[]).map(([name,value])=>'<section class="piece"><h4>'+safe(name)+'</h4>'+paras(value)+'</section>').join('');
 const refs=w.references||[];
 const external=(url,label)=>'<a href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">'+safe(label)+'</a>';
 const sources=refs.map(r=>external(r.url,r.name)).join('');
 const letter=w.type==='书信';
 const names=t=>letter&&t.includes('、')?t.split('、').map((part,i,arr)=>
  '<span class="namePart">'+safe(part)+(i<arr.length-1?'、':'')+'</span>').join(''):safe(t);
 const byline=w.byline?w.byline.split('　致　').map(names).join('　致　'):'';
 const source=w.readings?w.readings.map(r=>external(r.url,r.label)).join(''):full?'':external(w.reader||w.url,w.reader||w.label==='阅读原文'?'阅读全文':w.label||'延伸阅读');
 const directText=full&&(w.inline||text.length<=900);
 const stanza=(t,i,blocks)=>{
  const style=w.sign&&i===blocks.length-1?' signature':(w.salute||letter&&!full)&&i===0?' salutation':'';
  const body=w.verse?t.split('\n').map(line=>line.length>28?safe(line):
   (line.match(/[^，。；：！？]+[，。；：！？]*/g)||[line]).map(x=>'<span>'+safe(x)+'</span>').join('')).join('\n'):safe(t);
  return '<div class="stanza'+style+'">'+body+'</div>';
 };
 const content=directText||letter?text.split(/\n{2,}/).map(stanza).join(''):safe(text);
 const excerpt=text?'<div class="originalText'+(w.verse?' verse':'')+(directText||letter?' unabridged':'')+(letter?' letterBody':'')+'">'+content+'</div>':'';
 let reading='';
 if(w.facsimile){
  reading='<div class="inscription"><figure class="historical"><button data-cmd="enlarge" aria-label="放大题词手迹"><img alt="'+safe(w.title)+'题词手迹" src="'+safe(w.facsimile)+'"></button></figure>'+
   '<div class="inkCaption"><small>题词手迹 · 点击放大</small><div class="originalText">释文　'+safe(text)+'</div><small>'+safe(w.caption)+'</small></div></div>';
 }else if(full&&!directText){
  reading='<details class="fileBody"><summary>展开全文</summary>'+excerpt+'</details>'
 }else if(text){
  const label=letter?(full?'信文':'原信选段'):(full?'':'选段');
  reading=(label?'<small class="selection">'+label+'</small>':'')+excerpt;
  if(w.caption)reading+='<small class="letterCaption">'+safe(w.caption)+'</small>';
 }
 const topic=w.verse?'诗文赏读':'内容解析';
 const start=reading||source?'<section class="workSection" id="workText">'+reading+(source?'<div class="readOut">'+source+(w.readings?'':'<small>'+safe(w.readerName||w.source)+'</small>')+'</div>':'')+'</section>':'';
 return '<article class="prose essayPage workReader"><div class="eyebrow">'+safe(w.type)+'</div><h2>'+names('《'+w.title+'》')+'</h2><div class="dateStamp">'+(byline?'<span class="byline">'+byline+'</span>':'')+safe(w.date)+'</div>'+start+
 '<nav class="workNav" aria-label="作品阅读目录"><a href="#workBackground">背景</a><a href="#workAnalysis">'+topic+'</a><a href="#workSources">出处</a></nav>'+
 '<section class="workSection" id="workBackground"><h3>写作背景</h3>'+paras(w.background||w.text)+'</section><section class="workSection" id="workAnalysis"><h3>'+topic+'</h3>'+pieces+'</section>'+
 '<section class="workSection" id="workSources"><h3>出处</h3><div class="readOut">'+sources+'</div></section>'+related(w.ids)+turnOther('work',s.id,s.chain||works.map(keyFor))+'</article>'
}
function turnOther(k,id,arr){
 const n=arr.indexOf(id);
 return '<div class="turns">'+[-1,1].map(d=>{const x=arr[n+d];return x===undefined?'<span></span>':`<button data-turn="${safe(x)}"><small>${d<0?'上一篇':'下一篇'}</small>${safe(naming({page:k,id:x}))}</button>`}).join('')+'</div>'
}
function groupList(label,arr,fn,cls=''){
 return arr.length?`<section class="cluster"><h4>${label} <small>${arr.length}</small></h4><div class="${cls}">${arr.map(fn).join('')}</div></section>`:''
}
function drawLibrary(el){
 const s=state,all=s.page==='search',kind=s.page==='cast'?'group':s.page==='works'?'type':'';
 const pool=s.page==='cast'?bios:works;
 const tags=kind?['',...(kind==='type'?['全文','选读','解读']:[]),...new Set(pool.map(p=>p[kind]))]:[];
 el.innerHTML=`<div class="folioBody"><h2>${pages[s.page]}</h2>${s.page==='stars'?'<p class="subnote">收藏保存在当前浏览器。</p>':'<input id="seek" type="search" aria-label="检索" placeholder="'+(all?'搜索事件、专题、人物、作品和画作':'搜索'+pages[s.page])+'" value="'+safe(s.q)+'">'}<div class="switches">${tags.map(x=>'<button data-group="'+safe(x)+'" class="'+(s.group===x?'picked':'')+'">'+safe(x||'全部')+'</button>').join('')}</div><div id="results"></div></div>`;
 if($('seek'))$('seek').oninput=e=>{s.q=e.target.value;libraryRows()};
 libraryRows()
}
function libraryRows(){
 const s=state,q=s.q.trim(),all=s.page==='search',hit=str=>!q||normalize(str).includes(normalize(q));
 const found={};let h='';
 if(s.page==='stars'){
  h=fav.filter(naming).map(v=>direct(v.page,v.id,'<small>'+pages[v.page]+'</small><b>'+safe(naming(v))+'</b>','starredRow')).join('')||'<p class="empty">还没有收藏。打开事件、人物或作品，点右上角「收藏」。</p>'
 }else if(all&&!q){
  h='<p class="introTxt">输入人名、书名、事件或时间，在五个栏目中一起查找。</p>'
 }else{
  if(all||s.page==='cast'){
   const ps=bios.filter(p=>(!s.group||p.group===s.group)&&hit([p.name,p.years,p.bio,p.relation,...p.timeline.flat()].join(' '))).sort((a,b)=>Number(b.name===q)-Number(a.name===q));
   found.person=ps.map(p=>p.name);
   if(all)h+=groupList('人物传记',ps,personTile,'castGrid');
   else for(const g of new Set(ps.map(p=>p.group)))h+=groupList(safe(g),ps.filter(p=>p.group===g),personTile,'castGrid')
  }
  if(all||s.page==='works'){
   const ws=works.filter(w=>(['全文','选读','解读'].includes(s.group)?workScope(w)===s.group:!s.group||w.type===s.group)&&hit([w.title,w.alias,w.byline,w.caption,w.text,w.date,w.original?.text,w.excerpt,...(w.sections||[]).flat()].join(' '))).sort((a,b)=>Number(b.title.includes(q))-Number(a.title.includes(q)));
   found.work=ws.map(keyFor);h+=groupList('著作与相关文献',ws,workTile,'worksList')
  }
  if(all||s.page==='stories'){
   const ts=allTopics.filter(t=>hit([t.title,...t.deep,t.after,t.focus,...t.ids.map(id=>ev(id).d)].join(' ')));
   found.topic=ts.map(t=>t.id);h+=groupList('历史专题',ts,topicTile,'topicTiles')
  }
  if(all){
   const es=events.filter(e=>matches(e,q));found.detail=es.map(e=>e.i);
   h+=groupList('历史事件',es,entry)+groupList('历史画作',book.items.filter(p=>hit([p.title,p.year,p.place,p.body].join(' '))),p=>direct('picture',p.uid,'<img alt="" loading="lazy" src="'+p.img+'"><b>'+safe(p.title)+'</b>'),'topicTiles')
  }
 }
 s.found=found;$('results').innerHTML=h||'<p class="empty">没有匹配的记录，请尝试其他关键词。</p>'
}
function drawList(el){
 const s=state,p=art(s.wall);
 el.innerHTML=`<div class="folioBody"><h2>${safe(p?p.title:'人生年表')}</h2>${p?'<p class="introTxt">'+linkText(p.body,s)+'</p>':''}
 <div class="switches">${[['','全部事件'],['life','人生之路'],['change','成败与转折'],['cast','身边的人']].map(([k,t])=>'<button class="'+(!s.wall&&s.line===k?'picked':'')+'" data-line="'+k+'">'+t+'</button>').join('')}</div>
 <div class="filters"><input id="seek" aria-label="搜索事件" type="search" value="${safe(s.q)}" placeholder="查事件、人物或地点">${choose('yr','年份',Array.from({length:84},(_,i)=>1893+i),s.yr)+choose('age','周岁',Array.from({length:83},(_,i)=>i),s.age)+choose('ch','篇章',uniqueVals('ch'),s.ch)+choose('t','类别',uniqueVals('t'),s.t)+choose('who','人物',people,s.who)}</div>
 <div class="resultLine"><label><input id="only" type="checkbox" ${s.only?'checked':''}>只看重点</label><span id="found"></span>${command('clear','重置')}</div>
 <div class="eras"></div><div id="eventRows"></div></div>`;
 const more=document.createElement('button');
 more.className='facetToggle';
 const toggle=()=>{more.textContent=s.expanded?'收起筛选':(s.yr||s.age||s.ch||s.t||s.who?'已筛选':'筛选');more.setAttribute('aria-expanded',String(!!s.expanded))};
 more.onclick=()=>{s.expanded=!s.expanded;toggle()};toggle();$('seek').after(more);
 $('seek').oninput=e=>{s.q=e.target.value;filterList()};
 $('only').onchange=e=>{s.only=e.target.checked;filterList()};
 el.querySelectorAll('select').forEach(x=>x.onchange=()=>{s[x.dataset.s]=x.value;if(x.dataset.s==='yr')s.era='';filterList()});
 filterList();
}
function filterList(){
 const s=state,es=(s.wall?byArt(s.wall):events).filter(e=>{
  const a=about(e);
  return (!s.only||e.deep)&&(!s.ch||e.ch===s.ch)&&(!s.t||e.t===s.t)&&(!s.yr||e.y&&+s.yr>=e.y&&+s.yr<=a.last)&&(!s.who||a.names.includes(s.who))&&(s.age===''||+s.age>=a.lo&&+s.age<=a.hi)&&
  (s.line==='life'?pathsByLife.has(e.i):s.line==='change'?e.deep&&e.i>=48||[87,100,112,118,129,134,143,147,155,182,201,219,236,238,244,249,318,326,334,336,346,363,392,396].includes(e.i):true)&&matches(e,s.q);
 });
 shown=es.map(e=>e.i);$('found').textContent=es.length+' 件　◆ '+es.filter(e=>e.deep).length+' 条重点';
 let h=s.who?byPerson(s.who):'',lastY='',decades=new Set();
 for(const e of es){
  const y=e.y||'幼年与少年时期',era=e.y?Math.floor(e.y/10)*10:null;
  if(lastY!==y){
   const fresh=era&&!decades.has(era);if(fresh)decades.add(era);
   h+='<div class="yearLabel" '+(fresh?'id="dec'+era+'"':'')+'>'+y+(e.y?' 年':'')+'</div>';lastY=y;
  }
  h+=entry(e)
 }
 folio.querySelector('.eras').innerHTML=decades.size>1?[...decades].map(n=>'<button data-era="'+n+'">'+n+'年代</button>').join(''):'';
 $('eventRows').innerHTML=h+(es.length?'':'<div class="empty">没有匹配的记录。'+command('clear','查看全部事件')+'</div>');
}
function openTarget(b){
 const a=b.dataset;
 const page=a.open||'detail',id=['person','topic'].includes(page)?a.arg:Number(a.event||a.arg);
 if(page==='picture'){exitBook();go(book.items.findIndex(p=>p.uid===id),'reading',true);return}
 if(!naming({page,id}))return;
 if(!folio.open)return openIndex({page,id});
 const chain=state.found?.[page],sequence=page==='detail'?(state.page==='list'?shown:state.page==='topic'?[...topics[state.id].ids,...topics[state.id].more]:state.related||chain):undefined;
 step({page,id,chain,sequence})
}
function cmd(a){
 if(a==='enlarge'){
  const el=folio.querySelector('.historical');
  if(!el)return;
  const zoom=el.classList.toggle('zoomed'),object=el.closest('.inscription')?'题词手迹':'人物肖像';
  el.querySelector('button').setAttribute('aria-label',(zoom?'收起':'放大')+object);return
 }
 if(a==='home'||a==='exit')return exitBook();
 if(a==='back')return back();
 if(a==='clear')return step({},true);
 if(a==='theme'||a==='font'){
  if(a==='theme')pref.dark=!pref.dark;else pref.size=pref.size===22?16:pref.size+2;
  applyPref();persist('preference',pref);
  folio.querySelector('[data-cmd="'+a+'"]').textContent=a==='theme'?(pref.dark?'浅色':'深色'):pref.size+'px';return
 }
 if(a==='star'){
  fav=starred(state)?fav.filter(x=>x.page!==state.page||x.id!==state.id):[record(state),...fav];const ok=persist('stars',fav);
  folio.querySelector('[data-cmd="star"]').textContent=starred(state)?(ok?'已收藏':'临时收藏'):'收藏';return
 }
 if(a===state.page&&!state.wall){$('leaves').scrollTop=0;return}
 step({page:a})
}
folio.addEventListener('click',e=>{
 const jump=e.target.closest('.workNav a');
 if(jump){
  e.preventDefault();const selector=jump.getAttribute('href');
  if(/^#work(Text|Background|Analysis|Sources)$/.test(selector)){
   const section=folio.querySelector(selector);section?.scrollIntoView({block:'start'});
   if(section){section.tabIndex=-1;section.focus({preventScroll:true})}
  }
  return
 }
 const b=e.target.closest('button');
 if(!b){if(e.target===folio)exitBook();return}
 const a=b.dataset;
 if(a.cmd)return cmd(a.cmd);
 if(a.era){$('dec'+a.era).scrollIntoView({block:'start'});return}
 if(a.group!==undefined)return step({...state,group:a.group},true);
 if(a.line!==undefined)return step(a.line==='cast'?{page:'cast'}:{line:a.line},a.line!=='cast');
 if(a.open||a.event)return openTarget(b);
 if(a.route!==undefined){const box=b.closest('.diagram');box.outerHTML=stripDiagram(+a.route,+a.idx);return}
 if(a.topic)return step({page:'topic',id:a.topic,chain:state.found?.topic});
 if(a.turn!==undefined||a.next!==undefined){
  const val=a.turn??a.next;step({...state,read:null,id:['person','topic'].includes(state.page)?val:+val},true)
 }
});
$('story').addEventListener('click',e=>{const el=e.target.closest('[data-open]');if(el)openTarget(el)});
$('mobileNav').innerHTML=tabs(true,'home');
$('mobileNav').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.cmd==='home'){if(mode==='cover')welcome();go(mode==='cover'?0:pos,'hall')}else openIndex({page:b.dataset.cmd});
};
window.addEventListener('pagehide',saveLast);
if(!window.HTMLDialogElement||!folio.showModal){
 for(const el of [folio,dlg]){
  Object.defineProperty(el,'open',{get(){return el.hasAttribute('open')}});
  el.showModal=()=>el.setAttribute('open','');el.close=()=>el.removeAttribute('open')
 }
}
cover();render();$('fallback')?.remove();
if($('name').classList.contains('brush')){
 const logo=new Image();
 const plainTitle=()=>{$('name').classList.remove('brush');$('name').textContent=book.name};
 logo.onerror=plainTitle;
 if(!window.CSS||!(CSS.supports('mask-image','url("x")')||CSS.supports('-webkit-mask-image','url("x")')))plainTitle();
 else logo.src=book.logo;
}
