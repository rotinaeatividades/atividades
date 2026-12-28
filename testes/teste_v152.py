"""V1.00.52 (PC): divisória de arrastar também no lado esquerdo do painel; cada lado com a sua largura. Só dados fictícios."""
import os
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)
DB = """() => { const h = iso(today0()); db = normalizeDb({ cores: { 'Residencial Alfa': '#2e7df3' }, atividades: [
    { id: 'a1', titulo: 'Enviar projeto', projeto: 'Residencial Alfa', data: h, criadaEm: 1 },
    { id: 'w1', titulo: 'Acompanhar o endosso do seguro do empreendimento', projeto: 'Residencial Alfa', data: h, criadaEm: 1, aguardando: { quem: 'Fulano de Tal', desde: h, ate: h } }] });
  document.getElementById('overlay').hidden = true; render(); }"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    pg = br.new_context(viewport={"width": 1366, "height": 768}).new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    def abrir(): pg.goto(PC); pg.wait_for_timeout(500); pg.evaluate(DB)
    abrir()
    ok(pg.evaluate("APP_VERSAO") == "V1.00.52", "PC mostra V1.00.52")
    larg = lambda: [round(pg.locator(s).bounding_box()["width"]) for s in ("#agCol", "main", "#rdCol")]
    W = lambda: pg.viewport_size["width"]
    def arrasta(lado, dx, foto=None):
        x = larg()[0] - 1 if lado == "esq" else W() - larg()[2]
        pg.mouse.move(x, 500); pg.mouse.down(); pg.mouse.move(x + dx, 500, steps=5)
        if foto: pg.wait_for_timeout(200); ok(not pg.locator("#dica").is_visible(), "A dica some enquanto arrasta"); pg.screenshot(path=f"{OUT}/{foto}.png")
        pg.mouse.up()

    ok(larg() == [330, 706, 330], f"Começa como antes {larg()}")
    ok(pg.evaluate("() => { const e = document.elementFromPoint(329, 500); return e.id + '|' + getComputedStyle(e).cursor; }") == "divEsq|col-resize", "Na divisória da esquerda, o cursor vira ↔")
    arrasta("esq", 100, "v152_divisoria_esq_1366"); ok(larg() == [430, 606, 330], f"Arrastar para a direita aumenta só o ⏳ Aguardando {larg()}")
    arrasta("dir", 60); ok(larg() == [430, 666, 270], f"A direita muda sozinha {larg()}")
    arrasta("esq", -50); ok(larg() == [380, 716, 270], f"A esquerda muda sozinha {larg()}")
    pg.evaluate("render()"); abrir(); ok(larg() == [380, 716, 270], "Fechar e abrir: lembra as duas larguras")
    ok(pg.evaluate("!/ladoEsq|ladoDir/.test(JSON.stringify(db))"), "As larguras não vão para o atividades.json")
    pg.locator(".wbtn[data-w='-1']").click(); ok(larg() == [400, 676, 290], f"Botão −: os dois lados crescem {larg()}")
    pg.locator(".wbtn[data-w='1']").click(); ok(larg() == [380, 716, 270], f"Botão +: os dois lados diminuem {larg()}")
    arrasta("esq", 900); ok(larg() == [696, 400, 270], f"Limite: o dia fica com pelo menos 400px {larg()}")
    arrasta("esq", -900); ok(larg() == [250, 846, 270], f"Limite: a esquerda fica com pelo menos 250px {larg()}")
    pg.mouse.click(249, 500); ok(larg()[0] == 250, "Um clique só não muda nada")
    pg.mouse.dblclick(249, 500); ok(larg() == [330, 766, 270], f"Duplo clique na esquerda: só ela volta ao original {larg()}")
    pg.mouse.dblclick(W() - 270, 500); ok(larg() == [330, 706, 330], "Duplo clique na direita: volta também")
    # larguras escolhidas no monitor grande e janela menor no notebook
    pg.set_viewport_size({"width": 1920, "height": 900}); arrasta("esq", 270); arrasta("dir", -270); ok(larg() == [600, 720, 600], f"Monitor grande {larg()}")
    pg.set_viewport_size({"width": 1366, "height": 768}); ok(larg() == [600, 400, 366], f"No notebook o dia continua com 400px {larg()}")
    a = larg(); arrasta("esq", -100); b = larg(); ok(b == [a[0] - 100, a[1] + 100, a[2]], f"No notebook, arrastar a esquerda não mexe na direita {a} → {b}")
    for m, t in (("view.modo = '3d'", "3 dias"), ("view.modo = 'painel'; view.aba = 'gas'", "Financeiro")):
        pg.evaluate(m + "; render()"); ok(not pg.locator("#divEsq").is_visible() and not pg.locator("#divDir").is_visible(), f"{t}: as divisórias não aparecem")
    ok(not erros, f"Sem erros na tela {erros[:2]}"); br.close()
print("RESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): {falhas}")
