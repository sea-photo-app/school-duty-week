import {posts,mapSvg} from './map.js'
const $=s=>document.querySelector(s)
const main=$('#content'),panel=$('#panel'),body=$('#panelbody')
const api='https://bdoknayhprgnelogpydt.supabase.co/functions/v1/journal/'
let state={students:[],totals:[]},tab='map',floor=1,office,epoch=0,urls=[],mapZoom=false
function safeStorage(type){
  const memory=new Map()
  return {
    getItem(key){try{return window[type].getItem(key)??memory.get(key)}catch{return memory.get(key)}},
    setItem(key,value){memory.set(key,value);try{window[type].setItem(key,value)}catch{/* Memory remains available for this page. */}},
    removeItem(key){memory.delete(key);try{window[type].removeItem(key)}catch{/* Storage is disabled. */}}
  }
}
const sessionStore=safeStorage('sessionStorage'),localStore=safeStorage('localStorage')
let token=sessionStore.getItem('duty-token')||''
let loaded=false,live=false,asOf='',unreachable=false
function connection(){
  const bar=$('#connection')
  bar.hidden=!asOf&&!unreachable
  if(bar.hidden)return
  const msg=asOf?'Публичная копия от '+new Date(asOf).toLocaleString('ru-RU')+'.':'Нет соединения с журналом.'
  bar.textContent=msg+(unreachable?' Сервер недоступен. ':' Обновляем данные… ')
  if(unreachable){const retry=document.createElement('button');retry.type='button';retry.dataset.do='retry';retry.textContent='Обновить';bar.append(retry)}
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const chief=()=>state.session?.role==='chief'
const staff=()=>chief()||state.session?.role==='deputy'
const roleName=x=>x==='kirill'?'Кирилл':x==='michael'?'Михаил':'Ученик'
const student=id=>state.students.find(s=>s.id===id)
const post=id=>posts.find(p=>p.id===id)
const where=id=>post(id)?`${post(id).floor} этаж · ${post(id).name}`:'Без поста'
const kind=k=>k===2?'Строгий выговор':'Выговор'
const rule=k=>k===2?'Отсутствие на посту':'Телефон или другое средство связи отвлекает от дежурства'
const prize=n=>n===0?'Шоколадка и пятёрка':n<4?'Шоколадка':'Без награды'
const totals=id=>state.totals.filter(t=>t.student===id)
const points=id=>totals(id).reduce((sum,t)=>sum+t.n*t.kind,0)
const badge=s=>['chief','deputy'].includes(s.badge)?` <span class="crown ${s.badge==='deputy'?'silver':''}" title="${s.badge==='chief'?'Главный дежурный':'Заместитель'}" aria-label="${s.badge==='chief'?'Главный дежурный':'Заместитель'}">${s.badge==='chief'?'♛':'♕'}</span>`:''
const head=(h,p='')=>`<div class="pagehead"><h1>${h}</h1>${p?`<p>${p}</p>`:''}</div>`
const btn=(action,label,id='',cls='')=>`<button type="button" class="${cls}" data-do="${action}" data-id="${esc(id)}">${label}</button>`
const field=(label,html)=>`<label class="field">${label}${html}</label>`
const form=(name,inner,submit,id='')=>`<form data-form="${name}" data-id="${esc(id)}" class="stack">${inner}<p class="formerror" role="alert"></p><button class="primary">${submit}</button></form>`
const check=(s,selected,extra='')=>`<label><input type="checkbox" name="ids" value="${s.id}" ${selected?'checked':''}><span>${esc(s.name)}${extra}</span></label>`
function notice(msg){$('#notice').textContent=msg;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#notice').textContent='',4000)}
function clean(){for(const url of urls)URL.revokeObjectURL(url);urls=[]}
panel.addEventListener('close',()=>{if(!panel.open){clean();body.replaceChildren()}})
function modal(title,html){clean();body.innerHTML=`<h2>${esc(title)}</h2>${html}`;if(!panel.open)panel.showModal();panel.scrollTop=0}
async function request(path,data,photo=false){
  const headers=token?{Authorization:'Bearer '+token}:{}
  if(data)headers['Content-Type']='application/json'
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),data||photo?25000:9500)
  try{
    const r=await fetch(api+path,{headers,method:data?'POST':'GET',body:data?JSON.stringify({week:state.week,...data}):undefined,cache:'no-store',signal:controller.signal})
    if(!r.ok){const j=await r.json().catch(()=>({}));throw Error(j.error||'Не удалось связаться с журналом. Повторите попытку.')}
    return await (photo?r.blob():r.json())
  }catch(error){
    if(error.name==='AbortError'||error instanceof TypeError)throw Error('Нет связи с сервером журнала. Проверьте подключение и повторите попытку.')
    throw error
  }finally{clearTimeout(timer)}
}
async function refresh(){
  const version=++epoch
  let next
  try{next=await request('state')}
  catch(error){if(version===epoch){unreachable=true;connection()}throw error}
  if(version!==epoch)return
  loaded=true;live=true;asOf='';unreachable=false;connection()
  state=next
  if(!state.session && token){token='';sessionStore.removeItem('duty-token')}
  if(tab==='office'&&!staff())tab='map'
  if(tab==='office'){const result=await request('office');if(version!==epoch)return;office=result}
  draw()
}
const ruleLabels={regular:'Выговор',strict:'Строгий выговор',appeal:'Обжалование',reward:'Итоги недели'}
function changeNotice(){
  const area=$('#ruleNotice'),revision=state.rules
  const visible=revision?.version && Number(localStore.getItem('duty-read-rules')||0)<revision.version
  area.hidden=!visible
  if(!visible){area.replaceChildren();return}
  const changes=Object.entries(ruleLabels).filter(([k])=>revision.previous[k]!==revision.current[k])
  area.innerHTML='<div class="rule-update"><div class="update-title"><h2>Правила изменились</h2>'+btn('dismissRules','Понятно')+'</div>'+changes.map(([k,title])=>'<section><h3>'+title+'</h3><div class="comparison"><p><strong>Было</strong>'+esc(revision.previous[k])+'</p><p><strong>Стало</strong>'+esc(revision.current[k])+'</p></div></section>').join('')+'</div>'
}
function editRules(){
  const revision=state.rules
  const fields=Object.entries(ruleLabels).map(([key,title])=>field(title,'<textarea name="'+key+'" maxlength="1500" rows="3" required>'+esc(revision.current[key])+'</textarea>')).join('')
  modal('Редактировать правила',form('rules','<p>Изменения увидят все посетители. Для прежних взысканий сохранится основание на момент выдачи.</p>'+fields+'<p class="muted">Текст об итогах поясняет действующую шкалу наград. Расчёт выполняется по шкале 0, 1–3 и 4 балла или больше.</p><input type="hidden" name="version" value="'+revision.version+'">','Опубликовать изменения'))
}
function evidence(c){
  return c.outcome==='cancel'?'<p class="photo-note">Фотография удалена после отмены взыскания.</p>':'<img class="evidence" data-photo="'+esc(c.id)+'" alt="Фотография к взысканию">'
}
function weekResults(results){
  return `<p>Шоколадок — ${results.filter(s=>s.points<4).length}</p>`+results.map(s=>`<div class="row"><span>${esc(s.name)}</span>${prize(s.points)}</div>`).join('')
}
function draw(){
  changeNotice()
  $('#account').textContent=state.session?roleName(state.session.subject):'Войти'
  $('[data-tab=office]').hidden=!staff()
  document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')})
  if(tab==='map'){
    const here=posts.filter(p=>p.floor===floor),byPost=Object.fromEntries(posts.map(p=>[p.id,state.students.filter(s=>s.post===p.id)]))
    main.innerHTML=head('Карта дежурства',state.closed?'Неделя завершена.':'Выберите пост, чтобы посмотреть назначение.')+`<div class="gridmap"><section class="mapcard"><div class="floorbar"><strong>План школы</strong>${[1,2,3].map(n=>btn('floor',n+' этаж',n,n===floor?'active':'')).join('')}</div><div class="mapview${mapZoom?' enlarged':''}">${mapSvg(floor,Object.fromEntries(posts.map(p=>[p.id,byPost[p.id].length])))}</div><footer class="map-legend"><span><i></i>Свободный пост</span><span><i>2</i>Число дежурных</span>${btn('zoom',mapZoom?'Уместить схему':'Увеличить схему')}</footer></section><aside><h2>Посты этажа <small>${here.filter(p=>byPost[p.id].length).length} из ${here.length} занято</small></h2><div class="postlist">${here.map(p=>`<button class="row" data-do="post" data-id="${p.id}"><span>${p.name}<small class="muted">${byPost[p.id].map(s=>esc(s.name)).join(', ')||'Свободен'}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div></aside></div>`
  }else if(tab==='students'){
    main.innerHTML=head('Ученики',`${state.students.length} в составе недели`)+`<div class="toolbar"><input id="search" type="search" aria-label="Поиск по имени" placeholder="Найти ученика">${chief()&&!state.closed?btn('add','Добавить ученика') : ''}</div><div id="roster"></div>`;roster('')
  }else if(tab==='rules'){
    main.innerHTML=head('Правила дежурства')+'<div class="rulebook">'+Object.entries(ruleLabels).map(([key,title])=>'<section><h2>'+title+'</h2><p>'+esc(state.rules?.current?.[key]||'')+'</p></section>').join('')+'</div>'
  }else if(office){
    const open=office.queue.filter(c=>!c.outcome)
    const panelCaption=(chief()?'Кирилл Зубков, главный дежурный':'Михаил Зацепин, заместитель')+' · Неделя '+(state.weekNumber||1)
    main.innerHTML=head('Кабинет дежурного',panelCaption)+`<div class="stack">
      <h2>Обжалования</h2><p class="muted">${open.length?'Ожидают решения — '+open.length:'Новых обращений нет'}</p>
      ${office.queue.map(c=>btn('review',`${esc(c.name)} <small>${!c.outcome?'На рассмотрении':c.outcome==='cancel'?'Отменено':'Оставлено в силе'}</small>`,c.id,'row')).join('')}
      ${chief()?`${btn('editRules','Редактировать правила')}<details class="case"><summary>Личные коды учеников (${office.codes.length})</summary>${office.codes.map(s=>`<div class="row"><span>${esc(s.name)}</span><code>${esc(s.code)}</code></div>`).join('')}</details>
      ${state.closed?`<article class="case"><h2>Итоги недели</h2>${weekResults(office.result||[])}</article>${btn('startWeek','Начать новую неделю','','primary')}`:`${open.length?'<p class="muted">Перед закрытием рассмотрите или удалите открытые жалобы.</p>':''}${btn('closeweek','Подвести итоги недели')}`}
      ${(office.archive||[]).map(w=>`<details class="case"><summary>Итоги недели ${w.number}</summary>${weekResults(w.result)}</details>`).join('')}`:''}</div>`
  }
}
function roster(query){
  const list=state.students.filter(s=>s.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  $('#roster').innerHTML=list.map(s=>`<button type="button" data-do="details" data-id="${s.id}" class="row"><span>${esc(s.name)}${badge(s)}<small class="muted">${esc(where(s.post))}</small></span><span class="tag">${totals(s.id).map(t=>kind(t.kind)+' × '+t.n).join(', ')||'Без взысканий'}</span></button>`).join('')||'<p>Совпадений нет.</p>'
}
function postPanel(id){
  const p=post(id),members=state.students.filter(s=>s.post===id)
  modal(p.name,`<p class="muted">${p.floor} этаж</p>${members.map(s=>btn('details',esc(s.name),s.id,'row')).join('')||'<p>На этот пост пока никого не назначили.</p>'}${staff()&&!state.closed?btn('assign','Изменить назначение',id,'primary'):''}`)
}
function login(id=''){
  const s=student(id)
  if(s)modal(s.name,form('studentlogin','<p id="pinHelp" class="muted">Введите четыре цифры, которые вам выдал главный дежурный.</p>'+field('Личный код',`<input name="code" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" minlength="4" required autocomplete="off" aria-describedby="pinHelp">`),'Открыть карточку',id))
  else modal('Вход дежурного',form('login',field('Логин','<input name="login" autocomplete="username" required>')+field('Пароль','<input name="password" type="password" autocomplete="current-password" required>'),'Войти')+'<p class="muted">Ученикам — откройте своё имя в разделе «Ученики» и введите личный код.</p>')
}
async function photos(){
  for(const img of body.querySelectorAll('img[data-photo]')){
    try{const blob=await request('photo/'+img.dataset.photo,null,true);if(!img.isConnected)continue;const url=URL.createObjectURL(blob);urls.push(url);img.src=url}
    catch(e){if(img.isConnected)img.alt=e.message}
  }
}
async function details(id){
  const s=student(id);if(!s)return
  if(!staff()&&state.session?.subject!==id){login(id);return}
  const list=await request('details?student='+encodeURIComponent(id))
  modal(s.name,`<p>${esc(where(s.post))}</p><p class="tag">${state.closed?'Расчёт по взысканиям':'Предварительно'} — ${prize(points(id))}</p><div class="actions">${staff()&&!state.closed?btn('issue','Выдать взыскание',id,'primary'):''}${chief()&&!state.closed?btn('edit','Изменить ученика',id):''}</div><h3>Взыскания за неделю</h3>${list.map(c=>`<article class="case"><h3>${kind(c.kind)}</h3><p class="muted">${new Date(c.created).toLocaleString('ru-RU')} · ${esc(where(c.post))} · ${roleName(c.author)}</p><p>${esc(c.rule||rule(c.kind))}</p>${c.note?`<p>${esc(c.note)}</p>`:''}${evidence(c)}${c.appeal?`<p><strong>Обращение</strong> — ${esc(c.appeal)}</p><p>${!c.outcome?'На рассмотрении':(c.outcome==='cancel'?'Взыскание отменено':'Оставлено в силе')+' · '+roleName(c.reviewer)}</p>${c.response?`<p>${esc(c.response)}</p>`:''}`:c.kind===2&&!c.outcome&&!staff()&&!state.closed?btn('appeal','Обжаловать',c.id):c.outcome?'<p>Взыскание '+(c.outcome==='cancel'?'отменено.':'оставлено в силе.')+'</p>':''}${chief()?btn('deleteCase','Удалить взыскание',c.id):''}</article>`).join('')||'<p class="muted">Взысканий за эту неделю нет.</p>'}`)
  void photos()
}
async function action(a,id){
  if(a==='dismissRules'){localStore.setItem('duty-read-rules',String(state.rules.version));changeNotice()}
  if(a==='editRules'&&chief())editRules()
  if(a==='zoom'){
    const view=$('.mapview'),expanded=view.classList.toggle('enlarged'),toggle=$('[data-do=zoom]')
    mapZoom=expanded
    toggle.textContent=expanded?'Уместить схему':'Увеличить схему'
    toggle.setAttribute('aria-pressed',String(expanded))
  }
  if(a==='floor'){floor=Number(id);draw()}
  if(a==='post')postPanel(id)
  if(a==='details')await details(id)
  if(a==='deleteCase')modal('Удалить взыскание?',form('delete-case','<p>Запись, её фото и связанная жалоба будут удалены. Итоги ученика пересчитаются.</p>','Удалить взыскание',id))
  if(a==='deleteAppeal')modal('Удалить жалобу?',form('delete-appeal','<p>Жалоба и её текст исчезнут. Принятое решение по взысканию сохранит силу.</p>','Удалить жалобу',id))
  if(a==='startWeek')modal('Начать новую неделю?',form('start-week','<p>Назначения на посты начнутся с чистого списка. Состав, коды и правила будут доступны в новой неделе. Прошлая ведомость попадёт в архив.</p>','Начать новую неделю'))
  if(a==='assign')modal(post(id).name,form('assign',`<p>Выберите дежурных. Если у ученика уже есть пост, он перейдёт сюда.</p>${state.students.map(s=>check(s,s.post===id,s.post&&s.post!==id?` <small class="muted">(${esc(where(s.post))})</small>`:'')).join('')}`,'Сохранить назначение',id))
  if(a==='add'||a==='edit')modal(a==='add'?'Добавить ученика':'Изменить ученика',form(a,field('Фамилия и имя',`<input name="name" maxlength="100" required value="${esc(student(id)?.name)}">`),'Сохранить',id)+(a==='edit'?btn('archive','Убрать из состава',id):''))
  if(a==='archive')modal('Убрать из состава?',form('archive',`<p>${esc(student(id).name)} исчезнет из текущего списка. История взысканий сохранится.</p>`,'Убрать ученика',id))
  if(a==='issue')modal('Выдать взыскание',form('issue',`<p>${esc(student(id).name)} · ${esc(where(student(id).post))}</p><input type="hidden" name="key" value="${crypto.randomUUID()}">`+field('Основание','<select name="kind"><option value="1">Выговор</option><option value="2">Строгий выговор</option></select>')+field('Что произошло (по желанию)','<textarea name="note" maxlength="1500"></textarea>')+field('Фотография','<input name="photo" type="file" accept="image/*" required>'),'Сохранить взыскание',id))
  if(a==='appeal')modal('Обжаловать строгий выговор',form('appeal',field('Причина обжалования','<textarea name="reason" required maxlength="1500"></textarea>'),'Отправить обращение',id))
  if(a==='review'){
    const c=office.queue.find(q=>q.id===id)
    modal('Рассмотрение обращения',`<p><strong>${esc(c.name)}</strong></p><p>${kind(c.kind)} · ${new Date(c.created).toLocaleDateString('ru-RU')} · ${esc(where(c.post))}</p><p>${esc(c.rule||rule(c.kind))} ${esc(c.note)}</p>${evidence(c)}<h3>Причина обжалования</h3><p>${esc(c.appeal)}</p>`+(c.outcome?`<p>${c.outcome==='cancel'?'Отменено':'Оставлено в силе'} · ${roleName(c.reviewer)}</p><p>${esc(c.response)}</p>`:form('review',field('Решение','<select name="outcome"><option value="keep">Оставить в силе</option><option value="cancel">Отменить взыскание</option></select>')+field('Пояснение ученику','<textarea name="reason" maxlength="1500" required></textarea>'),'Сохранить решение',id))+(chief()?btn('deleteAppeal','Удалить жалобу',id):''))
    void photos()
  }
  if(a==='closeweek'&&office?.queue.some(c=>!c.outcome)){notice('Сначала рассмотрите или удалите открытые жалобы.');return}
  if(a==='closeweek')modal('Закрыть неделю',form('closeweek','<p>Отметьте учеников, которые отработали неделю. После закрытия ведомость будет зафиксирована.</p>'+state.students.map(s=>check(s,!!s.post)).join(''),'Подтвердить состав и закрыть неделю'))
  if(a==='password')modal('Сменить пароль',form('password',field('Текущий пароль','<input type="password" name="old" autocomplete="current-password" required>')+field('Новый пароль','<input type="password" minlength="8" maxlength="160" name="password" autocomplete="new-password" required>'),'Сохранить пароль'))
  if(a==='logout'){await request('logout',{});sessionStore.removeItem('duty-token');token='';panel.close();await refresh()}
  if(a==='retry')await refresh()
}
async function jpeg(file){
  if(!file?.size)throw Error('Прикрепите фотографию.')
  const url=URL.createObjectURL(file),img=new Image()
  try{
    img.src=url;await img.decode();const k=Math.min(1,1400/Math.max(img.width,img.height))
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*k));canvas.height=Math.max(1,Math.round(img.height*k));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',.72).split(',')[1]
  }catch{throw Error('Не удалось прочитать снимок. Выберите JPEG или PNG.')}finally{URL.revokeObjectURL(url)}
}
body.addEventListener('submit',async e=>{
  const f=e.target;if(!f.dataset.form)return;e.preventDefault()
  const button=f.querySelector('button[type=submit],button.primary');if(button.disabled)return
  button.disabled=true;const err=f.querySelector('.formerror');err.textContent=''
  const d=new FormData(f),v=Object.fromEntries(d),id=f.dataset.id,type=f.dataset.form
  try{
    if(type==='login'||type==='studentlogin'){const result=await request('login',type==='login'?v:{student:id,code:v.code});token=result.token;sessionStore.setItem('duty-token',token);if(type==='login')tab='office'}
    if(type==='rules')await request('rules',{version:Number(v.version),current:Object.fromEntries(Object.keys(ruleLabels).map(k=>[k,v[k]]))})
    if(type==='assign')await request('assign',{post:id,ids:d.getAll('ids')})
    if(['add','edit','archive'].includes(type))await request('student',{action:type==='edit'?'rename':type,id,name:v.name})
    if(type==='issue')await request('issue',{id:v.key,student:id,kind:Number(v.kind),note:v.note,photo:await jpeg(v.photo)})
    if(type==='appeal'||type==='review')await request(type,{...v,id})
    if(type==='closeweek')await request('close',{ids:d.getAll('ids')})
    if(type==='start-week'||type==='delete-appeal')await request(type,{id})
    let caseStudent
    if(type==='delete-case')caseStudent=(await request(type,{id})).student
    if(type==='password')await request(type,v)
    panel.close();await refresh()
    if(type==='studentlogin'||type==='issue')await details(id)
    if(type==='appeal')await details(state.session.subject)
    if(caseStudent)await details(caseStudent)
    if(type==='assign')postPanel(id)
    if(!['login','studentlogin'].includes(type))notice('Сохранено')
  }catch(ex){if(f.isConnected)err.textContent=ex.message;else notice(ex.message)}finally{button.disabled=false}
})
async function navigate(next){tab=next;if(next==='office'){await refresh()}else if(loaded||next==='map'){draw()}else{main.innerHTML=head(next==='rules'?'Правила дежурства':'Ученики','Загружаем данные…')}}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-do],[data-tab],[data-post],#account')
  if(!t)return
  try{
    if(t.id==='account'){
      if(!state.session)login()
      else modal(staff()?roleName(state.session.subject):student(state.session.subject)?.name||'Ученик',`<div class="stack">${staff()?btn('password','Сменить пароль'):btn('details','Моя карточка',state.session.subject)}${btn('logout','Выйти')}</div>`)
    }else if(t.dataset.tab)await navigate(t.dataset.tab)
    else if(t.dataset.post)postPanel(t.dataset.post)
    else await action(t.dataset.do,t.dataset.id)
  }catch(ex){notice(ex.message)}
})
document.addEventListener('keydown',e=>{const p=e.target.closest('g[data-post]');if(p&&[' ','Enter'].includes(e.key)){e.preventDefault();postPanel(p.dataset.post)}})
document.addEventListener('input',e=>{if(e.target.id==='search')roster(e.target.value)})
async function first(){
  const backup=async()=>{
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),8000)
    try{
      const r=await fetch('./public-state.json',{cache:'no-store',signal:controller.signal})
      if(!r.ok)throw Error('Копия пока недоступна.')
      const copy=await r.json()
      if(live || !Array.isArray(copy.students) || !copy.rules?.current || !copy.asOf)return
      asOf=copy.asOf;loaded=true;state={...copy,session:null};draw();connection()
    }finally{clearTimeout(timer)}
  }
  const results=await Promise.allSettled([refresh(),backup()])
  if(!loaded && results[0].status==='rejected'){
    if(tab==='map')draw()
    else main.innerHTML=head('Журнал дежурства','Не удалось загрузить данные.')
    connection()
  }
}
void first()
setInterval(()=>{if(!document.hidden&&!panel.open&&!$('details[open]')&&!$('#search')?.value)refresh().catch(e=>notice(e.message))},30000)
