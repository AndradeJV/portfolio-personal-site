// Demonstração estática do app: tudo em memória, nenhuma chamada de rede.
(() => {
  const D = window.DADOS;
  const PREDIOS = Object.fromEntries(D.predios.map((p) => [p.id, p]));
  const SITUACOES = ["em_revisao", "aprovado", "em_atendimento", "concluido"];
  const CATEGORIAS = Object.keys(D.politica.categorias);
  const URGENCIAS = ["baixa", "media", "alta", "emergencia"];
  const HORA = 3600e3;
  const PALAVRAS = [
    ["gas", ["gas", "fogao", "aquecedor"]],
    ["impermeabilizacao", ["mancha", "mofo", "infiltra", "umidade", "goteira"]],
    ["hidraulica", ["torneira", "cano", "vaso", "ralo", "descarga", "agua", "entupi", "esgoto"]],
    ["eletrica", ["tomada", "luz", "disjuntor", "interruptor", "fio", "interfone"]],
    ["esquadrias", ["porta", "janela", "fechadura", "vidro", "macaneta"]],
    ["revestimento", ["piso", "azulejo", "rejunte", "rodape", "pastilha"]],
    ["estrutural", ["rachadura", "trinca", "viga", "laje"]],
    ["pintura", ["pintura", "tinta", "descasc"]],
  ];
  const padroes = Object.entries(D.padroes).map(([risco, lista]) => [risco, lista.map((p) => new RegExp(p))]);

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const rotulo = (v) => D.rotulos[v] ?? v;
  const icone = (n) => `<svg class="icone" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const normalizar = (t) => t.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().replace(/[ \t]+/g, " ");
  const data = (d, o) => new Intl.DateTimeFormat("pt-BR", o).format(d).replace(",", "");
  const quando = (d) => data(d, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const carimbo = (d) => data(d, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const dia = (iso) => iso.split("-").reverse().join("/");
  const protocolo = (id) => `#${String(id).padStart(4, "0")}`;

  // ---------- regras do código (as mesmas do app) ----------
  const detectar = (...textos) => {
    const n = textos.filter(Boolean).map(normalizar);
    return padroes.filter(([, lista]) => lista.some((p) => n.some((t) => p.test(t)))).map(([r]) => r);
  };

  function somarMeses(iso, meses) {
    const [a, m, d] = iso.split("-").map(Number);
    const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate();
    return new Date(a, m - 1 + meses, Math.min(d, ultimo), 23, 59);
  }

  function encaminhar(c) {
    const regra = D.politica.categorias[c.categoria];
    const predio = PREDIOS[c.predio_id];
    c.garantia = "a_confirmar";
    c.garantia_ate = null;
    if (regra.garantia_meses && predio) {
      c.garantia_ate = somarMeses(predio.data_entrega, regra.garantia_meses);
      c.garantia = c.criado_em <= c.garantia_ate ? "dentro" : "fora";
    }
    c.emergencia = c.urgencia === "emergencia";
    c.equipe = (c.emergencia ? "Plantão de emergência + " : "") + regra.equipe;
    c.prazo = new Date(+c.criado_em + D.politica.prazo_horas[c.urgencia] * HORA);
  }

  function classificar(texto) {
    const gravada = D.gravacoes.relatos[texto.trim()];
    const riscos = detectar(texto);
    if (gravada) {
      const todos = [...new Set([...riscos, ...gravada.riscos])];
      return { ...gravada, riscos: todos, urgencia: todos.length ? "emergencia" : gravada.urgencia, origem: "gravada" };
    }
    const n = normalizar(texto);
    const achado = PALAVRAS.find(([, palavras]) => palavras.some((p) => n.includes(p)));
    return {
      categoria: achado ? achado[0] : "outros",
      urgencia: riscos.length ? "emergencia" : "media",
      riscos,
      resumo: texto.trim().slice(0, 200),
      perguntas: ["Desde quando isso acontece?", "Está piorando?"],
      origem: "simulada",
    };
  }

  // ---------- estado ----------
  let proximo = 1;
  const chamados = [];
  let visao = "lista";
  const filtros = { predio: "", status: "", categoria: "", origem: "", busca: "" };
  let aberto = null;
  let ultimo = null;
  let duvida = null;

  function evento(c, texto, extra = {}) {
    c.eventos.push({ tipo: "sistema", autor: "sistema", publico: false, fotos: [], criado_em: new Date(), texto, ...extra });
  }

  function novo(campos) {
    const c = {
      id: proximo++, torre: "", area: "unidade", contato: "exemplo@exemplo.com", canal: "web", status: "em_revisao",
      criado_em: new Date(), respostas: [], perguntas: [], eventos: [], fotos: [], nota: "", desfecho: null, ...campos,
    };
    encaminhar(c);
    chamados.push(c);
    return c;
  }

  const comuns = new Set(["Casa de bombas", "Garagem G1"]);
  for (const [predio_id, torre, unidade, nome, relato, categoria, urgencia, status, horas, canal] of D.exemplos) {
    const riscos = detectar(relato);
    const c = novo({
      predio_id, torre, unidade, nome, descricao: relato, resumo: relato, categoria, riscos, status, canal,
      urgencia: riscos.length ? "emergencia" : urgencia, area: comuns.has(unidade) ? "comum" : "unidade",
      criado_em: new Date(Date.now() - horas * HORA),
    });
    for (const [tipo, publico, texto] of D.andamentosExemplo[relato] || []) {
      const extra = { tipo, publico, autor: "exemplo" };
      if (tipo === "visita_agendada") extra.agendado_para = new Date(new Date(Date.now() + 24 * HORA).setHours(9, 0, 0, 0));
      evento(c, texto, extra);
    }
    if (status === "concluido") {
      const [desfecho, causa, motivo] = D.encerramentos[relato];
      Object.assign(c, { desfecho, causa, motivo, encerrado_por: "exemplo", encerrado_em: new Date(+c.criado_em + 48 * HORA) });
      evento(c, `Chamado encerrado: ${D.desfechos[desfecho]}. Motivo: ${motivo}`, { publico: true, autor: "exemplo" });
    }
  }

  // ---------- níveis ----------
  const reservatorios = D.predios.flatMap((p) => p.reservatorios.map((r) => {
    const [nivel, oscila, queda, silencio] = D.niveis[r.id] || [65, 6, 0, 0];
    const fim = Date.now() - silencio * HORA;
    const pontos = Array.from({ length: 49 }, (_, i) => {
      const t = fim - (48 - i) * HORA / 2;
      const v = i === 48 ? nivel : nivel + oscila * Math.sin(t / 1000 / 3600 / 6 * Math.PI) + queda * (fim - t) / HORA;
      return [new Date(t), Math.round(Math.max(0, Math.min(100, v)))];
    });
    const limites = D.politica.niveis[r.tipo];
    const estado = silencio * 60 > D.politica.niveis.sem_sinal_minutos ? "sem_sinal"
      : nivel <= limites.critico ? "critico" : nivel <= limites.atencao ? "atencao" : "normal";
    return { ...r, predio_id: p.id, nivel, pontos, limites, estado };
  }));

  // ---------- pedaços de tela ----------
  const nomeCondo = (id) => PREDIOS[id]?.nome.replace(" (fictício)", "") ?? "Condomínio a confirmar";
  const seloCondo = (id) => `<span class="condo">${icone("predio")}${esc(nomeCondo(id))}</span>`;
  const posicao = (c) => (PREDIOS[c.predio_id]?.torres.length > 1 && c.torre ? `${esc(c.torre)} · ` : "")
    + (c.area === "comum" ? "Área comum: " : "Unidade ") + esc(c.unidade);
  const urgencia = (u) => `<span class="urgencia" data-u="${u}">${rotulo(u)}</span>`;
  const aberta = (c) => c.status !== "concluido";
  const urgenteAberto = (c) => c.emergencia && aberta(c);
  const atrasado = (c) => ["em_revisao", "aprovado"].includes(c.status) && c.prazo < new Date();
  const selosRisco = (c) => !c.emergencia ? "" : (c.riscos.length
    ? c.riscos.map((r) => `<span class="selo selo-perigo">${icone(D.riscos[r][1])}${D.riscos[r][0]}</span>`).join(" ")
    : `<span class="selo selo-perigo">${icone("alerta")}Emergência</span>`);
  const intervalo = (ms) => {
    const min = Math.round(Math.abs(ms) / 60000);
    return min < 60 ? `${min} min` : min < 2880 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} d`;
  };
  const prazo = (c) => `<span class="prazo ${atrasado(c) ? "atrasado" : ""}">${c.prazo < new Date() ? `vencido há ${intervalo(new Date() - c.prazo)}` : `faltam ${intervalo(c.prazo - new Date())}`}</span>`;

  function passa(c) {
    const f = filtros;
    if (f.predio && c.predio_id !== f.predio) return false;
    if (f.status === "abertos" && !aberta(c)) return false;
    if (f.status.startsWith("desfecho:") && c.desfecho !== f.status.slice(9)) return false;
    if (SITUACOES.includes(f.status) && c.status !== f.status) return false;
    if (f.categoria && c.categoria !== f.categoria) return false;
    if (f.origem === "whatsapp" && c.canal !== "whatsapp") return false;
    if (["unidade", "comum"].includes(f.origem) && c.area !== f.origem) return false;
    if (f.status === "atrasados" && !atrasado(c)) return false;
    if (f.status === "urgentes" && !urgenteAberto(c)) return false;
    return !f.busca || normalizar(`${protocolo(c.id)} ${c.nome} ${nomeCondo(c.predio_id)} ${c.unidade} ${c.resumo} ${c.equipe}`).includes(normalizar(f.busca));
  }

  const ordenar = (lista) => [...lista].sort((a, b) => urgenteAberto(b) - urgenteAberto(a) || aberta(b) - aberta(a) || a.prazo - b.prazo);

  function faixaUrgencias() {
    const urgentes = ordenar(chamados.filter((c) => c.emergencia && ["em_revisao", "aprovado"].includes(c.status)));
    const alertas = reservatorios.filter((r) => r.estado === "critico");
    const total = urgentes.length + alertas.length;
    if (!total) return `<p class="sem-urgencia">${icone("check")}Nenhuma urgência sem atendimento em nenhum condomínio.</p>`;
    const fora = (id) => filtros.predio && filtros.predio !== id ? `<span class="fora">fora do seu filtro</span>` : "";
    return `<section class="urgencias" role="alert"><header><h2>${icone("alerta")}${total} ${total === 1 ? "urgência" : "urgências"} sem atendimento</h2><span>Todos os condomínios, mesmo com filtro ligado</span></header><ul>`
      + urgentes.map((c) => `<li><span class="urgencia-tipo">${selosRisco(c)}</span>
        <a href="#" data-abrir="${c.id}"><strong>${seloCondo(c.predio_id)} ${posicao(c)}</strong>${fora(c.predio_id)}<span class="resumo">${esc(c.resumo)}</span></a>
        <span class="tempos"><span>há ${intervalo(new Date() - c.criado_em)}</span>${prazo(c)}</span>
        <button type="button" class="botao botao-mini" data-status-para="em_atendimento" data-id="${c.id}">Atender</button></li>`).join("")
      + alertas.map((r) => `<li><span class="urgencia-tipo"><span class="selo selo-perigo">${icone(r.tipo === "agua" ? "gota" : "gas")}${r.tipo === "agua" ? "Água" : "Gás"} em nível crítico</span></span>
        <a href="#condominios/${r.predio_id}"><strong>${seloCondo(r.predio_id)} ${esc(r.nome)}</strong>${fora(r.predio_id)}<span class="resumo">Nível em ${r.nivel}%</span></a>
        <span class="tempos"></span><a class="botao botao-mini botao-contorno" href="#condominios/${r.predio_id}">Ver níveis</a></li>`).join("")
      + "</ul></section>";
  }

  // ---------- equipe ----------
  const opcoes = (pares, atual) => pares.map(([v, n]) => `<option value="${v}" ${v === atual ? "selected" : ""}>${esc(n)}</option>`).join("");

  function quadro(lista) {
    if (visao === "kanban") {
      return `<div class="kanban">${SITUACOES.map((s) => {
        const itens = lista.filter((c) => c.status === s);
        return `<section class="coluna" data-coluna="${s}"><h2><span class="ponto" data-s="${s}"></span>${rotulo(s)}<span class="contagem">${itens.length}</span></h2>
          <div class="cartoes" data-rolagem="${s}">${itens.map((c) => `<article class="ficha ${urgenteAberto(c) ? "ficha-urgente" : ""}" draggable="true" data-item="${c.id}">
            <div class="ficha-selos">${seloCondo(c.predio_id)}${selosRisco(c)}</div>
            <a class="ficha-link" href="#" data-abrir="${c.id}" draggable="false">${esc(c.resumo)}</a>
            <p class="ficha-local">${posicao(c)}</p>
            <div class="ficha-meta">${urgencia(c.urgencia)}${c.canal === "whatsapp" ? `<span class="meta-icone" title="Veio pelo WhatsApp">${icone("chat")}</span>` : ""}
              ${["em_revisao", "aprovado"].includes(c.status) ? prazo(c) : c.status === "em_atendimento" ? `<span class="prazo">${esc(c.equipe)}</span>` : ""}</div>
            ${c.desfecho ? `<p class="ficha-desfecho">${D.desfechos[c.desfecho]}</p>` : ""}
            <label class="mover">Mover para <select data-mover="${c.id}">${opcoes(SITUACOES.map((x) => [x, rotulo(x)]), c.status)}</select></label>
          </article>`).join("") || `<p class="vazio">Nenhum chamado</p>`}</div></section>`;
      }).join("")}</div>`;
    }
    if (!lista.length) return `<p class="vazio">Nenhum chamado com estes filtros.</p>`;
    return `<div class="rolagem"><table class="tabela"><thead><tr><th>Prioridade</th><th>Chamado</th><th>Condomínio</th><th>Equipe</th><th>Situação</th><th>Atender até</th></tr></thead><tbody>${lista.map((c) => `
      <tr class="${urgenteAberto(c) ? "linha-urgente" : ""}" data-item="${c.id}">
        <td data-titulo="Prioridade">${urgencia(c.urgencia)}</td>
        <td class="celula-chamado"><a href="#" data-abrir="${c.id}">${esc(c.resumo)}</a><span class="detalhe-linha">${protocolo(c.id)} · ${rotulo(c.categoria)} · ${rotulo(c.canal)}</span>${selosRisco(c)}</td>
        <td data-titulo="Local">${seloCondo(c.predio_id)}<span class="detalhe-linha">${posicao(c)}</span></td>
        <td data-titulo="Equipe">${esc(c.equipe)}</td>
        <td data-titulo="Situação">${rotulo(c.status)}${c.desfecho ? `<span class="detalhe-linha">${D.desfechos[c.desfecho]}</span>` : ""}</td>
        <td data-titulo="Atender até"><span class="num">${quando(c.prazo)}</span> ${["em_revisao", "aprovado"].includes(c.status) ? prazo(c) : ""}</td>
      </tr>`).join("")}</tbody></table></div>`;
  }

  function atualizarQuadro() {
    const alvo = $("#quadro");
    if (!alvo) return;
    const rolagens = Object.fromEntries($$("[data-rolagem]", alvo).map((el) => [el.dataset.rolagem, el.scrollTop]));
    const lista = ordenar(chamados.filter(passa));
    alvo.dataset.visao = visao;
    alvo.innerHTML = quadro(lista);
    $$("[data-rolagem]", alvo).forEach((el) => (el.scrollTop = rolagens[el.dataset.rolagem] || 0));
    const escondidos = chamados.length - lista.length;
    $("[data-aviso-filtro]").hidden = !escondidos;
    $("[data-aviso-texto]").textContent = `${escondidos} chamado(s) fora do filtro.`;
    const n = { urgentes: chamados.filter(urgenteAberto).length, atrasados: chamados.filter(atrasado).length,
      triagem: chamados.filter((c) => c.status === "em_revisao").length, abertos: chamados.filter(aberta).length };
    for (const [k, v] of Object.entries(n)) $(`[data-n=${k}]`).textContent = v;
    $$("[data-ver]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ver === visao));
  }

  function telaEquipe() {
    const filtro = (nome, titulo, pares, vazio) => `<label class="filtro">${titulo}<select data-campo="${nome}">${opcoes([["", vazio], ...pares], filtros[nome])}</select></label>`;
    return `<header class="barra"><div><h1>Chamados</h1><p class="suave">Clique num chamado para ver o histórico e agir.</p></div>
      <div class="segmentado" role="group" aria-label="Visão"><button type="button" data-ver="lista">${icone("lista")}<span>Fila</span></button><button type="button" data-ver="kanban">${icone("kanban")}<span>Quadro</span></button></div></header>
    <div class="filtros">
      ${filtro("predio", "Condomínio", D.predios.map((p) => [p.id, nomeCondo(p.id)]), "Todos")}
      ${filtro("status", "Situação", [["abertos", "Abertos"], ["urgentes", "Urgentes"], ["atrasados", "Fora do prazo"], ...SITUACOES.map((s) => [s, rotulo(s)]), ["desfecho:resolvido", "Resolvidos"], ["desfecho:nao_procede", "Não procede"], ["desfecho:cancelado", "Cancelados"]], "Todas")}
      ${filtro("categoria", "Categoria", CATEGORIAS.map((c) => [c, rotulo(c)]), "Todas")}
      ${filtro("origem", "Origem", [["unidade", "Unidades"], ["comum", "Áreas comuns"], ["whatsapp", "WhatsApp"]], "Todas")}
      <label class="filtro filtro-busca">Busca<span class="busca">${icone("busca")}<input type="search" data-busca placeholder="Nome, unidade, protocolo…" value="${esc(filtros.busca)}"></span></label>
    </div>
    <div class="aviso-filtro" data-aviso-filtro hidden><span data-aviso-texto></span><button type="button" class="botao botao-mini botao-contorno" data-limpar>Mostrar todos</button></div>
    <section class="indicadores">
      <button type="button" class="indicador" data-atalho="urgentes"><span>Urgentes abertos</span><strong data-n="urgentes"></strong></button>
      <button type="button" class="indicador" data-atalho="atrasados"><span>Fora do prazo</span><strong data-n="atrasados"></strong></button>
      <div class="indicador"><span>Aguardando triagem</span><strong data-n="triagem"></strong></div>
      <div class="indicador"><span>Abertos</span><strong data-n="abertos"></strong></div>
    </section>
    <div id="quadro"></div>`;
  }

  const miniaturas = (fotos) => fotos.length ? `<div class="miniaturas">${fotos.map((f) => `<a href="${f}" target="_blank" rel="noopener"><img src="${f}" alt="Foto anexada"></a>`).join("")}</div>` : "";
  const campoFotos = `<label class="campo">Fotos <small class="suave">ficam só no seu navegador</small><input type="file" name="fotos" accept="image/*" multiple></label>`;

  function ficha(c) {
    const fim = c.status === "concluido";
    return `<article class="chamado">
      <header class="chamado-topo"><p class="suave">${protocolo(c.id)} · <a class="condo-link" href="#condominios/${c.predio_id}">${seloCondo(c.predio_id)}</a> ${posicao(c)}</p>
        <h1>${esc(c.resumo)}</h1>
        <p class="chamado-selos"><span class="selo selo-situacao">${rotulo(c.status)}</span> ${urgencia(c.urgencia)} <span class="selo">${rotulo(c.garantia)}</span> ${selosRisco(c)}</p></header>
      ${fim ? `<section class="encerramento"><p><strong>${D.desfechos[c.desfecho]}</strong>${c.causa ? ` · ${D.causas[c.causa]}` : ""}</p><p class="citacao">${esc(c.motivo)}</p><p class="suave">Encerrado por ${esc(c.encerrado_por)} em ${quando(c.encerrado_em)}.</p></section>` : ""}
      <div class="chamado-acoes">
        ${c.status === "em_revisao" ? `<button class="botao" form="revisao">${icone("check")}Aprovar</button>` : ""}
        ${c.status === "aprovado" ? `<button type="button" class="botao" data-status-para="em_atendimento" data-id="${c.id}">Iniciar atendimento</button>` : ""}
        <button type="button" class="botao botao-contorno" data-ir-andamento>Registrar andamento</button>
        ${!fim ? `<details class="acao" data-acao="encerrar"><summary class="botao ${c.status === "em_atendimento" ? "" : "botao-contorno"}">Concluir chamado</summary>
          <form class="acao-form" data-form="encerrar">
            <fieldset class="campo"><legend>Resultado</legend><div class="escolhas">${Object.entries(D.desfechos).map(([v, n]) => `<label><input type="radio" name="desfecho" value="${v}" required> ${n}</label>`).join("")}</div></fieldset>
            <label class="campo so-nao-procede">Por que não é responsabilidade da construtora<select name="causa">${opcoes([["", "Selecione"], ...Object.entries(D.causas)])}</select></label>
            <label class="campo">Motivo <small class="suave">o morador vai ler este texto</small><textarea name="motivo" rows="3" minlength="10" maxlength="1000" required placeholder="O que foi verificado e o que foi feito, ou por que não será atendido"></textarea></label>
            ${campoFotos}<p class="erro-acao" role="alert" hidden></p><button class="botao">Confirmar conclusão</button>
          </form></details>`
        : `<details class="acao" data-acao="reabrir"><summary class="botao botao-contorno">Reabrir chamado</summary>
          <form class="acao-form" data-form="reabrir"><label class="campo">Motivo da reabertura<textarea name="motivo" rows="2" minlength="10" maxlength="1000" required></textarea></label><button class="botao">Reabrir e voltar à triagem</button></form></details>`}
        ${["aprovado", "em_atendimento"].includes(c.status) ? `<button type="button" class="botao-texto" data-status-para="${c.status === "aprovado" ? "em_revisao" : "aprovado"}" data-id="${c.id}">Voltar para ${c.status === "aprovado" ? "triagem" : "aprovado"}</button>` : ""}
      </div>
      <dl class="chamado-dados">
        <div><dt>Solicitante</dt><dd>${esc(c.nome)}<span class="detalhe-linha">${esc(c.contato)}</span></dd></div>
        <div><dt>Equipe</dt><dd>${esc(c.equipe)}</dd></div>
        <div><dt>Atender até</dt><dd>${quando(c.prazo)} ${["em_revisao", "aprovado"].includes(c.status) ? prazo(c) : ""}</dd></div>
        <div><dt>Garantia</dt><dd>${rotulo(c.garantia)}${c.garantia_ate ? `<span class="detalhe-linha">até ${data(c.garantia_ate, { dateStyle: "short" })}</span>` : ""}</dd></div>
      </dl>
      <section class="bloco"><h2>Relato</h2><p class="citacao">${esc(c.descricao)}</p>
        ${c.respostas.length ? `<dl>${c.respostas.map(([p, r]) => `<dt>${esc(p)}</dt><dd>${esc(r)}</dd>`).join("")}</dl>` : ""}
        ${c.perguntas.length ? `<p class="suave">Ainda sem resposta: ${esc(c.perguntas.join(" / "))}</p>` : ""}
        ${miniaturas(c.fotos)}</section>
      <details class="bloco classificacao" ${c.status === "em_revisao" ? "open" : ""}>
        <summary><h2>Classificação</h2><span class="suave">${rotulo(c.categoria)} · ${rotulo(c.urgencia)}</span></summary>
        <form id="revisao" data-form="revisao">
          ${c.sugestao ? `<p class="sugestao">IA sugeriu: ${rotulo(c.sugestao.categoria)} · ${rotulo(c.sugestao.urgencia)}</p>` : ""}
          <label class="campo">Categoria<select name="categoria">${opcoes(CATEGORIAS.map((x) => [x, rotulo(x)]), c.categoria)}</select></label>
          <fieldset class="campo"><legend>Urgência</legend><div class="opcoes">${URGENCIAS.map((u) => `<label data-u="${u}"><input type="radio" name="urgencia" value="${u}" ${u === c.urgencia ? "checked" : ""}><span>${rotulo(u)}</span></label>`).join("")}</div></fieldset>
          <label class="campo">Resumo<textarea name="resumo" rows="2" maxlength="1000" required>${esc(c.resumo)}</textarea></label>
          <label class="campo">Observação interna<textarea name="nota" rows="2" maxlength="1000">${esc(c.nota)}</textarea></label>
          <button class="botao botao-contorno">${c.status === "em_revisao" ? "Aprovar" : "Salvar correção"}</button>
          <p class="suave"><small>Equipe, prazo e garantia são recalculados pelo código.</small></p>
        </form></details>
      <section class="bloco"><h2>Histórico do chamado</h2><ol class="linha-tempo">
        <li><p class="lt-cabeca"><strong>Abertura</strong><span>${esc(c.nome)} · ${rotulo(c.canal)}</span><time>${carimbo(c.criado_em)}</time></p><p>${esc(c.descricao)}</p></li>
        ${c.eventos.map((e) => `<li class="${e.tipo === "sistema" ? "automatico" : "manual"}"><p class="lt-cabeca"><strong>${D.andamentos[e.tipo] ?? "Registro"}</strong><span>${esc(e.autor)}</span><span class="selo ${e.publico ? "selo-publico" : ""}">${e.publico ? "Morador vê" : "Interno"}</span><time>${carimbo(e.criado_em)}</time></p>
          ${e.agendado_para ? `<p><strong>Para ${carimbo(e.agendado_para)}</strong></p>` : ""}<p>${esc(e.texto)}</p>${miniaturas(e.fotos)}</li>`).join("")}
        </ol>
        <form class="acao-form andamento" data-form="andamento" data-andamento><h3>Registrar andamento</h3>
          <div class="dupla"><label class="campo">Ação<select name="tipo">${opcoes(Object.entries(D.andamentos))}</select></label><label class="campo so-visita">Data e hora da visita<input type="datetime-local" name="agendado_para"></label></div>
          <label class="campo">Descrição<textarea name="texto" rows="3" minlength="5" maxlength="2000" required placeholder="O que foi feito, combinado ou está faltando"></textarea></label>
          ${campoFotos}
          <fieldset class="campo"><legend>Quem vê</legend><div class="escolhas"><label><input type="radio" name="publico" value="0" checked> Só a equipe</label><label><input type="radio" name="publico" value="1"> Equipe e morador</label></div></fieldset>
          <button class="botao">Registrar</button>
          <p class="suave"><small>No app, o registro não pode ser editado nem apagado: o banco recusa.</small></p>
        </form></section></article>`;
  }

  function abrir(id, acao) {
    const c = chamados.find((x) => x.id === Number(id));
    if (!c) return;
    const corpo = $("[data-gaveta-corpo]");
    const rolagem = aberto === c.id ? corpo.scrollTop : 0;
    aberto = c.id;
    corpo.innerHTML = ficha(c);
    $("[data-gaveta-titulo]").textContent = protocolo(c.id);
    $("[data-gaveta]").hidden = false;
    corpo.scrollTop = rolagem;
    const bloco = acao && $(`[data-acao=${acao}]`, corpo);
    if (bloco) { bloco.open = true; bloco.scrollIntoView({ block: "start" }); }
  }

  function fechar() {
    $("[data-gaveta]").hidden = true;
    $("[data-gaveta-corpo]").innerHTML = "";
    aberto = null;
  }

  // ---------- condomínios ----------
  const estado = (e) => `<span class="estado" data-e="${e}">${icone(e === "normal" ? "check" : "alerta")}${rotulo(e)}</span>`;
  const gravidade = ["normal", "atencao", "sem_sinal", "critico"];

  function telaCondominios() {
    const linhas = D.predios.map((p) => {
      const meus = chamados.filter((c) => c.predio_id === p.id);
      const pior = (tipo) => reservatorios.filter((r) => r.predio_id === p.id && r.tipo === tipo)
        .sort((a, b) => gravidade.indexOf(b.estado) - gravidade.indexOf(a.estado) || a.nivel - b.nivel)[0];
      return { p, urgentes: meus.filter(urgenteAberto).length, atrasados: meus.filter(atrasado).length, abertos: meus.filter(aberta).length, agua: pior("agua"), gas: pior("gas") };
    }).sort((a, b) => b.urgentes - a.urgentes || b.atrasados - a.atrasados);
    const nivel = (r) => r ? `<span class="num">${r.nivel}%</span> ${estado(r.estado)}` : `<span class="suave">sem tanque</span>`;
    return `<header class="barra"><div><h1>Condomínios</h1><p class="suave">Ordenados por urgência. Os níveis mostram o pior reservatório de cada tipo.</p></div></header>
      <div class="rolagem"><table class="tabela"><thead><tr><th>Condomínio</th><th>Urgentes</th><th>Fora do prazo</th><th>Abertos</th><th>Água</th><th>Gás</th></tr></thead><tbody>
      ${linhas.map((x) => `<tr class="${x.urgentes ? "linha-urgente" : ""}"><td class="celula-chamado"><a href="#condominios/${x.p.id}">${esc(nomeCondo(x.p.id))}</a><span class="detalhe-linha">${x.p.torres.join(", ")} · entregue em ${dia(x.p.data_entrega)}</span></td>
        <td data-titulo="Urgentes"><span class="num ${x.urgentes ? "critico" : ""}">${x.urgentes}</span></td><td data-titulo="Fora do prazo"><span class="num">${x.atrasados}</span></td><td data-titulo="Abertos"><span class="num">${x.abertos}</span></td>
        <td data-titulo="Água">${nivel(x.agua)}</td><td data-titulo="Gás">${nivel(x.gas)}</td></tr>`).join("")}</tbody></table></div>`;
  }

  function curva(r) {
    const x = (i) => (i * 300) / (r.pontos.length - 1);
    const y = (v) => 64 - (v * 60) / 100 - 2;
    return `<svg class="curva" viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label="Últimas 24 horas">
      <line class="limite" x1="0" x2="300" y1="${y(r.limites.critico)}" y2="${y(r.limites.critico)}"/>
      <polyline points="${r.pontos.map(([, v], i) => `${x(i)},${y(v)}`).join(" ")}"/>
      ${r.pontos.map(([t, v], i) => `<rect class="alvo" x="${x(i) - 3}" width="6" height="64"><title>${quando(t)}: ${v}%</title></rect>`).join("")}</svg>`;
  }

  function telaCondominio(id) {
    if (!PREDIOS[id]) return telaCondominios();
    const meus = ordenar(chamados.filter((c) => c.predio_id === id && aberta(c)));
    return `<p><a href="#condominios">← Condomínios</a></p><header class="barra"><div><h1>${esc(nomeCondo(id))}</h1></div></header>
      <div class="reservatorios">${reservatorios.filter((r) => r.predio_id === id).map((r) => `<article class="cartao reservatorio" data-e="${r.estado}">
        <header><h3>${icone(r.tipo === "agua" ? "gota" : "gas")}${esc(r.nome)}</h3>${estado(r.estado)}</header>
        <p class="nivel"><strong>${r.nivel}%</strong><span class="suave">de ${r.capacidade}</span></p>
        <svg class="medidor" viewBox="0 0 100 6" preserveAspectRatio="none"><rect class="trilho" width="100" height="6"/><rect class="cheio" width="${r.nivel}" height="6"/></svg>
        ${curva(r)}<p class="legenda"><span>24 h · linha tracejada: crítico (${r.limites.critico}%)</span><span class="selo">dado simulado</span></p></article>`).join("")}</div>
      <h2>Chamados abertos</h2>${meus.length ? `<ul>${meus.map((c) => `<li><a href="#" data-abrir="${c.id}">${protocolo(c.id)} · ${esc(c.resumo)}</a> ${urgencia(c.urgencia)}</li>`).join("")}</ul>` : `<p class="suave">Nenhum chamado aberto.</p>`}`;
  }

  // ---------- morador ----------
  const chips = (lista, alvo) => `<div class="exemplos">${lista.map((t) => `<button type="button" data-exemplo="${alvo}">${esc(t)}</button>`).join("")}</div>`;
  const sos = `<a class="faixa-sos" href="tel:193"><span class="faixa-sos-icone">${icone("alerta")}</span><span><strong>Cheiro de gás, fogo, faísca ou algo caindo?</strong><br>Saia do local e ligue 193 antes de preencher.</span><span class="faixa-sos-acao">${icone("telefone")}193</span></a>`;

  function telaMorador() {
    return `<section class="heroi"><h1>Abertura de chamado</h1><p>Você é o morador. Escolha um exemplo (resposta real do Claude, gravada) ou escreva o seu (simulação por palavras-chave).</p></section>${sos}
      <form class="cartao" data-form="abrir">
        <div class="linha">
          <label class="campo">Condomínio<select name="predio_id" required>${opcoes(D.predios.map((p) => [p.id, nomeCondo(p.id)]), "jatoba")}</select></label>
          <label class="campo">Unidade <input name="unidade" maxlength="40" required value="302"></label>
        </div>
        <label class="campo">Descrição do problema<textarea name="descricao" rows="3" maxlength="500" required placeholder="O que aconteceu, onde e desde quando"></textarea></label>
        ${chips(Object.keys(D.gravacoes.relatos), "descricao")}
        <label class="campo">Seu nome <small class="suave">não use dados reais</small><input name="nome" maxlength="80" required value="Visitante"></label>
        <button class="botao botao-cheio">${icone("enviar")}<span>Registrar chamado</span></button>
      </form>`;
  }

  function telaProtocolo(c) {
    const publicos = c.eventos.filter((e) => e.publico);
    return `<section class="heroi"><h1>Chamado ${protocolo(c.id)} registrado</h1><p>${seloCondo(c.predio_id)} ${posicao(c)}</p></section>
      ${c.emergencia ? `<div class="faixa-sos"><span class="faixa-sos-icone">${icone("alerta")}</span><span><strong>Isto é uma emergência.</strong><br>${c.riscos.map((r) => D.orientacoes[r]).join(" ") || "Ligue 193."}</span></div>` : ""}
      <div class="cartao"><p><span class="selo selo-situacao">${rotulo(c.status)}</span> ${urgencia(c.urgencia)} <span class="selo">${rotulo(c.categoria)}</span> ${selosRisco(c)}</p>
        <p class="suave">Resumo que a equipe recebe:</p><p>${esc(c.resumo)}</p>
        <p class="suave">Equipe: ${esc(c.equipe)} · atender até ${quando(c.prazo)} · garantia: ${rotulo(c.garantia)}</p>
        <p class="origem-ia">${c.origem === "gravada" ? `Análise: resposta real do ${esc(D.gravacoes.modelo)}, gravada. ` : "Análise: simulação por palavras-chave. "}Emergência, prazo e garantia são decididos pelo código.</p></div>
      ${c.perguntas.length ? `<form class="cartao" data-form="responder" data-id="${c.id}"><h2>Para a equipe chegar preparada</h2>${c.perguntas.map((p, i) => `<label class="campo">${esc(p)}<input name="r${i}" maxlength="200"></label>`).join("")}<button class="botao">Enviar respostas</button></form>` : ""}
      ${publicos.length ? `<div class="cartao"><h2>Acompanhamento</h2><ol class="linha-tempo">${publicos.map((e) => `<li><p class="lt-cabeca"><strong>${D.andamentos[e.tipo] ?? "Registro"}</strong><time>${carimbo(e.criado_em)}</time></p><p>${esc(e.texto)}</p>${miniaturas(e.fotos)}</li>`).join("")}</ol></div>` : ""}
      <p><a class="botao" href="#equipe">Ver como a construtora recebe →</a> <a class="botao botao-contorno" href="#morador" data-outro>Abrir outro chamado</a></p>`;
  }

  function responderDuvida(pergunta) {
    const gravada = D.gravacoes.perguntas[pergunta];
    if (gravada) return { pergunta, ...gravada, origem: "gravada" };
    const palavras = normalizar(pergunta).split(/\W+/).filter((p) => p.length > 3);
    const [trecho, pontos] = D.manual.map((t) => [t, palavras.filter((p) => normalizar(t).includes(p.slice(0, 5))).length]).sort((a, b) => b[1] - a[1])[0];
    return { pergunta, origem: "simulada", texto: pontos ? "Este é o trecho do manual mais parecido com a sua pergunta." : "O manual não cobre isso.", trechos: pontos ? [trecho] : [] };
  }

  function telaDuvidas() {
    return `<section class="heroi"><h1>Dúvidas sobre o imóvel</h1><p>A resposta vem só do manual do proprietário, com o trecho citado.</p></section>
      <form class="cartao" data-form="duvida"><label class="campo">Sua pergunta<input name="pergunta" maxlength="200" required></label>${chips(Object.keys(D.gravacoes.perguntas), "pergunta")}<button class="botao">Perguntar</button></form>
      ${duvida ? `<div class="cartao"><h2>${esc(duvida.pergunta)}</h2><p>${esc(duvida.texto)}</p>${duvida.trechos.map((t) => `<p class="suave">Trecho do manual:</p><p class="citacao">${esc(t)}</p>`).join("")}
        <p class="origem-ia">${duvida.origem === "gravada" ? "Resposta real do Claude, gravada." : "Simulação por palavras-chave."}</p></div>` : ""}`;
  }

  // ---------- rotas ----------
  function desenhar() {
    const [rota, parametro] = location.hash.slice(1).split("/");
    const equipe = rota === "equipe" || rota === "condominios";
    document.body.className = equipe ? "painel" : "morador";
    $$("[data-so]").forEach((el) => (el.hidden = el.dataset.so !== (equipe ? "painel" : "morador")));
    const tela = rota === "equipe" ? telaEquipe()
      : rota === "condominios" ? (parametro ? telaCondominio(parametro) : telaCondominios())
      : rota === "duvidas" ? telaDuvidas()
      : ultimo ? telaProtocolo(ultimo) : telaMorador();
    const faixa = `<div class="faixa-demo"><a href="/projetos">← Projetos</a>
      <span><strong>Demonstração.</strong> A IA é simulada e nada sai do seu navegador. Dados fictícios; recarregar recomeça.</span>
      ${equipe ? "" : `<a href="#equipe">Ver o lado da construtora →</a>`}</div>`;
    // a tela entra direto no contêiner: o CSS do app espera #quadro como filho de .conteudo
    const raiz = $("[data-raiz]");
    raiz.className = equipe ? "conteudo" : "";
    raiz.style.cssText = equipe ? "" : "max-width:40rem;margin:0 auto;padding:1.25rem 1rem 4rem";
    raiz.innerHTML = faixa + (equipe ? `<div id="urgencias">${faixaUrgencias()}</div>` : "") + tela;
    $$("nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#${rota || "morador"}`));
    $$("nav a[aria-current]").forEach((a) => a.setAttribute("aria-current", "page"));
    atualizarQuadro();
  }

  function atualizarTudo() {
    if ($("#quadro")) { $("#urgencias").innerHTML = faixaUrgencias(); atualizarQuadro(); }
    else desenhar();
    if (aberto) abrir(aberto);
  }

  function avisar(texto) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = texto;
    $(".avisos-flutuantes").append(el);
    setTimeout(() => el.remove(), 4000);
  }

  function mudarStatus(c, status) {
    if (status === c.status) return;
    evento(c, `Situação: ${rotulo(c.status)} → ${rotulo(status)}`);
    if (status === "em_atendimento") evento(c, "Atendimento iniciado.", { publico: true });
    c.status = status;
    atualizarTudo();
  }

  async function mover(id, status) {
    const c = chamados.find((x) => x.id === Number(id));
    if (status === c.status) return;
    if (status === "concluido") { atualizarTudo(); return abrir(c.id, "encerrar"); }
    if (c.status === "concluido") { atualizarTudo(); return abrir(c.id, "reabrir"); }
    if (c.status === "em_revisao") {
      const janela = $("[data-confirmar]");
      janela.returnValue = "";
      janela.showModal();
      await new Promise((ok) => janela.addEventListener("close", ok, { once: true }));
      if (janela.returnValue !== "sim") return atualizarTudo();
      evento(c, "Chamado aprovado.", { publico: true });
    }
    mudarStatus(c, status);
  }

  // ---------- eventos ----------
  document.addEventListener("click", (e) => {
    const alvo = e.target.closest("[data-abrir],[data-fechar],[data-status-para],[data-ver],[data-limpar],[data-atalho],[data-exemplo],[data-ir-andamento],[data-outro],button[data-tema]");
    if (!alvo) return;
    if (alvo.dataset.abrir) { e.preventDefault(); abrir(alvo.dataset.abrir); }
    else if (alvo.hasAttribute("data-fechar")) fechar();
    else if (alvo.dataset.statusPara) mudarStatus(chamados.find((c) => c.id === Number(alvo.dataset.id)), alvo.dataset.statusPara);
    else if (alvo.dataset.ver) { visao = alvo.dataset.ver; atualizarQuadro(); }
    else if (alvo.hasAttribute("data-limpar")) { Object.keys(filtros).forEach((k) => (filtros[k] = "")); desenhar(); }
    else if (alvo.dataset.atalho) { filtros.status = alvo.dataset.atalho; desenhar(); }
    else if (alvo.dataset.exemplo) $(`[name=${alvo.dataset.exemplo}]`).value = alvo.textContent;
    else if (alvo.hasAttribute("data-ir-andamento")) {
      const form = $("[data-andamento]");
      form.scrollIntoView({ block: "center" });
      $("textarea", form).focus({ preventScroll: true });
    } else if (alvo.hasAttribute("data-outro")) { ultimo = null; if (location.hash === "#morador") desenhar(); }
    else if (alvo.matches("button[data-tema]")) {
      const tema = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
      document.documentElement.dataset.tema = tema;
      try { localStorage.setItem("triagem-tema", tema); } catch {}
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && aberto && !$("[data-confirmar]").open) fechar(); });
  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-busca]")) { filtros.busca = e.target.value; atualizarQuadro(); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.campo) { filtros[e.target.dataset.campo] = e.target.value; $("#urgencias").innerHTML = faixaUrgencias(); atualizarQuadro(); }
    if (e.target.dataset.mover) mover(e.target.dataset.mover, e.target.value);
  });
  document.addEventListener("dragstart", (e) => {
    const item = e.target.closest?.(".ficha");
    if (item) e.dataTransfer.setData("text/plain", item.dataset.item);
  });
  document.addEventListener("dragover", (e) => { if (e.target.closest?.("[data-coluna]")) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    const coluna = e.target.closest?.("[data-coluna]");
    const id = e.dataTransfer.getData("text/plain");
    if (coluna && id) { e.preventDefault(); mover(id, coluna.dataset.coluna); }
  });

  document.addEventListener("submit", (e) => {
    const tipo = e.target.dataset.form;
    if (!tipo) return; // o <dialog> usa method="dialog"
    e.preventDefault();
    const form = new FormData(e.target);
    const v = Object.fromEntries(form);
    const fotos = form.getAll("fotos").filter((f) => f.size).slice(0, 5).map((f) => URL.createObjectURL(f));
    if (tipo === "abrir") {
      const r = classificar(v.descricao);
      const torre = PREDIOS[v.predio_id].torres[0];
      ultimo = novo({
        predio_id: v.predio_id, torre, unidade: v.unidade, nome: v.nome, descricao: v.descricao, resumo: r.resumo,
        categoria: r.categoria, urgencia: r.urgencia, riscos: r.riscos, perguntas: r.perguntas, origem: r.origem,
        sugestao: { categoria: r.categoria, urgencia: r.urgencia },
      });
      desenhar();
      return window.scrollTo(0, 0);
    }
    if (tipo === "duvida") { duvida = responderDuvida(v.pergunta.trim()); return desenhar(); }
    if (tipo === "responder") {
      const c = chamados.find((x) => x.id === Number(e.target.dataset.id));
      c.respostas = c.perguntas.map((p, i) => [p, v[`r${i}`]]).filter(([, r]) => r);
      const novos = detectar(...c.respostas.map(([, r]) => r));
      if (novos.length) { c.riscos = [...new Set([...c.riscos, ...novos])]; c.urgencia = "emergencia"; encaminhar(c); }
      c.perguntas = [];
      desenhar();
      return avisar(novos.length ? "Pela sua resposta, o chamado virou emergência." : "Respostas registradas.");
    }
    const c = chamados.find((x) => x.id === aberto);
    if (tipo === "revisao") {
      const antes = `${rotulo(c.categoria)} / ${rotulo(c.urgencia)}`;
      Object.assign(c, { categoria: v.categoria, urgencia: v.urgencia, resumo: v.resumo, nota: v.nota });
      encaminhar(c);
      evento(c, `Classificação: ${antes} → ${rotulo(c.categoria)} / ${rotulo(c.urgencia)}`, { autor: "você" });
      if (c.status === "em_revisao") { c.status = "aprovado"; evento(c, "Chamado aprovado.", { publico: true, autor: "você" }); }
    } else if (tipo === "andamento") {
      evento(c, v.texto, { tipo: v.tipo, autor: "você", publico: v.publico === "1", fotos, agendado_para: v.tipo === "visita_agendada" && v.agendado_para ? new Date(v.agendado_para) : null });
    } else if (tipo === "encerrar") {
      if (v.desfecho === "nao_procede" && !v.causa) {
        const erro = $(".erro-acao", e.target);
        erro.textContent = "Escolha por que não é responsabilidade da construtora.";
        erro.hidden = false;
        return;
      }
      Object.assign(c, { status: "concluido", desfecho: v.desfecho, causa: v.desfecho === "nao_procede" ? v.causa : null, motivo: v.motivo, encerrado_por: "você", encerrado_em: new Date() });
      evento(c, `Chamado encerrado: ${D.desfechos[v.desfecho]}. Motivo: ${v.motivo}`, { publico: true, autor: "você", fotos });
    } else if (tipo === "reabrir") {
      evento(c, `Chamado reaberto. Motivo: ${v.motivo}`, { publico: true, autor: "você" });
      Object.assign(c, { status: "em_revisao", desfecho: null, causa: null, motivo: null });
    }
    atualizarTudo();
    avisar("Registrado.");
  });

  addEventListener("hashchange", () => { fechar(); desenhar(); window.scrollTo(0, 0); });
  desenhar();
})();
