'use strict';
{
/* Palco WebGL do portfólio. As artes foram separadas em camadas (tools/camadas.py);
   aqui a rolagem posiciona cada camada em 3D e move a câmera por dentro delas. */
const PASTA = new URL('.', document.currentScript.src).href; // funciona em qualquer rota
const tela = document.getElementById('palco'), $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const gl = !matchMedia('(prefers-reduced-motion:reduce)').matches && tela.getContext('webgl', {alpha: false, antialias: true, powerPreference: 'high-performance'});
if (gl) iniciar();

function iniciar() {
document.documentElement.classList.add('gl');
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const faixa = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const D = 3.2; // distância da câmera; em z=0 a tela vai de -1 a 1 na vertical

/* ---------- shaders ---------- */
const prog = (v, f) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, 'precision highp float;' + f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return {p, u};
};
const temRelevo = gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0;
const camada = prog(`attribute vec4 p;uniform mat4 m;uniform float asp,inf;uniform sampler2D dt;varying vec2 uv;varying float dist;
void main(){uv=p.xy+.5;uv.y=1.-uv.y;float d=${temRelevo ? 'inf>0.?texture2D(dt,uv).r:0.' : '0.'};vec4 w=m*vec4(p.xy,d*inf,1.);dist=${D}-w.z;gl_Position=vec4(w.x*${D}/asp,w.y*${D},dist*(20.05/19.95)-.1/19.95*20.,dist);}`,
`uniform sampler2D tx,dt;uniform float al,inf,luz,esc;uniform vec2 rato;varying vec2 uv;varying float dist;
void main(){vec4 c=texture2D(tx,uv);if(c.a<.004)discard;
if(luz>0.){float e=.02;float a=texture2D(dt,uv).r;vec2 g=vec2(texture2D(dt,uv+vec2(e,0)).r-texture2D(dt,uv-vec2(e,0)).r,texture2D(dt,uv-vec2(0,e)).r-texture2D(dt,uv+vec2(0,e)).r);
vec3 n=normalize(vec3(-g*2.2,1.));vec3 h=normalize(vec3(rato*.9+vec2(.25,.55),1.1));float s=max(dot(n,h),0.);
c.rgb*=mix(1.,.72+.38*s,luz);c.rgb+=c.a*luz*.32*pow(s,38.);}
c.rgb*=esc;gl_FragColor=c*al*smoothstep(.05,.42,dist);}`);

const fundo = prog(`attribute vec4 p;varying vec2 uv;void main(){uv=p.xy*.5+.5;gl_Position=vec4(p.xy,0.,1.);}`,
`uniform sampler2D ta,tb;uniform float t,rev,asp,da,db,va,vb;uniform vec2 cen,rato,vel;varying vec2 uv;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 cor(sampler2D s,vec2 q,float d,float v){vec3 c=texture2D(s,vec2(q.x,1.-q.y)).rgb*d;vec2 k=uv-.5;return c*(1.-v*dot(k,k)*1.3);}
void main(){vec2 a=vec2((uv.x-.5)*asp,uv.y-.5),r=a-vec2(rato.x*asp,rato.y)*.5;
float w=exp(-dot(r,r)*9.);
vec2 f=vec2(n(a*2.1+t*.09),n(a*2.1+7.-t*.07))-.5;f+=.5*(vec2(n(a*4.3-t*.12+f),n(a*4.3+3.+t*.1+f))-.5);
vec2 q=clamp(uv+f*.34-vel*w*.5+r*w*.12,.01,.99);
vec3 c=cor(ta,q,da,va);
if(rev>0.){float d=length((uv-.5)*vec2(asp,1.)*2.-cen*vec2(asp,1.));float R=rev*(length(vec2(asp,1.))+length(cen*vec2(asp,1.)))*1.18;
float b=d+(n(a*3.+t*.25)-.5)*.34*smoothstep(0.,.25,rev);
float k=smoothstep(R,R-.025,b);vec2 lente=normalize(a+1e-4)*exp(-abs(b-R)*7.)*.1;
c=mix(cor(ta,clamp(q-lente,.01,.99),da,va),cor(tb,clamp(q+lente,.01,.99),db,vb),k);}
gl_FragColor=vec4(c+(h(uv*917.+t)-.5)*.018,1.);}`);

const po = prog(`attribute vec4 p;uniform float t,asp,viaj,tam,px;uniform vec3 vel;varying float a;varying float gi;
void main(){vec3 q=fract(p.xyz+vel*t*(.4+p.w)+vec3(0,0,viaj));q.xy+=.012*sin(t*.8+p.w*40.+vec2(0,1.6));
float z=mix(-5.,${D},q.z),d=${D}-z;gl_Position=vec4((q.x-.5)*2.6*asp*${D},(q.y-.5)*2.6*${D},0.,d);
gl_PointSize=clamp(tam*px*(.35+p.w*p.w*p.w*2.6)/d,1.,90.);a=smoothstep(0.,.5,d)*smoothstep(8.2,5.,d);gi=p.w;}`,
`uniform vec4 cor;uniform float gota,t;varying float a,gi;
void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;
float mole=pow(1.-r,1.7)+.6*smoothstep(.22,.05,r),agua=smoothstep(1.,.85,r)*(.16+.75*smoothstep(.55,1.,r)*smoothstep(-.6,.9,q.y))+smoothstep(.28,.12,length(q+vec2(.35,.4)));
float k=mix(mole*(.65+.35*sin(t*2.+gi*50.)),agua,gota)*a*cor.a;gl_FragColor=vec4(cor.rgb*k,k*.9);}`);

/* ---------- malhas ---------- */
const buf = (alvo, d) => { const b = gl.createBuffer(); gl.bindBuffer(alvo, b); gl.bufferData(alvo, d, gl.STATIC_DRAW); return b; };
const N = 72, vs = [], ix = [];
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
  vs.push(i / N - .5, j / N - .5, 0, 0);
  if (i < N && j < N) { const a = j * (N + 1) + i; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
}
const malha = buf(gl.ARRAY_BUFFER, new Float32Array(vs)), indices = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix));
const cheia = buf(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 3, -1, 0, 0, -1, 3, 0, 0]));
const GRAOS = 620, graos = buf(gl.ARRAY_BUFFER, new Float32Array(GRAOS * 4).map(Math.random));
gl.enableVertexAttribArray(0);
const usar = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); };

