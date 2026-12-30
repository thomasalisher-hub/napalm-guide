(() => {
 'use strict';
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 // Light wheel easing for discrete desktop mouse steps. Leave high-resolution
 // touchpad/trackpad, touch, browser zoom, keyboard and scrollbars native.
 const finePointer=window.matchMedia('(any-pointer: fine)');
 let scrollFrame=0,scrollTarget=0,lastWritten=0,lastFrame=0,previousWheelAt=0,previousPixel=0,nativeUntil=0;
 const limitScroll=()=>Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
 const clampScroll=y=>Math.max(0,Math.min(limitScroll(),y));
 function stopWheel(){
  if(scrollFrame)cancelAnimationFrame(scrollFrame);
  scrollFrame=0;lastFrame=0;
 }
 function discreteWheel(e){
  if(e.deltaMode===1)return true; // Firefox and conventional line-based wheels.
  if(e.deltaMode!==0)return false; // Page mode remains native.
  const n=Math.abs(e.deltaY),now=performance.now();
  // Wheel notches vary with browser, OS zoom and mouse settings (e.g. 33,
  // 53, 100, 125 or 150 px). Don't require a particular multiple.
  // Continuous small/rapidly varying pixel deltas retain native trackpad momentum.
  const burst=previousWheelAt&&now-previousWheelAt<22;
  if((n<28&&n>0)||(burst&&Math.abs(n-previousPixel)>6))nativeUntil=now+180;
  previousWheelAt=now;previousPixel=n;
  return n>=28&&now>=nativeUntil;
 }
 function localScroller(e){
  return e.composedPath().some(el=>{
   if(!(el instanceof Element)||el===document.body||el===document.documentElement)return false;
   if(el.matches('input,textarea,select,[contenteditable="true"]'))return true;
   return el.scrollHeight>el.clientHeight+1&&/^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY);
  });
 }
 function wheelTick(now){
  const current=window.scrollY;
  if(Math.abs(current-lastWritten)>2){stopWheel();return}
  scrollTarget=clampScroll(scrollTarget);
  const delta=scrollTarget-current;
  const dt=lastFrame?Math.min(50,now-lastFrame):16.7;
  lastFrame=now;
  const step=Math.sign(delta)*Math.max(1,Math.abs(delta)*(1-Math.exp(-dt/105)));
  lastWritten=Math.abs(delta)<=2?scrollTarget:clampScroll(current+step);
  // Instant intermediate positions avoid the CSS anchor smooth-scrolling
  // animation competing with this short, frame-rate-independent ease.
  window.scrollTo({top:lastWritten,behavior:'instant'});
  lastWritten=window.scrollY;
  if(Math.abs(scrollTarget-lastWritten)<1.1){stopWheel();return}
  scrollFrame=requestAnimationFrame(wheelTick);
 }
 window.addEventListener('wheel',e=>{
  if(motion.matches||!finePointer.matches||e.defaultPrevented||!e.cancelable||
     e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||Math.abs(e.deltaX)>0||
     e.sourceCapabilities?.firesTouchEvents||!discreteWheel(e)||localScroller(e)){
   stopWheel();return;
  }
  const current=window.scrollY;
  const direction=Math.sign(e.deltaY);
  const amount=e.deltaMode===1?e.deltaY*40:e.deltaY;
  if(!scrollFrame||Math.sign(scrollTarget-current)!==direction)scrollTarget=current;
  scrollTarget=clampScroll(scrollTarget+amount);
  if(Math.abs(scrollTarget-current)<1){stopWheel();return}
  e.preventDefault();
  lastWritten=current;
  if(!scrollFrame)scrollFrame=requestAnimationFrame(wheelTick);
 },{passive:false});
 for(const type of ['pointerdown','touchstart','keydown','resize','blur','hashchange'])
  window.addEventListener(type,stopWheel,{passive:true});
 window.addEventListener('scroll',()=>{
  if(scrollFrame&&Math.abs(window.scrollY-lastWritten)>2)stopWheel();
 },{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWheel()});
 motion.addEventListener?.('change',stopWheel);
 finePointer.addEventListener?.('change',stopWheel);

 // Scrollspy: only the section actually crossing the reading line is selected.
 // Preserve native anchor navigation, the URL hash, and keyboard focus.
 const nav=document.querySelector('.guide-nav');
 const sections=Array.from(nav.querySelectorAll('a[href^="#"]')).map(link=>({
  link, section:document.getElementById(link.getAttribute('href').slice(1))
 })).filter(item=>item.section);
 const header=document.querySelector('.header');
 let active=null, spyFrame=0;
 function setActive(next){
  if(next===active)return;
  if(active)active.removeAttribute('aria-current');
  active=next;
  if(!active)return;
  active.setAttribute('aria-current','location');
  // A short desktop viewport may require the sticky sidebar to scroll.
  // Never scroll the page or the non-sticky mobile contents.
  if(getComputedStyle(nav).position==='sticky'&&nav.scrollHeight>nav.clientHeight+1){
   const b=active.getBoundingClientRect(),n=nav.getBoundingClientRect();
   if(b.top<n.top+4)nav.scrollTop-=n.top+4-b.top;
   else if(b.bottom>n.bottom-4)nav.scrollTop+=b.bottom-n.bottom+4;
  }
 }
 function updateActive(){
  spyFrame=0;
  const padding=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
  const margin=sections.length?(parseFloat(getComputedStyle(sections[0].section).scrollMarginTop)||0):0;
  const line=Math.min(Math.max((header?.getBoundingClientRect().bottom||0)+48,padding+margin+16,150),window.innerHeight-20);
  let next=null;
  for(const item of sections){
   if(item.section.getBoundingClientRect().top<=line)next=item.link;
   else break;
  }
  if(sections.length&&limitScroll()>0&&window.scrollY>=limitScroll()-3)next=sections.at(-1).link;
  setActive(next);
 }
 function requestActive(){
  if(!spyFrame)spyFrame=requestAnimationFrame(updateActive);
 }
 for(const type of ['scroll','resize','hashchange','pageshow','load'])
  window.addEventListener(type,requestActive,{passive:true});
 updateActive();
})();
