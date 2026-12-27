"""V1.00.48 (PC) e V1.00.28 (celular): 📊 módulo KPI, barra do topo que nunca esconde o ☰ e ⏳ sem o botão "Zerar".
1) Barra do topo: 🔔, ↶ e ☰ sempre dentro da tela, em qualquer largura.
2) KPI: regras dos tempos, importar do Excel (conferência, desfazer), caixinhas, atividade ligada, slides, tela cheia, PDF.
3) Dados: merge PC x celular, renomear e juntar empreendimentos.
Só dados fictícios."""
import os, datetime as D, openpyxl
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CEL = os.environ.get("CEL_HTML", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "index.html"))
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

NOMES = {"Residencial Alfa": "ALFA", "Residencial Beta": "BETA", "Residencial Gama": "GAMA", "Residencial Delta": "DELT"}
DB = {"versao": 1, "atividades": [{"id": f"w{i}", "titulo": f"Pedido {i}", "projeto": "Residencial Alfa", "data": "2026-12-15",
      "aguardando": {"quem": "CAIXA", "desde": "2026-12-10", "ate": "2026-12-18"}} for i in range(20)] + [
      {"id": "p1", "titulo": "Levar as plantas na prefeitura", "projeto": "Residencial Gama", "data": "2026-12-15"},
      {"id": "p2", "titulo": "Pedir o alvará", "projeto": "Residencial Gama", "data": "2026-12-15"}],
      "cores": {k: "#2e7df3" for k in NOMES}, "config": {"etiquetas": {k: {"br": True, "fin": True, "sigla": v} for k, v in NOMES.items()}}}
RELOGIO = """(() => { const R = Date; const f = new R('2026-12-15T09:30:00').getTime();
  class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; })()"""

DT = ["Início do projeto", "1º protocolo na prefeitura", "Alvará de construção", "Protocolo da incorporação", "Registro da incorporação", "Pedido de financiamento", "Aprovação do banco"]  # nome antigo: o importador continua aceitando
ET = ["Projeto arquitetônico", "Prefeitura", "Protocolo da incorporação", "Registro no cartório", "Pedido de financiamento", "Aprovação do banco"]
def planilha(caminho, linhas, notas=(), cef=(), metas=()):
    wb = openpyxl.Workbook(); w = wb.active; w.title = "KPI"
    w.append(["TAG", "Empreendimento", "Cidade", "Mostrar", *DT, "Não mostrar nos slides"])
    for l in linhas: w.append(l)
    for r in w.iter_rows(min_row=2):
        for c in r:
            if isinstance(c.value, D.date): c.number_format = "dd/mm/yyyy"
    for nome, cab, ls in (("Notas", ["TAG", "Slide", "Nota"], notas), ("CEF", ["TAG", "Engenharia", "Jurídico", "Impacto de risco", "Pré-conformidade", "Comitê", "Assinatura"], cef), ("Metas", ["Cidade", *ET], metas)):
        w = wb.create_sheet(nome); w.append(cab)
        for l in ls: w.append(l)
    wb.save(caminho)
