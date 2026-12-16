"""V1.00.47 (PC) e V1.00.27 (celular): ⏳ Aguardando resposta.
1) O botão "+10" virou "Hoje": coloca a data da espera para hoje (mesmo tamanho dos outros botões), no PC e no celular.
2) Painel: na 1ª linha da coluna ⏳ AGUARDANDO RESPOSTA a barrinha de ícones (✏️ 📝 ⏳ …) ficava cortada atrás do título.
   Agora ela aparece dentro da própria linha, à direita, e todos os botões dá para clicar. A lista do dia continua igual.
Só dados fictícios."""
import os
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CEL = os.environ.get("CEL_HTML", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "index.html"))
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

W = lambda quem, desde, ate: {"quem": quem, "desde": desde, "ate": ate}
DB = {"versao": 1, "atividades": [
    {"id": "w1", "titulo": "Subir no sistema os documentos do Residencial Alfa e responder o e-mail", "projeto": "Residencial Alfa", "data": "2026-12-15", "aguardando": W("CAIXA", "2026-12-09", "2026-12-15")},
    {"id": "w2", "titulo": "Receber minuta do contrato", "projeto": "Residencial Beta", "data": "2026-12-15", "aguardando": W("JURÍDICO", "2026-12-10", "2026-12-18")},
    {"id": "w3", "titulo": "Retorno da vistoria", "projeto": "Residencial Alfa", "data": "2026-12-15", "aguardando": W("ENGENHARIA", "2026-12-11", "2026-12-22")},
    {"id": "n1", "titulo": "Atividade comum do dia", "projeto": "Residencial Beta", "data": "2026-12-15"},
    {"id": "n2", "titulo": "Outra atividade do dia", "projeto": "Residencial Alfa", "data": "2026-12-15"},
], "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#f39a2e"}}
RELOGIO = """(() => { const R = Date; const f = new R('2026-12-15T09:30:00').getTime();
  class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; })()"""

