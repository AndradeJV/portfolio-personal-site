# Como incluir um projeto

1. Acrescente um item em `projetos.json`, com textos em `[português, inglês]`.
2. Se houver figura, salve em `assets/img/` e informe o nome em `figura`. Sem figura, o cartão mostra só a cor e os textos.
3. `link` pode ser uma cena da página inicial (`/#id`), uma página própria (`/projetos/nome`) ou um endereço externo.
4. Rode `python3 ferramentas/gerar_projetos.py` e publique.

Tipos aceitos: `ia`, `sistema`, `qualidade`. Novos tipos entram em `TIPOS`, no gerador.
