"""Gera projetos/index.html a partir de projetos.json. Uso: python3 ferramentas/gerar_projetos.py"""
import json, pathlib, re
from html import escape as e
R = pathlib.Path(__file__).resolve().parent.parent
ps = json.loads((R / "ferramentas/projetos.json").read_text("utf-8"))
t = lambda p, i: f'<span class="pt-only">{e(p)}</span><span class="en-only">{e(i)}</span>'
TIPOS = {"ia": ("Inteligência artificial", "Artificial intelligence"), "sistema": ("Sistemas e sites", "Systems and websites"), "qualidade": ("Qualidade", "Quality")}
def cartao(p):
    assert set(p["tipos"]) <= set(TIPOS), p["id"]
    fora = ' target="_blank" rel="noopener"' if p["link"].startswith("http") else ""
    fig = f'<span class="figura"><img src="/assets/img/{p["figura"]}" alt="" loading="lazy"></span>' if p.get("figura") else '<span class="figura"></span>'
    return f'''    <li data-tipos="{" ".join(p["tipos"])}"><a href="{p["link"]}"{fora} data-cor="{p["cor"]}" style="--fundo:{p["cor"]};--texto:{p["texto"]}">
      {fig}
      <h2>{t(*p["problema"])}</h2><p>{t(*p["resumo"])}</p><small>{t(*p["detalhe"])}</small>
    </a></li>'''
usados = [k for k in TIPOS if any(k in p["tipos"] for p in ps)]
filtros = f'<button type="button" data-filtro="todos" aria-pressed="true">{t("Todos", "All")}</button>' + "".join(f'<button type="button" data-filtro="{k}" aria-pressed="false">{t(*TIPOS[k])}</button>' for k in usados)
ini = (R / "index.html").read_text("utf-8")
icone = re.search(r'<link rel="icon"[^>]*>', ini)[0]
chegada = re.search(r'<script>try\{.*?</script>', ini)[0]
rodape = re.search(r'<footer.*?</footer>', ini, re.S)[0]
T, D = "Todos os projetos | João Andrade", "Projetos de João Andrade em IA aplicada, sistemas e qualidade. Cada um começou com um problema real."
(R / "projetos").mkdir(exist_ok=True)
(R / "projetos/index.html").write_text(f'''<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{T}</title>
<meta name="description" content="{D}">
<link rel="canonical" href="https://devjoaoandrade.com/projetos">
<meta property="og:type" content="website">
<meta property="og:url" content="https://devjoaoandrade.com/projetos">
<meta property="og:title" content="{T}">
<meta property="og:description" content="{D}">
<meta property="og:image" content="https://devjoaoandrade.com/assets/profileimage.jpeg">
{icone}
<meta name="theme-color" content="#0c1820">
<link rel="preload" href="/assets/fonts/mona-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
{chegada}
</head>
<body>
<a class="pular" href="#lista">{t("Ir para a lista", "Skip to the list")}</a>
<header class="barra">
  <a class="nome" href="/">João Andrade</a>
  <a href="/projetos" aria-current="page">{t("Projetos", "Projects")}</a>
  <a class="some" href="/#trabalho">{t("Como trabalho", "How I work")}</a>
  <a class="some" href="/#sobre">{t("Sobre", "About")}</a>
  <a href="#contato">{t("Contato", "Contact")}</a>
  <button type="button" id="langToggle" aria-label="View in English">EN</button>
</header>
<main>
<section class="capa" data-barra="#ffffff" data-fundo="#0c1820">
  <h1>{t("Todos os projetos", "All projects")}</h1>
  <p>{t("Cada um começou com um problema. Os próximos entram aqui assim que ficarem prontos.", "Each one started with a problem. The next ones will be added here as soon as they are ready.")}</p>
  <div class="filtros" role="group" aria-label="Filtrar projetos">{filtros}</div>
</section>
<section data-barra="#ffffff" data-fundo="#0c1820" id="lista">
  <ul class="mural">
{chr(10).join(cartao(p) for p in ps)}
  </ul>
</section>
</main>
{rodape}
<script src="/assets/base.js"></script>
</body>
</html>
''', "utf-8")
print(len(ps), "projetos")
