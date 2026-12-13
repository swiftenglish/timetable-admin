globalThis.SWIFT_CONNECTED=true;
'use strict';
const E=SwiftTimetable,$=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x)),DAYS=['MON','TUE','WED','THU','FRI'],KEY='swift-timetable-manager-v1',uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),iso=d=>d.toISOString().slice(0,10),addDays=(d,n)=>{let x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return iso(x)},monday=d=>addDays(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7)),time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),parseTime=s=>{let [h,m]=s.split(':').map(Number);return h*60+m},hours=n=>n==null?'—':(n/60).toLocaleString(lang==='es'?'es-ES':'en-GB',{maximumFractionDigits:2});
const strings={title:'Gestor de horarios',local:'Horario local',undo:'Deshacer',redo:'Rehacer',duplicate:'Copiar a la próxima semana',prepareWeek:'Preparar próxima semana',findClass:'Buscar clase',searchLabel:'Código de clase o profesor',findAvailability:'Comprobar disponibilidad',importTimetable:'Importar horario',sourceWeek:'Elegir semana de origen',attention:'Necesita revisión',manage:'Gestionar',additional:'Opciones adicionales',lessonLocation:'Ubicación',chooseLocation:'Elegir ubicación',cancelledStatus:'Clase cancelada',unresolvedStatus:'Clase pendiente de confirmar',add:'+ Clase',grid:'Horario',hours:'Horas docentes',review:'Revisar importación',settings:'Configuración',files:'Copias y exportaciones',publish:'Guardar copia privada',publishedView:'Ver publicado',hint:'Clic para editar · arrastrar para mover · arrastrar espacio libre para añadir',footer:'12 aulas · clases externas y online · intervalos de 30 min · Madrid',delete:'Eliminar',cancel:'Cancelar',save:'Guardar',allDays:'Toda la semana',allTeachers:'Todos los profesores',room:'Aula',offsite:'Externo',online:'Online',unresolved:'Sin asignar',teacher:'Profesor',scheduled:'Programada',cancelled:'Cancelada',group:'Grupo',individual:'Individual',activity:'Actividad',unknown:'Sin clasificar',label:'Clase / código',date:'Fecha',start:'Inicio',end:'Fin',delivery:'Modalidad',location:'Lugar externo',status:'Estado',notes:'Notas',type:'Tipo',onsite:'Presencial',new:'Nueva clase',edit:'Editar clase',draft:'BORRADOR LOCAL',demo:'DATOS DE EJEMPLO',published:'PUBLICADO LOCAL',noPublished:'No hay versión publicada',demoNotice:'Datos ficticios para probar la aplicación. No es el horario oficial.',draftNotice:'Los cambios se guardan en este navegador; no se envían a profesores.',publishedNotice:'Copia publicada localmente, de solo lectura.',workload:'Horas asignadas',contract:'Contrato',variance:'Diferencia',issues:'Comprobaciones',noIssues:'Sin incidencias detectadas',saved:'Guardado local',unsaved:'No se pudo guardar localmente',lessons:'clases',reviewNeeded:'Revisión pendiente',noImport:'No hay importaciones en esta semana.',reason:'Motivo de resolución',resolve:'Resolver',exclude:'Excluir',restore:'Restaurar',approve:'Revisar clase',exportCSV:'Exportar CSV (Google Sheets)',exportJSON:'Copia de seguridad JSON',importJSON:'Importar JSON',close:'Cerrar',copy:'Copiar clase',paste:'Pegar aquí',cancelLesson:'Cancelar clase',editDraft:'Editar borrador',blocked:'No se puede publicar: revise las incidencias.',day:'Día',holiday:'Festivo',holidayReason:'Motivo de excepción festiva',contracts:'Horas semanales contratadas',teachers:'Profesores',sites:'Lugares externos',name:'Nombre',colour:'Color',newTeacher:'Añadir profesor',newSite:'Añadir lugar',compact:'Compacto',normal:'Estándar',wide:'Amplio'};
let lang='en';const tr=(k,f)=>lang==='es'?(strings[k]||f||k):(f||k); const teacherSeed=[];
function blankWeek(){return {lessons:[],holidays:[],overrides:{},importResult:null,dispositions:{},reviewResolutions:{},published:null,demo:false}}
function demoState(){return {schema:1,week:'2026-12-07',lang:'en',teachers:[],sites:[],weeks:{}}}
const connectedMode=globalThis.SWIFT_CONNECTED===true;let livePalette=null,paletteError=null;const currentColourRule=c=>connectedMode&&livePalette===null?null:E.colourRule(c.sourceColour,c,connectedMode?livePalette:null);let state;try{if(connectedMode){state={schema:1,week:'2026-12-07',lang:'en',teachers:[],sites:[],weeks:{}};}else{state=JSON.parse(localStorage.getItem(KEY));if(!state||state.schema!==1||!state.weeks||!Array.isArray(state.teachers))state=demoState()}}catch{state=demoState()}lang=state.lang||'en';let activeTab='grid',dayFilter='all',teacherFilter='all',zoom='compact',hoursVisible=false,reviewFilter='pending',published=false,selection=null,clipboard=null,undo=[],redo=[],editorId=null,editorSource=null,storageOK=true;const current=()=>state.weeks[state.week]||(state.weeks[state.week]=blankWeek()), teacher=id=>(published?current().published?.teachers||state.teachers:state.teachers).find(t=>t.id===id),site=id=>(published?current().published?.sites||state.sites:state.sites).find(t=>t.id===id),shown=()=>published?(current().published?.lessons||[]):current().lessons;
function persist(){if(connectedMode)return;try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true}catch{storageOK=false} }
function change(fn){undo.push(JSON.stringify(state));if(undo.length>50)undo.shift();redo=[];fn();persist();render()}
function stepHistory(back){let from=back?undo:redo,to=back?redo:undo;if(!from.length)return;to.push(JSON.stringify(state));state=JSON.parse(from.pop());lang=state.lang||'en';resetSheetSelection();published=false;persist();render()}
function firstTeachingDay(w=current()){const index=DAYS.findIndex((_,i)=>!(w.holidays||[]).includes(addDays(state.week,i))&&!(w.importResult?.holidays||[]).includes(addDays(state.week,i)));return index<0?'all':String(index)}
function go(w){if(!E.validDate(w))return;state.week=monday(w);current();published=false;resetSheetSelection();if(dayFilter!=='all')dayFilter=firstTeachingDay();persist();render()}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,3500)}
function settings(w=current()){return {holidays:w.holidays||[],overrides:w.overrides||{},knownTeacherIds:state.teachers.map(t=>t.id),knownOffsiteLocationIds:state.sites.map(s=>s.id),contracts:Object.fromEntries(state.teachers.filter(t=>Number.isInteger(t.contract)).map(t=>[t.id,{[state.week]:t.contract}]))}}
function validation(){let w=current();return w.importResult?E.validateImport(w.importResult,w.lessons,{...settings(),dispositions:w.dispositions,reviewResolutions:w.reviewResolutions}):E.validate(w.lessons,settings())}
// Migration triage: source evidence and the existing publication gate stay intact.
function reviewCounts(v,w=current()){
  const pending=w.importResult?.candidates.filter(c=>!w.dispositions[c.id]&&!E.greenPendingCandidate(c,w.lessons,w.dispositions)).length||0;
  const sourceOnly=w.importResult?.review.filter(r=>!E.annotationReviewCode(r.code)&&!E.sourceStatusAdvisory(r,w.importResult,w.lessons,w.dispositions)&&!r.candidateId&&!w.reviewResolutions[r.id]?.reason).length||0;
  const linked=w.importResult?.review.filter(r=>!E.annotationReviewCode(r.code)&&!E.sourceStatusAdvisory(r,w.importResult,w.lessons,w.dispositions)&&r.candidateId&&!w.reviewResolutions[r.id]?.reason).length||0;
  const reviewCodes=new Set(['UNAPPROVED_OR_UNRESOLVED','UNRECONCILED_CANDIDATE','UNRESOLVED_SOURCE_REVIEW']);
  const errors=v.issues.filter(i=>i.severity==='error'&&!reviewCodes.has(i.code)).length;
  return {pending,sourceOnly,linked,errors,warnings:v.issues.filter(i=>i.severity==='warning').length,blocking:v.issues.filter(i=>i.severity==='error').length};
}
function bulkExclusionCandidates(w,kind,date){
  if(!w.importResult)return [];
  if(kind==='holiday'&&(!w.holidays.includes(date)||!w.importResult.holidays?.includes(date)))return [];
  if(!['holiday','blank'].includes(kind))return [];
  return w.importResult.candidates.filter(c=>{
    if(w.dispositions[c.id])return false;
    if(kind==='holiday'&&c.date!==date)return false;
    if(kind==='blank'&&(String(c.label||'').trim()||!c.flags?.includes('BLANK_BLOCK')))return false;
    if(kind==='blank'&&(E.colourRule(c.sourceColour,c)?.type!=='Artifact'||(c.source?.cells||[]).some(x=>String(x.text||'').trim()||String(x.note||'').trim()||String(x.formula||'').trim())))return false;
    const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);
    // Never bulk-remove an approved, relocated, or already reviewed lesson.
    return linked.length===1&&linked[0].status==='unresolved'&&!linked[0].approved&&linked[0].date===c.date&&linked[0].startMinutes===c.startMinutes&&linked[0].endMinutes===c.endMinutes&&(linked[0].delivery??null)===(c.delivery??null)&&(linked[0].roomId??null)===(c.roomId??null)&&(linked[0].offsiteLocationId??null)===(c.offsiteLocationId??null);
  });
}
function bulkExclude(kind,date){
  if(published)return false;
  const w=current(),eligible=bulkExclusionCandidates(w,kind,date);
  if(!eligible.length){toast('No eligible pending candidates.');return false;}
  const description=kind==='holiday'?`confirmed non-teaching day ${date}`:'confirmed blank source blocks (not lessons)';
  if(!confirm(`Exclude ${eligible.length} pending candidates for ${description}? Source evidence is retained. Already approved or moved lessons and unrelated source issues remain untouched.`))return false;
  const reason=prompt('Record the review reason',kind==='holiday'?`Academy confirmed closed for teaching on ${date}.`:'Reviewed against source: blank formatting, not a lesson.');
  if(!reason?.trim())return false;
  const ids=new Set(eligible.map(c=>c.id)),why=reason.trim();
  change(()=>{
    w.lessons=w.lessons.filter(l=>!ids.has(l.sourceCandidateId));
    for(const c of eligible)w.dispositions[c.id]={action:'excluded',reason:why};
    for(const r of w.importResult.review)if(ids.has(r.candidateId)&&!w.reviewResolutions[r.id]?.reason)w.reviewResolutions[r.id]={reason:why};
  });
  toast(`${eligible.length} candidates excluded. Shared changes will autosave when connected.`);return true;
}
// Only reconcile untouched pending records; immutable import evidence stays intact.
function colourAssignments(w){
  if(!w.importResult)return [];
  return w.importResult.candidates.flatMap(c=>{
    if(w.dispositions[c.id]||w.holidays.includes(c.date)||!String(c.label||'').trim())return [];
    const rule=currentColourRule(c);if(!rule||!['Assigned','Activity'].includes(rule.type))return [];
    const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);if(linked.length!==1)return [];
    const l=linked[0];if(l.approved||l.status!=='unresolved'||l.date!==c.date||l.label!==c.label||l.type!==c.type||l.startMinutes!==c.startMinutes||l.endMinutes!==c.endMinutes||(l.roomId??null)!==(c.roomId??null)||(l.delivery??null)!==(c.delivery??null)||(l.offsiteLocationId??null)!==(c.offsiteLocationId??null))return [];
    const existing=state.teachers.find(t=>t.id===l.teacherId);
    if(c.teacherId&&!l.teacherId)return [];
    if(l.teacherId&&l.teacherId!==c.teacherId&&existing?.name.toLowerCase()!==String(c.teacherLabel||'').toLowerCase())return [];
    // Do not guess whether differently named registry entries are the same person.
    const matches=rule.type==='Assigned'?state.teachers.filter(t=>t.name.toLowerCase()===rule.name.toLowerCase()):[];
    if(matches.length>1)return [];
    const target=matches[0]?.id||rule.teacherId||null;
    if(rule.type==='Assigned'&&!matches.length&&state.teachers.some(t=>t.id===target))return [];
    const resolve=w.importResult.review.filter(r=>r.candidateId===c.id&&r.code==='UNRESOLVED_TEACHER_OR_STATUS'&&!w.reviewResolutions[r.id]?.reason);
    if(l.teacherId===target&&(rule.type!=='Activity'||l.type==='activity')&&!resolve.length)return [];
    return [{c,l,rule,target,resolve}];
  });
}
function applyColourAssignments(){
  if(published)return false;
  const w=current(),rows=colourAssignments(w);if(!rows.length){toast('No eligible colour assignments.');return false;}
  if(!confirm(`Apply confirmed colour rules to ${rows.length} untouched pending records? No lesson is approved or published; ambiguous colours and manually edited records remain untouched.`))return false;
  change(()=>{for(const {c,l,rule,target,resolve} of rows){
    if(rule.type==='Assigned'&&!state.teachers.some(t=>t.id===target))state.teachers.push({id:target,name:rule.name,colour:c.sourceColour,contract:null});
    l.teacherId=target;
    if(rule.type==='Activity'){l.type='activity';l.groupId=null;}
    for(const r of resolve)w.reviewResolutions[r.id]={reason:`Confirmed permanent Colours register: ${c.sourceColour} = ${rule.name}.`};
  }});toast(`${rows.length} colour assignments reconciled. Shared changes will autosave when connected.`);return true;
}
function pendingMappingRows(w,column,day){return (w.importResult?.candidates||[]).flatMap(c=>{if(c.day!==day||E.columnNumber(c.source?.from)!==column||!c.flags?.includes('ROOM_MAPPING')||w.dispositions[c.id])return [];const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);if(linked.length!==1)return [];const l=linked[0];return !l.approved&&l.status==='unresolved'&&l.date===c.date&&l.startMinutes===c.startMinutes&&l.endMinutes===c.endMinutes&&(l.roomId??null)===(c.roomId??null)&&(l.delivery??null)===(c.delivery??null)&&(l.offsiteLocationId??null)===(c.offsiteLocationId??null)?[{c,l}]:[];});}
function mappingOptions(w){const r=w.importResult;if(!E.layoutKey(r?.layout))return [];const entries=new Map();for(const c of r.candidates){if(!c.flags?.includes('ROOM_MAPPING')||E.greenPendingCandidate(c,w.lessons,w.dispositions))continue;const col=E.columnNumber(c.source?.from);if(col)entries.set(c.day+':'+col,{day:c.day,column:col,address:c.source.from.replace(/\d+$/,''),heading:c.roomLabel||'unlabelled'});}for(const r0 of r.review||[]){if(r0.code!=='UNMAPPED_SOURCE_CELL'||E.sourceStatusAdvisory(r0,r,w.lessons,w.dispositions))continue;const col=E.columnNumber(r0.address);if(!col||r.layout.cols.some(c=>c.col===col-1)||r.layout.clockCols?.some(c=>col-1===c||col-1===c+1))continue;const previous=r.layout.cols.filter(c=>c.col<col-1).sort((a,b)=>b.col-a.col)[0];if(previous)entries.set(previous.day+':'+col,{day:previous.day,column:col,address:r0.address.replace(/\d+$/,''),heading:'unheaded — verify day / offsite',sourceOnly:true});}return [...entries.values()];}
function applyColumnMapping(m){const w=current(),key=E.layoutKey(w.importResult?.layout);if(published||!key||!E.validMapping(m)||m.delivery==='external'&&!site(m.offsiteLocationId))return false;
 const source=w.importResult.layout.cols.find(c=>c.col===m.column-1);if(source&&source.day!==m.day||!source&&m.delivery!=='external'||w.importResult.layout.clockCols?.some(c=>m.column-1===c||m.column-1===c+1))return false;
 const rows=pendingMappingRows(w,m.column,m.day),sourceOnly=!source&&w.importResult.review.some(r=>r.code==='UNMAPPED_SOURCE_CELL'&&E.columnNumber(r.address)===m.column);if(!rows.length&&!sourceOnly)return false;
 const reason=`Confirmed source column ${m.column} (${m.day}) → ${m.roomId||m.offsiteLocationId}. Reuse only on matching header layout.`;
 if(!confirm(sourceOnly&&!rows.length?`Remember column ${m.column} as ${m.day} offsite at ${site(m.offsiteLocationId)?.name}? Verify the weekday and location against the source. Existing unmapped source cells stay unresolved; a fresh import is needed to create their lessons.`:`Apply ${m.roomId||site(m.offsiteLocationId)?.name} to ${rows.length} pending records in this column and remember it for matching future imports? Check the original spreadsheet first. No lessons are approved.`))return false;
 change(()=>{state.columnMappings??={};const list=state.columnMappings[key]||[];state.columnMappings[key]=[...list.filter(x=>x.column!==m.column),m];for(const {c,l} of rows){l.delivery=m.delivery;l.roomId=m.roomId||null;l.offsiteLocationId=m.offsiteLocationId||null;for(const r of w.importResult.review)if(r.candidateId===c.id&&r.code==='ROOM_MAPPING'&&!w.reviewResolutions[r.id]?.reason)w.reviewResolutions[r.id]={reason};}});toast('Column mapping applied and remembered. Shared changes will autosave when connected.');return true;
}
function mapColumn(){const w=current(),v=$('mapColumn').value,entry=mappingOptions(w).find(e=>e.day+':'+e.column===v),dest=$('mapDestination').value;if(!entry||!dest)return;const external=dest.startsWith('site:');if(entry.sourceOnly&&!external){toast('Unheaded columns require an explicitly confirmed offsite location.');return;}applyColumnMapping({day:entry.day,column:entry.column,delivery:external?'external':'onsite',roomId:external?null:dest,offsiteLocationId:external?dest.slice(5):null});}
function applyFridayRoom12(){const column=E.fridayRoom12Column(current().importResult?.layout);if(column!==null)applyColumnMapping({day:'FRI',column,delivery:'onsite',roomId:'room-12',offsiteLocationId:null});}
function mappingPanel(w){const friday12=E.fridayRoom12Column(w.importResult?.layout),fridayRows=friday12===null?[]:pendingMappingRows(w,friday12,'FRI');const options=mappingOptions(w),key=E.layoutKey(w.importResult?.layout),saved=state.columnMappings?.[key]||[];return `<div class="migration-actions"><strong>Room mapping by source column</strong><p>Confirm each source column once. Saved mappings are reused only when the header layout matches. Existing approved or manually relocated records are not changed. Unheaded source columns can be remembered for a fresh import; their current source issues remain open.</p>${options.length?`<div class="review-filters"><select id="mapColumn" aria-label="Source column">${options.map(o=>option(o.day+':'+o.column,o.day+' · '+o.address+' · heading '+o.heading+' ('+pendingMappingRows(w,o.column,o.day).length+' pending)')).join('')}</select><select id="mapDestination" aria-label="Destination">${option('','Choose classroom or offsite')}${E.ROOM_IDS.map((r,i)=>option(r,'Room '+(i+1))).join('')}${state.sites.map(s=>option('site:'+s.id,'Offsite · '+s.name)).join('')}</select><button id="applyColumnMapping">Apply and remember</button></div>`:'<p>No candidate columns awaiting mapping.</p>'}<p class="subtle">${saved.length} saved mappings for this layout. Add named offsite locations in Settings first.</p>${fridayRows.length?`<button id="applyFridayRoom12">Apply confirmed Friday Room 12 (${fridayRows.length})</button> `:''}<p class="subtle">All annotations are retained as notes and do not require review.</p></div>`;}
function verifiedCorrectionPreview(w){
  if(published||!w.importResult||w.published)return null;
  const draft=copy(w),sites=copy(state.sites);
  const automated=E.applySourceAutomation(draft,state.importRules||[]),cancelled=automated.cancelled;
  const plan=E.pendingCorrectionPlan(draft),counts=E.applyPendingCorrections(draft,sites);
  const accepted=livePalette?E.reconcileExistingImport(draft,state.teachers,livePalette,sites,state.columnMappings||{}):{accepted:0,sourceChecks:0};
  return {draft,sites,corrections:plan.length+cancelled,accepted:accepted.accepted,sourceChecks:accepted.sourceChecks+automated.sourceChecks,counts};
}
function applyVerifiedCorrections(){
  const p=verifiedCorrectionPreview(current());
  if(!p||!(p.corrections+p.accepted+p.sourceChecks)){toast(lang==='es'?'No hay más correcciones verificadas.':'No verified corrections available.');return false;}
  const message=(lang==='es'?'Aplicar correcciones verificadas: ':'Apply verified corrections: ')+p.corrections+(lang==='es'?' correcciones · ':' corrections · ')+p.accepted+(lang==='es'?' clases confirmadas · ':' classes accepted · ')+p.sourceChecks+(lang==='es'?' comprobaciones del documento. Los casos ambiguos siguen pendientes.':' source checks. Ambiguous records remain pending. Nothing is distributed to teachers.');
  if(!confirm(message))return false;
  change(()=>{state.weeks[state.week]=p.draft;state.sites=p.sites});
  toast(lang==='es'?'Correcciones aplicadas.':'Verified corrections applied. Review remaining exceptions.');return true;
}
function migrationActions(w,v){
  const c=reviewCounts(v,w),holidays=(w.importResult.holidays||[]).filter(d=>w.holidays.includes(d));
  return `<div class="migration-actions"><strong>${lang==='es'?'Correcciones verificadas':'Verified corrections'}</strong><p>${lang==='es'?'Aplica las reglas conocidas; revisa las decisiones pendientes por separado.':'Apply known rules first, then review the remaining decisions.'}</p><button class="primary" id="applyVerifiedCorrections" ${w.published?'disabled':''}>${lang==='es'?'Aplicar correcciones verificadas':'Apply verified corrections'}</button><details class="advanced-review"><summary>${lang==='es'?'Herramientas específicas de importación':'Individual import tools'}</summary>${connectedMode&&paletteError?`<p class="warn">${esc(paletteError)}</p>`:''}<p>Confirmed blank lavender artefacts in Rooms 1 and 3 are excluded automatically on new imports. For existing drafts, use Exclude scoped blank artefacts. Real lessons, grey occupancy blocks and other unclassified colours remain reviewable. Each decision preserves source evidence and records a reason. Independent source issues still require review.</p><div class="review-filters">${holidays.map(d=>{const n=bulkExclusionCandidates(w,'holiday',d).length;return `<button data-bulk-holiday="${esc(d)}" ${n?'':'disabled'}>Exclude holiday ${esc(nameDate(d,true))} (${n})</button>`}).join('')}<button id="applyColourRules" ${colourAssignments(w).length?'':'disabled'}>Apply confirmed colour assignments (${colourAssignments(w).length})</button><button id="applyMigrationCorrections" ${E.pendingCorrectionPlan(w).length?'':'disabled'}>Apply remaining source corrections (${E.pendingCorrectionPlan(w).length})</button><button id="bulkBlank" ${bulkExclusionCandidates(w,'blank').length?'':'disabled'}>Exclude scoped blank artefacts (${bulkExclusionCandidates(w,'blank').length})</button></div><p class="subtle">${c.pending} pending candidates · ${c.linked} linked flags · ${c.sourceOnly} independent source issues · ${c.errors} other validation errors · ${c.warnings} warnings. Publication checks remain active; review the exceptions rather than each class.</p></details></div>`;
}
function nameDate(d,short=false){return new Date(d+'T12:00:00Z').toLocaleDateString(lang==='es'?'es-ES':'en-GB',{weekday:short?'short':'long',day:'numeric',month:short?'short':'long',timeZone:'UTC'})}
const option=(v,label,sel)=>`<option value="${esc(v)}"${String(v)===String(sel)?' selected':''}>${esc(label)}</option>`;const issueText=code=>code.toLowerCase().replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());