/* ---------- texturas ---------- */
const tex = {}, M = window.CAMADAS;
const criar = (src, liso) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (src.length) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src));
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return {t, t0: performance.now(), liso};
};
const carregar = (n, arq) => new Promise(ok => { const i = new Image(); i.onload = () => { tex[n] = criar(i); ok(); }; i.onerror = ok; i.src = PASTA + 'assets/' + arq; });
tex.lima = criar([219, 255, 102, 255]); tex.papel = criar([241, 239, 234, 255]);
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.filter = 'blur(12px)'; x.fillRect(26, 26, 76, 76); tex.sombra = criar(c); }
const IG = [['ig-marca', 'G. Designer, divulgação própria'], ['ig-splash', 'Body splash, Infinity'], ['ig-pistache', 'Creme modelador Pistache, The Dodger'], ['ig-balm', 'Balm Intense, Old Man Barber'], ['ig-teia', 'Cera Teia, Old Man Barber'], ['ig-gel', 'Gel cola ou gel cera, Old Man Barber']];
const produtos = ['verao-lata', 'balm-frasco', 'natal-caramelo', 'natal-incolor'];
const item = n => [carregar(n, n + '.webp'), ...(M[n] && M[n].d ? [carregar(n + '-d', n + '-d.png')] : [])];
(async () => {
  await Promise.all([...produtos.flatMap(item), ...['verao', 'balm', 'life', 'natal', ...IG.map(i => i[0])].map(n => carregar(n + '-luz', n + '-luz.png'))]);
  for (const g of ['verao', 'balm', 'life', 'natal']) await Promise.all(Object.keys(M).filter(n => (n === g || n.startsWith(g + '-')) && !produtos.includes(n)).flatMap(item));
  for (const [n] of IG) await carregar(n, n + '.webp');
})();

/* ---------- matrizes ---------- */
const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; };
const pose = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return new Float32Array([(c * e) * sx, (a * f + b * d * e) * sx, (b * f - a * d * e) * sx, 0, (-c * f) * sy, (a * e - b * d * f) * sy, (b * e + a * d * f) * sy, 0, d * sz, (-b * c) * sz, (a * c) * sz, 0, x, y, z, 1]);
};

