// Tutorial em passos, usado pelo painel da Direção e pela área do setor.
// Cada passo pode apontar um elemento da tela (target): ele fica destacado com um contorno
// dourado e o resto escurece, para mostrar onde está cada botão ou ícone.
// Passo: {title, text, target?: seletor ou função que devolve o elemento, before?: função
// executada antes de mostrar (ex.: trocar de aba), skipIfMissing?: pula se o elemento não existir}.
// Abre sozinho no primeiro acesso de cada navegador (options.auto=false desliga);
// devolve {open} para abrir de novo pelo botão de ajuda.
window.setupTutorial=(key,steps,button,options={})=>{
  const shade=document.createElement('div'),spot=document.createElement('div'),dialog=document.createElement('dialog');
  shade.className='tutorial-shade';shade.hidden=true;spot.className='tutorial-spot';spot.hidden=true;
  dialog.className='modal tutorial';dialog.setAttribute('aria-live','polite');
  dialog.innerHTML='<div class="modal-head"><div><span class="eyebrow" data-tutorial-count></span><h2 data-tutorial-title></h2></div><button class="close" type="button" data-tutorial-close aria-label="Fechar tutorial">×</button></div><div class="modal-content"><p data-tutorial-text></p><div class="tutorial-dots" data-tutorial-dots></div><div class="card-actions"><button class="secondary" type="button" data-tutorial-back>Voltar</button><button class="primary" type="button" data-tutorial-next>Próximo</button></div></div>';
  document.body.append(shade,spot,dialog);
  const field=name=>dialog.querySelector(`[data-tutorial-${name}]`),narrow=()=>innerWidth<=720;
  let index=0,current=null,startTab=null;
  const remember=()=>{try{localStorage.setItem(key,'1');}catch{}};
  const find=step=>{const el=typeof step.target==='function'?step.target():step.target?document.querySelector(step.target):null;return el&&el.getClientRects().length?el:null;};
  const visible=(...items)=>items.find(el=>el&&el.getClientRects().length)||null;window.tutorialVisible=visible;
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
  function place(){
    if(!dialog.open)return;
    const w=dialog.offsetWidth,h=dialog.offsetHeight,vw=innerWidth,vh=innerHeight,gap=14,pad=6;
    shade.classList.toggle('is-dim',!current);spot.hidden=!current;
    if(!current){dialog.style.left=(vw-w)/2+'px';dialog.style.top=Math.max(12,(vh-h)/2)+'px';return;}
    const r=current.getBoundingClientRect();
    Object.assign(spot.style,{top:r.top-pad+'px',left:r.left-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px'});
    if(narrow()){dialog.style.left='12px';dialog.style.top=(r.top+r.height/2>vh/2?12:vh-h-12)+'px';return;}
    let top,left=r.left;
    if(r.bottom+pad+gap+h<=vh-12)top=r.bottom+pad+gap;
    else if(r.top-pad-gap-h>=12)top=r.top-pad-gap-h;
    else{top=clamp(r.top,12,vh-h-12);left=r.right+pad+gap+w<=vw-12?r.right+pad+gap:r.left-pad-gap-w;}
    dialog.style.left=clamp(left,12,vw-w-12)+'px';dialog.style.top=clamp(top,12,vh-h-12)+'px';
  }
  function bringIntoView(){
    if(!current)return;current.scrollIntoView({block:'center',inline:'nearest'});
    if(narrow()){current.scrollIntoView({block:'start',inline:'nearest'});scrollBy(0,-110);}
  }
  function go(target,direction=1){
    let i=target;
    while(i>=0&&i<steps.length){steps[i].before?.();if(!steps[i].skipIfMissing||find(steps[i]))break;i+=direction;}
    if(i<0)i=0;if(i>=steps.length)return close();
    index=i;const step=steps[i];current=find(step);
    field('count').textContent=`Passo ${i+1} de ${steps.length}`;field('title').textContent=step.title;field('text').textContent=step.text;
    field('dots').innerHTML=steps.map((_,n)=>`<span class="${n===i?'is-active':''}"></span>`).join('');
    field('back').hidden=i===0;field('next').textContent=i===steps.length-1?'Começar a usar':'Próximo';
    bringIntoView();place();requestAnimationFrame(place);field('next').focus({preventScroll:true});
  }
  function close(){remember();dialog.close();shade.hidden=true;spot.hidden=true;current=null;if(startTab&&!startTab.classList.contains('active'))startTab.click();}
  field('back').addEventListener('click',()=>go(index-1,-1));
  field('next').addEventListener('click',()=>index===steps.length-1?close():go(index+1,1));
  field('close').addEventListener('click',close);
  document.addEventListener('keydown',event=>{if(!dialog.open)return;if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='ArrowRight')field('next').click();else if(event.key==='ArrowLeft'&&index>0)go(index-1,-1);});
  addEventListener('resize',place);addEventListener('scroll',place,true);
  const open=()=>{startTab=document.querySelector('[data-tab].active');shade.hidden=false;dialog.show();go(0);};
  button?.addEventListener('click',open);
  let seen=false;try{seen=localStorage.getItem(key)==='1';}catch{}
  if(!seen&&options.auto!==false)open();
  return{open};
};
