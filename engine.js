/* Portable, side-effect-free rules adapted from swiftenglish/timetable Code.gs
 * GitHub blob 9cb4330b57d15480871ccb57c8b61958ec40bef7 (main, 2026-12-05).
 * Keep in sync with the teacher-facing parser; no Google dependencies. */
var SwiftSourceRules = (() => {
  const ROOM_DECORATIVE_COLOURS = ['#e5d8f6', '#d9d2e9'];
  const OFFSITE_DECORATIVE_COLOURS = ['#b7b7b7'];
  const CLASS_PREFIXES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', '121', '122', '123', '124', '125',
    'IBC', 'DOM', 'KET', 'PET', 'FCE', 'CAE', 'CPE', 'IELTS', 'TOEFL', 'K1', 'K2', 'K3',
    'K4', 'K5', 'MOVERS', 'STARTERS', 'FLYERS'];
  function isDecorativeCell_(room, colour, offsite) {
    const hex = String(colour || '').trim().toLowerCase();
    if (offsite && OFFSITE_DECORATIVE_COLOURS.includes(hex)) return true;
    return !offsite && (String(room).trim() === '1' || String(room).trim() === '3') &&
      ROOM_DECORATIVE_COLOURS.includes(hex);
  }
  function isUncertainClass_(colour) { return String(colour || '').trim().toLowerCase() === '#d9ead3'; }
  function isIbcClassCode_(cell) { return /^IBC(?=$|[\s+.-])/i.test(String(cell || '').trim()); }
  function isClassCode_(cell) {
    const s = String(cell || '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!s) return false;
    if (/^(?:LT|LEVEL TEST|MOO RE|PRE\s*-?\s*TEST)$/.test(s)) return true;
    if (/^[1-9]\d{2}(?=$|[\s+.-])/.test(s)) return true;
    if (/^(?:[ABC][12]|K\d{1,2})\+?(?=$|[\s.-])/.test(s)) return true;
    return CLASS_PREFIXES.some(prefix => s === prefix || (s.startsWith(prefix) && /^[\s+.-]/.test(s.slice(prefix.length))));
  }
  function isOnlineMarker(cell) { return /^(o\.?\s?l\.?|online)$/i.test(String(cell || '').trim()); }
  function holidayDaysFromGrid_(text, cols, times) {
    const markers = new Set(['FESTIVO', 'FESTIVA', 'NOLECTIVO', 'VACACIONES', 'HOLIDAY', 'CLOSED', 'CIERRE', 'PUENTE']);
    const norm = s => String(s || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '');
    return ['MON', 'TUE', 'WED', 'THU', 'FRI'].filter(day => {
      const indices = cols.filter(c => c.day === day && !c.offsite).map(c => c.c);
      if (!indices.length) return false;
      return times.some(t => {
        const row = text[t.r] || [];
        const cells = indices.map(c => norm(row[c]));
        if (cells.some(v => markers.has(v))) return true;
        const letters = cells.map(v => /^[A-Z]$/.test(v) ? v : ' ').join('');
        return letters.split(/\s+/).some(v => markers.has(v));
      });
    });
  }
  return Object.freeze({isDecorativeCell:isDecorativeCell_,isUncertain:isUncertainClass_,isIbc:isIbcClassCode_,isClassCode:isClassCode_,isOnlineMarker,holidayDays:holidayDaysFromGrid_});
})();

