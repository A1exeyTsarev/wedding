const $=q=>document.querySelector(q);
$('#month').innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс','','','','','',...Array.from({length:31},(_,i)=>i+1)].map(n=>'<span class="'+(n===19?'heart':'')+'">'+n+'</span>').join('');
const target=Date.parse('2027-05-19T15:30:00+03:00');
function tick(){
let t=Math.floor((target-Date.now())/1000);
if(t<=0){$('#until').textContent='19 мая 2027';$('#timer').hidden=true;return}
$('#timer').innerHTML=[Math.floor(t/86400),Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].map((n,i)=>'<span><b>'+String(n).padStart(2,'0')+'</b>'+['Дни','Часы','Минуты','Секунды'][i]+'</span>').join('')
}
tick();setInterval(tick,1000);
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.remove('waiting');io.unobserve(e.target)}}));
document.querySelectorAll('.reveal').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight)el.classList.add('waiting');io.observe(el)})}
function fashion(men){$('.crop').classList.toggle('men',men);$('#fashion').textContent=men?'Костюмы':'Платья';$('#toggle').textContent=men?'Посмотреть платья':'Посмотреть костюмы'}
$('#inspire').onclick=()=>{fashion(false);$('dialog').showModal()};$('#close').onclick=()=>$('dialog').close();
$('#toggle').onclick=()=>fashion(!$('.crop').classList.contains('men'));
const endpoint='https://nrvaytivxprhccvgyukq.supabase.co/rest/v1/wedding_guests';
const key='sb_publishable_AeNG4pO8oCzHx0ZnY0KeMg_vu-Ock0a';
const form=$('#rsvp'),send=$('#send'),err=$('#error');
const attendanceLabels={both:'ЗАГС и банкет',registry:'только ЗАГС',dinner:'банкет',no:'не приду'};
function show(id,on){
 const box=$(id);box.hidden=!on;
 box.querySelectorAll('input').forEach(input=>input.disabled=!on)
}
function sync(){
 const a=form.elements.attendance.value,banquet=a==='both'||a==='dinner';
 show('#guests',!!a&&a!=='no');
 show('#choices',banquet);
 show('#wine',banquet&&form.querySelector('[value="Вино"]').checked);
 show('#details',banquet&&form.elements.allergy.value==='Да');
 $('#food').required=!$('#details').hidden;
 err.textContent='';
}
form.addEventListener('change',sync);window.addEventListener('pageshow',sync);sync();
const googleEndpoint='https://script.google.com/macros/s/AKfycbxGoOPbi7yfdapQfDs_VIdoLegTgZJ9GHG_rho4W60APxWEbJ0derzvr9TumF1tZtg/exec';
function sheetAnswer(fields){
 const name=fields.get('guest').trim(),a=fields.get('attendance');
 if(!name||name.length>200)return 'Укажите имя и фамилию до 200 символов.';
 if(!Object.hasOwn(attendanceLabels,a))return 'Выберите вариант участия.';
 const data={guest_name:name,attendance_type:attendanceLabels[a],
   with_children:a==='no'?null:fields.get('kids')==='Да',
   meal:'',drinks:[],wine_color:[],wine_sweetness:[],allergies:''};
 if(a==='both'||a==='dinner'){
   data.meal=fields.get('meal');
   data.drinks=fields.getAll('drink');
   if(!data.drinks.length)return 'Выберите хотя бы один напиток.';
   if(data.drinks.includes('Вино')){
     data.wine_color=fields.getAll('color');
     data.wine_sweetness=fields.getAll('sweet');
     if(!data.wine_color.length||!data.wine_sweetness.length)return 'Выберите цвет и сладость вина.';
   }
   const allergy=fields.get('allergy');
   data.allergies=allergy==='Да'?fields.get('food')?.trim():allergy;
   if(!data.allergies)return 'Укажите аллерген или выберите «Сообщу лично».';
 }
 return data;
}
async function saveSheet(data){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),30000);
 try{
   const response=await fetch(googleEndpoint,{method:'POST',credentials:'omit',
     headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(data),signal:controller.signal});
   if(!response.ok||(await response.json()).success!==true)throw Error();
 }finally{clearTimeout(timeout)}
 $('#summary').textContent=[data.guest_name,data.attendance_type+(data.with_children?' (с детьми)':''),
   data.meal,data.drinks.join(', '),[...data.wine_color,...data.wine_sweetness].join(', '),
   data.allergies&&'Аллергия — '+data.allergies].filter(Boolean).join('\n');
}
const testSheets=new URLSearchParams(location.search).get('rsvp')==='sheets';
function prepare(fields){
 const name=fields.get('guest').trim(),a=fields.get('attendance');
 if(!name)return 'Укажите имя и фамилию.';
 const data={guest_name:name+' · '+attendanceLabels[a]+(fields.get('kids')==='Да'?' (с детьми)':''),attending:a!=='no',meal:null,drink:null};
 if(a==='both'||a==='dinner'){
 const drinks=fields.getAll('drink'),colors=fields.getAll('color'),sweet=fields.getAll('sweet');
 if(!drinks.length)return 'Выберите хотя бы один напиток.';
 if(drinks.includes('Вино')){
 if(!colors.length||!sweet.length)return 'Выберите цвет и сладость вина.';
 drinks[drinks.indexOf('Вино')]='Вино ('+colors.join(', ')+' / '+sweet.join(', ')+')';
 }
 const allergy=fields.get('allergy'),detail=fields.get('food')?.trim();
 if(allergy==='Да'&&!detail)return 'Укажите аллерген или выберите «Сообщу лично».';
 data.meal=fields.get('meal')+' · Аллергия — '+(allergy==='Да'?detail:allergy);
 data.drink=drinks.join(', ');
 }
 return data;
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(send.disabled)return;
 const data=(testSheets?sheetAnswer:prepare)(new FormData(form));
 if(typeof data==='string'){err.textContent=data;err.scrollIntoView({block:'center'});return}
 send.disabled=true;send.textContent='Отправляем…';err.textContent='';
 try{
 if(testSheets)await saveSheet(data);
 else{
 const response=await fetch(endpoint,{method:'POST',headers:{apikey:key,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify(data)});
 if(!response.ok)throw Error();
 $('#summary').textContent=[data.guest_name,data.meal,data.drink].filter(Boolean).join('\n');
 }
 $('#form-card').hidden=true;$('#done').hidden=false;$('#done').scrollIntoView({block:'center'});
 }catch{err.textContent='Не удалось подтвердить отправку. Проверьте соединение или свяжитесь с нами.'}
 finally{send.disabled=false;send.textContent='Отправить ответ'}
});
$('#again').onclick=()=>{form.reset();sync();$('#done').hidden=true;$('#form-card').hidden=false;$('#summary').textContent='';$('#guest').focus()};