/* ---------- fila de desenho ---------- */
let W, H, asp, px, celular, fila = [], agora = 0;
const rato = {x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0};
const por = (n, m, al = 1, vol = 0, esc = 1) => { if (tex[n] && al > .003) fila.push({n, m, al, vol, esc, z: m[14]}); };
/* produto solto no espaço: w é a largura em unidades de tela */
const solto = (n, x, y, z, w, rx, ry, rz, al = 1, base) => {
  const c = M[n], T = tex[n]; if (!T) return;
  const nasce = 1 - Math.pow(1 - lim((performance.now() - T.t0) / 900), 4);
  w *= nasce; ry = .52 * Math.tanh(ry / .52); /* acima disso o relevo estica */ por(n, mul(base || pose(0, 0, 0, 0, 0, 0, 1), pose(x, y, z, rx, ry, rz, w, w * c.h / c.w, w)), al * nasce, 1);
};
const pintar = () => {
  gl.useProgram(camada.p); usar(malha); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  const u = camada.u; gl.uniform1f(u.asp, asp); gl.uniform1i(u.tx, 0); gl.uniform1i(u.dt, 1); gl.uniform2f(u.rato, rato.sx, rato.sy);
  fila.sort((a, b) => a.z - b.z);
  for (const o of fila) {
    if (o.z > D - .05) continue;
    const d = tex[o.n + '-d']; gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (d || tex.papel).t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[o.n].t);
    gl.uniformMatrix4fv(u.m, false, o.m); gl.uniform1f(u.al, o.al); gl.uniform1f(u.esc, o.esc);
    gl.uniform1f(u.inf, d ? o.vol * .2 : 0); gl.uniform1f(u.luz, d ? o.vol : 0);
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
  }
  fila = []; gl.disable(gl.DEPTH_TEST);
};

/* ---------- as artes ----------
   z: profundidade quando aberta; x,y: deslocamento extra; so: [x, y, largura, giro] do produto sozinho */
const ARTES = {
  verao: [['fundo', -1.1], ['logo', .15, 0, .06], ['letra', .5, 0, .04], ['lata', .3, 0, 0, [0, 0, 1.0, 0]], ['elmo', .95, .16, -.06]],
  balm: [['fundo', -1.1], ['letra', .3], ['frasco', .7, 0, 0, [0, 0, .43, -.12]]],
  life: [['fundo', -.9], ['homem', .1], ['logo', .6, -.05, .05]],
  natal: [['fundo', -1.1], ['sacola', -.25], ['letra', .85, 0, -.05], ['caramelo', .5, -.08, 0, [-.27, .16, .56, .1]], ['incolor', .72, .08, 0, [.27, -.18, .56, -.12]]]
};
/* a: produto sozinho (1) ou no lugar (0); k: camadas abertas; v: cenário visível; q: mergulho */
/* ponto de cada arte por onde a câmera entra: o pôr do sol, o frasco na mão, a janela acesa */
const FOCO = {verao: [-.03, .27], life: [.305, -.1], natal: [-.13, .36]};
const mergulho = (nome, q, x, y, s) => {
  const [fx, fy] = FOCO[nome], perto = Math.max(.5, D * s * .88 * Math.min(.625 - Math.abs(fy), (.5 - Math.abs(fx)) / asp)), p = faixa(0, .8, q);
  return {x: mix(x, -fx * s, p), y: mix(y, -fy * s, p), z: (D - perto) * Math.pow(q, 1.7)};
};
const arte = (nome, {x, y, z = 0, s, rx = 0, ry = 0, a = 0, k = 0, v = 1, q = 0, al = 1, entra = 1}) => {
  const g = pose(x, y, z, rx, ry, 0, s), aberto = Math.max(k, a, nome === 'life' ? 0 : lim(q * 4));
  if (v > .5 && !q) por('sombra', mul(g, pose(0, -.05, -.02 - 1.15 * k, 0, 0, 0, 1.5, 1.86, 1)), .5 * (v - .5) * 2 * al * (1 - k));
  for (const [sub, ez, ex = 0, ey = 0, so] of ARTES[nome]) {
    const n = nome + '-' + sub, c = M[n], w = c.w / 1080, h = c.h / 1080;
    let X = (c.x + c.w / 2 - 540) / 1080 + ex * k, Y = (675 - c.y - c.h / 2) / 1080 + ey * k, Z = ez * k + (nome === 'life' ? 0 : Math.max(0, ez) * q * 1.6) + .002 * ez, e = 1, r = 0, op = al, gy = 0, gx = 0;
    if (so) {
      const f = Math.sin(agora * .9 + ez * 7) * .02;
      X = mix(X, so[0], a); Y = mix(Y, so[1] + f, a); Z = mix(Z, .2, a); e = mix(1, so[2] / w, a) * entra; r = so[3] * a;
      gy = a * (.34 * Math.sin(agora * .6 + ez * 5) + rato.sx * .4); gx = a * (-rato.sy * .3); op *= entra;
    } else { const o = 1 - v; Z += (ez < 0 ? -4 : 2.2) * o; op *= faixa(0, .8, v); e = 1 + (ez < 0 ? .5 * o : 0); }
    por(n, mul(g, pose(X, Y, Z, gx, gy, r, w * e, h * e, w * e)), op, so ? Math.max(k, a) : 0);
  }
  if (tex[nome]) por(nome, mul(g, pose(0, 0, .004, 0, 0, 0, 1, 1.25, 1)), al * faixa(.06, 0, aberto) * faixa(.97, 1, v));
};