d = D.date
X1 = f"{OUT}/v148_kpi.xlsx"
planilha(X1, [
    ["ALFA", "Residencial Alfa", "Cidade Um", "S", d(2025, 1, 1), d(2025, 5, 1), d(2025, 12, 1), d(2025, 11, 1), d(2026, 1, 10), d(2025, 12, 11), None, None],
    ["BETA", "", "Cidade Um", "S", d(2025, 1, 1), d(2025, 2, 1), d(2025, 4, 1), d(2025, 4, 3), d(2025, 5, 3), "31/02/2025", None, "Prefeitura"],
    ["VELH", "Residencial Antigo", "Cidade Dois", "N", d(2020, 1, 1), d(2020, 2, 1), None, None, None, None, None, None]],
    notas=[["ALFA", "Prefeitura", "teve exigência <b>extra</b>"], ["XXXX", "Prefeitura", "não existe"]], cef=[["ALFA", "aprovado", "em análise"]], metas=[["Cidade Um", 100, 90, 5, 40, 10, 120]])

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}); ctx.add_init_script(RELOGIO)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e))); pg.on("dialog", lambda x: x.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); resetUndo(); document.getElementById('overlay').hidden = true; view.modo = 'painel'; render(); setStatus('ok', 'Salvo às 21:37'); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.50", "PC mostra V1.00.50")

    ok(pg.evaluate("document.querySelector('.topbar').getBoundingClientRect().top") == 0 and not pg.evaluate("[...document.body.childNodes].some(n => n.nodeType === 3 && n.data.includes('{'))"), "Nenhum código solto aparece na tela")

    print("--- 1) barra do topo")
    for modo in ("painel", "semana"):
        ruins = []
        for w in (2560, 1920, 1707, 1600, 1536, 1440, 1401, 1366, 1280, 1100, 1000):
            pg.set_viewport_size({"width": w, "height": 768}); pg.evaluate("m => { view.modo = m; render(); }", modo); pg.wait_for_timeout(80)
            if not pg.evaluate("['bellBtn','undoBtn','menuBtn'].every(i => { const r = document.getElementById(i).getBoundingClientRect(); return r.width > 0 && r.right <= innerWidth && r.left >= 0; })"): ruins.append(w)
        ok(not ruins, f"{modo}: 🔔, ↶ e ☰ visíveis de 1000 a 2560 px {ruins or ''}")
    pg.set_viewport_size({"width": 1920, "height": 900}); pg.evaluate("view.modo='painel'; render()"); pg.wait_for_timeout(100); pg.screenshot(path=f"{OUT}/v148_topo_1920.png", clip={"x": 0, "y": 0, "width": 1920, "height": 300})
    pg.click("#menuBtn"); ok(pg.locator("#ajBtn").is_visible(), "☰ abre e mostra os Ajustes em 1920 px"); pg.keyboard.press("Escape")
    pg.set_viewport_size({"width": 1366, "height": 768}); pg.wait_for_timeout(100)

    print("--- 2) importar do Excel")
    pg.click("#kpBtn"); ok("vazio" in pg.locator("#kpMain").inner_text().lower() and pg.locator("#kpMain [data-a=importar]").is_visible(), "KPI começa vazio e oferece importar")
    pg.set_input_files("#kpFile", X1); pg.wait_for_timeout(400)
    t = pg.locator("#kpMain").inner_text()
    ok("Empreendimentos novos (3)" in t and "31/02/2025" in t and "XXXX" in t and "Entra só no KPI" in t, "Conferência: 3 novos, data inválida, TAG desconhecida e o que não está nos Ajustes")
    ok(pg.evaluate("!db.kpi || !Object.keys(db.kpi.emp || {}).length"), "Nada gravado antes de confirmar")
    pg.screenshot(path=f"{OUT}/v148_conferencia_1366.png")
    pg.click("[data-a=aplicar]"); pg.wait_for_timeout(400)
    E = pg.evaluate("Object.fromEntries(Object.entries(db.kpi.emp).map(([i, e]) => [kpTag(e), i]))")
    ok(sorted(E) == ["ALFA", "BETA", "VELH"], f"Gravou os 3 ({sorted(E)})")
    T = pg.evaluate("Object.fromEntries(Object.values(db.kpi.emp).map(e => [kpTag(e), KP_ETAPAS.map(x => { const t = kpTempo(e, x); return t && t.st + (t.dias ?? ''); })]))")
    ok(T["ALFA"] == ["ok120", "ok214", "antes0", "ok40", "ok10", "and369"], f"Tempos do ALFA: protocolo antes do alvará = 0 e cartório conta do alvará {T['ALFA']}")
    ok(T["BETA"] == ["ok31", "ok59", "ok2", "ok30", "and623", None], f"Tempos do BETA; o banco não começou, então não aparece {T['BETA']}")
    ok(pg.evaluate("kpTempo({ d: { ri: '2026-01-01' } }, KP_ETAPAS[3]).st") == "espera" and pg.evaluate("kpTempo({ d: { ini: '2026-05-01', prot: '2026-01-01' } }, KP_ETAPAS[0]).st") == "err", "Falta o alvará = espera; fim antes do início = conferir")
    ok(pg.evaluate("kpMetas('Cidade Um')") == [100, 90, 5, 40, 10, 120], "Metas da cidade importadas")
    ok(pg.evaluate("kpLinhas(KP_ETAPAS[1]).map(r => kpTag(r.e))") == ["ALFA"], "Prefeitura: BETA fora do slide (coluna) e VELH guardado sem aparecer")
    pg.screenshot(path=f"{OUT}/v148_visao_geral_1366.png")
    pg.set_input_files("#kpFile", X1); pg.wait_for_timeout(300)
    ok("Nada a importar" in pg.locator("#kpMain").inner_text(), "Importar o mesmo arquivo de novo: nada a importar"); pg.click("[data-a=cancelar]")

    print("--- caixinhas, ficha e médias")
    m0 = pg.evaluate("kpMedia(kpLinhas(KP_ETAPAS[0]))")
    pg.click(f"tr[data-e='{E['BETA']}'] [data-m=arq]"); m1 = pg.evaluate("kpMedia(kpLinhas(KP_ETAPAS[0]))")
    ok(m0 == 76 and m1 == 120, f"Desmarcado sai também da média ({m0} → {m1})")
    pg.click(f"tr[data-e='{E['BETA']}'] [data-m=arq]")
    pg.click(f"tr[data-e='{E['BETA']}'] [data-m='*']"); ok(pg.evaluate("kpLinhas(KP_ETAPAS[2]).length") == 1, "Desmarcar o empreendimento tira de todos os slides"); pg.click(f"tr[data-e='{E['BETA']}'] [data-m='*']")
    pg.click(f"tr[data-e='{E['ALFA']}'] .nm"); pg.wait_for_timeout(100)
    pg.fill("[data-dt=apr]", "2026-06-01"); pg.wait_for_timeout(100)
    ok(pg.evaluate(f"db.kpi.emp['{E['ALFA']}'].d.apr") == "2026-06-01" and "172" in pg.locator("tr[data-d=apr] .kp-t").inner_text(), "Digitar a data fecha a etapa na hora")
    pg.fill("[data-dt=apr]", ""); pg.wait_for_timeout(50); ok(pg.evaluate(f"!db.kpi.emp['{E['ALFA']}'].d.apr"), "Apagar a data reabre a etapa")
    pg.click("[data-cef='2']"); ok(pg.evaluate(f"db.kpi.emp['{E['ALFA']}'].cef") == [2, 1, 1, 0, 0, 0], "CEF: clique muda a situação")
    pg.screenshot(path=f"{OUT}/v148_ficha_1366.png")

    print("--- atividade ligada ao KPI")
    pg.click("[data-a=novo]"); pg.select_option("#kpNvP", "Residencial Gama"); pg.fill("#kpNvC", "Cidade Um"); pg.click("[data-a=criar]")
    g = pg.evaluate("kpSel"); pg.fill("[data-dt=ini]", "2026-12-01"); pg.wait_for_timeout(50)
    pg.select_option("[data-lig=prot]", "p1"); pg.wait_for_timeout(80); pg.select_option("[data-lig=alv]", "p2"); pg.wait_for_timeout(80)
    ok("ligada a “Levar as plantas" in pg.locator("tr[data-d=prot] .kp-o").inner_text(), "Ficha mostra a atividade ligada")
    pg.click("[data-a=fechar]"); pg.wait_for_timeout(100)
    ok(pg.locator(".item[data-id=p1] .bv").count() >= 1, "📊 aparece na atividade, na agenda")
    datas = lambda: pg.evaluate(f"JSON.stringify(db.kpi.emp['{g}'].d)")
    pg.locator("#cal .item[data-id=p1] .check").first.click(); pg.wait_for_timeout(150)
    ok('"prot":"2026-12-15"' in datas(), "Concluir a atividade preenche a data"); pg.evaluate("undo()"); pg.wait_for_timeout(80)
    ok('"prot"' not in datas() and pg.evaluate("!findTask('p1').feita"), "Ctrl+Z desfaz a conclusão e a data")
    pg.locator("#cal .item[data-id=p1] .check").first.click(); pg.wait_for_timeout(100); ok('"prot":"2026-12-15"' in datas(), "Concluir de novo funciona")
    pg.evaluate("(() => { const a = findTask('p1'); a.feita = false; delete a.concluidaEm; persist(); })()"); ok('"prot"' not in datas(), "Reabrir limpa a data")
    pg.evaluate("(() => { const a = findTask('p2'); a.feita = true; a.concluidaEm = new Date().toISOString(); a.pedido = { quem: 'PREFEITURA', ate: '2026-12-20', espera: 'r2' }; db.atividades.push({ id: 'r2', titulo: a.titulo, projeto: a.projeto, data: '2026-12-15', feita: false, origem: 'p2', aguardando: { quem: 'PREFEITURA', desde: '2026-12-15', ate: '2026-12-20' } }); persist(); })()")
    ok('"alv"' not in datas() and pg.evaluate("!!findTask('r2').kpiVinc"), "Alvará: fazer o pedido ⏳ não preenche; a espera herda a ligação")
    pg.evaluate("(() => { const a = findTask('r2'); a.feita = true; a.concluidaEm = new Date().toISOString(); persist(); })()"); ok('"alv":"2026-12-15"' in datas(), "Quando a resposta chega, a data do alvará entra")
    pg.evaluate(f"(() => {{ const e = db.kpi.emp['{g}']; e.d.prot = '2026-12-10'; const a = findTask('p1'); a.feita = true; a.concluidaEm = new Date().toISOString(); persist(); }})()"); ok('"prot":"2026-12-10"' in datas(), "Data já digitada nunca é trocada pela atividade")

    print("--- slides")
    cab = """() => { const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;width:1366px;opacity:0'; h.innerHTML = '<style>' + KP_CSS + '</style>' + kpMontar().join(''); document.body.appendChild(h);
      const r = [...h.querySelectorAll('.kp-sl')].map(s => { const S = s.getBoundingClientRect(), leg = s.querySelector('.leg'), lt = leg ? leg.getBoundingClientRect().top : S.bottom; const pr = [];
        s.querySelectorAll('.cd').forEach(c => { const C = c.getBoundingClientRect(); if (C.bottom > lt + 1 || C.right > S.right) pr.push('quadro fora'); if (c.scrollHeight > c.clientHeight + 1) pr.push('conteúdo não cabe');
          c.querySelectorAll('svg text, svg rect').forEach(x => { if (x.closest('defs')) return; const q = x.getBoundingClientRect(); if (q.right > C.right + 1 || q.bottom > C.bottom + 1) pr.push('gráfico fora: ' + x.textContent); }); });
        const h1 = s.querySelector('h1'); if (h1 && h1.scrollWidth > h1.clientWidth) pr.push('título'); return [h1 ? h1.textContent : 'capa', [...new Set(pr)], s.querySelectorAll('.cd svg').length, s.textContent]; }); h.remove(); return r; }"""
    S = pg.evaluate(cab)
    ok(all(not s[1] for s in S), f"{len(S)} slides, tudo dentro {[(s[0], s[1]) for s in S if s[1]]}")
    ok(S[0][0] == "capa" and "CEF" in S[-1][0], "Começa na capa e termina na CEF")
    txt = " ".join(s[3] for s in S)
    ok("<b>extra</b>" in txt and "NaN" not in txt and "undefined" not in txt, "Nota aparece como texto puro; sem NaN/undefined")
    ok("VELH" not in txt, "Guardado não aparece em nenhum slide")
    simul = """n => { window._k = JSON.stringify(db.kpi); const K = db.kpi; K.emp = {}; n.forEach(([c, q], j) => { for (let i = 0; i < q; i++) K.emp['s' + j + '_' + i] = { nome: 'Projeto ' + c + i, tag: 'P' + j + String(i).padStart(2, '0'), cidade: c, d: { ini: '2024-01-01', prot: iso(addDays(new Date('2024-01-01T00:00'), 40 + i * 37)), ...(i % 3 ? { alv: '2026-10-01' } : {}) } }; }); }"""
    def cenario(n, m, paginas=None):
        pg.evaluate(simul, n); r = pg.evaluate(cab); pref = [s for s in r if s[0].startswith("Prefeitura")]
        ok(all(not s[1] for s in r) and (paginas is None or len(pref) == paginas), f"{m}: {len(pref)} slide(s) da Prefeitura, tudo dentro {[s[1] for s in r if s[1]][:2]}")
        falta = pg.evaluate("t => kpLinhas(KP_ETAPAS[1]).map(r => kpTag(r.e)).filter(x => !t.includes(x))", " ".join(s[3] for s in pref)); ok(not falta, f"{m}: nenhum empreendimento ficou de fora {falta}")
        pg.evaluate("db.kpi = JSON.parse(window._k)")
    cenario([["Cidade Um", 1]], "1 projeto", 1); cenario([["Cidade Um", 11], ["Cidade Dois", 3]], "2 cidades, 11 + 3", 1)
    cenario([["Cidade Um", 10], ["Cidade Dois", 3], ["Cidade Três", 1]], "3 cidades"); cenario([["Cidade Um", 25], ["Cidade Dois", 2]], "25 numa cidade", 3)
    cenario([["Cidade Um", 6], ["Cidade Dois", 5], ["Cidade Três", 4], ["Cidade Quatro", 3], ["Cidade Cinco", 2]], "5 cidades")

    print("--- tela cheia e PDF")
    pg.click("#kpBtn"); pg.click("[data-a=apresentar]"); pg.wait_for_timeout(500)
    ok(pg.locator("#kpApr .kp-sl.on.capa").count() == 1, "Apresentar abre na capa"); pg.screenshot(path=f"{OUT}/v148_capa.png")
    [pg.keyboard.press("ArrowRight") for _ in range(3)]; pg.wait_for_timeout(100)  # desde a V1.00.50 o 2º slide é o Empreendimentos
    ok("Prefeitura" in pg.locator("#kpApr .kp-sl.on h1").inner_text(), "Seta → avança"); pg.screenshot(path=f"{OUT}/v148_slide.png")
    pg.keyboard.press("End"); ok("CEF" in pg.locator("#kpApr .kp-sl.on h1").inner_text(), "End vai ao último"); pg.keyboard.press("ArrowRight"); ok(pg.locator("#kpApr .kp-sl.on").count() == 1, "Não passa do último")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300); ok(pg.locator("#kpApr").count() == 0 and pg.locator("#kpOv").is_visible(), "Esc sai da apresentação e volta ao KPI")
    pg.evaluate("window.open = () => ({ document: { open() {}, write(h) { window._pdf = h; }, close() {} } })"); pg.click("[data-a=pdf]")
    q = ctx.new_page(); q.set_content(pg.evaluate("window._pdf.replace(/<script>.*?<\\/script>/s, '')")); q.pdf(path=f"{OUT}/v148_kpi.pdf", prefer_css_page_size=True, print_background=True)
    n = open(f"{OUT}/v148_kpi.pdf", "rb").read().count(b"/Type /Page\n"); ok(n == len(pg.evaluate("kpSlides()")), f"PDF com uma página por slide ({n})"); q.close()

    print("--- 3) dados")
    pg.evaluate("kpSel=''; renderKpi()"); pg.click("[data-a=desfazer]"); pg.wait_for_timeout(200)
    ok(pg.evaluate("Object.keys(db.kpi.emp).length") == 0, "Desfazer a importação volta ao que era antes"); pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    ok(pg.locator("#kpOv").is_hidden(), "Esc fecha o KPI")
    MERGE = """() => { const e = (n, x) => ({ nome: n, d: { ini: x } }), base = { atividades: [], kpi: { emp: { a: e('A', '2026-01-01'), b: e('B', '2026-01-01') }, metas: {} } };
      const l = JSON.parse(JSON.stringify(base)), r = JSON.parse(JSON.stringify(base)); l.kpi.emp.a.d.ini = '2026-02-02'; r.kpi.emp.b.d.ini = '2026-03-03'; r.kpi.metas.X = [1];
      const m = mergeDb(base, l, r).kpi; return [m.emp.a.d.ini, m.emp.b.d.ini, m.metas.X[0], 'kpi' in mergeDb({ atividades: [] }, { atividades: [] }, { atividades: [] })]; }"""
    ok(pg.evaluate(MERGE) == ["2026-02-02", "2026-03-03", 1, False], "Merge junta o KPI dos dois aparelhos")
    pg.evaluate("db.kpi = { metas: {}, emp: { x: { proj: 'Residencial Alfa', cidade: 'Cidade Um', d: { ini: '2026-01-01' } }, y: { proj: 'Residencial Beta', d: { ini: '2025-01-01', prot: '2026-02-01' } } } }; kpiRenomear({ 'Residencial Alfa': 'Residencial Alfa Novo' }, new Set())")
    ok(pg.evaluate("db.kpi.emp.x.proj") == "Residencial Alfa Novo", "Renomear nos Ajustes segue no KPI"); pg.evaluate("db.kpi.emp.x.proj = 'Residencial Alfa'")
    pg.evaluate("juntarEmp('Residencial Alfa', 'Residencial Beta', { semPergunta: true })"); pg.wait_for_timeout(200)
    ok(pg.evaluate("[Object.keys(db.kpi.emp).join(), db.kpi.emp.x.d.ini, db.kpi.emp.x.d.prot]") == ["x", "2026-01-01", "2026-02-01"], "Juntar: o principal fica e completa o que falta")
    pg.evaluate("idbGet('juDesfazer').then(s => juDesfazer(JSON.parse(s), true))"); pg.wait_for_timeout(300)
    ok(pg.evaluate("[!!db.kpi.emp.y, !!db.kpi.emp.x.d.prot]") == [True, False], "Desfazer a junção devolve os dois")
    pg.evaluate("kpiRenomear({}, new Set(['Residencial Beta']))"); ok(pg.evaluate("[db.kpi.emp.y.nome, db.kpi.emp.y.tag]") == ["Residencial Beta", "BETA"], "Excluir nos Ajustes não apaga as datas do KPI")
    ok(not erros, "Sem erros no PC " + str(erros[:2]))

    cel = br.new_page(); ec = []; cel.on("pageerror", lambda e: ec.append(str(e))); cel.goto("file://" + os.path.abspath(CEL)); cel.wait_for_timeout(500)
    ok(cel.evaluate("APP_VERSAO") == "V1.00.28", "Celular mostra V1.00.28")
    ok(cel.evaluate(MERGE) == ["2026-02-02", "2026-03-03", 1, False], "Celular: merge guarda o KPI")
    ok("Zerar" not in cel.evaluate("prazoRapidoHtml('qb')") and "Zerar" not in pg.evaluate("prazoRapidoHtml('qb')"), "Botão Zerar saiu (PC e celular)")
    ok(not ec, "Sem erros no celular " + str(ec[:2])); br.close()

print("\nRESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas))