function setupProgram(){
 const box=$('.journey'),canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d');
 const rows=[...box.querySelectorAll('li')],reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let points=[],w,h,frame;
 function measure(){
  w=box.clientWidth;h=box.clientHeight;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
  points=[[w*1.03,1],...rows.map((row,i)=>[w*(i%2 ? .62 : .38),row.offsetTop+row.offsetHeight/2]),[-.02*w,h-1]];
  requestDraw()
 }
 function paint(){
  frame=0;
  const top=box.getBoundingClientRect().top;
  if(top>innerHeight||top+h<0)return;
  ctx.clearRect(0,0,w,h);
  const y=reduced.matches?h/2:Math.min(h-13,Math.max(13,innerHeight*.52-top));
  let heartX;
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<points.length;i++){
   const [x0,y0]=points[i-1],[x1,y1]=points[i],dy=(y1-y0)/3;
   const a=i===1?x1+.31*w:x0,b=i===points.length-1?x0-.31*w:x1;
   ctx.bezierCurveTo(a,y0+dy,b,y1-dy,x1,y1);
   if(y>=y0&&y<=y1){
    const t=(y-y0)/(y1-y0),u=1-t;
    heartX=u*u*u*x0+3*u*u*t*a+3*u*t*t*b+t*t*t*x1;
   }
  }
  ctx.lineWidth=Math.max(1,w*.002);ctx.strokeStyle='#858461';ctx.stroke();
  ctx.save();ctx.translate(heartX,y);const scale=Math.min(1.65,w/360);ctx.scale(scale,scale);
  ctx.beginPath();ctx.moveTo(0,10);ctx.bezierCurveTo(-23,-6,-6,-15,0,-6);ctx.bezierCurveTo(6,-15,23,-6,0,10);ctx.fillStyle='#505637';ctx.fill();ctx.restore();
  rows.forEach((row,i)=>row.classList.toggle('ahead',!reduced.matches&&top+points[i+1][1]>innerHeight+18));
 }
 function requestDraw(){if(!frame)frame=requestAnimationFrame(paint)}
 addEventListener('scroll',requestDraw,{passive:true});addEventListener('resize',measure);
 addEventListener('load',measure);reduced.addEventListener('change',requestDraw);
 if(window.ResizeObserver)new ResizeObserver(measure).observe(box);
 measure()
}
setupProgram();

