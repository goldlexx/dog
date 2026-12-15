const menuButton=document.querySelector('.top__menu-toggle');
const menu=document.getElementById('topNav');
const header=document.querySelector('.top');
function closeMenu(returnFocus=false){
  if(!menuButton||!menu)return;
  menu.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded','false');
  menuButton.setAttribute('aria-label','Открыть меню');
  if(returnFocus)menuButton.focus({preventScroll:true});
}
if(menuButton&&menu){
  menuButton.addEventListener('click',()=>{
    const open=menuButton.getAttribute('aria-expanded')==='true';
    if(open){closeMenu();return;}
    menu.classList.add('is-open');
    menuButton.setAttribute('aria-expanded','true');
    menuButton.setAttribute('aria-label','Закрыть меню');
  });
  menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>closeMenu()));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&menuButton.getAttribute('aria-expanded')==='true')closeMenu(true);
  });
  document.addEventListener('click',event=>{
    if(menuButton.getAttribute('aria-expanded')==='true'&&header&&!header.contains(event.target))closeMenu();
  });
  header?.addEventListener('focusout',event=>{
    if(menuButton.getAttribute('aria-expanded')==='true'&&event.relatedTarget&&!header.contains(event.relatedTarget))closeMenu();
  });
  const desktopQuery=window.matchMedia('(min-width: 769px)');
  const resetMenu=event=>{if(event.matches)closeMenu();};
  if(typeof desktopQuery.addEventListener==='function')desktopQuery.addEventListener('change',resetMenu);
  else if(typeof desktopQuery.addListener==='function')desktopQuery.addListener(resetMenu);
}
const gallery=document.getElementById('gallery');
const carousel=gallery?.querySelector('[data-car]');
const carouselToggle=document.getElementById('carouselToggle');
if(carousel&&carouselToggle){
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused=reducedMotion;
  let timer=null;
  function slideStep(){
    const slide=carousel.querySelector('.car__slide');
    return slide?slide.getBoundingClientRect().width+(parseFloat(getComputedStyle(carousel).columnGap)||16):0;
  }
  function updateToggle(){
    carouselToggle.setAttribute('aria-pressed',String(paused));
    carouselToggle.setAttribute('aria-label',paused?'Продолжить автопрокрутку':'Пауза автопрокрутки');
    carouselToggle.textContent=paused?'Продолжить':'Пауза';
  }
  function stopTimer(){if(timer!==null){window.clearInterval(timer);timer=null;}}
  function nextSlide(){
    const max=carousel.scrollWidth-carousel.clientWidth;
    if(max<=0)return;
    const behavior=reducedMotion?'auto':'smooth';
    if(carousel.scrollLeft>=max-4)carousel.scrollTo({left:0,behavior});
    else carousel.scrollBy({left:slideStep(),behavior});
  }
  function startTimer(){
    if(paused||reducedMotion||document.hidden||timer!==null)return;
    timer=window.setInterval(nextSlide,3500);
  }
  function pauseForInteraction(event){
    if(event.target===carouselToggle||carouselToggle.contains(event.target))return;
    paused=true;stopTimer();updateToggle();
  }
  carouselToggle.hidden=reducedMotion;
  updateToggle();startTimer();
  carouselToggle.addEventListener('click',()=>{
    paused=!paused;
    if(paused)stopTimer();else startTimer();
    updateToggle();
  });
  gallery.addEventListener('pointerdown',pauseForInteraction,{passive:true});
  gallery.addEventListener('wheel',pauseForInteraction,{passive:true});
  gallery.addEventListener('touchstart',pauseForInteraction,{passive:true});
  gallery.addEventListener('focusin',pauseForInteraction);
  document.querySelectorAll('.car__btn[data-dir]').forEach(button=>{
    button.addEventListener('click',()=>carousel.scrollBy({
      left:slideStep()*Number(button.dataset.dir),
      behavior:reducedMotion?'auto':'smooth'
    }));
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopTimer();else startTimer();
  });
}
const toTop=document.getElementById('toTop');
const mainContent=document.getElementById('main-content');
if(toTop){
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobileViewport=window.matchMedia('(max-width: 768px), (max-width: 1024px) and (pointer: coarse)');
  function updateToTop(){
    const visible=!mobileViewport.matches&&window.scrollY>800;
    toTop.classList.toggle('is-visible',visible);
    toTop.tabIndex=visible?0:-1;
    toTop.setAttribute('aria-hidden',String(!visible));
    if(!visible&&document.activeElement===toTop&&mainContent)mainContent.focus({preventScroll:true});
  }
  window.addEventListener('scroll',updateToTop,{passive:true});
  if(typeof mobileViewport.addEventListener==='function')mobileViewport.addEventListener('change',updateToTop);
  else if(typeof mobileViewport.addListener==='function')mobileViewport.addListener(updateToTop);
  updateToTop();
  toTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:reducedMotion?'auto':'smooth'}));
}

const reviewsMore = document.getElementById('reviewsMore');
if (reviewsMore) {
  reviewsMore.addEventListener('click', () => {
    const extraReviews = document.querySelectorAll('.review--extra');
    const open = extraReviews.length > 0 && !document.querySelector('.review--extra.is-open');
    extraReviews.forEach((review) => review.classList.toggle('is-open', open));
    reviewsMore.textContent = open ? 'Свернуть отзывы' : 'Показать все отзывы';
    reviewsMore.setAttribute('aria-expanded', String(open));
    if (!open) {
      const rect = reviewsMore.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        reviewsMore.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
    }
  });
}