function attentionItems(v){return v.issues.filter(i=>!['CONTRACT_VARIANCE','PALE_GREEN_PENDING','PALE_GREEN_SOURCE_ADVISORY'].includes(i.code)).sort((a,b)=>Number(b.severity==='error')-Number(a.severity==='error'))}
function sourceTaskKey(r){const col=E.columnNumber(r?.address);return r?.code==='UNMAPPED_SOURCE_CELL'&&col?'unmapped-column:'+col:r?.id||'check:'+String(r?.code||'unknown')}
function sourceTasks(rows){const groups=new Map();for(const r of rows){const key=sourceTaskKey(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r)}return [...groups.entries()].map(([key,rows])=>({key,rows}));}
function attentionSummary(v,w=published?{lessons:shown()}:current()){
  const lessons=new Set(),sources=new Set(),byCandidate=new Map(),checks=new Map((w.importResult?.review||[]).map(r=>[r.id,r]));
  for(const l of w.lessons||[])if(l.sourceCandidateId){const ids=byCandidate.get(l.sourceCandidateId)||[];ids.push(l.id);byCandidate.set(l.sourceCandidateId,ids)}
  const candidate=id=>{if(!id)return;const linked=byCandidate.get(id);if(linked?.length)linked.forEach(x=>lessons.add(x));else lessons.add('source:'+id)};
  const groups=importExceptions(w);for(const g of groups.groups)candidate(g.c.id);
  for(const r of groups.independent)sources.add(sourceTaskKey(r));
  for(const i of attentionItems(v)){
    if(i.code==='TRAVEL_TIME_NOT_CONFIGURED')continue;
    for(const id of i.lessonIds||[])if(id)lessons.add(id);
    if(i.detail?.lessonId)lessons.add(i.detail.lessonId);
    if(i.detail?.candidateId)candidate(i.detail.candidateId);
    if(i.detail?.reviewId){const r=checks.get(i.detail.reviewId);if(r?.candidateId&&w.importResult?.candidates.some(c=>c.id===r.candidateId))candidate(r.candidateId);else sources.add(r?sourceTaskKey(r):i.detail.reviewId)}
    if(!i.lessonIds?.length&&!i.detail?.lessonId&&!i.detail?.candidateId&&!i.detail?.reviewId)sources.add('check:'+i.code);
  }
  return {lessons:lessons.size,sourceChecks:sources.size,total:lessons.size+sources.size};
}
function attentionLabel(code){
  const messages={ROOM_OVERLAP:'Two classes use the same room',TEACHER_OVERLAP:'A teacher has overlapping classes',GROUP_OVERLAP:'A group has overlapping classes',STUDENT_OVERLAP:'A student has overlapping classes',MISSING_OR_UNKNOWN_TEACHER:'Choose a teacher',MISSING_OR_UNKNOWN_ROOM:'Choose a classroom',MISSING_OR_UNKNOWN_OFFSITE_LOCATION:'Choose an offsite location',UNRESOLVED_DELIVERY:'Choose where the lesson takes place',UNAPPROVED_OR_UNRESOLVED:'Confirm this lesson',HOLIDAY_EXCEPTION_REQUIRED:'Confirm a lesson on a holiday',TEACHER_ABSENT:'Teacher is unavailable',INSUFFICIENT_TRAVEL_TIME:'Not enough travel time',TRAVEL_TIME_NOT_CONFIGURED:'Check travel time',INVALID_DATE_OR_TIME:'Check the lesson date or time',UNRESOLVED_ACTIVITY_TYPE:'Confirm the activity type',UNRESOLVED_GROUP_ID:'Confirm the group',UNRECONCILED_CANDIDATE:'Confirm an imported class',UNRESOLVED_SOURCE_REVIEW:'Check an import exception'};
  const es={ROOM_OVERLAP:'Dos clases ocupan la misma aula',TEACHER_OVERLAP:'Un profesor tiene clases simultáneas',GROUP_OVERLAP:'Un grupo tiene clases simultáneas',STUDENT_OVERLAP:'Un alumno tiene clases simultáneas',MISSING_OR_UNKNOWN_TEACHER:'Elegir profesor',MISSING_OR_UNKNOWN_ROOM:'Elegir aula',MISSING_OR_UNKNOWN_OFFSITE_LOCATION:'Elegir ubicación externa',UNRESOLVED_DELIVERY:'Elegir ubicación',UNAPPROVED_OR_UNRESOLVED:'Confirmar esta clase',HOLIDAY_EXCEPTION_REQUIRED:'Confirmar una clase en festivo',TEACHER_ABSENT:'Profesor no disponible',INSUFFICIENT_TRAVEL_TIME:'Tiempo de desplazamiento insuficiente',TRAVEL_TIME_NOT_CONFIGURED:'Comprobar desplazamiento',INVALID_DATE_OR_TIME:'Comprobar fecha u hora',UNRESOLVED_ACTIVITY_TYPE:'Confirmar tipo de actividad',UNRESOLVED_GROUP_ID:'Confirmar grupo',UNRECONCILED_CANDIDATE:'Confirmar una clase importada',UNRESOLVED_SOURCE_REVIEW:'Revisar una incidencia de importación'};
  return (lang==='es'?es:messages)[code]||issueText(code);
}
function attentionMarkup(v,w=current()){
  const travel=attentionItems(v).filter(i=>i.code==='TRAVEL_TIME_NOT_CONFIGURED'),items=attentionItems(v).filter(i=>i.code!=='TRAVEL_TIME_NOT_CONFIGURED'),summary=attentionSummary(v,w),importCodes=new Set(['UNRECONCILED_CANDIDATE','UNRESOLVED_SOURCE_REVIEW']),grouped=new Set(importExceptions(w).groups.map(g=>g.c.id)),byId=new Map(w.lessons.map(l=>[l.id,l])),ordinary=items.filter(i=>!importCodes.has(i.code)&&!(i.code==='UNAPPROVED_OR_UNRESOLVED'&&(i.lessonIds||[]).length&&(i.lessonIds||[]).every(id=>{const l=byId.get(id);return l?.copiedForReview||l?.sourceCandidateId&&grouped.has(l.sourceCandidateId)}))),importCount=items.filter(i=>importCodes.has(i.code)).length;
  const title=tr('attention','Needs attention');
  return `<h3>${esc(title)}</h3><p class="attention-intro"><strong>${summary.lessons} ${lang==='es'?'clases por revisar':'lesson records to review'} · ${summary.sourceChecks} ${lang==='es'?'comprobaciones del documento':'source checks'}</strong></p><p class="attention-intro">${items.length?(lang==='es'?'Resuelve las incidencias antes de guardar una copia privada.':'Resolve blocking issues before saving a private snapshot. Warnings are for your information.'):(lang==='es'?'No hay incidencias que requieran atención.':'No scheduling issues need attention.')}</p><div class="attention-list">${ordinary.map(i=>{const lessons=(i.lessonIds||[]).map(id=>w.lessons.find(l=>l.id===id)).filter(Boolean);return `<div class="attention-row"><strong class="${i.severity==='error'?'err':'warn'}">${esc(attentionLabel(i.code))}</strong><div class="issue-lessons">${lessons.map(l=>`<button data-edit="${esc(l.id)}">${esc(l.label)} · ${esc(nameDate(l.date,true))} ${time(l.startMinutes)}–${time(l.endMinutes)}</button>`).join('')||`<span>${esc(i.severity==='error'?(lang==='es'?'Requiere revisión':'Review required'):(lang==='es'?'Aviso':'Warning'))}</span>`}</div></div>`}).join('')}${travel.length?`<details class="import-details"><summary>${lang==='es'?'Comprobar desplazamientos':'Check travel time'} · ${travel.length} ${lang==='es'?'avisos informativos':'advisory checks'}</summary><p class="subtle">${lang==='es'?'No se han configurado tiempos de desplazamiento.':'No travel times have been configured. Confirm travel separately.'}</p>${travel.map(i=>`<div class="issue-lessons">${(i.lessonIds||[]).map(id=>byId.get(id)).filter(Boolean).map(l=>`<button data-edit="${esc(l.id)}">${esc(l.label)} · ${esc(nameDate(l.date,true))} ${time(l.startMinutes)}–${time(l.endMinutes)}</button>`).join('')}</div>`).join('')}</details>`:''}</div>`;
}


