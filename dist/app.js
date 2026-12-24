import {icon as i} from './icons.js'
import {translator} from './locale.js'
import {openJournal, preparePhoto, groupAreas} from './journal.js'

const $=s=>document.querySelector(s)
const main=$('#main'), modal=$('#modal'), topbar=$('#top')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const pref=(key,value)=>{
  try {
    if (value===undefined) return localStorage.getItem('dt.'+key)
    localStorage.setItem('dt.'+key,value)
  } catch { return null }
}
const languages={en:'English',hi:'हिन्दी',mr:'मराठी'}
let lang=Object.keys(languages).includes(pref('lang'))?pref('lang'):'en'
let t=translator(lang), page='journal', records=[], groups=[], database, sample=false, hidden=pref('hide')==='yes'
let view='grid', sort='recent', current=0, earlier=1, later=0, mode='side', reportIndex=-1, include=true, timer
const dateOf=(offset=0)=>{
  const d=new Date()
  d.setDate(d.getDate()-offset)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const date=d=>new Date(d+'T12:00:00').toLocaleDateString(lang+'-IN',{day:'numeric',month:'short',year:'numeric'})
const types=['itch','dry','pain','bleed','change']
const demo=()=>['arm','cheek','hand'].flatMap((area,a)=>[0,1].map(n=>({
  id:'s'+(a*2+n),created:a*2+n, name:t(area),date:dateOf([1,4,8][a]+(1-n)*21),
  image:'assets/example-'+(a*2+n)+'.webp',tags:a===1&&n===0?['dry']:[],notes:t(n?'later':'initial')
})))
const button=(act,label,ico='',cls='btn',attr='')=>`<button type="button" data-do="${act}" class="${cls}" ${attr}>${ico?i(ico):''}${label}</button>`
const mini=(act,ico,label,sel=false)=>button(act,'',ico,'mini'+(sel?' on':''),`title="${label}" aria-label="${label}"`)
const options=(list,selected)=>list.map(([key,value])=>`<option value="${key}" ${selected==key?'selected':''}>${esc(value)}</option>`).join('')
const select=(id,opts,value,label,ico='')=>`<div class="select">${ico?i(ico):''}<select id="${id}" aria-label="${label}">${options(opts,value)}</select>${i('down',16)}</div>`
const areas=()=>groups.map((list,k)=>[k,list[0].name])
const badge=()=>sample?button('demo',t('demo'),'info','badge'):''
const extra=e=>`${e.tags.length?`<div class="tags">${e.tags.map(tag=>`<span>${t(tag)}</span>`).join('')}</div>`:''}${e.notes?`<p class="memo">${esc(e.notes)}</p>`:''}`
const notice=()=>`<p class="notice">${i('info',18)}${t('note')}</p>`
const count=g=>g.length+' '+t(g.length===1?'photo':'photos')
function toast(message) {
  clearTimeout(timer)
  $('#toast').textContent=message
  timer=setTimeout(()=>$('#toast').textContent='',3200)
}
function dialog(title,content,cls='') {
  modal.className=cls
  modal.innerHTML=`<div class="dialogTop"><h2 id="dialog-title">${title}</h2>${mini('close','close',t('close'))}</div>${content}`
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
function render() {
  document.documentElement.lang=lang
  document.title='DermaTrace AI · '+t(page==='detail'?'timeline':page)
  sample=records.length===0 && !hidden
  groups=groupAreas(sample?demo():records)
  if(sort==='az') groups.sort((a,b)=>a[0].name.localeCompare(b[0].name,lang))
  if(!groups[current]) current=0
  if(!groups[reportIndex]) reportIndex=-1
  topbar.innerHTML=`<button class="brand" data-do="journal"><img src="assets/mark.svg" alt="">DermaTrace<span>AI</span></button>
  <nav>${['journal','compare','reports'].map(p=>button(p,t(p),p,'navItem',(page==='detail'?'journal':page)===p?'aria-current="page"':'')).join('')}</nav>
  <div class="utilities">${select('language',Object.entries(languages),lang,t('lang'),'globe')}<span class="divider"></span>${mini('privacy','shield',t('privacy'))}</div>`
  $('#foot').innerHTML=notice()+button('privacy',t('local'),'lock','quiet')
  if(page==='detail'&&!groups.length) page='journal'
  main.innerHTML=(database?'':`<p class="warning">${t('noStorage')}</p>`)+({journal,detail,compare,reports}[page]())
}
function go(to,index) {
  if (modal.open) modal.close()
  if(index!==undefined) current=Number(index)
  if(to==='compare') { later=0; earlier=(groups[current]?.length||1)-1; mode='side' }
  if(to==='reports') reportIndex=index===undefined?-1:current
  page=to
  render()
  window.scrollTo(0,0)
  main.focus({preventScroll:true})
}
const empty=()=>`<section class="empty">${i('camera',36)}<p>${t('start')}</p><div class="row">${button('add',t('add'),'plus','btn primary')}

${button('show',t('show'))}</div></section>`
function journal() {
  return `<section class="hero"><div><h1>${t('home')}</h1><p>${t('intro')}</p>
    <div class="row">${button('add',t('add'),'plus','btn primary')}${button('tips',t('tips'),'camera','btn soft')}</div></div></section>
  <div class="toolbar"><div class="row"><h2>${t('areas')}</h2>${badge()}</div>
  ${groups.length?`<div class="tools">${select('sort',[['recent',t('recent')],['az',t('az')]],sort,t('sort'),'sort')}
  <div class="seg">${['grid','list'].map(v=>mini(v,v,t(v),view===v)).join('')}</div></div>`:''}</div>
  ${groups.length?`<section class="cards ${view}">${groups.map((g,k)=>`<article class="card">
    <button class="openCard" data-do="detail:${k}" aria-label="${esc(g[0].name)} · ${t('timeline')}">
    <div class="thumb"><img src="${g[0].image}" alt=""><span>${i('images',16)}${count(g)}</span></div>
    <div class="caption"><h3>${esc(g[0].name)}</h3><div>${i('calendar',16)}${date(g[0].date)}<span class="listCount"> · ${count(g)}</span></div></div></button>
    ${g.length>1?mini('compare:'+k,'compare',t('compare')+' · '+esc(g[0].name)):mini('add:'+k,'plus',t('add')+' · '+esc(g[0].name))}</article>`).join('')}</section>`:empty()}`
}
function heading(title,sub='',actions='') {
  return `<div class="heading"><div><div class="row"><h1>${title}</h1>${badge()}</div>${sub?`<p>${sub}</p>`:''}</div><div class="row">${actions}</div></div>`
}
function detail() {
  const g=groups[current]
  return `<div class="crumb">${button('journal',t('journal'),'journal','quiet')} / ${t('timeline')}</div>
    ${heading(esc(g[0].name),count(g),button('compare:'+current,t('compare'),'compare')+button('reports:'+current,t('report'),'reports')+button('add:'+(sample?'':current),t('add'),'plus','btn primary'))}
    ${sample?`<p class="hint">${t('dataInfo')}</p>`:''}
    <section class="timeline">${g.map((e,k)=>`<article>
    <button class="picture" data-do="enlarge:${k}" aria-label="${t('bigger')}"><img src="${e.image}" alt="${esc(e.name)}"><span>${i('expand')}</span></button>
    <div><h3>${date(e.date)}</h3>${extra(e)}${sample?'':`<div class="row">${button('edit:'+k,t('edit'),'','link')}

${button('delete:'+k,t('remove'),'','link danger')}</div>`}</div></article>`).join('')}</section>`
}
function compare() {
  let html=heading(t('compareTitle'),t('compareText'))
  if(!groups.length) return html+empty()
  const g=groups[current]
  const picker=select('area',areas(),current,t('area'))
  if(g.length<2) return html+picker+`<section class="empty"><p>${t('needTwo')}</p>${button('add:'+current,t('add'),'plus','btn primary')}</section>`
  if(earlier>=g.length||earlier<=later) {earlier=g.length-1;later=0}
  const chooser=(side,pos)=>{
    const choices=g.map((e,k)=>[k,date(e.date)+(g.filter(x=>x.date===e.date).length>1?' · #'+(g.length-k):'')])
      .filter(([k])=>side==='first'?k>later:k<earlier)
    return `<div class="pick"><strong>${t(side)}</strong>${select(side,choices,pos,t(side))}</div>`
  }
  return html+`<div class="compareBar">${picker}<div class="seg">${['side','overlay'].map(m=>button(m,t(m),'','pill'+(m===mode?' on':''))).join('')}</div></div>
  <div class="paired">${chooser('first',earlier)}${chooser('last',later)}</div>
  ${mode==='side'?`<div class="paired shots">${[earlier,later].map(k=>`<button class="picture" data-do="enlarge:${k}" aria-label="${t('bigger')}"><img src="${g[k].image}" alt="${date(g[k].date)}"><span>${i('expand')}</span></button>`).join('')}</div>`:
    `<div class="overlay"><img alt="${t('last')}" src="${g[later].image}"><img class="before" alt="${t('first')}" src="${g[earlier].image}"><b></b><input type="range" aria-label="${t('overlay')}" id="scrub" value="50" min="0" max="100"></div>`}
  <div class="paired summaries">${[earlier,later].map(k=>`<div>${extra(g[k])}</div>`).join('')}</div>
  <div class="row">${button('detail:'+current,t('timeline'),'journal')}${button('reports:'+current,t('report'),'reports')}</div>`
}
function reports() {
  let html=heading(t('report'),t('reportIntro'),groups.length?button('print',t('print'),'print','btn primary'):'')
  if(!groups.length) return html+empty()
  const chosen=reportIndex===-1?groups:[groups[reportIndex]]
  return html+`<div class="compareBar">${select('reportArea',[[-1,t('all')],...areas()],reportIndex,t('area'))}
  <label class="check"><input type="checkbox" id="include" ${include?'checked':''}>${t('include')}</label></div>
  <section class="paper"><h2>DermaTrace AI · ${t('report')}</h2>
  <p>${t('prepared')} · ${date(dateOf())}</p>${sample?`<strong>${t('demo')} · ${t('dataInfo')}</strong>`:''}
  ${chosen.map(g=>`<section><h3>${esc(g[0].name)}</h3>
    ${[...g].reverse().map(e=>`<article>${include?`<img src="${e.image}" alt="${esc(e.name)}">`:''}<div><strong>${date(e.date)}</strong>${extra(e)}</div></article>`).join('')}</section>`).join('')}
  ${notice()}</section>`
}

function openEntry(index,existing) {
  if (!database) return dialog(t('privacy'),`<p>${t('noStorage')}</p>`)
  const selected=sample||index==null||index===''?-1:+index
  let image=existing?.image, revision=0
  dialog(t(existing?'edit':'add'),`<form id="entry">
    <div class="upload">
      <img id="preview" alt="${t('photo')}" ${image?`src="${image}"`:'hidden'}>
      <div class="row">${button('choose',t('choose'),'images')}

      ${button('take',t('take'),'camera','btn cameraChoice')}</div>
      <input type="file" accept="image/jpeg,image/png,image/webp" id="file" hidden>
      <input type="file" accept="image/*" capture="environment" id="camera" hidden>
      <small id="quality" aria-live="polite">${t(image?'review':'format')}</small>
    </div>
    <div class="fields"><div><label for="${records.length?'existing':'name'}">${t('area')}</label>
      ${records.length?select('existing',[[-1,t('newArea')],...areas()],selected,t('area')):''}
      <input name="name" id="name" maxlength="50" placeholder="${t('example')}" aria-label="${t('name')}" value="${esc(existing?.name||'')}" autocomplete="off">
      </div><div><label for="date">${t('date')}</label><input id="date" type="date" required min="1900-01-01" max="${dateOf()}" value="${existing?.date||dateOf()}"></div></div>
    <fieldset><legend>${t('symptoms')}</legend><div class="chips">
      ${types.map(key=>`<label><input type="checkbox" name="tag" value="${key}" ${existing?.tags.includes(key)?'checked':''}><span>${t(key)}</span></label>`).join('')}
    </div></fieldset>
    <div><label for="notes">${t('notes')} <small>· ${t('optional')}</small></label>
    <textarea rows="2" id="notes" placeholder="${t('placeholder')}" maxlength="1200">${esc(existing?.notes||'')}</textarea></div>
    <small class="storage">${i('lock',16)}${t('local')}</small>
    ${notice()}<p id="error" role="alert"></p>
    <div class="actions">${button('close',t('cancel'))}<button class="btn primary" type="submit">${t('save')}</button></div>
  </form>`,'editor')
  const form=$('#entry'), preview=$('#preview'), save=form.querySelector('[type="submit"]'), msg=$('#error')
  const areaPicker=$('#existing'), name=$('#name')
  function toggle() {
    name.hidden=!!areaPicker && areaPicker.value!=='-1'
    name.required=!name.hidden
  }
  toggle()
  if(areaPicker) areaPicker.onchange=toggle
  for(const input of form.querySelectorAll('[type=file]')) input.onchange=async()=>{
    const file=input.files[0]
    if(!file) return
    const ticket=++revision
    save.disabled=true
    msg.textContent=''
    const quality=$('#quality')
    try {
      const result=await preparePhoto(file)
      if(ticket!==revision) return
      image=result.image
      preview.src=image
      preview.hidden=false
      quality.textContent=t(result.tip)
    } catch {
      if(ticket===revision) msg.textContent=t('invalid')
    } finally {
      input.value=''
      if(ticket===revision) save.disabled=false
    }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(save.disabled) return
    if(!image) { msg.textContent=t('choose'); return }
    const area=name.hidden?groups[+areaPicker.value][0].name:name.value.trim()
    if(!area) { name.value=''; name.reportValidity(); return }
    save.disabled=true
    try {
      const record={id:existing?.id||crypto.randomUUID(),created:existing?.created||Date.now(),name:area,
        date:$('#date').value,image,notes:$('#notes').value.trim(),tags:new FormData(form).getAll('tag')}
      await database('put',record)
      records=await database('getAll')
      hidden=true; pref('hide','yes')
      go('journal',0)
      toast(t('saved'))
    } catch { msg.textContent=t('saveFail'); save.disabled=false }
  }
}
document.addEventListener('click',async event=>{
  const btn=event.target.closest('[data-do]')
  if(!btn) return
  const [action,n]=btn.dataset.do.split(':')
  const e=groups[current]?.[n]
  switch(action) {
    case 'journal': case 'compare': case 'reports': case 'detail': return go(action,n)
    case 'close': return modal.close()
    case 'privacy': return dialog(t('privacy'),`<p>${t('localInfo')}</p><p>${t('clearInfo')}</p>${notice()}`)
    case 'tips': return dialog(t('tips'),['sun','focus','camera'].map((ico,k)=>`<p class="tip">${i(ico,24)}${t('guide'+(k+1))}</p>`).join('')+button('add',t('add'),'plus','btn primary'))
    case 'demo':return dialog(t('demo'),`<p>${t('dataInfo')}</p><div class="row">${button('hide',t('hide'))}${button('add',t('add'),'plus','btn primary')}</div>`)
    case 'show':case 'hide':hidden=action==='hide'; pref('hide',hidden?'yes':'no');return go('journal',0)
    case 'choose':return $('#file').click()
    case 'take':return $('#camera').click()
    case 'add':return openEntry(n)
    case 'edit':if(!sample) openEntry(current,e);return
    case 'enlarge':return dialog(date(e.date),`<img class="full" src="${e.image}" alt="${esc(e.name)}">`,'large')
    case 'delete':return dialog(t('remove'),`<p>${t('confirm')}</p><p>${esc(e.name)} · ${date(e.date)}</p><div class="actions">${button('close',t('cancel'))}${button('erase:'+n,t('remove'),'','btn primary')}</div><p id="error" role="alert"></p>`)
    case 'erase':
      if(sample || !e) return
      try {
        btn.disabled=true
        await database('delete',e.id)
        records=await database('getAll')
        go('journal',0);toast(t('removed'))
      } catch { $('#error').textContent=t('saveFail');btn.disabled=false }
      return
    case 'grid':case 'list':view=action;break
    case 'side':case 'overlay':mode=action;break
    case 'print':
      await Promise.all([...main.querySelectorAll('.paper img')].map(img=>img.decode().catch(()=>null)))
      return window.print()
    default:return
  }
  render()
})
document.addEventListener('change',({target:el})=>{
  switch(el.id) {
    case 'language': {
      const id=groups[current]?.[0].id
      const report=groups[reportIndex]?.[0].id
      lang=el.value;pref('lang',lang);t=translator(lang);render()
      current=Math.max(0,groups.findIndex(g=>g[0].id===id))
      reportIndex=groups.findIndex(g=>g[0].id===report)
      break
    }
    case 'sort':sort=el.value;current=0;break
    case 'area':current=+el.value;earlier=groups[current].length-1;later=0;break
    case 'first':earlier=+el.value;break
    case 'last':later=+el.value;break
    case 'reportArea':reportIndex=+el.value;break
    case 'include':include=el.checked;break
    default:return
  }
  render()
  document.getElementById(el.id)?.focus({preventScroll:true})
})
document.addEventListener('input',({target})=>{
  if(target.id==='scrub') target.parentElement.style.setProperty('--split',target.value+'%')
})
modal.addEventListener('close',()=>{if(!modal.open) modal.replaceChildren()})
try {
  database=await openJournal()
  records=await database('getAll')
} catch { database=null }
render()

