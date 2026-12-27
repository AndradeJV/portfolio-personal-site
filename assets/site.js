(function(){
'use strict';
var raiz=document.documentElement,pintarBarra=window.__barra||function(){};
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var tela=document.getElementById('pontos');
var gl=tela.getContext('webgl',{antialias:false,alpha:true,premultipliedAlpha:true});
if(!gl)return;

var N=14000,semente=7;
function acaso(){semente=(semente*16807)%2147483647;return semente/2147483647}
var ordem=[];for(var i=0;i<N;i++)ordem.push(i);
for(i=N-1;i>0;i--){var j=acaso()*(i+1)|0,x=ordem[i];ordem[i]=ordem[j];ordem[j]=x}
var sorte=new Float32Array(N);for(i=0;i<N;i++)sorte[i]=acaso();

function hex(h){return[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]}
/* 8 números por ponto: x y z tamanho r g b a. Unidade 1 = meia altura da figura */
function forma(f){var d=new Float32Array(N*8);for(var i=0;i<N;i++){var p=f(i),o=ordem[i]*8;for(var k=0;k<8;k++)d[o+k]=p[k]}return d}

/* desenha em 2D e transforma cada célula pintada em um ponto */
function desenho(W,H,pinta,fator){
  var c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d',{willReadFrequently:true});
  g.lineCap=g.lineJoin='round';pinta(g);
  var q=g.getImageData(0,0,W,H).data,area=0;for(var i=3;i<q.length;i+=16)if(q[i]>110)area+=4;
  var passo=Math.max(1.2,Math.sqrt(area/N)),pts;
  do{pts=[];for(var y=passo/2;y<H;y+=passo)for(var x=passo/2;x<W;x+=passo){var o=((y|0)*W+(x|0))*4;if(q[o+3]>110)pts.push([x,y,q[o]/255,q[o+1]/255,q[o+2]/255])}passo*=1.015}while(pts.length>N);
  passo/=1.015;var t=passo*(fator||.86)/(H/2),n=pts.length;
  return forma(function(i){var p=pts[i%n],rep=i>=n;return[(p[0]-W/2)/(H/2),(H/2-p[1])/(H/2),0,t,p[2],p[3],p[4],rep?0:1]});
}
function caixa(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}

var TINTA='#0c1820',FALHA='#d1202c',PASSA='#0a7a4a',CINZA='#8598a5';

/* 1. agente: o mapa de serviços */
var nos=[[110,300],[330,300],[560,140],[560,300],[560,460],[800,220],[800,400],[1040,300]];
var fios=[[0,1],[1,2],[1,3],[1,4],[2,5],[3,5],[3,6],[4,6],[5,7],[6,7]];
function mapa(estado){return desenho(1150,600,function(g){
  fios.forEach(function(f){
    var rota=(f[0]===0&&f[1]===1)||(f[0]===1&&f[1]===3)||(f[0]===3&&f[1]===6);
    g.strokeStyle=estado===3?PASSA:(estado>0&&rota?FALHA:CINZA);g.lineWidth=estado>0&&estado<3&&rota?15:9;
    g.beginPath();g.moveTo(nos[f[0]][0],nos[f[0]][1]);g.lineTo(nos[f[1]][0],nos[f[1]][1]);g.stroke()});
  nos.forEach(function(n,i){
    var ruim=estado===0?i===0:estado===3?false:(estado===1?(i===0||i===1||i===3||i===6):i===6);
    g.fillStyle=estado===3?PASSA:ruim?FALHA:TINTA;g.beginPath();g.arc(n[0],n[1],ruim?56:40,0,7);g.fill()});
  if(estado===2){g.strokeStyle=TINTA;g.lineWidth=13;var a=nos[6][0],b=nos[6][1],r=100;
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(s){g.beginPath();g.moveTo(a+s[0]*r,b+s[1]*r*.45);g.lineTo(a+s[0]*r,b+s[1]*r);g.lineTo(a+s[0]*r*.45,b+s[1]*r);g.stroke()})}
})}

/* 2. MCP: o painel antigo e as 47 ferramentas */
function painelAntigo(){return desenho(1000,640,function(g){
  g.strokeStyle='#fff';g.fillStyle='#fff';g.lineWidth=8;
  caixa(g,12,12,976,616,26);g.stroke();g.fillRect(12,84,976,7);
  [40,74,108].forEach(function(x){g.beginPath();g.arc(x,48,10,0,7);g.fill()});
  [.45,.7,.35,.9,.6,.8,.5].forEach(function(v,i){g.fillRect(60+i*58,330-v*200,36,v*200)});
  g.lineWidth=10;g.beginPath();[[540,290],[610,220],[680,260],[760,160],[840,200],[940,130]].forEach(function(p,i){i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.stroke();
  g.lineWidth=34;g.beginPath();g.arc(180,480,84,-1.5,3.1);g.stroke();g.globalAlpha=.45;g.beginPath();g.arc(180,480,84,3.4,4.5);g.stroke();g.globalAlpha=1;
  for(var r=0;r<5;r++){g.fillRect(360,390+r*44,300-r%3*60,14);g.fillRect(720,390+r*44,210-(r+1)%3*40,14)}
})}
function esfera(tri){return forma(function(i){
  var t=i%47,y=1-2*(t+.5)/47,r=Math.sqrt(1-y*y),a=t*2.399963,u=acaso()*2-1,b=acaso()*6.2832,q=Math.sqrt(1-u*u),R=.088;
  var c=tri&&t%3===0?[1,.82,.36]:[1,1,1];
  return[r*Math.cos(a)+R*q*Math.cos(b),y+R*u,r*Math.sin(a)+R*q*Math.sin(b),.017,c[0],c[1],c[2],.95]})}

/* 3. Quality Copilot: o mesmo requisito, quatro leituras */
var linhas=[.82,.95,.7,.9,.5,.86,.94,.64,.9,.75,.4],lupas=[[330,250],[560,390],[330,540],[570,640]];
function leitura(k){return desenho(900,900,function(g){
  g.strokeStyle='#4a3f86';g.fillStyle='#4a3f86';g.lineWidth=9;caixa(g,170,40,560,820,30);g.stroke();
  function texto(cor,alt){g.fillStyle=cor;linhas.forEach(function(v,i){g.fillRect(230,118+i*64,v*440,alt)})}
  g.globalAlpha=1;texto('#6f64ad',13);
  var p=lupas[k],R=160;g.save();g.beginPath();g.arc(p[0],p[1],R,0,7);g.clip();g.clearRect(0,0,900,900);texto('#2c0f8f',34);g.restore();
  g.strokeStyle='#2c0f8f';g.lineWidth=24;g.beginPath();g.arc(p[0],p[1],R,0,7);g.stroke();
  g.lineWidth=40;g.beginPath();g.moveTo(p[0]+128,p[1]+128);g.lineTo(p[0]+205,p[1]+205);g.stroke();
})}

/* 4. loja de carros */
function carro(g,x,y,s,cor){g.save();g.translate(x,y);g.scale(s,s);
  g.fillStyle=cor;g.beginPath();g.moveTo(20,205);g.quadraticCurveTo(14,150,60,138);g.lineTo(190,118);g.quadraticCurveTo(270,42,350,34);g.lineTo(520,34);g.quadraticCurveTo(600,40,668,112);g.lineTo(770,126);g.quadraticCurveTo(812,136,812,186);g.lineTo(808,222);g.quadraticCurveTo(806,236,790,236);g.lineTo(44,236);g.quadraticCurveTo(22,234,20,205);g.fill();
  g.globalCompositeOperation='destination-out';
  g.beginPath();g.moveTo(236,116);g.quadraticCurveTo(300,62,352,58);g.lineTo(424,58);g.lineTo(424,116);g.closePath();g.fill();
  g.beginPath();g.moveTo(446,116);g.lineTo(446,58);g.lineTo(518,58);g.quadraticCurveTo(570,64,622,116);g.closePath();g.fill();
  [196,636].forEach(function(a){g.beginPath();g.arc(a,232,74,0,7);g.fill()});
  g.globalCompositeOperation='source-over';g.strokeStyle='#fff';g.lineWidth=21;
  [196,636].forEach(function(a){g.beginPath();g.arc(a,232,49,0,7);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(a,232,17,0,7);g.fill()});
  g.restore()}
function umCarro(){return desenho(1100,460,function(g){carro(g,20,10,1.28,'#ff4b50')})}
function patio(){return desenho(1200,900,function(g){for(var l=0;l<5;l++)for(var c=0;c<4;c++)carro(g,12+c*300,10+l*180,.33,(l*4+c)%5===2?'#ff4b50':'#c9d1d6')})}
function balao(){return desenho(900,620,function(g){g.fillStyle='#4ade6b';caixa(g,60,30,780,430,90);g.fill();g.beginPath();g.moveTo(180,430);g.lineTo(150,590);g.lineTo(330,440);g.fill();
  g.globalCompositeOperation='destination-out';g.strokeStyle='#000';g.lineWidth=46;g.beginPath();g.moveTo(310,255);g.lineTo(415,355);g.lineTo(610,145);g.stroke()})}

/* 5. JusDrive: papéis soltos, um processo, um QR Code que funciona */
function folha(g,x,y,a,s){g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);g.strokeStyle=g.fillStyle='#14284b';g.lineWidth=9;caixa(g,-70,-92,140,184,12);g.stroke();[-50,-18,14,46].forEach(function(b,i){g.fillRect(-44,b,[88,70,88,48][i],11)});g.restore()}
function soltas(){return desenho(1100,960,function(g){[[130,150,-.4],[390,120,.22],[650,170,-.15],[930,130,.5],[210,440,.3],[500,420,-.5],[780,450,.12],[990,430,-.3],[120,760,.16],[400,740,.42],[690,780,-.28],[950,770,.2]].forEach(function(f){folha(g,f[0],f[1],f[2],1.05)})})}
function pasta(){return desenho(1000,900,function(g){g.fillStyle='#14284b';g.beginPath();g.moveTo(60,170);g.lineTo(60,130);g.quadraticCurveTo(60,90,100,90);g.lineTo(370,90);g.lineTo(440,170);g.fill();caixa(g,60,150,880,660,44);g.fill()},.8)}
var QR='1111111011010110001111111/1000001011010010001000001/1011101011111110001011101/1011101001101101101011101/1011101011010110001011101/1000001000101110001000001/1111111010101010101111111/0000000001001100100000000/1001111111011011110010111/0001100011010111010111110/1011111110001001001001001/1110010000010011001011111/1010111011011011001100001/1110100000100011110010010/1100011001111011001011111/1000110000010010110101101/1001011110100100111110110/0000000010011000100010110/1111111011010010101010001/1000001010001111100010010/1011101011001011111110011/1011101011000000011000011/1011101001001111010011111/1000001001100001001110111/1111111011101110111001001'.split('/');
function qr(){var n=QR.length,d=[];QR.forEach(function(l,y){for(var x=0;x<n;x++)if(l[x]==='1')d.push([x,y])});
  var lado=Math.floor(Math.sqrt(N/d.length)),usa=d.length*lado*lado,m=2/n;
  return forma(function(i){var k=i%usa,c=d[k/(lado*lado)|0],s=k%(lado*lado),a=(s%lado+.5)/lado,b=((s/lado|0)+.5)/lado;
    return[-1+(c[0]+a)*m,1-(c[1]+b)*m,0,m/lado*1.28,.05,.11,.22,i<usa?1:0]})}

/* 6. frota: veículos sem paradeiro, a frota ao vivo, o trajeto do dia */
var VEIC=[[214,130,'#dc2626'],[560,280,'#ea580c'],[904,130,'#ca8a04'],[388,430,'#7c3aed'],[732,580,'#1e3a8a'],[214,580,'#dc2626'],[904,430,'#2563eb'],[560,700,'#65a30d']];
function ruas(g,cor){g.strokeStyle=cor;g.lineWidth=12;
  [214,388,560,732,904].forEach(function(x){g.beginPath();g.moveTo(x,40);g.lineTo(x,760);g.stroke()});
  [130,280,430,580,700].forEach(function(y){g.beginPath();g.moveTo(60,y);g.lineTo(1040,y);g.stroke()});
  g.lineWidth=22;g.beginPath();g.moveTo(80,740);g.lineTo(1020,70);g.stroke()}
function frota(fase){return desenho(1100,800,function(g){
  ruas(g,fase===2?'#ddd5c6':'#cbc2b1');
  if(fase===2){
    var rota=[[214,580],[214,430],[388,430],[388,280],[560,280],[732,280],[732,130],[904,130],[904,430],[732,430],[732,580],[560,580],[560,700]];
    g.strokeStyle='#e4572e';g.lineWidth=20;g.beginPath();rota.forEach(function(p,i){i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.stroke();
    [[388,280],[732,130],[904,430],[560,580]].forEach(function(p){g.fillStyle='#d97706';g.beginPath();g.arc(p[0],p[1],38,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(p[0],p[1],15,0,7);g.fill()});
    g.fillStyle='#16a34a';g.beginPath();g.arc(214,580,30,0,7);g.fill();
    g.fillStyle='#dc2626';g.beginPath();g.arc(560,700,46,0,7);g.fill();return}
  VEIC.forEach(function(v,i){
    var cinza=fase===0,semSinal=fase===1&&i===4;
    g.fillStyle=cinza?'#5f584b':semSinal?'#9a9384':v[2];g.beginPath();g.arc(v[0],v[1],cinza?32:42,0,7);g.fill();
    if(semSinal){g.strokeStyle='#d1202c';g.lineWidth=14;g.beginPath();g.arc(v[0],v[1],60,0,7);g.stroke()}
    else if(!cinza){g.fillStyle='#fff';g.beginPath();g.arc(v[0],v[1],14,0,7);g.fill()}})
})}

/* 7. triagem: a urgência no meio da fila, a urgência no topo, o histórico */
function triagem(fase){return desenho(1100,800,function(g){
  var CLARO='#e9b8ae',ALERTA='#ffd166',OK='#7fe0b0';
  function bola(x,y,r,cor){g.fillStyle=cor;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  function barra(x,y,w,h,cor){g.fillStyle=cor;caixa(g,x,y,w,h,Math.min(w,h)/2);g.fill()}
  if(fase===2){
    barra(168,60,24,440,CLARO);
    [60,200,340,480].forEach(function(y,i){bola(180,y+12,50,i===3?OK:i===0?ALERTA:CLARO);
      barra(290,y-20,[640,520,700,430][i],26,CLARO);barra(290,y+24,[380,600,290,520][i],26,CLARO)});
    g.strokeStyle='#14523a';g.lineWidth=15;g.beginPath();g.moveTo(156,494);g.lineTo(172,512);g.lineTo(206,472);g.stroke();return}
  if(fase===1){
    barra(60,50,980,190,ALERTA);g.globalCompositeOperation='destination-out';
    barra(152,88,30,76,'#000');bola(167,192,18,'#000');barra(260,96,560,34,'#000');barra(260,164,380,34,'#000');
    g.globalCompositeOperation='source-over';
    [330,440,550,660].forEach(function(y,i){bola(130,y+28,30,CLARO);barra(200,y,[700,560,780,620][i],56,CLARO)});return}
  [50,154,258,362,466,570,674].forEach(function(y,i){var cor=i===5?ALERTA:CLARO;bola(130,y+32,32,cor);barra(200,y+4,[640,800,520,740,600,690,560][i],56,cor)});
})}

/* 8. asher: números espalhados, tudo numa tela, o PDF conferido */
function asher(fase){return desenho(1100,800,function(g){
  var CLARO='#d3bfe6',OURO='#ffcf6b',OK='#7fe0b0';
  function barra(x,y,w,h,cor){g.fillStyle=cor;caixa(g,x,y,w,h,Math.min(w,h)/2);g.fill()}
  function moeda(x,y,r){g.strokeStyle=OURO;g.lineWidth=r*.34;g.beginPath();g.arc(x,y,r,0,7);g.stroke()}
  function papel(x,y,a){g.save();g.translate(x,y);g.rotate(a);g.strokeStyle=CLARO;g.lineWidth=12;caixa(g,-75,-98,150,196,14);g.stroke();[-52,-14,24].forEach(function(b,i){barra(-46,b,[92,70,54][i],16,CLARO)});g.restore()}
  if(fase===2){
    g.strokeStyle=CLARO;g.lineWidth=20;caixa(g,270,30,500,740,40);g.stroke();
    [120,200,280,440,520].forEach(function(y,i){barra(340,y,[190,220,210,360,260][i],30,CLARO)});barra(340,348,300,52,OURO);
    g.globalCompositeOperation='destination-out';g.beginPath();g.arc(770,170,150,0,7);g.fill();g.globalCompositeOperation='source-over';
    g.fillStyle=OK;g.beginPath();g.arc(770,170,122,0,7);g.fill();
    g.strokeStyle='#14523a';g.lineWidth=28;g.beginPath();g.moveTo(712,174);g.lineTo(754,216);g.lineTo(830,130);g.stroke();return}
  if(fase===1){
    [180,250,215,330,300,420,520].forEach(function(h,i){g.fillStyle=i===6?OURO:CLARO;caixa(g,104+i*133,720-h,92,h,18);g.fill()});
    g.strokeStyle='#fff';g.lineWidth=18;g.beginPath();[[150,440],[283,370],[416,405],[549,285],[682,315],[815,190],[948,80]].forEach(function(p,i){i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])});g.stroke();return}
  papel(170,170,-.3);papel(880,190,.25);papel(480,640,.14);
  moeda(520,150,70);moeda(200,560,86);moeda(900,600,74);
  [[380,430,110],[440,350,170],[500,390,130],[560,300,220],[620,340,180]].forEach(function(b){barra(b[0]+40,b[1]-20,36,b[2]*.9,CLARO)});
})}

/* 9. qualidade: 100 falhas, 60 caem, 40 ficam e viram 40 times */
var lugar=[];for(i=0;i<100;i++)lugar.push(i);for(i=99;i>0;i--){j=acaso()*(i+1)|0;x=lugar[i];lugar[i]=lugar[j];lugar[j]=x}
function disco(R){var a=acaso()*6.2832,r=Math.sqrt(acaso())*R;return[r*Math.cos(a),r*Math.sin(a)]}
function cem(fase){return forma(function(i){var b=i%100,l=lugar[b],q=disco(.076),gx=-.9+(l%10)*.2,gy=.9-(l/10|0)*.2;
  if(fase===0||b<40&&fase===1)return[gx+q[0],gy+q[1],0,.019,1,.8,.7,1];
  if(fase===1)return[gx+q[0]*1.6,gy-3.2-acaso(),0,.019,1,.5,.42,0];
  if(b<40){q=disco(.1);return[-1.12+(b%8)*.32+q[0],.64-(b/8|0)*.32+q[1],0,.023,1,1,1,1]}
  return[acaso()*3-1.5,-3,0,.01,1,1,1,0]})}

/* abertura: um globo inteiro com um ponto fraco em vermelho */
function globo(){var A=2.399963,c=[-.74,.3,.6],t=hex(TINTA),f=hex('#d1202c');return forma(function(i){
  var y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*A,x=r*Math.cos(a),z=r*Math.sin(a);
  var d=Math.sqrt((x-c[0])*(x-c[0])+(y-c[1])*(y-c[1])+(z-c[2])*(z-c[2])),k=d+.07*Math.sin(x*13+y*9)+.05*Math.sin(y*21-z*11);
  var ruim=k<.4,q=ruim?f:t,o=ruim?1+.05*(acaso()+.4):1;
  return[x*o,y*o,z*o,ruim?.0165:.0085+.0045*Math.sin(x*5+Math.sin(y*6)*1.4+z*3),q[0],q[1],q[2],1]})}
function campo(cor,alfa){var c=hex(cor);return forma(function(){return[(acaso()*2-1)*2.4,(acaso()*2-1)*1.5,acaso()*2-1,.004+acaso()*.005,c[0],c[1],c[2],alfa*(.3+.7*acaso())]})}

/* lugar de cada figura: centro x, centro y, escala, giro */
function largo(){return innerWidth>860}
var LUGAR={
  globo:function(w,h){return largo()?[w*.745,h*.52,Math.min(h*.39,w*.215),1]:[w*.5,h*(H<700?.27:.275),Math.min(h*(H<700?.155:.175),w*.4),1]},
  campo:function(w,h){return[w*.5,h*.5,Math.max(w*.42,h*.6),0]},
  alto:function(w,h){return largo()?[w*.725,h*.36,Math.min(h*.24,w*.125),0]:[w*.5,h*.2,Math.min(h*.1,w*.235),0]},
  esfera:function(w,h){return largo()?[w*.725,h*.385,Math.min(h*.265,w*.18),1]:[w*.5,h*.2,Math.min(h*.115,w*.3),1]},
  meio:function(w,h){return largo()?[w*.725,h*.5,Math.min(h*.36,w*.2),0]:[w*.5,h*.28,Math.min(h*.18,w*.4),0]},
  leitura:function(w,h){return largo()?[w*.725,h*.385,Math.min(h*.3,w*.2),0]:[w*.5,h*.2,Math.min(h*.12,w*.3),0]},
  painel:function(w,h){return largo()?[w*.725,h*.5,Math.min(h*.34,w*.145),0]:[w*.5,h*.2,Math.min(h*.11,w*.27),0]},
  times:function(w,h){return largo()?[w*.725,h*.5,Math.min(h*.34,w*.145),0]:[w*.5,h*.28,Math.min(h*.18,w*.36),0]},
  balao:function(w,h){return largo()?[w*.725,h*.36,Math.min(h*.24,w*.125),0]:[w*.5,h*.2,Math.min(h*.1,w*.235),0]},
  carro:function(w,h){return largo()?[w*.72,h*.5,Math.min(h*.2,w*.105),0]:[w*.5,h*.29,Math.min(h*.12,w*.19),0]},
  patio:function(w,h){return largo()?[w*.725,h*.5,Math.min(h*.42,w*.172),0]:[w*.5,h*.28,Math.min(h*.19,w*.34),0]}
};
var QUADROS={
  globo:[globo,'globo'],campo:[function(){return campo('#8fb4d6',largo()?.4:.22)},'campo'],
  mapa0:[function(){return mapa(0)},'alto'],mapa1:[function(){return mapa(1)},'alto'],mapa2:[function(){return mapa(2)},'alto'],mapa3:[function(){return mapa(3)},'alto'],
  painel:[painelAntigo,'painel'],esfera:[function(){return esfera(0)},'esfera'],esfera3:[function(){return esfera(1)},'esfera'],
  ler0:[function(){return leitura(0)},'leitura'],ler1:[function(){return leitura(1)},'leitura'],ler2:[function(){return leitura(2)},'leitura'],ler3:[function(){return leitura(3)},'leitura'],
  carro:[umCarro,'carro'],patio:[patio,'patio'],balao:[balao,'balao'],
  soltas:[soltas,'meio'],pasta:[pasta,'meio'],qr:[qr,'meio'],
  frota0:[function(){return frota(0)},'meio'],frota1:[function(){return frota(1)},'meio'],frota2:[function(){return frota(2)},'meio'],
  triagem0:[function(){return triagem(0)},'meio'],triagem1:[function(){return triagem(1)},'meio'],triagem2:[function(){return triagem(2)},'meio'],
  asher0:[function(){return asher(0)},'meio'],asher1:[function(){return asher(1)},'meio'],asher2:[function(){return asher(2)},'meio'],
  cem:[function(){return cem(0)},'meio'],quarenta:[function(){return cem(1)},'meio'],times:[function(){return cem(2)},'times'],
  fim:[function(){return campo('#ffffff',.5)},'campo']
};

/* celular: meia largura e meia altura de cada figura, para caber no espaço livre acima do texto */
var MEDIDA={globo:[1.2,1.12],mapa0:[1.8,.82],mapa1:[1.8,.82],mapa2:[1.8,.82],mapa3:[1.8,.82],painel:[1.56,1],esfera:[1.24,1.2],esfera3:[1.24,1.2],ler0:[.7,.95],ler1:[.7,.95],ler2:[.7,.95],ler3:[.7,.95],carro:[2.36,.9],patio:[1.34,1],balao:[1.3,1],soltas:[1.15,1],pasta:[1.02,1],qr:[1,1],frota0:[1.38,1],frota1:[1.38,1],frota2:[1.38,1],triagem0:[1.38,1],triagem1:[1.38,1],triagem2:[1.38,1],asher0:[1.38,1],asher1:[1.38,1],asher2:[1.38,1],cem:[1,1],quarenta:[1,1],times:[1.26,.78]};
function encaixe(k){
  if(largo()||!k.vao)return LUGAR[QUADROS[k.n][1]](W,H);
  var e=MEDIDA[k.n],v=k.vao,base=LUGAR[QUADROS[k.n][1]](W,H);
  return[W/2,k.el.getBoundingClientRect().top+(v[0]+v[1])/2,Math.max(10,Math.min((W-2*k.margem)/2/e[0],(v[1]-v[0])/2/e[1])),base[3]];
}

/* ---------- WebGL ---------- */
function sombra(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o}
var prog=gl.createProgram();
try{
gl.attachShader(prog,sombra(gl.VERTEX_SHADER,
'attribute vec4 aP,aC,bP,bC;attribute float r;uniform float m,t,dpr,giro,solta,apaga;uniform vec2 tela,olho;uniform vec4 aT,bT;varying vec4 c;varying float q;'+
'vec3 gira(vec3 p,float s){float a=giro*s+olho.x*.22*(1.-s*.4),b=olho.y*.12;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.yz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.yz;return p;}'+
'void main(){float k=smoothstep(r*.38,.62+r*.38,m);vec3 A=gira(aP.xyz,aT.w),B=gira(bP.xyz,bT.w);'+
'float pa=1./(1.-A.z*.22),pb=1./(1.-B.z*.22);vec2 a=aT.xy+vec2(A.x,-A.y)*aT.z*pa,b=bT.xy+vec2(B.x,-B.y)*bT.z*pb;'+
'float v=k*(1.-k)*4.,g=r*43.;vec2 p=mix(a,b,k)+vec2(sin(g+t*.6+a.y*.006),cos(g*1.7+t*.5+a.x*.006))*v*solta*min(tela.x,tela.y)*(.05+.09*r);'+
'gl_Position=vec4(p.x/tela.x*2.-1.,1.-p.y/tela.y*2.,0.,1.);'+
'q=max(1.,mix(aP.w*aT.z*pa,bP.w*bT.z*pb,k)*dpr);gl_PointSize=q+2.;'+
'vec4 ca=aC,cb=bC;ca.a*=mix(1.,smoothstep(-1.3,.7,A.z),aT.w);cb.a*=mix(1.,smoothstep(-1.3,.7,B.z),bT.w);c=mix(ca,cb,k);c.a*=1.-apaga*smoothstep(0.,.3,v);}'));
gl.attachShader(prog,sombra(gl.FRAGMENT_SHADER,'precision mediump float;varying vec4 c;varying float q;void main(){float d=length(gl_PointCoord-.5)*(q+2.);float a=c.a*clamp(q*.5-d+.5,0.,1.);if(a<.01)discard;gl_FragColor=vec4(c.rgb*a,a);}'));
gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw 0;
}catch(e){return}
gl.useProgram(prog);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
var A={},U={};['aP','aC','bP','bC','r'].forEach(function(n){A[n]=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(A[n])});
['m','t','dpr','giro','solta','apaga','tela','olho','aT','bT'].forEach(function(n){U[n]=gl.getUniformLocation(prog,n)});
var bs=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bs);gl.bufferData(gl.ARRAY_BUFFER,sorte,gl.STATIC_DRAW);gl.vertexAttribPointer(A.r,1,gl.FLOAT,false,0,0);
var guarda={};
function quadro(n){if(!guarda[n]){var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,QUADROS[n][0](),gl.STATIC_DRAW);guarda[n]=b}return guarda[n]}

/* ---------- rolagem ---------- */
var marcos=[],cenas=[],W,H,dpr,limite;
function medir(){
  W=innerWidth;H=largo()?innerHeight:tela.offsetHeight||innerHeight;dpr=2;tela.width=W*dpr;tela.height=H*dpr;gl.viewport(0,0,tela.width,tela.height);
  marcos=[];cenas=[];
  [].forEach.call(document.querySelectorAll('[data-quadro],.cena'),function(e){
    var r=e.getBoundingClientRect(),topo=r.top+scrollY;
    if(e.classList.contains('cena')){
      var pino=e.querySelector('.pino'),copia=e.querySelector('.copia'),ns=[].slice.call(e.querySelectorAll('.painel')),margem=parseFloat(getComputedStyle(pino).paddingLeft)||20;
      var ps=[].slice.call(e.querySelectorAll('.passo')),curso=e.offsetHeight-pino.offsetHeight,ys=ps.map(function(p,i){return topo+curso*i*.9/Math.max(1,ps.length-1)});
      cenas.push({ys:ys,ps:ps,ns:[].slice.call(e.querySelectorAll('.painel')),ts:[].slice.call(e.querySelectorAll('.trilho i')),at:-1});
      ps.forEach(function(p,i){var b=ns[i]&&ns[i].classList.contains('baixo')?ns[i].parentNode.offsetTop+ns[i].offsetTop-12:copia.offsetTop-14;marcos.push({y:ys[i],n:p.dataset.q,el:pino,vao:[64,b],margem:margem})});
    }else if(e.dataset.quadro==='globo'){var h=e.querySelector('h1');marcos.push({y:0,n:'globo',el:e,vao:[64,h.getBoundingClientRect().top-r.top-12],margem:20})}
    else marcos.push({y:topo+(e.offsetHeight-innerHeight)*.5,n:e.dataset.quadro,el:e});
  });
  var s=document.getElementById('trabalho');limite=s.getBoundingClientRect().top+scrollY;marcos.push({y:limite+H*.2,n:'fim'});
}
window.__medir=function(){medir();alvo=posicao()};
function posicao(){var y=scrollY,n=marcos.length;if(y<=marcos[0].y)return 0;for(var i=0;i<n-1;i++)if(y<marcos[i+1].y){
  var a=marcos[i].y,b=marcos[i+1].y;return i+Math.min(1,Math.max(0,((y-a)/(b-a)-.2)/.6))}return n-1}
function passos(){cenas.forEach(function(c){var k=0;for(var i=1;i<c.ys.length;i++)if(scrollY>(c.ys[i-1]+c.ys[i])/2)k=i;if(k===c.at)return;c.at=k;
  [c.ps,c.ns].forEach(function(l){l.forEach(function(e,i){e.classList.toggle('on',i===k)})});c.ts.forEach(function(e,i){e.classList.toggle('on',i<=k)})})}
var alvo=0,agora=-1,olho=[0,0],mira=[0,0],entrada=0,antes=0,giro=0;
addEventListener('scroll',function(){alvo=posicao();passos()},{passive:true});
/* a barra do navegador do celular muda só a altura: não é motivo para remontar a cena */
var larguraAntes=innerWidth,alturaAntes=innerHeight;
addEventListener('resize',function(){if(!largo()&&innerWidth===larguraAntes&&Math.abs(innerHeight-alturaAntes)<160)return;larguraAntes=innerWidth;alturaAntes=innerHeight;medir();alvo=posicao();passos()});
addEventListener('pointermove',function(e){if(e.pointerType==='mouse')mira=[e.clientX/W*2-1,e.clientY/H*2-1]},{passive:true});
function ata(n,p,c){gl.bindBuffer(gl.ARRAY_BUFFER,quadro(n));gl.vertexAttribPointer(A[p],4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(A[c],4,gl.FLOAT,false,32,16)}
function volta(ms){
  requestAnimationFrame(volta);
  var dt=Math.min(50,ms-antes);antes=ms;
  if(document.hidden||scrollY>limite+H*.05)return;
  entrada=Math.min(1,entrada+dt/1900);
  if(Math.abs(alvo-agora)>1.6)agora=alvo-Math.sign(alvo-agora)*.9;
  agora+=(alvo-agora)*(1-Math.exp(-dt/95));if(Math.abs(alvo-agora)<.0005)agora=alvo;
  olho[0]+=(mira[0]-olho[0])*.06;olho[1]+=(mira[1]-olho[1])*.06;giro+=dt*.00022;
  var i=Math.min(marcos.length-2,Math.max(0,Math.floor(agora))),m=agora-i,de=marcos[i].n,pa=marcos[i+1].n;
  if(de==='qr'||pa==='qr'){var f=1-Math.min(1,de==='qr'?1-m:m);olho=[olho[0]*f,olho[1]*f]}
  var ta=encaixe(marcos[i]),tb=encaixe(marcos[i+1]),outra=marcos[i].el!==marcos[i+1].el;
  if(de==='globo'){if(largo())ta[1]-=Math.min(scrollY,H)*.55;if(entrada<1){de='campo';pa='globo';outra=false;tb=ta;ta=LUGAR.campo(W,H);m=entrada*entrada*(3-2*entrada);if(alvo>.3)entrada=1}}
  ata(de,'aP','aC');ata(pa,'bP','bC');
  gl.uniform1f(U.m,m);gl.uniform1f(U.t,ms/1000);gl.uniform1f(U.dpr,dpr);gl.uniform1f(U.giro,giro);gl.uniform1f(U.solta,largo()?1:.3);gl.uniform1f(U.apaga,!largo()&&outra?1:0);gl.uniform2f(U.tela,W,H);gl.uniform2f(U.olho,olho[0],olho[1]);gl.uniform4fv(U.aT,ta);gl.uniform4fv(U.bT,tb);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,N);
}
(function(){
  raiz.classList.add('vivo');medir();alvo=agora=posicao();passos();pintarBarra();
  if(location.hash){var e=document.querySelector(location.hash);if(e){e.scrollIntoView();alvo=agora=posicao()}}
  requestAnimationFrame(volta);window.__pronto=1;dispatchEvent(new Event('cena-pronta'));
  /* prepara as próximas figuras aos poucos, sem travar a rolagem */
  var fila=marcos.map(function(k){return k.n});(function prox(){var n=fila.shift();if(!n)return;quadro(n);setTimeout(prox,30)})();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){medir();alvo=posicao()});
})();
tela.addEventListener('webglcontextlost',function(){raiz.classList.remove('vivo')});
})();
