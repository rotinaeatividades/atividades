"""V1.00.39: barras de rolagem finas e escuras no app do PC · 🏆 prêmio do briefing: ao passar de 90% preenchido,
comemoração (confete + mensagem) uma única vez por briefing, troféu dourado com o percentual na lista
(cinza se cair abaixo de 90%) e placar "N de M briefings completos". Só dados fictícios."""
import os
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

PROJS = ["Residencial Alfa", "Residencial Beta", "Residencial Gama"]
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": f"a{i}", "titulo": f"Atividade {i}", "projeto": p, "data": "2026-12-11"} for i, p in enumerate(PROJS)],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#5fc77a", "Residencial Gama": "#e5c07b"}}

# preenche a fração pedida dos itens do briefing (na mesma ordem que o brProgresso conta)
PREENCHER = """([k, frac]) => {
  db.briefings = db.briefings || {}; const b = db.briefings[k] || (db.briefings[k] = novoBriefing({}));
  const itens = [];
  b.secoes.forEach(s => { if (s.tipo === "campos") s.campos.forEach(c => itens.push(v => c.v = v));
    else if (s.tipo === "tabela") itens.push(v => s.linhas = v ? [s.colunas.map(() => v)] : []);
    else itens.push(v => s.texto = v); });
  const n = Math.ceil(itens.length * frac - 1e-9);
  itens.forEach((f, i) => f(i < n ? "Dado fictício" : ""));
  return brProgresso(b).pct;
}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768})
    pg = ctx.new_page(); erros = []; dialogos = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: (dialogos.append(d.message), d.dismiss()))
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { localStorage.removeItem('brPremios'); db = normalizeDb(d); rollover(); document.getElementById('overlay').hidden = true; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.44", "PC mostra V1.00.44")

    print("--- barras de rolagem finas e escuras")
    css = pg.evaluate("[...document.styleSheets].flatMap(s => [...s.cssRules]).map(r => r.cssText).join('\\n')")
    ok("::-webkit-scrollbar { width: 8px; height: 8px; }" in css, "Barra de rolagem fina (8px) em todo o app")
    ok("::-webkit-scrollbar-thumb:hover" in css and "::-webkit-scrollbar-track" in css, "Barrinha clareia com o mouse; fundo transparente")
    ok("scrollbar-color" not in css, "Nenhum scrollbar-color que anule o estilo no Chrome")

    print("--- 1ª vez: briefing que já estava completo não faz festa")
    ok(pg.evaluate(PREENCHER, ["Residencial Alfa", 1]) == 100, "Alfa 100%")
    ok(pg.evaluate(PREENCHER, ["Residencial Beta", 0.5]) < 90, "Beta abaixo de 90%")
    pg.evaluate("abrirBriefing('Residencial Alfa')"); pg.wait_for_timeout(400)
    ok(pg.locator(".premio-msg").count() == 0, "Sem comemoração para quem já estava completo")
    ok("Residencial Alfa" in pg.evaluate("JSON.parse(localStorage.getItem('brPremios'))"), "Alfa registrado como premiado")
    alfa = pg.locator('.br-item[data-k="Residencial Alfa"] small')
    ok("🏆 100%" in alfa.inner_text() and "cinza" not in alfa.get_attribute("class"), "Alfa: troféu dourado com o percentual (🏆 100%)")
    beta = pg.locator('.br-item[data-k="Residencial Beta"] small')
    ok("🏆" not in beta.inner_text() and "%" in beta.inner_text(), f"Beta: só o percentual ({beta.inner_text()})")
    ok(pg.locator('.br-item[data-k="Residencial Gama"] small').inner_text() == "—", "Gama sem briefing: —")
    ok("1 de 3 completos" in pg.locator(".br-placar").inner_text(), "Placar: 1 de 3 completos")
    ok("🏆 100%" in pg.locator(".br-prog").nth(1).inner_text(), "Topo do briefing do Alfa mostra 🏆 100%")

    print("--- Beta passa de 90% (mas não 100%): comemora uma vez e mostra o percentual")
    pct = pg.evaluate(PREENCHER, ["Residencial Beta", 0.93])
    ok(90 <= pct < 100, f"Beta com {pct}%")
    pg.evaluate("brSel = 'Residencial Beta'; renderBr()"); pg.wait_for_timeout(450)
    msg = pg.locator(".premio-msg")
    ok(msg.count() == 1 and "Briefing do Residencial Beta completo!" in msg.inner_text(), "Mensagem: 🏆 Briefing do Residencial Beta completo!")
    ok(f"{pct}% preenchido" in msg.inner_text(), "Mensagem mostra o percentual")
    ok(pg.locator("canvas.premio-cv").count() == 1, "Chuva de confete na tela")
    pg.screenshot(path=f"{OUT}/v139_premio_1366.png")
    ok(f"🏆 {pct}%" in beta.inner_text(), f"Beta: troféu com o percentual (🏆 {pct}%), para saber que não é 100%")
    ok("2 de 3 completos" in pg.locator(".br-placar").inner_text(), "Placar: 2 de 3")
    pg.wait_for_timeout(4000)
    ok(pg.locator(".premio-msg, canvas.premio-cv").count() == 0, "Confete e mensagem somem sozinhos")
    pg.screenshot(path=f"{OUT}/v139_briefing_1366.png")

    print("--- não repete; cai abaixo de 90% = troféu cinza; volta = sem festa nova")
    pg.evaluate("renderBr()"); pg.wait_for_timeout(200)
    ok(pg.locator(".premio-msg").count() == 0, "Não comemora de novo o mesmo briefing")
    pg.evaluate(PREENCHER, ["Residencial Beta", 0.6]); pg.evaluate("renderBr()"); pg.wait_for_timeout(200)
    ok("cinza" in beta.get_attribute("class") and "🏆" in beta.inner_text() and "%" in beta.inner_text(), f"Abaixo de 90%: troféu cinza com o percentual ({beta.inner_text()})")
    ok("1 de 3" in pg.locator(".br-placar").inner_text(), "Placar volta para 1 de 3")
    pg.evaluate(PREENCHER, ["Residencial Beta", 0.95]); pg.evaluate("renderBr()"); pg.wait_for_timeout(300)
    ok(pg.locator(".premio-msg").count() == 0 and "cinza" not in beta.get_attribute("class"), "Voltou acima de 90%: dourado de novo, sem festa repetida")

    print("--- salvar pelo editor também premia (Gama)")
    pg.evaluate("brSel = 'Residencial Gama'; renderBr()"); pg.click("#brCriar"); pg.wait_for_timeout(300)
    pg.evaluate(PREENCHER, ["Residencial Gama", 0.92]); pg.evaluate("persist({ semDesfazer: true }); renderBr()"); pg.wait_for_timeout(450)
    ok(pg.locator(".premio-msg").count() == 1 and "Residencial Gama" in pg.locator(".premio-msg").inner_text(), "Gama passou de 90%: comemora")
    ok("3 de 3 completos" in pg.locator(".br-placar").inner_text(), "Placar: 3 de 3")
    pg.wait_for_timeout(4000)
    ok(erros == [], f"Sem erros de JavaScript {erros}")
    ok(dialogos == [], f"Nenhuma janela de erro {dialogos}")
    br.close()

print("RESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): {falhas}")
