"""V1.00.40 (PC) e V1.00.25 (celular): 👥 cadastro de sócios reaproveitado entre os briefings.
Cadastro montado sozinho a partir dos briefings (mesmo CPF/CNPJ = mesmo sócio; dados diferentes ficam para conferir),
lista curta no ✏️ Editar + janela "👥 Escolher sócios" (marcar, ordem, sócio novo, participação só do empreendimento,
CPF repetido, levar a correção para os outros briefings), PDF/Excel continuam com os sócios, sincronização (merge) no
PC e no celular. Só dados fictícios."""
import os, json
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CEL = "file://" + os.environ.get("CEL_HTML", "/home/claude/mobile/site/index.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

# colunas: nome, CPF/CNPJ, nascimento, nacionalidade, estado civil, profissão, RG, endereço, participação, representante
EMP = ["ALFA PARTICIPAÇÕES LTDA", "11.222.333/0001-81", "", "", "", "", "", "Rua Fictícia, 10 – Curitiba/PR", "Sócia: 60%", "Ana Paula Souza"]
ANA_A = ["Ana Paula Souza", "123.456.789-09", "14/03/1975", "brasileira", "casada", "administradora", "1.234.567-8 SSP/PR", "Rua das Araucárias, 100", "Administradora", ""]
ANA_B = ["Ana Paula Souza", "123.456.789-09", "14/03/1975", "brasileira", "casada", "administradora", "1.234.567-8 SSP/PR", "Rua Nova, 200", "Administradora", ""]
CARLOS = ["Carlos Eduardo Lima", "987.654.321-00", "", "brasileiro", "solteiro", "engenheiro", "", "Av. Exemplo, 5", "Sócio: 40%", ""]
MARINA = ["Marina Costa Ribeiro", "321.654.987-11", "", "brasileira", "", "advogada", "", "Rua Três, 3", "Sócia: 10%", ""]
PROJS = ["Residencial Alfa", "Residencial Beta", "Residencial Gama"]
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": f"a{i}", "titulo": f"Atividade {i}", "projeto": p, "data": "2026-12-11"} for i, p in enumerate(PROJS)],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#5fc77a", "Residencial Gama": "#e5c07b"}}

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768})
    pg = ctx.new_page(); erros = []; dialogos = []; resposta = {"v": True}
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: (dialogos.append(d.message), d.accept() if resposta["v"] else d.dismiss()))
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("""([d, emp, anaA, anaB, carlos, marina]) => { db = normalizeDb(d); rollover();
      db.briefings = { "Residencial Alfa": novoBriefing({ socios: [emp, anaA, carlos] }), "Residencial Beta": novoBriefing({ socios: [emp, anaB, marina] }) };
      db.briefings["Residencial Alfa"].upd = "2026-12-10T10:00:00Z"; db.briefings["Residencial Beta"].upd = "2026-12-01T10:00:00Z";
      persist = () => {}; document.getElementById('overlay').hidden = true; render(); }""", [DB, EMP, ANA_A, ANA_B, CARLOS, MARINA])
    ok(pg.evaluate("APP_VERSAO") == "V1.00.43", "PC mostra V1.00.43")

    print("--- 1ª vez: cadastro montado a partir dos briefings")
    ok(pg.evaluate("socSincronizar()") is True, "Cadastro criado")
    cad = pg.evaluate("db.socios")
    nomes = sorted(s["nome"] for s in cad.values())
    ok(nomes == ["ALFA PARTICIPAÇÕES LTDA", "Ana Paula Souza", "Carlos Eduardo Lima", "Marina Costa Ribeiro"], f"4 sócios, sem repetir quem está nos dois ({nomes})")
    ana = [s for s in cad.values() if s["nome"] == "Ana Paula Souza"][0]
    ok(ana["end"] == "Rua das Araucárias, 100", "Ana: fica a versão do briefing mais recente (Alfa), com o mesmo tanto de dados")
    ok(len(ana.get("variantes", [])) == 1 and ana["variantes"][0]["dados"]["end"] == "Rua Nova, 200" and ana["variantes"][0]["de"] == ["Residencial Beta"], "Ana: a versão diferente (Beta) fica para conferir")
    ok(all("part" not in s for s in cad.values()), "Participação / cargo NÃO vai para o cadastro (é de cada empreendimento)")
    ok(pg.evaluate("JSON.stringify(socSecao(db.briefings['Residencial Beta']).linhas[1])") == json.dumps(ANA_B, ensure_ascii=False, separators=(',', ':')), "Os briefings não mudam ao montar o cadastro")
    pg.evaluate("socAvisar()"); pg.wait_for_timeout(100)
    ok("Cadastro de sócios criado com 4" in pg.locator("#toast, .toast").first.inner_text() if pg.locator("#toast, .toast").count() else False, "Aviso: cadastro criado com 4 sócios, 1 para conferir")
    ok(pg.evaluate("socSincronizar()") is False, "2ª vez: nada muda")

    print("--- ✏️ Editar: lista curta no lugar da tabela larga")
    pg.evaluate("abrirBriefing('Residencial Alfa')"); pg.wait_for_timeout(300)
    pg.click("#brEditar"); pg.wait_for_timeout(300)
    sec = pg.locator(".br-sec.ed").filter(has=pg.locator(".soc-ed"))
    ok(sec.count() == 1, "Seção Sócios mostra a lista curta")
    ok(sec.locator("textarea.br-cel").count() == 0, "Sem a tabela de 10 colunas")
    ok(sec.locator(".soc-lin").count() == 3 and "Sócio: 40%" in sec.inner_text(), "3 sócios com a participação")
    ok("Escolher sócios (3)" in sec.inner_text() and "dados para conferir" in sec.inner_text(), "Botão 👥 Escolher sócios (3) e aviso de conferir")
    sec.locator('[data-a="soctab"]').click(); pg.wait_for_timeout(200)
    sec = pg.locator(".br-sec.ed").nth(pg.evaluate("brDraft.secoes.findIndex(s => s.id === 'socios')"))
    ok(sec.locator("textarea.br-cel").count() == 30, "'ver como tabela' mostra a tabela antiga")
    sec.locator('[data-a="soctab"]').click(); pg.wait_for_timeout(200)
    ok(pg.locator(".soc-ed").count() == 1, "'voltar para a lista'")

    print("--- janela 👥 Escolher sócios")
    pg.click('[data-a="socpop"]'); pg.wait_for_timeout(300)
    ok(pg.locator("#socOv").is_visible(), "Janela abriu")
    bx = pg.locator("#socModal").bounding_box()
    ok(bx["x"] >= 0 and bx["y"] >= 0 and bx["x"] + bx["width"] <= 1366 and bx["y"] + bx["height"] <= 768, f"Cabe na tela do notebook 1366x768 ({int(bx['width'])}x{int(bx['height'])})")
    ok("NESTE EMPREENDIMENTO (3)" in pg.locator(".soc-lista").inner_text().upper() and "OUTROS SÓCIOS CADASTRADOS (1)" in pg.locator(".soc-lista").inner_text().upper(), "3 neste empreendimento, 1 outro (Marina)")
    pg.locator('.soc-card[data-id]').filter(has_text="Ana Paula Souza").locator(".soc-ci").click(); pg.wait_for_timeout(200)
    ok("Dados diferentes para conferir" in pg.locator(".soc-dir").inner_text() and "Rua Nova, 200" in pg.locator(".soc-dir").inner_text(), "Ana: mostra a versão diferente do Beta")
    ok("123.4••.•••-••" in pg.locator(".soc-lista").inner_text(), "CPF mascarado na lista")
    pg.screenshot(path=f"{OUT}/v140_socios_conferir_1366.png")
    pg.locator(".soc-dir [data-var]").first.click(); pg.wait_for_timeout(200)
    ok(pg.locator('.soc-in[data-f="end"]').input_value() == "Rua Nova, 200" and "conferir" not in pg.locator(".soc-dir").inner_text(), "'Usar esta': o cadastro fica com o endereço novo")
    # marcar a Marina
    pg.locator('.soc-card').filter(has_text="Marina").locator("input").click(); pg.wait_for_timeout(200)
    pg.locator('.soc-in[data-part]').fill("Sócia: 5%")
    ok("NESTE EMPREENDIMENTO (4)" in pg.locator(".soc-lista").inner_text().upper(), "Marina marcada")
    # sócio novo
    pg.click('[data-novo]'); pg.wait_for_timeout(200)
    pg.locator('.soc-in[data-f="nome"]').fill("Pedro Henrique Dias")
    pg.locator('.soc-in[data-f="doc"]').fill("111.222.333-44")
    pg.locator('.soc-in[data-f="end"]').fill("Rua Quatro, 44, apto 401 – Bairro Fictício – Curitiba/PR – CEP 80000-000 (texto longo aparece inteiro)")
    pg.locator('.soc-in[data-part]').fill("Sócio: 1%")
    ok(pg.locator(".soc-nm").inner_text() == "Pedro Henrique Dias", "Sócio novo cadastrado na janela")
    pg.locator('.soc-card').filter(has_text="Pedro Henrique Dias").locator("[data-up]").click(); pg.wait_for_timeout(150)
    ord_ = pg.evaluate("socPop.sel.map(id => socPop.cad[id].nome)")
    ok(ord_[-2] == "Pedro Henrique Dias", f"↑ muda a ordem ({ord_})")
    # CPF repetido
    pg.click('[data-novo]'); pg.wait_for_timeout(150)
    pg.locator('.soc-in[data-f="nome"]').fill("Carlos E. Lima")
    pg.locator('.soc-in[data-f="doc"]').fill("98765432100"); pg.locator('.soc-in[data-f="doc"]').blur(); pg.wait_for_timeout(200)
    ok("Já existe no cadastro" in pg.locator(".soc-dir").inner_text(), "CPF repetido: avisa que já existe")
    pg.click('[data-usar]'); pg.wait_for_timeout(200)
    ok(pg.evaluate("socPop.sel.length") == 5 and pg.evaluate("Object.keys(socPop.cad).length") == 5, "'Usar o que já existe': sem sócio repetido")
    # corrigir o endereço da empresa (está também no Beta)
    pg.locator('.soc-card').filter(has_text="ALFA PARTICIPAÇÕES").locator(".soc-ci").click(); pg.wait_for_timeout(150)
    pg.locator('.soc-in[data-f="end"]').fill("Rua Corrigida, 99 – Curitiba/PR")
    ok("também em 1 outro(s): Residencial Beta" in pg.locator(".soc-sub").inner_text(), "Mostra em que outros briefings o sócio aparece")
    pg.screenshot(path=f"{OUT}/v140_socios_1366.png")
    # Esc com alteração: pergunta; respondendo Cancelar, continua aberta
    resposta["v"] = False; pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    ok(dialogos and "Descartar" in dialogos[-1] and pg.locator("#socOv").is_visible(), "Esc com alterações pergunta antes de fechar")
    resposta["v"] = True; dialogos.clear()
    pg.click('[data-aplicar]'); pg.wait_for_timeout(300)
    ok(any("Levar a correção também para o briefing: Residencial Beta" in d for d in dialogos), "Pergunta se leva a correção para o Beta")
    ok(not pg.locator("#socOv").is_visible(), "Janela fechou")
    ok(pg.locator("#brOv").is_visible() and pg.evaluate("!!brDraft"), "Continua no ✏️ Editar do briefing")
    lin = pg.evaluate("socSecao(brDraft).linhas")
    ok([l[0] for l in lin] == ["ALFA PARTICIPAÇÕES LTDA", "Ana Paula Souza", "Carlos Eduardo Lima", "Pedro Henrique Dias", "Marina Costa Ribeiro"], f"Briefing com 5 sócios na ordem escolhida")
    ok(lin[0][8] == "Sócia: 60%" and lin[4][8] == "Sócia: 5%" and lin[3][8] == "Sócio: 1%", "Participação de cada um neste empreendimento")
    ok(lin[1][7] == "Rua Nova, 200" and lin[0][7] == "Rua Corrigida, 99 – Curitiba/PR", "Dados vêm do cadastro")
    ok(len(lin[0]) == 10, "Mesmas 10 colunas de antes")
    beta = pg.evaluate("socSecao(db.briefings['Residencial Beta']).linhas")
    ok(beta[0][7] == "Rua Corrigida, 99 – Curitiba/PR" and beta[0][8] == "Sócia: 60%", "Beta recebeu a correção (participação do Beta não muda)")
    ok(beta[1][7] == "Rua Nova, 200", "Beta: Ana continua igual")
    ok(pg.evaluate("Object.keys(db.socios).length") == 5 and pg.evaluate("Object.values(db.socios).every(s => !s.variantes)"), "Cadastro com 5 sócios, nada pendente")
    ok(pg.evaluate("socSecao(db.briefings['Residencial Alfa']).linhas.length") == 3, "O briefing do Alfa só muda ao clicar em Salvar")
    pg.screenshot(path=f"{OUT}/v140_editar_lista_1366.png")
    pg.click("#brSalvar"); pg.wait_for_timeout(400)
    ok(pg.evaluate("socSecao(db.briefings['Residencial Alfa']).linhas.length") == 5, "Salvar grava os 5 sócios no briefing")
    ok("Pedro Henrique Dias" in pg.locator("#brMain").inner_text() and "📋" in pg.locator("#brMain").inner_text(), "Ver briefing: sócios com 'copiar qualificação' como antes")

    print("--- PDF e Excel continuam com os sócios")
    pg.evaluate("""() => { window.__pdf = ""; window.open = () => ({ document: { open(){}, write(h) { window.__pdf += h; }, close(){} }, focus(){}, print(){}, addEventListener(){}, close(){} }); }""")
    pg.evaluate("gerarPdfBriefing('Residencial Alfa')"); pg.wait_for_timeout(200)
    pdf = pg.evaluate("window.__pdf")
    ok("Pedro Henrique Dias" in pdf and "Marina Costa Ribeiro" in pdf, "PDF com os sócios")
    ok("111.2" in pdf and "111.222.333-44" not in pdf, "PDF continua com o CPF mascarado")
    xl = pg.evaluate("async () => { const rows = await lerXlsx(briefingParaXlsx('Residencial Alfa', db.briefings['Residencial Alfa'])); return JSON.stringify(rows); }")
    ok("Pedro Henrique Dias" in xl and "Sócio: 1%" in xl, "Excel com os sócios e a participação")

    print("--- sócio que entra pelo Excel ou pelo celular vai para o cadastro")
    pg.evaluate("socSecao(db.briefings['Residencial Beta']).linhas.push(['Rita Nova', '555.666.777-88', '', '', '', '', '', 'Rua Cinco', 'Sócia: 3%', ''])")
    ok(pg.evaluate("socSincronizar()") is True and pg.evaluate("Object.values(db.socios).some(s => s.nome === 'Rita Nova')"), "Sócio novo do briefing entra no cadastro")
    pg.evaluate("socSecao(db.briefings['Residencial Beta']).linhas[1][7] = 'Endereço antigo'")
    ok(pg.evaluate("socSincronizar()") is False and pg.evaluate("Object.values(db.socios).every(s => !s.variantes)"), "Depois da 1ª vez, dado antigo num briefing não cria pendência")

    print("--- janela sem alterações fecha direto; sócio sem uso pode sair do cadastro")
    pg.evaluate("abrirBriefing('Residencial Beta')"); pg.wait_for_timeout(200); pg.click("#brEditar"); pg.wait_for_timeout(200)
    pg.click('[data-a="socpop"]'); pg.wait_for_timeout(200)
    dialogos.clear(); pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
    ok(not dialogos and not pg.locator("#socOv").is_visible() and pg.locator("#brOv").is_visible(), "Esc sem alterações fecha só a janela de sócios")
    pg.evaluate("db.socios.soX = { nome: 'Sem Uso', doc: '', nasc: '', nac: '', civil: '', prof: '', rg: '', end: '', rep: '' }")
    pg.click('[data-a="socpop"]'); pg.wait_for_timeout(200)
    pg.locator('.soc-card').filter(has_text="Sem Uso").locator(".soc-ci").click(); pg.wait_for_timeout(150)
    pg.click('[data-del]'); pg.wait_for_timeout(150)
    ok(pg.locator('.soc-card').filter(has_text="Sem Uso").count() == 0, "🗑 Tirar do cadastro (só quem não está em nenhum briefing)")
    pg.click('[data-aplicar]'); pg.wait_for_timeout(200)
    ok("soX" not in pg.evaluate("Object.keys(db.socios)"), "Removido do cadastro")

    print("--- sincronização (merge) do cadastro")
    M = """() => { const s = (n, e) => ({ nome: n, doc: '', nasc: '', nac: '', civil: '', prof: '', rg: '', end: e, rep: '' });
      const base = { atividades: [], socios: { a: s('A', '1'), b: s('B', '1') } };
      const local = { atividades: [], socios: { a: s('A', 'local'), b: s('B', '1'), c: s('C', 'novo PC') } };
      const remoto = { atividades: [], socios: { a: s('A', '1'), b: s('B', 'remoto'), d: s('D', 'novo cel') } };
      const m = mergeDb(base, local, remoto); return Object.keys(m.socios).sort().join() + '|' + m.socios.a.end + '|' + m.socios.b.end; }"""
    ok(pg.evaluate(M) == "a,b,c,d|local|remoto", "PC: junta sócio a sócio (novos dos dois lados, cada correção vale)")
    ok(pg.evaluate("() => !('socios' in mergeDb({atividades: []}, {atividades: []}, {atividades: []}))"), "Arquivo sem cadastro continua sem")
    ok(not erros, f"Sem erros na página {erros[:3]}")

    print("--- celular")
    cel = ctx.new_page(); ecel = []
    cel.on("pageerror", lambda e: ecel.append(str(e)))
    cel.set_viewport_size({"width": 390, "height": 800})
    cel.goto(CEL); cel.wait_for_timeout(600)
    ok(cel.evaluate("APP_VERSAO") == "V1.00.26", "Celular mostra V1.00.26")
    ok(cel.evaluate(M) == "a,b,c,d|local|remoto", "Celular: mesmo merge do cadastro (não perde sócio novo do PC)")
    sw = open(os.path.join(os.path.dirname(CEL[7:]), "sw.js"), encoding="utf-8").read() if os.path.exists(os.path.join(os.path.dirname(CEL[7:]), "sw.js")) else ""
    ok(not sw or "agenda-app-V1.00.26" in sw, "sw.js com o cache V1.00.26")
    html = open(CEL[7:], encoding="utf-8").read()
    ok(all(x not in html for x in ["BR_SEMENTES", "52.933", "_LOGO"]), "Celular sem dados de exemplo nem logo")
    ok(not ecel, f"Celular sem erros {ecel[:3]}")
    br.close()

print("\nRESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas)))