/* Swift English timetable engine v0.1.2. No network or storage side effects. */
'use strict';
var SwiftTimetable = (() => {
  const DAYS = ['MON','TUE','WED','THU','FRI'];
  const ROOM_IDS = Object.freeze(Array.from({length:12},(_,i)=>`room-${i+1}`));
  const norm = v => String(v ?? '').trim().replace(/\s+/g,' ');
  const text = c => norm(c?.text);
  const colour = c => norm(c?.colour).toLowerCase();
  const cell = (g,r,c) => g[r]?.[c] || {};
  const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s||'') && Number.isFinite(Date.parse(s+'T12:00:00Z')) && new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
  function dateAt(week, offset) {
    if (!validDate(week)) throw new Error('Invalid ISO week start');
    const d = new Date(week+'T12:00:00Z');
    if (d.getUTCDay()!==1) throw new Error('Week start must be Monday');
    d.setUTCDate(d.getUTCDate()+offset); return d.toISOString().slice(0,10);
  }
  const rules = SwiftSourceRules;
  const isIbc = rules.isIbc;
  const isExamReminder = s => /^(?:exam|examen)\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/i.test(norm(s));
  const isLevelTest=s=>/^(?:LT|LEVEL TEST)$/i.test(norm(s));
  const isPreTest=s=>/^PRE\s*-?\s*TEST$/i.test(norm(s));
  const isMooRe=s=>/^MOO RE$/i.test(norm(s));
  const isFixedTeachingActivity=s=>isLevelTest(s)||isMooRe(s);
  const levelTestReason='Academy-confirmed LT means Level Test: teaching activity. Source retained.';
  const teachingActivityReason=s=>isLevelTest(s)?levelTestReason:'Academy-confirmed MOO RE: teaching activity. Source retained.';
  function classify(s) {
    s=norm(s); let m=s.match(/^([ABC][12]\s*\+?|K\d+|KET|PET|FCE|CAE|CPE|IELTS|TOEFL|MOVERS|STARTERS|FLYERS)\s*(TRA\s*)?(\d+(?:\.\d+)?)$/i);
    if(m) return {type:'group',groupCode:m[3],groupKey:`${m[1].replace(/\s/g,'').toUpperCase()}${m[2]?' TRA':''} ${m[3]}`};
    m=s.match(/^(\d{3})(?:\s+(.*))?$/i);
    if(m) return {type:'individual',classSizeCode:m[1],individualLabel:m[2]||null};
    // An exam date inside a coloured block is a reminder, not a new lesson.
    if(/^(?:exam|examen)\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/i.test(s))return null;
    if(isFixedTeachingActivity(s)||isIbc(s)||/^(?:DOM\b|DOM\.|PRE\s*-?\s*TEST|EXAM)\b/i.test(s))return {type:'activity'};
    return null;
  }
  const a1 = (r,c) => {let n=c+1,s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s+(r+1);};
  function layout(grid, opts={}) {
    const h=grid.findIndex((r,i)=>i<15&&DAYS.every(day=>r.some(c=>text(c)===day)));
    if(h<1)throw new Error('No complete weekday header found');
    const cols=grid[h].map((c,i)=>({col:i,day:text(c),room:text(cell(grid,h+1,i))||null})).filter(c=>DAYS.includes(c.day));
    const first=cols[0].col-2; if(first<0)throw new Error('Missing clock columns');
    const clockCols=cols.filter((c,i)=>!i||c.day!==cols[i-1].day).map(c=>c.col-2);
    const clockStartRow=h+2;
    // The bottom edge of the first clock-label row is 08:00.
    const startRow=clockStartRow+1;
    const startHour=Number(text(cell(grid,clockStartRow,first)));
    if(!/^\d{1,2}$/.test(text(cell(grid,clockStartRow,first)))||!Number.isInteger(startHour)||startHour<0||startHour>23||text(cell(grid,clockStartRow,first+1))!==':00')throw new Error('Unrecognised initial time row');
    const startMinutes=startHour*60;
    // The TT sheets have a repeated footer header after the last clock row.
    // Find it rather than silently treating summary rows as lessons.
    const footer=grid.findIndex((r,i)=>i>startRow&&r.filter(c=>DAYS.includes(text(c))).length>=5);
    let lastRow=opts.lastRowNumber!==undefined?opts.lastRowNumber-1:footer>=0?footer-2:-1;
    if(lastRow<startRow||lastRow>=grid.length)throw new Error('Closing timetable boundary not established; supply reviewed lastRowNumber');
    if(startMinutes+(lastRow-startRow+1)*30>1440)throw new Error('Timetable exceeds a calendar day');
    const issues=[];
    for(const tc of clockCols) {
      if(Number(text(cell(grid,clockStartRow,tc)))!==startHour||text(cell(grid,clockStartRow,tc+1))!==':00')issues.push({code:'CLOCK_START_MISMATCH',cell:a1(clockStartRow,tc)});
      for(let r=clockStartRow;r<=lastRow;r++){
        const mins=startMinutes+(r-clockStartRow)*30, expectedHour=Math.floor(mins/60), expectedMinute=mins%60;
        const ht=text(cell(grid,r,tc)), mt=text(cell(grid,r,tc+1));
        if(/^\d{1,2}$/.test(ht)&&Number(ht)!==expectedHour&&Number(ht)!==(expectedHour%12||12))issues.push({code:'CLOCK_HOUR_MISMATCH',cell:a1(r,tc),value:ht});
        if(/^:\d{2}$/.test(mt)&&Number(mt.slice(1))!==expectedMinute)issues.push({code:'CLOCK_MINUTE_MISMATCH',cell:a1(r,tc+1),value:mt});
      }
    }
    return {headerRow:h,cols,clockCols,clockStartRow,startRow,lastRow,startMinutes,issues};
  }
  // Authoritative Swift English colour register supplied 4 Dec 2026.
  const teacherColours = Object.freeze({});
  const unclassifiedColours=new Set(['#00ff00','#d0e0e3','#ffe599','#cc0000','#a4c2f4','#efefef','#cfe2f3']);
  // Exact special-status and scoped artefact rules precede the permanent register.
  // When an authoritative palette is supplied, even a blank/absent assignment overrides the snapshot.
  function colourRule(value,{roomId=null,delivery=null}={},authoritativePalette=null){
    const hex=norm(value).toLowerCase();
    if(rules.isUncertain(hex))return {type:'Status',name:'Cancelled / to confirm'};
    if(['#e5d8f6','#d9d2e9'].includes(hex))return {type:rules.isDecorativeCell(String(roomId||'').replace(/^room-/,''),hex,delivery==='external')&&delivery==='onsite'?'Artifact':'Review',name:'Scoped formatting artefact'};
    if(hex==='#b7b7b7')return {type:rules.isDecorativeCell('',hex,delivery==='external')?'Artifact':'Review',name:'Offsite-only formatting artefact'};
    if(authoritativePalette!==null){
      const mapped=authoritativePalette[hex];
      return mapped&&['Assigned','Activity','Occupancy'].includes(mapped.type)?mapped:{type:'Review',name:'Unclassified colour'};
    }
    const name=teacherColours[hex];
    if(name)return {type:'Assigned',name,teacherId:'candidate:'+name.toLowerCase().replace(/\s+/g,'-')};
    if(hex==='#c9daf8')return {type:'Activity',name:'Pre-test'};
    if(['#f3f3f3','#d9d9d9','#666666'].includes(hex))return {type:'Occupancy',name:'Non-teaching / possible room reservation'};
    if(unclassifiedColours.has(hex))return {type:'Review',name:'Unclassified colour'};
    return null;
  }
  // Academy-confirmed formatting in physical Rooms 1 and 3 only.
  // Require the actual source cells to be blank, not merely an empty display label.
  const scopedArtifactReason='Academy-confirmed location-scoped blank colour artefact. Source retained.';
  function confirmedRoomArtifact(c){
    return !!c&&colourRule(c.sourceColour,c)?.type==='Artifact'&&
      c.type==='unknown'&&!norm(c.label)&&!c.teacherId&&
      c.flags?.includes('UNCLASSIFIED')&&c.flags?.includes('BLANK_BLOCK')&&
      !c.flags?.includes('ROOM_MAPPING')&&!(c.annotations||[]).length&&
      Array.isArray(c.source?.cells)&&c.source.cells.length>0&&
      c.source.cells.every(x=>colour(x)===norm(c.sourceColour).toLowerCase()&&!text(x)&&!norm(x.note)&&!norm(x.formula));
  }
  function excludeConfirmedRoomArtifact(w,c){
    if(!confirmedRoomArtifact(c))return false;
    w.dispositions[c.id]={action:'excluded',reason:scopedArtifactReason};
    for(const r of w.importResult.review)if(r.candidateId===c.id)w.reviewResolutions[r.id]={reason:scopedArtifactReason};
    return true;
  }
  function teacherOptional(l){return !isFixedTeachingActivity(l.label)&&l.activity!=='Level Test'&&l.type==='activity'&&(l.ignored===true||l.activity==='Pre-test'||l.delivery==='onsite'&&/^(?:pre\s*-?\s*test|room reservation)$/i.test(norm(l.label)));}
  // Reuse only against the exact weekday/room header structure and grid bounds.
  function layoutKey(l){return l&&Array.isArray(l.cols)?JSON.stringify([l.headerRow,l.startRow,l.lastRow,l.startMinutes,l.cols.map(c=>[c.col,c.day,c.room??null])]):null;}
  // Confirmed Swift English convention: the blank Friday heading immediately after Room 11 is Room 12.
  // Refuse ambiguous layouts; retain the raw heading in the layout signature.
  function fridayRoom12Column(l){
    const fri=(l?.cols||[]).filter(c=>c.day==='FRI'), eleven=fri.filter(c=>c.room==='11');
    if(eleven.length!==1||fri.some(c=>c.room==='12'))return null;
    const next=fri.find(c=>c.col===eleven[0].col+1);
    return next&&!next.room?next.col+1:null;
  }
  function columnNumber(address){const m=/^([A-Z]+)\d*$/.exec(String(address||''));return m?[...m[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0):0;}
  // A repeated room heading is only disambiguated when exactly one copy
  // bears the correct date and every other copy has an empty date cell.
  // Keep the raw layout signature and the other columns' evidence intact.
  function datedDuplicateRooms(grid,l,weekStart){
    const preferred=new Set(),groups=new Map();
    if(!Array.isArray(grid)||!l?.cols||!validDate(weekStart))return preferred;
    for(const c of l.cols){
      if(!DAYS.includes(c.day)||!ROOM_IDS.includes('room-'+c.room))continue;
      const key=c.day+':'+c.room;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(c);
    }
    for(const rows of groups.values()){
      if(rows.length<2)continue;
      const expected=Number(dateAt(weekStart,DAYS.indexOf(rows[0].day)).slice(-2));
      const dated=rows.filter(c=>/^\d{1,2}$/.test(text(cell(grid,l.headerRow-1,c.col)))&&Number(text(cell(grid,l.headerRow-1,c.col)))===expected);
      if(dated.length===1&&rows.every(c=>c===dated[0]||!text(cell(grid,l.headerRow-1,c.col))))preferred.add(dated[0].col);
    }
    return preferred;
  }
  function validMapping(m){return !!m&&DAYS.includes(m.day)&&Number.isInteger(m.column)&&m.column>0&&m.column<=500&&((m.delivery==='onsite'&&ROOM_IDS.includes(m.roomId)&&!m.offsiteLocationId)||(m.delivery==='external'&&!m.roomId&&typeof m.offsiteLocationId==='string'&&m.offsiteLocationId.trim().length>0&&m.offsiteLocationId.length<=200));}
  // Academy policy: annotation text is informational, regardless of wording.
  // Legacy flags remain in immutable evidence but are not outstanding reviews.
  function annotationKind(value){return 'informational';}
  function annotationReviewCode(code){return code==='ANNOTATION_REVIEW'||code==='AMBIGUOUS_ANNOTATION';}
  function informationalCandidate(c){return !!c&&((c.annotations||[]).length>0||(c.source?.cells||[]).some(a=>norm(a.note)));}
  function migrate(snapshot,palette,options={}){
    const {grid,weekStart,sourceId='local',sheet='TT'}=snapshot;
    dateAt(weekStart,0); if(!Array.isArray(grid))throw new Error('Missing grid');
    const l=layout(grid,options); const {startRow,lastRow,startMinutes}=l;
    // Explicit, reviewed mapping of source columns (one-based) to offsite sites.
    // An unnumbered or duplicate heading alone does not establish an offsite location.
    const cols=l.cols.map(c=>({...c}));
    const preferredRooms=datedDuplicateRooms(grid,l,weekStart);
    const friday12=fridayRoom12Column(l);
    if(friday12!==null)cols.find(c=>c.col===friday12-1).room='12';
    const mappings=options.offsiteColumns||{};
    for(const [key,mapping] of Object.entries(mappings)){
      const col=Number(key)-1;
      if(!Number.isInteger(col)||col<0||col>=grid[l.headerRow].length||!DAYS.includes(mapping?.day)||!norm(mapping?.locationId))throw new Error('Invalid reviewed offsite column: '+key);
      if(l.clockCols.some(c=>col===c||col===c+1))throw new Error('Cannot map clock column to offsite');
      const existing=cols.find(c=>c.col===col);
      if(existing&&existing.day!==mapping.day)throw new Error('Offsite mapping contradicts weekday heading: '+key);
      if(existing)Object.assign(existing,{offsiteLocationId:norm(mapping.locationId)});
      else cols.push({col,day:mapping.day,room:null,offsiteLocationId:norm(mapping.locationId)});
    }
    const saved=options.savedMappings?.[layoutKey(l)]||[];
    for(const m of saved){
      if(!validMapping(m))throw Error('Invalid saved column mapping');
      const col=m.column-1, existing=cols.find(c=>c.col===col);
      if(col>=grid[l.headerRow].length||l.clockCols.some(c=>col===c||col===c+1)||existing&&existing.day!==m.day)throw Error('Saved mapping contradicts source layout');
      if(existing){if(m.delivery==='external')Object.assign(existing,{offsiteLocationId:m.offsiteLocationId});else Object.assign(existing,{room:m.roomId.slice(5),offsiteLocationId:null});}
      else if(m.delivery==='external')cols.push({col,day:m.day,room:null,offsiteLocationId:m.offsiteLocationId});
      else throw Error('Unheaded columns may only be explicitly mapped as offsite');
    }
    {
      for(const day of DAYS){
        const room12=cols.filter(c=>c.day===day&&c.room==='12'&&!c.offsiteLocationId);
        if(room12.length!==1)continue;
        const col=room12[0].col+1, heading=text(cell(grid,l.headerRow,col)), roomHeading=text(cell(grid,l.headerRow+1,col));
        if(roomHeading||heading&&heading!==day||l.clockCols.some(c=>col===c||col===c+1))continue;
        const existing=cols.find(c=>c.col===col);
        if(existing&&(existing.room||existing.offsiteLocationId||existing.day!==day))continue;
        const real=Array.from({length:lastRow-startRow+1},(_,i)=>cell(grid,startRow+i,col)).some(v=>text(v)&&/^#[0-9a-f]{6}$/.test(colour(v))&&!['#ffffff','#b7b7b7'].includes(colour(v)));
        if(real){if(existing)existing.offsiteLocationId='Offsite';else cols.push({col,day,room:null,offsiteLocationId:'Offsite'});}
      }
    }
    cols.sort((a,b)=>a.col-b.col);
    const dateIssues=[];
    for(const c of cols){const label=text(cell(grid,l.headerRow-1,c.col));const expected=Number(dateAt(weekStart,DAYS.indexOf(c.day)).slice(-2));if(/^\d{1,2}$/.test(label)&&Number(label)!==expected)dateIssues.push({code:'HEADER_DATE_MISMATCH',address:a1(l.headerRow-1,c.col),raw:label,expected});}
    const ignored=new Set(['','#ffffff']);
    const clockSet=new Set(l.clockCols.flatMap(c=>[c,c+1]));
    const holidayDays=new Set(rules.holidayDays(grid.map(row=>row.map(text)),cols.map(c=>({c:c.col,day:c.day,offsite:!!c.offsiteLocationId})),Array.from({length:lastRow-l.clockStartRow+1},(_,i)=>({r:l.clockStartRow+i}))));
    // Legacy standalone previews may contain incomplete cropped holiday headers.
    if(!options.authoritativePalette)for(const c of cols)if(colour(cell(grid,l.clockStartRow,c.col))==='#ff0000'&&/^[FESTIVO]$/.test(text(cell(grid,l.clockStartRow,c.col))))holidayDays.add(c.day);
    const active=c=>Boolean(text(c)||c.note||(!ignored.has(colour(c))));
    const candidates=[],review=[...dateIssues,...l.issues.map(x=>({...x,address:x.cell}))];
    for(const column of cols){
      const {col,day,room,offsiteLocationId}=column, date=dateAt(weekStart,DAYS.indexOf(day));
      const duplicate=room&&cols.filter(c=>c.day===day&&c.room===room&&!c.offsiteLocationId).length>1;
      const mappedRoom=Boolean(!offsiteLocationId&&room&&ROOM_IDS.includes(`room-${room}`)&&(!duplicate||(preferredRooms.has(col)&&l.cols.some(c=>c.col===col&&c.room===room&&c.day===day))));
      const marker=cell(grid,l.clockStartRow,col);
      if(active(marker)&&!(holidayDays.has(day)&&colour(marker)==='#ff0000'&&(!text(marker)||/^[FESTIVO]$/.test(text(marker))||/^(?:FESTIVO|FESTIVA|NO\s*LECTIVO|VACACIONES|HOLIDAY|CLOSED|CIERRE|PUENTE)$/i.test(text(marker)))))review.push({code:'PRE_START_ROW_REVIEW',address:a1(l.clockStartRow,col),raw:{...marker}});
      for(let r=startRow;r<=lastRow;){
        const c=cell(grid,r,col), bg=colour(c);
        if(ignored.has(bg)){r++;continue;}
        if(!active(c)){r++;continue;}
        let end=r+1;
        // Split adjacent sessions of the same colour when a new class label appears.
        while(end<=lastRow){const n=cell(grid,end,col);if(colour(n)!==bg||rules.isClassCode(text(n))||classify(text(n))||!active(n))break;end++;}
        const raw=Array.from({length:end-r},(_,i)=>({...cell(grid,r+i,col),address:a1(r+i,col)}));
        const first=raw.findIndex(v=>rules.isClassCode(text(v))||classify(text(v)));
        const rawLabel=first>=0?text(raw[first]):text(raw.find(v=>text(v)));
        const online=raw.some(v=>rules.isOnlineMarker(text(v))||rules.isOnlineMarker(v.note));
        const label=rules.isOnlineMarker(rawLabel)?'Online class':rawLabel;
        const ibc=isIbc(label), effectiveSite=offsiteLocationId||(ibc?'IBC':null), effectiveRoom=effectiveSite?null:mappedRoom?`room-${room}`:null, effectiveDelivery=effectiveSite?'external':mappedRoom?'onsite':null;
        const rule=colourRule(bg,{roomId:effectiveRoom,delivery:effectiveDelivery},options.authoritativePalette?palette:null); const map=rule||palette[bg]; const kind=map?.type==='Activity'||map?.type==='Occupancy'||label==='Online class'?{type:'activity'}:classify(label); const flags=[];
        if(!kind)flags.push('UNCLASSIFIED');
        if(kind?.type==='individual'&&!kind.individualLabel)flags.push('MISSING_INDIVIDUAL_LABEL');
        if(map?.type==='Artifact')flags.push('FORMATTING_ARTIFACT_REVIEW');
        else if(map?.type==='Occupancy'){if(!effectiveRoom&&!effectiveSite)flags.push('ROOM_OCCUPANCY_REVIEW');}
        else if(map?.type==='Status')flags.push('CANCELLATION_STATUS_REVIEW');
        else if(map?.type==='Activity'){if(!effectiveRoom&&!effectiveSite)flags.push('SPECIAL_ACTIVITY_REVIEW');}
        else if(!map||map.type!=='Assigned'||!map.teacherId)flags.push('UNRESOLVED_TEACHER_OR_STATUS');
        if(!effectiveRoom&&!effectiveSite)flags.push('ROOM_MAPPING');
        if(end===lastRow+1&&startMinutes+(end-startRow)*30!==1320)flags.push('CLOSING_BOUNDARY');
        if(first>0)flags.push('LEADING_CELLS');
        if(!label&&map?.type!=='Occupancy'&&map?.type!=='Activity')flags.push('BLANK_BLOCK');
        if(holidayDays.has(day))flags.push('HOLIDAY_REVIEW');
        if(l.issues.length)flags.push('CLOCK_REVIEW');
        if(dateIssues.some(x=>x.address===a1(l.headerRow-1,col)))flags.push('HEADER_DATE_REVIEW');
        // Raw notes are not used to infer cancellation, enrolment or pay.
        const annotations=raw.filter((v,i)=>text(v)&&i!==first&&!rules.isOnlineMarker(text(v))).map(v=>({text:text(v),address:v.address}));
        const id=[sourceId,sheet,date,a1(r,col)].join(':');
        candidates.push({id,date,day,roomLabel:room,roomId:effectiveRoom,delivery:effectiveDelivery,offsiteLocationId:effectiveSite,teacherId:map?.type==='Assigned'?map.teacherId||null:null,teacherLabel:map?.type==='Assigned'?map.name:null,colourRole:rule?.type||map?.type||null,sourceColour:bg,label:label||(map?.type==='Occupancy'?'Room reservation':map?.type==='Activity'?'Pre-test':''),online,activity:map?.type==='Activity'?'Pre-test':null,ignored:map?.type==='Occupancy',...(kind||{type:'unknown'}),startMinutes:startMinutes+(r-startRow)*30,endMinutes:startMinutes+(end-startRow)*30,status:'unresolved',approved:false,flags:[...new Set(flags)],annotations,source:{sourceId,sheet,from:a1(r,col),to:a1(end-1,col),cells:raw}});
        r=end;
      }
    }
    // Do not assign external / unlabelled columns by proximity. Preserve evidence.
    const daySet=new Set(cols.map(c=>c.col));
    let limit=grid[l.clockStartRow].findIndex(c=>text(c).toUpperCase()==='EXAM');
    if(limit<0)limit=grid[l.clockStartRow].findIndex(c=>text(c).toUpperCase()==='TEACHER');
    if(limit<0)limit=Math.max(...cols.map(c=>c.col))+1;
    for(let r=l.clockStartRow;r<=lastRow;r++)for(let c=0;c<limit;c++)if(!daySet.has(c)&&!clockSet.has(c)&&active(cell(grid,r,c))){
      const v=cell(grid,r,c);if(text(v)||v.note)review.push({code:'UNMAPPED_SOURCE_CELL',address:a1(r,c),raw:{...v}});
    }
    for(const c of candidates)for(const code of c.flags)review.push({code,candidateId:c.id,address:c.source.from});
    review.forEach((v,i)=>v.id=`${sourceId}:${sheet}:${weekStart}:review:${i+1}`);
    return {schemaVersion:1,sourceId,sheet,weekStart,layout:l,holidays:[...holidayDays].map(day=>dateAt(weekStart,DAYS.indexOf(day))),candidates,review,summary:{candidates:candidates.length,recognised:candidates.filter(c=>c.type!=='unknown').length,unflagged:candidates.filter(c=>!c.flags.length).length,unmapped:review.filter(r=>r.code==='UNMAPPED_SOURCE_CELL').length},publishable:false};
  }
  function acceptCleanImport(w,teachers,palette){
    if(!w?.importResult||w.published||!palette)return 0;
    let count=0;
    const teacherById=new Map(teachers.map(t=>[t.id,t]));
    for(const c of w.importResult.candidates){
      if(w.dispositions[c.id]||w.holidays.includes(c.date)||!Array.isArray(c.flags)||c.flags.some(code=>!annotationReviewCode(code)&&!w.importResult.review.some(r=>r.candidateId===c.id&&r.code===code&&norm(w.reviewResolutions[r.id]?.reason))))continue;
      if(w.importResult.review.some(r=>r.candidateId===c.id&&!annotationReviewCode(r.code)&&!norm(w.reviewResolutions[r.id]?.reason)))continue;
      const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);
      if(linked.length!==1)continue;
      const l=linked[0],rule=colourRule(c.sourceColour,l,palette);
      if(l.approved||l.status!=='unresolved'||!rule||!norm(l.label)||!validDate(l.date)||!validTime(l)||!['group','individual','activity'].includes(l.type)||l.type==='group'&&!l.groupId||l.type==='individual'&&!classify(l.label)?.individualLabel)continue;
      if(l.delivery==='onsite'&&!ROOM_IDS.includes(l.roomId)||l.delivery==='external'&&(!norm(l.offsiteLocationId)||l.roomId)||!['onsite','external','online'].includes(l.delivery))continue;
      if(rule.type==='Assigned'){if(!l.teacherId||norm(teacherById.get(l.teacherId)?.name).toLowerCase()!==norm(rule.name).toLowerCase())continue;}
      else if(['Activity','Occupancy'].includes(rule.type)){if(l.teacherId||!teacherOptional(l))continue;}
      else continue;
      // Do not auto-accept a manually altered time/date/label or teacher allocation.
      const correctedTeachingActivity=c.type==='unknown'&&isFixedTeachingActivity(c.label)&&l.type==='activity'&&w.importResult.review.some(r=>r.candidateId===c.id&&r.code==='UNCLASSIFIED'&&w.reviewResolutions[r.id]?.reason===teachingActivityReason(c.label));
      if(l.date!==c.date||l.startMinutes!==c.startMinutes||l.endMinutes!==c.endMinutes||l.label!==(c.label||'(unclassified)')||l.type!==c.type&&!correctedTeachingActivity)continue;
      l.approved=true;l.status='scheduled';w.dispositions[c.id]={action:'accepted',reason:'Automatically accepted: verified source classification and location; no unresolved candidate flags.'};count++;
    }
    return count;
  }
  // Reconcile legacy drafts without reimporting, editing allocations, or erasing evidence.
  // A changed location requires the exact recorded column mapping and matching saved layout.
  function reconcileExistingImport(w,teachers,palette,sites=[],columnMappings={}){
    const result=w?.importResult,stats={accepted:0,sourceChecks:0};
    if(!result||w.published||!palette||!Object.keys(palette).length)return stats;
    const sameLocation=(a,b)=>['delivery','roomId','offsiteLocationId'].every(k=>(a[k]??null)===(b[k]??null));
    const mappingFor=(c,l)=>{
      const column=columnNumber(c.source?.from),key=layoutKey(result.layout);
      if(!key||!column||!DAYS.includes(c.day))return false;
      const m=(columnMappings[key]||[]).find(m=>validMapping(m)&&m.day===c.day&&m.column===column&&sameLocation(m,l));
      if(!m)return false;
      const expected='Confirmed source column '+column+' ('+c.day+') → '+(m.roomId||m.offsiteLocationId)+'. Reuse only on matching header layout.';
      return result.review.some(r=>r.candidateId===c.id&&r.code==='ROOM_MAPPING'&&w.reviewResolutions[r.id]?.reason===expected);
    };
    const eligible=result.candidates.filter(c=>{
      const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);
      if(linked.length!==1||w.dispositions[c.id])return false;
      const l=linked[0];
      if(l.status!=='unresolved'||l.approved||l.date<result.weekStart||l.date>dateAt(result.weekStart,4)||result.holidays?.includes(l.date))return false;
      if(l.startMinutes<480||l.endMinutes>1320||l.startMinutes%30||l.endMinutes%30)return false;
      if(!sameLocation(c,l)&&!mappingFor(c,l))return false;
      if(l.delivery==='external'&&!sites.some(s=>s.id===l.offsiteLocationId))return false;
      if(isIbc(l.label)&&l.delivery!=='external')return false;
      // Preserve source classifications, even where an O.L. marker retains a physical room.
      if(!!l.online!==!!c.online||!!l.ignored!==!!c.ignored||(l.activity??null)!==(c.activity??null))return false;
      if(l.type==='group'&&c.groupCode&&l.groupId!=='group:'+c.groupCode)return false;
      const rule=colourRule(c.sourceColour,l,palette);
      if(rule?.type==='Assigned'&&teachers.filter(t=>norm(t.name).toLowerCase()===norm(rule.name).toLowerCase()).length!==1)return false;
      return true;
    });
    const filtered={...w,importResult:{...result,candidates:eligible}};
    stats.accepted=acceptCleanImport(filtered,teachers,palette);
    // Only the confirmed decorative colours in their documented locations.
    // These are pre-grid cells, never lesson slots. Retain all other source checks.
    for(const r of result.review){
      if(r.candidateId||r.code!=='PRE_START_ROW_REVIEW'||norm(w.reviewResolutions[r.id]?.reason)||!r.raw||text(r.raw)||norm(r.raw.note)||norm(r.raw.formula))continue;
      const col=columnNumber(r.address),row=Number(String(r.address||'').match(/\d+$/)?.[0]);
      if(!col||row!==result.layout?.clockStartRow+1)continue;
      const c=result.layout.cols?.find(x=>x.col===col-1);
      const key=layoutKey(result.layout),m=(columnMappings[key]||[]).find(x=>validMapping(x)&&x.column===col&&(!c||x.day===c.day));
      const location=m||((c&&ROOM_IDS.includes('room-'+c.room))?{delivery:'onsite',roomId:'room-'+c.room}:null);
      if(!location||colourRule(r.raw.colour,location,palette)?.type!=='Artifact')continue;
      w.reviewResolutions[r.id]={reason:'Academy-confirmed blank decoration in its scoped source column, before the first teaching slot. Source retained.'};stats.sourceChecks++;
    }
    return stats;
  }
  // Match current source evidence to the old import; never invent lengths from
  // the sparse list of unmapped cells or replace existing/previously excluded rows.
  // Repair only the original, untouched, unresolved records for which the
  // current source proves an unambiguous dated room. Never replace evidence,
  // guess a room from position, or alter a published/manual allocation.
  function repairDatedRoomPlan(w,fresh,grid,teachers=[]){
    const old=w?.importResult;
    if(!old||w.published||!fresh||old.sourceId!==fresh.sourceId||old.sheet!==fresh.sheet||old.weekStart!==fresh.weekStart||!layoutKey(old.layout)||layoutKey(old.layout)!==layoutKey(fresh.layout))return [];
    const preferred=datedDuplicateRooms(grid,fresh.layout,fresh.weekStart),out=[];
    const same=(a,b)=>['address','text','colour','formula','note'].every(k=>String(a?.[k]??'')===String(b?.[k]??''));
    for(const c of old.candidates){
      if(!c.flags?.includes('ROOM_MAPPING')||c.delivery||c.roomId||c.offsiteLocationId||w.dispositions[c.id])continue;
      const col=columnNumber(c.source?.from)-1,heading=fresh.layout.cols.find(x=>x.col===col&&x.day===c.day);
      if(!preferred.has(col)||!heading||heading.room!==c.roomLabel)continue;
      const matches=fresh.candidates.filter(x=>x.id===c.id);
      if(matches.length!==1)continue;
      const f=matches[0],roomId='room-'+heading.room;
      if(f.delivery!=='onsite'||f.roomId!==roomId||f.offsiteLocationId||f.flags?.includes('ROOM_MAPPING'))continue;
      if(['date','day','label','type','startMinutes','endMinutes','sourceColour','teacherId','teacherLabel','groupCode','activity','online','ignored'].some(k=>(c[k]??null)!==(f[k]??null)))continue;
      if(c.source.from!==f.source?.from||c.source.to!==f.source?.to||!Array.isArray(c.source.cells)||!c.source.cells.length||c.source.cells.length!==f.source?.cells?.length||!c.source.cells.every((v,i)=>same(v,f.source.cells[i])))continue;
      const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);
      if(linked.length!==1)continue;
      const l=linked[0];
      if(l.approved||l.status!=='unresolved'||l.delivery||l.roomId||l.offsiteLocationId||l.date!==c.date||l.startMinutes!==c.startMinutes||l.endMinutes!==c.endMinutes||l.label!==(c.label||'(unclassified)')||l.type!==c.type||!!l.online!==!!c.online||!!l.ignored!==!!c.ignored||(l.activity??null)!==(c.activity??null)||(l.groupId??null)!==(c.groupCode?'group:'+c.groupCode:null))continue;
      const names=teachers.filter(t=>norm(t.name).toLowerCase()===norm(c.teacherLabel).toLowerCase());
      if(c.teacherId?(names.length!==1||l.teacherId!==names[0].id):!!l.teacherId)continue;
      const notes=[...(c.annotations||[]).map(a=>a.text),...c.source.cells.filter(a=>a.note).map(a=>a.address+': '+a.note)].join('\n');
      if(String(l.notes||'')!==notes)continue;
      const reviewIds=old.review.filter(r=>r.candidateId===c.id&&r.code==='ROOM_MAPPING').map(r=>r.id);
      if(!reviewIds.length||reviewIds.some(id=>norm(w.reviewResolutions[id]?.reason)))continue;
      if(w.lessons.some(x=>x.id!==l.id&&x.date===l.date&&x.delivery==='onsite'&&x.roomId===roomId&&x.status!=='cancelled'&&intersects(x,l))||out.some(x=>x.roomId===roomId&&x.date===l.date&&intersects(x,l)))continue;
      out.push({lessonId:l.id,candidateId:c.id,roomId,date:l.date,startMinutes:l.startMinutes,endMinutes:l.endMinutes,reviewIds,reason:'Verified dated source column '+(col+1)+' ('+c.day+') → '+roomId+'. Original cells matched; undated duplicate heading retained in source evidence.'});
    }
    return out;
  }
  function recoverMissingSourcePlan(w,fresh,teachers,palette,sites=[]){
    const old=w?.importResult;
    if(!old||w.published||!fresh||!palette||old.sourceId!==fresh.sourceId||old.sheet!==fresh.sheet||old.weekStart!==fresh.weekStart||!layoutKey(old.layout)||layoutKey(old.layout)!==layoutKey(fresh.layout))return [];
    const open=old.review.filter(r=>!r.candidateId&&r.code==='UNMAPPED_SOURCE_CELL'&&!norm(w.reviewResolutions[r.id]?.reason));
    const rowNo=a=>Number(String(a||'').match(/\d+$/)?.[0]),sameCell=(a,b)=>['text','colour','formula','note'].every(k=>String(a?.[k]??'')===String(b?.[k]??''));
    const range=c=>({col:columnNumber(c.source?.from),start:rowNo(c.source?.from),end:rowNo(c.source?.to)});
    const used=old.candidates.map(range),out=[];
    for(const c of fresh.candidates){
      if(!validDate(c.date)||c.date<old.weekStart||c.date>dateAt(old.weekStart,4)||w.holidays.includes(c.date)||old.holidays?.includes(c.date)||fresh.holidays?.includes(c.date)||c.flags?.some(k=>!annotationReviewCode(k)))continue;
      if(!validTime(c)||c.startMinutes<480||c.endMinutes>1320||c.startMinutes%30||c.endMinutes%30||!['onsite','online','external'].includes(c.delivery))continue;
      const cr=range(c);
      if(!cr.col||!cr.start||!cr.end||used.some(r=>r.col===cr.col&&r.start<=cr.end&&r.end>=cr.start))continue;
      const cells=c.source?.cells;
      if(!Array.isArray(cells)||!cells.length)continue;
      const matched=open.filter(r=>columnNumber(r.address)===cr.col&&rowNo(r.address)>=cr.start&&rowNo(r.address)<=cr.end);
      if(!matched.length||matched.some(r=>!cells.some(x=>x.address===r.address&&sameCell(x,r.raw))))continue;
      // Refuse to import text absent from the old evidence. Blank continuations
      // can be read from the current source, not guessed from sparse review rows.
      if(cells.some(x=>(text(x)||norm(x.note))&&!matched.some(r=>r.address===x.address&&sameCell(x,r.raw))))continue;
      if(w.lessons.some(l=>l.sourceRecovery?.candidateId===c.id||l.date===c.date&&intersects(l,c)&&norm(l.label).toUpperCase()===norm(c.label).toUpperCase()))continue;
      const rule=colourRule(c.sourceColour,c,palette);
      if(!rule||!['Assigned','Activity','Occupancy'].includes(rule.type)||!norm(c.label))continue;
      const matches=teachers.filter(t=>norm(t.name).toLowerCase()===norm(rule.name).toLowerCase());
      if(rule.type==='Assigned'&&(matches.length>1||(!matches.length&&(!rule.teacherId||teachers.some(t=>t.id===rule.teacherId)))))continue;
      const teacher=rule.type==='Assigned'?(matches[0]||{id:rule.teacherId,name:rule.name,colour:c.sourceColour,contract:null}):null;
      // Reuse a single existing generic Offsite registry entry where the parser
      // identified the dedicated offsite lane; never guess an actual site.
      let location=c.offsiteLocationId||null;
      if(location==='Offsite'&&!sites.some(s=>s.id===location)){
        const names=sites.filter(s=>norm(s.name).toLowerCase()==='offsite');
        if(names.length===1)location=names[0].id;
      }
      const site=c.delivery==='external'?(sites.find(s=>s.id===location)||{id:location,name:c.offsiteLocationId}):null;
      if(c.delivery==='external'&&!norm(site?.id))continue;
      const l={id:'preview',sourceCandidateId:c.id,date:c.date,label:c.label,type:c.type,groupId:c.groupCode?'group:'+c.groupCode:null,teacherId:teacher?.id||null,delivery:c.delivery,roomId:c.roomId||null,offsiteLocationId:site?.id||null,startMinutes:c.startMinutes,endMinutes:c.endMinutes,status:'unresolved',approved:false,online:!!c.online,ignored:!!c.ignored,activity:c.activity||null,notes:[...(c.annotations||[]).map(a=>a.text),...cells.filter(a=>a.note).map(a=>a.address+': '+a.note)].join('\n')};
      const temp={lessons:[l],importResult:{candidates:[c],review:[]},dispositions:{},reviewResolutions:{},holidays:[]};
      if(acceptCleanImport(temp,teacher?[teacher]:[],palette)!==1)continue;
      delete l.sourceCandidateId;delete l.id;
      // Immutable original import remains intact. Full fresh source evidence is
      // retained on the recovered lesson and in the revision ledger.
      l.sourceRecovery={candidateId:c.id,source:JSON.parse(JSON.stringify(c.source)),reviewIds:matched.map(r=>r.id)};
      out.push({lesson:l,teacher,site,reviewIds:matched.map(r=>r.id)});
    }
    return out;
  }
  function pendingCorrectionPlan(w){
    const result=w?.importResult;if(!result||w.published)return [];
    const rows=result.candidates.flatMap(c=>{if(w.dispositions[c.id])return [];const linked=w.lessons.filter(l=>l.sourceCandidateId===c.id);if(linked.length!==1)return [];const l=linked[0];if(l.approved||l.status!=='unresolved'||l.date!==c.date||l.startMinutes!==c.startMinutes||l.endMinutes!==c.endMinutes||l.label!==(c.label||'(unclassified)')||l.type!==c.type)return [];return [{c,l}];});
    const plan=[];
    const sameLocation=(a,b)=>a.delivery===b.delivery&&(a.roomId??null)===(b.roomId??null)&&(a.offsiteLocationId??null)===(b.offsiteLocationId??null);
    const mapped=({c,l})=>sameLocation(c,l)||result.review.some(r=>r.candidateId===c.id&&r.code==='ROOM_MAPPING'&&w.reviewResolutions[r.id]?.reason);
    const blank=c=>!norm(c.label)&&!(c.annotations||[]).length&&Array.isArray(c.source?.cells)&&c.source.cells.length>0&&c.source.cells.every(x=>colour(x)===norm(c.sourceColour).toLowerCase()&&!text(x)&&!norm(x.note)&&!norm(x.formula));
    for(const row of rows){const {c,l}=row;
      if(c.type==='unknown'&&isFixedTeachingActivity(c.label)&&mapped(row)&&c.flags?.includes('UNCLASSIFIED')&&result.review.some(r=>r.candidateId===c.id&&r.code==='UNCLASSIFIED'&&!norm(w.reviewResolutions[r.id]?.reason))){plan.push({...row,kind:isLevelTest(c.label)?'levelTest':'mooRe'});continue;}
      if(mapped(row)&&!l.teacherId&&!norm(l.notes)&&blank(c)&&colourRule(c.sourceColour,l)?.type==='Artifact'){plan.push({...row,kind:'artifact'});continue;}
      if(isIbc(c.label)&&mapped(row)&&l.delivery!=='external'){plan.push({...row,kind:'ibc'});continue;}
      if(isExamReminder(c.label)&&mapped(row)&&l.delivery&&(!l.teacherId||c.teacherId===l.teacherId||!!c.teacherLabel)){
        const before=rows.filter(p=>p.c.date===c.date&&columnNumber(p.c.source?.from)===columnNumber(c.source?.from)&&columnNumber(c.source?.from)>0&&p.c.sourceColour===c.sourceColour&&p.l.endMinutes===l.startMinutes&&p.l.teacherId===l.teacherId&&sameLocation(p.l,l)&&!isExamReminder(p.c.label)&&classify(p.c.label)&&mapped(p));
        if(before.length===1){plan.push({...row,kind:'reminder',previous:before[0]});continue;}
      }
      if(c.flags?.includes('CLOSING_BOUNDARY')&&l.endMinutes===1320&&result.layout?.startMinutes+(result.layout?.lastRow-result.layout?.startRow+1)*30===1320&&result.review.some(r=>r.candidateId===c.id&&r.code==='CLOSING_BOUNDARY'&&!w.reviewResolutions[r.id]?.reason)){plan.push({...row,kind:'boundary'});}
    }return plan;
  }
  function applyPendingCorrections(w,sites){
    const plan=pendingCorrectionPlan(w),counts={artifact:0,ibc:0,reminder:0,boundary:0};
    const resolve=(id,codes,reason)=>{for(const r of w.importResult.review)if(r.candidateId===id&&(!codes||codes.includes(r.code))&&!w.reviewResolutions[r.id]?.reason)w.reviewResolutions[r.id]={reason};};
    for(const {c,l,kind,previous} of plan){
      if(kind==='artifact'||kind==='reminder'){
        const reason=kind==='artifact'?scopedArtifactReason:'Exam date reminder attached to contiguous same-colour source lesson; evidence retained.';
        if(kind==='reminder'){previous.l.endMinutes=l.endMinutes;previous.l.notes=[previous.l.notes,l.label,l.notes].filter(Boolean).join('\n');}
        w.lessons=w.lessons.filter(x=>x.id!==l.id);w.dispositions[c.id]={action:'excluded',reason};resolve(c.id,null,reason);
      }else if(kind==='levelTest'||kind==='mooRe'){
        l.type='activity';resolve(c.id,['UNCLASSIFIED'],teachingActivityReason(c.label));
      }else if(kind==='ibc'){
        if(!sites.some(s=>s.id==='IBC'))sites.push({id:'IBC',name:'IBC'});
        Object.assign(l,{delivery:'external',roomId:null,offsiteLocationId:'IBC'});resolve(c.id,['ROOM_MAPPING'],'IBC prefix always denotes an offsite lesson.');
      }else resolve(c.id,['CLOSING_BOUNDARY'],'Source grid ends at the valid 22:00 boundary.');
      counts[kind]=(counts[kind]||0)+1;
    }return counts;
  }
  const intersects=(a,b)=>a.date===b.date&&a.startMinutes<b.endMinutes&&b.startMinutes<a.endMinutes;
  const validTime=l=>Number.isInteger(l.startMinutes)&&Number.isInteger(l.endMinutes)&&l.startMinutes>=0&&l.endMinutes<=1440&&l.startMinutes<l.endMinutes;
  function validate(lessons,{holidays=[],absences=[],contracts={},knownTeacherIds=null,knownRoomIds=ROOM_IDS,knownOffsiteLocationIds=null,travelMinutes={},overrides={}}={}){
    const issues=[];const add=(severity,code,ids,detail)=>issues.push({severity,code,lessonIds:ids,detail});
    const ids=new Set(), scheduled=[];
    for(const l of lessons){
      if(!l.id||ids.has(l.id))add('error','DUPLICATE_OR_MISSING_ID',[l.id]);ids.add(l.id);
      if(!validDate(l.date)||!validTime(l))add('error','INVALID_DATE_OR_TIME',[l.id]);
      if(!l.approved||!['scheduled','cancelled'].includes(l.status))add('error','UNAPPROVED_OR_UNRESOLVED',[l.id]);
      if(l.status!=='scheduled')continue;
      if((!l.teacherId&&!teacherOptional(l))||(l.teacherId&&knownTeacherIds&&!knownTeacherIds.includes(l.teacherId)))add('error','MISSING_OR_UNKNOWN_TEACHER',[l.id]);
      if(!['onsite','online','external'].includes(l.delivery))add('error','UNRESOLVED_DELIVERY',[l.id]);
      if(l.delivery==='onsite'&&(!ROOM_IDS.includes(l.roomId)||knownRoomIds&&!knownRoomIds.includes(l.roomId)))add('error','MISSING_OR_UNKNOWN_ROOM',[l.id]);
      if(l.delivery==='external'&&(!norm(l.offsiteLocationId)||knownOffsiteLocationIds&&!knownOffsiteLocationIds.includes(l.offsiteLocationId)))add('error','MISSING_OR_UNKNOWN_OFFSITE_LOCATION',[l.id]);
      if(l.delivery==='external'&&l.roomId)add('error','OFFSITE_HAS_PHYSICAL_ROOM',[l.id]);
      if(!['group','individual','activity'].includes(l.type)||isFixedTeachingActivity(l.label)&&l.type!=='activity')add('error','UNRESOLVED_ACTIVITY_TYPE',[l.id]);
      if(l.type==='group'&&!l.groupId)add('error','UNRESOLVED_GROUP_ID',[l.id]);
      if(holidays.includes(l.date)&&!norm(overrides[l.id]?.holidayReason))add('error','HOLIDAY_EXCEPTION_REQUIRED',[l.id]);
      for(const a of absences)if(a.teacherId===l.teacherId&&intersects(a,l))add('error','TEACHER_ABSENT',[l.id]);
      if(validDate(l.date)&&validTime(l))scheduled.push(l);
    }
    for(let i=0;i<scheduled.length;i++)for(let j=i+1;j<scheduled.length;j++){
      const a=scheduled[i],b=scheduled[j];if(!intersects(a,b))continue;
      const pair=[a.id,b.id];
      if(a.teacherId&&a.teacherId===b.teacherId)add('error','TEACHER_OVERLAP',pair);
      if(a.delivery==='onsite'&&b.delivery==='onsite'&&a.roomId&&a.roomId===b.roomId)add('error','ROOM_OVERLAP',pair);
      if(a.groupId&&a.groupId===b.groupId)add('error','GROUP_OVERLAP',pair);
      if((a.studentIds||[]).some(id=>(b.studentIds||[]).includes(id)))add('error','STUDENT_OVERLAP',pair);
    }
    // Travel estimates are supplied by administrators; no invented default.
    // A site identifier may represent multiple lessons or rooms, not a single exclusive resource.
    const site=l=>l.delivery==='onsite'?'academy':l.delivery==='external'?l.offsiteLocationId:null;
    const byTeacherDay=new Map();
    for(const l of scheduled){if(!l.teacherId)continue;const key=JSON.stringify([l.teacherId,l.date]);if(!byTeacherDay.has(key))byTeacherDay.set(key,[]);byTeacherDay.get(key).push(l);}
    for(const list of byTeacherDay.values()){
      list.sort((a,b)=>a.startMinutes-b.startMinutes||a.endMinutes-b.endMinutes);
      for(let i=1;i<list.length;i++){
        const a=list[i-1],b=list[i],from=site(a),to=site(b),gap=b.startMinutes-a.endMinutes;
        if(!from||!to||from===to||gap<0)continue;
        const required=travelMinutes[from]?.[to];
        if(Number.isInteger(required)&&required>=0&&gap<required)add('warning','INSUFFICIENT_TRAVEL_TIME',[a.id,b.id],{from,to,gapMinutes:gap,requiredMinutes:required});
        else if(!Number.isInteger(required)||required<0)add('warning','TRAVEL_TIME_NOT_CONFIGURED',[a.id,b.id],{from,to,gapMinutes:gap});
      }
    }
    const hours=workload(lessons,contracts);
    for(const h of hours)if(h.varianceMinutes!==null&&h.varianceMinutes!==0)add('warning','CONTRACT_VARIANCE',[],{teacherId:h.teacherId,weekStart:h.weekStart,varianceMinutes:h.varianceMinutes});
    return {publishable:issues.every(i=>i.severity!=='error'),issues,hours};
  }
  function monday(date){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
  function workload(lessons,contracts={}){
    const rows=new Map();
    for(const l of lessons)if(l.approved&&l.status==='scheduled'&&l.teacherId&&validDate(l.date)&&validTime(l)){
      const weekStart=monday(l.date), key=JSON.stringify([l.teacherId,weekStart]);
      if(!rows.has(key))rows.set(key,{teacherId:l.teacherId,weekStart,scheduledMinutes:0});
      rows.get(key).scheduledMinutes+=l.endMinutes-l.startMinutes;
    }
    // Contract targets are explicit per teacher/week; unknown is not zero.
    for(const [teacherId,weeks] of Object.entries(contracts))for(const weekStart of Object.keys(weeks||{})){
      const key=JSON.stringify([teacherId,weekStart]);if(!rows.has(key))rows.set(key,{teacherId,weekStart,scheduledMinutes:0});
    }
    return [...rows.values()].map(r=>{const target=contracts[r.teacherId]?.[r.weekStart];const contractMinutes=Number.isInteger(target)&&target>=0?target:null;return {...r,contractMinutes,varianceMinutes:contractMinutes===null?null:r.scheduledMinutes-contractMinutes};});
  }
  function recurrence(previous,next){
    if(dateAt(previous.weekStart,0)>=dateAt(next.weekStart,0)||Date.parse(next.weekStart)-Date.parse(previous.weekStart)!==7*86400000)throw new Error('Recurrence comparison requires consecutive weeks');
    const key=c=>JSON.stringify([c.day,c.groupKey||c.label,c.teacherId,c.delivery,c.roomId,c.offsiteLocationId,c.startMinutes,c.endMinutes]);
    const eligible=c=>c.type!=='unknown'&&c.teacherId&&(c.roomId||c.offsiteLocationId)&&c.label&&!c.flags.length;
    const map=new Map();for(const c of previous.candidates.filter(eligible)){const k=key(c);map.set(k,(map.get(k)||[]).concat(c));}
    const counts=new Map();for(const c of next.candidates.filter(eligible)){const k=key(c);counts.set(k,(counts.get(k)||0)+1);}
    return next.candidates.filter(c=>eligible(c)&&map.get(key(c))?.length===1&&counts.get(key(c))===1).map(c=>({previousId:map.get(key(c))[0].id,nextId:c.id,confidence:'candidate',approved:false}));
  }
  // Pale green is a source status, not an active allocation. Preserve original
  // evidence and never exempt manually scheduled or omitted source records.
  function greenPendingCandidate(c,lessons,dispositions={}){
    if(!c||!rules.isUncertain(c.sourceColour))return null;
    const d=dispositions[c.id];
    if(d&&(d.action!=='accepted'||!norm(d.reason)))return null;
    const linked=lessons.filter(l=>l.sourceCandidateId===c.id);
    if(linked.length!==1)return null;
    const l=linked[0];
    return l.status==='unresolved'&&!l.approved&&validDate(l.date)&&validTime(l)&&l.date===c.date&&l.startMinutes===c.startMinutes&&l.endMinutes===c.endMinutes&&l.label===(c.label||'(unclassified)')?l:null;
  }
  const greenAdvisoryFlags=new Set(['CANCELLATION_STATUS_REVIEW','UNRESOLVED_TEACHER_OR_STATUS','ROOM_MAPPING','UNCLASSIFIED','MISSING_INDIVIDUAL_LABEL','BLANK_BLOCK','LEADING_CELLS','HOLIDAY_REVIEW','SPECIAL_ACTIVITY_REVIEW']);
  function sourceStatusAdvisory(r,result,lessons,dispositions={}){
    if(!r)return false;
    if(!r.candidateId)return r.code==='UNMAPPED_SOURCE_CELL'&&rules.isUncertain(r.raw?.colour);
    return greenAdvisoryFlags.has(r.code)&&!!greenPendingCandidate(result?.candidates.find(c=>c.id===r.candidateId),lessons,dispositions);
  }
  // Exact, affirmative evidence only, from the same imported green block.
  // A bare date or free-text note is not a cancellation.
  function explicitGreenCancellation(c){
    if(!rules.isUncertain(c?.sourceColour)||!validDate(c.date)||!norm(c.label))return false;
    const day=Number(c.date.slice(8)),month=Number(c.date.slice(5,7)),year=Number(c.date.slice(0,4));
    const values=[...(c.annotations||[]).map(a=>a.text),...(c.source?.cells||[]).filter(x=>rules.isUncertain(x.colour)&&text(x)!==norm(c.label)).map(text)];
    return values.some(value=>{
      const x=norm(value).replace(/^\(\s*|\s*\)$/g,'');
      if(/^(?:cancelled|canceled|cancelad[ao]|no hay clase|no class)$/i.test(x))return true;
      let m=x.match(/^no\s+(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/i);
      if(m)return Number(m[1])===day&&Number(m[2])===month&&(!m[3]||Number(m[3])===year);
      m=x.match(/^no\s+hasta\s+(?:el\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/i);
      if(m){let y=m[3]?Number(m[3]):year;if(!m[3]&&month===12&&Number(m[2])===1)y++;const date=String(y)+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');return validDate(date)&&date>c.date&&Date.parse(date)-Date.parse(c.date)<=90*86400000;}
      m=x.match(/^dic(?:iembre)?\.?\s+s[oó]lo\s+(\d{1,2}(?:\s*(?:,|y)\s*\d{1,2})*)$/i);
      if(m&&month===12){const days=m[1].match(/\d+/g).map(Number);return days.every(d=>d>=1&&d<=31)&&!days.includes(day);}
      return false;
    });
  }
  function applyGreenCancellations(w){
    if(!w?.importResult||w.published)return 0;
    let count=0;
    for(const c of w.importResult.candidates){
      if(w.dispositions[c.id]||!explicitGreenCancellation(c))continue;
      const l=greenPendingCandidate(c,w.lessons,w.dispositions);
      if(!l||['delivery','roomId','offsiteLocationId'].some(k=>(l[k]??null)!==(c[k]??null))||l.teacherId||l.type!==c.type)continue;
      const notes=[...(c.annotations||[]).map(a=>a.text),...(c.source?.cells||[]).filter(a=>a.note).map(a=>a.address+': '+a.note)].join('\n');
      if(String(l.notes||'')!==notes)continue;
      l.status='cancelled';l.approved=true;
      const reason='Pale-green source block has an explicit cancellation for this date. Original source retained.';
      w.dispositions[c.id]={action:'accepted',reason};
      for(const r of w.importResult.review)if(r.candidateId===c.id&&greenAdvisoryFlags.has(r.code)&&!norm(w.reviewResolutions[r.id]?.reason))w.reviewResolutions[r.id]={reason};
      count++;
    }
    return count;
  }
  // Context-specific rules operate on immutable evidence. No inference from
  // a column letter, arbitrary regular expression, or teacher colour alone.
  const blankSourceCell=x=>!!x&&!text(x)&&!norm(x.note)&&!norm(x.formula);
  function sourceReviewPosition(r,result){
    const l=result?.layout,m=/^([A-Z]+)(\d+)$/.exec(String(r?.address||''));
    if(!m||!l||!Array.isArray(l.cols)||!Array.isArray(l.clockCols)||!Number.isInteger(l.clockStartRow)||l.startRow!==l.clockStartRow+1||!Number.isInteger(l.lastRow)||l.lastRow<l.startRow)return null;
    const col=columnNumber(m[1])-1,row=Number(m[2])-1;
    if(col<0||col>=500||row<0||l.clockCols.some(c=>col===c||col===c+1))return null;
    return {col,row,layout:l,headed:l.cols.some(c=>c.col===col)};
  }
  function blankPreStartReview(r,result){
    const p=sourceReviewPosition(r,result);
    // PRE_START_ROW_REVIEW is generated only for recognised teaching columns,
    // including explicit and automatically mapped offsite columns that do not
    // appear in the raw weekday headings. The verified row is not a lesson slot.
    return !!p&&!r.candidateId&&r.code==='PRE_START_ROW_REVIEW'&&p.row===p.layout.clockStartRow&&blankSourceCell(r.raw)&&/^#[0-9a-f]{6}$/.test(colour(r.raw));
  }
  function safeMarker(value){
    const x=norm(value);
    return x.length>0&&x.length<=80&&/^[\p{L}][\p{L}\s.,/&()\-]*$/u.test(x)&&!rules.isClassCode(x)&&!classify(x)&&!rules.isOnlineMarker(x)&&!isExamReminder(x);
  }
  function rememberableSourceRule(r,result){
    const p=sourceReviewPosition(r,result),x=r?.raw;
    if(!p||r.candidateId||r.code!=='UNMAPPED_SOURCE_CELL'||p.headed||p.row<p.layout.startRow||p.row>p.layout.lastRow||!x||norm(x.note)||norm(x.formula)||!safeMarker(text(x))||rules.isUncertain(colour(x))||!/^#[0-9a-f]{6}$/.test(colour(x)))return null;
    return {kind:'unheaded-marker',text:text(x),colour:colour(x)};
  }
  function validImportRules(rows){
    return Array.isArray(rows)&&rows.length<=50&&rows.every(r=>r&&Object.keys(r).every(k=>['id','kind','text','colour','reason','enabled'].includes(k))&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)&&r.kind==='unheaded-marker'&&typeof r.text==='string'&&norm(r.text)===r.text&&safeMarker(r.text)&&typeof r.colour==='string'&&/^#[0-9a-f]{6}$/.test(r.colour)&&!rules.isUncertain(r.colour)&&typeof r.reason==='string'&&!!norm(r.reason)&&r.reason.length<=240&&typeof r.enabled==='boolean')&&new Set(rows.map(r=>r.id)).size===rows.length&&new Set(rows.map(r=>JSON.stringify([r.kind,r.text,r.colour]))).size===rows.length;
  }
  function sourceAutomationReason(r,result,remembered=[]){
    if(blankPreStartReview(r,result))return 'Import rule PRESTART-BLANK: verified empty formatting-only cell on the clock header row; source retained.';
    const key=rememberableSourceRule(r,result);
    if(!key||!validImportRules(remembered))return null;
    const matched=remembered.find(rule=>rule.enabled&&rule.kind===key.kind&&rule.text===key.text&&rule.colour===key.colour);
    return matched?'Import rule '+matched.id+': '+matched.reason+' (exact unheaded marker and colour; source retained).':null;
  }
  function applySourceAutomation(w,remembered=[]){
    const stats={cancelled:0,sourceChecks:0};
    if(!w?.importResult||w.published)return stats;
    stats.cancelled=applyGreenCancellations(w);
    for(const r of w.importResult.review){
      if(norm(w.reviewResolutions[r.id]?.reason))continue;
      const reason=sourceAutomationReason(r,w.importResult,remembered);
      if(reason){w.reviewResolutions[r.id]={reason};stats.sourceChecks++;}
    }
    return stats;
  }
  function snapshotLessons(w){
    const pending=new Set((w.importResult?.candidates||[]).map(c=>greenPendingCandidate(c,w.lessons,w.dispositions)?.id).filter(Boolean));
    return w.lessons.filter(l=>!pending.has(l.id));
  }
  // A separate import gate prevents publication by dropping troublesome source records.
  // Each source candidate must become one or more validated lessons or be explicitly
  // dismissed with a reason; every review entry needs a recorded resolution.
  function validateImport(result,lessons,{dispositions={},reviewResolutions={},...settings}={}){
    if(!result||!Array.isArray(result.candidates)||!Array.isArray(result.review))throw new Error('Invalid import result');
    const v=validate(lessons,{...settings,holidays:[...new Set([...(result.holidays||[]),...(settings.holidays||[])])]});
    const pending=new Set(result.candidates.map(c=>greenPendingCandidate(c,lessons,dispositions)?.id).filter(Boolean));
    v.issues=v.issues.map(i=>i.code==='UNAPPROVED_OR_UNRESOLVED'&&i.lessonIds.length===1&&pending.has(i.lessonIds[0])?{...i,severity:'warning',code:'PALE_GREEN_PENDING'}:i);
    const add=(code,detail)=>v.issues.push({severity:'error',code,lessonIds:[],detail});
    const candidateIds=new Set(result.candidates.map(c=>c.id));
    for(const c of result.candidates){
      const d=dispositions[c.id];
      const linked=lessons.filter(l=>l.sourceCandidateId===c.id);
      if(!d||!norm(d.reason)||!['accepted','excluded'].includes(d.action)){if(!greenPendingCandidate(c,lessons,dispositions))add('UNRECONCILED_CANDIDATE',{candidateId:c.id});}
      else if(d.action==='accepted'&&!linked.length)add('SOURCE_LESSON_OMITTED',{candidateId:c.id});
      else if(d.action==='excluded'&&linked.length)add('EXCLUDED_CANDIDATE_HAS_LESSONS',{candidateId:c.id});
    }
    for(const l of lessons){
      if(l.sourceCandidateId&&!candidateIds.has(l.sourceCandidateId))add('UNKNOWN_SOURCE_CANDIDATE',{lessonId:l.id});
      if(!validDate(l.date)||l.date<dateAt(result.weekStart,0)||l.date>dateAt(result.weekStart,6))add('LESSON_OUTSIDE_IMPORT_WEEK',{lessonId:l.id});
    }
    for(const r of result.review)if(!annotationReviewCode(r.code)&&!norm(reviewResolutions[r.id]?.reason)){if(sourceStatusAdvisory(r,result,lessons,dispositions)){if(!r.candidateId)v.issues.push({severity:'warning',code:'PALE_GREEN_SOURCE_ADVISORY',lessonIds:[],detail:{reviewId:r.id,address:r.address}});}else add('UNRESOLVED_SOURCE_REVIEW',{reviewId:r.id,address:r.address});}
    v.publishable=v.issues.every(i=>i.severity!=='error');return v;
  }
  return {ROOM_IDS,sourceRules:rules,blankPreStartReview,rememberableSourceRule,validImportRules,sourceAutomationReason,applySourceAutomation,greenPendingCandidate,sourceStatusAdvisory,explicitGreenCancellation,applyGreenCancellations,snapshotLessons,acceptCleanImport,reconcileExistingImport,recoverMissingSourcePlan,repairDatedRoomPlan,isIbc,isLevelTest,isPreTest,isFixedTeachingActivity,pendingCorrectionPlan,applyPendingCorrections,layoutKey,fridayRoom12Column,columnNumber,validMapping,annotationKind,annotationReviewCode,informationalCandidate,colourRule,confirmedRoomArtifact,excludeConfirmedRoomArtifact,teacherOptional,classify,layout,migrate,validate,validateImport,workload,recurrence,intersects,validDate};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=SwiftTimetable;