BARRA = """sel => { const it = document.querySelector(sel); const a = it.querySelector('.acts'); const bs = [...a.querySelectorAll('button')];
  const ri = it.getBoundingClientRect(), ra = a.getBoundingClientRect();
  return { n: bs.length, clicaveis: bs.filter(x => { const r = x.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && x.contains(e); }).length,
    dentro: ra.top >= ri.top - 1 && ra.bottom <= ri.bottom + 1, direita: ra.right <= ri.right + 1 && ra.left > ri.left + ri.width / 2, acima: ra.bottom <= ri.top + 5 }; }"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}); ctx.add_init_script(RELOGIO)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: d.dismiss())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); document.getElementById('overlay').hidden = true; view.modo = 'painel'; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.47", "PC mostra V1.00.47")
    I = pg.evaluate("() => Object.fromEntries(db.atividades.map(a => [a.titulo, a.id]))")

    print("--- 2) barrinha de ícones na 1ª linha do ⏳ Aguardando (painel, 1366x768)")
    ids = pg.evaluate("[...document.querySelectorAll('#agCol .item')].map(e => e.dataset.id)")
    ok(len(ids) == 3, "Coluna ⏳ mostra os 3 aguardando")
    prim = f"#agCol .item[data-id='{ids[0]}']"
    pg.hover(prim); pg.wait_for_timeout(150)
    r = pg.evaluate(BARRA, prim)
    ok(r["n"] >= 5 and r["clicaveis"] == r["n"], f"1ª linha: todos os {r['n']} ícones dá para clicar (antes: nenhum)")
    ok(r["dentro"] and r["direita"], "1ª linha: a barra fica dentro da própria linha, à direita")
    pg.screenshot(path=f"{OUT}/v147_aguardando_1a_linha_1366.png", clip={"x": 0, "y": 40, "width": 760, "height": 200})
    seg = f"#agCol .item[data-id='{ids[1]}']"
    pg.hover(seg); pg.wait_for_timeout(150)
    r = pg.evaluate(BARRA, seg)
    ok(r["clicaveis"] == r["n"] and r["acima"], "2ª linha continua como antes (barra por cima, sem cobrir o texto)")
    # clicar de verdade no ✏️ da 1ª linha
    pg.hover(prim); pg.wait_for_timeout(100)
    pg.locator(prim + " .acts .editbtn").click(); pg.wait_for_timeout(200)
    ok(pg.locator(prim + ".editing, #agCol .item.editing, .item.editing").count() >= 1 or pg.locator("input:focus, textarea:focus").count() == 1, "Clique no ✏️ da 1ª linha funciona (abre a edição)")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    pg.evaluate("render()")
    # lista do dia: 1ª linha igual a antes (barra acima, por cima do título do dia, clicável)
    dia = "#cal .day.today .items > .item:first-child"
    pg.hover(dia); pg.wait_for_timeout(150)
    r = pg.evaluate(BARRA, dia)
    ok(r["clicaveis"] == r["n"] and r["acima"], "Lista do dia: 1ª linha sem mudança (barra acima, toda clicável)")
    # janela ⏳ no modo 3 dias também está ok
    pg.evaluate("view.modo = '3d'; render()"); pg.click("#toggleSide"); pg.wait_for_timeout(250)
    js = "#side .item"
    pg.locator(js).first.hover(); pg.wait_for_timeout(150)
    r = pg.evaluate(BARRA, js)
    ok(r["clicaveis"] == r["n"], "Janela ⏳ (modo 3 dias): ícones da 1ª linha clicáveis")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    pg.evaluate("view.modo = 'painel'; render()"); pg.wait_for_timeout(150)

    print("--- 1) botão Hoje na janelinha do aguardando (PC)")
    w3 = I["Retorno da vistoria"]
    pg.click(f"#agCol .item[data-id='{w3}'] .wait-line"); pg.wait_for_timeout(200)
    textos = pg.evaluate("[...document.querySelectorAll('.pop .quick button')].map(b => b.textContent.trim())")
    ok(textos == ["+1 dia útil", "+5", "Hoje", "Zerar"], f"Botões: {textos}")
    larg = pg.evaluate("[...document.querySelectorAll('.pop .quick button')].map(b => Math.round(b.getBoundingClientRect().width))")
    alt = pg.evaluate("[...document.querySelectorAll('.pop .quick button')].map(b => Math.round(b.getBoundingClientRect().height))")
    ok(max(larg) - min(larg) <= 1 and len(set(alt)) == 1, f"Botões do mesmo tamanho ({larg})")
    ok(pg.evaluate("(() => { const b = [...document.querySelectorAll('.pop .quick button')][2]; return b.scrollWidth <= b.clientWidth; })()"), "Texto 'Hoje' cabe no botão")
    inp = pg.locator(".pop input[type=date]")
    pg.click(".pop .quick button:has-text('+5')"); pg.click(".pop .quick button:has-text('+5')")
    ok(inp.input_value() == "2026-12-30", f"+5 +5 soma 10 dias úteis (pula o Natal) → {inp.input_value()}")
    pg.click(".pop .quick button:has-text('Hoje')")
    ok(inp.input_value() == "2026-12-15", f"Hoje coloca a data de hoje → {inp.input_value()}")
    ok("0 dias úteis" in pg.locator(".pop .pr-info").inner_text(), "Informação mostra 0 dias úteis a partir de hoje")
    pg.click(".pop .quick button:has-text('+1 dia útil')")
    ok(inp.input_value() == "2026-12-16", "Depois do Hoje, +1 dia útil volta a contar de hoje")
    pg.click(".pop .quick button:has-text('Hoje')")
    pg.screenshot(path=f"{OUT}/v147_botao_hoje_1366.png")
    pg.click(".pop .btn.primary, .pop button:has-text('Salvar')"); pg.wait_for_timeout(250)
    ok(pg.evaluate(f"findTask('{w3}').aguardando.ate") == "2026-12-15", "Salvar grava a espera para hoje")
    ok(not erros, "Sem erros no PC " + str(erros[:2]))

    print("--- celular: botão Hoje")
    cx = br.new_context(viewport={"width": 390, "height": 844}); cx.add_init_script(RELOGIO)
    cel = cx.new_page(); ec = []; cel.on("pageerror", lambda e: ec.append(str(e)))
    cel.goto("file://" + os.path.abspath(CEL)); cel.wait_for_timeout(500)
    ok(cel.evaluate("APP_VERSAO") == "V1.00.27", "Celular mostra V1.00.27")
    h = cel.evaluate("prazoRapidoHtml('qb')")
    ok(">Hoje<" in h and ">+10<" not in h, "Celular: '+10' virou 'Hoje'")
    res = cel.evaluate("""() => { const box = document.createElement('div'); box.innerHTML = prazoRapidoHtml('qb'); document.body.appendChild(box);
      const inp = document.createElement('input'); inp.type = 'date'; document.body.appendChild(inp);
      ligarPrazoRapido(box, inp, '2026-12-15'); box.querySelector('[data-bd="5"]').click(); const a = inp.value;
      box.querySelector('[data-bd="h"]').click(); const b = inp.value; box.remove(); inp.remove(); return [a, b]; }""")
    ok(res == ["2026-12-22", "2026-12-15"], f"Celular: +5 e depois Hoje → {res}")
    ok(not ec, "Sem erros no celular " + str(ec[:2]))
    br.close()

print("\nRESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas))