/* ---------- roteiro ---------- */
const secoes = $$('main>section').map(el => ({el, id: el.id, luz: el.dataset.luz, passos: [...el.querySelectorAll('.passos>div')], texto: el.querySelector('.cena .texto'), v: -1}));
const S = Object.fromEntries(secoes.map(s => [s.id, s]));
const ancora = lado => celular ? {x: 0, y: .36, s: Math.min(.95, asp * 1.5)} : {x: asp * .45 * lado, y: -.02, s: Math.min(1.3, asp * .8)};
const t = s => (y - s.top) / s.alt;
let y = scrollY, yv = 0, giro = 0, giroV = 0, arrasto = null, area = 0, areaMouse = -1, frente = 0;

const medir = () => {
  const r = Math.min(devicePixelRatio || 1, innerWidth < 800 ? 1.75 : 2);
  W = tela.clientWidth; H = tela.clientHeight; asp = W / H; celular = asp < .95; px = H * r;
  tela.width = W * r; tela.height = H * r; gl.viewport(0, 0, tela.width, tela.height);
  for (const s of secoes) { s.top = s.el.offsetTop; s.alt = s.el.offsetHeight; }
};

const grupo = (sair, queda, semLata) => { // produtos flutuando na abertura e no contato
  const A = ancora(1), e = celular ? Math.min(asp * (semLata ? .95 : .8), semLata ? .6 : .46) : Math.min(1, asp * .56), F = i => Math.sin(agora * .7 + i * 2.1);
  if (celular && !semLata) A.y = .5;
  const L = [['balm-frasco', .5, .3, -.5, .44, .3], ['natal-caramelo', -.42, -.5, .35, .5, -.25], ['natal-incolor', .55, -.5, .15, .56, .2]];
  if (!semLata) L.unshift(['verao-lata', -.12, .16, 0, 1.02, 0]);
  L.forEach(([n, x, yy, z, w, rz], i) => {
    const o = Math.pow(sair, 1.6), c = Math.pow(1 - queda, 2) * (1 + i * .35);
    solto(n, A.x + (x + x * o * 2.6 + F(i) * .02) * e, A.y + (yy + yy * o * 2 + F(i + 3) * .035 + c * 2.6) * e, z + o * 1.9 + rato.sx * z * .12,
      w * e, -rato.sy * .35 + F(i) * .08, rato.sx * .55 + F(i + 1) * .16 + o * 1.1, rz + F(i + 5) * .05 + c * 1.4, 1 - faixa(.75, 1, sair));
  });
};

