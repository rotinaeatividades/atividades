"""V1.00.50 (PC): slides do 📊 KPI. Cidades pequenas uma embaixo da outra, slide "Empreendimentos" depois da capa,
aprovado continua no slide da CEF até desmarcar, legenda só com o que existe no slide. Só dados fictícios."""
import os
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)
RELOGIO = """(() => { const R = Date; const f = new R('2026-12-15T09:30:00').getTime();
  class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; })()"""
# cidades = [nome, concluídos, em andamento, dias do 1º]
CEN = """n => { db.kpi = { emp: {}, metas: {} }; n.forEach(([c, q, a, d], j) => { for (let i = 0; i < q + a; i++) db.kpi.emp['s' + j + '_' + i] = { nome: 'Projeto ' + c + ' ' + i, tag: 'P' + j + String(i).padStart(2, '0'), cidade: c,
  d: i < q ? { ini: '2025-01-01', prot: iso(addDays(new Date('2025-01-01T00:00'), (d || 200) + i)) } : { ini: '2026-12-01' } }; }); }"""
LER = """() => { const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;width:1366px;opacity:0'; h.innerHTML = '<style>' + KP_CSS + '</style>' + kpMontar().join(''); document.body.appendChild(h);
  const r = [...h.querySelectorAll('.kp-sl')].map(s => { const S = s.getBoundingClientRect(), leg = s.querySelector('.leg'), lim = leg ? leg.getBoundingClientRect().top : S.bottom - 20, q = [...s.querySelectorAll('.cd')].map(c => { const C = c.getBoundingClientRect(); return { t: ((c.querySelector('h2') || {}).textContent || 'Notas').trim(), x: Math.round(C.left), y: Math.round(C.top), w: Math.round(C.width), b: Math.round(C.bottom), fora: C.right > S.right || C.bottom > lim + 1 || c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1 || [...c.querySelectorAll('svg text, .i')].some(x => { const z = x.getBoundingClientRect(); return z.right > C.right + 1 || z.bottom > C.bottom + 1; }) }; });
    return { h: (s.querySelector('h1') || {}).textContent || 'capa', q, leg: leg ? [...leg.querySelectorAll('span')].map(x => x.textContent).filter(Boolean) : [], tags: [...s.querySelectorAll('.gl .i')].map(x => x.innerText.replace(/\\n/g, '|')) }; }); h.remove(); return r; }"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}); ctx.add_init_script(RELOGIO)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e))); pg.on("dialog", lambda x: x.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("() => { db = normalizeDb({ atividades: [], cores: { 'Residencial Alfa': '#2e7df3' } }); document.getElementById('overlay').hidden = true; render(); }")
    ok(pg.evaluate("APP_VERSAO") == "V1.00.50", "PC mostra V1.00.50")
    def cen(n): pg.evaluate(CEN, n); r = pg.evaluate(LER); return [s for s in r if s["h"].startswith("Projeto arq")], [s for s in r if s["h"] == "Empreendimentos"], [x["t"] for s in r for x in s["q"] if x["fora"]]
    def foto(nome, i): pg.evaluate("kpApresentar()"); [pg.keyboard.press("ArrowRight") for _ in range(i)]; pg.wait_for_timeout(100); pg.screenshot(path=f"{OUT}/{nome}.png"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)

    print("--- 1) cidades pequenas empilhadas")
    A, G, f = cen([["Grande", 9, 2], ["Média", 3, 0, 600], ["Pequena", 0, 2]])
    q = A[1]["q"]
    ok([x["t"] for x in A[0]["q"]] == ["Grande", "Notas"] and [x["t"] for x in q] == ["Média", "Pequena", "Notas"], "Grande sozinha; Média e Pequena no outro")
    ok(q[0]["x"] == q[1]["x"] and q[0]["w"] == q[1]["w"] and q[1]["y"] > q[0]["b"], "Uma embaixo da outra, mesma largura")
    ok(q[2]["x"] > q[0]["x"] + q[0]["w"] and q[2]["y"] == q[0]["y"] and abs(q[2]["b"] - q[1]["b"]) <= 1, "Notas ocupam a direita inteira"); ok(not f, f"Nada cortado {f}")
    foto("v150_empilhadas", 3)
    A, G, f = cen([["Grande", 10, 0], ["Média", 3, 0]]); q = A[0]["q"]; ok(len(A) == 1 and q[1]["x"] > q[0]["x"] and not f, "Grande + pequena que cabem: continua lado a lado")
    A, G, f = cen([["Um", 1, 0], ["Dois", 1, 0], ["Três", 1, 0]]); q = A[0]["q"]; ok(len(A) == 1 and len({x["x"] for x in q[:3]}) == 1 and not f, "Três pequenas: as três empilhadas")
    A, G, f = cen([["Um", 2, 2], ["Dois", 2, 0], ["Três", 1, 0]]); q = A[0]["q"]; ok(len(A) == 1 and len({x["x"] for x in q[:3]}) == 2 and not f, "Três que não cabem empilhadas: continua uma à esquerda e duas à direita")
    A, G, f = cen([["Um", 0, 2], ["Dois", 0, 1]]); q = A[0]["q"]; ok([x["t"] for x in q] == ["Um", "Dois"] and q[0]["w"] > 1200 and not f, "Sem notas: os quadros usam a largura toda")

    print("--- 2) legenda")
    leg = lambda n: [x.split(":")[0] for x in cen(n)[0][0]["leg"] if "escala" not in x]
    ok(leg([["Um", 3, 0]]) == ["dias até a meta", "dias além da meta"], "Sem ninguém em andamento: sem listrado")
    ok(leg([["Um", 3, 0, 50]]) == ["dias até a meta"], "Todos na meta: só o azul"); ok(leg([["Um", 2, 1]]) == ["dias até a meta", "dias além da meta", "listrado"], "Com os três: os três")

    print("--- 3) slide Empreendimentos")
    A, G, f = cen([["Beta", 2, 0], ["Alfa", 3, 0]]); ordem = pg.evaluate("kpSlides().map(x => (x.match(/<h1>(.*?)<\\/h1>/) || ['', 'capa'])[1])")
    ok(ordem[:2] == ["capa", "Empreendimentos"] and [x["t"] for x in G[0]["q"]] == ["Alfa", "Beta"] and G[0]["tags"][0] == "P100|Projeto Alfa 0", f"Logo depois da capa, cidade maior primeiro {G[0]['tags']}")
    pg.evaluate("db.kpi.emp.s0_0.mostrar = false; db.kpi.emp.s0_1.nome = 'Nome novo'; db.kpi.emp.z = { nome: 'Sem data', tag: 'ZZZZ', cidade: 'Beta', d: {} }"); t = [x for s in pg.evaluate(LER) for x in s["tags"]]
    ok("P001|Nome novo" in t and not any("P000" in x or "ZZZZ" in x for x in t), "Desmarcado e sem data não entram; nome muda sozinho")
    A, G, f = cen([["Um", 30, 0], ["Dois", 14, 0], ["Três", 1, 0]]); ok(sum(len(s["tags"]) for s in G) == 45 and len(G) >= 2 and not f and any("continuação" in x["t"] for s in G for x in s["q"]), f"45 empreendimentos: {len(G)} slides, todos presentes, nada cortado {f}")
    A, G, f = cen([["Um", 10, 0], ["Dois", 3, 0]]); ok(len(G) == 1 and not f, "13 em 2 cidades: um slide só"); A, G, f = cen([["Um", 12, 0], ["Dois", 4, 0], ["Três", 2, 0]]); ok(len(G) == 1 and not f, f"18 em 3 cidades: um slide só {f}"); foto("v150_empreendimentos", 1)
    pg.evaluate("db.kpi = { emp: {}, metas: {} }"); ok(pg.evaluate("kpSlides().length") == 1, "KPI vazio: sem slide Empreendimentos")

    print("--- 4) aprovado continua no slide da CEF")
    pg.evaluate("""() => { const d = { alv: '2026-01-01', bk: '2026-01-02' }; db.kpi = { metas: {}, emp: { a: { proj: 'Residencial Alfa', cidade: 'Um', d: { ...d }, cefD: { 5: { p: '2026-12-01', a: '2026-12-10' } } }, b: { nome: 'Antigo', tag: 'ANTI', cidade: 'Um', d: { ...d, apr: '2026-06-01' } } } }; }""")
    cef = lambda: pg.evaluate("kpSlides().filter(x => x.includes('Aprovações na CEF')).join('')")
    ban = lambda: pg.evaluate("kpLinhas(KP_ETAPAS[5]).map(x => x.id + x.st)")
    pg.click("#kpBtn"); pg.click("tr[data-e=a] .nm"); pg.wait_for_timeout(100); sit = lambda: pg.locator("#kpSit").inner_text()
    pg.fill("[data-dt=apr]", "2026-12-11")
    ok("Residencial Alfa" in cef() and "Atendido em: 10/12/2026" in cef() and "não está" not in sit() and "aok" in ban(), "Banco aprovou: segue na CEF com as datas e vai para os concluídos do 7º")
    ok("ANTI" not in cef(), "Aprovado antigo, sem análise preenchida, não volta")
    pg.click("[data-m=cef]"); ok(cef() == "" and "Mostrar no slide da CEF" in sit() and "aok" in ban(), "Desmarcar tira só da CEF")
    pg.click("[data-m=cef]"); pg.click("[data-m=banco]"); ok("Residencial Alfa" in cef() and "aok" not in ban(), "Caixinha do 7º slide não mexe na CEF"); pg.click("[data-m=banco]")
    pg.evaluate("document.getElementById('kpMain').scrollTop = 9999"); pg.screenshot(path=f"{OUT}/v150_ficha_1366.png")
    pg.click("[data-k='']"); pg.click("tr[data-e=b] .nm"); ok("nenhuma análise" in sit(), "Ficha do antigo explica por que não está"); pg.fill("[data-cp='5']", "2026-05-01"); ok("não está" not in sit() and "ANTI" in cef(), "Preencheu uma análise: entra na hora")
    ok(not erros, "Sem erros " + str(erros[:2])); br.close()
print("\nRESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas))
