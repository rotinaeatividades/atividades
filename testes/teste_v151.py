"""V1.00.51 (PC): divisória do painel que se arrasta com o mouse e 📐 porcentagem de preenchimento do memorial
(geral e por aba, com "Não se aplica"). Só dados fictícios."""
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
DB = """() => { const h = iso(today0()), a = (id, t, x) => ({ id, titulo: t, projeto: 'Residencial Alfa', data: h, criadaEm: 1, ...x });
  db = normalizeDb({ cores: { 'Residencial Alfa': '#2e7df3', 'Residencial Beta': '#c0392b' }, atividades: [a('a1', 'Enviar projeto'), a('a2', 'Conferir matrícula do terreno'),
    a('m1', 'Início da obra', { tipo: 'marco', data: '2027-02-01' }), a('m2', 'Lançamento do empreendimento com nome bem comprido', { tipo: 'marco', data: '2027-03-01' })] });
  document.getElementById('overlay').hidden = true; render(); }"""
# memorial antigo, sem nada da V1.00.51: 1 falta em cada aba escolhida
MEM = """() => { db.memBiblioteca = { acab: { 'PISO-01': { item: 'Piso', texto: 'Porcelanato', curto: '' } }, marcas: [], textos: {} };
  db.memoriais = { 'Residencial Alfa': { rev: null, revisoes: [], revBase: null, cab: { incorp: 'Alfa SPE', proj: 'Arq. Fulano' }, dados: [{ r: 'Uso', v: 'Residencial' }, { r: 'Nº de vagas', v: '' }, { r: '', v: '' }], dadosNota: '', descricao: '',
    ambientes: [{ id: 'x1', grupo: 'ÁREAS PRIVATIVAS', nome: 'Sala', itens: [{ id: 'i1', item: 'Piso', lib: 'PISO-01' }, { id: 'i2', item: 'Teto', texto: '' }, { id: 'i3', item: 'Outros', texto: '', docs: { obra: false, com: false, cx: false } }] },
      { id: 'x2', grupo: 'ÁREAS COMUNS', nome: 'Hall', itens: [] }, { id: 'x3', grupo: 'ÁREAS COMUNS', nome: 'Escondido', docs: { obra: false, com: false, cx: false }, itens: [] }],
    estrutura: [{ id: 'e0', tipo: 'faixa', titulo: 'GERAL' }, { id: 'e1', tipo: 'cap', titulo: 'ESTRUTURA', texto: 'Concreto armado' }, { id: 'e2', tipo: 'cap', titulo: 'GÁS', texto: '' },
      { id: 'e3', tipo: 'cap', titulo: 'ELÉTRICA', texto: '## Pontos\\n[[PONTOS]]' }, { id: 'e4', tipo: 'cap', titulo: 'FORA', texto: '', docs: { obra: false, com: false } }, { id: 'e5', tipo: 'acab' }, { id: 'e6', tipo: 'excl', titulo: 'EXCLUSÕES' }, { id: 'e7', tipo: 'info', titulo: 'INFO' }],
    pontos: { colunas: ['Ambiente', 'Luz', 'Tomada'], linhas: [['Sala', '1', ''], ['Quarto', '', ''], ['', '', '']] },
    excl: { intro: 'Abertura', fecho: 'Fim', listas: [{ grupo: 'Apartamentos', itens: ['Box'] }, { grupo: 'Áreas comuns', itens: [] }] }, info: 'Informações',
    caixa: { ident: { proponente: 'Alfa SPE', construtora: 'Construtora', endereco: 'Rua A', cidade: 'Curitiba' }, secoes: [{ titulo: '1 INFRA', blocos: [{ id: 'b1', tipo: 'tabela', titulo: 'FUNDAÇÃO', colunas: ['A', 'B'], linhas: [['', '']] }, { id: 'b2', tipo: 'auto', qual: 'pontos' }, { id: 'b3', tipo: 'texto', texto: 'ok' }] }] },
    infra: [{ t: 'cap', titulo: 'TERRAPLENAGEM' }, { t: 'item', titulo: 'Corte', texto: 'Sim' }, { t: 'item', titulo: 'Aterro', texto: '' }] } }; }"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}); ctx.add_init_script(RELOGIO)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e))); pg.on("dialog", lambda x: x.accept())
    pg.goto(PC); pg.wait_for_timeout(600); pg.evaluate(DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.51", "PC mostra V1.00.51")
    larg = lambda: [round(pg.locator(s).bounding_box()["width"]) for s in ("#agCol", "main", "#rdCol")]
    def arrasta(dx, passos=5):
        x = pg.viewport_size["width"] - larg()[2]
        pg.mouse.move(x, 500); pg.mouse.down(); pg.mouse.move(x + dx, 500, steps=passos); pg.mouse.up()

    print("--- 1) divisória do painel")
    ok(larg() == [330, 706, 330], f"Começa como antes {larg()}")
    x = 1366 - 330
    ok(pg.evaluate("x => { const e = document.elementFromPoint(x, 500); return e.id + '|' + getComputedStyle(e).cursor; }", x) == "divDir|col-resize", "Na divisória, o cursor vira ↔")
    pg.mouse.move(x, 500); pg.mouse.down(); pg.mouse.move(x - 100, 500, steps=4); pg.wait_for_timeout(200)
    ok(larg() == [330, 606, 430], f"Muda enquanto arrasta {larg()}"); pg.screenshot(path=f"{OUT}/v151_divisoria_1366.png"); pg.mouse.up()
    pg.mouse.move(x + 50, 500); ok(larg()[2] == 430, "Soltou: não segue mais o mouse")
    pg.evaluate("render()"); ok(larg() == [330, 606, 430], "Redesenhar a tela mantém a largura")
    pg.reload(); pg.wait_for_timeout(600); pg.evaluate(DB); ok(larg() == [330, 606, 430], "Fechar e abrir: lembra a largura")
    ok(pg.evaluate("!JSON.stringify(db).includes('ladoDir')"), "A largura não vai para o atividades.json")
    arrasta(-900); ok(larg() == [330, 400, 636], f"Limite: o dia fica com pelo menos 400px {larg()}")
    pg.set_viewport_size({"width": 1200, "height": 768}); ok(larg()[1] == 400, f"Janela menor: o dia continua com 400px {larg()}")
    pg.set_viewport_size({"width": 1366, "height": 768})
    arrasta(900); ok(larg() == [330, 786, 250], f"Limite: a direita fica com pelo menos 250px {larg()}")
    ok(pg.evaluate("() => { const c = document.querySelector('#rdCol h2 .cnt'); c.textContent = 'R$ 1.234.567'; const r = c.getBoundingClientRect().right <= innerWidth - 8; return r; }"), "Coluna estreita: o total dos pagamentos não é cortado"); pg.screenshot(path=f"{OUT}/v151_divisoria_min.png")
    pg.locator(".wbtn[data-w='-1']").click(); ok(larg() == [350, 746, 270], f"Botão − continua valendo, a partir da largura escolhida {larg()}")
    pg.locator(".wbtn[data-w='1']").click(); ok(larg() == [330, 786, 250], f"Botão + desfaz {larg()}")
    x = 1366 - 250; pg.mouse.click(x, 500); ok(larg()[2] == 250, "Um clique só não muda nada")
    pg.mouse.dblclick(x, 500); ok(larg() == [330, 706, 330] and pg.evaluate("!('ladoDir' in JSON.parse(localStorage.getItem(VIEW_KEY)))"), "Duplo clique volta ao original")
    pg.evaluate("view.modo = '3d'; render()"); ok(not pg.locator("#divDir").is_visible(), "Nos 3 dias não aparece")
    pg.evaluate("view.modo = 'painel'; view.aba = 'gas'; render()"); ok(not pg.locator("#divDir").is_visible(), "No Financeiro não aparece"); pg.evaluate("view.aba = 'agenda'; render()")

    print("--- 2) porcentagem do memorial")
    pg.evaluate(MEM); antes = pg.evaluate("JSON.stringify(db.memoriais)")
    r = pg.evaluate("mdProgresso('Residencial Alfa')"); c = {k: (v["ok"], v["tot"]) for k, v in r["abas"].items()}
    ok(pg.evaluate("JSON.stringify(db.memoriais)") == antes, "Calcular não muda nada nos dados")
    esperado = {"dados": (3, 4), "amb": (1, 3), "sis": (1, 2), "pontos": (1, 2), "excl": (4, 5), "caixa": (6, 7), "infra": (1, 2)}
    ok(c == esperado, f"Conta certa em cada aba {c}")
    med = int(sum(v["pct"] for v in r["abas"].values()) / 7 + .5); ok(r["pct"] == med, f"Geral = média das abas ({r['pct']}%)")
    ok(r["abas"]["amb"]["falta"] == ["Sala – Teto", "Hall (sem itens)"], f"Diz o que falta {r['abas']['amb']['falta']}")
    pg.evaluate("abrirMemorial('Residencial Alfa')"); pg.wait_for_timeout(300)
    ok(pg.locator("#mdGeral").inner_text().strip() == f"{med}%" and f"· {med}% ·" in pg.locator("#mdEmpSel option:checked").inner_text(), "Geral ao lado do empreendimento e na caixinha da esquerda")
    ok([t.split("\n")[-1].strip() for t in pg.locator(".md-tab").all_inner_texts()] == ["75%", "33%", "50%", "50%", "80%", "86%", "50%"], f"Cada aba com a sua {pg.locator('.md-tab').all_inner_texts()}")
    ok(len({round(b.bounding_box()["y"]) for b in pg.locator(".md-tab").all()}) == 1, "As 7 abas cabem numa linha em 1366")
    ok("residencial beta" in pg.locator("#mdEmpSel").inner_text().lower() and "sem memorial" in pg.locator("#mdEmpSel").inner_text(), "Quem não tem memorial continua 'sem memorial'")
    ok(pg.locator("#mdNA").count() == 0, "Ambientes não tem 'Não se aplica'"); pg.screenshot(path=f"{OUT}/v151_memorial_1366.png")
    pg.click('[data-aba="dados"]'); t = pg.locator('[data-dado="1"][data-c="v"]'); t.fill("20"); t.press("Tab")
    ok("100%" in pg.locator('[data-aba="dados"]').inner_text() and "Tudo preenchido" in pg.locator("#mdLinhaPct").inner_text(), "Preencheu: sobe na hora")
    ok(pg.evaluate("document.activeElement.dataset.dado + document.activeElement.dataset.c") == "1extra", "O cursor segue para o campo seguinte")

    print("--- 3) não se aplica")
    rev = pg.evaluate("mdConteudo(db.memoriais['Residencial Alfa'])")
    pg.click('[data-aba="caixa"]'); a0 = pg.evaluate("mdProgresso('Residencial Alfa').pct"); pg.check("#mdNA"); pg.wait_for_timeout(100)
    r = pg.evaluate("mdProgresso('Residencial Alfa')"); vs = [v["pct"] for k, v in r["abas"].items() if k != "caixa"]
    ok(r["pct"] == int(sum(vs) / 6 + .5) and "n/a" in pg.locator('[data-aba="caixa"]').inner_text(), f"Caixa sai da conta ({a0}% → {r['pct']}%)")
    ok(pg.evaluate("mdConteudo(db.memoriais['Residencial Alfa'])") == rev, "Não vira alteração de revisão e nada é apagado"); pg.screenshot(path=f"{OUT}/v151_nao_se_aplica_1366.png")
    pg.uncheck("#mdNA"); pg.wait_for_timeout(100); ok(pg.evaluate("!('naoAplica' in db.memoriais['Residencial Alfa'])") and pg.evaluate("mdProgresso('Residencial Alfa').pct") == a0, "Desmarcou: volta a contar")
    pg.check("#mdNA"); pg.evaluate("mdSel = 'Residencial Beta'; renderMd()"); pg.click('[data-a="copiar"]'); pg.wait_for_timeout(200)
    ok(pg.evaluate("db.memoriais['Residencial Alfa'].naoAplica.caixa && !db.memoriais['Residencial Beta'].naoAplica"), "Copiar para outro empreendimento não leva o 'Não se aplica'")
    pg.evaluate("() => { const m = db.memoriais['Residencial Beta'] = mdNovo('Residencial Beta'); mdImport = { k: 'Residencial Beta', tipo: 'caixa', c: { ident: {}, secoes: [], marcas: [] } }; m.naoAplica = { caixa: true, infra: true }; }")
    pg.evaluate("mdAplicarImport()"); ok(pg.evaluate("JSON.stringify(db.memoriais['Residencial Beta'].naoAplica)") == '{"infra":true}', "Importar o memorial da Caixa desmarca o 'Não se aplica' da Caixa")

    print("--- 4) 100% só quando não falta nada")
    ok(pg.evaluate("[mdPct(299, 300), mdPct(300, 300), mdPct(0, 0)]") == [99, 100, 0], "299 de 300 mostra 99%, não 100%")
    ok(not erros, f"Sem erros na tela {erros[:2]}")
    br.close()
print("RESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): {falhas}")