const cena = (nome, T, lado) => {
  if (T < -.03 || T > 1.02) return;
  const A = ancora(lado), entra = nome === 'verao' ? faixa(-.001, 0, T) : faixa(-.02, .07, T);
  const a = 1 - faixa(.2, .34, T), v = faixa(.19, .36, T), k = faixa(.17, .34, T) * (1 - faixa(.5, .62, T)), q = faixa(.78, 1, T);
  const vira = (faixa(.22, .36, T) * mix(-.62, .5, faixa(.3, .52, T))) * (1 - faixa(.5, .62, T));
  const fim = 1 - faixa(.965, 1, T), mx = rato.sx * .16 * (1 - q), my = -rato.sy * .12 * (1 - q);
  if (nome !== 'balm') {
    arte(nome, {...mergulho(nome, q, A.x, A.y, A.s), s: A.s, rx: my + .1 * k, ry: vira * lado + mx, a, v, k, entra, al: fim, q});
    return;
  }
  const sep = celular ? asp * .49 : Math.min(.46, asp * .235), s2 = sep * 1.84, par = faixa(.5, .66, T), L = mergulho('life', q, A.x + sep + (1 - par) * 1.8, A.y, s2);
  arte('balm', {x: mix(A.x, A.x - sep, par) - q * 2.2, y: A.y, z: q * 1.2, s: mix(A.s, s2, par), rx: my + .1 * k, ry: vira + mx - q * .8, a, k, v, entra, al: 1 - faixa(.4, .8, q), q});
  const kl = 1 - faixa(.6, .72, T);
  if (T > .48) arte('life', {...L, s: s2, rx: my, ry: mx - .7 * kl, v: faixa(.5, .62, T), k: kl, al: fim, q});
};

const social = T => {
  if (T < -.12 || T > 1.02) return;
  const A = ancora(1), R = celular ? .5 : .98, h = celular ? .82 : 1.12, w = h * 434 / 572, ent = faixa(-.12, .06, T), sai = faixa(.82, 1, T);
  const c = lim((T - .06) / .7) * 5, base = Math.floor(c), pos = base + faixa(.2, .8, c - base) + giro;
  frente = ((Math.round(pos) % 6) + 6) % 6; S.social.pos = pos;
  const g = pose(celular ? 0 : A.x, A.y + (1 - ent) * -1.6 + sai * 1.5, -R + rato.sx * .05, .06 - rato.sy * .1, rato.sx * .12 + (1 - ent) * 2.4, 0, 1);
  IG.forEach(([n], i) => {
    const an = (i - pos) * Math.PI / 3, f = Math.cos(an);
    const m = mul(g, pose(Math.sin(an) * R, 0, f * R, 0, an, 0, w, h, 1)); por(n, m, ent * (1 - sai), 0, mix(.28, 1, faixa(-.4, .95, f)));
  });
};

const POEIRA = { // cor, tamanho, gota, velocidade
  inicio: [.08, .09, .07, .5, .018, 0, 0, .008, 0], projetos: [.92, .97, 1, .85, .05, 1, .02, .05, .012], balm: [.3, .65, 1, .7, .04, 0, .012, .02, .01], natal: [1, .72, .3, .95, .075, 0, .003, -.012, .004],
  social: [1, 1, 1, .3, .02, 0, 0, .015, .01], sobre: [.08, .09, .07, .35, .014, 0, .006, .006, 0], contato: [.08, .09, .07, .5, .018, 0, 0, .008, 0]
};
let poAtual = POEIRA.inicio.slice();
const ESC = {inicio: 1, projetos: .8, balm: .8, natal: .5, social: .42, sobre: 1, contato: 1};
const luzDe = s => s.id === 'social' ? IG[frente][0] + '-luz' : s.id === 'balm' && t(s) > .62 ? 'life-luz' : tex[s.luz] && s.luz.length < 6 && !/verao|balm|natal/.test(s.luz) ? s.luz : s.luz + '-luz';
const trocas = {}; // suaviza a troca de luz dentro da mesma seção
const quadroLuz = s => { const n = luzDe(s), T = trocas[s.id] ||= {de: n, para: n, k: 1}; if (n !== T.para) { T.de = T.para; T.para = n; T.k = 0; } return T; };

const palavras = (() => { const f = $('#fala'); const w = f.textContent.trim().split(/\s+/); f.innerHTML = w.map(p => `<span>${p}</span>`).join(' '); return [...f.children]; })();
const itens = $$('#areas li'); itens.forEach((l, i) => { l.onmouseenter = () => areaMouse = i; l.onmouseleave = () => areaMouse = -1; });
const cab = $('#topo-nav'), legenda = $('#legenda'); let legAtual = 0, viaj = 0, tAnt = 0;
const areaS = [0, 0, 0, 0];

