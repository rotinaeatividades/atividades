"""V1.00.49 (PC): ajustes do 📊 KPI. Caixinhas alinhadas na Visão geral, divisão das cidades nos slides,
nota e situação do slide da CEF, datas de pedido e atendimento em cada análise, "Aprovação Bancária". Só dados fictícios."""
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
CIDS = """n => { db.kpi = { emp: {}, metas: {} }; n.forEach(([c, q], j) => { for (let i = 0; i < q; i++) db.kpi.emp['s' + j + '_' + i] = { nome: 'Projeto ' + c + i, tag: 'P' + j + String(i).padStart(2, '0'), cidade: c,
  d: { ini: '2025-01-01', ...(i % 4 && j < 2 ? { prot: iso(addDays(new Date('2025-01-01T00:00'), 40 + i * 37)) } : {}) } }; }); }"""
PAG = """() => { const h = document.createElement('div'); h.innerHTML = kpMontar().join(''); return [...h.querySelectorAll('.kp-sl')].filter(s => /^Projeto arq/.test((s.querySelector('h1') || {}).textContent || '')).map(s => [...s.querySelectorAll('.cd h2')].map(x => x.textContent.trim())); }"""
FORA = """() => { const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;width:1366px;opacity:0'; h.innerHTML = '<style>' + KP_CSS + '</style>' + kpMontar().join(''); document.body.appendChild(h); const pr = [];
  h.querySelectorAll('.cd, td').forEach(c => { const C = c.getBoundingClientRect(), S = c.closest('.kp-sl').getBoundingClientRect(); if (C.right > S.right || C.bottom > S.bottom || c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1) pr.push(c.textContent.slice(0, 40)); }); h.remove(); return pr; }"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}); ctx.add_init_script(RELOGIO)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e))); pg.on("dialog", lambda x: x.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("""() => { db = normalizeDb({ atividades: [], cores: { 'Residencial Alfa': '#2e7df3' } });
      db.kpi = { metas: {}, emp: { a: { proj: 'Residencial Alfa', cidade: 'Cidade Um', d: { ini: '2020-01-01', prot: '2026-01-01', alv: '2026-02-01', ri: '2026-01-15', bk: '2026-01-20' }, cef: [2, 1] },
        b: { nome: 'Residencial Beta', tag: 'BETA', cidade: 'Cidade Um', d: { ini: '2026-01-01', prot: '2026-01-08', alv: '2026-03-01', ri: '2026-03-03', bk: '2026-03-05', apr: '2026-08-01' } },
        c: { nome: 'Residencial Gama', tag: 'GAMA', cidade: 'Cidade Um', d: { ini: '2026-12-10' } } } };
      document.getElementById('overlay').hidden = true; render(); }""")
    ok(pg.evaluate("APP_VERSAO") == "V1.00.52", "PC mostra V1.00.52")

    print("--- 1) Visão geral: caixinhas alinhadas")
    pg.click("#kpBtn"); pg.wait_for_timeout(150)
    for w in (1366, 1920):
        pg.set_viewport_size({"width": w, "height": 768}); pg.wait_for_timeout(100)
        r = pg.evaluate("""() => KP_ETAPAS.map(x => [...document.querySelectorAll(`.kp-geral [data-m=${x.id}]`)].map(c => Math.round(c.getBoundingClientRect().left)))""")
        ok(all(len(set(c)) == 1 for c in r) and sum(map(len, r)) >= 12, f"{w} px: em cada coluna, todas na mesma linha vertical {r}")
        ok(pg.evaluate("""() => { const L = [...document.querySelectorAll('.kp-geral tr[data-e]')].every(tr => { const s = [...tr.querySelectorAll('td.c .al')].map(x => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); }); return s.every((q, i) => !i || q.left > s[i - 1].right); }); return L && document.getElementById('kpMain').scrollWidth <= document.getElementById('kpMain').clientWidth; }"""), f"{w} px: nenhum texto encosta na coluna ao lado")
    pg.set_viewport_size({"width": 1366, "height": 768}); pg.screenshot(path=f"{OUT}/v149_visao_geral_1366.png")
    ok("Aprovação Bancária" in pg.locator(".kp-geral").inner_text(), "Coluna se chama Aprovação Bancária")

    print("--- 2) ficha: nota, situação e datas da CEF")
    sit = lambda: pg.locator("#kpSit").inner_text()
    pg.click("tr[data-e=a] .nm"); pg.wait_for_timeout(100)
    ok("Para aparecer no slide da CEF" in pg.locator(".kp-regra").inner_text() and "está no slide" in sit() and "não está" not in sit(), "Nota na tela; Alfa está no slide")
    pg.fill("[data-dt=bk]", ""); ok("falta a data do Pedido de financiamento" in sit(), "Sem o pedido: diz o que falta, na hora")
    pg.fill("[data-dt=alv]", ""); ok("Alvará de construção e do Pedido" in sit(), "Sem alvará e pedido: diz os dois")
    pg.fill("[data-dt=alv]", "2026-02-01"); pg.fill("[data-dt=bk]", "2026-01-20"); pg.fill("[data-dt=apr]", "2026-12-01"); ok("não está" not in sit(), "Banco aprovou: continua no slide (V1.00.50)")
    pg.fill("[data-dt=apr]", ""); pg.click("[data-m=cef]"); ok("desmarcada" in sit(), "Caixinha desmarcada: avisa"); pg.click("[data-m=cef]"); ok("não está" not in sit(), "Volta ao slide")
    pg.fill("[data-cp='2']", "2026-12-10"); ok(pg.locator("[data-cef='2']").inner_text() == "⏳ Impacto de risco", "Só o pedido: fica em análise sozinho")
    pg.fill("[data-cp='0']", "2026-11-19"); pg.fill("[data-ca='0']", "2026-11-30"); ok(pg.evaluate("kpCef(db.kpi.emp.a, 0)") == {"p": "2026-11-19", "a": "2026-11-30", "s": 2}, "Duas datas: aprovado")
    pg.fill("[data-cp='3']", "2026-12-10"); pg.fill("[data-ca='3']", "2026-12-01"); ok("antes do pedido" in pg.locator("[data-i='3']").inner_text(), "Atendido antes do pedido: avisa"); pg.fill("[data-ca='3']", ""); pg.fill("[data-cp='3']", "")
    ok(pg.evaluate("!('3' in db.kpi.emp.a.cefD) && kpCef(db.kpi.emp.a, 3).s === 0"), "Apagar as datas volta para a situação de antes")
    pg.click("[data-cef='0']"); ok(pg.evaluate("kpCef(db.kpi.emp.a, 0).s") == 2, "Clique não muda quem tem data"); pg.click("[data-cef='4']"); ok(pg.evaluate("kpCef(db.kpi.emp.a, 4).s") == 1, "Clique continua valendo sem data")
    pg.evaluate("document.getElementById('kpMain').scrollTop = 9999"); pg.screenshot(path=f"{OUT}/v149_ficha_1366.png")

    print("--- 3) slide da CEF e nome novo")
    pg.click("[data-a=apresentar]"); pg.wait_for_timeout(300); capa = pg.locator("#kpApr .kp-sl.on").inner_text(); pg.keyboard.press("End"); pg.wait_for_timeout(100)
    td = pg.evaluate("[...document.querySelectorAll('#kpApr .kp-sl.on tr')][1].querySelectorAll('td').length ? [...[...document.querySelectorAll('#kpApr .kp-sl.on tr')][1].querySelectorAll('td')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()) : []")
    ok(td[1] == "✓ aprovado Pedido em: 19/11/2026 Atendido em: 30/11/2026", f"Duas datas embaixo do texto: {td[1]}")
    ok(td[3] == "em análise Pedido em 10/12/2026 e está em andamento", f"Só o pedido: {td[3]}")
    ok(td[2] == "em análise" and td[4] == "não iniciado", "Sem data: só o texto")
    meio = pg.evaluate("""() => { const t = document.querySelectorAll('#kpApr .kp-sl.on tr')[1].querySelectorAll('td'), f = x => { const g = document.createRange(); g.selectNodeContents(x.firstChild); const a = g.getBoundingClientRect(), b = x.getBoundingClientRect(); return (a.top + a.bottom - b.top - b.bottom) / 2; }; return [f(t[2]), f(t[1])]; }""")
    ok(abs(meio[0]) <= 2 and meio[1] < -8, f"Texto no centro sem data e em cima com data {meio}")
    pg.screenshot(path=f"{OUT}/v149_cef.png"); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    txt = pg.evaluate("kpSlides().join(' ')"); ok("aprovação bancária" in capa and "Aprovação Bancária" in txt and "provação do banco" not in txt, "Slides usam Aprovação Bancária")
    ok(not pg.evaluate(FORA), "Nada cortado nos slides")
    pl = pg.evaluate("""() => { const p = kpPlanejar({ KPI: [['TAG', 'Empreendimento', 'Cidade', 'Mostrar', 'Aprovação do banco', 'Não mostrar nos slides'], ['GAMA', '', '', '', '01/12/2026', 'Aprovação do banco']], Metas: [['Cidade', 'Prefeitura', 'Projeto arquitetônico', 'Aprovação do banco'], ['Cidade Um', '90', '', '77']] }); return [p.K.emp.c.d.apr, p.K.emp.c.oculta, p.K.metas['Cidade Um'], p.erros]; }""")
    ok(pl == ["2026-12-01", {"banco": True}, [120, 90, 5, 40, 10, 77], []], f"Planilha com o nome antigo continua entrando {pl}")
    pg.evaluate("kpiJuntar('Residencial Alfa', 'x')"); pg.evaluate("db.kpi.emp.b.proj = 'Residencial Beta'; db.kpi.emp.b.cefD = { 0: { p: '2020-01-01' }, 5: { p: '2026-01-02' } }; kpiJuntar('Residencial Alfa', 'Residencial Beta')")
    ok(pg.evaluate("[db.kpi.emp.a.cefD[0].p, db.kpi.emp.a.cefD[5].p]") == ["2026-11-19", "2026-01-02"], "Juntar empreendimentos mantém as datas da CEF")

    print("--- 4) divisão das cidades")
    def cen(n): pg.evaluate(CIDS, n); r = pg.evaluate(PAG); return [[x for x in s if x != "Notas"] for s in r], r, pg.evaluate(FORA)
    c, r, f = cen([["Curva", 11], ["Médio", 3], ["Pequena", 2]]); ok(c == [["Curva"], ["Médio", "Pequena"]] and not f, f"Cidade maior sozinha, menores juntas {r} {f}")
    pg.evaluate("kpApresentar()"); pg.keyboard.press("ArrowRight"); pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(100); pg.screenshot(path=f"{OUT}/v149_div1.png"); pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(100); pg.screenshot(path=f"{OUT}/v149_div2.png"); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    c, r, f = cen([["Curva", 10], ["Médio", 3]]); ok(c == [["Curva", "Médio"]] and not f, "Duas cidades que cabem: continua um slide só")
    c, r, f = cen([["Curva", 6], ["Médio", 2], ["Pequena", 1]]); ok(c == [["Curva", "Médio", "Pequena"]] and not f, "Três cidades que cabem: um slide só")
    c, r, f = cen([[f"C{i}", 2] for i in range(6)]); ok(len(c) == 2 and not f, f"6 cidades pequenas: 2 slides, sem espalhar {c}")
    c, r, f = cen([["Curva", 25], ["Médio", 2]]); ok(sum(len(x) for x in c) == 4 and not f, f"25 numa cidade {c}")
    pg.evaluate("""() => { db.kpi = { metas: {}, emp: {} }; for (let i = 0; i < 8; i++) db.kpi.emp['c' + i] = { nome: 'Projeto ' + i, tag: 'C' + i, cidade: 'Nova', d: { alv: '2026-01-01', bk: '2026-01-02' }, cefD: Object.fromEntries([0, 1, 2, 3, 4, 5].map(j => [j, { p: '2026-10-10', ...(j % 2 ? { a: '2026-11-11' } : {}) }])) }; }""")
    ok(pg.evaluate("kpSlides().filter(x => x.includes('Aprovações na CEF')).length") == 2 and not pg.evaluate(FORA), "CEF com 8 empreendimentos, todos com datas: 2 slides, nada cortado")
    pg.evaluate("db.kpi = { metas: {}, emp: { a: { nome: 'Só', tag: 'SO', cidade: 'Nova', d: { ini: '2026-11-01' } } } }"); r = pg.evaluate(PAG); ok(r == [["Nova"]] and not pg.evaluate(FORA), "Sem nota nenhuma: o quadro Notas vazio não aparece")
    ok(not erros, "Sem erros " + str(erros[:2])); br.close()
print("\nRESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas))
