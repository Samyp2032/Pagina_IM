const $=s=>document.querySelector(s),A=$("#app");
const languageKey="simulador-oral:language";
let uiLanguage="es";
try{if(localStorage.getItem(languageKey)==="en")uiLanguage="en"}catch(e){}
const ui=(es,en)=>uiLanguage==="en"?en:es;
const esc=s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
const DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const REVK=Object.keys(D.reviews).map(t=>"Review "+t),LK=Object.keys(D.lessons).concat(REVK);
const EXP={es:"Amplía tu respuesta con detalles.",en:"Please expand your answer with details."};
const SHORT={es:"Tu respuesta fue muy corta. Intenta ampliarla.",en:"Your answer was too short. Try to expand it."};
const PRE={es:"Parte dos: Review and Check.",en:"Part two: Review and Check."};
const SIL=2500,VERB_SILENCE=1500,MAX=120,MINX=15;
const PLAYBACK_SPEEDS=[0.25,0.5,0.75,1,1.25,1.5,1.75,2];
const SRC=window.SpeechRecognition||window.webkitSpeechRecognition;
const IS_SAFARI=/^Apple/.test(navigator.vendor)&&/Safari\//.test(navigator.userAgent);
const VERB_MODES={
 past:{title:["Pasado simple","Simple past"],form:1,instruction:["Di el verbo en pasado simple.","Say the verb in the simple past."],phrase:"Yesterday I",answerForm:["el verbo en pasado","the past tense"]},
 participle:{title:["Participio pasado","Past participle"],form:2,instruction:["Di el participio pasado.","Say the past participle."],phrase:"I have",answerForm:["el participio pasado","the past participle"]},
 present:{title:["Presente con he, she, it","Present with he, she, it"],form:3,instruction:["Di la forma de tercera persona.","Say the third-person form."],phrase:"She",answerForm:["el verbo en presente","the present tense"]},
 ing:{title:["Presente continuo","Present continuous"],form:4,instruction:["Di la forma terminada en -ing.","Say the form ending in -ing."],phrase:"I am",answerForm:["el verbo en -ing","the -ing form"]}
};
const EXAM2_VERB_MODES=PAST_TABLES.map((verbs,index)=>{
 const mode="past-table-"+(index+1);
 const first=verbs[0][0],last=verbs.at(-1)[0];
 const title=[`De ${first} a ${last}`,`From ${first} to ${last}`];
 VERB_MODES[mode]={...VERB_MODES.past,title,verbs};
 return mode;
});
VERB_MODES["past-table-all"]={...VERB_MODES.past,title:["Todos los verbos","All verbs"],verbs:PAST_TABLES.flat()};
EXAM2_VERB_MODES.push("past-table-all");
const S={voiceContext:null,voiceMeter:null,screenLock:null,micTrack:null,micError:"",legacyMicUsed:false,verbMode:null,speed:1,qlang:"es",items:[],i:0,log:new Map(),st:null,abort:null,run:false};
const fmt=s=>String(s/60|0).padStart(2,"0")+":"+String(s%60|0).padStart(2,"0");
const mk=(n,l,es,en,kind="q",ord=0)=>({n,l,es,en,kind,ord});
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function lessonQuestions(lesson,lo=1,hi=199){
 return D.lessons[lesson].qs.filter(([n])=>n>=lo&&n<=hi)
  .map(([n,es,en])=>mk("#"+n,lesson,es,en,"q",n));
}
function allQ(lo=1,hi=199){
 return Object.keys(D.lessons).flatMap(lesson=>lessonQuestions(lesson,lo,hi));
}
function revI(t,kind="q"){const[b,qs]=D.reviews[t];return qs.map(([es,en],i)=>mk(`R&C ${t}-${i+1}`,"Review "+t,es,en,kind,b+i))}
const EXAM2_GROUPS=Object.entries(D.exam2).map(([lesson,questions],group)=>[
 lesson,questions.map(([es,en,answerEs,answerEn],index)=>({
  ...mk("#"+(group*5+index+1),lesson,es,en,"exam2"),
  example:{es:answerEs,en:answerEn}
 }))
]);
function build(mode,chosen,rnd,verbCount=20){
 const verbMode=VERB_MODES[mode];
 if(verbMode){
  const items=(verbMode.verbs||VERBOS).map((verb,i)=>({
   n:"#"+(i+1),kind:"verb",base:verb[0],answer:verb[verbMode.form]
  }));
  const shuffled=shuf(items);
  return verbMode.verbs?shuffled:shuffled.slice(0,verbCount===10?10:20);
 }
 if(mode==="exam2"||mode==="exam2-section"){
  const items=EXAM2_GROUPS.filter(([section])=>mode==="exam2"||chosen.includes(section)).flatMap(([,items])=>items);
  return rnd?shuf(items):items;
 }
 if(mode==="exam2-mix"||mode==="exam2-simulation"){
  const review="Review & Check 7 & 8";
  const questions=EXAM2_GROUPS.filter(([section])=>section!==review).flatMap(([,items])=>items);
  if(mode==="exam2-mix")return shuf(questions).slice(0,15);
  const reviewItems=EXAM2_GROUPS.find(([section])=>section===review)[1];
  return shuf(questions).slice(0,5).concat(shuf(reviewItems).slice(0,2));
 }
 if(mode=="mix")return shuf(allQ()).slice(0,15);
 if(mode=="exam"){const p1=shuf(allQ(81,115)).slice(0,5),p2=shuf(revI("5&6","expand")).slice(0,2);p2[0].pre=PRE;return p1.concat(p2)}
 if(mode=="ask")return shuf(Object.keys(D.lessons)).slice(0,5).map((k,i)=>{const d=D.lessons[k];return mk("ASK-"+(i+1),k,`Hazme una pregunta sobre ${d.te}.`,`Ask me a question about ${d.tn}.`,"ask",i)});
 const items=mode==="free"?allQ():chosen.flatMap(lesson=>
  lesson.startsWith("Review ")?revI(lesson.slice(7)):lessonQuestions(lesson));
 return rnd?shuf(items):items;
}
function dyn(o,lang){
 if(o!==3&&o!==4&&o!==107)return null;
 const d=new Date(),w=(d.getDay()+6)%7;
 if(lang==="es"){
  const day=d.toLocaleDateString("es-MX",{weekday:"long"});
  if(o===3)return `Hoy es ${day}.`;
  if(o===4)return `${w===0?"Sí":"No"}. Hoy es ${day}.`;
  return `Hoy es ${day} ${d.toLocaleDateString("es-MX",{day:"numeric",month:"long"})}.`;
 }
 if(o==3)return `Today is ${DAYS[w]}.`;
 if(o==4)return w==0?"Yes, it is. Today is Monday.":`No, it isn’t. Today is ${DAYS[w]}.`;
 if(o==107){const n=d.getDate(),s=(n%100>=11&&n%100<=13)?"th":({1:"st",2:"nd",3:"rd"}[n%10]||"th");return `Today is ${DAYS[w]}, ${MONTHS[d.getMonth()]} ${n}${s}.`}
 return null}
function model(it,lang="en"){
 if(it.kind==="verb")return it.answer;
 if(it.kind==="house")return it.en;
 if(it.example)return it.example[lang];
 if(it.kind==="ask"){
  const q=D.lessons[it.l].qs;
  return "Example question: "+q[Math.random()*q.length|0][2];
 }
 return dyn(it.ord,lang)||(lang==="es"?D.answersEs?.[it.ord]:D.answers[it.ord])||"";
}