function setupLetter(){
 const letter=$('.letter'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 let pending=false;
 function update(){
  pending=false;
  const r=letter.getBoundingClientRect(),vh=window.innerHeight;
  const visible=Math.min(vh,r.bottom)-Math.max(0,r.top);
  const fraction=visible/Math.min(vh,r.height);
  const open=motion.matches||fraction>(letter.classList.contains('opened') ? .39 : .54);
  letter.classList.toggle('opened',open)
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
 addEventListener('pageshow',schedule);motion.addEventListener('change',schedule);
 if(window.ResizeObserver)new ResizeObserver(schedule).observe(letter);update()
}
setupLetter();

// Раскладываем кружево вдоль той же арки, которую задаёт border-radius.
function drawLace(){
 const canvas=$('.lace'), photo=$('.last-photo>div');
 const W=canvas.clientWidth,H=canvas.clientHeight;
 if(!W||!H)return;
 const scale=Math.min(3,window.devicePixelRatio||1.5);
 canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
 const ctx=canvas.getContext('2d');
 ctx.scale(scale,scale);
 ctx.translate(photo.offsetLeft,photo.offsetTop);
 const w=photo.offsetWidth,h=photo.offsetHeight,rx=w/2,ry=h*.31,u=W/400;
 ctx.strokeStyle='#f7e9cf';ctx.fillStyle='#ffefd5';ctx.lineWidth=.85*u;
 function stitch(x,y,angle,size){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size/18,u);
  ctx.lineWidth=.92;
  for(let i=0;i<3;i++){
   ctx.beginPath();ctx.moveTo(-9,-i*1.6);ctx.lineTo(9,-i*1.6);ctx.stroke()
  }
  for(const radius of [7.6,9]){
   ctx.beginPath();ctx.arc(0,-3,radius,Math.PI,2*Math.PI);ctx.stroke()
  }
  for(let j=-3;j<=3;j++){
   ctx.save();ctx.translate(0,-3);ctx.rotate(j*.45);
   ctx.beginPath();ctx.ellipse(0,-4,1.05,3.55,0,0,2*Math.PI);ctx.stroke();
   ctx.beginPath();ctx.arc(0,-10.25,1.5,0,2*Math.PI);ctx.stroke();ctx.restore()
  }
  ctx.beginPath();ctx.arc(0,-3,1.8,0,2*Math.PI);ctx.fill();ctx.restore()
 }
 function edge(x,y,length,angle){
  const n=Math.max(1,Math.round(length/(18*u))),step=length/n;
  for(let i=0;i<n;i++){const d=(i+.5)*step;stitch(x+d*Math.cos(angle),y+d*Math.sin(angle),angle,step)}
 }
 edge(0,h,h-ry,-Math.PI/2);edge(w,ry,h-ry,Math.PI/2);edge(w,h,w,Math.PI);
 const arc=[0];
 for(let i=1;i<=360;i++){
  const t=(i-.5)*Math.PI/360;
  arc.push(arc[i-1]+Math.hypot(rx*Math.sin(t),ry*Math.cos(t))*Math.PI/360)
 }
 const n=Math.round(arc[360]/(18*u)),step=arc[360]/n;
 for(let i=0;i<n;i++){
  const t=arc.findIndex(d=>d>=(i+.5)*step)*Math.PI/360;
  stitch(rx-rx*Math.cos(t),ry-ry*Math.sin(t),Math.atan2(-ry*Math.cos(t),rx*Math.sin(t)),step)
 }
 for(const x of [0,w,rx]){
  ctx.save();ctx.translate(x,x===rx?0:h);ctx.scale(u,u);
  for(let j=0;j<12;j++){
   ctx.rotate(Math.PI/6);ctx.beginPath();ctx.ellipse(0,-6,2.1,5.4,0,0,2*Math.PI);ctx.stroke()
  }
  ctx.beginPath();ctx.arc(0,0,3,0,2*Math.PI);ctx.fill();ctx.restore()
 }
}
drawLace();
if(window.ResizeObserver)new ResizeObserver(drawLace).observe($('.last-photo'));
else window.addEventListener('resize',drawLace);
