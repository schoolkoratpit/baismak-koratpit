const $=s=>document.querySelector(s), main=$('main'),modal=$('dialog'),ic=n=>n?'<svg'+icons[n]:'',esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,label,i='',c='')=>`<button type="button" data-act="${esc(a)}" ${a==="help"?'aria-label="คู่มือ"':a==="close"?'aria-label="ปิด"':""} class="${c}">${ic(i)}${label}</button>`
const docs=['ใบรับรองผลการเรียน','ปพ.1','รูปถ่ายขนาด 1 นิ้ว 2 ใบ','สำเนาทะเบียนบ้านของบิดา มารดา นักเรียน และผู้ปกครอง']
const months='มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม'.split(' ')
let rec={},d={},step=0,dirty=false,busy=false,rows=[],timer,view=''
const no=r=>r.num?esc(r.number||String(r.num).padStart(4,'0')):'แบบร่าง'
const title=(t,i)=>`<h2>${ic(i)}${t}</h2>`
function toast(t){$('#toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',4200)}
let key='',expires,photo='',gradeFilter='all',yearFilter='*',volatile=false
async function api(payload,path='/api'){
 if(!window.admissionApi)throw Error('ยังไม่ได้เชื่อมโปรเจกต์ Firebase')
 return await window.admissionApi(payload,path,!!key)
}
function popup(html){modal.innerHTML=btn('close','','x','close')+html;modal.showModal()}
function exitAdmin(){
 if(key)window.admissionApi?.({},'/api/logout',true).catch(()=>{});key='';pending=null;term='';page=0;clearTimeout(expires);modal.close();modal.innerHTML='';rows=[];yearFilter='*';gradeFilter='all';blank()
}
function login(){
 popup(`<form id="login"><div class="secureIcon">${ic('shield-check')}</div><h2>เข้าสู่ระบบแอดมิน</h2><label>รหัสผ่าน<input type="password" name="password" required autocomplete="current-password" maxlength="128" placeholder="กรอกรหัสผ่าน"></label><p role="alert" id="invalid"></p><button class="primary">เข้าสู่ระบบ</button></form>`)
 $('#login input').focus()
 $('#login').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target
  form.querySelector('button').disabled=true
  try{
   const session=await api({password:form.password.value},'/api/login')
   if(!modal.open||!form.isConnected){await api({},'/api/logout');return}
   term='';page=0;key=session.key;expires=setTimeout(()=>{exitAdmin();toast('หมดเวลาใช้งานแอดมิน')},session.lifetime)
   modal.close();modal.innerHTML='';dirty=false;rows=[];rec={};d={};photo=''
   gradeFilter='all';yearFilter='*'
   await list()
  }catch(err){if(modal.open){$('#invalid').textContent=err.message;form.password.select()}else{exitAdmin();toast(err.message)}}
  finally{form.querySelector('button').disabled=false}
 }
}
let page=0,term='',pending=null
function hero(t,subtitle,tag,icon){
 return `<section class="hero"><div class="heroTag">${ic(icon)}${tag}</div><h1>${t}</h1><p>${subtitle}</p></section>`
}
function formHero(){
 const editing=key&&rec.id
 return hero(editing?'แก้ไขใบสมัคร':'สมัครเรียนออนไลน์',editing?'ตรวจสอบข้อมูลและหลักฐานก่อนบันทึก':'เลือกระดับชั้นแล้วกรอกใบสมัครได้ทันที',editing?'สำหรับแอดมิน  •  '+no(rec):'มัธยมศึกษาปีที่ 1 และ 4',editing?'shield-check':'graduation-cap')
}
const fullName=r=>esc([r.first,r.last].join(' ').trim()||'ยังไม่ระบุชื่อ')
function resultsRow(r){
 const deleted=!!r.deleted
 const label=fullName(r)
 const title=`<div class="identity"><span class="level g${r.grade}">ม.${r.grade}</span><div><strong>${label}</strong><small>${no(r)} · ${r.academicYear?'ปี '+esc(r.academicYear):'ไม่ระบุปี'}</small></div></div>`
 const date=new Date(r.updated).toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'})
 const details=`<span class="picState ${r.attached?'ok':''}">${ic(r.attached?'circle-check':'camera')}${r.attached?'แนบรูปแล้ว':'ยังไม่มีรูป'}</span><time>${date}</time>`
 const buttons=deleted?btn('restore:'+r.id,'กู้คืน','archive-restore','restore')+btn('purge:'+r.id,'ลบถาวร','trash-2','danger'):(key?btn('printRecord:'+r.id,'พิมพ์','printer','recordPrint'):'')+btn('open'+r.id,'แก้ไข','pencil','edit')+(key?btn('trash:'+r.id,'ลบ','trash-2','danger'):'')
 return `<div class="entry">${deleted?'<div class="row">'+title+details+'</div>':btn('open'+r.id,title+details,'','row')}<div class="entryTools">${buttons}</div></div>`
}
function filter(){
 if(!$('#q'))return
 term=$('#q').value
 const q=term.trim().toLowerCase()
 const set=rows.filter(r=>!key||yearFilter==='*'||(r.academicYear||'')===yearFilter)
 const active=set.filter(r=>!r.deleted),submitted=active.filter(r=>r.num)
 const trash=set.filter(r=>r.deleted)
 const drafts=active.filter(r=>!r.num)
 const byGrade=g=>submitted.filter(r=>r.grade===g)
 if(key){
  $('#stats').innerHTML=[['all','ยื่นแล้วทั้งหมด',submitted.length,'files'],['1','มัธยมศึกษาปีที่ 1',byGrade('1').length,'book-open'],['4','มัธยมศึกษาปีที่ 4',byGrade('4').length,'graduation-cap']].map(([k,t,n,i])=>btn('category'+k,`<i>${ic(i)}</i><div><span>${t}</span><strong>${n}</strong> คน</div>`,'',gradeFilter===k?'picked':'')).join('')
  $('#tabs').innerHTML=[['all','ยื่นแล้ว',submitted.length],['draft','แบบร่าง',drafts.length],['trash','ถังขยะ',trash.length]].map(([k,t,n])=>btn('category'+k,t+' <b>'+n+'</b>','',(gradeFilter===k||(k==='all'&&['1','4'].includes(gradeFilter)))?'current':'')).join('')
 }
 const subset=!key?active:gradeFilter==='trash'?trash:gradeFilter==='draft'?drafts:gradeFilter==='all'?submitted:byGrade(gradeFilter)
 const shown=subset.filter(r=>[no(r),r.academicYear,r.first,r.last,'ม.'+r.grade].join(' ').toLowerCase().includes(q))
 const pages=Math.ceil(shown.length/12)
 page=Math.max(0,Math.min(page,pages-1))
 $('#resultTitle').textContent=(key?({draft:'แบบร่าง',trash:'ถังขยะ',all:'ใบสมัครที่ยื่นแล้ว','1':'ใบสมัคร ม.1','4':'ใบสมัคร ม.4'})[gradeFilter]:'ใบสมัครของฉัน')+' · '+shown.length+' รายการ'
 $('#results').innerHTML=shown.length?`<div class="columns"><span>ผู้สมัคร / เลขที่สมัคร</span><span>รูปถ่าย</span><span>${gradeFilter==='trash'?'วันที่ลบ':'แก้ไขล่าสุด'}</span><span>จัดการ</span></div>`+shown.slice(page*12,page*12+12).map(resultsRow).join(''):`<div class="nothing">${ic(q?'search':gradeFilter==='trash'?'trash-2':'folder-open')}<b>${q?'ไม่พบรายการที่ค้นหา':gradeFilter==='trash'?'ถังขยะว่าง':'ยังไม่มีใบสมัครในรายการนี้'}</b>${q?btn('clear','ล้างคำค้น'):!key?btn('new','เริ่มกรอกใบสมัคร','plus'):''}</div>`
 $('#pages').innerHTML=pages<2?'':(page?btn('prev','ก่อนหน้า','chevron-left'):'')+' หน้า '+(page+1)+' / '+pages+' '+(page+1<pages?btn('nextPage','ถัดไป','chevron-right'):'')
}
async function list(){
 rows=await api();dirty=false;d={};rec={};photo='';view='list';nav(true)
 const years=[...new Set(rows.map(r=>r.academicYear||''))].sort().reverse()
 if(!years.includes(yearFilter))yearFilter='*'
 main.innerHTML=hero(key?'ภาพรวมการรับสมัคร':'ใบสมัครของฉัน',key?'ยอดรวมเฉพาะใบที่ยืนยันแล้ว แยกตามระดับชั้น':'รายการที่บันทึกไว้ในเบราว์เซอร์นี้',key?'สำหรับแอดมิน':'สำหรับผู้สมัคร',key?'shield-check':'folder-open')+`
 <div class="dashboard">
 <div class="dashTop">${key?`<label>ปีการศึกษา<select id="yearFilter"><option value="*">ทุกปีการศึกษา</option>${years.map(y=>'<option value="'+esc(y)+'">'+esc(y||'ไม่ระบุปี')+'</option>').join('')}</select></label>`:'<small>หากเปลี่ยนเครื่องหรือล้างข้อมูลเว็บไซต์ โปรดติดต่อเจ้าหน้าที่</small>'}
 <div>${key?btn('list','อัปเดต','refresh-cw'):''}${btn('new','ใบสมัครใหม่','plus','primary')}</div></div>
 ${key?'<div id="stats"></div>':''}
 <article class="records"><div class="searchTools"><div id="tabs"></div><label class="lookup">${ic('search')}<input id="q" type="search" placeholder="ค้นหาชื่อ เลขที่ หรือปีการศึกษา" aria-label="ค้นหาใบสมัคร"></label></div>
 <h3 id="resultTitle"></h3><div id="results"></div><div id="pages"></div></article>
 ${!key&&rows.length?btn('forget','ล้างสิทธิ์เข้าถึงบนเครื่องนี้','log-out','forget'):''}</div>`
 if(key){$('#yearFilter').value=yearFilter;$('#yearFilter').onchange=e=>{yearFilter=e.target.value;page=0;filter()}}
 $('#q').value=term;filter();window.scrollTo(0,0)
}
function askManage(action,id){
 const r=rows.find(item=>item.id===id)
 if(!r||!key)return
 const [t,desc,i]={
  trash:['ย้ายไปถังขยะ','ผู้สมัครจะไม่เห็นรายการนี้ และยอดยื่นจะไม่นับใบนี้ คุณกู้คืนได้จากถังขยะ','trash-2'],
  restore:['กู้คืนใบสมัคร','ใบสมัครจะกลับไปอยู่ในสถานะเดิมพร้อมเลขที่และรูปที่บันทึกไว้','archive-restore'],
  purge:['ลบถาวร','ข้อมูลและรูปถ่ายของใบสมัครนี้จะถูกลบออกจากฐานข้อมูลและกู้คืนไม่ได้','shield-alert']
 }[action]
 pending={action,id,rev:r.rev}
 popup(`<div class="ask ${action}">${ic(i)}<h2>${t}หรือไม่?</h2><div class="whoDelete"><strong>${fullName(r)}</strong><small>ม.${r.grade} · ${no(r)} · ${esc(r.academicYear||'ไม่ระบุปี')}</small></div><p>${desc}</p>
 ${action==='purge'?'<label>พิมพ์ <b>ลบถาวร</b> เพื่อยืนยัน<input id="phrase" autocomplete="off"></label>':''}
 <p id="failure" role="alert"></p><div class="decide">${btn('close','ยกเลิก')}${btn('doManage',t,'','commit')}</div></div>`)
 if($('#phrase')){
 const b=$('.commit');b.disabled=true
 $('#phrase').oninput=e=>b.disabled=e.target.value.trim()!=='ลบถาวร'
 }
}
async function manage(){
 if(!key||!pending||busy)return
 busy=true
 const op=pending
 try{
 await api({...op,confirmation:$('#phrase')?.value.trim()},'/api/manage')
 modal.close();pending=null
 await list()
 toast(({trash:'ย้ายใบสมัครไปถังขยะแล้ว',restore:'กู้คืนใบสมัครแล้ว',purge:'ลบใบสมัครถาวรแล้ว'})[op.action])
 }catch(err){if(modal.open&&$('#failure'))$('#failure').textContent=err.message;else toast(err.message)}
 finally{busy=false}
}
function showPhoto(){
 const box=$('.photo')
 box.innerHTML=photo?'<img alt="รูปผู้สมัคร">':'<span>'+ic('image-plus')+'แนบรูป<br><small>ไม่บังคับ</small></span><em>ติดรูปถ่าย<br>นักเรียน<br>ขนาด 1 นิ้ว 1 ใบ</em>'
 if(photo)box.querySelector('img').src=photo
 box.setAttribute('aria-label',photo?'ดูหรือเปลี่ยนรูปผู้สมัคร':'แนบรูปผู้สมัคร (ไม่บังคับ)')
}
function editPhoto(){
 popup(`<div class="portrait"><h2>รูปผู้สมัคร</h2><p>ยื่นใบสมัครได้โดยไม่แนบรูป และเพิ่มภายหลังได้จากใบสมัครของฉัน</p><div id="preview"></div>
 <input type="file" hidden id="pick" accept="image/jpeg,image/png,image/webp,image/heic,image/heif">
 <p id="photoMsg" role="status">JPG, PNG, WebP หรือ HEIC ที่เครื่องเปิดได้ ไม่เกิน 15 MB</p>
 ${btn('choosePhoto',photo?'เลือกรูปใหม่':'เลือกจากเครื่อง','image-plus','primary')}
 <div class="photoActions">${btn('removePhoto','เอารูปออก')}${btn('applyPhoto','ใช้รูปนี้','check')}</div></div>`)
 let staged=photo
 const draw=()=>{
  const target=$('#preview');target.replaceChildren()
  if(staged){const img=new Image();img.src=staged;img.alt='ตัวอย่างรูปผู้สมัคร';target.append(img)}
  else target.innerHTML=ic('user-round')
  $('[data-act=removePhoto]').disabled=!staged
  $('[data-act=applyPhoto]').disabled=staged===photo
 }
 draw()
 const choose=$('#pick')
 $('[data-act=choosePhoto]').onclick=()=>choose.click()
 $('[data-act=removePhoto]').onclick=()=>{staged='';draw();$('#photoMsg').textContent='กดยืนยันเพื่อเอารูปออก';$('[data-act=applyPhoto]').textContent='ยืนยัน'}
 $('[data-act=applyPhoto]').onclick=()=>{photo=staged;dirty=true;showPhoto();sync();modal.close();toast('อย่าลืมบันทึกหรือยืนยันใบสมัครเพื่อเก็บการเปลี่ยนแปลง')}
 choose.onchange=async()=>{
  const file=choose.files[0]
  if(!file)return
  choose.value=''
  const msg=$('#photoMsg')
  if(file.size>15*1024*1024){msg.textContent='รูปใหญ่เกิน 15 MB';return}
  const url=URL.createObjectURL(file)
  try{
   msg.textContent='กำลังเตรียมรูป…'
   document.querySelectorAll('.portrait button').forEach(x=>x.disabled=true)
   if(!/^(image\/(png|jpeg|webp|heic|heif))?$/.test(file.type))throw Error()
   const img=new Image();img.src=url;await img.decode()
   if(!choose.isConnected)return
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=600
   const ctx=canvas.getContext('2d'),w=img.naturalWidth,h=img.naturalHeight,s=Math.max(480/w,600/h)
   ctx.fillStyle='#fff';ctx.fillRect(0,0,480,600);ctx.drawImage(img,(480-w*s)/2,(600-h*s)/2,w*s,h*s)
   const result=canvas.toDataURL('image/jpeg',.87)
   staged=result.length>360000?canvas.toDataURL('image/jpeg',.69):result
   msg.textContent='ตรวจตำแหน่งใบหน้าก่อนกดใช้รูปนี้'
   $('[data-act=applyPhoto]').textContent='ใช้รูปนี้'
  }catch{msg.textContent='เปิดรูปไม่ได้ กรุณาเลือกไฟล์ JPG หรือ PNG'}
  finally{URL.revokeObjectURL(url);if(choose.isConnected){$('[data-act=choosePhoto]').disabled=false;draw()}}
 }
}
const in4=()=>d.grade==='4'
const sel=(k,vals,label,w=1)=>field(k,label,w,vals)
function field(k,l='',w=1,opts=null,limit=60){
 const hint=({first:'ชื่อจริง',prefix:'คำนำหน้า',relation:'ความสัมพันธ์',year:'ปีเกิด พ.ศ.',day:'วันเกิด',month:'เดือนเกิด',pid:'เลขประจำตัวประชาชน',staff:'ผู้รับสมัคร',missing:'ขาดหลักฐานคือ',code:'รหัสประจำตัวนักเรียน',school:'โรงเรียนเดิม'})[k]||l||'ข้อมูล'
 const attr=`name="${k}" aria-label="${hint}"`
 const numeric=/^(academicYear|pid|day|year|zip|phone|[fmg]tel|gpa|(?:student|staff)[DY])$/.test(k)
 const control=opts?`<select ${attr}><option value="">${k==='prefix'?'คำนำหน้า':''}</option>${opts.map(x=>'<option '+(x==d[k]?'selected':'')+'>'+x+'</option>').join('')}</select>`:`<input ${attr} maxlength="${limit}" ${numeric?'inputmode="'+(k==='gpa'?'decimal':'numeric')+'"':''} value="${esc(d[k])}">`
 return `<label class="cell ${k}" style="--size:${w}">${l}<span class="line">${control}<output>${esc(d[k])}</output></span></label>`
}
const row=(...xs)=>'<div class="lineRow">'+xs.join('')+'</div>'
function choice(k,v,label=v,check=false){
 return `<label class="choice"><input type="${check?'checkbox':'radio'}" name="${k}" value="${v}" ${(check?d[k]:d[k]===v)?'checked':''}>${label}</label>`
}
const family=(k,n)=>row(field(k+'first','ชื่อ'+n),field(k+'last','นามสกุล'),field(k+'job','อาชีพ'))+row(field(k+'work','สถานที่ทำงาน',2.15),field(k+'tel','โทรศัพท์',1,null,10))
function idBoxes(){
 return `<div class="number"><label for="pid">เลขประจำตัวประชาชน</label><div class="digits"><input id="pid" aria-label="เลขประจำตัวประชาชน" name="pid" inputmode="numeric" maxlength="13" value="${esc(d.pid)}">${[1,4,5,2,1].map(n=>'<span>'+'<i></i>'.repeat(n)+'</span>').join(' - ')}</div></div>`
}
function sign(k,t,name){
 return `<div class="sign"><div>ลงชื่อ<span class="dots"></span>${t}</div><div>(${name})</div>${row(field(k+'D','วันที่',.65,null,2),sel(k+'M',months,'เดือน',1.6),field(k+'Y','พ.ศ.',.8,null,4))}</div>`
}
const sections=[
 ['student','ข้อมูลนักเรียน','user-round'],
 ['address','ที่อยู่และโทรศัพท์','map-pin'],
 ['parents','บิดาและมารดา','users-round'],
 ['guardian','ผู้ปกครอง','user-round'],
 ['education','การศึกษาและทุน','graduation-cap'],
 ['evidence','หลักฐานและลายเซ็น','clipboard-check']
]
function divider(i){
 const [key,name,icon]=sections[i]
 return `<h3 class="phoneHeading" id="go-${key}">${ic(icon)}${name}</h3>`
}
function mobileBar(){
 return `<div class="phoneBar"><label>${ic('list')}<select aria-label="ไปยังส่วนของใบสมัคร"><option value="">ไปยังส่วน...</option><option value="top">เลือกระดับชั้น</option>${sections.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')}<option value="finish">พิมพ์และยืนยัน</option></select></label>${rec.num?btn('submit','บันทึก','save'):btn('save','บันทึกร่าง','save')}</div>`
}
function paper(){
 const fourth=in4()
 return `<form autocomplete="off" class="sheet grade${d.grade}">
 <div class="head"><img src="crest.svg" alt="โรงเรียนโคราชพิทยาคม">
 <div class="officer">เลขที่สมัคร <span>${rec.num?no(rec):''}</span><small>สำหรับเจ้าหน้าที่</small></div>
 <button class="photo" type="button" data-act="photo"></button>
 <h2>ใบสมัครเข้าศึกษาต่อชั้นมัธยมศึกษาปีที่  ${d.grade}  <span class="yearSlot">${field('academicYear','ปีการศึกษา',1,null,4)}</span><br>เขตพื้นที่การศึกษามัธยมศึกษานครราชสีมา<br>โรงเรียนโคราชพิทยาคม  อำเภอเมือง  จังหวัดนครราชสีมา</h2>
 <div class="rule"></div></div>
 ${divider(0)}${fourth?'<div class="status">'+row(choice('status','นักเรียนเก่า','นักเรียนเก่า  โรงเรียนโคราชพิทยาคม'),field('code','รหัสประจำตัวนักเรียน'))+row(choice('status','นักเรียนใหม่'))+'</div>':''}
 <div class="who">${row(sel('prefix',['ด.ช.','ด.ญ.','นาย','นางสาว'],'ชื่อ',.48),field('first','',1.1),field('last','นามสกุล',1.2))}</div>
 ${idBoxes()}
 ${row(field('day','เกิดวันที่',.72,null,2),sel('month',months,'เดือน',1.38),field('year','พ.ศ.',.85,null,4),field('religion','ศาสนา'),field('race','เชื้อชาติ'),field('nation','สัญชาติ'))}
 ${divider(1)}${row(field('house','อยู่บ้านเลขที่',1.05),field('village','หมู่ที่',.66),field('soi','ซอย'),field('road','ถนน',1.4),field('sub','ตำบล',1.4))}
 ${row(field('district','อำเภอ'),field('province','จังหวัด',1.2),field('zip','รหัสไปรษณีย์',.95,null,5),field('phone','โทรศัพท์',1.1,null,10))}
 ${divider(2)}${family('f','บิดา')+family('m','มารดา')}
 ${divider(3)}<div class="guard">${row('ผู้ปกครองคือ',choice('guardian','บิดา'),choice('guardian','มารดา'),choice('guardian','บุคคลอื่น','ถ้าเป็นบุคคลอื่นโปรดระบุความสัมพันธ์'),field('relation'))}</div>
 ${family('g','ผู้ปกครอง')}
 ${divider(4)}${row('<span>นักเรียนสำเร็จการศึกษา หรือ กำลังศึกษาชั้น'+(fourth?'มัธยมศึกษาปีที่ 3':'ประถมศึกษาปีที่ 6')+'</span>',field('school','จากโรงเรียน'))}
 ${row(field('oldsub','ตำบล'),field('olddistrict','อำเภอ'),field('oldprovince','จังหวัด',1.15),field('gpa','เกรดเฉลี่ย',.86,null,4))}
 ${row(field('ability','ความสามารถพิเศษ'))}
 ${fourth?'มีความประสงค์จะสมัครเรียนต่อชั้นมัธยมศึกษาปีที่ 4 ตามแผนการเรียนดังนี้  ( ใส่เครื่องหมาย ✓ )<div class="options">'+choice('plan','วิทย์-คณิต')+choice('plan','ศิลป์-ภาษา')+'</div>':''}
 มีความประสงค์จะสมัครเข้าร่วมโครงการทุนช้างเผือก  ( ใส่เครื่องหมาย ✓ )
 <div class="options ${fourth?'':'stack'}">${choice('academic','1','เข้าร่วมโครงการช้างเผือกวิชาการ',true)+choice('sport','1','เข้าร่วมโครงการช้างเผือกกีฬา',true)}</div>
 ${divider(5)}<div class="bottom"><div class="evidence"><div><b>หลักฐานการสมัคร</b>${docs.map((x,j)=>choice('doc'+j,'1',j===3?'สำเนาทะเบียนบ้าน':x,true)).join('')}บิดา มารดา นักเรียน ผู้ปกครอง</div><div><b>ขาดหลักฐานคือ</b>${['missing','missing2','missing3','missing4'].map(k=>field(k)).join('')}</div></div>
 <div class="signatures">${sign('student','ผู้สมัคร','<span id="full"></span>')+sign('staff','ผู้รับสมัคร',field('staff'))}</div></div>
 </form>`
}
function nav(onList){
 $('nav').innerHTML=btn('form',key?'ใบสมัคร':'กรอกใบสมัคร','file-pen-line',onList?'':'active')+btn('list',key?'ภาพรวม':'ของฉัน',key?'shield-check':'folder-open',onList?'active':'')+(key?btn('logout','ออกจากระบบ','log-out'):btn('admin','แอดมิน','shield-check'))+btn('help','คู่มือ','circle-help','help')
}
function blank(){photo='';rec={};d={grade:'1',fund:'ไม่สมัคร'};dirty=false;render()}
function render(){
 view='form';nav(false)
 main.innerHTML=formHero()+`<div class="layout"><aside>
 <div class="card">
 <div class="panel">${key&&rec.id?btn('list','กลับไปหน้าจัดการ','arrow-left','backList'):''}<h3>${ic('graduation-cap')}เลือกระดับชั้นที่สมัคร</h3>
 ${['1','4'].map(g=>btn('grade'+g,`<b>ม.${g}</b><span>มัธยมศึกษาปีที่ ${g}<small>สำหรับนักเรียน ${g==='1'?'ป.6':'ม.3'}</small></span><i></i>`,'','grade '+(d.grade===g?'chosen':''))).join('')}
 <div class="progress"><span>ข้อมูลที่จำเป็น</span><strong id="count"></strong></div><progress max="100" value="0"></progress>
 <div class="jump">${sections.map(([k,t,i],j)=>btn('jump:'+k,t+ic('chevron-right'),i,'jumpItem')).join('')}</div>
 ${btn('submit',rec.num?'บันทึกการแก้ไข':'ยืนยันใบสมัคร','circle-check','primary')}
 <div class="tools">${rec.num?btn('new','ใบใหม่','plus'):btn('save','บันทึกร่าง','save')}${btn('print','พิมพ์ / PDF','printer')}</div>
 </div></div><div class="tip">${ic('info')}<span>คลิกบนเส้นประเพื่อกรอกข้อมูล<br>ระบบทดลอง กรุณาใช้ข้อมูลสมมติ</span></div>
 </aside>${mobileBar()}<div class="paperbox"><div class="formBar"><strong>${ic('file-pen-line')} ใบสมัคร ม.${d.grade}</strong><span id="saveState"></span></div>${paper()}</div></div>`
 const actions=document.createElement('div')
 actions.className='endActions'
 actions.innerHTML=$('.tools').outerHTML+$('[data-act=submit]').outerHTML
 $('.layout').append(actions)
 showPhoto()
 if(!key)for(const control of document.querySelectorAll('.evidence input,.staff input,[name=staffD],[name=staffM],[name=staffY]'))control.disabled=true
 $('.phoneBar select').onchange=e=>{
  const v=e.target.value
  if(v==='top')window.scrollTo(0,0)
  else if(v)(v==='finish'?actions:$('#go-'+v)).scrollIntoView({block:'start'})
  e.target.value=''
  e.target.blur()
 }
 for(const btn of document.querySelectorAll('.grade'))btn.setAttribute('aria-pressed',btn.classList.contains('chosen'))
 $('.sheet').onsubmit=e=>e.preventDefault()
 $('#pid').placeholder='เลข 13 หลัก'
 $('.panel .progress span').innerHTML='ข้อมูลที่จำเป็น<span class="phoneStar"> *</span>'
 
 sync();window.scrollTo(0,0)
}
function required(){
 let k='prefix first last pid day month year house sub district province zip phone guardian school'.split(' ')
 if(in4())k.push('status','plan',...(d.status==='นักเรียนเก่า'?['code']:[]))
 if(d.guardian){const a=d.guardian==='บิดา'?'f':d.guardian==='มารดา'?'m':'g';k.push(a+'first',a+'last',a+'tel');if(a==='g')k.push('relation')}
 return k
}
function fit(){
 document.querySelectorAll('output').forEach(o=>{
 o.style.fontSize=''
 if(o.scrollWidth>o.clientWidth&&o.clientWidth)o.style.fontSize=Math.max(8,parseFloat(getComputedStyle(o).fontSize)*o.clientWidth/o.scrollWidth-.3)+'px'
 })
}
function sync(){
 const state=$('#saveState')
 state.textContent=dirty?'ยังไม่ได้บันทึก':rec.num?'เลขที่ '+no(rec):rec.id?'บันทึกร่างแล้ว':'ใบสมัครใหม่'
 state.classList.toggle('unsaved',dirty)
 const req=required(),n=req.filter(k=>d[k]?.trim()).length
 $('#count').textContent=n+' / '+req.length
 $('progress').value=100*n/req.length
 document.querySelectorAll('.digits i').forEach((e,i)=>e.textContent=d.pid?.[i]||'')
 $('#full').textContent=(d.prefix||'')+(d.first||'')+' '+(d.last||'')
 document.querySelectorAll('.sheet [name]').forEach(el=>{
 let k=el.name
 el.setAttribute('aria-required',req.includes(k))
 if(el.nextElementSibling?.tagName==='OUTPUT')el.nextElementSibling.textContent=d[k]||''
 })
}
main.oninput=e=>{
 if(view==='list'){page=0;return filter()}
 let el=e.target,k=el.name
 if(!k)return
 if(el.inputMode==='numeric')el.value=el.value.replace(/[๐-๙]/g,c=>c.charCodeAt(0)-3664).replace(/\D/g,'')
 if(['pid','day','year','zip','phone','ftel','mtel','gtel'].includes(k))el.value=el.value.replace(/\D/g,'')
 d[k]=el.type==='checkbox'?(el.checked?'1':''):el.value
 if(k==='academic'||k==='sport')d.fund=d.academic&&d.sport?'ทั้งวิชาการและกีฬา':d.academic?'ช้างเผือกวิชาการ':d.sport?'ช้างเผือกกีฬา':'ไม่สมัคร'
 if(k==='status'&&d.status==='นักเรียนใหม่'){d.code='';$('.code input').value=''}
 if(k==='code'&&d.code){d.status='นักเรียนเก่า';$('[name=status]').checked=true}
 if(k==='relation'&&d.relation){d.guardian='บุคคลอื่น';$('[value="บุคคลอื่น"]').checked=true}
 if(k==='guardian'&&d.guardian!=='บุคคลอื่น'){d.relation='';$('.relation input').value=''}
 dirty=true;sync()
 document.querySelectorAll('[name="'+k+'"]').forEach(x=>x.classList.remove('error'))
}
document.addEventListener('focusin',e=>{
 if(e.target.id==='pid'&&!matchMedia('screen and (max-width:990px)').matches)e.target.select()
})
function valid(){
 let errors=required().filter(k=>!d[k]?.trim()),msg='กรุณากรอกข้อมูลในช่องที่เน้นสีแดง'
 if(d.academicYear&&!/^[1-9]\d{3}$/.test(d.academicYear)){errors.unshift('academicYear');msg='กรอกปีการศึกษา พ.ศ. 4 หลัก หรือเว้นว่างไว้'}
 if(!errors.length){
 let y=+d.year-543,m=months.indexOf(d.month),date=new Date(y,m,+d.day)
 if(!/^\d{13}$/.test(d.pid)){errors.push('pid');msg='กรอกเลขประจำตัวประชาชนให้ครบ 13 หลัก'}
 else if(y<1900||date>new Date()||date.getMonth()!==m){errors.push('day','year');msg='ตรวจสอบวันเกิดและปี พ.ศ.'}
 else if(!/^\d{5}$/.test(d.zip)){errors.push('zip');msg='รหัสไปรษณีย์ต้องมี 5 หลัก'}
 else if(d.gpa&&!/^([0-3]([.][0-9]{1,2})?|4([.]0{1,2})?)$/.test(d.gpa)){errors.push('gpa');msg='กรอกเกรดเฉลี่ยตั้งแต่ 0 ถึง 4 ทศนิยมไม่เกิน 2 ตำแหน่ง'}
 else for(let k of ['phone','ftel','mtel','gtel'])if(d[k]&&!/^0\d{8,9}$/.test(d[k])){errors.push(k);msg='ตรวจสอบหมายเลขโทรศัพท์ 9 หรือ 10 หลัก'}
 }
 document.querySelectorAll('[name]').forEach(el=>el.classList.toggle('error',errors.includes(el.name)))
 if(errors.length){const el=$('[name="'+errors[0]+'"]');el.focus();el.scrollIntoView({block:'center'});toast(msg);return false}
 return true
}
async function save(submit){
 busy=true;main.inert=true
 try{
 for(let k in d)d[k]=d[k].trim()
 rec=await api({id:rec.id,rev:rec.rev,data:d,submit,photo});dirty=false
 if(!submit)sync()
 if(!submit)return toast(volatile?'บันทึกร่างแล้ว เปิดได้เฉพาะในหน้านี้':'บันทึกร่างแล้ว')
 render();popup('<h2>บันทึกใบสมัครแล้ว</h2><p>เลขที่สมัคร '+no(rec)+' • ม.'+d.grade+'</p>'+btn('print','พิมพ์ใบสมัคร / PDF','printer','primary')+(key?btn('returnList','กลับไปหน้าจัดการ','arrow-left'):btn('new','สมัครรายถัดไป','plus')))
 }finally{busy=false;main.inert=false}
}
async function printForm(){
 modal.close()
 await document.fonts.ready
 if($('.photo img'))await $('.photo img').decode()
 window.print()
}
document.onclick=async e=>{
 const a=e.target.closest('button')?.dataset.act
 if(!a||busy)return
 try{
 if(a==='photo')editPhoto()
 if(a==='admin'&&(!dirty||confirm('ข้อมูลที่ยังไม่บันทึกจะหายเมื่อเข้าสู่ระบบ ดำเนินการต่อหรือไม่?')))login()
 if(a==='logout'&&(!dirty||confirm('ออกจากระบบโดยไม่บันทึกหรือไม่?'))){
   try{await api({},'/api/logout')}finally{exitAdmin()}
 }
 if(a==='forget'&&confirm('ใบสมัครยังอยู่กับโรงเรียน แต่จะเปิดจากเครื่องนี้ไม่ได้อีก ล้างสิทธิ์หรือไม่?')){
   await api({},'/api/forget');rows=[];blank()
 }
 if(a.startsWith('category')){gradeFilter=a.slice(8);page=0;filter()}
 if(a==='clear'){$('#q').value='';page=0;filter()}
 if(a==='prev'||a==='nextPage'){page+=a==='prev'?-1:1;filter();$('.records').scrollIntoView()}
 if(a==='returnList'){modal.close();await list()}
 if(a.startsWith('jump:')){
  const el=$('#go-'+a.slice(5)).nextElementSibling
  el.scrollIntoView({block:'center',behavior:'smooth'})
  document.querySelectorAll('.jumpItem').forEach(b=>b.classList.toggle('here',b.dataset.act===a))
  el.animate([{backgroundColor:'#ffe9c7'},{backgroundColor:'transparent'}],{duration:2100})
 }
 if(/^(trash|restore|purge):/.test(a))askManage(...a.split(':'))
 if(a==='doManage')await manage()
 if(a==='help')popup((key?'<h2>จัดการใบสมัคร</h2><p>เลือกภาพรวม แล้วกดแก้ไขหรือลบที่ชื่อผู้สมัคร รายการในถังขยะสามารถกู้คืนได้จนกว่าจะลบถาวร</p>':'')+'<h2>วิธีกรอกใบสมัคร</h2><p>บนมือถือใช้เมนู “ไปยังส่วน...” เพื่อข้ามไปยังหัวข้อที่ต้องการ</p><p>เลือก ม.1 หรือ ม.4 กรอกปีการศึกษา พ.ศ. 4 หลัก หรือเว้นว่างไว้เขียนภายหลัง แล้วแตะเส้นประหรือช่องสี่เหลี่ยมบนใบสมัครเพื่อกรอกข้อมูล เลขประจำตัวประชาชนพิมพ์ต่อเนื่องได้ทั้ง 13 หลัก</p><p>ระบุผู้ปกครองและกรอกชื่อ นามสกุล และเบอร์ติดต่อของผู้ที่เลือก ตรวจสอบช่องที่ยังขาดได้ด้วยปุ่มยืนยัน</p><p>แตะกรอบรูปบนใบสมัครเพื่อแนบรูป หรือเว้นไว้ก่อนได้ บันทึกร่างก่อนออก แล้วเปิดเมนูของฉันในเบราว์เซอร์เดิมเพื่อทำต่อ ระบบออกเลขที่เมื่อยืนยันครั้งแรก พิมพ์แบบเปล่าหรือใบที่กรอกแล้วได้โดยเลือก A4 ขนาดจริง ปิดหัวและท้ายกระดาษ</p><p>ช่องติดรูป 1 นิ้ว 1 ใบ และรายการหลักฐานรูปถ่าย 2 ใบตามต้นฉบับ โปรดยืนยันจำนวนรวมกับโรงเรียน</p><b>ระบบทดลอง ใช้ข้อมูลสมมติเท่านั้น</b>')
 if(a==='close')modal.close()
 if(a==='list'&&(!dirty||confirm('ออกโดยไม่บันทึกการแก้ไขหรือไม่?')))await list()
 if(a==='form'){if(view==='list')blank();else window.scrollTo(0,0)}
 if(a==='new'&&(!dirty||confirm('เริ่มใบใหม่โดยไม่บันทึกการแก้ไขหรือไม่?'))){modal.close();blank()}
 if(a.startsWith('grade')&&a.slice(-1)!==d.grade){
 d.grade=a.slice(-1);if(!in4())for(let k of ['status','plan','code'])delete d[k]
 dirty=true;render()
 }
 if(a.startsWith('open')||a.startsWith('printRecord:')){
  const printing=a.startsWith('printRecord:')
  const id=printing?a.slice(12):a.slice(4)
  rec=await api(undefined,'/api/'+id)
  photo=rec.photo;d={...rec.data}
  d.academic=d.fund?.includes('วิชาการ')?'1':''
  d.sport=d.fund?.includes('กีฬา')?'1':''
  dirty=false;render()
  if(printing)await printForm()
 }
 if(a==='print')await printForm()
 if(a==='save')await save(false)
 if(a==='submit'&&valid())popup('<h2>'+(rec.num?'บันทึกการแก้ไข ม.':'ยืนยันข้อมูลใบสมัคร ม.')+d.grade+'</h2><p>'+esc(d.prefix+d.first+' '+d.last)+'</p>'+btn('confirm','ยืนยันและบันทึก','check','primary')+btn('close','กลับไปตรวจสอบ'))
 if(a==='confirm'){modal.close();await save(true)}
 }catch(err){toast(err instanceof TypeError?'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่':err.message)}
}
window.addEventListener('pageshow',e=>{if(e.persisted&&key)exitAdmin()})
window.onbeforeprint=fit
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=''}}
blank()
