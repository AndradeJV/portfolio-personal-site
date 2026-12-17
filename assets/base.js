/* Comum a todas as páginas: idioma, cor da barra, filtros e a transição de pontos entre links */
(function(){
'use strict';
var raiz=document.documentElement;
var botao=document.getElementById('langToggle');
function idioma(en){
  raiz.classList.toggle('lang-en',en);raiz.lang=en?'en':'pt-BR';
  botao.textContent=en?'PT':'EN';botao.setAttribute('aria-label',en?'Ver em português':'View in English');
  try{localStorage.setItem('ja-lang',en?'en':'pt')}catch(e){}
}
var salvo=null;try{salvo=localStorage.getItem('ja-lang')}catch(e){}
idioma(salvo==='en');
botao.addEventListener('click',function(){idioma(!raiz.classList.contains('lang-en'));if(window.__medir)window.__medir()});

/* cor da barra conforme a seção que passa por baixo dela */
var secoes=[].slice.call(document.querySelectorAll('[data-barra]')),barra=document.querySelector('.barra');
function pintarBarra(){for(var i=0;i<secoes.length;i++){var r=secoes[i].getBoundingClientRect();if(r.top<=34&&r.bottom>34){barra.style.setProperty('--barra',secoes[i].dataset.barra);barra.style.backgroundColor=secoes[i].dataset.fundo||'transparent';break}}}
window.__barra=pintarBarra;
addEventListener('scroll',pintarBarra,{passive:true});pintarBarra();


/* filtros da página de projetos */
var filtros=[].slice.call(document.querySelectorAll('[data-filtro]'));
filtros.forEach(function(b){b.addEventListener('click',function(){
  filtros.forEach(function(o){o.setAttribute('aria-pressed',o===b)});
  [].forEach.call(document.querySelectorAll('[data-tipos]'),function(t){t.hidden=b.dataset.filtro!=='todos'&&t.dataset.tipos.split(' ').indexOf(b.dataset.filtro)<0});
  pintarBarra();
})});

/* ---------- transição: os pontos nascem no clique, cobrem a tela e se abrem no destino ---------- */
var CORES={projetos:'#0c1820',agente:'#dfe7ec',mcp:'#1427a6',copilot:'#c8befb',smart:'#22272b',jusdrive:'#e6bd55',qualidade:'#0b5a41',trabalho:'#ffffff',comigo:'#0c1820',sobre:'#dfe7ec',contato:'#8fb4d6',topo:'#8fb4d6'};
var parado=matchMedia('(prefers-reduced-motion:reduce)').matches,ocupado=false,pano=null;
function limpar(){raiz.classList.remove('chegando');if(pano){pano.remove();pano=null}ocupado=false}
function pontos(cor,x,y,abrindo,fim){
  var w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,2),c=w>860?46:34,dur=abrindo?560:430;
  if(!pano){pano=document.createElement('canvas');pano.className='pano';pano.setAttribute('aria-hidden','true');document.body.appendChild(pano)}
  pano.width=w*d;pano.height=h*d;var g=pano.getContext('2d');g.scale(d,d);
  var longe=Math.hypot(Math.max(x,w-x),Math.max(y,h-y)),t0=0,acabou=false;
  function termina(){if(acabou)return;acabou=true;fim()}
  function quadro(t){
    if(acabou)return;t0=t0||t;var p=Math.min(1,(t-t0)/dur);
    g.clearRect(0,0,w,h);g.fillStyle=cor;g.beginPath();
    for(var b=c/2;b<h+c;b+=c)for(var a=c/2;a<w+c;a+=c){
      var q=Math.min(1,Math.max(0,(p*1.55-Math.hypot(a-x,b-y)/longe)/.55));q=q*q*(3-2*q);
      var r=(abrindo?1-q:q)*c*.74;if(r>.3){g.moveTo(a+r,b);g.arc(a,b,r,0,6.2832)}
    }
    g.fill();
    if(p<1)requestAnimationFrame(quadro);else termina();
  }
  requestAnimationFrame(quadro);
  setTimeout(termina,dur+700); /* aba em segundo plano: nunca prende a navegação */
}
function cheio(cor){var g=pano.getContext('2d');g.setTransform(1,0,0,1,0,0);g.fillStyle=cor;g.fillRect(0,0,pano.width,pano.height)}
function daqui(u){return u.origin===location.origin&&u.pathname.replace(/\/(index\.html)?$/,'')===location.pathname.replace(/\/(index\.html)?$/,'')}
document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');
  if(!a||parado||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;
  var u=new URL(a.href,location.href);if(u.origin!==location.origin||!/^http/.test(u.protocol))return;
  var id=decodeURIComponent(u.hash.slice(1)),aqui=daqui(u),alvo=aqui&&(id?document.getElementById(id):document.body);
  if(aqui&&!alvo)return;
  e.preventDefault();if(ocupado)return;ocupado=true;
  var r=a.getBoundingClientRect(),x=e.detail?e.clientX:r.left+r.width/2,y=e.detail?e.clientY:r.top+r.height/2;
  var cor=a.dataset.cor||CORES[id]||(/projetos\/?$/.test(u.pathname)?CORES.projetos:CORES.topo);
  pontos(cor,x,y,false,function(){
    cheio(cor);
    if(!aqui){try{sessionStorage.setItem('troca',JSON.stringify({cor:cor,x:x/innerWidth,y:y/innerHeight}))}catch(f){}location.href=u.href;setTimeout(limpar,6000);return}
    scrollTo({top:id?alvo.getBoundingClientRect().top+scrollY:0,behavior:'instant'});
    if(u.href!==location.href)history.pushState(null,'',u.href);
    if(id){alvo.setAttribute('tabindex','-1');alvo.focus({preventScroll:true})}
    pintarBarra();
    setTimeout(function(){pontos(cor,x,y,true,limpar)},130);
  });
});
/* chegada vinda de outra página */
(function(){
  var v=null;try{v=JSON.parse(sessionStorage.getItem('troca'));sessionStorage.removeItem('troca')}catch(e){}
  if(!v||parado||!/^#[0-9a-f]{6}$/i.test(v.cor)){raiz.classList.remove('chegando');return}
  ocupado=true;var foi=false;
  function abre(){if(foi)return;foi=true;setTimeout(function(){
    pontos(v.cor,v.x*innerWidth,v.y*innerHeight,true,limpar);requestAnimationFrame(function(){raiz.classList.remove('chegando')})},90)}
  if(document.getElementById('pontos')&&!window.__pronto){addEventListener('cena-pronta',abre);setTimeout(abre,1200)}else abre();
})();
addEventListener('pageshow',function(e){if(e.persisted)limpar()});
})();