/* ---------- pantallas ---------- */
const waveform = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
function modeOptions(modes){
 return modes.map(([value,title,detail,disabled])=>`
  <label class="mode"><input type="radio" name="mode" value="${value}"${disabled?" disabled":""}>
   <span><strong>${title}</strong><small>${detail}</small></span>
  </label>`).join("");
}
function sectionPicker(id,title,sections){
 const groups=new Map();
 let unit="";
 for(const [value,label] of sections){
  const match=value.match(/^(?:Lesson )?(\d+)-/);
  if(match)unit=ui("Unidad","Unit")+" "+match[1];
  const group=value.startsWith("Review ")?ui("Repasos","Reviews"):unit;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push([value,label]);
 }
 return `<fieldset class="lesson-settings section-picker" id="${id}" hidden>
  <legend>${title}</legend>
  <div class="section-groups">${[...groups].map(([group,options],groupIndex)=>`
   <details class="section-group">
    <summary><span>${group}</span><span class="section-count">${groupIndex?0:1} ${ui("de","of")} ${options.length}</span></summary>
    <div class="section-group-options">
     <div class="chips">${options.map(([value,label],index)=>`<label><input type="checkbox" class="lc" value="${esc(value).replace(/"/g,"&quot;")}" ${groupIndex||index?"":"checked"}>${esc(label)}</label>`).join("")}</div>
     <button type="button" class="alt sm section-select-all" data-section-selection="group">${sectionSelectionLabel(!groupIndex&&options.length===1)}</button>
    </div>
   </details>`).join("")}</div>
  <div class="row">
   <button type="button" class="alt sm" data-section-selection="all">${ui("Todas","Select all")}</button>
   <button type="button" class="alt sm" data-section-selection="none">${ui("Ninguna","Clear all")}</button>
  </div>
 </fieldset>`;
}
const verbFormWords=form=>form.split("/");
const VERBS_PER_PAGE=10;
function verbAudioPath(word,inflected=false){
 return `audio_verbos/${inflected?"formas/":""}${encodeURIComponent(word)}.wav`;
}
const pronunciationForms=()=>[
 [0,ui("Forma base","Base form")],[3,ui("Presente con he, she, it","Present with he, she, it")],[1,ui("Pasado simple","Simple past")],
 [2,ui("Participio pasado","Past participle")],[4,ui("Forma -ing del presente continuo","Present continuous -ing form")]
];
function speedOptions(){
 return PLAYBACK_SPEEDS.map(speed=>`<option value="${speed}"${speed===1?" selected":""}>${speed}×</option>`).join("");
}
function pronunciationPanel(){
 return `<section class="box pronunciation" aria-labelledby="pronunciation-title">
  <div class="pronunciation-heading">
   <div>
    <h2 id="pronunciation-title">${ui("Pronunciación de verbos","Verb pronunciation")}</h2>
    <p class="muted">${ui("Escucha una forma y repítela en voz alta.","Listen to a verb form and repeat it aloud.")}</p>
   </div>
   <p class="pronunciation-translation">
    <span class="muted">${ui("Traducción","Spanish translation")}</span>
    <strong id="pronunciation-translation" lang="es" aria-live="polite"></strong>
   </p>
  </div>
  <nav class="pronunciation-pagination" aria-label="${ui("Páginas de verbos","Verb pages")}">
   <button type="button" class="alt" data-page="-1" aria-label="${ui("Página anterior","Previous page")}">${ui("Anterior","Previous")}</button>
   <span class="muted" id="pronunciation-page" aria-live="polite"></span>
   <button type="button" class="alt" data-page="1">${ui("Siguiente página","Next page")}</button>
  </nav>
  <div id="pronunciation-verb" class="pronunciation-list" role="group" aria-label="${ui("Verbos de esta página","Verbs on this page")}"></div>
  <div class="pronunciation-forms" aria-live="polite"></div>
  <div class="pronunciation-controls">
   <label class="pronunciation-speed">${ui("Velocidad","Speed")}
    <select id="pronunciation-playback-speed">${speedOptions()}</select>
   </label>
   <button type="button" id="pronunciation-next">${ui(ui("Siguiente","Next"),"Next")}</button>
  </div>
  <p class="muted pronunciation-status" role="status"></p>
  <audio id="pronunciation-audio" preload="none"></audio>
 </section>`;
}
function stopPronunciation(){
 $("#pronunciation-audio")?.pause();
}
function setupPronunciation(initialVerb=0,initialSpeed=1){
 const list=$("#pronunciation-verb"),forms=$(".pronunciation-forms"),audio=$("#pronunciation-audio");
 const status=$(".pronunciation-status"),speed=$("#pronunciation-playback-speed");
 const next=$("#pronunciation-next"),pager=$(".pronunciation-pagination");
 const translation=$("#pronunciation-translation");
 const pages=Math.ceil(VERBOS.length/VERBS_PER_PAGE);
 let selected=initialVerb,page=-1,playback=0;
 speed.value=String(initialSpeed);
 function showForms(){
  const nextPage=Math.floor(selected/VERBS_PER_PAGE);
  if(nextPage!==page){
   page=nextPage;
   const offset=page*VERBS_PER_PAGE;
   list.innerHTML=VERBOS.slice(offset,offset+VERBS_PER_PAGE).map(([base],index)=>
    `<button type="button" class="alt" lang="en" data-verb="${offset+index}">${esc(base)}</button>`
   ).join("");
   $("#pronunciation-page").textContent=`${ui("Página","Page")} ${page+1} ${ui("de","of")} ${pages}`;
   pager.querySelector('[data-page="-1"]').disabled=page===0;
   pager.querySelector('[data-page="1"]').disabled=page===pages-1;
  }
  for(const button of list.querySelectorAll("button")){
   button.setAttribute("aria-pressed",String(Number(button.dataset.verb)===selected));
  }
  translation.textContent=VERB_TRANSLATIONS_ES[VERBOS[selected][0]];
  const last=selected===VERBOS.length-1;
  next.disabled=last;
  next.textContent=last?ui("Fin de la lista","End of list"):ui("Siguiente","Next");
  next.classList.toggle("alt",last);
  playback++;
  audio.pause();
  status.textContent="";
  forms.innerHTML=pronunciationForms().map(([i,label])=>{
   const words=verbFormWords(VERBOS[selected][i]);
   return `<div class="pronunciation-form">
    <span class="muted">${label}</span>
    <strong lang="en">${esc(words.join(" / "))}</strong>
    <div class="pronunciation-form-actions">${words.map((word,variant)=>
     `<button type="button" class="alt sm" data-form="${i}" data-variant="${variant}" aria-label="${ui("Escuchar","Listen to")} ${esc(word)}">${ui("Escuchar","Listen")}${words.length>1?` <span lang="en">${esc(word)}</span>`:""}</button>`
    ).join("")}</div>
   </div>`;
  }).join("");
 }
 list.addEventListener("click",event=>{
  const button=event.target.closest("button[data-verb]");
  if(!button)return;
  selected=Number(button.dataset.verb);
  showForms();
 });
 pager.addEventListener("click",event=>{
  const button=event.target.closest("button[data-page]");
  if(!button||button.disabled)return;
  selected=(page+Number(button.dataset.page))*VERBS_PER_PAGE;
  showForms();
 });
 next.addEventListener("click",()=>{
  selected++;
  showForms();
 });
 function updateSpeed(){audio.playbackRate=Number(speed.value)}
 speed.addEventListener("change",updateSpeed);
 audio.addEventListener("ended",()=>{status.textContent=""});
 forms.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-form]");
  if(!button)return;
  const request=++playback,form=Number(button.dataset.form);
  const word=verbFormWords(VERBOS[selected][form])[Number(button.dataset.variant)];
  audio.src=verbAudioPath(word,form!==0);
  updateSpeed();
  status.textContent=`${ui("Reproduciendo","Playing")} · ${word}`;
  try{await audio.play()}
  catch(error){
   if(request===playback)status.textContent=ui("No se pudo reproducir el audio.","Could not play the recording.");
  }
 });
 showForms();
}
function verbsPage(practicing,content){
 return `<div class="verbs-page">
  <section class="page-heading"><h1>${ui("Verbos","Verbs")}</h1></section>
  <nav class="verb-navigation" aria-label="${ui("Secciones de verbos","Verb sections")}">
   <a class="button alt" href="#pronunciacion" onclick="event.preventDefault();showPronunciation()"${practicing?"":' aria-current="page"'}>${ui("Pronunciación","Pronunciation")}</a>
   <a class="button alt" href="#practicar-verbos" onclick="event.preventDefault();showVerbPractice()"${practicing?' aria-current="page"':""}>${ui("Practicar verbos","Practice verbs")}</a>
  </nav>
  ${content}
 </div>`;
}
function showPronunciation(record=true){
 if($("#pronunciation-verb"))return;
 leavePractice();
 if(record)setScreenHistory("#pronunciacion");
 setSectionLink(true);
 A.innerHTML=verbsPage(false,pronunciationPanel());
 setupPronunciation();
 focusScreen();
}
function showVerbPractice(record=true){
 if(record&&$("#verb-modes"))return;
 leavePractice();
 stopPronunciation();
 if(record)setScreenHistory("#practicar-verbos");
 setSectionLink(true);
 A.innerHTML=verbsPage(true,`<form id="practice" class="box setup" onsubmit="event.preventDefault();start()">
  <h2>${ui("Practicar verbos","Practice verbs")}</h2>
  <div class="modes" id="verb-modes">
   ${verbOptions(Object.keys(VERB_MODES).filter(mode=>!EXAM2_VERB_MODES.includes(mode)))}
  </div>
  ${practiceSettings()}
 </form>`);
 setupModeSettings();
 if(record)focusScreen();
}
let practiceTab=0;
let course2Tab=0;
function verbOptions(modes){
 return modeOptions(modes.map(mode=>{
  const config=VERB_MODES[mode];
  const detail=config.verbs?`${config.verbs.length} ${ui("verbos en orden aleatorio.","verbs in random order.")}`:`${VERBOS.length} ${ui("verbos.","verbs.")} ${ui(...config.instruction)}`;
  return [mode,ui(...config.title),detail];
 }));
}
function home(){
 $("#ui-language").disabled=false;
 stopPronunciation();
 setSectionLink(false);
 releasePracticeResources();
 S.run=false;try{speechSynthesis.cancel()}catch(e){}if(P.stop)P.stop();
 const modes=[
  ["free",ui("Práctica libre","Free practice"),ui("Recorre las preguntas del banco principal.","Practice with the main question bank.")],
  ["lesson",ui("Por lección","By lesson"),ui("Elige los temas que quieres practicar.","Choose the topics you want to practice.")],
  ["mix","Mix",ui("Responde 15 preguntas al azar, sin Review & Check.","Answer 15 random questions from the lessons.")],
  ["exam",ui("Simulacro de lecciones 5 y 6","Mock exam for Lessons 5 and 6"),ui("Practica con preguntas y ejercicios de esas lecciones.","Practice with questions and exercises from those lessons.")]
 ];
 A.innerHTML=`
  <section class="hero">
   <div class="hero-copy">
    <h1>${ui("Simulador de <br>examen oral","Oral exam <br>simulator")}</h1>
    <p>${ui("Escucha cada pregunta, responde en voz alta y compara tu respuesta con un ejemplo.","Listen to each question, answer aloud, and compare your answer with an example.")}</p>
    <button class="alt" type="button" onclick="answers()">${ui("Ver respuestas","Browse answers")}</button>
   </div>
   <div class="hero-art" aria-hidden="true"><div class="voice-disc">${waveform}</div></div>
  </section>
  <form id="practice" onsubmit="event.preventDefault();start()">
   ${SRC?"":`<p class="notice">${ui("Tu navegador no tiene reconocimiento de voz. Puedes responder en voz alta y consultar el repaso.","Speech recognition is unavailable in this browser. You can answer aloud and open the review.")}</p>`}
   <section class="box setup">
    <div class="practice-tabs" id="practice-tabs" role="tablist" aria-label="${ui("Secciones de práctica","Practice sections")}">
     <button type="button" class="alt" role="tab" id="practice-modes-tab" aria-controls="practice-modes" aria-selected="true">${ui("Curso 1A","Course 1A")}</button>
     <button type="button" class="alt" role="tab" id="exam2-modes-tab" aria-controls="exam2-modes" aria-selected="false" tabindex="-1">${ui("Curso 1B","Course 1B")}</button>
    </div>
    <div class="modes" id="practice-modes" role="tabpanel" aria-labelledby="practice-modes-tab">
     ${modeOptions(modes)}
    </div>
    <div id="exam2-modes" role="tabpanel" aria-labelledby="exam2-modes-tab" hidden>
     <div class="practice-tabs course2-tabs" id="course2-tabs" role="tablist" aria-label="${ui("Secciones del Curso 2","Course 2 sections")}">
      <button type="button" class="alt" role="tab" id="course2-exam-tab" aria-controls="course2-exam">${ui("Examen","Exam")}</button>
      <button type="button" class="alt" role="tab" id="course2-verbs-tab" aria-controls="course2-verbs">${ui("Verbos","Verbs")}</button>
      <button type="button" class="alt" role="tab" id="course2-vocabulary-tab" aria-controls="course2-vocabulary">${ui("Vocabulario","Vocabulary")}</button>
     </div>
     <div class="modes exam2-modes" id="course2-exam" role="tabpanel" aria-labelledby="course2-exam-tab">
      <h3>${ui("Preguntas del examen","Exam questions")}</h3>
     ${modeOptions([
      ["exam2",ui("Cuestionario completo","Full question set"),ui("Las 40 preguntas de Question Time 1B y Review & Check 7 & 8.","All 40 prompts from Question Time 1B and Review & Check 7 & 8.")],
      ["exam2-section",ui("Por sección","By section"),ui("Elige una o varias lecciones, el episodio de inglés práctico o el repaso.","Choose one or more lessons, the Practical English episode, or the review.")],
      ["exam2-mix","Mix",ui("15 preguntas al azar de las lecciones y Practical English.","15 random questions from the lessons and Practical English.")],
      ["exam2-simulation",ui("Simulacro del Curso 2","Course 2 mock exam"),ui("5 preguntas al azar y 2 de Review & Check 7 & 8.","5 random questions and 2 Review & Check 7 & 8 prompts.")]
     ])}
     </div>
     <div class="modes exam2-modes" id="course2-verbs" role="tabpanel" aria-labelledby="course2-verbs-tab" hidden>
      <h3>${ui("Verbos en pasado simple","Simple past verbs")}</h3>
      ${verbOptions(EXAM2_VERB_MODES)}
     </div>
     <div id="course2-vocabulary" role="tabpanel" aria-labelledby="course2-vocabulary-tab" hidden>${courseVocabularyLinks()}</div>
    </div>
    ${practiceSettings()}
   </section>
  </form>`;
 setupModeSettings();
 $("#course2-vocabulary").addEventListener("click",event=>{
  const link=event.target.closest("a[data-activity]");
  if(!link||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  setScreenHistory("#curso-2-vocabulario",true);
  setScreenHistory(link.hash,false,{fromVocabulary:true});
  restoreScreen();
 });
}
const vocabularyExpressions=Object.entries(COURSE2_EXPRESSIONS).flatMap(([verb,{past,phrases}])=>
 phrases.map(([phrase,hint])=>({verb,past,phrase,hint}))
);
const vocabularyPractice={
 expressions:{order:shuf(vocabularyExpressions),index:0,revealed:false,feedback:""},
 house:{category:0,index:0,revealed:false}
};
function courseVocabularyLinks(){
 const activities=[
  ["expressions","#vocabulario-expresiones",ui("Go, have y get","Go, have and get"),ui("Completa la expresión con el verbo correcto.","Complete the phrase with the right verb.")],
  ["house","#vocabulario-casa",ui("La casa","The house"),ui("Practica habitaciones, objetos y partes de la casa.","Practice rooms, objects, and parts of the house.")]
 ];
 return `<div class="vocabulary-activities">${activities.map(([activity,hash,title,detail])=>`
  <a href="${hash}" class="vocabulary-link" data-activity="${activity}">
   <strong>${title}</strong><span>${detail}</span>
  </a>`).join("")}</div>`;
}
function showCourseVocabularyMenu(){
 leavePractice();
 practiceTab=1;
 course2Tab=2;
 if(!$("#course2-vocabulary"))home();
 else $("#exam2-modes-tab").click();
 focusScreen();
 $("#practice").scrollIntoView();
}
function showVocabularyActivity(activity, reset=true){
 if(reset){
  if(activity==="expressions")Object.assign(vocabularyPractice.expressions,{order:shuf(vocabularyExpressions),index:0,revealed:false,feedback:""});
  else Object.assign(vocabularyPractice.house,{category:0,index:0,revealed:false});
 }
 leavePractice();
 stopPronunciation();
 setSectionLink(false);
 const isExpression=activity==="expressions";
 const expressions=vocabularyPractice.expressions,house=vocabularyPractice.house;
 const title=isExpression?ui("Go, have y get","Go, have and get"):ui("La casa","The house");
 A.innerHTML=`<div class="vocabulary-page">
  <header class="page-heading">
   <h1>${title}</h1>
  </header>
  <section class="box vocabulary-practice" id="vocabulary-card"></section>
 </div>`;
 const card=$("#vocabulary-card");
 function render(){
  const state=isExpression?expressions:house;
  const words=COURSE2_HOUSE[house.category].words;
  const total=isExpression?expressions.order.length:words.length;
  const last=state.index===total-1;
  const expression=expressions.order[expressions.index];
  const [word,translation]=words[house.index];
  const prompt=isExpression?`<span lang="en">___ ${esc(expression.phrase)}</span>`:`<span>${ui("Practica hablando","Speaking practice")}</span>`;
  const answer=isExpression
   ?`<strong lang="en">${esc(expression.verb+" "+expression.phrase)}</strong>
     <span>${ui("En pasado","In the past")} · <span lang="en">${esc("I "+expression.past+" "+expression.phrase.replace(/ \(.+\)$/,"")+".")}</span></span>`
   :`<strong lang="en">${esc(word)}</strong>`;
  card.innerHTML=`
   <div class="vocabulary-meta">
    ${isExpression?"":`<label class="field">${ui("Categoría","Category")}
     <select id="house-category">${COURSE2_HOUSE.map(({title},i)=>`<option value="${i}"${i===house.category?" selected":""}>${ui(...title)}</option>`).join("")}</select>
    </label>`}
    <div class="vocabulary-progress">
     <p class="cnt">${state.index+1} ${ui("de","of")} ${total}</p>
     <progress value="${state.index+1}" max="${total}" aria-label="${ui("Progreso de la actividad","Activity progress")}"></progress>
    </div>
   </div>
   <div class="vocabulary-heading">
    <p class="muted ${isExpression?"vocabulary-instruction":""}">${isExpression?ui("Completa la expresión","Complete the phrase"):ui("¿Cómo se dice en inglés?","How do you say it in English?")}</p>
    <h2 tabindex="-1" id="vocabulary-prompt">${prompt}</h2>
    ${!isExpression?`<p class="muted">${ui("Escucha cada palabra en español y responde en inglés.","Listen to each word in Spanish and answer in English.")}</p>`:""}
    ${isExpression?`<p class="muted" lang="es">${esc(expression.hint)}</p>`:""}
   </div>
   ${isExpression?`<div class="vocabulary-choices" role="group" aria-label="Go, have, get">
    ${Object.keys(COURSE2_EXPRESSIONS).map(verb=>`<button type="button" class="alt${state.revealed&&verb===expression.verb?" correct-choice":""}" lang="en" data-guess="${verb}"${state.revealed?" disabled":""}>${verb}</button>`).join("")}
   </div>`:""}
   <div class="vocabulary-feedback" tabindex="-1" aria-live="polite"${(!state.feedback||state.feedback==="revealed")?" hidden":""}>
    ${isExpression&&state.feedback==="correct"?`<strong class="vocabulary-correct">${ui("Correcto","Correct")}</strong>`:""}
    ${isExpression&&state.feedback==="retry"?`<span>${ui("Intenta con otro verbo.","Try another verb.")}</span>`:""}
    ${state.revealed&&!isExpression?answer:""}
   </div>
   <div class="vocabulary-actions">
    ${!isExpression?`<button type="button" class="primary-action" data-house-start>${ui("Empezar práctica","Start practice")}</button>`:state.revealed?`<button type="button" class="primary-action" data-vocabulary-next>${last?ui("Volver a empezar","Start again"):ui("Siguiente","Next")}</button>`
     :`<button type="button" class="${isExpression?"quiet":"primary-action"}" data-vocabulary-reveal>${ui("Ver respuesta","Show answer")}</button>`}
   </div>`;
 }
 card.addEventListener("change",event=>{
  if(event.target.id!=="house-category")return;
  Object.assign(house,{category:Number(event.target.value),index:0,revealed:false});
  render();
  card.querySelector("#house-category").focus();
 });
 card.addEventListener("click",event=>{
  const button=event.target.closest("button");
  if(!button)return;
  const state=isExpression?expressions:house;
  let focus=".vocabulary-feedback";
  if(button.hasAttribute("data-house-start")){
   const items=COURSE2_HOUSE[house.category].words.map(([en,es],index)=>({n:"#"+(index+1),kind:"house",es,en,audio:`audio_casa_en/${house.category}-${index}.wav`}));
   launchPractice(items,{verbMode:null,qlang:"es",speed:1});
   return;
  }
  if(button.dataset.guess){
   const correct=button.dataset.guess===expressions.order[expressions.index].verb;
   state.revealed=correct;
   state.feedback=correct?"correct":"retry";
   if(!correct){
    const feedback=card.querySelector(".vocabulary-feedback");
    feedback.hidden=false;
    feedback.textContent=ui("Intenta con otro verbo.","Try another verb.");
    return;
   }
  }else if(button.hasAttribute("data-vocabulary-reveal")){
   state.revealed=true;
   if(isExpression){state.feedback="revealed";focus='[data-vocabulary-next]';}
  }else if(button.hasAttribute("data-vocabulary-next")){
   const total=isExpression?expressions.order.length:COURSE2_HOUSE[house.category].words.length;
   state.index=(state.index+1)%total;
   state.revealed=false;
   if(isExpression){
    state.feedback="";
    if(state.index===0)state.order=shuf(vocabularyExpressions);
   }
   focus="#vocabulary-prompt";
  }else return;
  render();
  card.querySelector(focus).focus();
 });
 render();
 focusScreen();
}
function practiceSettings(){
 return ` <section class="session-settings" id="session-settings" aria-labelledby="settings-title" hidden>
  <h2 id="settings-title">${ui("Ajustes de sesión","Session settings")}</h2>
  ${sectionPicker("lessons",ui("Lecciones y repasos","Lessons and reviews"),LK.map(key=>[key,key]))}
  ${sectionPicker("exam2-sections",ui("Secciones del Curso 2","Course 2 sections"),EXAM2_GROUPS.map(([title])=>[
   title,title.replace(/^Lesson /,"").replace("Practical English — Episode","Practical English").split(" — ")[0]
  ]))}
  <label class="field" id="language-settings">${ui("Pregunta en","Question language")}
   <select id="ql"><option value="es">${ui("Español","Spanish")}</option><option value="en">${ui("Inglés","English")}</option></select>
  </label>
  <label class="field" id="verb-count-setting" hidden>${ui("Verbos al azar","Random verbs")}
   <select id="verb-count"><option value="10">${ui("10 verbos","10 verbs")}</option><option value="20" selected>${ui("20 verbos","20 verbs")}</option></select>
  </label>
  <label class="field" id="playback-speed-setting">${ui("Velocidad de reproducción","Playback speed")}
   <select id="playback-speed">${speedOptions()}</select>
  </label>
  <p class="notice" id="msg" role="alert" hidden></p>
  <button class="primary-action" type="submit">${ui("Empezar práctica","Start practice")}</button>
 </section>`;
}
function sectionSelectionLabel(allSelected){
 return allSelected?ui("Desmarcar todo","Clear all"):ui("Seleccionar todo","Select all");
}
function updateSectionCount(group){
 const selected=group.querySelectorAll(".lc:checked").length;
 const total=group.querySelectorAll(".lc").length;
 group.querySelector(".section-count").textContent=`${selected} ${ui("de","of")} ${total}`;
 group.querySelector(".section-select-all").textContent=sectionSelectionLabel(selected===total);
}
function setupTabs(tablist,onSelect){
 const tabs=[...tablist.querySelectorAll('[role="tab"]')];
 function select(index){
  tabs.forEach((tab,i)=>{
   const active=i===index;
   document.getElementById(tab.getAttribute("aria-controls")).hidden=!active;
   tab.setAttribute("aria-selected",String(active));
   tab.tabIndex=active?0:-1;
  });
  onSelect(index,document.getElementById(tabs[index].getAttribute("aria-controls")));
 }
 tabs.forEach((tab,i)=>tab.addEventListener("click",()=>select(i)));
 tablist.addEventListener("keydown",event=>{
  const index=tabs.indexOf(event.target);
  if(index<0)return;
  const keys={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1};
  const target=keys[event.key];
  if(!Number.isInteger(target))return;
  event.preventDefault();
  select(target);
  tabs[target].focus();
 });
 return select;
}
function setupModeSettings(){
 const form=$("#practice"),settings=$("#session-settings");
 let selected=null;
 function selectMode(panel,radio){
  if(selected&&selected!==radio)selected.checked=false;
  selected=radio;
  settings.hidden=!radio;
  if(!radio)return;
  radio.checked=true;
  const mode=radio.value;
  panel.dataset.selectedMode=mode;
  radio.parentElement.after(settings);
  const isVerb=Boolean(VERB_MODES[mode]);
  $("#lessons").hidden=mode!=="lesson";
  $("#exam2-sections").hidden=mode!=="exam2-section";
  $("#language-settings").hidden=isVerb;
  $("#verb-count-setting").hidden=!isVerb||Boolean(VERB_MODES[mode].verbs);
  $("#msg").hidden=true;
 }
 function restoreMode(panel){
  const radios=[...panel.querySelectorAll('input[name="mode"]')];
  const radio=radios.find(option=>option.value===panel.dataset.selectedMode)||null;
  selectMode(panel,radio);
 }
 const course2Tabs=$("#course2-tabs");
 const selectCourse2=course2Tabs&&setupTabs(course2Tabs,(index,panel)=>{
  course2Tab=index;
  restoreMode(panel);
 });
 const courseTabs=$("#practice-tabs");
 const selectCourse=courseTabs&&setupTabs(courseTabs,(index,panel)=>{
  practiceTab=index;
  if(index===1)selectCourse2(course2Tab);
  else restoreMode(panel);
 });
 form.addEventListener("click",event=>{
  const bulk=event.target.closest("[data-section-selection]");
  if(bulk){
   const action=bulk.dataset.sectionSelection;
   if(action==="group"){
    const group=bulk.closest(".section-group");
    const inputs=[...group.querySelectorAll(".lc")];
    const checked=!inputs.every(input=>input.checked);
    inputs.forEach(input=>input.checked=checked);
    updateSectionCount(group);
   }else{
    const picker=bulk.closest(".section-picker");
    picker.querySelectorAll(".lc").forEach(input=>input.checked=action==="all");
    picker.querySelectorAll(".section-group").forEach(updateSectionCount);
   }
   return;
  }
  const radio=event.target;
  if(radio!==selected)return;
  const panel=radio.closest(".modes");
  delete panel.dataset.selectedMode;
  selectMode(panel,null);
 });
 form.addEventListener("change",event=>{
  const input=event.target;
  if(input.classList.contains("lc"))updateSectionCount(input.closest(".section-group"));
  if(input.name==="mode"&&input.checked)selectMode(input.closest(".modes"),input);
 });
 if(selectCourse)selectCourse(practiceTab);
 else restoreMode($("#verb-modes"));
}
async function start(){
 const selected=$("#practice input[name=mode]:checked");
 if(!selected||selected.disabled||$("#session-settings").hidden)return;
 const mode=selected.value;
 const picker=mode==="exam2-section"?"#exam2-sections":mode==="lesson"?"#lessons":null;
 const chosen=picker?[...document.querySelectorAll(picker+" .lc:checked")].map(input=>input.value):[];
 if(picker&&!chosen.length){
  const message=$("#msg");
  message.textContent=mode==="exam2-section"?ui("Marca al menos una sección.","Select at least one section."):ui("Marca al menos una lección.","Select at least one lesson.");
  message.hidden=false;
  return;
 }
 const verbMode=VERB_MODES[mode]||null;
 const settings={
  verbMode,qlang:verbMode?"en":$("#ql").value,
  speed:Number($("#playback-speed").value)
 };
 const items=build(mode,chosen,true,Number($("#verb-count").value));
 await launchPractice(items,settings);
}
async function launchPractice(items,settings){
 stopPronunciation();
 Object.assign(S,settings,{items,i:0,log:new Map(),st:{rep:0},run:true});
 keepScreenAwake(S.items);
 try{speechSynthesis.getVoices()}catch(e){}
 setScreenHistory("#sesion");
 session();
 if(SRC&&navigator.mediaDevices?.getUserMedia&&supportsRecognitionTrack())prepareVoiceMeter();
 await beginPractice(S.qlang==="en"&&!S.verbMode?loadManifest():null);
}
function focusScreen(){
 A.focus({preventScroll:true});
 window.scrollTo(0,0);
}
function session(){
 $("#ui-language").disabled=true;
 A.innerHTML=`<section class="box session">
  <div class="session-toolbar">
   <button type="button" class="alt sm" id="session-reveal" data-action="reveal" onclick="ab(this.dataset.action)" disabled>${revealLabel()}</button>
   <button type="button" class="alt session-close" onclick="ab('end')" aria-label="${ui("Terminar sesión","End session")}" title="${ui("Terminar sesión","End session")}">×</button>
  </div>
  <div class="cnt" id="cnt"></div>
  ${S.items[0]?.kind==="exam2"?'<p class="muted" id="exam-lesson"></p>':""}
  ${S.verbMode?`<p class="verb-cue">${ui("Di","Say")} <strong lang="en">${S.verbMode.phrase}</strong> + ${ui(...S.verbMode.answerForm)}</p>`:""}
  <div id="orb" aria-hidden="true">${waveform}</div>
  <h1 class="state" role="status" id="st">${ui("Preparando la práctica","Getting ready")}</h1>
  <div class="timer" id="timer">00:00</div>
  <p class="notice warn" id="warn" role="alert"></p>
  <div class="review" id="rv" hidden></div>
  ${SRC?`<button type="button" id="start-mic" class="primary-action" hidden>${ui("Activar micrófono","Activate microphone")}</button>`:""}
  <button type="button" id="finish-answer" class="primary-action" onclick="ab('finish')" hidden>${ui("Terminé de responder","Done answering")}</button>
  <div class="row session-nav">
   <button class="alt" onclick="ab('prev')">${ui("Anterior","Previous")}</button>
   <button class="alt" onclick="ab('repeat')">${ui("Repetir","Repeat")}</button>
   <button type="button" id="session-skip" class="alt" onclick="ab('next')" disabled>${ui("Saltar","Skip")}</button>
   <button type="button" id="session-next" data-action="finish" onclick="ab(this.dataset.action)" hidden></button>
  </div>
  <div class="session-tools">
   <button class="quiet session-end" onclick="ab('end')">${ui("Terminar sesión","End session")}</button>
  </div>
 </section>`;
 focusScreen();
}
const ab=c=>{if(S.abort)S.abort(c)};
function revealLabel(){return S.qlang==="es"?ui("Ver pregunta","Show question"):ui("Ver respuesta","Show answer")}
function modelHeading(qlang){return qlang==="es"?ui("Pregunta en inglés","Question in English"):ui("Respuesta modelo","Sample answer")}
function sessionAction(selector,label,action){
 const button=$(selector);
 if(!button)return;
 button.textContent=label;
 button.dataset.action=action;
 button.disabled=false;
}
const LBL={network:()=>ui("Sin conexión con el reconocimiento","Speech recognition disconnected"),activate:()=>ui("Micrófono listo para activar","Ready to activate the microphone"),speaking:()=>ui("Escucha la pregunta","Listen to the question"),listening:()=>ui("Responde en voz alta","Answer out loud"),hearing:()=>ui("Escuchando tu respuesta","Listening to your answer"),preparing:()=>ui("Preparando la escucha","Getting ready to listen"),processing:()=>ui("Procesando respuesta","Processing your answer"),manual:()=>ui("Micrófono no disponible","Microphone unavailable"),review:()=>ui("Repaso","Review"),waiting:()=>ui("En espera","Waiting")};
function setState(n){
 const o=$("#orb"),s=$("#st");if(!o)return;
 o.className="o-"+n;
 s.textContent=S.verbMode&&n==="speaking"?ui("Escucha el verbo","Listen to the verb"):LBL[n]();
 const startButton=$("#start-mic");
 if(startButton)startButton.hidden=n!=="activate"&&n!=="network";
 const finishButton=$("#finish-answer");
 finishButton.hidden=n!=="listening"&&n!=="hearing"&&n!=="processing";
 finishButton.disabled=n==="processing";
 const revealButton=$("#session-reveal"),skipButton=$("#session-skip"),nextButton=$("#session-next");
 if(n==="processing")revealButton.disabled=true;
 if(n==="speaking"){
  revealButton.hidden=false;
  skipButton.hidden=false;
  skipButton.disabled=false;
  nextButton.hidden=true;
  sessionAction("#session-reveal",revealLabel(),"reveal");
 }
 if(n==="review"){
  revealButton.hidden=true;
  skipButton.hidden=true;
  nextButton.hidden=false;
  sessionAction("#session-next",S.i+1===S.items.length?ui("Ver resumen","See summary"):ui("Siguiente","Next"),"finish");
 }
}
const warn=t=>{const w=$("#warn");if(w)w.textContent=t};
function reviewPrompt(it,qlang){
 if(it.kind==="verb")return `<p class="go">${esc(it.n)} · ${ui("Forma base","Base form")} <span lang="en">${esc(it.base)}</span></p>`;
 return `<p class="go">${esc(it.n)} ${esc(it.es)}</p>${qlang==="en"?`<p class="en" lang="en">${esc(it.en)}</p>`:""}`;
}
const verbVocabulary=new Set(VERBOS.concat(...PAST_TABLES).flat().flatMap(verbFormWords));
const verbHomophones={
 ate:"eight",
 knew:"new",
 made:"maid",
 seen:"scene"
};
function verbRetryExample(){
 return `${S.verbMode.phrase} …`;
}
function verbFromTranscript(text){
 return text.trim().toLowerCase().replace(/[.!?,:]+$/g,"")
  .replace(/^(?:yesterday[,]?\s+i|i\s+(?:am|have|said)|i['’](?:ve|m)|he|she|it)[,:]?\s+/,"").trim();
}
function verbRecognitionNote(text,expected,alternatives){
 const heard=verbFromTranscript(text);
 const accepted=verbFormWords(expected);
 if(accepted.includes(heard))return "";
 const homophone=accepted.find(word=>verbHomophones[word]===heard);
 if(homophone)return ui(`«${heard}» y «${homophone}» suenan igual en inglés americano.`,`“${heard}” and “${homophone}” sound the same in American English.`);
 const candidates=[...new Set(alternatives.map(verbFromTranscript))]
  .filter(word=>word!==heard&&verbVocabulary.has(word));
 if(candidates.length){
  return `${ui("Otras opciones del navegador","Other possible transcriptions")} · ${candidates.map(word=>`«${word}»`).join(", ")}.`;
 }
 return ui(`Para reintentar, di tu respuesta en «${verbRetryExample()}».`,`Try again using “${verbRetryExample()}”.`);
}
function reviewAnswer(entry,qlang){
 if(entry.skipped)return ui("[saltada]","[skipped]");
 if(entry.consulted)return qlang==="es"?ui("Pregunta consultada","Question viewed"):ui("Respuesta consultada","Sample answer viewed");
 return entry.ans||(entry.it.kind==="verb"?ui("Sin transcripción","No transcript"):ui("[sin respuesta]","[no answer]"));
}
function oralModelAnswer(entry,qlang){
 return `<dd lang="en">${esc(qlang==="es"?entry.it.en:entry.model)}</dd>`;
}
function itIsQuestion(item){return item.kind!=="house"}
function showRv(e){
 const review=$("#rv");
 if(!review)return;
 const isVerb=e.it.kind==="verb";
 const words=isVerb?verbFormWords(e.model):[];
 const questionFile=!isVerb&&itIsQuestion(e.it)&&S.qlang==="es"?(globalThis.ENGLISH_AUDIO||MAN)?.["en|"+e.it.en]:null;
 const prompt=reviewPrompt(e.it,S.qlang);
 const reviewHeading=questionFile?`<div class="review-question-header">
  <div>${prompt}</div>
  <button type="button" class="alt sm" data-listen-question>${ui("Escuchar pregunta","Listen to question")}</button>
  <audio preload="none" src="${esc(questionFile)}"></audio>
 </div>`:prompt;
 const modelAnswer=isVerb?`<dd class="review-model"><span lang="en">${esc(words.join(" / "))}</span>
  <span class="review-model-actions">${words.map((word,i)=>
   `<button type="button" class="alt" data-model="${i}" aria-label="${ui("Escuchar","Listen to")} ${esc(word)}">${ui("Escuchar","Listen")}${words.length>1?` <span lang="en">${esc(word)}</span>`:""}</button>`
  ).join("")}</span>
  <audio preload="none" src="${verbAudioPath(words[0],true)}"></audio></dd>`:e.it.kind==="house"?`<dd class="review-model"><span lang="en">${esc(e.it.en)}</span>
  <button type="button" class="alt sm" data-house-audio>${ui("Escuchar","Listen")}</button>
  <audio preload="none" src="${esc(e.it.audio)}"></audio></dd>`:oralModelAnswer(e,S.qlang);
 $("#orb").hidden=true;
 $("#timer").hidden=true;
 review.innerHTML=`
  ${reviewHeading}
  <dl class="comparison"><div><dt>${ui("Tu respuesta","Your answer")}</dt><dd>${esc(reviewAnswer(e,S.qlang))}</dd></div>
   <div><dt>${e.it.kind==="house"?ui("Respuesta modelo","Sample answer"):modelHeading(S.qlang)}</dt>${modelAnswer}</div></dl>
  ${e.recognitionNote?`<p class="muted">${esc(e.recognitionNote)}</p>`:""}
  <p class="muted">${S.verbMode?ui("Tiempo para responder","Time to answer"):ui("Duración","Duration")}: ${e.secs.toFixed(1)} s</p>`;
 review.hidden=false;
 const audio=review.querySelector("audio");
 async function playReviewAudio(file,errorMessage){
  warn("");
  if(audio.getAttribute("src")!==file)audio.src=file;
  audio.currentTime=0;
  audio.playbackRate=S.speed;
  try{await audio.play()}
  catch(error){if(error.name!=="AbortError"&&audio.isConnected&&!review.hidden)warn(errorMessage)}
 }
 review.querySelector("[data-listen-question]")?.addEventListener("click",()=>{
  playReviewAudio(questionFile,ui("No se pudo reproducir la pregunta.","Could not play the question."));
 });
 review.querySelector("[data-house-audio]")?.addEventListener("click",()=>{
  playReviewAudio(e.it.audio,ui("No se pudo reproducir el audio.","Could not play the audio."));
 });
 review.querySelector(".review-model-actions")?.addEventListener("click",event=>{
  const button=event.target.closest("button[data-model]");
  if(!button)return;
  const file=verbAudioPath(words[Number(button.dataset.model)],true);
  playReviewAudio(file,ui("No se pudo reproducir la respuesta modelo.","Could not play the sample answer."));
 });
 return audio;
}
function hideRv(){const r=$("#rv");if(r)r.hidden=true;const o=$("#orb"),t=$("#timer");if(o){o.hidden=false;t.hidden=false}}
function leavePractice(){
 $("#ui-language").disabled=false;
 if(!S.run)return;
 S.run=false;
 S.abort?.("home");
 S.abort=null;
 releasePracticeResources();
}
function backHome(){
 leavePractice();
 setScreenHistory("");
 home();
 focusScreen();
}
function answers(record=true){
 leavePractice();
 stopPronunciation();
 if(record)setScreenHistory("#respuestas");
 setSectionLink(false);
 const g=Object.keys(D.lessons).map(k=>[k.startsWith("Practical")?k:"Lesson "+k,lessonQuestions(k)])
  .concat(Object.keys(D.reviews).map(t=>["Review & Check "+t,revI(t)]),EXAM2_GROUPS);
 A.innerHTML=`<section class="page-heading"><h1>${ui("Banco de respuestas","Answer bank")}</h1>
  <p>${ui("Usa estas respuestas como ejemplo y adáptalas a tu vida.","Use these sample answers and adapt them to your life.")}</p></section>
  <div class="catalog">${g.map(([t,its])=>`<section class="box"><h2>${esc(t)}</h2>`+its.map(it=>`
   <div class="item"><p class="go">${esc(it.n)} ${esc(it.en)}</p><p class="en">${esc(it.es)}</p>
    <p class="example">${esc(model(it))}</p></div>`).join("")+"</section>").join("")}</div>`;
 focusScreen();
}
const reports=new Map();
function summary(){
 $("#ui-language").disabled=false;
 releasePracticeResources();
 S.run=false;
 const entries=S.items.flatMap((_,index)=>S.log.has(index)?[S.log.get(index)]:[]);
 const answered=entries.filter(entry=>entry.counted);
 const stats={ans:answered.length,secs:answered.map(entry=>entry.secs),
  rep:S.st.rep,skip:entries.filter(entry=>entry.skipped).length};
 const report={stats,entries,verbMode:S.verbMode,qlang:S.qlang};
 const id=reports.size+1;
 reports.set(id,report);
 setScreenHistory("#resumen",true,{report:id});
 renderSummary(report);
}
function renderSummary({stats:s,entries,verbMode,qlang}){
 stopPronunciation();
 setSectionLink(Boolean(verbMode&&!verbMode.verbs));
 const av=s.secs.length?(s.secs.reduce((a,b)=>a+b,0)/s.secs.length).toFixed(1)+" s":"—";
 const stats=[[ui("Respondidas","Answered"),s.ans],[verbMode?ui("Tiempo promedio","Average response time"):ui("Duración promedio","Average duration"),av],[ui("Repetidas","Repeated"),s.rep],[ui("Saltadas","Skipped"),s.skip]];
 A.innerHTML=`<section class="page-heading"><h1>${ui("Resumen de la sesión","Session summary")}</h1></section>
  <dl class="stats">${stats.map(([label,value])=>`<div class="box"><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
  <section class="box"><h2>${verbMode?ui(...verbMode.title):ui("Repaso de preguntas","Question review")}</h2>
   ${entries.length?entries.map(e=>`<div class="item">${reviewPrompt(e.it,qlang)}
    <dl class="comparison"><div><dt>${ui("Tu respuesta","Your answer")}</dt><dd>${esc(reviewAnswer(e,qlang))}</dd></div>
     <div><dt>${modelHeading(qlang)}</dt>${e.it.kind==="verb"?`<dd lang="en">${esc(verbFormWords(e.model).join(" / "))}</dd>`:oralModelAnswer(e,qlang)}</div></dl></div>`).join(""):`<p>${ui("No hubo respuestas en esta sesión.","There were no answers in this session.")}</p>`}
  </section>`;
 focusScreen();
}

/* ---------- historial ---------- */
function setScreenHistory(hash,replace=false,state=null){
 const url=new URL(location.href);
 url.hash=hash;
 if(!replace&&url.href===location.href)return;
 if(replace)history.replaceState(state,"",url);
 else history.pushState(state,"",url);
}
function restoreScreen(){
 if(location.hash==="#curso-2-vocabulario")return showCourseVocabularyMenu();
 if(location.hash==="#vocabulario-expresiones")return showVocabularyActivity("expressions");
 if(location.hash==="#vocabulario-casa")return showVocabularyActivity("house");
 if(location.hash==="#pronunciacion")return showPronunciation(false);
 if(location.hash==="#practicar-verbos")return showVerbPractice(false);
 if(location.hash==="#respuestas")return answers(false);
 if(location.hash==="#resumen"){
  const report=reports.get(history.state?.report);
  if(report){
   leavePractice();
   return renderSummary(report);
  }
 }
 // Adelante o recargar no debe iniciar el micrófono automáticamente.
 if(location.hash==="#sesion"||location.hash==="#resumen")setScreenHistory("#practice",true);
 if(!$("#practice")||$("#verb-modes")){
  leavePractice();
  home();
 }
 if(location.hash==="#practice")$("#practice").scrollIntoView();
}
window.addEventListener("popstate",restoreScreen);

/* ---------- voz ---------- */
/* Español pregrabado en audio_chatterbox/ e inglés en audio/. Si falta un audio, usa la voz del navegador. */
let MAN=null,manifestRequest=null;
const P={stop:null};
function loadManifest(){
 if(!manifestRequest)manifestRequest=globalThis.ENGLISH_AUDIO?Promise.resolve(globalThis.ENGLISH_AUDIO):fetchManifest();
 return manifestRequest;
}
async function fetchManifest(){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const response=await fetch("audio/manifest.json",{signal:controller.signal});
  MAN=response.ok?await response.json():false;
 }catch(error){
  MAN=false;
 }finally{
  clearTimeout(timeout);
 }
 return MAN;
}
const FEM=/dalia|paulina|sabina|helena|laura|m[oó]nica|elena|lupe|salome|camila|elvira|mar[ií]a|ximena|catalina|zira|female|mujer/i;
const MAS=/jorge|ra[uú]l|pablo|diego|carlos|[aá]lvaro|alonso|juan|andr[eé]s|enrique|miguel|ricardo|jaime|david|male|hombre/i;
const gender=v=>FEM.test(v.name)?"f":MAS.test(v.name)?"m":"?";
function pickSys(lang,g){
 let vs=[];try{vs=speechSynthesis.getVoices()}catch(e){}
 const pool=vs.filter(v=>v.lang.slice(0,2)==lang);if(!pool.length)return null;
 const code=lang=="es"?"es-MX":"en-US",L=v=>v.lang.replace("_","-");
 const score=v=>{let n=0;if(/natural|online|neural/i.test(v.name))n+=100;
  if(L(v)==code)n+=40;else if(lang=="es"&&/^es-(US|419)/.test(L(v)))n+=30;else n+=5;
  const gg=gender(v);if(gg==g)n+=60;else if(gg!="?")n-=200;return n};
 return pool.slice().sort((a,b)=>score(b)-score(a))[0]}
function sysSpeak(text,lang){return new Promise(res=>{
 if(!window.speechSynthesis)return res();
 const u=new SpeechSynthesisUtterance(text);u.lang=lang=="es"?"es-MX":"en-US";u.rate=S.speed;
 const v=pickSys(lang,lang=="es"?"m":"f");if(v){u.voice=v;u.lang=v.lang}
 let done=false;const fin=r=>{if(done)return;done=true;clearTimeout(tm);S.abort=null;res(r)};
 const tm=setTimeout(()=>fin(),text.length*110/S.speed+4000);
 u.onend=()=>fin();u.onerror=()=>fin();
 S.abort=c=>{speechSynthesis.cancel();fin(c)};
 speechSynthesis.cancel();speechSynthesis.speak(u)})}
function playFile(url){return new Promise((res,rej)=>{
 const a=new Audio(url);a.playbackRate=S.speed;let done=false;
 const fin=(r,err)=>{if(done)return;done=true;P.stop=null;S.abort=null;a.onended=a.onerror=null;err?rej(err):res(r)};
 a.onended=()=>fin();a.onerror=()=>fin(undefined,new Error("audio"));
 P.stop=()=>{try{a.pause()}catch(e){}fin()};
 S.abort=c=>{try{a.pause()}catch(e){}fin(c)};
 a.play().catch(e=>fin(undefined,e))})}
async function speak(text,lang,file){
 const recordings=lang==="es"?globalThis.CHATTERBOX_AUDIO:(globalThis.ENGLISH_AUDIO||MAN);
 const f=file||recordings?.[lang+"|"+text];
 if(f){try{return await playFile(f)}catch(e){console.error("audio:",e)}}
 return sysSpeak(text,lang)}
const micErrors={
 "not-allowed":()=>ui("Permite el micrófono en la configuración de este sitio para la próxima práctica.","Allow microphone access in this site’s settings before your next session."),
 "service-not-allowed":()=>IS_SAFARI
  ?ui("Safari bloqueó el reconocimiento. Revisa que Siri esté activado y que este sitio tenga permiso para usar el micrófono.","Safari blocked speech recognition. Check that Siri is enabled and this site has microphone permission.")
  :ui("El navegador bloqueó el reconocimiento de voz.","The browser blocked speech recognition."),
 "network":()=>ui("No se pudo conectar con el reconocimiento de voz.","Could not connect to speech recognition."),
 "audio-capture":()=>ui("No se encontró un micrófono disponible.","No microphone was found."),
 "language-not-supported":()=>ui("El navegador no puede reconocer el idioma seleccionado.","The browser cannot recognize the selected language.")
};

async function keepScreenAwake(items){
 try{
  const lock=await navigator.wakeLock?.request("screen");
  if(!lock)return;
  if(isCurrentPractice(items))S.screenLock=lock;
  else await lock.release();
 }catch(e){}
}
function prepareVoiceMeter(){
 try{
  S.voiceContext=new AudioContext();
  S.voiceContext.resume().catch(()=>{});
 }catch(e){}
}
function createVoiceMeter(context,stream){
 const analyser=context.createAnalyser();
 const input=context.createMediaStreamSource(stream);
 analyser.fftSize=1024;
 input.connect(analyser);
 const samples=new Float32Array(analyser.fftSize);
 return ()=>{
  if(context.state!=="running")return null;
  analyser.getFloatTimeDomainData(samples);
  const power=samples.reduce((sum,sample)=>sum+sample*sample,0)/samples.length;
  return power>=0.000144;
 };
}
function connectVoiceMeter(stream){
 if(!S.voiceContext)return;
 try{S.voiceMeter=createVoiceMeter(S.voiceContext,stream)}catch(e){}
}
function requestMicrophone(){
 return navigator.mediaDevices.getUserMedia({audio:{
  echoCancellation:{ideal:true},noiseSuppression:{ideal:true},autoGainControl:{ideal:true}
 }});
}
function releasePracticeResources(){
 const context=S.voiceContext;
 S.voiceContext=null;
 S.voiceMeter=null;
 if(context&&context.state!=="closed")context.close().catch(()=>{});
 S.micTrack?.stop();
 S.micTrack=null;
 const lock=S.screenLock;
 S.screenLock=null;
 if(lock&&!lock.released)lock.release().catch(()=>{});
}
window.addEventListener("pagehide",leavePractice);
window.addEventListener("pageshow",event=>{
 if(event.persisted&&!S.run&&location.hash==="#sesion")restoreScreen();
});

function supportsRecognitionTrack(){
 // La presencia de SpeechRecognition no indica si acepta una pista de audio.
 const version=Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]);
 return version>=135&&!/Android|Mobile/.test(navigator.userAgent);
}

async function beginPractice(ready){
 let cancelled=false;
 S.abort=action=>{
  if(action!=="end"&&action!=="home")return;
  cancelled=true;
  S.abort=null;
  if(action==="end")summary();
 };
 S.micError="";
 S.legacyMicUsed=false;
 if(SRC&&navigator.mediaDevices?.getUserMedia&&supportsRecognitionTrack()){
  $("#st").textContent=ui("Preparando el micrófono","Setting up the microphone");
  try{
   const stream=await requestMicrophone();
   if(cancelled){
    stream.getTracks().forEach(track=>track.stop());
    return;
   }
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState!=="live"){
    stream.getTracks().forEach(input=>input.stop());
    S.micError=micErrors["audio-capture"]();
   }else{
    S.micTrack=track;
    track.enabled=false;
    connectVoiceMeter(stream);
   }
  }catch(error){
   if(cancelled)return;
   S.micError=error.name==="NotAllowedError"?micErrors["not-allowed"]():micErrors["audio-capture"]();
  }
 }
 await ready;
 if(cancelled)return;
 S.abort=null;
 await run();
}

function listen(ns=20,singleWord=false){return new Promise(res=>{
 const t0=Date.now(),track=S.micTrack,timer=$("#timer"),voiceMeter=S.voiceMeter;
 const silence=singleWord?VERB_SILENCE:SIL;
 const startButton=$("#start-mic");
 let waitingForTap=false,attemptAt=t0;
 if(timer&&timer.textContent!=="00:00")timer.textContent="00:00";
 let displayedSeconds=0;
 let alternatives=[],voiceActive=false,voiceMeasured=false,finishing=false,finalTimer,noVoiceNotice=false;
 let base="",cur="",vs=0,last=0,readyAt=0,over=false,rec=null,tm=0,manual=!SRC,retrying=false;
 setState("preparing");
 const txt=()=>(base+cur).trim();
 const stopRecognition=()=>{
  if(!rec)return;
  rec.onstart=rec.onaudiostart=rec.onspeechstart=rec.onspeechend=null;
  rec.onresult=rec.onnomatch=rec.onend=rec.onerror=null;
  try{rec.abort()}catch(e){}
  if(track)track.enabled=false;
 };
 const end=result=>{
  if(over)return;
  over=true;
  clearInterval(tm);
  clearTimeout(finalTimer);
  S.abort=null;
  stopRecognition();
  if(startButton)startButton.onclick=null;
  res(result);
 };
 const done=()=>{
  if(singleWord)return end({text:txt(),secs:vs?(last-(readyAt||t0))/1000:0,manual,alternatives});
  end({text:txt(),secs:vs?(last-vs)/1000:0,manual});
 };
 function markVoice(now){
  if(!vs){
   vs=now;
   setState("hearing");
   if(noVoiceNotice&&!retrying)warn("");
  }
  last=now;
 }
 function finishAnswer(){
  if(finishing)return;
  if(!rec||manual)return done();
  finishing=true;
  setState("processing");
  finalTimer=setTimeout(done,1200);
  try{rec.stop()}catch(e){done()}
 }
 function waitForSafariTap(message=""){
  waitingForTap=true;
  readyAt=vs=last=displayedSeconds=0;
  retrying=noVoiceNotice=false;
  timer.textContent="00:00";
  setState("activate");
  warn(message);
 }
 function waitForManualFinish(message,canRetry=false){
  manual=true;
  stopRecognition();
  if(!readyAt)readyAt=Date.now();
  setState(canRetry?"network":"manual");
  if(canRetry&&startButton){
   startButton.textContent=ui("Reintentar reconocimiento","Retry recognition");
   startButton.onclick=()=>end({cmd:"retry-listening"});
  }
  const label=revealLabel();
  sessionAction("#session-reveal",label,"finish");
  warn(`${message} ${ui(`Responde en voz alta y pulsa «${label}» para continuar.`,`Answer aloud and select “${label}” to continue.`)}`);
 }
 S.abort=action=>action==="finish"?finishAnswer():end({cmd:action});
 tm=setInterval(()=>{
  const now=Date.now();
  if(timer&&readyAt){
   const seconds=Math.floor((now-readyAt)/1000);
   if(seconds!==displayedSeconds){
    displayedSeconds=seconds;
    timer.textContent=fmt(seconds);
   }
  }
  if(finishing||waitingForTap)return;
  if(now-attemptAt>MAX*1000)return finishAnswer();
  if(manual)return;
  if(!readyAt){
   if(now-attemptAt>ns*1000)waitForManualFinish(ui("El reconocimiento de voz no se inició.","Speech recognition did not start."));
   return;
  }
  const hasSound=voiceMeter?.();
  if(hasSound===true)voiceMeasured=true;
  if(hasSound===true||((hasSound==null||!voiceMeasured)&&voiceActive))markVoice(now);
  if(vs&&now-last>=silence)return finishAnswer();
  if(!vs&&now-readyAt>=ns*1000)return finishAnswer();
  if(!vs&&!retrying&&!noVoiceNotice&&now-readyAt>=5000){
   noVoiceNotice=true;
   warn(ui("No se detecta voz. Revisa que el micrófono seleccionado esté activo y no esté silenciado.","No voice detected. Check that your microphone is on and unmuted."));
  }
 },50);

 if(S.micError)return waitForManualFinish(S.micError);
 if(!SRC)return waitForManualFinish(ui("Este navegador no tiene reconocimiento de voz.","Speech recognition is unavailable in this browser."));

 rec=new SRC();
 rec.lang="en-US";
 // Conserva el modo de frases breves cuando el navegador usa el micrófono directamente.
 rec.continuous=!singleWord||Boolean(track);
 rec.interimResults=true;
 if(singleWord)rec.maxAlternatives=5;
 rec.onaudiostart=()=>{
  if(finishing)return;
  if(!readyAt)readyAt=Date.now();
  if(!vs)setState("listening");
  if(retrying)warn(ui(`No se entendió la palabra. Dila otra vez o prueba «${verbRetryExample()}».`,`The word wasn’t recognized. Say it again or try “${verbRetryExample()}”.`));
 };
 if(IS_SAFARI)rec.onstart=()=>{if(!readyAt)rec.onaudiostart()};
 rec.onspeechstart=()=>{voiceActive=true};
 rec.onspeechend=()=>{
  voiceActive=false;
  if(!finishing&&!voiceMeasured)markVoice(Date.now());
 };
 rec.onnomatch=()=>{if(singleWord)retrying=true};
 rec.onresult=event=>{
  const results=Array.from(event.results);
  cur=results.map(result=>result[0].transcript.trim()).join(" ");
  if(!cur)return;
  if(singleWord){
   const preceding=[base.trim(),...results.slice(0,-1).map(result=>result[0].transcript.trim())].filter(Boolean);
   alternatives=Array.from(results.at(-1)).slice(1).map(answer=>answer.transcript.trim())
    .filter(Boolean).map(answer=>[...preceding,answer].join(" "));
  }
  if(retrying){
   retrying=false;
   warn("");
  }
  if(!finishing&&!voiceMeasured)markVoice(Date.now());
 };
 rec.onerror=event=>{
  if(singleWord&&event.error==="no-speech")retrying=true;
  const message=micErrors[event.error]?.();
  if(!message)return;
  if(event.error==="network"){
   if(finishing&&txt())return done();
   finishing=false;
   clearTimeout(finalTimer);
   return waitForManualFinish(message,!IS_SAFARI);
  }
  S.micError=message;
  if(finishing)return done();
  waitForManualFinish(message);
 };

 async function startRecognition(){
  try{
   if(track){
    if(track.readyState!=="live"){
     S.micError=ui("Se desconectó el micrófono.","The microphone disconnected.");
     return waitForManualFinish(S.micError);
    }
    track.enabled=true;
    rec.start(track);
    return;
   }
   // En navegadores antiguos, evita reiniciar el micrófono si eso pediría otro permiso.
   if(S.legacyMicUsed&&!IS_SAFARI){
    let permission;
    try{permission=await navigator.permissions?.query({name:"microphone"})}catch(e){}
    if(over||manual||finishing)return;
    if(permission?.state!=="granted"){
     if(singleWord&&txt())return;
     S.micError=ui("El navegador dejó de tener acceso al micrófono. Permítelo en la configuración de este sitio.","The browser lost access to the microphone. Allow access in this site’s settings.");
     return waitForManualFinish(S.micError);
    }
   }
   S.legacyMicUsed=true;
   rec.start();
  }catch(e){
   S.micError=ui("No se pudo iniciar el reconocimiento de voz.","Could not start speech recognition.");
   waitForManualFinish(S.micError);
  }
 }
 rec.onend=()=>{
  if(over||manual)return;
  voiceActive=false;
  if(finishing)return done();
  if(IS_SAFARI){
   if(txt())return done();
   return waitForSafariTap(ui("No se captó tu respuesta. Toca el botón para intentar otra vez.","No answer was captured. Tap the button to try again."));
  }
  if(retrying&&!vs)setState("preparing");
  if(cur)base+=cur+" ";
  cur="";
  startRecognition();
 };
 if(IS_SAFARI&&startButton){
  startButton.onclick=()=>{
   if(!waitingForTap||over||manual)return;
   waitingForTap=false;
   attemptAt=Date.now();
   setState("preparing");
   warn("");
   startRecognition();
  };
  return waitForSafariTap();
 }
 startRecognition();
})}

/* ---------- sesión ---------- */
function waitAfterPrompt(){
 return new Promise(resolve=>{
  const finish=action=>{
   clearTimeout(timer);
   S.abort=null;
   resolve(action);
  };
  const timer=setTimeout(finish,300);
  S.abort=finish;
 });
}
function isCurrentPractice(items){
 return S.run&&S.items===items;
}
async function run(){
 const items=S.items,examLesson=$("#exam-lesson");
 while(isCurrentPractice(items)&&S.i<items.length){
  $("#cnt").textContent=`${S.verbMode?ui("Verbo","Verb"):ui("Pregunta","Question")} ${S.i+1} ${ui("de","of")} ${S.items.length}`;
  const it=items[S.i];
  if(examLesson)examLesson.textContent=it.l;
  const r=await runItem(it,items);
  if(!isCurrentPractice(items))return;
  if(r==="end")break;
  if(r=="repeat"){S.st.rep++;continue}
  if(r=="prev"){S.i=Math.max(0,S.i-1);continue}
  if(r==="next"){
   if(!S.log.has(S.i))S.log.set(S.i,{it,ans:"",secs:0,model:model(it),skipped:true});
   S.i++;
   continue;
  }
  S.i++}
 try{speechSynthesis.cancel()}catch(e){}
 summary()}
async function answerPrompt(parts,items,isVerb=false,file){
 setState("speaking");
 for(const text of parts){
  const action=await speak(text,S.qlang,file);
  if(!isCurrentPractice(items))return;
  if(action)return {cmd:action};
 }
 const action=await waitAfterPrompt();
 if(!isCurrentPractice(items))return;
 if(action)return {cmd:action};
 let result=await listen(20,isVerb||items[S.i]?.kind==="house");
 while(result.cmd==="retry-listening"&&isCurrentPractice(items)){
  warn("");
  sessionAction("#session-reveal",revealLabel(),"reveal");
  result=await listen(20,isVerb||items[S.i]?.kind==="house");
 }
 return result;
}
async function runItem(it,items){
 const timer=$("#timer");
 if(timer)timer.textContent="00:00";
 const isVerb=it.kind==="verb";
 warn("");
 const parts=[];
 if(it.pre)parts.push(it.pre[S.qlang]);
 parts.push(isVerb?it.base:it[S.qlang]);
 if(it.kind==="expand")parts.push(EXP[S.qlang]);
 const file=isVerb?verbAudioPath(it.base):undefined;
 const r=await answerPrompt(parts,items,isVerb,file);
 if(!isCurrentPractice(items))return;
 if(r.cmd&&r.cmd!=="reveal")return r.cmd;
 let consulted=r.cmd==="reveal",text=r.text||"",secs=r.secs||0;
 if(it.kind==="expand"&&secs<MINX&&!r.manual&&!consulted){
  const r2=await answerPrompt([SHORT[S.qlang]],items);
  if(!isCurrentPractice(items))return;
  if(r2.cmd&&r2.cmd!=="reveal")return r2.cmd;
  consulted=r2.cmd==="reveal";
  text=[text,r2.text].filter(Boolean).join(" ");
  secs+=r2.secs||0;
 }
 const counted=!consulted&&Boolean(text);
 const example=it.kind==="house"?it.en:model(it);
 const recognitionNote=isVerb&&!consulted?verbRecognitionNote(text,example,r.alternatives||[]):"";
 const previous=S.log.get(S.i);
 const entry={it,ans:text,secs,model:example,recognitionNote,counted,consulted};
 S.log.set(S.i,entry);
 warn("");
 setState("review");
 const reviewAudio=showRv(entry);
 const c2=await new Promise(res=>{S.abort=k=>{S.abort=null;res(k=="finish"||k=="next"?"advance":k)}});
 reviewAudio?.pause();
 if(!isCurrentPractice(items))return;
 hideRv();
 if(c2==="repeat"){
  if(previous)S.log.set(S.i,previous);
  else S.log.delete(S.i);
 }
 return c2;
}
const languageSelect=$("#ui-language");
function setSectionLink(inVerbs){
 const link=$("#open-pronunciation");
 link.href=inVerbs?"#practice":"#pronunciacion";
 link.dataset.destination=inVerbs?"courses":"verbs";
 link.textContent=inVerbs?ui("Cursos","Courses"):ui("Verbos","Verbs");
 link.setAttribute("aria-label",inVerbs?ui("Ir a Cursos","Go to Courses"):ui("Ir a Verbos","Go to Verbs"));
}
$("#open-pronunciation").addEventListener("click",event=>{
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 if(event.currentTarget.dataset.destination==="verbs")return showPronunciation();
 leavePractice();
 setScreenHistory("#practice");
 home();
 focusScreen();
 $("#practice").scrollIntoView();
});
function updateHeaderLanguage(){
 document.documentElement.lang=uiLanguage;
 document.title=ui("Simulador de examen oral","Oral exam simulator");
 $("#brand-title").textContent=ui("Práctica oral de inglés","English speaking practice");
 setSectionLink($("#open-pronunciation").dataset.destination==="courses");
 languageSelect.setAttribute("aria-label",ui("Idioma de la interfaz","Interface language"));
 languageSelect.value=uiLanguage;
}
function refreshHomeLanguage(form){
 const generalVerbs=Boolean(form.querySelector("#verb-modes"));
 const panels=[...form.querySelectorAll(".modes")];
 const modes=panels.map(panel=>panel.dataset.selectedMode);
 const selects=[...form.querySelectorAll("select")].map(input=>[input.id,input.value]);
 const choices=new Map([...form.querySelectorAll(".lc")].map(input=>[input.value,input.checked]));
 const openGroups=[...form.querySelectorAll(".section-group")].map(group=>group.open);
 if(generalVerbs)showVerbPractice(false);
 else home();
 A.querySelectorAll(".modes").forEach((panel,index)=>{
  if(modes[index])panel.dataset.selectedMode=modes[index];
 });
 for(const [id,value] of selects)document.getElementById(id).value=value;
 A.querySelectorAll(".lc").forEach(input=>input.checked=choices.get(input.value));
 A.querySelectorAll(".section-group").forEach((group,index)=>{
  group.open=openGroups[index];
  updateSectionCount(group);
 });
 if(generalVerbs){
  const mode=[...$("#verb-modes").querySelectorAll('input[name="mode"]')].find(input=>input.value===modes[0]);
  mode?.click();
 }else $("#practice-tabs").querySelectorAll('[role="tab"]')[practiceTab].click();
}
languageSelect.addEventListener("change",()=>{
 uiLanguage=languageSelect.value==="en"?"en":"es";
 try{localStorage.setItem(languageKey,uiLanguage)}catch(e){}
 updateHeaderLanguage();
 const form=$("#practice");
 if(form)return refreshHomeLanguage(form);
 if(location.hash==="#vocabulario-expresiones")return showVocabularyActivity("expressions",false);
 if(location.hash==="#vocabulario-casa")return showVocabularyActivity("house",false);
 if($("#pronunciation-verb")){
  const selected=Number($("#pronunciation-verb [aria-pressed=true]").dataset.verb);
  const speed=Number($("#pronunciation-playback-speed").value);
  stopPronunciation();
  A.innerHTML=verbsPage(false,pronunciationPanel());
  return setupPronunciation(selected,speed);
 }
 restoreScreen();
});
updateHeaderLanguage();
restoreScreen();