const quadro = ms => {
  requestAnimationFrame(quadro);
  const dt = Math.min(.05, (ms - tAnt) / 1000 || .016); tAnt = ms; agora = ms / 1000;
  const f = 1 - Math.exp(-dt * 8), y0 = y;
  y = Math.abs(scrollY - y) > H * 6 ? scrollY : mix(y, scrollY, f); yv = (y - y0) / H; viaj += yv * .22;
  const rx = rato.sx, ry = rato.sy; rato.sx = mix(rato.sx, rato.x, f * .6); rato.sy = mix(rato.sy, rato.y, f * .6);
  rato.vx = mix(rato.vx, (rato.sx - rx) * 6, .12); rato.vy = mix(rato.vy, (rato.sy - ry) * 6, .12);

  // luz do ambiente: a seção atual e, por cima, a revelação da próxima
  let i = 0; while (i < secoes.length - 1 && y > secoes[i + 1].top - H * .08) i++;
  const s = secoes[i], pr = secoes[i + 1], claro = pr && (pr.id === 'sobre' || pr.id === 'contato');
  let rev = pr ? lim((y - pr.top + H * (claro ? 1 : i ? .3 : .72)) / (H * (claro ? .6 : i ? .3 : .64))) : 0; rev *= rev * .4 + .6;
  const T = quadroLuz(s), P = pr && quadroLuz(pr); T.k = Math.min(1, T.k + dt * 1.3);
  let ta = T.para, tb = P ? P.para : ta, da = ESC[s.id], db = pr ? ESC[pr.id] : 1, r = rev, cen = claro ? [0, -1.1] : pr && pr.id === 'projetos' ? [celular ? 0 : ancora(1).x / asp, ancora(1).y] : [0, 0];
  if (!rev && T.k < 1) { ta = T.de; tb = T.para; db = da; r = T.k; cen = [celular ? 0 : .45, 0]; }
  const liso = n => n === 'lima' || n === 'papel', tx = n => (tex[n] || tex.papel).t;
  gl.disable(gl.BLEND); gl.useProgram(fundo.p); usar(cheia); const u = fundo.u;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx(tb)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx(ta));
  gl.uniform1i(u.ta, 0); gl.uniform1i(u.tb, 1); gl.uniform1f(u.t, agora % 600); gl.uniform1f(u.rev, r); gl.uniform1f(u.asp, asp); gl.uniform1f(u.da, da); gl.uniform1f(u.db, db);
  gl.uniform1f(u.va, liso(ta) ? 0 : 1); gl.uniform1f(u.vb, liso(tb) ? 0 : 1); gl.uniform2f(u.cen, ...cen); gl.uniform2f(u.rato, rato.sx, rato.sy); gl.uniform2f(u.vel, lim(rato.vx, -.4, .4), lim(rato.vy, -.4, .4));
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // objetos
  const h0 = lim(y / S.inicio.alt), A = ancora(1);
  if (h0 < 1) {
    grupo(faixa(.05, .8, h0), 1, true);
    const e = celular ? Math.min(asp * .95, .6) : Math.min(1, asp * .56), m = faixa(.1, .95, h0), g = Math.sin(agora * .6 + .42 * 5);
    solto('verao-lata', mix(A.x - .12 * e, A.x, m), mix(A.y + .16 * e, A.y, m) + Math.sin(agora * .9 + 2.94) * .02 * A.s, .2 * A.s * m + Math.sin(m * Math.PI) * .9,
      mix(1.02 * e, A.s, m), -rato.sy * .3, .34 * g + rato.sx * .4 + Math.sin(m * Math.PI) * -.25, Math.sin(m * Math.PI) * .22);
  }
  cena('verao', t(S.projetos), 1); cena('balm', t(S.balm), 1); cena('natal', t(S.natal), -1); social(t(S.social));
  const ys = S.sobre.top - y, dentro = faixa(H * .5, 0, ys) * faixa(-S.sobre.alt + H * .55, -S.sobre.alt + H * .95, ys);
  if (dentro > 0) {
    palavras.forEach((p, n) => p.classList.toggle('on', n / palavras.length < (H * .62 - ys) / (H * .55)));
    let melhor = 1e9; itens.forEach((l, n) => { const b = l.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - H * .52); if (d < melhor) { melhor = d; area = n; } });
    const at = areaMouse >= 0 ? areaMouse : area, lista = $('.areas').getBoundingClientRect(), ver = faixa(H * .8, H * .35, lista.top) * dentro;
    itens.forEach((l, n) => l.classList.toggle('on', n === at));
    if (!celular) [2, 1, 0, 3].forEach((_, n) => {
      areaS[n] = mix(areaS[n], n === at ? 1 : 0, f * .7); const p = areaS[n], q = ver * p; if (q < .01) return;
      const X = asp * .58, F = Math.sin(agora * .7 + n);
      if (n === 0) { const e = Math.min(.72, asp * .4) * q; por('ig-pistache', pose(X, F * .03, 0, -rato.sy * .3, rato.sx * .5 - .25 + (1 - p) * 2, .06, e, e * 572 / 434, 1), q); }
      else { const nn = [0, 'balm-frasco', 'verao-lata', 'natal-incolor'][n]; solto(nn, X, F * .03, 0, [0, .56, .95, .85][n] * Math.min(1, asp * .56) * q, -rato.sy * .4, rato.sx * .6 + F * .2 + (1 - p) * 1.4, [0, -.1, 0, .12][n], q); }
    });
  }
  const yc = (S.contato.top - y) / H; if (yc < .9) grupo(0, faixa(.85, .02, yc));
  pintar();

  // poeira, respingos e luzes, conforme o ambiente
  const alvo = POEIRA[(rev > .5 && pr ? pr : s).id]; poAtual = poAtual.map((v, n) => mix(v, alvo[n], f * .35));
  const p = poAtual, U = po.u; gl.useProgram(po.p); usar(graos); gl.uniform1f(U.t, agora % 2000); gl.uniform1f(U.asp, asp); gl.uniform1f(U.viaj, viaj); gl.uniform1f(U.tam, p[4] * (celular ? .6 : 1.2)); gl.uniform1f(U.px, px / 2 * 1.2);
  gl.uniform4f(U.cor, p[0], p[1], p[2], p[3]); gl.uniform1f(U.gota, p[5]); gl.uniform3f(U.vel, alvo[6], alvo[7], alvo[8]); gl.drawArrays(gl.POINTS, 0, celular ? 320 : GRAOS);

  // textos
  for (const c of secoes) if (c.texto) {
    const k = t(c); if (k < -.2 || k > 1.1) continue;
    c.texto.style.opacity = faixa(-.015, .035, k) * (1 - faixa(.8, .87, k));
    const n = k < .27 ? 0 : k < .55 ? 1 : 2; if (n !== c.v) { c.v = n; c.passos.forEach((e, j) => e.classList.toggle('on', j === n)); }
  }
  S.inicio.el.firstElementChild.style.opacity = 1 - faixa(.22, .42, h0);
  const escuro = (rev > .82 && pr ? pr : s).el.classList.contains('cena'); cab.style.color = escuro ? '#fff' : '#141613';
  if (Math.abs(yv) > .0015 || escuro) cab.classList.toggle('some', !escuro && yv > 0 && y > S.sobre.top + H * .04);
  if (frente !== legAtual) { legAtual = frente; legenda.textContent = IG[frente][1]; }
  if (!arrasto) { giro = mix(giro, giroV, f); }
};

/* ---------- interação ---------- */
addEventListener('pointermove', e => {
  rato.x = e.clientX / W * 2 - 1; rato.y = 1 - e.clientY / H * 2;
  if (arrasto) { giro = arrasto.g - (e.clientX - arrasto.x) / (celular ? 170 : 300); giroV = giro; }
}, {passive: true});
S.social.el.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) { arrasto = {x: e.clientX, g: giro}; getSelection().removeAllRanges(); } });
S.social.el.addEventListener('dragstart', e => e.preventDefault());
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (arrasto) { arrasto = null; giroV = Math.round(giro); } });
$('#ant').onclick = () => giroV = Math.round(giroV) - 1; $('#prox').onclick = () => giroV = Math.round(giroV) + 1;
tela.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.remove('gl'); });
new ResizeObserver(medir).observe(document.body); addEventListener('resize', medir); document.fonts?.ready.then(medir);
medir(); if (location.hash) { const a = $(location.hash); if (a) a.scrollIntoView(); }
requestAnimationFrame(quadro);
}
}