function searchKey(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function lessonPlace(l){return l.delivery==='onsite'&&l.roomId?tr('room','Room')+' '+String(l.roomId).replace(/^room-/,''):l.delivery==='external'?(site(l.offsiteLocationId)?.name||tr('offsite','Offsite')):l.delivery==='online'?tr('online','Online'):tr('unresolved','Unassigned')}
function searchMatches(query,lessons=shown()){
  const terms=searchKey(query).split(/\s+/).filter(Boolean);
  if(!terms.length)return [];
  return lessons.filter(l=>{const key=searchKey([l.label,teacher(l.teacherId)?.name,lessonPlace(l)].join(' '));return terms.every(t=>key.includes(t))}).sort((a,b)=>a.date.localeCompare(b.date)||a.startMinutes-b.startMinutes||String(a.label).localeCompare(String(b.label)));
}
function renderSearch(){
  const q=$('searchQuery').value,items=searchMatches(q),es=lang==='es';
  $('searchInfo').textContent=!q.trim()?(es?'Busca en toda la semana seleccionada.':'Search the entire selected week.'):items.length?(es?items.length+' resultados':items.length+' results')+(items.length>60?(es?' · primeros 60':' · first 60'):''):(es?'No se encontraron clases.':'No matching classes.');
  $('searchResults').innerHTML=items.slice(0,60).map(l=>`<button class="task-result" data-search-id="${esc(l.id)}"><span><strong>${esc(l.label)}</strong><small>${esc(teacher(l.teacherId)?.name||tr('unresolved','Unassigned'))} · ${esc(lessonPlace(l))}${l.status==='cancelled'?' · '+tr('cancelled','Cancelled'):l.status==='unresolved'?' · '+tr('reviewNeeded','Awaiting confirmation'):''}</small></span><span>${esc(nameDate(l.date,true))}<small>${time(l.startMinutes)}–${time(l.endMinutes)}</small></span></button>`).join('');
}
function openSearch(){
  $('searchQuery').value='';renderSearch();$('classSearch').showModal();$('searchQuery').focus();
}
function locateLesson(id){
  const lesson=shown().find(l=>l.id===id);if(!lesson)return false;
  const day=DAYS.findIndex((_,i)=>addDays(state.week,i)===lesson.date);
  if(day<0)return false;
  activeTab='grid';dayFilter=String(day);zoom='fit';teacherFilter='all';mobileLocation='all';resetSheetSelection();selection=id;render();
  const el=mobileAgendaMode()?Array.from($('agendaList').querySelectorAll('[data-agenda-id]')).find(x=>x.dataset.agendaId===id):Array.from($('sheet').querySelectorAll('.lesson')).find(x=>x.dataset.id===id);
  if(el){el.scrollIntoView({block:'nearest',inline:'nearest'});el.focus({preventScroll:true})}
  return !!el;
}
function slotCheck(date,start,end,excludeId='',lessons=shown(),w=published?current().published:current()){
  const valid=E.validDate(date)&&date>=state.week&&date<=addDays(state.week,4)&&Number.isInteger(start)&&Number.isInteger(end)&&start>=480&&end<=1320&&start<end&&start%30===0&&end%30===0;
  if(!valid)return {valid:false,closed:false,rooms:[],teachers:[],unknownRoom:false,unknownTeacher:false};
  const closed=(w?.holidays||[]).includes(date)||(w?.importResult?.holidays||[]).includes(date);
  const registry=published?(current().published?.teachers||state.teachers):state.teachers;
  const overlapping=lessons.filter(l=>l.id!==excludeId&&l.date===date&&l.status!=='cancelled'&&l.startMinutes<end&&l.endMinutes>start);
  // Unresolved records reserve known resources; unknown resources prevent a false clear result.
  const unknownRoom=overlapping.some(l=>!['onsite','online','external'].includes(l.delivery)||l.delivery==='onsite'&&!E.ROOM_IDS.includes(l.roomId));
  const unknownTeacher=overlapping.some(l=>(!l.teacherId&&!E.teacherOptional(l))||(l.teacherId&&!registry.some(t=>t.id===l.teacherId)));
  const make=(id,name,conflicts,uncertain)=>({id,name,status:conflicts.length?'busy':closed?'closed':uncertain?'uncertain':'clear',conflicts});
  return {valid,closed,unknownRoom,unknownTeacher,
    rooms:E.ROOM_IDS.map((id,i)=>make(id,tr('room','Room')+' '+(i+1),overlapping.filter(l=>l.delivery==='onsite'&&l.roomId===id),unknownRoom)),
    teachers:registry.map(t=>make(t.id,t.name,overlapping.filter(l=>l.teacherId===t.id),unknownTeacher))};
}
function slotStatus(status){return (lang==='es'?{clear:'Sin clases asignadas',busy:'Ocupado',closed:'Cerrado',uncertain:'Por confirmar'}:{clear:'No recorded clash',busy:'Occupied',closed:'School closed',uncertain:'Check unresolved records'})[status]||status}
function slotHint(result){return result?.status==='busy'?(lang==='es'?' · ocupado':' · occupied'):result?.status==='uncertain'?(lang==='es'?' · comprobar':' · check'):result?.status==='closed'?(lang==='es'?' · cerrado':' · closed'):''}
function updateEditorAvailability(form,id){
  const check=slotCheck(form.elements.date.value,parseTime(form.elements.start.value||''),parseTime(form.elements.end.value||''),id||'');
  const annotate=(select,lookup)=>Array.from(select.options).forEach(o=>{if(!o.dataset.base)o.dataset.base=o.textContent;o.textContent=o.dataset.base+slotHint(lookup(o.value))});
  annotate(form.elements.teacher,value=>check.teachers.find(t=>t.id===value));
  annotate(form.elements.locationChoice,value=>check.rooms.find(t=>'room:'+t.id===value));
  const selected=[check.teachers.find(t=>t.id===form.elements.teacher.value),check.rooms.find(t=>'room:'+t.id===form.elements.locationChoice.value)].filter(Boolean);
  const note=$('editorAvailability'),warn=check.closed||selected.some(r=>r.status==='busy'||r.status==='uncertain');
  note.classList.toggle('warn',warn);
  note.textContent=!check.valid?(lang==='es'?'Comprueba el horario.':'Choose a valid time range.'):check.closed?(lang==='es'?'Festivo o cierre: indica un motivo de excepción.':'School closure: a holiday exception is required.'):selected.some(r=>r.status==='busy')?(lang==='es'?'Hay clases que coinciden con esta selección.':'The selected teacher or room overlaps another lesson.'):selected.some(r=>r.status==='uncertain')?(lang==='es'?'Hay asignaciones sin confirmar. Comprueba antes de guardar.':'Unresolved assignments exist. Check before saving.'):(lang==='es'?'La disponibilidad se basa solo en el horario; confirma ausencias y desplazamientos.':'Timetable clashes only; check staff absences and travel separately.');
}
function availabilityInputs(){return {date:$('availabilityDay').value,start:Number($('availabilityStart').value),end:Number($('availabilityEnd').value)}}
function renderAvailability(){
  const {date,start,end}=availabilityInputs(),result=slotCheck(date,start,end),es=lang==='es';
  if(!result.valid){$('availabilityResults').innerHTML='<p class="warn">'+(es?'La hora de fin debe ser posterior al inicio.':'End time must be after start time.')+'</p>';return}
  const section=(title,rows,kind)=>`<section class="availability-section"><h3>${esc(title)} · ${rows.filter(x=>x.status==='clear').length} ${es?'sin conflicto registrado':'without a recorded clash'}</h3><div class="availability-grid">${rows.map(x=>`<button class="${x.status==='clear'?'possible':x.status==='busy'?'occupied':'uncertain'}" data-availability-kind="${kind}" data-availability-id="${esc(x.id)}" ${published||x.status!=='clear'?'disabled':''} title="${esc(slotStatus(x.status)+(x.conflicts.length?' · '+x.conflicts.map(l=>l.label+' '+time(l.startMinutes)+'–'+time(l.endMinutes)).join('; '):''))}">${esc(x.name)} <small>· ${esc(slotStatus(x.status))}</small></button>`).join('')}</div></section>`;
  $('availabilityResults').innerHTML=(result.closed?`<p class="warn">${es?'Día de cierre; no se ofrecen nuevas clases.':'School closure — no new lesson suggestions.'}</p>`:'')+(result.unknownRoom||result.unknownTeacher?`<p class="warn">${es?'Hay clases sin asignar. Comprueba las asignaciones pendientes.':'Unresolved room or teacher assignments may affect availability.'}</p>`:'')+section(es?'Aulas':'Classrooms',result.rooms,'room')+section(es?'Profesores':'Teachers',result.teachers,'teacher')+`<p class="subtle">${es?'Solo compara las clases del horario, incluidas las pendientes. Confirma la disponibilidad real, ausencias y desplazamientos.':'Checks every timetabled lesson, including unresolved bookings, regardless of filters. No clash is not confirmation of staff availability; check absences and travel.'} ${published?'':es?'Pulsa una opción sin conflicto para crear una clase.':'Select a clear room or teacher to start a new lesson.'}</p>`;
}
function openAvailability(){
  const date=addDays(state.week,dayFilter==='all'?0:Number(dayFilter));
  $('availabilityDay').innerHTML=DAYS.map((_,i)=>option(addDays(state.week,i),nameDate(addDays(state.week,i)),date)).join('');
  $('availabilityStart').innerHTML=Array.from({length:28},(_,i)=>option(480+i*30,time(480+i*30),960)).join('');
  $('availabilityEnd').innerHTML=Array.from({length:28},(_,i)=>option(510+i*30,time(510+i*30),1020)).join('');
  renderAvailability();$('availabilityDialog').showModal();
}
function startAvailableLesson(kind,id){
  if(published)return false;
  const {date,start,end}=availabilityInputs(),check=slotCheck(date,start,end);
  if(!['room','teacher'].includes(kind)||!check.valid||check.closed||!(kind==='room'?check.rooms:check.teachers).some(x=>x.id===id&&x.status==='clear'))return false;
  $('availabilityDialog').close();activeTab='grid';dayFilter=String(DAYS.findIndex((_,i)=>addDays(state.week,i)===date));teacherFilter='all';render();
  openEditor(null,{date,start,end,delivery:'onsite',roomId:kind==='room'?id:null,teacherId:kind==='teacher'?id:null});return true;
}


function importExceptions(w=current()){
  if(!w.importResult)return {groups:[],independent:[]};
  const result=w.importResult,review=result.review.filter(r=>!E.annotationReviewCode(r.code)&&!E.sourceStatusAdvisory(r,result,w.lessons,w.dispositions)&&!String(w.reviewResolutions[r.id]?.reason||'').trim());
  const byCandidate=new Map();
  for(const r of review)if(r.candidateId)byCandidate.set(r.candidateId,(byCandidate.get(r.candidateId)||[]).concat(r));
  const groups=result.candidates.map(c=>{const d=w.dispositions[c.id],linked=byCandidate.get(c.id)||[],lessons=w.lessons.filter(l=>l.sourceCandidateId===c.id),pending=!d||!['accepted','excluded'].includes(d.action)||!String(d.reason||'').trim()||d.action==='accepted'&&!lessons.length||d.action==='excluded'&&lessons.length>0;
    return {c,d,linked,lessons,pending:pending&&!E.greenPendingCandidate(c,w.lessons,w.dispositions)}}).filter(x=>x.pending||x.linked.length);
  return {groups,independent:review.filter(r=>!r.candidateId||!result.candidates.some(c=>c.id===r.candidateId))};
}
function exceptionFlag(code){
  const names={ROOM_MAPPING:'Room mapping',UNRESOLVED_TEACHER_OR_STATUS:'Teacher or cancellation not confirmed',CANCELLATION_STATUS_REVIEW:'Check whether cancelled',HOLIDAY_REVIEW:'Lesson on a school closure',MISSING_INDIVIDUAL_LABEL:'Missing individual lesson code',BLANK_BLOCK:'Coloured block without a class code',HEADER_DATE_MISMATCH:'Source date does not match the week',ROOM_OCCUPANCY_REVIEW:'Check room occupancy',UNCLASSIFIED:'Class type not recognised',SPECIAL_ACTIVITY_REVIEW:'Check special activity',UNMAPPED_SOURCE_CELL:'Source cell location not mapped',CLOCK_REVIEW:'Check source times'};
  const spanish={ROOM_MAPPING:'Asignación de aula',UNRESOLVED_TEACHER_OR_STATUS:'Profesor o cancelación sin confirmar',CANCELLATION_STATUS_REVIEW:'Comprobar si está cancelada',HOLIDAY_REVIEW:'Clase en día de cierre',MISSING_INDIVIDUAL_LABEL:'Falta código de clase individual',BLANK_BLOCK:'Bloque de color sin código',HEADER_DATE_MISMATCH:'Fecha del origen distinta a la semana',ROOM_OCCUPANCY_REVIEW:'Comprobar ocupación del aula',UNCLASSIFIED:'Tipo de clase no reconocido',SPECIAL_ACTIVITY_REVIEW:'Comprobar actividad especial',UNMAPPED_SOURCE_CELL:'Ubicación sin asignar',CLOCK_REVIEW:'Comprobar horas de origen'};
  return (lang==='es'?spanish:names)[code]||issueText(code);
}
function confirmSourceDate(id){
  const w=current(),r=w.importResult?.review.find(x=>x.id===id&&!x.candidateId&&x.code==='HEADER_DATE_MISMATCH');
  if(published||!r||w.reviewResolutions[id]?.reason)return false;
  const col=E.columnNumber(r.address),heading=w.importResult.layout?.cols?.find(c=>c.col===col-1);
  if(!col||!heading||!DAYS.includes(heading.day)||!Number.isInteger(Number(r.expected)))return false;
  const date=addDays(state.week,DAYS.indexOf(heading.day));
  if(Number(date.slice(-2))!==Number(r.expected))return false;
  if(!confirm((lang==='es'?'¿Confirmas que esta columna corresponde al ':'Confirm that this column belongs to ')+nameDate(date)+(lang==='es'?' aunque el documento indica ':' even though the source heading says ')+String(r.raw)+'?'))return false;
  const reason='Administrator confirmed the source column date '+date+' (heading '+String(r.raw)+'); original evidence retained.';
  change(()=>{w.reviewResolutions[id]={reason};const ids=new Set(w.importResult.candidates.filter(c=>E.columnNumber(c.source?.from)===col&&c.date===date).map(c=>c.id));for(const check of w.importResult.review)if(check.code==='HEADER_DATE_REVIEW'&&ids.has(check.candidateId)&&!w.reviewResolutions[check.id]?.reason)w.reviewResolutions[check.id]={reason};if(livePalette)E.reconcileExistingImport(w,state.teachers,livePalette,state.sites,state.columnMappings||{});});
  return true;
}
function greenAdvisoryMarkup(w){
  if(!w.importResult)return '';
  const es=lang==='es',result=w.importResult,pending=result.candidates.flatMap(c=>{const l=E.greenPendingCandidate(c,w.lessons,w.dispositions);return l?[{c,l}]:[]});
  const raw=result.review.filter(r=>!r.candidateId&&!w.reviewResolutions[r.id]?.reason&&E.sourceStatusAdvisory(r,result,w.lessons,w.dispositions));
  if(!pending.length&&!raw.length)return '';
  const groups=sourceTasks(raw);
  return `<details class="exception-day"><summary>${es?'Verde claro: avisos no bloqueantes':'Pale green: non-blocking advisories'} · ${pending.length+groups.length}</summary><p class="subtle">${es?'Las clases pendientes no se incluyen en la copia privada ni cuentan como docencia. Se conserva el documento de origen.':'Pending classes are retained in the draft, excluded from the private snapshot and do not count as teaching hours. Unheaded source cells remain evidence, without required room assignments.'}</p>${pending.map(({c,l})=>`<div class="exception-row"><div><strong>${esc(l.label)}</strong><p>${esc(nameDate(l.date,true))} · ${time(l.startMinutes)}–${time(l.endMinutes)}</p><p class="subtle">${esc(E.explicitGreenCancellation(c)?(es?'Cancelación explícita: aplicar correcciones verificadas':'Explicit cancellation: apply verified corrections'):(es?'Pendiente de confirmación':'Pending confirmation'))}</p></div><button data-edit="${esc(l.id)}">${es?'Abrir clase':'Open lesson'}</button></div>`).join('')}${groups.map(({rows})=>`<details class="source-task"><summary>${es?'Columna':'Column'} ${esc(String(rows[0].address).replace(/\d+$/,''))} · ${rows.length}</summary>${rows.map(r=>`<p><strong>${esc(r.address)}</strong> · ${esc(r.raw?.text||'')}</p>`).join('')}</details>`).join('')}${pending.some(({c})=>E.explicitGreenCancellation(c))?`<button id="applyGreenVerified">${es?'Aplicar correcciones verificadas':'Apply verified corrections'}</button>`:''}</details>`;
}
function importExceptionMarkup(w){
  const {groups,independent}=importExceptions(w),es=lang==='es',tasks=sourceTasks(independent);
  const advisory=greenAdvisoryMarkup(w);
  if(!groups.length&&!independent.length)return advisory;
  const row=({c,d,linked,lessons,pending})=>`<div class="exception-row"><div><strong>${esc(c.label|| (es?'Sin código':'No class code'))}</strong><p>${esc(c.date&&E.validDate(c.date)?nameDate(c.date,true):c.day||'')} · ${time(c.startMinutes)}–${time(c.endMinutes)}</p><p class="subtle">${esc(lessons.map(l=>[teacher(l.teacherId)?.name||tr('unresolved','Unassigned'),lessonPlace(l)].join(' · ')).join('; ')||[c.teacherLabel,c.roomLabel].filter(Boolean).join(' · '))}</p><div class="exception-actions">${lessons.length?lessons.map(l=>`<button data-edit="${esc(l.id)}">${es?'Abrir clase':'Open lesson'}</button>`).join(''):`<button data-restore="${esc(c.id)}">${tr('restore','Restore')}</button>`}<button data-exclude="${esc(c.id)}">${tr('exclude','Exclude')}</button></div></div><div>${pending?`<p class="warn">${es?'Por confirmar':'To confirm'}</p>`:''}${linked.length?`<p>${esc([...new Set(linked.map(r=>exceptionFlag(r.code)))].join(' · '))}</p>`:''}${(c.flags||[]).filter(code=>!E.annotationReviewCode(code)&&!linked.some(r=>r.code===code)&&!w.importResult.review.some(r=>r.candidateId===c.id&&r.code===code&&w.reviewResolutions[r.id]?.reason)).map(code=>`<p>${esc(exceptionFlag(code))}</p>`).join('')}${lessons.some(l=>l.notes)?`<p class="exception-note">${esc(lessons.map(l=>l.notes).filter(Boolean).join(' · '))}</p>`:''}<small class="subtle">${/^[A-Za-z0-9_-]{20,}$/.test(w.importResult?.sourceId||'')?`<a href="https://docs.google.com/spreadsheets/d/${esc(w.importResult.sourceId)}/edit" target="_blank" rel="noopener noreferrer">${esc([c.source?.from,c.source?.to].filter(Boolean).join('–')||'Source spreadsheet')}</a>`:esc([c.source?.from,c.source?.to].filter(Boolean).join('–'))}</small></div></div>`;
  const dates=[...new Set(groups.map(x=>x.c.date||'other'))].sort();
  return `<section class="exception-list"><div class="exception-header"><h3>${es?'Clases importadas por revisar':'Imported lessons to review'} · ${groups.length}</h3><button id="acceptClear">${es?'Revisar automáticamente':'Recheck verified classes'}</button></div><p class="subtle">${es?'Abre una clase y confirma, cancela o corrige sus datos. No hay que resolver cada aviso por separado.':'Open a class to confirm, cancel or correct its details. You no longer need to clear each check separately.'}</p>${dates.map((date,i)=>{const day=groups.filter(x=>(x.c.date||'other')===date);return `<details class="exception-day" ${i===0?'open':''}><summary>${esc(E.validDate(date)?nameDate(date):es?'Sin fecha':'No date')} · ${day.length}</summary>${day.map(row).join('')}</details>`}).join('')}${advisory}${tasks.length?`<details class="exception-day source-tasks"><summary>${es?'Comprobaciones del horario de origen':'Source timetable checks'} · ${tasks.length}</summary><p class="subtle">${es?'Incidencias del documento de origen, agrupadas por columna. No se eliminan clases.':'Source-document issues grouped by column. These still need checking; no lessons are silently removed.'}</p>${connectedMode&&tasks.some(t=>t.key.startsWith('unmapped-column:'))?`<button id="recoverMissingSource" class="primary">${es?'Recuperar clases omitidas':'Recover missing lessons'}</button>`:''}${tasks.map(({key,rows})=>`<details class="source-task"><summary>${esc(key.startsWith('unmapped-column:')?(es?'Columna sin importar ':'Unimported column ')+String(rows[0].address).replace(/\d+$/,'') :exceptionFlag(rows[0].code))} · ${rows.length}</summary>${rows.map(r=>`<div class="exception-row"><div><strong>${esc(r.address||'')}</strong><p class="subtle">${esc(r.raw?.text|| (typeof r.raw==='string'?r.raw:''))}</p></div><div class="exception-actions"><button ${r.code==='HEADER_DATE_MISMATCH'?`data-confirm-date="${esc(r.id)}"`:`data-resolve="${esc(r.id)}"`}>${r.code==='HEADER_DATE_MISMATCH'?(es?'Confirmar fecha':'Confirm date'):(es?'Registrar resolución':'Record resolution')}</button>${!w.published&&E.rememberableSourceRule(r,w.importResult)?`<button data-remember-rule="${esc(r.id)}">${es?'Recordar regla':'Remember rule'}</button>`:''}</div></div>`).join('')}</details>`).join('')}</details>`:''}</section>`;
}
function copiedReviewMarkup(w){
  const pending=w.lessons.filter(l=>l.copiedForReview&&l.status==='unresolved'),es=lang==='es';
  if(!pending.length)return '';
  return `<section class="copied-classes"><div class="exception-header"><h3>${es?'Clases copiadas por confirmar':'Confirm copied classes'} · ${pending.length}</h3><button class="primary" id="confirmCopied">${es?'Confirmar clases restantes':'Confirm remaining classes'}</button></div><p>${es?'Comprueba sustituciones, clases puntuales y cierres. Edita cualquier excepción antes de confirmar.':'Check cover, one-off lessons and school closures. Edit any exceptions before confirming the remaining classes.'}</p>${DAYS.map((_,i)=>{const date=addDays(state.week,i),rows=pending.filter(l=>l.date===date);return rows.length?`<details class="exception-day" ${i===0?'open':''}><summary>${esc(nameDate(date))} · ${rows.length}</summary>${rows.map(l=>`<button class="task-result" data-edit="${esc(l.id)}"><span><strong>${esc(l.label)}</strong><small>${esc(teacher(l.teacherId)?.name||tr('unresolved','Unassigned'))} · ${esc(lessonPlace(l))}</small></span><span>${time(l.startMinutes)}–${time(l.endMinutes)}</span></button>`).join('')}</details>`:''}).join('')}</section>`;
}

function contrast(hex){if(!/^#[\da-f]{6}$/i.test(hex))return '#203449';let v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);const luminance=v[0]*.2126+v[1]*.7152+v[2]*.0722;return (luminance+.05)/.05>=1.05/(luminance+.05)?'#000000':'#ffffff'}
function lessonTracks(items){
  const ends=[],byId=new Map();
  for(const l of [...items].sort((a,b)=>a.startMinutes-b.startMinutes||a.endMinutes-b.endMinutes||String(a.id).localeCompare(String(b.id)))){
    let track=ends.findIndex(end=>end<=l.startMinutes);if(track<0)track=ends.length;
    ends[track]=l.endMinutes;byId.set(l.id,track);
  }
  return {count:Math.max(1,ends.length),byId};
}
function lessonStatus(l,conflict=false){
  return [l.status==='cancelled'?(lang==='es'?'Cancelada':'Cancelled'):l.status==='unresolved'||!l.approved?(lang==='es'?'Pendiente':'Pending'):(lang==='es'?'Programada':'Scheduled'),conflict?(lang==='es'?'Conflicto':'Conflict'):''].filter(Boolean).join(' · ');
}
const viewKey='swift-timetable-view-v1';
let viewReady=false;
function restoreWorkspaceView(){
  let saved=null;try{saved=JSON.parse(sessionStorage.getItem(viewKey)||'null')}catch(_){}
  if(saved&&E.validDate(saved.week)&&monday(saved.week)===saved.week&&state.weeks[saved.week])state.week=saved.week;
  if(saved&&['all','0','1','2','3','4'].includes(saved.day)&&['overview','fit','compact','normal','wide'].includes(saved.zoom)){dayFilter=saved.day;zoom=saved.zoom;}
  else if(compactMobileLayout()){dayFilter=firstTeachingDay();zoom='fit';}
  if(saved&&['en','es'].includes(saved.lang)){lang=saved.lang;state.lang=lang;}
  viewReady=true;
}
function rememberWorkspaceView(){if(!connectedMode||!viewReady)return;try{sessionStorage.setItem(viewKey,JSON.stringify({week:state.week,day:dayFilter,zoom,lang}))}catch(_){}}
function render(){syncMobileSurface();setMobileGridFocus(mobileGridFocus);rememberWorkspaceView();document.documentElement.lang=lang;document.querySelectorAll('[data-t]').forEach(x=>{if(!x.dataset.en)x.dataset.en=x.textContent;x.textContent=tr(x.dataset.t,x.dataset.en)});$('language').textContent=lang==='en'?'ES':'EN';$('week').value=state.week;$('weekTitle').textContent=nameDate(state.week,true)+' – '+nameDate(addDays(state.week,4),true);$('undo').disabled=!undo.length;$('redo').disabled=!redo.length;$('newLesson').disabled=published;$('duplicate').disabled=published;$('draftLabel').textContent=published?tr('published','LOCAL PUBLISHED'):current().demo?tr('demo','DEMO DATA'):tr('draft','LOCAL DRAFT');$('noticeText').textContent=published?tr('publishedNotice','Read-only local published copy.'):current().demo?tr('demoNotice','Illustrative lesson data — not the official timetable.'):tr('draftNotice','Changes stay in this browser; nothing is sent to teachers.');$('publish').disabled=published;$('showPublished').textContent=published?tr('editDraft','Edit draft'):tr('publishedView','View published');$('showPublished').disabled=!current().published&&!published;document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('active',x.dataset.tab===activeTab);if(x.dataset.tab==='rules')x.textContent=lang==='es'?'Reglas de importación':'Import rules'});const agenda=mobileAgendaMode()&&activeTab==='grid';$('agenda').hidden=!agenda;$('viewbar').hidden=activeTab!=='grid'||agenda;$('sheetScroll').hidden=activeTab!=='grid'||agenda;$('sheetTools').hidden=activeTab!=='grid'||agenda;$('panel').hidden=activeTab==='grid';$('day').innerHTML=option('all',tr('allDays','Whole week'),dayFilter)+DAYS.map((d,i)=>option(i,nameDate(addDays(state.week,i),true),dayFilter)).join('');$('filter').innerHTML=option('all',tr('allTeachers','All teachers'),teacherFilter)+state.teachers.map(t=>option(t.id,t.name,teacherFilter)).join('');$('zoom').innerHTML=['overview','fit','compact','normal','wide'].map((v,i)=>option(v,tr(v,['Overview','Fit day','Compact','Standard','Wide'][i]),zoom)).join('');$('dayNav').innerHTML=['all',...DAYS.map((_,i)=>String(i))].map(d=>`<button data-day="${d}" class="${dayFilter===d?'active':''}" aria-pressed="${dayFilter===d}">${d==='all'?(lang==='es'?'Semana':'Week'):esc(new Date(addDays(state.week,Number(d))+'T12:00:00Z').toLocaleDateString(lang==='es'?'es-ES':'en-GB',{weekday:'short',day:'numeric'}))}</button>`).join('');$('workspace').classList.toggle('hide-hours',!hoursVisible);$('toggleHours').textContent=hoursVisible?(lang==='es'?'Ocultar horas':'Hide hours'):(lang==='es'?'Mostrar horas':'Show hours');$('toggleHours').setAttribute?.('aria-expanded',String(hoursVisible));let v=published?E.validate(shown(),{...settings(),knownTeacherIds:(current().published.teachers||state.teachers).map(t=>t.id),knownOffsiteLocationIds:(current().published.sites||state.sites).map(s=>s.id),contracts:Object.fromEntries((current().published.teachers||state.teachers).filter(t=>Number.isInteger(t.contract)).map(t=>[t.id,{[state.week]:t.contract}])),holidays:current().published.holidays||[],overrides:current().published.overrides||{}}):validation();if(agenda)renderMobileAgenda(v);else if(activeTab==='grid')renderGrid(v);else renderPanel(v);renderSide(v);$('saveState').textContent=storageOK?tr('saved','Saved locally'):tr('unsaved','Local storage unavailable — export a backup');if(!agenda)renderSheetTools();let rc=reviewCounts(v),summary=attentionSummary(v),n=summary.total;const attention=$('attentionTab');attention.textContent=(compactMobileLayout()?(lang==='es'?'Revisar':'Review'):tr('attention','Needs attention'))+(n?' ('+n+')':'');attention.setAttribute?.('aria-label',tr('attention','Needs attention')+(n?' ('+n+')':''));$('hoursTab').textContent=mobileAgendaMode()?(lang==='es'?'Profesores':'Teachers'):compactMobileLayout()?(lang==='es'?'Horas':'Hours'):tr('hours','Teacher hours');$('mobileUndo').textContent=tr('undo','Undo');$('mobileRedo').textContent=tr('redo','Redo');$('mobilePrepare').textContent=tr('prepareWeek','Prepare next week');$('mobileUndo').disabled=$('undo').disabled;$('mobileRedo').disabled=$('redo').disabled;$('mobilePrepare').disabled=$('duplicate').disabled;$('mobileViewToggle').textContent=lang==='es'?'Opciones':'View options';$('mobileAgendaToggle').textContent=lang==='es'?'Vista diaria':'Daily agenda';setMobileGridFocus(mobileGridFocus);attention.classList.toggle('has-attention',summary.total>0);attention.title=summary.sourceChecks?(lang==='es'?summary.sourceChecks+' comprobaciones del documento aparte':summary.sourceChecks+' separate source-document tasks'):'';$('count').textContent=shown().length+' '+tr('lessons','lessons')+' · '+summary.lessons+' '+(lang==='es'?'clases por revisar':'lesson records to review')+(summary.sourceChecks?' · '+summary.sourceChecks+' '+(lang==='es'?'comprobaciones del documento':'source checks'):'');}
function laneKey(l){return l.delivery==='onsite'&&/^room-(?:[1-9]|1[0-2])$/.test(l.roomId)?l.roomId:l.delivery==='external'?'external':l.delivery==='online'?'online':'unresolved'}

// The grid is the primary editor. Selection and clipboard are tab-local view
// state only; every actual timetable edit uses change() and revision-safe autosave.
let sheetSlot=null,sheetGroup=[],sheetGroupWeek=null,sheetAnchor=null,sheetClipboard=null,quickTeacher=null,quickInputKey=null,showFreeRooms=false;
function resetSheetSelection(){selection=null;sheetSlot=null;sheetGroup=[];sheetGroupWeek=null;sheetAnchor=null;quickTeacher=null;showFreeRooms=false}
function selectedLessons(){
  const ids=new Set(sheetGroupWeek===state.week&&sheetGroup.includes(selection)?sheetGroup:selection?[selection]:[]);
  return shown().filter(l=>ids.has(l.id));
}
function isSheetSelected(id){return selection===id||sheetGroupWeek===state.week&&sheetGroup.includes(selection)&&sheetGroup.includes(id)}
function selectSheetLesson(id,extend=false,range=false){
  const l=shown().find(x=>x.id===id);if(!l)return false;
  sheetSlot=null;quickTeacher=null;showFreeRooms=false;
  const previous=sheetGroupWeek===state.week?selectedLessons().map(x=>x.id):[];
  if(range&&sheetAnchor&&sheetAnchor.date===l.date&&E.ROOM_IDS.includes(sheetAnchor.roomId)&&E.ROOM_IDS.includes(l.roomId)){
    const lo=Math.min(E.ROOM_IDS.indexOf(sheetAnchor.roomId),E.ROOM_IDS.indexOf(l.roomId)),hi=Math.max(E.ROOM_IDS.indexOf(sheetAnchor.roomId),E.ROOM_IDS.indexOf(l.roomId)),start=Math.min(sheetAnchor.startMinutes,l.startMinutes),end=Math.max(sheetAnchor.endMinutes,l.endMinutes);
    sheetGroup=shown().filter(x=>x.date===l.date&&x.delivery==='onsite'&&E.ROOM_IDS.indexOf(x.roomId)>=lo&&E.ROOM_IDS.indexOf(x.roomId)<=hi&&x.startMinutes<end&&x.endMinutes>start&&(teacherFilter==='all'||x.teacherId===teacherFilter)).map(x=>x.id);
  }else if(extend){sheetGroup=previous.includes(id)?previous.filter(x=>x!==id):[...previous,id];sheetAnchor=l}
  else {sheetGroup=[id];sheetAnchor=l}
  sheetGroupWeek=state.week;selection=sheetGroup.includes(id)?id:sheetGroup[0]||null;
  clearRoomHighlights();document.querySelectorAll('.selected-slot').forEach(el=>el.remove());document.querySelectorAll('.lesson').forEach(el=>el.classList.toggle('selected',isSheetSelected(el.dataset.id)));renderSheetTools();return true;
}
function selectSheetSlot(target){
  if(published||!target||target.delivery!=='onsite'||!E.ROOM_IDS.includes(target.roomId))return false;
  const end=target.end??Math.min(1320,target.start+60);
  if(!E.validDate(target.date)||target.date<state.week||target.date>addDays(state.week,4)||!Number.isInteger(target.start)||target.start<480||end>1320||end<=target.start||target.start%30||end%30)return false;
  resetSheetSelection();sheetSlot={...target,end,week:state.week};render();$('sheet').focus?.({preventScroll:true});return true;
}
function usableSlot(){return !published&&sheetSlot?.week===state.week?sheetSlot:null}
function selectionAvailability(){
  const rows=selectedLessons(),l=rows.length===1?rows[0]:null,t=usableSlot();
  if(l&&l.status!=='cancelled')return {date:l.date,start:l.startMinutes,end:l.endMinutes,check:slotCheck(l.date,l.startMinutes,l.endMinutes,l.id),lesson:l};
  if(t)return {...t,check:slotCheck(t.date,t.start,t.end)};
  return null;
}
function clearRoomHighlights(){document.querySelectorAll('.free-room-highlight').forEach(el=>el.remove())}
function toggleRoomHighlights(){
  if(!selectionAvailability())return;
  showFreeRooms=!showFreeRooms;render();
}
function teacherOnlyConfirmation(l,id){
  const w=current(),kind=E.classify(l.label),checks=lessonSourceChecks(l,w),c=w.importResult?.candidates.find(c=>c.id===l.sourceCandidateId),allowed=new Set(['UNRESOLVED_TEACHER_OR_STATUS','CANCELLATION_STATUS_REVIEW']);
  if(l.status!=='unresolved'||!kind||kind.type!==l.type||kind.type==='individual'&&!kind.individualLabel||E.teacherOptional(l)||closureDates(w).includes(l.date)||l.sourceCandidateId&&!c||checks.some(r=>!allowed.has(r.code)))return false;
  if(c&&(c.flags||[]).some(code=>!allowed.has(code)&&!E.annotationReviewCode(code)&&!w.importResult.review.some(r=>r.candidateId===c.id&&r.code===code&&w.reviewResolutions[r.id]?.reason)))return false;
  const candidate={...l,teacherId:id,status:'scheduled',approved:true};
  if(E.isIbc(l.label)&&l.delivery!=='external'||!E.validate([candidate],settings()).publishable)return false;
  const check=slotCheck(l.date,l.startMinutes,l.endMinutes,l.id);
  if(check.teachers.find(t=>t.id===id)?.status!=='clear'||l.delivery==='onsite'&&check.rooms.find(t=>t.id===l.roomId)?.status!=='clear')return false;
  if(w.lessons.some(x=>x.id!==l.id&&x.status!=='cancelled'&&x.groupId&&x.groupId===l.groupId&&E.intersects(x,l)))return false;
  return true;
}
const compactMobileQuery='(max-width:700px), (max-width:1000px) and (max-height:500px) and (pointer:coarse)';
function compactMobileLayout(){return globalThis.matchMedia?.(compactMobileQuery).matches===true;}
// The phone agenda is a separate read/edit surface over the same authenticated state.
// Only explicit editor actions can change a lesson; no grid gestures are attached here.
let mobileUseGrid=false,mobileLocation='all';
function mobileAgendaMode(){return compactMobileLayout()&&!mobileUseGrid;}
function syncMobileSurface(){
  const enabled=mobileAgendaMode();
  document.body?.classList.toggle('mobile-agenda-ui',enabled);
  if(enabled&&activeTab==='grid'&&!['0','1','2','3','4'].includes(dayFilter)){
    const first=firstTeachingDay();dayFilter=first==='all'?'0':first;
  }
}
function setMobileSurface(grid){
  mobileUseGrid=!!grid;setMobileGridFocus(false);setMobileEditOpen(false);resetSheetSelection();
  activeTab='grid';mobileLocation='all';$('mobileViewToggle').setAttribute?.('aria-expanded','false');
  if(grid){zoom='fit';$('sheetScroll').scrollTop=0;$('sheetScroll').scrollLeft=0;}
  render();if(typeof window!=='undefined')window.scrollTo(0,0);
}
function agendaLocationOptions(){
  const es=lang==='es',sites=published?(current().published?.sites||state.sites):state.sites;
  return [{id:'all',name:es?'Todos los lugares':'All locations'},...E.ROOM_IDS.map((id,i)=>({id:'room:'+id,name:tr('room','Room')+' '+(i+1)})),{id:'online',name:tr('online','Online')},{id:'external',name:es?'Todos los externos':'All offsite'},...sites.map(s=>({id:'site:'+s.id,name:s.name})),{id:'unassigned',name:tr('unresolved','Unassigned')}];
}
function agendaLocationMatches(l,filter){
  if(filter==='all')return true;
  if(filter==='external')return l.delivery==='external';
  if(filter==='online')return l.delivery==='online';
  if(filter==='unassigned')return laneKey(l)==='unresolved';
  if(filter.startsWith('room:'))return l.delivery==='onsite'&&l.roomId===filter.slice(5);
  if(filter.startsWith('site:'))return l.delivery==='external'&&l.offsiteLocationId===filter.slice(5);
  return false;
}
function mobileAgendaRows(date,teachers=teacherFilter,location=mobileLocation){
  return shown().filter(l=>l.date===date&&(teachers==='all'||l.teacherId===teachers)&&agendaLocationMatches(l,location)).sort((a,b)=>a.startMinutes-b.startMinutes||a.endMinutes-b.endMinutes||lessonPlace(a).localeCompare(lessonPlace(b),undefined,{numeric:true})||String(a.label).localeCompare(String(b.label)));
}
function renderMobileAgenda(v){
  const es=lang==='es',date=addDays(state.week,Number(dayFilter)),registry=published?(current().published?.teachers||state.teachers):state.teachers;
  const locations=agendaLocationOptions();
  if(!locations.some(l=>l.id===mobileLocation))mobileLocation='all';
  if(teacherFilter!=='all'&&!registry.some(t=>t.id===teacherFilter))teacherFilter='all';
  $('agendaDays').innerHTML=DAYS.map((_,i)=>{const d=addDays(state.week,i),short=new Date(d+'T12:00:00Z').toLocaleDateString(es?'es-ES':'en-GB',{weekday:'short',timeZone:'UTC'});return `<button type="button" data-agenda-day="${i}" aria-pressed="${dayFilter===String(i)}" aria-label="${esc(nameDate(d))}"><span>${esc(short)}</span><strong>${Number(d.slice(8))}</strong></button>`}).join('');
  $('agendaTeacher').innerHTML=option('all',tr('allTeachers','All teachers'),teacherFilter)+registry.map(t=>option(t.id,t.name,teacherFilter)).join('');
  $('agendaLocation').innerHTML=locations.map(l=>option(l.id,l.name,mobileLocation)).join('');
  $('agendaTeacherLabel').textContent=es?'Profesor':'Teacher';$('agendaLocationLabel').textContent=es?'Lugar':'Location';
  $('agendaSearch').textContent=tr('findClass','Find class');$('agendaAvailability').textContent=es?'Disponibilidad':'Availability';
  $('agendaGrid').textContent=es?'Cuadrícula':'Grid view';$('agendaPublished').textContent=published?tr('editDraft','Edit draft'):tr('publishedView','View published');
  $('agendaPublished').hidden=!current().published&&!published;
  $('agendaDate').textContent=nameDate(date);
  const w=published?current().published:current(),closed=closureDates(w||{}).includes(date);
  const rows=mobileAgendaRows(date),errors=new Set(v.issues.filter(i=>i.severity==='error'&&i.code.includes('OVERLAP')).flatMap(i=>i.lessonIds));
  $('agendaSummary').textContent=rows.length+' '+(es?(rows.length===1?'clase':'clases'):(rows.length===1?'lesson':'lessons'));
  $('agendaClosure').hidden=!closed;$('agendaClosure').textContent=es?'Centro cerrado / festivo. Comprueba las excepciones.':'School closure / holiday. Check any scheduled exceptions.';
  $('agendaClear').hidden=teacherFilter==='all'&&mobileLocation==='all';$('agendaClear').textContent=es?'Quitar filtros':'Clear filters';
  let html='',last=null;
  for(const l of rows){
    if(l.startMinutes!==last){if(last!==null)html+='</div></section>';last=l.startMinutes;html+=`<section class="agenda-time-group"><h3>${time(last)}</h3><div class="agenda-entries">`;}
    const t=teacher(l.teacherId),color=/^#[0-9a-f]{6}$/i.test(t?.colour||'')?t.colour:'#e8e4d7',conflict=errors.has(l.id),pending=l.status==='unresolved'||!l.approved,status=lessonStatus(l,conflict);
    const person=t?.name||(E.teacherOptional(l)?(es?'Sin profesor requerido':'No teacher required'):tr('unresolved','Unassigned'));
    const tag=published?'div':'button',attrs=` data-agenda-id="${esc(l.id)}" ${published?'tabindex="-1"':'type="button"'} aria-label="${esc(l.label+' · '+person+' · '+lessonPlace(l)+' · '+time(l.startMinutes)+'–'+time(l.endMinutes)+' · '+status)}"`;
    html+=`<${tag}${attrs} class="agenda-entry"><span class="agenda-entry-main"><strong>${esc(l.label+(l.online&&l.delivery!=='online'?' · O.L.':''))}</strong><span class="agenda-person"><span class="agenda-swatch" style="background:${color}" aria-hidden="true"></span>${esc(person)}</span><span class="agenda-place">${esc(lessonPlace(l))} · ${time(l.startMinutes)}–${time(l.endMinutes)}</span>${l.notes?`<span class="agenda-note">${esc(l.notes)}</span>`:''}</span><span class="agenda-entry-end">${pending||l.status==='cancelled'||conflict?`<span class="agenda-status ${conflict?'conflict':l.status==='cancelled'?'cancelled':'pending'}">${esc(status)}</span>`:''}${published?'':'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m6 3 5 5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</span></${tag}>`;
  }
  if(last!==null)html+='</div></section>';
  $('agendaList').innerHTML=html||`<p class="agenda-empty">${teacherFilter!=='all'||mobileLocation!=='all'?(es?'No hay clases con estos filtros.':'No lessons match these filters.'):(es?'No hay clases programadas para este día.':'No lessons scheduled for this day.')}</p>`;
}

let mobileGridFocus=false;
function setMobileGridFocus(on){
  mobileGridFocus=!!on&&compactMobileLayout()&&activeTab==='grid';
  document.body?.classList.toggle('mobile-grid-focus',mobileGridFocus);
  $('mobileFocus').textContent=mobileGridFocus?(lang==='es'?'Salir':'Exit focus'):(lang==='es'?'Ampliar':'Focus');
  $('mobileFocus').setAttribute?.('aria-pressed',String(mobileGridFocus));
  $('mobileFocus').setAttribute?.('aria-label',mobileGridFocus?(lang==='es'?'Salir de vista ampliada':'Exit timetable focus'):(lang==='es'?'Ampliar horario':'Focus timetable'));
}
let mobileEditOpen=false;
function setMobileEditOpen(open){mobileEditOpen=!!open;$('sheetTools').classList.toggle('mobile-edit-open',mobileEditOpen);$('mobileEditToggle').setAttribute?.('aria-expanded',String(mobileEditOpen));}
function renderSheetTools(){
  const rows=selectedLessons(),l=rows.length===1?rows[0]:null,t=usableSlot(),es=lang==='es',edit=!published&&(!!l||!!t);
  const pos=l?nameDate(l.date,true)+' · '+lessonPlace(l)+' · '+time(l.startMinutes):t?nameDate(t.date,true)+' · '+tr('room','Room')+' '+t.roomId.slice(5)+' · '+time(t.start)+'–'+time(t.end):rows.length?rows.length+(es?' clases seleccionadas':' lessons selected'):(es?'Selecciona una celda':'Select a cell');
  $('sheetSelection').textContent=compactMobileLayout()&&l?l.label+' · '+lessonPlace(l)+' · '+time(l.startMinutes):pos;const inputKey=JSON.stringify([state.week,l?.id,l?.label,t?.date,t?.roomId,t?.start,t?.end,rows.map(x=>x.id)]);if(inputKey!==quickInputKey){$('quickCode').value=l?.label||'';quickInputKey=inputKey;setMobileEditOpen(false);}$('quickCode').disabled=!edit;$('quickCode').placeholder=es?'Código de clase':'Class code';$('quickApply').disabled=!edit;$('quickApply').textContent=es?'Aplicar':'Apply';
  $('sheetTools').classList.toggle('has-selection',edit||rows.length>0);$('mobileEditToggle').disabled=published||!edit; if(!edit)setMobileEditOpen(false);$('mobileEditToggle').textContent=es?'Más':'More';$('quickDetails').disabled=!edit;$('quickDetails').textContent=es?'Detalles':'Details';$('quickCancel').disabled=published||!l||l.status==='cancelled';$('quickCancel').textContent=es?'Cancelar clase':'Cancel lesson';
  $('quickCopy').disabled=published||!rows.length;$('quickCopy').textContent=es?'Copiar':'Copy';$('quickPaste').disabled=!t||!sheetClipboard;$('quickPaste').textContent=es?'Pegar':'Paste';
  $('paletteTitle').textContent=es?'Profesor':'Teacher';$('sheetHelp').textContent=touchGridMode()?'':(es?'Doble clic: detalles · Ctrl+C / Ctrl+V':'Double-click: details · Ctrl+C / Ctrl+V');$('touchScrollHint').hidden=!touchGridMode()&&!compactMobileLayout();$('touchScrollHint').textContent=es?'Desliza para navegar. Toca una clase para editar.':'Swipe to scroll. Tap a lesson to edit.';
  const registry=published?(current().published?.teachers||state.teachers):state.teachers,availability=selectionAvailability(),check=availability?.check;
  $('quickRooms').disabled=published||!check?.valid||check.closed;$('quickRooms').textContent=showFreeRooms?(es?'Ocultar aulas libres':'Hide free rooms'):(es?'Ver aulas libres':'Show free rooms');$('quickRooms').setAttribute?.('aria-pressed',String(showFreeRooms));
  $('selectionHelp').textContent=check?.valid?(es?'Sin conflicto registrado: ':'No recorded clash: ')+check.teachers.filter(x=>x.status==='clear').length+(es?' profesores · ':' teachers · ')+check.rooms.filter(x=>x.status==='clear').length+(es?' aulas. Comprueba ausencias y desplazamientos.':' rooms. Check absences and travel.') : '';
  $('teacherPalette').innerHTML=registry.map(t=>{const color=/^#[0-9a-f]{6}$/i.test(t.colour||'')?t.colour:'#e8e4d7',active=l?.teacherId===t.id||!!sheetSlot&&quickTeacher===t.id;const status=check?.teachers.find(x=>x.id===t.id)?.status,weekHours=dailyTeacherMinutes(shown(),state.week,t.id).reduce((a,b)=>a+b,0);return '<button data-quick-teacher="'+esc(t.id)+'" class="'+(status==='busy'?'teacher-busy':status==='uncertain'?'teacher-uncertain':'')+'" title="'+esc(t.name+' · '+hours(weekHours)+' h · '+(status?slotStatus(status):''))+'" style="background:'+color+';color:'+contrast(color)+'" aria-pressed="'+active+'" '+(published||(!rows.length&&!usableSlot())?'disabled':'')+'>'+esc(t.name)+(status==='busy'?' ×':status==='uncertain'?' ?':'')+'</button>'}).join('');
}
function quickGroup(label,kind){return kind.type==='group'?'group:'+kind.groupCode:null}
function applyQuickCode(value,teacherId=quickTeacher){
  if(published)return false;
  const label=String(value||'').trim(),kind=E.classify(label),rows=selectedLessons(),l=rows.length===1?rows[0]:null,t=usableSlot(),w=current();
  if(!label||label.length>100)return false;
  if(l&&label===l.label)return true;
  if(!kind||kind.type==='individual'&&!kind.individualLabel){toast(lang==='es'?'Usa Detalles para un código no reconocido.':'Use Details for an unfamiliar or incomplete class code.');return false}
  if(E.isIbc(label)&&(l?l.delivery:t?.delivery)!=='external'){toast('IBC lessons require an offsite location. Use Details.');return false}
  if(l){
    if(l.status!=='scheduled'||!l.approved||requiresImportReview(l)||kind.type!==l.type){toast(lang==='es'?'Usa Detalles para confirmar o cambiar el tipo.':'Use Details to confirm a lesson or change its type.');return false}
    if(kind.type==='activity'&&!l.teacherId){toast(lang==='es'?'Usa Detalles para modificar actividades sin profesor.':'Use Details to change activities without an assigned teacher.');return false;}
    change(()=>{l.label=label;l.groupId=quickGroup(label,kind);if(kind.type==='activity'){if(E.isLevelTest(label)){l.activity='Level Test';l.ignored=false;}else if(E.isPreTest(label)){l.activity='Pre-test';l.ignored=false;}else if(['Level Test','Pre-test'].includes(l.activity)){l.activity=null;l.ignored=false;}}});return true;
  }
  if(!t||!teacher(teacherId)){toast(lang==='es'?'Escribe el código y elige un profesor.':'Type a code and choose a teacher.');return false}
  if(kind.type==='activity'){toast('Use Details for special activities.');return false}
  const check=slotCheck(t.date,t.start,t.end),room=check.rooms.find(x=>x.id===t.roomId);
  if(!check.valid||check.closed||room?.status!=='clear'){toast('Choose an empty classroom slot on a teaching day.');return false}
  const id=uid();change(()=>{w.lessons.push({id,date:t.date,label,type:kind.type,groupId:quickGroup(label,kind),teacherId,delivery:'onsite',roomId:t.roomId,offsiteLocationId:null,startMinutes:t.start,endMinutes:t.end,status:'scheduled',approved:true,online:false,ignored:false,activity:null,notes:''});resetSheetSelection();selection=id;sheetGroup=[id];sheetGroupWeek=state.week});return true;
}
function assignSheetTeacher(id){
  if(published||!teacher(id))return false;
  const rows=selectedLessons(),t=usableSlot();
  if(t){const code=$('quickCode').value;quickTeacher=id;if(code.trim())return applyQuickCode(code,id);for(const b of $('teacherPalette').querySelectorAll('[data-quick-teacher]'))b.setAttribute('aria-pressed',String(b.dataset.quickTeacher===id));$('quickCode').focus();return true}
  if(!rows.length)return false;
  if(rows.length===1&&rows[0].status==='unresolved'&&teacherOnlyConfirmation(rows[0],id)){const l=rows[0];if(!confirm((lang==='es'?'¿Confirmar ':'Confirm ')+l.label+(lang==='es'?' con ':' with ')+teacher(id).name+'?'))return false;change(()=>{l.teacherId=id;l.approved=true;l.status='scheduled';l.copiedForReview=false;if(l.sourceCandidateId){const reason='Administrator assigned a teacher and confirmed this lesson.';current().dispositions[l.sourceCandidateId]={action:'accepted',reason};for(const r of lessonSourceChecks(l))current().reviewResolutions[r.id]={reason};}});return true;}
  if(rows.some(l=>l.status!=='scheduled'||!l.approved||requiresImportReview(l)||E.teacherOptional(l)&&!l.teacherId)){toast('Use Details for pending, cancelled or non-teaching lessons.');return false}
  if(rows.every(l=>l.teacherId===id))return true;
  const clashes=rows.some(l=>slotCheck(l.date,l.startMinutes,l.endMinutes,l.id).teachers.find(t=>t.id===id)?.status==='busy')||rows.some((l,i)=>rows.slice(i+1).some(x=>E.intersects(l,x)));if(clashes&&!confirm(lang==='es'?'Este profesor tiene un conflicto. ¿Asignar de todos modos?':'This teacher has a timetable clash. Assign anyway?'))return false;
  change(()=>{for(const l of rows)l.teacherId=id});return true;
}
function copySheetLessons(){
  if(published)return false;const rows=selectedLessons();
  if(!rows.length||rows.some(l=>l.delivery!=='onsite'||!E.ROOM_IDS.includes(l.roomId)||!l.approved||l.status!=='scheduled'||requiresImportReview(l))){toast('Copy confirmed classroom lessons only.');return false}
  const origin=rows.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.startMinutes-b.startMinutes||E.ROOM_IDS.indexOf(a.roomId)-E.ROOM_IDS.indexOf(b.roomId))[0];
  const baseDay=DAYS.findIndex((_,i)=>addDays(state.week,i)===origin.date),baseRoom=Math.min(...rows.map(l=>E.ROOM_IDS.indexOf(l.roomId))),baseStart=Math.min(...rows.map(l=>l.startMinutes));
  if(baseDay<0)return false;
  sheetClipboard=rows.map(l=>({day:DAYS.findIndex((_,i)=>addDays(state.week,i)===l.date)-baseDay,room:E.ROOM_IDS.indexOf(l.roomId)-baseRoom,start:l.startMinutes-baseStart,duration:l.endMinutes-l.startMinutes,label:l.label,type:l.type,groupId:l.groupId,teacherId:l.teacherId,online:!!l.online,ignored:!!l.ignored,activity:l.activity||null,notes:normalCopyNote(l.notes)&&!datedNote(l.notes)&&normalCopyNote(matchingEarlier(l,state.week)?.notes)===normalCopyNote(l.notes)?l.notes:''}));
  renderSheetTools();toast(rows.length+(lang==='es'?' clases copiadas. Selecciona el destino.':' lessons copied. Select the destination.'));return true;
}
function pasteSheetLessons(target=usableSlot()){
  if(published||!target||!sheetClipboard?.length||target.delivery!=='onsite')return false;
  const day=DAYS.findIndex((_,i)=>addDays(state.week,i)===target.date),room=E.ROOM_IDS.indexOf(target.roomId),w=current(),newRows=[];
  if(day<0||room<0)return false;
  for(const item of sheetClipboard){
    const d=day+item.day,r=room+item.room,start=target.start+item.start,end=start+item.duration,date=addDays(state.week,d),roomId=E.ROOM_IDS[r];
    if(d<0||d>4||!roomId||start<480||end>1320||!teacher(item.teacherId)&&!E.teacherOptional(item)||E.isIbc(item.label)){toast('The copied range does not fit the timetable.');return false}
    const check=slotCheck(date,start,end);
    if(!check.valid||check.closed||check.rooms.find(x=>x.id===roomId)?.status!=='clear'||newRows.some(x=>x.date===date&&x.roomId===roomId&&x.startMinutes<end&&x.endMinutes>start)){toast('Paste would overwrite an occupied or closed slot. Nothing pasted.');return false}
    const {day:_d,room:_r,start:_s,duration:_duration,...lesson}=item;
    newRows.push({...lesson,id:uid(),date,startMinutes:start,endMinutes:end,delivery:'onsite',roomId,offsiteLocationId:null,status:'scheduled',approved:true,notes:lesson.notes||''});
  }
  change(()=>{w.lessons.push(...newRows);resetSheetSelection();sheetGroup=newRows.map(l=>l.id);sheetGroupWeek=state.week;selection=sheetGroup[0]});return true;
}
function quickDetails(){if(published)return;const rows=selectedLessons(),t=usableSlot();if(rows.length===1)openEditor(rows[0]);else if(t)openEditor(null,{...t,teacherId:quickTeacher||null})}
function quickCancel(){if(published)return;const rows=selectedLessons();if(rows.length!==1||rows[0].status==='cancelled')return;const l=rows[0];if(!confirm(lang==='es'?'¿Cancelar esta clase?':'Cancel this lesson?'))return;
  change(()=>{l.status='cancelled';l.approved=true;if(l.sourceCandidateId){const reason='Administrator cancelled this class.';current().dispositions[l.sourceCandidateId]={action:'accepted',reason};for(const r of lessonSourceChecks(l))current().reviewResolutions[r.id]={reason}}});
}

function touchGridMode(){return globalThis.matchMedia?.('(pointer: coarse), (hover: none)').matches===true;}
let gridPointerType='mouse',gridTouch=null;
function directGridGestures(){return !touchGridMode()&&gridPointerType==='mouse';}
function renderGrid(v){let sheet=$('sheet'),scroll=$('sheetScroll'),left=scroll.scrollLeft,top=scroll.scrollTop,slot=zoom==='overview'?Math.max(14,Math.min(24,Math.floor(((scroll.clientHeight||720)-49)/28))):zoom==='fit'?Math.max(19,Math.min(32,Math.floor(((scroll.clientHeight||720)-66)/28))):zoom==='compact'?26:zoom==='wide'?39:32,width=zoom==='overview'?Math.max(18,Math.min(40,Math.floor(((scroll.clientWidth||1180)-65-20)/(dayFilter==='all'?72:14)))):zoom==='fit'?Math.max(48,Math.min(110,Math.floor(((scroll.clientWidth||1180)-65-150)/12))):zoom==='compact'?62:zoom==='wide'?110:86;document.documentElement.style.setProperty('--slot',slot+'px');sheet.classList.toggle('overview',zoom==='overview');const roomAssist=showFreeRooms?selectionAvailability():null;const errorIds=new Set(v.issues.filter(i=>i.severity==='error'&&i.code.includes('OVERLAP')).flatMap(i=>i.lessonIds));let list=shown().filter(l=>teacherFilter==='all'||l.teacherId===teacherFilter);let html=`<div class="clock"><div class="heading">${tr('start','TIME')}</div>${Array.from({length:28},(_,i)=>`<div class="time ${i%2===0?'hour':''}">${time(480+i*30)}</div>`).join('')}</div>`;
for(let i=0;i<5;i++){if(dayFilter!=='all'&&Number(dayFilter)!==i)continue;let date=addDays(state.week,i),ls=list.filter(l=>l.date===date),holiday=(published?current().published.holidays||[]:current().holidays).includes(date),lanes=E.ROOM_IDS.map((id,j)=>{const tracks=lessonTracks(ls.filter(l=>laneKey(l)===id));return {key:id,label:String(j+1),width:tracks.count===1?width:Math.max(width,zoom==='overview'?28:64)*tracks.count,tracks:tracks.count};});for(let key of ['external','online','unresolved']){let items=ls.filter(l=>laneKey(l)===key);if(key==='unresolved'&&!items.length)continue;let tracks=[];for(let l of items.sort((a,b)=>a.startMinutes-b.startMinutes)){let t=tracks.findIndex(end=>end<=l.startMinutes);if(t<0)t=tracks.length;tracks[t]=l.endMinutes;l={...l,track:t};}let n=Math.max(1,tracks.length);lanes.push({key,label:tr(key==='external'?'offsite':key,key==='external'?'Offsite':key==='online'?'Online':'Unassigned'),width:Math.max(width,zoom==='overview'?width:zoom==='fit'?75:105)*n,tracks:n})}html+=`<section class="day"><div class="dayhead"><div class="dayname">${esc(nameDate(date))}${holiday?`<span class="warn">${(lang==='es'?'FESTIVO':'FESTIVO')}</span>`:''}</div><div class="roomheads">${lanes.map(l=>`<div class="roomhead ${l.key.startsWith('room-')?'':'off'}" style="width:${l.width}px">${esc(l.label)}</div>`).join('')}</div></div><div class="lanes">`;
for(let lane of lanes){html+=`<div class="lane ${lane.key.startsWith('room-')?'':'off'} ${holiday?'holiday':''}" data-date="${date}" data-lane="${lane.key}" style="width:${lane.width}px">`;let inLane=ls.filter(l=>laneKey(l)===lane.key).sort((a,b)=>a.startMinutes-b.startMinutes),packing=lessonTracks(inLane);for(let l of inLane){let y=(l.startMinutes-480)/30*slot,h=(l.endMinutes-l.startMinutes)/30*slot;if(y<0||y+h>slot*28||h<=0)continue;let t=teacher(l.teacherId),sourceColour=l.status==='unresolved'&&l.sourceCandidateId?current().importResult?.candidates.find(c=>c.id===l.sourceCandidateId)?.sourceColour:null,color=l.status==='unresolved'&&sourceColour==='#d9ead3'?'#d9ead3':/^#[0-9a-f]{6}$/i.test(t?.colour||'')?t.colour:/^#[0-9a-f]{6}$/i.test(sourceColour||'')?sourceColour:'#e8e4d7';let track=packing.byId.get(l.id)||0,n=packing.count;const status=lessonStatus(l,errorIds.has(l.id)),indicator=l.status==='cancelled'?'× ':l.status==='unresolved'||!l.approved?'? ':errorIds.has(l.id)?'! ':'';html+=`<div role="button" tabindex="0" class="lesson ${esc(l.status)} ${isSheetSelected(l.id)?'selected':''} ${errorIds.has(l.id)?'conflict':''}" draggable="${!published&&!touchGridMode()}" data-id="${esc(l.id)}" aria-label="${esc(l.label+' · '+nameDate(l.date)+' · '+lessonPlace(l)+' · '+(t?.name||tr('unresolved','Unassigned'))+' · '+time(l.startMinutes)+'–'+time(l.endMinutes)+' · '+status)}" title="${esc(status+' · '+l.label+(l.online&&l.delivery!=='online'?' · O.L.':'')+' · '+(t?.name||(E.teacherOptional(l)?'Non-teaching':'Unassigned'))+' · '+time(l.startMinutes)+'–'+time(l.endMinutes)+(l.notes?' · '+l.notes:''))}" style="top:${y+1}px;height:${h-2}px;left:calc(${track/n*100}% + 2px);right:auto;width:calc(${100/n}% - 4px);background-color:${color};color:${contrast(color)}"><b>${indicator?`<span class="lesson-status-marker" aria-hidden="true">${indicator}</span>`:''}${esc(l.label+(l.online&&l.delivery!=='online'?' · O.L.':''))}</b><span class="teacher-name">${esc(t?.name||(E.teacherOptional(l)?'Non-teaching':tr('unresolved','Unassigned')))}</span>${h>=45&&l.notes?`<span class="lesson-note">${esc(String(l.notes).split('\n')[0].slice(0,80))}</span>`:h>=55?`<span>${time(l.startMinutes)}–${time(l.endMinutes)}</span>`:''}${l.delivery==='external'?`<span>${esc(site(l.offsiteLocationId)?.name||'External')}</span>`:''}${!published&&!touchGridMode()?`<span class="resize-handle" role="slider" tabindex="0" aria-label="${lang==='es'?'Hora de fin':'Lesson end time'}" aria-valuemin="${l.startMinutes+30}" aria-valuemax="1320" aria-valuenow="${l.endMinutes}" aria-valuetext="${time(l.endMinutes)}" aria-orientation="vertical" title="${lang==='es'?'Arrastrar para cambiar duración':'Drag to change duration'}" draggable="false"></span>`:''}</div>`;}if(roomAssist?.date===date&&roomAssist.check.rooms.some(x=>x.id===lane.key&&x.status==='clear'))html+=`<div class="free-room-highlight" aria-hidden="true" style="top:${(roomAssist.start-480)/30*slot}px;height:${(roomAssist.end-roomAssist.start)/30*slot}px"></div>`;if(sheetSlot&&sheetSlot.week===state.week&&sheetSlot.date===date&&sheetSlot.roomId===lane.key&&!published)html+=`<div class="selected-slot" aria-hidden="true" style="left:0;right:0;top:${(sheetSlot.start-480)/30*slot}px;height:${(sheetSlot.end-sheetSlot.start)/30*slot}px"></div>`;html+='</div>'}html+='</div></section>'}sheet.innerHTML=html;scroll.scrollLeft=left;scroll.scrollTop=top;}
function dailyTeacherMinutes(lessons,week,teacherId){
  return DAYS.map((_,i)=>lessons.filter(l=>l.teacherId===teacherId&&l.date===addDays(week,i)&&l.status==='scheduled'&&l.approved&&Number.isInteger(l.startMinutes)&&Number.isInteger(l.endMinutes)&&l.endMinutes>l.startMinutes).reduce((sum,l)=>sum+l.endMinutes-l.startMinutes,0));
}
function workloadTable(v){
  const registry=published?current().published?.teachers||state.teachers:state.teachers,lessons=shown(),totals=[0,0,0,0,0];let totalMinutes=0;
  const rows=registry.map(t=>{const daily=dailyTeacherMinutes(lessons,state.week,t.id),n=v.hours.find(x=>x.teacherId===t.id&&x.weekStart===state.week)?.scheduledMinutes||0,c=t.contract,delta=c==null?null:n-c;daily.forEach((v,i)=>totals[i]+=v);totalMinutes+=n;return '<tr><td><span class="dot" style="background:'+esc(t.colour)+'"></span>'+esc(t.name)+'</td>'+daily.map(v=>'<td class="day-hours">'+hours(v)+'</td>').join('')+'<td>'+hours(n)+'</td><td>'+hours(c)+'</td><td class="'+(delta===0?'ok':delta==null?'':'warn')+'">'+(delta>0?'+':'')+hours(delta)+'</td></tr>'}).join('');
  return '<div class="daily-hours-wrap"><table class="hours daily-hours"><thead><tr><th>'+tr('teacher','Teacher')+'</th>'+DAYS.map((d,i)=>'<th class="day-hours">'+esc(nameDate(addDays(state.week,i),true))+'</th>').join('')+'<th>'+tr('workload','Hours')+'</th><th>'+tr('contract','Target')+'</th><th>+/−</th></tr></thead><tbody>'+rows+'<tr class="hours-total"><td>'+ (lang==='es'?'Total':'Total')+'</td>'+totals.map(v=>'<td class="day-hours">'+hours(v)+'</td>').join('')+'<td>'+hours(totalMinutes)+'</td><td>—</td><td>—</td></tr></tbody></table></div>';
}
function mobileTeacherHours(v){
  const es=lang==='es',registry=published?(current().published?.teachers||state.teachers):state.teachers;
  const rows=registry.map(t=>{
    const n=v.hours.find(x=>x.teacherId===t.id&&x.weekStart===state.week)?.scheduledMinutes||0,c=t.contract,delta=c==null?null:n-c;
    const daily=dailyTeacherMinutes(shown(),state.week,t.id),color=/^#[0-9a-f]{6}$/i.test(t.colour||'')?t.colour:'#e8e4d7';
    return `<button class="mobile-teacher-row" type="button" data-agenda-teacher="${esc(t.id)}"><span class="mobile-teacher-title"><span class="agenda-swatch" style="background:${color}" aria-hidden="true"></span><strong>${esc(t.name)}</strong><span>${hours(n)} h</span></span><span class="mobile-teacher-days">${daily.map((m,i)=>`<span><small>${esc(new Date(addDays(state.week,i)+'T12:00:00Z').toLocaleDateString(es?'es-ES':'en-GB',{weekday:'short',timeZone:'UTC'}))}</small><b>${hours(m)}</b></span>`).join('')}</span><span class="mobile-teacher-target">${es?'Objetivo':'Target'}: ${hours(c)}${c==null?'':' h'} · ${es?'Diferencia':'Difference'}: ${delta>0?'+':''}${hours(delta)}${delta==null?'':' h'}</span><span class="mobile-teacher-link">${es?'Ver horario':'View timetable'}</span></button>`;
  }).join('');
  return '<div class="mobile-teacher-list">'+(rows||(es?'No hay profesores registrados.':'No teachers registered.'))+'</div>';
}
function renderSide(v){
 const summary=attentionSummary(v),es=lang==='es';
 $('sidebar').innerHTML=`<div class="side-top"><h3>${tr('hours','Teacher hours')}</h3><span class="subtle">h / week</span></div>${workloadTable(v)}<p class="subtle">${es?'Solo clases aprobadas y programadas; no es una nómina.':'Approved scheduled teaching time only; not payroll.'}</p><h3 style="margin-top:22px">${tr('attention','Needs attention')}</h3><p>${summary.lessons} ${es?'clases por revisar':'lesson records to review'} · ${summary.sourceChecks} ${es?'comprobaciones del documento':'source checks'}</p><button id="openAttention" ${published?'disabled':''}>${es?'Ver incidencias':'Review exceptions'}</button>`;
}
function field(k,label,html,full=false){return `<label class="field ${full?'full':''}">${esc(tr(k,label))}${html}</label>`}
function importRulesMarkup(){
  const es=lang==='es',rows=state.importRules||[],w=current();
  const builtins=es?[
    ['Verde claro sin encabezado','Conservar como evidencia no bloqueante.'],
    ['Verde claro con cancelación explícita','Cancelar solo si se conoce la clase y fecha.'],
    ['Formato vacío antes de las clases','Resolver celdas vacías en la fila de reloj verificada.'],
    ['Artefactos de aulas 1 y 3','Excluir solo los colores decorativos confirmados y vacíos.'],
    ['Ubicación y códigos conocidos','Aplicar IBC, fechas de aulas duplicadas y asignaciones guardadas.']
  ]:[
    ['Unheaded pale-green entries','Retain as non-blocking evidence; never infer a room or date.'],
    ['Explicit pale-green cancellation','Cancel only where the class and date are established.'],
    ['Blank pre-start formatting','Resolve empty cells on the verified clock-header row.'],
    ['Scoped room decoration','Exclude only confirmed blank decorative colours in Rooms 1 and 3.'],
    ['Known locations and codes','Use IBC, dated duplicate room headings and saved column mappings.']
  ];
  const autoCount=Object.values(w.reviewResolutions||{}).filter(x=>String(x.reason||'').startsWith('Import rule ')).length;
  return '<h3>'+(es?'Reglas de importación':'Import rules')+'</h3><p>'+(es?'Las reglas verificadas se aplican al importar y revisar borradores. No se modifican las copias publicadas.':'Verified rules run on new imports and draft reconciliation. Published snapshots are never modified.')+'</p><p><strong>'+autoCount+'</strong> '+(es?'comprobaciones resueltas por reglas en esta semana.':'source checks resolved by rules this week.')+'</p><button id="runImportRules" '+(published||w.published||!w.importResult?'disabled':'')+'>'+(es?'Aplicar reglas a esta semana':'Apply rules to this week')+'</button><h3>'+(es?'Reglas de la academia':'Academy rules')+'</h3><div class="rule-list">'+builtins.map(([title,desc])=>'<div class="exception-row"><div><strong>'+esc(title)+'</strong><p class="subtle">'+esc(desc)+'</p></div><span class="subtle">'+(es?'Activa':'Active')+'</span></div>').join('')+'</div><h3>'+(es?'Reglas guardadas':'Remembered rules')+'</h3><p class="subtle">'+(es?'Desde una incidencia de origen, guarda un marcador no lectivo exacto. No se guardan reglas generales para clases activas. Desactivar una regla afecta a futuras revisiones, no a decisiones ya registradas.':'From a source exception, remember an exact non-teaching marker. Active classes cannot be exempted by a general rule. Disabling a rule affects future reconciliation, not previously recorded decisions.')+'</p>'+ (rows.length?rows.map(r=>'<div class="exception-row"><div><strong>'+esc(r.text)+'</strong><p class="subtle">'+esc(r.colour)+' · '+esc(r.reason)+'</p></div><div class="exception-actions"><button data-toggle-import-rule="'+esc(r.id)+'">'+(r.enabled?(es?'Desactivar':'Disable'):(es?'Activar':'Enable'))+'</button><button data-edit-import-rule="'+esc(r.id)+'">'+(es?'Editar motivo':'Edit reason')+'</button></div></div>').join(''):'<p class="subtle">'+(es?'No hay reglas guardadas.':'No remembered rules yet.')+'</p>')+'<p class="subtle">'+(es?'Las asignaciones de columnas guardadas siguen disponibles en las herramientas de importación.':'Saved column mappings remain available in the import tools.')+'</p>';
}
function rememberImportRule(id){
  const w=current(),r=w.importResult?.review.find(x=>x.id===id),pattern=E.rememberableSourceRule(r,w.importResult);
  if(published||w.published||!pattern)return false;
  const rows=state.importRules||[],existing=rows.find(x=>x.kind===pattern.kind&&x.text===pattern.text&&x.colour===pattern.colour);
  if(existing){toast(lang==='es'?'La regla ya existe; revisa Gestionar → Reglas de importación.':'Rule already exists; see Manage → Import rules.');return false;}
  if(rows.length>=50){toast('Maximum 50 remembered rules.');return false;}
  const reason=prompt((lang==='es'?'Confirma que este texto exacto no es una clase. Motivo: ':'Confirm that this exact unheaded marker is not a teaching record. Reason: ')+pattern.text);
  if(!reason?.trim()||reason.trim().length>240)return false;
  const rule={...pattern,id:uid(),reason:reason.trim(),enabled:true},next=rows.concat(rule);
  if(!E.validImportRules(next))return false;
  if(!confirm((lang==='es'?'Guardar regla para futuros horarios: ':'Remember this exact text and colour in unheaded columns for future timetables: ')+pattern.text+' · '+pattern.colour+'?'))return false;
  change(()=>{state.importRules=next;E.applySourceAutomation(w,next)});
  toast(lang==='es'?'Regla guardada.':'Import rule remembered.');return true;
}
function updateImportRule(id,editReason=false){
  if(published)return false;
  const r=(state.importRules||[]).find(x=>x.id===id);if(!r)return false;
  const reason=editReason?prompt(lang==='es'?'Motivo de la regla':'Rule reason',r.reason):r.reason;
  if(!reason?.trim()||reason.trim().length>240)return false;
  const next=state.importRules.map(x=>x.id===id?{...x,reason:reason.trim(),enabled:editReason?x.enabled:!x.enabled}:x);
  if(!E.validImportRules(next))return false;
  change(()=>{state.importRules=next});return true;
}
function renderPanel(v){let p=$('panel'),w=current();if(activeTab==='rules'){p.innerHTML=importRulesMarkup();return}if(activeTab==='hours'){p.innerHTML=`<h3>${tr('hours','Teacher hours')}</h3><p>${lang==='es'?'Horas de docencia programadas, no horas de nómina.':'Confirmed scheduled teaching hours, not payroll or holiday entitlement. Targets can be adjusted in Settings.'}</p>${mobileAgendaMode()?mobileTeacherHours(v):workloadTable(v)}`;return}if(activeTab==='settings'){p.innerHTML=`<h3>${tr('teachers','Teachers')}</h3><table><thead><tr><th>${tr('name','Name')}</th><th>${tr('colour','Colour')}</th><th>${tr('contract','Weekly target (h)')}</th></tr></thead><tbody>${state.teachers.map(t=>`<tr><td><input data-teacher-name="${esc(t.id)}" value="${esc(t.name)}"></td><td><input type="color" data-colour="${esc(t.id)}" value="${esc(t.colour)}"></td><td><input type="number" min="0" max="100" step="0.5" data-contract="${esc(t.id)}" value="${t.contract==null?'':t.contract/60}"></td></tr>`).join('')}</tbody></table><p><button id="addTeacher">${tr('newTeacher','Add teacher')}</button></p><h3>${tr('sites','Offsite locations')}</h3>${state.sites.map(s=>`<p><input data-site="${esc(s.id)}" value="${esc(s.name)}"></p>`).join('')}<button id="addSite">${tr('newSite','Add location')}</button><h3 style="margin-top:25px">${tr('holiday','Holiday')}</h3>${DAYS.map((d,i)=>{let date=addDays(state.week,i);return `<p><label><input type="checkbox" data-holiday="${date}" ${w.holidays.includes(date)?'checked':''}> ${esc(nameDate(date))}</label></p>`}).join('')}`;return}if(activeTab==='files'){p.innerHTML=`<h3>${tr('files','Import / export')}</h3><p>Import a private source snapshot, Apps Script migration preview or Timetable Manager JSON backup. Live imports automatically accept clean source candidates. Review genuine exceptions before publishing. Local backups and previews retain their review status. A CSV export can be opened in Google Sheets; it does not overwrite the original workbook.</p><p><button id="importFile">${tr('importJSON','Import JSON')}</button> <button id="backup">${tr('exportJSON','Export JSON backup')}</button> <button id="csv">${tr('exportCSV','Export CSV (Google Sheets)')}</button></p><p class="subtle">No live Google connection or shared publication is configured. Keep backup files private.</p>`;return}if(activeTab==='review'){let r=w.importResult,summary=attentionMarkup(v,w);if(!r&&w.lessons.some(l=>l.copiedForReview&&l.status==='unresolved')){p.innerHTML=copiedReviewMarkup(w)+summary;return}if(!r){p.innerHTML=summary;return}p.innerHTML=importExceptionMarkup(w)+summary+`<details class="import-details"><summary>${lang==='es'?'Detalles y herramientas de importación':'Import details and tools'} · ${esc(r.weekStart)}</summary><p>Clean live imports are accepted automatically. Review the remaining exceptions. Source evidence is retained and nothing is published automatically.</p>${migrationActions(w,v)}${mappingPanel(w)}<div class="review-summary"><strong>${r.candidates.length} source candidates</strong><span>${r.candidates.filter(c=>!w.dispositions[c.id]&&!E.greenPendingCandidate(c,w.lessons,w.dispositions)).length} pending</span><span>${r.review.filter(x=>!E.annotationReviewCode(x.code)&&!E.sourceStatusAdvisory(x,r,w.lessons,w.dispositions)&&!w.reviewResolutions[x.id]?.reason).length} unresolved source issues</span></div><div class="review-filters"><label>Show <select id="reviewFilter">${['pending','all','flagged','resolved'].map(k=>option(k,k[0].toUpperCase()+k.slice(1),reviewFilter)).join('')}</select></label></div><table class="review-table"><thead><tr><th>Source</th><th>Candidate</th><th>Flags</th><th>Disposition</th></tr></thead><tbody>${r.candidates.filter(c=>reviewFilter==='all'||reviewFilter==='pending'&&!w.dispositions[c.id]&&!E.greenPendingCandidate(c,w.lessons,w.dispositions)||reviewFilter==='flagged'&&(c.flags||[]).some(code=>!E.annotationReviewCode(code))||reviewFilter==='resolved'&&w.dispositions[c.id]).map(c=>{let l=w.lessons.find(x=>x.sourceCandidateId===c.id),d=w.dispositions[c.id];return `<tr class="${d?'resolved':''}"><td>${esc(c.source?.from)}–${esc(c.source?.to)}</td><td>${esc(c.label||'(blank)')}<br>${esc(c.day)} ${time(c.startMinutes)}–${time(c.endMinutes)}${c.sourceColour?`<br><span class="subtle">${esc(c.sourceColour)} · ${esc(currentColourRule(c)?.name||(connectedMode&&!livePalette?'Register unavailable':'Not in confirmed register'))}</span>`:''}</td><td>${esc((c.flags||[]).filter(code=>!E.annotationReviewCode(code)).map(code=>issueText(code)+(w.importResult.review.some(r=>r.candidateId===c.id&&r.code===code&&w.reviewResolutions[r.id]?.reason)?' (resolved)':'')).join('; '))}</td><td>${esc(d?.action||(E.greenPendingCandidate(c,w.lessons,w.dispositions)?'Pending (non-blocking)':'Pending'))}<div class="review-actions">${l?`<button data-edit="${esc(l.id)}">${tr('approve','Review lesson')}</button>`:`<button data-restore="${esc(c.id)}">${tr('restore','Restore')}</button>`}<button data-exclude="${esc(c.id)}">${tr('exclude','Exclude')}</button></div></td></tr>`}).join('')}</tbody></table><h3 style="margin-top:25px">Source review entries</h3><table><thead><tr><th>Cell</th><th>Issue</th><th>Resolution</th></tr></thead><tbody>${r.review.filter(x=>!E.annotationReviewCode(x.code)&&(reviewFilter!=='pending'||!w.reviewResolutions[x.id]?.reason&&!E.sourceStatusAdvisory(x,r,w.lessons,w.dispositions))).map(x=>{const advisory=E.sourceStatusAdvisory(x,r,w.lessons,w.dispositions);return `<tr><td>${esc(x.address)}</td><td>${esc(issueText(x.code))} ${x.raw?.text?'<br>'+esc(x.raw.text):''}</td><td>${esc(w.reviewResolutions[x.id]?.reason||(advisory?'Non-blocking advisory':'Pending'))}${advisory?'':` <button data-resolve="${esc(x.id)}">${tr('resolve','Resolve')}</button>`}</td></tr>`;}).join('')}</tbody></table></details>`;}}
function locationChoice(delivery,room,site){
  if(delivery==='online')return 'online';
  if(delivery==='external')return site&&state.sites.some(s=>s.id===site)?'site:'+site:'unassigned:external';
  if(delivery==='onsite')return E.ROOM_IDS.includes(room)?'room:'+room:'unassigned:onsite';
  return 'unassigned:unresolved';
}
function decodeLocation(choice){
  if(choice==='online')return {delivery:'online',room:'',site:''};
  if(typeof choice==='string'&&choice.startsWith('room:')&&E.ROOM_IDS.includes(choice.slice(5)))return {delivery:'onsite',room:choice.slice(5),site:''};
  if(typeof choice==='string'&&choice.startsWith('site:')&&state.sites.some(s=>s.id===choice.slice(5)))return {delivery:'external',room:'',site:choice.slice(5)};
  return {delivery:choice==='unassigned:external'?'external':choice==='unassigned:unresolved'?'unresolved':'onsite',room:'',site:''};
}
function lessonSourceChecks(l,w=current()){return l?.sourceCandidateId?(w.importResult?.review||[]).filter(r=>r.candidateId===l.sourceCandidateId&&!E.annotationReviewCode(r.code)&&!String(w.reviewResolutions[r.id]?.reason||'').trim()):[]}
function requiresImportReview(l,w=current()){
  if(!l?.sourceCandidateId)return false;
  const d=w.dispositions[l.sourceCandidateId];
  return !l.approved||l.status==='unresolved'||d?.action!=='accepted'||!String(d?.reason||'').trim()||lessonSourceChecks(l,w).length>0;
}
// Test choices are activity subtypes, not new scheduling engine types.
function fixedEditorType(label){
  return E.isLevelTest(label)?'levelTest':E.isPreTest(label)?'preTest':E.isFixedTeachingActivity(label)?'activity':null;
}
function editorType(l){
  return fixedEditorType(l?.label)||(l?.type==='activity'&&l.activity==='Level Test'?'levelTest':l?.type==='activity'&&l.activity==='Pre-test'?'preTest':l?.type||'group');
}
function lessonEditorMarkup(l=null,target={}){
  const start=l?.startMinutes??target.start??960,delivery=l?.delivery||target.delivery||'onsite',date=l?.date||target.date||addDays(state.week,dayFilter==='all'?0:Number(dayFilter));
  const choice=locationChoice(delivery,l?.roomId||target.roomId||'',l?.offsiteLocationId||target.offsiteLocationId||'');
  const originalStatus=l?.status||'scheduled',status=originalStatus==='unresolved'?'scheduled':originalStatus,type=editorType(l),holidayReason=current().overrides[l?.id]?.holidayReason||'',review=requiresImportReview(l);
  const isHoliday=current().holidays.includes(date)||(current().importResult?.holidays||[]).includes(date);
  const locations=option('unassigned:onsite',tr('chooseLocation','Choose a location'),choice)+E.ROOM_IDS.map((id,i)=>option('room:'+id,tr('room','Room')+' '+(i+1),choice)).join('')+state.sites.map(s=>option('site:'+s.id,tr('offsite','Offsite')+' · '+s.name,choice)).join('')+option('online',tr('online','Online'),choice)+(choice==='unassigned:external'?option(choice,lang==='es'?'Ubicación externa pendiente':'Offsite — choose location',choice):'')+(choice==='unassigned:unresolved'?option(choice,tr('unresolved','Unassigned'),choice):'');
  const optionsOpen=!['group','individual','activity','levelTest','preTest'].includes(type)||(l?.online&&delivery!=='online');
  return (originalStatus!=='scheduled'?'<p class="editor-status">'+esc(tr(originalStatus==='cancelled'?'cancelledStatus':'unresolvedStatus',originalStatus==='cancelled'?'Cancelled lesson':'Lesson awaiting confirmation'))+'</p>':'')
    +field('label','Class / code',`<input name="label" required maxlength="100" value="${esc(l?.label||'')}">`,true)
    +field('teacher','Teacher',`<select name="teacher">${option('',tr('unresolved','Unassigned'),l?.teacherId||target.teacherId||'')}${state.teachers.map(t=>option(t.id,t.name,l?.teacherId||target.teacherId)).join('')}</select>`)
    +field('date','Date',`<select name="date">${DAYS.map((d,i)=>option(addDays(state.week,i),nameDate(addDays(state.week,i)),date)).join('')}</select>`)
    +field('start','Start',`<input name="start" type="time" min="08:00" max="21:30" step="1800" required value="${time(start)}">`)
    +field('end','End',`<input name="end" type="time" min="08:30" max="22:00" step="1800" required value="${time(l?.endMinutes??target.end??Math.min(start+60,1320))}">`)
    +field('lessonLocation','Location',`<select name="locationChoice">${locations}</select>`,true)+`<p id="editorAvailability" class="availability-note" role="status"></p>`
    +field('notes','Notes',`<textarea name="notes">${esc(l?.notes||'')}</textarea>`,true)
    +`<details class="editor-extra" ${optionsOpen?'open':''}><summary>${tr('additional','Additional options')}</summary><div class="editor-extra-grid">`
    +field('type','Activity type',`<select name="type" ${fixedEditorType(l?.label)?'disabled':''}>${[...new Set(['group','individual','activity','levelTest','preTest',type])].map(k=>option(k,k==='levelTest'?(lang==='es'?'Prueba de nivel':'Level Test'):k==='preTest'?(lang==='es'?'Preprueba':'Pre-Test'):tr(k,k[0].toUpperCase()+k.slice(1)),type)).join('')}</select>`)
    +field('status','Status',`<select name="status">${['scheduled','cancelled','unresolved'].map(k=>option(k,tr(k,k[0].toUpperCase()+k.slice(1)),status)).join('')}</select>`)
    +field('onlineMarker','Online marker',`<select name="onlineMarker">${option('no','No',l?.online&&delivery!=='online'?'yes':'no')}${option('yes',lang==='es'?'Sí (conservar ubicación)':'Yes (retain selected location)',l?.online&&delivery!=='online'?'yes':'no')}</select>`,true)
    +'</div></details>'
    +`<div id="editorHoliday" class="editor-holiday" ${isHoliday||holidayReason?'':'hidden'}>${field('holidayReason','Holiday exception reason',`<input name="holidayReason" value="${esc(holidayReason)}">`,true)}</div>`
    +(l?.sourceCandidateId?`<div id="editorReview" class="editor-review" ${review?'':'hidden'}><p><strong>${lang==='es'?'Comprueba los datos de esta clase.':'Check the details shown above.'}</strong> ${lang==='es'?'Confirmar o cancelar registra tu decisión y resuelve las comprobaciones de esta clase.':'Confirming or cancelling records your decision and clears this lesson’s outstanding checks.'}</p>${lessonSourceChecks(l).length?`<p>${esc([...new Set(lessonSourceChecks(l).map(r=>exceptionFlag(r.code)))].join(' · '))}</p>`:''}<input type="hidden" name="reviewDecision" value="${esc(status)}"><details><summary>${lang==='es'?'Añadir nota de revisión (opcional)':'Add review note (optional)'}</summary>${field('reason','Review note',`<input name="reviewReason" placeholder="${lang==='es'?'Nota opcional':'Optional note'}">`,true)}</details></div>`:'');
}
function openEditor(l=null,target={}){
  if(published)return;
  editorId=l?.id||null;editorSource=l?.sourceCandidateId||null;
  const f=$('editorFields'),form=$('lessonForm');
  $('editorTitle').textContent=tr(l?'edit':'new',l?'Edit lesson':'New lesson');
  $('deleteLesson').hidden=!l?.id||!!l.sourceCandidateId;
  $('cancelLessonAction').hidden=!l?.id||l.status==='cancelled';$('keepPending').hidden=!l||l.status!=='unresolved';$('keepPending').textContent=lang==='es'?'Dejar pendiente':'Keep pending';
  f.innerHTML=lessonEditorMarkup(l,target);
  function sync(){
    const date=form.elements.date.value,holiday=current().holidays.includes(date)||(current().importResult?.holidays||[]).includes(date);
    const reason=form.elements.holidayReason;
    $('editorHoliday').hidden=!holiday&&!reason.value;
    const review=form.elements.reviewReason;
    if(review){const needed=requiresImportReview(l)||form.elements.status.value==='unresolved';$('editorReview').hidden=!needed;review.required=false;form.elements.reviewDecision.value=form.elements.status.value;}
    const needsConfirmation=requiresImportReview(l)||l?.status==='unresolved';$('saveLessonButton').textContent=needsConfirmation?(form.elements.status.value==='cancelled'?(lang==='es'?'Guardar cancelación':'Save cancellation'):form.elements.status.value==='unresolved'?(lang==='es'?'Guardar pendiente':'Save pending'):(lang==='es'?'Confirmar clase':'Confirm lesson')):tr('save','Save');
    const marker=form.elements.onlineMarker.closest('label');marker.hidden=form.elements.locationChoice.value==='online';updateEditorAvailability(form,l?.id);
  }
  function syncActivityType(){
    const fixed=fixedEditorType(form.elements.label.value),typeField=form.elements.type;
    if(fixed)typeField.value=fixed;
    typeField.disabled=!!fixed;
  }
  form.elements.label.oninput=syncActivityType;
  syncActivityType();
  for(const name of ['date','status','locationChoice','teacher','start','end'])form.elements[name].onchange=sync;
  $('cancelLessonAction').onclick=()=>{if(!confirm(lang==='es'?'¿Cancelar esta clase?':'Cancel this lesson?'))return;form.elements.status.value='cancelled';sync();form.requestSubmit()};
  $('keepPending').onclick=()=>{form.elements.status.value='unresolved';sync();form.requestSubmit()};
  if(!$('editor').open)$('editor').showModal();sync();form.elements.label.focus();
}
function saveLesson(ev){ev.preventDefault();let data=Object.fromEntries(new FormData(ev.target));const chosenType=fixedEditorType(data.label)||data.type;const testActivity=chosenType==='levelTest'?'Level Test':chosenType==='preTest'?'Pre-test':null;data.type=testActivity?'activity':chosenType;const previous=current().lessons.find(x=>x.id===editorId),preserveOtherActivity=data.type==='activity'&&!testActivity&&!E.isFixedTeachingActivity(data.label)&&previous?.type==='activity'&&!['Level Test','Pre-test'].includes(previous.activity);const activity=testActivity||(preserveOtherActivity?previous.activity||null:null),ignored=!!(preserveOtherActivity&&previous.ignored&&!data.teacher);if('locationChoice'in data)Object.assign(data,decodeLocation(data.locationChoice));let start=parseTime(data.start),end=parseTime(data.end);if(!Number.isInteger(start)||!Number.isInteger(end)||start<480||end>1320||end<=start||start%30||end%30){toast('Choose valid half-hour times between 08:00 and 22:00.');return}if(data.status==='scheduled'&&((!data.teacher&&!E.teacherOptional({type:data.type,delivery:data.delivery,label:data.label,ignored,activity}))||!['onsite','external','online'].includes(data.delivery)||(data.delivery==='onsite'&&!data.room)||(data.delivery==='external'&&!data.site))){toast('Assign a teacher and appropriate location, or mark unresolved. Pre-test and room reservation activities may have no teacher.');return}let old=current().lessons.find(l=>l.id===editorId),id=editorId||uid(),kind=E.classify(data.label),l={...old,id,date:data.date,label:data.label.trim(),type:data.type,groupId:data.type==='group'?(kind?.groupCode?'group:'+kind.groupCode:'group:'+data.label.trim().toUpperCase()):null,teacherId:data.teacher||null,online:data.delivery==='online'||data.onlineMarker==='yes',ignored,activity,delivery:data.delivery,roomId:data.delivery==='onsite'?data.room||null:null,offsiteLocationId:data.delivery==='external'?data.site||null:null,startMinutes:start,endMinutes:end,status:data.status,approved:data.status!=='unresolved',copiedForReview:false,notes:data.notes};if(!l.label){toast('Enter a class label.');return}const mustReview=requiresImportReview(old)||!!editorSource&&data.status==='unresolved',explicitDecision=!!editorSource&&data.reviewDecision===data.status&&['scheduled','cancelled','unresolved'].includes(data.status);const reviewReason=String(data.reviewReason||'').trim()||(explicitDecision?(data.status==='scheduled'?'Administrator confirmed the displayed class details.':data.status==='cancelled'?'Administrator cancelled this class.':'Administrator retained this class as pending.'):'');if(mustReview&&!reviewReason){toast('Record an import review reason.');return}if(explicitDecision&&data.status==='scheduled'&&(!['group','individual','activity'].includes(l.type)||l.label==='(unclassified)'||l.type==='individual'&&/^\d{3}$/.test(l.label))){toast(lang==='es'?'Completa el código o nombre y el tipo de clase.':'Enter the class name or code and choose the class type.');return}if(explicitDecision&&data.status==='scheduled'&&(current().holidays.includes(l.date)||(current().importResult?.holidays||[]).includes(l.date))&&!String(data.holidayReason||'').trim()){toast(lang==='es'?'Indica el motivo de la excepción en festivo.':'Enter a reason for teaching on a school closure.');return}change(()=>{let w=current();w.lessons=w.lessons.filter(x=>x.id!==id).concat(l);if(data.holidayReason.trim())w.overrides[id]={holidayReason:data.holidayReason.trim()};else delete w.overrides[id];if(editorSource&&l.approved&&mustReview){w.dispositions[editorSource]={action:'accepted',reason:reviewReason};if(explicitDecision)for(const r of lessonSourceChecks(l,w))w.reviewResolutions[r.id]={reason:reviewReason};}else if(editorSource&&!l.approved)delete w.dispositions[editorSource];resetSheetSelection();selection=id});$('editor').close()}
function removeLesson(id){if(published)return;let l=current().lessons.find(x=>x.id===id);if(!l)return;if(l.sourceCandidateId){toast('Use Import review to exclude an imported record with a reason.');return}if(!confirm('Delete this lesson?'))return;change(()=>{current().lessons=current().lessons.filter(x=>x.id!==id);delete current().overrides[id];selection=null});if($('editor').open)$('editor').close()}
function targetAt(e,lane){let n=Math.floor((e.clientY-lane.getBoundingClientRect().top)/parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slot')));return {date:lane.dataset.date,start:480+Math.max(0,Math.min(27,n))*30,delivery:lane.dataset.lane.startsWith('room-')?'onsite':lane.dataset.lane==='external'?'external':lane.dataset.lane==='online'?'online':null,roomId:lane.dataset.lane.startsWith('room-')?lane.dataset.lane:null}}
// Snap the lesson's top edge, not the mouse cursor, to the nearest grid boundary.
function snappedMoveStart(pointerY,laneTop,slot,grabOffset){return 480+Math.max(0,Math.min(27,Math.round((pointerY-laneTop-grabOffset-1)/slot)))*30}
let moveDrag=null;
function hideMovePreview(){if(moveDrag?.preview){moveDrag.preview.remove();moveDrag.preview=null}}
function clearMoveDrag(){hideMovePreview();if(moveDrag){moveDrag.el.classList.remove('moving-source');moveDrag=null}}
function startMoveDrag(e){const el=e.target.closest('.lesson'),l=el&&current().lessons.find(x=>x.id===el.dataset.id);if(!l||published||!directGridGestures()||resizing||drawing||e.target.closest('.resize-handle')){e.preventDefault();return}clearMoveDrag();moveDrag={id:l.id,lesson:l,el,week:state.week,grab:e.clientY-el.getBoundingClientRect().top,preview:null};e.dataTransfer.setData('text/plain',l.id);e.dataTransfer.effectAllowed='move';const ghost=document.createElement('canvas');ghost.width=ghost.height=1;e.dataTransfer.setDragImage(ghost,0,0);el.classList.add('moving-source')}
function moveTarget(e,lane){const slot=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slot'));const t=targetAt(e,lane);t.start=snappedMoveStart(e.clientY,lane.getBoundingClientRect().top,slot,moveDrag.grab);return {t,slot}}
function moveAllowed(l,t){
  if(!t?.delivery||!E.validDate(t.date)||t.date<state.week||t.date>addDays(state.week,4)||t.start<480||t.start+l.endMinutes-l.startMinutes>1320||!Number.isInteger(t.start)||t.start%30)return false;
  if(t.date!==l.date&&(l.status!=='scheduled'||!l.approved||requiresImportReview(l)||current().overrides[l.id]?.holidayReason))return false;
  if(closureDates(current()).includes(t.date)&&t.date!==l.date)return false;
  if(E.isIbc(l.label)&&t.delivery!=='external')return false;
  return true;
}
function previewMoveDrag(e){if(!moveDrag||published||!directGridGestures()||moveDrag.week!==state.week)return;const lane=e.target.closest('.lane');if(!lane){hideMovePreview();return}e.preventDefault();const {t,slot}=moveTarget(e,lane),l=moveDrag.lesson,duration=l.endMinutes-l.startMinutes,allowed=moveAllowed(l,t);e.dataTransfer.dropEffect=allowed?'move':'none';if(!moveDrag.preview||moveDrag.preview.parentElement!==lane){hideMovePreview();moveDrag.preview=document.createElement('div');moveDrag.preview.className='move-preview';moveDrag.preview.setAttribute('aria-hidden','true');lane.appendChild(moveDrag.preview)}const box=moveDrag.preview;box.style.top=((t.start-480)/30*slot+1)+'px';box.style.height=(Math.min(duration,1320-t.start)/30*slot-2)+'px';box.classList.toggle('invalid',!allowed);box.textContent=time(t.start)+'–'+time(t.start+duration);}
function dropMoveDrag(e){const lane=e.target.closest('.lane');if(!moveDrag)return;e.preventDefault();const d=moveDrag;const t=lane?moveTarget(e,lane).t:null;clearMoveDrag();if(!lane||published||!directGridGestures()||d.week!==state.week||!t||e.dataTransfer.getData('text/plain')!==d.id)return;move(d.id,t)}
function move(id,t){let l=current().lessons.find(x=>x.id===id);if(!l||!t.delivery||published)return;let duration=l.endMinutes-l.startMinutes;if(t.start+duration>1320){toast('Lesson exceeds timetable end.');return}if(!moveAllowed(l,t)){toast(lang==='es'?'Comprueba el destino o abre Detalles.':'Check the destination or use Details for an unconfirmed lesson.');return}if(t.date===l.date&&t.start===l.startMinutes&&t.delivery===l.delivery&&t.roomId===l.roomId)return;if(t.delivery==='external'&&!l.offsiteLocationId){openEditor({...l,date:t.date,startMinutes:t.start,endMinutes:t.start+duration,delivery:'external',roomId:null});return}change(()=>{Object.assign(l,{date:t.date,startMinutes:t.start,endMinutes:t.start+duration,delivery:t.delivery,roomId:t.roomId,offsiteLocationId:t.delivery==='external'?l.offsiteLocationId:null});resetSheetSelection();selection=id})}
function snappedEnd(l,minutes){return Math.max(l.startMinutes+30,Math.min(1320,Math.round(minutes/30)*30))}
function resizeLesson(id,minutes){let l=current().lessons.find(x=>x.id===id);if(!l||published||!Number.isFinite(minutes))return false;let end=snappedEnd(l,minutes);if(end===l.endMinutes)return false;change(()=>{l.endMinutes=end;resetSheetSelection();selection=id});return true}
let resizing=null;
function previewResize(e){const r=resizing;if(!r||e.pointerId!==r.pointerId)return;let delta=e.clientY-r.startY+r.laneTop-r.lane.getBoundingClientRect().top;r.end=snappedEnd(r.lesson,r.originalEnd+delta/r.slot*30);r.el.style.height=((r.end-r.lesson.startMinutes)/30*r.slot-2)+'px';r.handle.setAttribute('aria-valuenow',r.end);r.handle.setAttribute('aria-valuetext',time(r.end));r.handle.dataset.preview=time(r.end)+' · '+hours(r.end-r.lesson.startMinutes)+'h';}
function finishResize(e,commit){let r=resizing;if(!r||(e.pointerId!=null&&e.pointerId!==r.pointerId))return;resizing=null;r.el.draggable=!published&&!touchGridMode();r.el.classList.remove('resizing');r.el.style.height=r.height;r.handle.removeAttribute('data-preview');r.handle.setAttribute('aria-valuenow',r.originalEnd);r.handle.setAttribute('aria-valuetext',time(r.originalEnd));if(r.handle.hasPointerCapture(r.pointerId))r.handle.releasePointerCapture(r.pointerId);if(commit&&state.week===r.week&&!published&&directGridGestures())resizeLesson(r.lesson.id,r.end);}
// Touch/pen gestures pan the sheet. No capture, preventDefault or mutation.
$('sheet').addEventListener('pointerdown',e=>{
  gridPointerType=e.pointerType||'mouse';
  const el=e.target.closest('.lesson');
  if(el)el.draggable=!published&&directGridGestures();
  gridTouch=gridPointerType==='mouse'?null:{id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  if(gridTouch){clearMoveDrag();if(resizing)finishResize({},false);if(drawing)finishDraw({},false);}
},true);
function trackGridTouch(e){if(gridTouch&&e.pointerId===gridTouch.id&&Math.hypot(e.clientX-gridTouch.x,e.clientY-gridTouch.y)>10)gridTouch.moved=true;}
$('sheet').addEventListener('pointermove',trackGridTouch,true);
$('sheet').addEventListener('pointerup',trackGridTouch,true);
$('sheet').addEventListener('pointercancel',e=>{if(gridTouch&&gridTouch.id===e.pointerId)gridTouch.moved=true;},true);
$('sheet').addEventListener('click',e=>{if(gridTouch?.moved&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);
$('sheet').addEventListener('pointerdown',e=>{let handle=e.target.closest('.resize-handle');if(!handle||published||e.pointerType!=='mouse'||!directGridGestures()||e.button!==0||resizing)return;let el=handle.closest('.lesson'),l=current().lessons.find(x=>x.id===el.dataset.id),lane=el.closest('.lane');if(!l)return;e.preventDefault();e.stopPropagation();$('context').hidden=true;el.draggable=false;el.classList.add('resizing');resizing={handle,el,lane,lesson:l,week:state.week,pointerId:e.pointerId,startY:e.clientY,laneTop:lane.getBoundingClientRect().top,originalEnd:l.endMinutes,end:l.endMinutes,slot:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slot')),height:el.style.height};handle.setPointerCapture(e.pointerId);previewResize(e)});
$('sheet').addEventListener('pointermove',previewResize);
$('sheet').addEventListener('pointerup',e=>{if(resizing){previewResize(e);finishResize(e,true)}});
$('sheet').addEventListener('pointercancel',e=>finishResize(e,false));
$('sheet').addEventListener('lostpointercapture',e=>finishResize(e,false));
$('sheet').addEventListener('keydown',e=>{let handle=e.target.closest('.resize-handle');if(!handle)return;if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(e.key))return;e.preventDefault();e.stopPropagation();let id=handle.closest('.lesson').dataset.id,l=current().lessons.find(x=>x.id===id);if(!l||published||['Enter',' '].includes(e.key))return;let end=e.key==='Home'?l.startMinutes+30:e.key==='End'?1320:l.endMinutes+(['ArrowDown','ArrowRight'].includes(e.key)?30:-30);if(resizeLesson(id,end))Array.from($('sheet').querySelectorAll('.lesson')).find(el=>el.dataset.id===id)?.querySelector('.resize-handle')?.focus({preventScroll:true})});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&resizing){e.preventDefault();finishResize({},false)}});
// Drag an empty part of a lane to choose the exact lesson duration.
let drawing=null;
function previewDraw(e){const d=drawing;if(!d||e.pointerId!==d.pointerId)return;const t=targetAt(e,d.lane);if(Math.abs(e.clientY-d.y)>=5||t.start!==d.anchor.start)d.moved=true;if(!d.moved)return;d.start=Math.min(d.anchor.start,t.start);d.end=Math.max(d.anchor.start,t.start)+30;d.box.hidden=false;d.box.style.top=((d.start-480)/30*d.slot+1)+'px';d.box.style.height=((d.end-d.start)/30*d.slot-2)+'px';d.box.textContent=time(d.start)+'–'+time(d.end);}
function finishDraw(e,commit){const d=drawing;if(!d||(e.pointerId!=null&&e.pointerId!==d.pointerId))return;drawing=null;d.box.remove();d.lane.classList.remove('drawing');if(d.lane.hasPointerCapture(d.pointerId))d.lane.releasePointerCapture(d.pointerId);if(commit&&d.lane.isConnected&&state.week===d.week&&!published&&directGridGestures()){if(d.anchor.delivery==='onsite'){selectSheetSlot({...d.anchor,start:d.start,end:d.moved?d.end:Math.min(1320,d.start+60)});}else if(d.moved)openEditor(null,{...d.anchor,start:d.start,end:d.end});}}
$('sheet').addEventListener('pointerdown',e=>{if(published||resizing||drawing||e.button!==0||e.pointerType!=='mouse'||!directGridGestures()||e.target.closest('.lesson')||$('editor').open)return;const lane=e.target.closest('.lane');if(!lane)return;const anchor=targetAt(e,lane);if(!anchor.delivery)return;e.preventDefault();$('context').hidden=true;const box=document.createElement('div');box.className='draw-preview';box.hidden=true;box.setAttribute('aria-hidden','true');lane.appendChild(box);lane.classList.add('drawing');drawing={lane,box,anchor,week:state.week,pointerId:e.pointerId,y:e.clientY,slot:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slot')),start:anchor.start,end:anchor.start+30,moved:false};lane.setPointerCapture(e.pointerId);});
$('sheet').addEventListener('pointermove',previewDraw);
$('sheet').addEventListener('pointerup',e=>{if(drawing){previewDraw(e);finishDraw(e,true)}});
$('sheet').addEventListener('pointercancel',e=>finishDraw(e,false));
$('sheet').addEventListener('lostpointercapture',e=>finishDraw(e,false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawing){e.preventDefault();finishDraw({},false)}});
function publish(){if(!E.snapshotLessons(current()).length){toast('Cannot publish an empty week.');return}let v=validation();if(!v.publishable){toast(tr('blocked','Cannot publish: resolve validation errors.'));activeTab=current().importResult?'review':'grid';render();return}let warnings=v.issues.filter(x=>x.severity==='warning');if(!confirm(`Create a LOCAL read-only snapshot? ${warnings.length} warning(s). This does not notify teachers.`))return;change(()=>{current().published={at:new Date().toISOString(),lessons:copy(E.snapshotLessons(current())),holidays:copy(current().holidays),overrides:copy(current().overrides),teachers:copy(state.teachers),sites:copy(state.sites)}});toast('Local snapshot created.')}
function weekHasContent(w){
  if(!w)return false;
  return !!(w.lessons?.length||w.holidays?.length||w.importResult||w.published||w.demo||Object.keys(w.overrides||{}).length||Object.keys(w.dispositions||{}).length||Object.keys(w.reviewResolutions||{}).length||Object.keys(w).some(k=>!Object.prototype.hasOwnProperty.call(blankWeek(),k)));
}
function closureDates(w){return [...new Set([...(w.holidays||[]),...(w.importResult?.holidays||[])])]}
function normalCopyNote(note){return String(note||'').trim()}
function datedNote(note){return /\b\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?\b|\b20\d{2}\b|\b(today|tomorrow|this week|next week|cover|substitut\w*|temporary|cancel\w*|hoy|mañana|esta semana|próxima semana|sustituci\w*|temporal|cancel\w*)\b/i.test(note)}
function recurrenceSignature(l){return JSON.stringify([String(l.label).trim().toUpperCase(),l.type,l.teacherId,l.delivery,l.roomId||null,l.offsiteLocationId||null,l.startMinutes,l.endMinutes,!!l.online,!!l.ignored,l.activity||null])}
function confirmedForCopy(l,w){return l.approved&&l.status==='scheduled'&&!requiresImportReview(l,w)&&!closureDates(w).includes(l.date)&&!w.overrides[l.id]?.holidayReason&&!!teacher(l.teacherId)&&['group','individual','activity'].includes(l.type)&&E.validate([l],settings(w)).publishable}
function matchingEarlier(l,week){
  const offset=DAYS.findIndex((_,i)=>addDays(week,i)===l.date);
  if(offset<0)return null;
  for(let n=1;n<=4;n++){
    const prev=addDays(week,-7*n),w=state.weeks[prev];if(!w)continue;
    const matches=w.lessons.filter(x=>x.date===addDays(prev,offset)&&confirmedForCopy(x,w)&&recurrenceSignature(x)===recurrenceSignature(l));
    if(matches.length===1)return matches[0];
  }return null;
}
function copyReviewReasons(l,w=current(),week=state.week){
  const es=lang==='es',reasons=[],match=matchingEarlier(l,week),note=normalCopyNote(l.notes);
  if(l.type!=='group'&&!match)reasons.push(es?'Clase individual o actividad':'Individual lesson or activity');
  if((l.delivery!=='onsite'||l.online)&&!match)reasons.push(es?'Externo u online':'Offsite or online');
  if(note&&(!match||normalCopyNote(match.notes)!==note||datedNote(note)))reasons.push(es?'Tiene notas':'Has notes');
  if(requiresImportReview(l,w))reasons.push(es?'Importación pendiente':'Import still needs review');
  if(w.overrides[l.id]?.holidayReason||closureDates(w).includes(l.date))reasons.push(es?'Excepción de festivo':'Holiday exception');
  return reasons;
}
function previousCompleteWeek(week){
  for(let n=1;n<=4;n++){
    const key=addDays(week,-7*n),w=state.weeks[key];
    if(!w||closureDates(w).length||!!w.demo!==!!(state.weeks[week]?.demo))continue;
    if(DAYS.every((_,i)=>w.lessons.some(l=>l.date===addDays(key,i)&&confirmedForCopy(l,w))))return key;
  }return null;
}
function nextWeekPlan(week=state.week){
  const w=state.weeks[week]||blankWeek(),dest=addDays(week,7),closed=closureDates(w),template=closed.length?previousCompleteWeek(week):null;
  const eligible=w.lessons.filter(l=>l.approved&&l.status==='scheduled'&&!requiresImportReview(l,w)&&l.date>=week&&l.date<=addDays(week,4)).map(l=>({lesson:l,date:addDays(l.date,7),reasons:copyReviewReasons(l,w,week),sourceWeek:week,restored:false}));
  if(template){
    const earlier=state.weeks[template];
    for(let i=0;i<5;i++)if(closed.includes(addDays(week,i))&&!eligible.some(x=>x.date===addDays(dest,i))){
      for(const l of earlier.lessons.filter(l=>l.date===addDays(template,i)&&confirmedForCopy(l,earlier)))eligible.push({lesson:l,date:addDays(dest,i),reasons:copyReviewReasons(l,earlier,template),sourceWeek:template,restored:true});
    }
  }
  eligible.sort((a,b)=>a.date.localeCompare(b.date)||a.lesson.startMinutes-b.lesson.startMinutes);
  return {source:week,dest,template,closed,exists:weekHasContent(state.weeks[dest]),eligible,omitted:w.lessons.length-eligible.filter(x=>!x.restored).length};
}
function prepareNextWeek(week,ids,holidays=[],keepNotes=false){
  if(published||week!==state.week||!Array.isArray(ids)||!Array.isArray(holidays))return false;
  const plan=nextWeekPlan(week);
  if(plan.exists){toast('Next week already contains data. Open the existing draft instead.');return false}
  const selected=new Set(ids),days=[...new Set(holidays)];
  if(days.some(d=>!DAYS.some((_,i)=>addDays(plan.dest,i)===d)))return false;
  const items=plan.eligible.filter(x=>selected.has(x.lesson.id)&&!days.includes(x.date));
  if(!items.length&&!days.length)return false;
  change(()=>{const w=blankWeek();w.demo=current().demo;w.holidays=days.sort();w.lessons=items.map(({lesson:l,date,reasons,sourceWeek})=>{const {sourceCandidateId,sourceRecovery,copiedForReview,...details}=copy(l);const routine=!reasons.length,note=normalCopyNote(l.notes),match=matchingEarlier(l,sourceWeek),stable=!!note&&!!match&&normalCopyNote(match.notes)===note&&!datedNote(note);return {...details,id:uid(),date,notes:keepNotes||stable?l.notes||'':'',approved:routine,status:routine?'scheduled':'unresolved',copiedForReview:!routine}});state.weeks[plan.dest]=w;state.week=plan.dest;published=false;resetSheetSelection();activeTab='grid';teacherFilter='all';dayFilter='all'});
  const pending=current().lessons.filter(l=>l.copiedForReview).length;toast(pending?(lang==='es'?'Borrador preparado. '+pending+' clases especiales por confirmar.':'Draft ready. '+pending+' special arrangements to confirm.'):(lang==='es'?'Borrador preparado.':'Draft ready.'));return true;
}
let plannerWeek=null;
function plannerSelection(){
  const plan=nextWeekPlan(plannerWeek),body=$('plannerBody');
  const holidays=Array.from(body.querySelectorAll('[data-plan-holiday]:checked')).map(el=>el.value);
  const choices=Array.from(body.querySelectorAll('[data-plan-id]'));
  for(const el of choices){const blocked=holidays.includes(el.dataset.planDate);el.disabled=blocked;el.closest('.planner-row').classList.toggle('closed-day',blocked)}
  return {plan,holidays,ids:choices.filter(el=>el.checked&&!el.disabled).map(el=>el.value)};
}
function updatePlanner(){
  const {plan,holidays,ids}=plannerSelection(),es=lang==='es';
  $('plannerSummary').textContent=ids.length+' '+(es?'clases seleccionadas':'classes selected')+' · '+holidays.length+' '+(es?'días de cierre':'closure days')+' · '+(plan.eligible.length-ids.length+plan.omitted)+' '+(es?'no copiadas':'not copied');
  const chosen=new Set(ids),missing=DAYS.map((_,i)=>addDays(plan.dest,i)).filter(date=>!holidays.includes(date)&&!plan.eligible.some(x=>x.date===date&&chosen.has(x.lesson.id)));$('plannerMissing').textContent=missing.length?(es?'Sin clases seleccionadas: ':'No lessons selected: ')+missing.map(d=>nameDate(d,true)).join(', ')+(es?'. Comprueba antes de crear.':'. Check before creating.'):'';
  $('commitPlanner').disabled=!ids.length&&!holidays.length;
}
function duplicate(){
  if(published)return;
  const plan=nextWeekPlan(),es=lang==='es';plannerWeek=state.week;
  const title=`<h3>${esc(nameDate(plan.dest,true))} – ${esc(nameDate(addDays(plan.dest,4),true))}</h3>`;
  $('commitPlanner').textContent=plan.exists?(es?'Abrir semana':'Open existing week'):(es?'Crear borrador':'Create draft');
  if(plan.exists){
    $('plannerBody').innerHTML=title+`<p>${es?'La semana ya contiene datos. No se sobrescribirá.':'This week already contains data. It will not be overwritten.'}</p>`;
    $('commitPlanner').disabled=false;
  }else{
    const routine=plan.eligible.filter(x=>!x.reasons.length&&!x.restored),special=plan.eligible.filter(x=>x.reasons.length&&!x.restored),restored=plan.eligible.filter(x=>x.restored);
    const rows=items=>items.map(({lesson:l,date,reasons,restored})=>`<div class="planner-row"><label><input type="checkbox" data-plan-id data-plan-date="${esc(date)}" ${restored&&!reasons.length?'data-restore-routine':''} value="${esc(l.id)}" ${reasons.length||restored?'':'checked'}><span><strong>${esc(l.label)}</strong><small>${esc(nameDate(date,true))} · ${time(l.startMinutes)}–${time(l.endMinutes)} · ${esc(teacher(l.teacherId)?.name||tr('unresolved','Unassigned'))} · ${esc(lessonPlace(l))}</small>${reasons.length?`<small class="warn">${esc(reasons.join(' · '))}</small>`:''}${String(l.notes||'').trim()?`<small>${esc(String(l.notes).slice(0,180))}${String(l.notes).length>180?'…':''}</small>`:''}</span></label></div>`).join('');
    $('plannerBody').innerHTML=title+`<p>${es?'Selecciona los cierres de la próxima semana. Las clases habituales se seleccionan inicialmente; confirma qué actividades especiales se repiten.':'Mark any school closures. Routine group lessons are selected initially; choose which possible one-offs should repeat.'}</p><strong>${es?'Días de cierre':'School closures'}</strong><div class="planner-days">${DAYS.map((_,i)=>{const d=addDays(plan.dest,i);return `<label><input type="checkbox" data-plan-holiday value="${esc(d)}"> ${esc(nameDate(d,true))}</label>`}).join('')}</div><div class="planner-summary" id="plannerSummary" role="status"></div><p id="plannerMissing" class="warn" role="status"></p>${plan.closed.length?`<section class="planner-group"><strong>${es?'Recuperar días de cierre':'Restore days lost to school closures'}</strong><p>${plan.template?(es?'Se ha encontrado una semana anterior completa: ':'Earlier full teaching week found: ')+esc(nameDate(plan.template,true)):(es?'No hay una semana anterior completa guardada. Importa una semana normal o añade las clases que falten.':'No earlier complete week is saved. Import a normal week or add missing classes manually.')}</p>${restored.length?`<label class="planner-row"><span><input id="restoreRoutine" type="checkbox"> ${es?'Copiar clases habituales de esos días':'Copy normal lessons for those days'} (${restored.filter(x=>!x.reasons.length).length})</span></label><details><summary>${es?'Ver clases recuperables':'See restorable lessons'} (${restored.length})</summary>${rows(restored)}</details>`:''}</section>`:''}<details class="planner-group" ${special.length?'open':''}><summary>${es?'Revisar antes de copiar':'Check before copying'} (${special.length})</summary>${special.length?rows(special):`<p class="subtle">${es?'No se detectaron actividades especiales.':'No special arrangements flagged.'}</p>`}</details><details class="planner-group"><summary>${es?'Clases de grupo seleccionadas':'Routine group lessons'} (${routine.length})</summary>${routine.length?rows(routine):'<p>—</p>'}</details><label class="planner-row"><span><input id="plannerKeepNotes" type="checkbox"> ${es?'Conservar notas de las clases seleccionadas':'Keep notes from selected lessons'}</span></label><p class="subtle">${es?'Las clases habituales seleccionadas se copian como programadas. Las excepciones elegidas quedan pendientes; no se copian cancelaciones ni autorizaciones de festivos.':'Selected routine lessons are copied as scheduled. Repeated individual and offsite lessons can qualify as routine if the same booking was confirmed in a recent week. Selected special arrangements stay pending. Cancellations and holiday approvals do not carry over. Stable repeated notes carry over; dated notes are optional.'}</p>`;
    updatePlanner();
  }
  $('weekPlanner').showModal();
}
function commitWeekPlanner(){
  if(plannerWeek!==state.week||published){$('weekPlanner').close();return}
  const plan=nextWeekPlan(plannerWeek);
  if(plan.exists){$('weekPlanner').close();activeTab='grid';go(plan.dest);return}
  const {ids,holidays}=plannerSelection();if($('plannerMissing').textContent&&!confirm($('plannerMissing').textContent+' '+(lang==='es'?'¿Crear de todos modos?':'Create anyway?')))return;if(prepareNextWeek(plannerWeek,ids,holidays,$('plannerKeepNotes').checked===true))$('weekPlanner').close();
}
function download(name,content,type){let url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csv(){let cell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';let rows=[['Date','Start','End','Class','Teacher','Delivery','Room','Offsite','Status','Notes'],...shown().map(l=>[l.date,time(l.startMinutes),time(l.endMinutes),l.label,teacher(l.teacherId)?.name,l.delivery,l.roomId,site(l.offsiteLocationId)?.name,l.status,l.notes])];download('swift-timetable-'+state.week+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8')}

function reconcileSavedImports(all=false,quiet=false){
  if(published)return {accepted:0,sourceChecks:0,cancelled:0};
  const paletteReady=livePalette&&Object.keys(livePalette).length;
  const changes=[],totals={accepted:0,sourceChecks:0,cancelled:0};
  for(const [week,w] of Object.entries(state.weeks)){
    if((!all&&week!==state.week)||!w.importResult||w.published)continue;
    const draft=copy(w),automatic=E.applySourceAutomation(draft,state.importRules||[]),result=paletteReady?E.reconcileExistingImport(draft,state.teachers,livePalette,state.sites,state.columnMappings||{}):{accepted:0,sourceChecks:0};
    if(result.accepted||result.sourceChecks||automatic.cancelled||automatic.sourceChecks){changes.push([week,draft]);totals.accepted+=result.accepted;totals.sourceChecks+=result.sourceChecks+automatic.sourceChecks;totals.cancelled+=automatic.cancelled;}
  }
  if(changes.length){
    change(()=>{for(const [week,draft] of changes)state.weeks[week]=draft});
    toast(lang==='es'?totals.accepted+' clases verificadas; '+totals.cancelled+' cancelaciones; '+totals.sourceChecks+' comprobaciones resueltas.':totals.accepted+' verified classes accepted; '+totals.cancelled+' cancellations recognised; '+totals.sourceChecks+' source checks cleared. Changes autosave.');
  }else if(!quiet)toast(!paletteReady?(lang==='es'?'Registro de colores no disponible; no hay más correcciones seguras.':'Colours register unavailable; no further safe source corrections.'):(lang==='es'?'No hay más clases verificadas automáticamente.':'No further classes meet automatic acceptance rules. Review the remaining exceptions.'));
  return totals;
}
function confirmClearCandidates(){return reconcileSavedImports(false,false)}
function fromCandidate(c){return {id:uid(),sourceCandidateId:c.id,date:c.date,label:c.label||'(unclassified)',type:c.type,online:!!c.online,activity:c.activity||null,ignored:!!c.ignored,groupId:c.groupCode?'group:'+c.groupCode:null,teacherId:(state.teachers.find(t=>t.name.toLowerCase()===String(c.teacherLabel||'').toLowerCase())?.id||c.teacherId)||null,delivery:c.delivery,roomId:c.roomId,offsiteLocationId:c.offsiteLocationId,startMinutes:c.startMinutes,endMinutes:c.endMinutes,status:'unresolved',approved:false,notes:[...(c.annotations||[]).map(a=>a.text),...(c.source?.cells||[]).filter(a=>a.note).map(a=>a.address+': '+a.note)].join('\n')}}
function loadFile(obj){if(obj.schema===1&&obj.weeks&&Array.isArray(obj.teachers)&&Array.isArray(obj.sites)){if(!E.validDate(obj.week)||!Object.values(obj.weeks).every(w=>Array.isArray(w.lessons)&&Array.isArray(w.holidays)&&w.overrides&&w.dispositions&&w.reviewResolutions))throw Error('Invalid backup');if(!confirm('Replace local data with this backup?'))return;change(()=>{state=obj;lang=state.lang||'en';published=false;selection=null});return}let r=obj.importResult||(obj.snapshot&&obj.palette?E.migrate(obj.snapshot,obj.palette,{...(obj.options||{}),savedMappings:state.columnMappings||{}}):obj);if(!E.validDate(r.weekStart)||monday(r.weekStart)!==r.weekStart||!Array.isArray(r.candidates)||!Array.isArray(r.review))throw Error('Expected a migration preview or local backup');if((state.weeks[r.weekStart]?.lessons?.length||state.weeks[r.weekStart]?.published)&&!confirm('Replace this local draft with imported candidates? Existing published copy is retained.'))return;change(()=>{let w=blankWeek();w.published=state.weeks[r.weekStart]?.published||null;w.importResult=r;w.holidays=r.holidays||[];for(let c of r.candidates){if(E.excludeConfirmedRoomArtifact(w,c))continue;if(c.teacherId&&!teacher(c.teacherId)&&!state.teachers.some(t=>t.name.toLowerCase()===String(c.teacherLabel||'').toLowerCase())){state.teachers.push({id:c.teacherId,name:c.teacherLabel||c.teacherId,colour:/^#[0-9a-f]{6}$/i.test(c.sourceColour)?c.sourceColour:'#cccccc',contract:null})}if(c.offsiteLocationId&&!site(c.offsiteLocationId))state.sites.push({id:c.offsiteLocationId,name:c.offsiteLocationId});w.lessons.push(fromCandidate(c))}E.applySourceAutomation(w,state.importRules||[]);state.weeks[r.weekStart]=w;state.week=r.weekStart;activeTab='review';published=false;selection=null});toast('Imported as unresolved draft.')}
$('findClass').onclick=openSearch;$('closeSearch').onclick=()=>$('classSearch').close();$('searchQuery').oninput=renderSearch;$('searchResults').onclick=e=>{const b=e.target.closest('[data-search-id]');if(b){$('classSearch').close();locateLesson(b.dataset.searchId)}};
$('findAvailability').onclick=openAvailability;$('closeAvailability').onclick=()=>$('availabilityDialog').close();for(const id of ['availabilityDay','availabilityStart','availabilityEnd'])$(id).onchange=renderAvailability;
$('availabilityResults').onclick=e=>{const b=e.target.closest('[data-availability-id]');if(b&&!b.disabled)startAvailableLesson(b.dataset.availabilityKind,b.dataset.availabilityId)};
$('plannerBody').onchange=e=>{if(e.target.id==='restoreRoutine'){for(const el of $('plannerBody').querySelectorAll('[data-restore-routine]'))el.checked=e.target.checked;updatePlanner()}else if(e.target.matches('[data-plan-id],[data-plan-holiday]'))updatePlanner()};$('closePlanner').onclick=$('cancelPlanner').onclick=()=>$('weekPlanner').close();$('commitPlanner').onclick=commitWeekPlanner;
$('mobileUndo').onclick=()=>$('undo').click();$('mobileRedo').onclick=()=>$('redo').click();$('mobilePrepare').onclick=()=>$('duplicate').click();
$('mobileViewToggle').onclick=()=>{const button=$('mobileViewToggle');button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));};
$('mobileEditToggle').onclick=()=>{if(!$('mobileEditToggle').disabled)setMobileEditOpen(!mobileEditOpen);};
$('mobileAgendaToggle').onclick=()=>setMobileSurface(false);
$('agendaGrid').onclick=()=>setMobileSurface(true);
$('agendaSearch').onclick=openSearch;$('agendaAvailability').onclick=openAvailability;$('agendaPublished').onclick=()=>$('showPublished').click();
$('agendaDays').onclick=e=>{const b=e.target.closest('[data-agenda-day]');if(!b)return;dayFilter=b.dataset.agendaDay;resetSheetSelection();render();};
$('agendaTeacher').onchange=e=>{teacherFilter=e.target.value;resetSheetSelection();render();};
$('agendaLocation').onchange=e=>{mobileLocation=e.target.value;render();};
$('agendaClear').onclick=()=>{teacherFilter='all';mobileLocation='all';render();};
// A tap opens the editor; movement, cancelled or multi-touch gestures never do.
let agendaPointer=null;
$('agendaList').addEventListener('pointerdown',e=>{if(agendaPointer&&!e.isPrimary){agendaPointer.moved=true;return;}agendaPointer={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
function trackAgendaPointer(e){if(agendaPointer&&e.pointerId===agendaPointer.id&&Math.hypot(e.clientX-agendaPointer.x,e.clientY-agendaPointer.y)>10)agendaPointer.moved=true;}
$('agendaList').addEventListener('pointermove',trackAgendaPointer);
$('agendaList').addEventListener('pointerup',trackAgendaPointer);
$('agendaList').addEventListener('pointercancel',()=>{if(agendaPointer)agendaPointer.moved=true;});
$('agendaList').onclick=e=>{const b=e.target.closest('[data-agenda-id]');if(!b||published||!mobileAgendaMode()||(agendaPointer?.moved&&e.detail!==0))return;const l=shown().find(x=>x.id===b.dataset.agendaId);if(l)openEditor(l);};
$('panel').addEventListener('click',e=>{const b=e.target.closest('[data-agenda-teacher]');if(!b||!mobileAgendaMode()||!teacher(b.dataset.agendaTeacher))return;activeTab='grid';teacherFilter=b.dataset.agendaTeacher;mobileLocation='all';resetSheetSelection();render();window.scrollTo(0,0);});
$('mobileFocus').onclick=()=>{setMobileEditOpen(false);$('mobileViewToggle').setAttribute('aria-expanded','false');setMobileGridFocus(!mobileGridFocus);render();window.scrollTo(0,0);};
globalThis.matchMedia?.(compactMobileQuery).addEventListener?.('change',()=>{mobileUseGrid=false;mobileLocation='all';setMobileEditOpen(false);setMobileGridFocus(false);$('mobileViewToggle').setAttribute('aria-expanded','false');render()});
$('week').onchange=e=>go(e.target.value);$('prev').onclick=()=>go(addDays(state.week,-7));$('next').onclick=()=>go(addDays(state.week,7));$('undo').onclick=()=>stepHistory(true);$('redo').onclick=()=>stepHistory(false);$('duplicate').onclick=duplicate;$('newLesson').onclick=()=>{if(!mobileAgendaMode())return openEditor();const date=addDays(state.week,dayFilter==='all'?0:Number(dayFilter)),target={date,teacherId:teacherFilter==='all'?null:teacherFilter};if(mobileLocation.startsWith('room:')){target.delivery='onsite';target.roomId=mobileLocation.slice(5);}else if(mobileLocation.startsWith('site:')){target.delivery='external';target.offsiteLocationId=mobileLocation.slice(5);}else if(mobileLocation==='online')target.delivery='online';openEditor(null,target);};$('publish').onclick=publish;$('language').onclick=()=>{lang=lang==='en'?'es':'en';state.lang=lang;persist();render()};$('tabs').onclick=e=>{if(e.target.closest('#managementItems button'))$('managementMenu').open=false;let t=e.target.closest('[data-tab]');if(t){if(published&&t.dataset.tab!=='grid'&&t.dataset.tab!=='hours'&&t.dataset.tab!=='files'){toast('Return to the draft to edit settings or review imports.');return}activeTab=t.dataset.tab;render()}};function chooseDay(d){dayFilter=d;zoom=d==='all'?'overview':'fit';resetSheetSelection();$('sheetScroll').scrollLeft=0;if(compactMobileLayout())$('sheetScroll').scrollTop=0;render()}$('day').onchange=e=>chooseDay(e.target.value);$('dayNav').onclick=e=>{let b=e.target.closest('[data-day]');if(b)chooseDay(b.dataset.day)};$('toggleHours').onclick=()=>{hoursVisible=!hoursVisible;render()};$('filter').onchange=e=>{teacherFilter=e.target.value;resetSheetSelection();render()};$('zoom').onchange=e=>{zoom=e.target.value;render()};$('showPublished').onclick=()=>{published=!published;resetSheetSelection();render()};$('lessonForm').onsubmit=saveLesson;$('closeEditor').onclick=$('cancelEditor').onclick=()=>$('editor').close();$('deleteLesson').onclick=()=>removeLesson(editorId);
$('sheet').addEventListener('click',e=>{if(e.target.closest('.resize-handle')||$('editor').open)return;const el=e.target.closest('.lesson');if(el){selectSheetLesson(el.dataset.id,e.ctrlKey||e.metaKey,e.shiftKey);return}const lane=e.target.closest('.lane');if(lane&&(e.pointerType==='touch'||e.pointerType==='pen'||gridPointerType!=='mouse'||touchGridMode()))selectSheetSlot(targetAt(e,lane))});$('sheet').ondblclick=e=>{if(published||!directGridGestures()||$('editor').open||e.target.closest('.resize-handle'))return;const el=e.target.closest('.lesson');if(el){openEditor(current().lessons.find(x=>x.id===el.dataset.id));return}const lane=e.target.closest('.lane');if(lane)openEditor(null,targetAt(e,lane))};
$('quickApply').onclick=()=>applyQuickCode($('quickCode').value);$('quickCode').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyQuickCode(e.target.value)}};
$('quickRooms').onclick=toggleRoomHighlights;$('quickDetails').onclick=quickDetails;$('quickCancel').onclick=quickCancel;$('quickCopy').onclick=copySheetLessons;$('quickPaste').onclick=()=>pasteSheetLessons();
$('teacherPalette').onclick=e=>{const b=e.target.closest('[data-quick-teacher]');if(b&&!b.disabled)assignSheetTeacher(b.dataset.quickTeacher)};
document.addEventListener('keydown',e=>{if(published||mobileAgendaMode()||activeTab!=='grid'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('editor').open||['classSearch','availabilityDialog','weekPlanner','sourcePicker','syncDialog'].some(id=>$(id).open))return;const k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey){if(k==='c'&&selectedLessons().length){e.preventDefault();copySheetLessons()}if(k==='v'&&usableSlot()&&sheetClipboard){e.preventDefault();pasteSheetLessons()}return}if(e.key==='F2'){e.preventDefault();quickDetails()}else if(e.key.length===1&&!e.altKey&&e.key!==' '&&!$('quickCode').disabled&&!e.target.closest('button')){e.preventDefault();$('quickCode').focus();$('quickCode').value=e.key}});$('sheet').ondragstart=startMoveDrag;$('sheet').ondragover=previewMoveDrag;$('sheet').ondrop=dropMoveDrag;$('sheet').ondragend=clearMoveDrag;
$('sheet').addEventListener('dragleave',e=>{if(moveDrag&&!$('sheet').contains(e.relatedTarget))hideMovePreview()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&moveDrag)clearMoveDrag()});
$('sheet').oncontextmenu=e=>{if(published)return;e.preventDefault();if(!directGridGestures())return;let el=e.target.closest('[data-id]'),lane=e.target.closest('.lane'),l=current().lessons.find(x=>x.id===el?.dataset.id),target=lane?targetAt(e,lane):null,ctx=$('context');if(!lane)return;ctx.innerHTML=l?`<button data-action="edit">${tr('edit','Edit lesson')}</button><button data-action="copy">${tr('copy','Copy lesson')}</button><button data-action="cancel">${tr('cancelLesson','Cancel lesson')}</button><button data-action="delete">${tr('delete','Delete')}</button>`:`<button data-action="add">${tr('new','New lesson')}</button>${clipboard?`<button data-action="paste">${tr('paste','Paste here')}</button>`:''}`;ctx.hidden=false;ctx.style.left=Math.min(e.clientX,innerWidth-180)+'px';ctx.style.top=Math.min(e.clientY,innerHeight-170)+'px';ctx.onclick=ev=>{let a=ev.target.dataset.action;ctx.hidden=true;if(a==='edit')openEditor(l);if(a==='copy'){clipboard=copy(l);toast('Copied lesson. Right-click a destination cell.')}if(a==='cancel'){if(l.sourceCandidateId){openEditor(l);return}change(()=>{l.status='cancelled';l.approved=true})}if(a==='delete')removeLesson(l.id);if(a==='add')openEditor(null,target);if(a==='paste'){let n={...clipboard,id:null,sourceCandidateId:null,date:target.date,startMinutes:target.start,endMinutes:Math.min(1320,target.start+clipboard.endMinutes-clipboard.startMinutes),delivery:target.delivery,roomId:target.roomId};openEditor(n)}}};document.addEventListener('click',e=>{if(!e.target.closest('#managementMenu'))$('managementMenu').open=false;if(!e.target.closest('#context'))$('context').hidden=true;let edit=e.target.closest('[data-edit]');if(edit){if(published){toast('Return to draft to edit lessons.');return}openEditor(current().lessons.find(x=>x.id===edit.dataset.edit));return}let w=current(),id=e.target.id;const dateAction=e.target.closest('[data-confirm-date]');if(dateAction){confirmSourceDate(dateAction.dataset.confirmDate);return}if(id==='openAttention'&&!published){activeTab='review';render();return}let bulk=e.target.closest('[data-bulk-holiday]');if(bulk){bulkExclude('holiday',bulk.dataset.bulkHoliday);return}if(id==='applyColumnMapping'){mapColumn();return;}if(id==='applyFridayRoom12'){applyFridayRoom12();return;}if(id==='runImportRules'){reconcileSavedImports(false,false);return;}const remember=e.target.closest('[data-remember-rule]');if(remember){rememberImportRule(remember.dataset.rememberRule);return;}const toggleRule=e.target.closest('[data-toggle-import-rule]');if(toggleRule){updateImportRule(toggleRule.dataset.toggleImportRule);return;}const editRule=e.target.closest('[data-edit-import-rule]');if(editRule){updateImportRule(editRule.dataset.editImportRule,true);return;}if(id==='applyVerifiedCorrections'||id==='applyGreenVerified'){applyVerifiedCorrections();return;}if(id==='applyColourRules'){applyColourAssignments();return;}if(id==='applyMigrationCorrections'){if(published)return;const plan=E.pendingCorrectionPlan(w);if(plan.length&&confirm('Apply '+plan.length+' verified source corrections? Only pending untouched or column-mapped records are changed. Nothing is approved or published.')){change(()=>E.applyPendingCorrections(w,state.sites));toast('Source corrections applied. Review remaining exceptions.');}return;}if(id==='bulkBlank'){bulkExclude('blank');return}if(id==='acceptClear')confirmClearCandidates();if(id==='confirmCopied'&&!published&&confirm('Confirm the remaining copied lessons as scheduled? Verify dates, cover and one-off lessons first.'))change(()=>{for(let l of w.lessons)if(l.copiedForReview&&l.status==='unresolved'&&(!w.holidays.includes(l.date)||w.overrides[l.id]?.holidayReason)){l.status='scheduled';l.approved=true;delete l.copiedForReview}});if(id==='importFile'){if(published){toast('Return to draft to import.');return}$('fileInput').click()};if(id==='backup')download('swift-timetable-backup.json',JSON.stringify(state,null,2),'application/json');if(id==='csv')csv();if(id==='addTeacher'){let name=prompt('Teacher name');if(name?.trim())change(()=>state.teachers.push({id:uid(),name:name.trim(),colour:'#b9c9d5',contract:null}))}if(id==='addSite'){let name=prompt('Offsite location name');if(name?.trim())change(()=>state.sites.push({id:uid(),name:name.trim()}))}let b=e.target.closest('[data-exclude]');if(b&&!published){let key=b.dataset.exclude;if(!w.importResult?.candidates.some(c=>c.id===key))return;if(confirm(lang==='es'?'¿Quitar este registro del horario? Se conservará el origen y podrás deshacerlo.':'Remove this record from the timetable? The source is retained and you can undo it.'))change(()=>{const reason='Administrator confirmed that this source record should not appear in the timetable.';w.lessons=w.lessons.filter(l=>l.sourceCandidateId!==key);w.dispositions[key]={action:'excluded',reason};for(const r of w.importResult.review)if(r.candidateId===key&&!E.annotationReviewCode(r.code)&&!w.reviewResolutions[r.id]?.reason)w.reviewResolutions[r.id]={reason};})}b=e.target.closest('[data-restore]');if(b)change(()=>{let c=w.importResult.candidates.find(x=>x.id===b.dataset.restore);if(c&&!w.lessons.some(l=>l.sourceCandidateId===c.id)){w.lessons.push(fromCandidate(c));delete w.dispositions[c.id];for(const r of w.importResult.review)if(r.candidateId===c.id)delete w.reviewResolutions[r.id]}});b=e.target.closest('[data-resolve]');if(b){let key=b.dataset.resolve,reason=prompt('Explain how this source issue was resolved',w.reviewResolutions[key]?.reason||'');if(reason?.trim())change(()=>w.reviewResolutions[key]={reason:reason.trim()})}});
$('panel').onchange=e=>{let x=e.target,d=x.dataset;if(x.id==='reviewFilter'){reviewFilter=x.value;render();return}if(d.teacherName&&x.value.trim())change(()=>teacher(d.teacherName).name=x.value.trim());if(d.colour&&/^#[0-9a-f]{6}$/i.test(x.value))change(()=>teacher(d.colour).colour=x.value);if(d.contract){let n=x.value===''?null:Number(x.value)*60;if(n===null||Number.isInteger(n)&&n>=0&&n<=6000)change(()=>teacher(d.contract).contract=n)}if(d.site&&x.value.trim())change(()=>site(d.site).name=x.value.trim());if(d.holiday)change(()=>{let h=current().holidays;current().holidays=x.checked?[...new Set([...h,d.holiday])]:h.filter(v=>v!==d.holiday)})};$('fileInput').onchange=async e=>{try{let file=e.target.files[0];if(file){if(file.size>15e6)throw Error('File exceeds 15 MB');loadFile(JSON.parse(await file.text()))}}catch(err){toast(err.message)}finally{e.target.value=''}};document.addEventListener('keydown',e=>{if(['editor','classSearch','availabilityDialog','weekPlanner','sourcePicker','syncDialog'].some(id=>$(id).open)||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();stepHistory(!e.shiftKey)}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();stepHistory(false)}if(e.key==='Enter'&&e.target.closest('[data-id]')&&!published){openEditor(current().lessons.find(x=>x.id===e.target.closest('[data-id]').dataset.id))}if(e.key==='Delete'&&!mobileAgendaMode()&&selection&&!published&&selectedLessons().length===1)removeLesson(selection);if(e.key==='Escape'){$('context').hidden=true;$('managementMenu').open=false}});persist();render();

/* Only included in the private Apps Script HTML service build. */
(()=>{
  if(!connectedMode)return;
  let syncStatus=null;
  let revision=0, baseline='', ready=false, busy=false, saving=false, sources=[], timer=null, queuedKey=null, saveError=null, savedAt=null;
  const AUTOSAVE_MS=2000;
  const rpc=globalThis.SWIFT_RPC;
  if(typeof rpc!=='function')throw Error('Secure transport unavailable.');
  // Navigation and language are view preferences, not scheduling edits. Ignore empty weeks created by navigation.
  // Canonical key: RPC or server normalisation may reorder object properties.
  const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
  const key=(value=state)=>{const {week,lang,weeks,...data}=value;const blank=canonical(blankWeek());return canonical({...data,weeks:Object.fromEntries(Object.entries(weeks).filter(([,w])=>canonical(w)!==blank))});};
  const dirty=()=>key()!==baseline;
  const locked=()=>busy||saving;
  const cancelTimer=()=>{clearTimeout(timer);timer=null;queuedKey=null};
  function schedule(){if(!ready||locked()||saveError||!dirty()){cancelTimer();return;}const k=key();if(timer!==null&&queuedKey===k)return;cancelTimer();queuedKey=k;timer=setTimeout(()=>{timer=null;queuedKey=null;save()},AUTOSAVE_MS);}
  const toolbar=document.createElement('div');toolbar.id='connectedToolbar';document.body.classList.add('connected-ui');
  toolbar.innerHTML='<span id="serverRevision" role="status" aria-live="polite">Loading…</span><button id="syncSummary" aria-haspopup="dialog">Sync status</button><button id="serverSave" hidden>Save now</button><button id="saveRecovery" hidden>Export backup</button><button id="saveReload" hidden>Reload draft</button>';
  $('workspace').before(toolbar);
  const signOut=document.createElement('button');signOut.id='signOut';signOut.textContent='Sign out';signOut.onclick=()=>{if(dirty()||locked()||saveError){alert('Save your draft or export a backup before signing out.');return;}globalThis.SWIFT_SIGNOUT()};$('managementItems').append(signOut);
  $('noticeText').before(toolbar);
  $('managementItems').insertAdjacentHTML('beforeend','<hr><button id="serverImport">Import timetable</button><button id="serverSync">Sync now</button><button id="serverRepairRooms">Repair room assignments</button><div id="serverSyncInfo" class="subtle" style="padding:6px 11px;white-space:pre-wrap"></div><button id="serverHistory">Version history</button><button id="serverReload">Reload draft</button><button id="serverUndoImport" class="danger">Reset imported week</button><div id="serverRevisionInfo" class="subtle" style="padding:6px 11px"></div>');
  const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;z-index:9999;background:#f4f7f9;color:#16364b;display:grid;place-items:center;padding:24px';overlay.innerHTML='<div style="max-width:520px"><h2>Connecting to private timetable…</h2><p id="connectionError">Checking Google identity and loading the shared draft.</p></div>';document.body.append(overlay);
  function syncDescription(){const es=lang==='es',registered=sources.some(s=>s.week===state.week),imported=!!current().importResult;return {week:state.week,source:imported?(es?'Horario importado':'Source imported'):registered?(es?'Origen registrado; sin importar':'Source registered; not imported'):(es?'Sin origen registrado':'No registered source'),run:!syncStatus?.at?(es?'Sin comprobación registrada':'No recorded check'):syncStatus.state==='error'?(es?'Error de sincronización':'Sync failed'):syncStatus.state==='review'?(es?'Revisión de sincronización':'Sync needs review'):syncStatus.state==='busy'?(es?'Sincronizando':'Sync running'):(es?'Comprobación completada':'Check completed'),at:syncStatus?.at?new Date(syncStatus.at).toLocaleString(es?'es-ES':'en-GB',{timeZone:'Europe/Madrid'}):'—'};}
  function updateSyncDetails(){const d=syncDescription(),es=lang==='es',id=current().importResult?.sourceId;const detail=$('syncDetails');detail.innerHTML='<p><strong>'+esc(d.week)+'</strong> · '+esc(d.source)+'</p><p>'+esc(d.run)+' · '+esc(d.at)+'</p>'+(/^[A-Za-z0-9_-]{20,}$/.test(id||'')?'<p><a target="_blank" rel="noopener noreferrer" href="https://docs.google.com/spreadsheets/d/'+esc(id)+'/edit">'+(es?'Abrir horario original':'Open original timetable')+'</a></p>':'')+(syncStatus?.imported?.length?'<p>'+esc((es?'Semanas importadas: ':'Imported weeks: ')+syncStatus.imported.join(', '))+'</p>':'')+(syncStatus?.alerts?.length?'<ul>'+syncStatus.alerts.map(x=>'<li>'+esc((x.week?x.week+': ':'')+x.message)+'</li>').join('')+'</ul>':'');$('syncDialogTitle').textContent=es?'Importación y sincronización':'Import and synchronisation';$('syncDialogRun').textContent=es?'Sincronizar ahora':'Sync now';$('syncDialogRun').disabled=locked()||dirty()||!!saveError;}
  function update(){if(!ready)return;const es=lang==='es',pending=dirty(),blocked=locked(),conflict=saveError?.conflict;
    const status=busy?(es?'Procesando…':'Working…'):saving?(es?'Guardando…':'Saving…'):saveError?(conflict?(es?'Cambios en otro dispositivo':'Draft changed elsewhere'):(!pending?(es?'Comprobar guardado':'Check save status'):(es?'Guardado pendiente':'Not saved'))):pending?(es?'Cambios sin guardar':'Unsaved changes'):(es?'Guardado':'Saved');
    const el=$('serverRevision');el.textContent=status;el.style.color=saveError?'#a12930':pending||saving||busy?'#795218':'#24714c';el.title=(saveError?.message||'Saved automatically after 2 seconds of inactivity.')+' · Revision '+revision+(savedAt?' · '+savedAt:'');
    $('serverRevisionInfo').textContent=(es?'Revisión ':'Revision ')+revision;
    $('serverSync').disabled=blocked||pending||!!saveError;
    const sync=syncDescription();$('syncSummary').textContent=sync.source+' · '+sync.run;$('syncSummary').title=sync.at;$('syncSummary').classList.toggle('sync-warning',['error','review'].includes(syncStatus?.state));if($('syncDialog').open)updateSyncDetails();
    $('serverRepairRooms').disabled=blocked||pending||!!saveError||published||!!current().published||!current().importResult;
    $('serverRepairRooms').textContent=es?'Reparar asignaciones de aula':'Repair room assignments';
    $('serverSync').textContent=es?'Sincronizar ahora':'Sync now';
    $('serverSyncInfo').textContent=syncStatus?.at?('Sync: '+syncStatus.state+' · '+new Date(syncStatus.at).toLocaleString('en-GB',{timeZone:'Europe/Madrid'})+(syncStatus.imported?.length?'\nImported: '+syncStatus.imported.join(', '):'')+(syncStatus.alerts?.length?'\n'+syncStatus.alerts.map(x=>(x.week?x.week+': ':'')+x.message).join('\n'):'')):'Synchronisation has not run yet.';
    $('serverSave').hidden=!(pending&&!blocked&&!conflict);$('serverSave').disabled=blocked||!pending||!!conflict;$('serverSave').textContent=saveError?(es?'Reintentar':'Retry save'):(es?'Guardar ahora':'Save now');
    $('saveRecovery').hidden=!saveError;$('saveReload').hidden=!saveError;$('saveRecovery').disabled=blocked;$('saveReload').disabled=blocked;
    $('noticeText').closest('.notice').classList.toggle('has-save-error',!!saveError);
    if($('recoverMissingSource'))$('recoverMissingSource').disabled=blocked||pending||!!saveError||published;$('serverImport').disabled=blocked||pending||!!saveError||published;$('serverReload').disabled=blocked;$('serverHistory').disabled=blocked;
    $('serverUndoImport').disabled=blocked||pending||!!saveError||published||!current().importResult||!!current().published;$('serverUndoImport').title=pending||saveError?'Save or reload before resetting an import.':current().published?'Published weeks cannot be reset.':'Reset the selected unpublished imported draft';
    $('serverImport').textContent=es?'Importar horario':'Import timetable';$('serverHistory').textContent=es?'Historial de versiones':'Version history';$('serverReload').textContent=es?'Recargar borrador':'Reload draft';$('serverUndoImport').textContent=es?'Restablecer semana importada':'Reset imported week';
    $('saveRecovery').textContent=es?'Exportar copia':'Export backup';$('saveReload').textContent=es?'Recargar borrador':'Reload draft';
    $('publish').disabled=blocked||pending||!!saveError||published;$('publish').textContent=es?'Guardar copia privada':'Save private snapshot';
    $('draftLabel').textContent=published?(es?'Copia privada':'Private snapshot'):(es?'Borrador':'Draft');
    $('noticeText').textContent=saveError?(conflict?(es?'Otro usuario ha guardado cambios. Exporta una copia antes de recargar.':'Another editor saved changes. Export your draft before reloading.'):(pending?(es?'Tus cambios siguen en esta pestaña. Reintenta o exporta una copia.':'Your edits are in this tab. Retry saving or export a backup.'):(es?'Recarga para comprobar el guardado.':'Reload to verify the saved draft.'))):published?(es?'Solo lectura. No se envía al profesorado.':'Read-only. Not distributed to teachers.'):(es?'Guardado automático · No se envía al profesorado.':'Autosave on · Not shared with teachers.');
    $('saveState').textContent=status;let h=document.querySelector('[data-t="local"]');if(h)h.textContent=es?'Administración privada':'Private timetable';if(activeTab==='files'){let b=$('importFile');if(b){b.disabled=true;b.title='Use Manage → Import timetable; arbitrary JSON replacement is disabled in shared mode.'}let p=$('panel').querySelector('.subtle');if(p)p.textContent='Private exports only. Use Manage → Import timetable to import a source week. Teacher distribution is not enabled.';if(b&&!$('recoverBackup')){const recover=document.createElement('button');recover.id='recoverBackup';recover.textContent='Recover unsaved JSON draft';recover.onclick=()=>{if(locked()||dirty()||saveError||published){alert('Load a clean shared draft before recovery. Keep your backup private.');return}$('fileInput').click()};b.parentElement.append(' ',recover);}if($('recoverBackup'))$('recoverBackup').disabled=blocked||pending||!!saveError||published;}}
  const oldRender=render;render=function(){oldRender();update();schedule()};
  function adopt(r,restoreView=false){if(Object.prototype.hasOwnProperty.call(r,'syncStatus'))syncStatus=r.syncStatus;cancelTimer();saveError=null;savedAt=null;if(Object.prototype.hasOwnProperty.call(r,'palette')){livePalette=r.palette;paletteError=r.paletteError||null;}revision=r.revision;state=r.state;lang=state.lang||'en';if(restoreView)restoreWorkspaceView();published=false;resetSheetSelection();undo=[];redo=[];current();baseline=key();render()}
  async function action(fn){if(!ready||locked())return;cancelTimer();busy=true;toolbar.setAttribute('aria-busy','true');update();const shield=document.createElement('div');shield.style.cssText='position:fixed;inset:0;z-index:9998;background:#ffffff44;cursor:wait';document.body.append(shield);const blocked=[...document.body.children].filter(x=>x!==shield&&x.tagName!=='SCRIPT');const prior=blocked.map(x=>x.inert);blocked.forEach(x=>x.inert=true);try{await fn()}catch(e){if(/REVISION_CONFLICT/.test(e.message))saveError={conflict:true,message:e.message};toast(e.message);alert(e.message)}finally{blocked.forEach((x,i)=>x.inert=prior[i]);shield.remove();busy=false;toolbar.removeAttribute('aria-busy');update();schedule()}}
  async function save(manual=false){if(!ready||locked()||!dirty()||saveError?.conflict||(!manual&&saveError))return;cancelTimer();const sent=JSON.parse(JSON.stringify(state)),expected=revision,sentKey=key(sent);saveError=null;saving=true;update();try{const r=await rpc('saveDraft',expected,sent);revision=r.revision;
    // Acknowledge the exact submitted draft; never enqueue a save solely because
    // the server returned normalised state. Preserve any edit made during the RPC.
    if(key()===sentKey){const viewWeek=state.week,viewLang=state.lang;state=r.state;state.week=viewWeek;state.lang=viewLang;current();baseline=key();render();}else{baseline=sentKey;}
    savedAt=new Date().toLocaleTimeString('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',second:'2-digit'});if(manual)toast('Shared draft saved.');}catch(e){saveError={conflict:/REVISION_CONFLICT/.test(e.message),message:e.message};toast(saveError.conflict?'Autosave paused: another revision exists. Export your changes before reloading.':'Autosave failed. Changes remain in this tab. Retry save.');}finally{saving=false;update();schedule()}}
  document.addEventListener('click',e=>{
    if(e.target.id!=='recoverMissingSource'||!ready||locked()||dirty()||saveError||published)return;
    const week=state.week;
    action(async()=>{
      const result=await rpc('recoverSourcePreview',revision,week);
      if(result.revision!==revision||state.week!==week||dirty())throw Error('The draft changed. Reload before recovery.');
      const plan=result.plan||[];
      if(!plan.length){toast(lang==='es'?'No hay clases adicionales verificadas.':'No additional lessons could be verified automatically.');return;}
      if(!confirm((lang==='es'?'Recuperar ':'Recover ')+plan.length+(lang==='es'?' clases verificadas sin sobrescribir el horario?':' verified missing lessons without overwriting the timetable?')))return;
      change(()=>{
        const w=current();
        for(const row of plan){
          if(row.teacher&&!state.teachers.some(t=>t.id===row.teacher.id))state.teachers.push(row.teacher);
          if(row.site&&!state.sites.some(t=>t.id===row.site.id))state.sites.push(row.site);
          const l={...row.lesson,id:uid()};w.lessons.push(l);
          for(const id of row.reviewIds)w.reviewResolutions[id]={reason:'Recovered verified source lesson '+l.label+' ('+l.sourceRecovery.candidateId+'). Original source evidence retained.'};
        }
      });
      toast(plan.length+(lang==='es'?' clases recuperadas.':' missing lessons recovered. Changes autosave.'));
    });
  });
  $('serverSave').onclick=()=>save(true);
  $('saveRecovery').onclick=()=>download('swift-draft-revision-'+revision+'.json',JSON.stringify(state,null,2),'application/json');
  $('saveReload').onclick=()=>$('serverReload').click();
  $('serverReload').onclick=()=>{if((dirty()||saveError)&&!confirm('Discard unsaved shared changes and load the latest server revision? Export a JSON backup first if needed.'))return;action(async()=>{const r=await rpc('getPilot');sources=r.sources;const week=state.week,language=state.lang;r.state.week=week;r.state.lang=language;adopt(r);toast('Shared draft reloaded.')})};
  $('syncSummary').onclick=()=>{updateSyncDetails();$('syncDialog').showModal();};
  $('closeSyncDialog').onclick=()=>$('syncDialog').close();
  $('syncDialogRun').onclick=()=>{$('syncDialog').close();$('serverSync').click();};
  $('serverSync').onclick=()=>{if(!ready||locked()||dirty()||saveError)return;action(async()=>{const viewWeek=state.week,viewLang=state.lang;const result=await rpc('syncNow');const r=await rpc('getPilot');sources=r.sources;r.state.week=viewWeek;r.state.lang=viewLang;adopt(r);toast(result.state==='busy'?'Synchronisation already running.':result.state==='error'?'Synchronisation failed; see Manage.':result.imported.length?result.imported.length+' new week(s) imported.':syncDescription().source+' · '+syncDescription().run)})};
  $('serverRepairRooms').onclick=()=>{
    if(!ready||locked()||dirty()||saveError||published||current().published||!current().importResult)return;
    const week=state.week;
    action(async()=>{
      const result=await rpc('recoverSourcePreview',revision,week);
      if(result.revision!==revision||state.week!==week||dirty())throw Error('Draft changed. Reload before repair.');
      const plan=result.roomPlan||[];
      if(!plan.length){toast(lang==='es'?'No hay asignaciones verificadas para reparar.':'No verified room assignments to repair.');return;}
      if(!confirm((lang==='es'?'Reparar ':'Repair ')+plan.length+(lang==='es'?' asignaciones verificadas con el horario original?':' room assignments verified against the original timetable?')+'\n'+plan.map(p=>{const l=current().lessons.find(x=>x.id===p.lessonId);return (l?.label||'')+' · '+p.date+' '+time(p.startMinutes)+' · Room '+p.roomId.slice(5)}).join('\n')))return;
      change(()=>{
        const w=current();
        for(const p of plan){
          const l=w.lessons.find(x=>x.id===p.lessonId);
          if(!l||l.sourceCandidateId!==p.candidateId||l.roomId||l.delivery||l.approved||l.status!=='unresolved')throw Error('Room repair no longer matches the draft.');
          l.delivery='onsite';l.roomId=p.roomId;l.offsiteLocationId=null;
          for(const id of p.reviewIds)w.reviewResolutions[id]={reason:p.reason};
        }
        const ids=new Set(plan.map(p=>p.candidateId));
        E.acceptCleanImport({...w,importResult:{...w.importResult,candidates:w.importResult.candidates.filter(c=>ids.has(c.id))}},state.teachers,livePalette);
      });
      toast(plan.length+(lang==='es'?' asignaciones reparadas.':' room assignments repaired. Changes autosave.'));
    });
  };
  function updateSourcePicker(){
    const available=sources.find(s=>s.week===$('sourceWeek').value&&!weekHasContent(state.weeks[s.week]));
    $('importSourceButton').disabled=!available||locked()||dirty()||!!saveError||published;
    $('sourceInfo').textContent=available?(lang==='es'?'Se importará un nuevo borrador. Las clases claras se aceptarán automáticamente. No se sobrescriben semanas existentes.':'Import a new draft. Clear records are accepted automatically. Existing weeks will not be overwritten.'):(lang==='es'?'No hay semanas de origen disponibles para importar.':'No configured source weeks are available for import.');
  }
  $('serverImport').onclick=()=>{
    if(!ready||locked()||dirty()||saveError||published)return;
    const available=sources.filter(s=>!weekHasContent(state.weeks[s.week]));
    const selected=available.find(s=>s.week===state.week)?.week||available[0]?.week||'';
    $('sourceWeek').innerHTML=available.length?option('',lang==='es'?'Elige semana':'Choose week',selected)+sources.map(s=>{const occupied=weekHasContent(state.weeks[s.week]);return `<option value="${esc(s.week)}" ${s.week===selected?'selected':''} ${occupied?'disabled':''}>${esc(s.label||s.week)}${occupied?(lang==='es'?' (ya existe)':' (already in use)'):''}</option>`}).join(''):option('',lang==='es'?'No hay semanas disponibles':'No available source weeks','');
    updateSourcePicker();$('sourcePicker').showModal();
  };
  $('sourceWeek').onchange=updateSourcePicker;
  $('closeSourcePicker').onclick=$('cancelSourcePicker').onclick=()=>$('sourcePicker').close();
  $('importSourceButton').onclick=()=>{
    const week=$('sourceWeek').value;
    if(!sources.some(s=>s.week===week)||weekHasContent(state.weeks[week])||locked()||dirty()||saveError||published){updateSourcePicker();return}
    $('sourcePicker').close();return action(async()=>{if(dirty()||weekHasContent(state.weeks[week]))throw Error('Choose an unused source week after saving the draft.');const r=await rpc('importWeek',revision,week);activeTab='review';adopt(r);toast('Imported. '+Object.values(current().dispositions).filter(d=>d.action==='accepted').length+' accepted automatically. Review remaining exceptions.')});
  };
  $('serverUndoImport').onclick=()=>action(async()=>{if(dirty())throw Error('Save or reload before undoing an import.');const w=current(),week=state.week;if(!w.importResult||w.published||published)throw Error('Only unpublished imported drafts can be reset.');if(!confirm('Undo import for week '+week+'? This clears ALL '+w.lessons.length+' lesson records, holiday settings and review decisions in this week, including manual edits. Earlier revisions remain in the audit ledger. Other weeks and teacher settings are unchanged.'))return;if(prompt('Type RESET to confirm clearing week '+week+'.')!=='RESET')return;adopt(await rpc('undoImport',revision,week));activeTab='grid';render();toast('Import undone. You can import the source week again.');});
  $('serverHistory').onclick=()=>action(async()=>{const rows=await rpc('listVersions');if(!rows.length){alert('No saved revisions yet.');return}const listing=rows.map(r=>`#${r.revision} · ${r.at} · ${r.action} · ${r.actor}`).join('\n');if(dirty()||saveError){alert(listing+'\nSave or reload before restoring a draft.');return}const input=prompt(listing+'\n\nTo restore only the selected week as a draft, enter a revision number (Cancel to close).');if(!input)return;const target=Number(input);if(!rows.some(r=>r.revision===target))throw Error('Choose a listed revision.');if(!confirm('Restore the selected week as a new draft? Published snapshots remain unchanged.'))return;adopt(await rpc('restoreWeekDraft',revision,target,state.week));toast('Draft restored as a new revision.')});
  $('publish').onclick=()=>action(async()=>{if(dirty())throw Error('Save the shared draft before publishing.');if(!validation().publishable)throw Error('Resolve validation errors before publication.');const omitted=current().lessons.length-E.snapshotLessons(current()).length;if(!confirm('Create a private published snapshot?'+(omitted?' '+omitted+' pale-green pending records will remain in the draft, not the snapshot.':'')+' This does not notify teachers.'))return;adopt(await rpc('publishWeek',revision,state.week));toast('Private snapshot created.')});
  loadFile=function(backup){if(!ready||locked()||dirty()||saveError||published)throw Error('Load a clean shared draft before recovering a backup.');if(!backup||backup.schema!==1||!backup.weeks||!Array.isArray(backup.teachers)||!Array.isArray(backup.sites))throw Error('Expected a Timetable Manager JSON backup.');const base=prompt('Enter the shared revision displayed when this backup was exported. Recovery is allowed only if it still matches the current server revision.',String(revision));if(base===null)return;if(!/^\d+$/.test(base.trim())||Number(base)!==revision)throw Error('Backup revision does not match the current revision. Do not overwrite another editor’s changes.');if(!confirm('Recover the draft edits from this backup as a new shared revision? This replaces editable draft data only; source evidence and published snapshots remain protected. Confirm the backup belongs to this pilot and revision.'))return;return action(async()=>{const r=await rpc('saveDraft',revision,backup);adopt(r);toast('Backup recovered as a new shared draft revision.')});};
  window.addEventListener('beforeunload',e=>{if(ready&&(dirty()||saving)){e.preventDefault();e.returnValue=''}});
  rpc('getPilot').then(r=>{sources=r.sources;ready=true;adopt(r,true);overlay.remove();try{reconcileSavedImports(true,true)}catch(e){console.error('Existing import reconciliation skipped',e);toast('Automatic review could not complete; your original draft is unchanged.')}}).catch(e=>{$('connectionError').textContent=e.message+' — no shared data was loaded. Reload after resolving access.'});
})();
