"""V1.00.45 (PC):
1) 📐 Word do memorial (construtora, Caixa, infraestrutura, comercial): linhas de tabela nunca divididas, cabeçalho repetido,
   altura "pelo menos" (texto não é cortado), títulos presos ao que vem depois, sumário inteiro na mesma página, textos das
   tabelas centralizados, Caixa com "ÁREA COMUM/ÁREA PRIVATIVA" em todas as linhas e coluna larga o bastante (sem "PRIVATIV/A").
2) 🔗 Juntar empreendimentos duplicados: tudo passa para o principal, escolha quando os dois têm briefing, apelidos,
   só a última cópia de segurança e ↩ Desfazer.
3) 📐 Memorial: empreendimento numa caixinha no alto, 📚 Biblioteca como botão fixo, lista de ambientes sempre à esquerda.
4) 📒 Janela do vínculo com o briefing: botão "Cancelar" desfaz a conclusão sem mexer no briefing.
Só dados fictícios."""
import os, io, re, zipfile, subprocess, shutil, tempfile
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
from docx import Document

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": "a1", "titulo": "Pedir alvará", "projeto": "ALFA", "data": "2026-12-13"},
                     {"id": "n1", "titulo": "Cobrar projeto elétrico", "projeto": "NP03", "data": "2026-12-13"},
                     {"id": "n2", "titulo": "Revisar memorial", "projeto": "Novo Prado Teste", "data": "2026-12-13"}],
      "cores": {"ALFA": "#2e7df3", "NP3": "#f39a2e", "NP03": "#aa66cc", "Novo Prado Teste": "#5fc77a"},
      "contratos": {"c1": {"projeto": "Novo Prado Teste", "fornecedor": "Projetos Fictícios", "descricao": "Projeto", "valor": 1000, "etapas": []}},
      "config": {"etiquetas": {"NP03": {"br": True, "fin": True, "sigla": "NP03"}}}}

MONTA_MEMORIAL = """k => { const m = db.memoriais[k]; m.ambientes = [];
  const nomes = ['Sala de estar', 'Cozinha', 'Área de serviço', 'Banheiro social', 'Suíte', 'Dormitório', 'Sacada', 'Hall'];
  for (let i = 0; i < 30; i++) { const priv = i < 20; m.ambientes.push({ id: 'b' + i, grupo: priv ? 'ÁREAS PRIVATIVAS' : 'ÁREAS COMUNS', sub: priv ? 'Tipo ' + (1 + i % 3) : '', nome: nomes[i % 8] + ' ' + i,
    itens: [{ id: 'p' + i, item: 'Piso', texto: 'Será entregue em porcelanato retificado 60x60 cm, assentado com argamassa colante e rejunte epóxi na cor cinza, conforme projeto de paginação ' + i },
            { id: 'r' + i, item: 'Rodapé', texto: 'Rodapé em porcelanato h=7 cm' },
            { id: 'q' + i, item: 'Parede', texto: 'Pintura acrílica sobre massa corrida, cor branco neve, duas demãos, acabamento fosco aveludado' },
            { id: 't' + i, item: 'Teto', texto: 'Forro de gesso acartonado com pintura PVA' },
            { id: 'o' + i, item: 'Bancada', texto: 'Bancada em granito cinza andorinha com cuba de inox' }] }); }
  m.estrutura.forEach((e, j) => { if (e.tipo !== 'info' && !e.texto) e.texto = ['## Generalidades', '- Os serviços serão executados conforme projeto específico e normas técnicas vigentes.', '- Item complementar ' + j + ' com descrição técnica do sistema construtivo.'].join(String.fromCharCode(10)); });
  mdAmb = 'b0'; renderMd(); }"""

def xml_doc(f):
    z = zipfile.ZipFile(f); return z.read("word/document.xml").decode("utf-8")
def linhas(d):
    return re.findall(r"<w:tr\b.*?</w:tr>", d, re.S)

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("""d => { db = normalizeDb(d); rollover(); persist = () => {}; fxCopiaAntes = async () => '';
      db.briefings = { "NP3": novoBriefing({ ident: { "Nome comercial": "Novo Prado 3", "Incorporadora (SPE)": "NP3 Incorporadora SPE Ltda" } }),
                       "ALFA": novoBriefing({ ident: { "Nome comercial": "Residencial Alfa" } }) };
      document.getElementById('overlay').hidden = true; render(); }""", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.45", "PC mostra V1.00.45")

    # ------------------------------------------------------------------ 4) Cancelar no vínculo com o briefing
    print("--- 📒 Cancelar na janela do briefing")
    pg.evaluate("criarAtividadeVinculada('ALFA', 'alvara')"); pg.wait_for_timeout(200)
    a = pg.evaluate("db.atividades.find(a => a.brVinc && a.brVinc.v === 'alvara')")
    antes = pg.evaluate("JSON.stringify(db.briefings['ALFA'])")
    pg.evaluate("id => { const x = findTask(id); x.data = '2026-12-20'; render(); }", a["id"]); pg.wait_for_timeout(150)
    pg.evaluate("id => { const x = findTask(id); x.data = iso(today0()); render(); }", a["id"]); pg.wait_for_timeout(150)
    pg.locator(f'.item[data-id="{a["id"]}"] .check').first.click(); pg.wait_for_timeout(250)
    ok(pg.evaluate("!document.getElementById('vcOv').hidden"), "Concluir a atividade abre a janela 📒")
    ok(pg.locator("#vcCancelar").count() == 1 and pg.locator("#vcPular").count() == 1 and pg.locator("#vcOk").count() == 1, "Janela tem Cancelar, Pular e Salvar no briefing")
    pg.locator("#vcOv .panel").screenshot(path=f"{OUT}/v145_cancelar_briefing.png")
    pg.click("#vcCancelar"); pg.wait_for_timeout(200)
    x = pg.evaluate("id => findTask(id)", a["id"])
    ok(pg.evaluate("document.getElementById('vcOv').hidden"), "Cancelar fecha a janela")
    ok(not x["feita"] and "concluidaEm" not in x, "Cancelar: a atividade volta a ficar em aberto")
    ok(pg.evaluate("JSON.stringify(db.briefings['ALFA'])") == antes, "Cancelar: o briefing não mudou")
    pg.locator(f'.item[data-id="{a["id"]}"] .check').first.click(); pg.wait_for_timeout(250)
    pg.click("#vcPular"); pg.wait_for_timeout(150)
    ok(pg.evaluate("id => findTask(id).feita", a["id"]), "Pular continua concluindo sem preencher")

    # ------------------------------------------------------------------ 3) coluna da esquerda do memorial
    print("--- 📐 coluna da esquerda do memorial")
    pg.evaluate("abrirMemorial('ALFA')"); pg.wait_for_timeout(200); pg.click('[data-a="criar"]'); pg.wait_for_timeout(300)
    pg.evaluate(MONTA_MEMORIAL, "ALFA"); pg.wait_for_timeout(200)
    ok(pg.locator("#mdSide #mdEmpSel").count() == 1, "Empreendimento escolhido numa caixinha no alto")
    ok(pg.locator("#mdSide .md-bibbtn").count() == 1, "📚 Biblioteca é um botão fixo no alto")
    ok(pg.locator("#mdSide .br-item[data-k]").count() == 0, "A lista de empreendimentos saiu da coluna (fica só na caixinha)")
    ok(pg.locator("#mdSide .md-amb").count() == 30 and pg.locator("#mdSide .md-g").count() >= 2, "Abaixo, a lista de ambientes com os grupos")
    pg.screenshot(path=f"{OUT}/v145_memorial_coluna_1366.png")
    pg.click('[data-aba="dados"]'); pg.wait_for_timeout(150)
    ok(pg.locator("#mdSide .md-amb").count() == 30, "Lista de ambientes continua visível na aba Dados gerais")
    pg.locator('#mdSide .md-amb[data-amb="b3"]').click(); pg.wait_for_timeout(150)
    ok(pg.evaluate("mdAba") == "amb" and pg.evaluate("mdAmb") == "b3", "Clicar num ambiente abre ele na aba Ambientes")
    side = pg.locator("#mdSide").bounding_box()
    ok(side["width"] < 400, f"Coluna estreita no notebook ({side['width']:.0f}px)")
    pg.click("#mdSide .md-bibbtn"); pg.wait_for_timeout(200)
    ok(pg.evaluate("mdSel") == "__bib" and pg.locator("#mdSide .md-bibbtn.on").count() == 1, "📚 Biblioteca abre e fica destacada")
    pg.select_option("#mdEmpSel", "ALFA"); pg.wait_for_timeout(200)
    ok(pg.evaluate("mdSel") == "ALFA", "Trocar na caixinha volta para o empreendimento")

    # ------------------------------------------------------------------ 1) Word
    print("--- 📐 Word do memorial: paginação e tabelas")
    tmp = tempfile.mkdtemp(); docs = {}
    for q in ["obra", "cx", "infra", "com"]:
        with pg.expect_download(timeout=30000) as dl: pg.evaluate(f"mdGerar('ALFA', '{q}')")
        f = os.path.join(tmp, f"{q}.docx"); dl.value.save_as(f); docs[q] = f
        try: Document(f); abre = True
        except Exception as e: abre = False; print(e)
        ok(abre, f"Word {q} abre")
        d = xml_doc(f); trs = linhas(d)
        ok("<?md" not in d, f"{q}: nenhuma marca interna sobrando")
        ok('w:hRule="exact"' not in d, f"{q}: altura das linhas 'pelo menos' (nunca 'exatamente')")
        ok(trs and all("<w:cantSplit" in t for t in trs), f"{q}: nenhuma linha de tabela dividida entre páginas ({len(trs)} linhas)")
        ok("<w:tblHeader/>" in d, f"{q}: cabeçalho das tabelas repetido em cada página")
    d = xml_doc(docs["cx"])
    tab = d[d.index("REVESTIMENTOS, ACABAMENTOS E PINTURA"):]; tab = tab[:tab.index("</w:tbl>")]
    corpo = linhas(tab)[1:]
    prim = [re.sub(r"<[^>]+>", "", re.findall(r"<w:tc>.*?</w:tc>", t, re.S)[0]) for t in corpo[1:]]
    ok(prim and all(x in ("ÁREA PRIVATIVA", "ÁREA COMUM") for x in prim), f"Caixa: ÁREA COMUM/PRIVATIVA em todas as {len(prim)} linhas (sem célula vazia)")
    grid = [int(x) for x in re.findall(r'<w:gridCol w:w="(\d+)"', tab)]
    ok(grid[0] > 1000, f"Caixa: 1ª coluna larga o bastante para 'PRIVATIVA' ({grid[0]} twips; antes 867)")
    tcs = re.findall(r"<w:tc>.*?</w:tc>", tab, re.S)
    ok(all('<w:jc w:val="center"/>' in t and '<w:vAlign w:val="center"/>' in t for t in tcs), "Caixa: textos da tabela centralizados (horizontal e vertical)")
    ok(re.search(r'<w:pStyle w:val="Ttulo1"/><w:keepNext/>', d) is not None, "Caixa: título de seção 'manter com o próximo'")
    di = xml_doc(docs["infra"])
    ok(re.search(r'<w:pStyle w:val="Heading1"/><w:keepNext/>', di) is not None, "Infra: título de capítulo preso à tabela")
    ok(all("<w:keepNext/>" in t for t in linhas(di) if "<w:tblHeader/>" in t), "Infra: título de seção da tabela (ex.: 2.1) preso à 1ª linha")
    do = xml_doc(docs["obra"])
    s = do[do.index("SUMÁRIO"):]; sumario = re.findall(r'<w:p><w:pPr><w:keepNext/><w:tabs><w:tab w:val="left" w:pos="700"/>', s[:20000])
    ok(len(sumario) >= 10, f"Construtora: linhas do sumário presas umas às outras ({len(sumario)})")
    # PDF pelo LibreOffice (se houver): palavras não quebradas e títulos não sozinhos no fim da página
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if soffice and shutil.which("pdftotext"):
        for q in ["cx", "infra"]:
            subprocess.run([soffice, "--headless", "--convert-to", "pdf", "--outdir", tmp, docs[q]], capture_output=True, timeout=180)
        txt = subprocess.run(["pdftotext", "-layout", os.path.join(tmp, "cx.pdf"), "-"], capture_output=True, text=True).stdout
        ok(re.search(r"PRIVATIV\s*$", txt, re.M) is None and txt.count("PRIVATIVA") >= 20, "PDF Caixa: 'PRIVATIVA' nunca quebrado no meio")
        shutil.copy(os.path.join(tmp, "cx.pdf"), f"{OUT}/v145_caixa.pdf"); shutil.copy(os.path.join(tmp, "infra.pdf"), f"{OUT}/v145_infra.pdf")
        paginas = subprocess.run(["pdftotext", os.path.join(tmp, "infra.pdf"), "-"], capture_output=True, text=True).stdout.split("\f")
        soltos = []
        for i, pgtxt in enumerate(paginas[:-1]):
            ls = [l.strip() for l in pgtxt.split("\n") if l.strip() and not re.match(r"^(\d+/\d+|Versão CEF.*)$", l.strip())]
            if ls and re.match(r"^\d+(\.\d+)?\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{4,}$", ls[-1]): soltos.append(ls[-1])
        ok(not soltos, f"PDF Infra: nenhum título sozinho no fim da página {soltos}")
    else: print("  (LibreOffice não encontrado: pulando a conferência em PDF)")
    for q, f in docs.items(): shutil.copy(f, f"{OUT}/v145_{q}.docx")
    pg.evaluate("fecharMemorial()")

    # ------------------------------------------------------------------ 2) Juntar empreendimentos
    print("--- 🔗 Juntar empreendimentos")
    pg.evaluate("""() => { db.memoriais['Novo Prado Teste'] = mdNovo('Novo Prado Teste'); db.memoriais['Novo Prado Teste'].ambientes = [{ id: 'x1', grupo: 'ÁREAS COMUNS', sub: '', nome: 'Hall', itens: [] }]; }""")
    ok(pg.evaluate("juTodos().includes('Novo Prado Teste') && juTodos().includes('NP3') && juTodos().includes('NP03')"), "Lista tem todos os nomes (agenda, briefing, memorial, Financeiro)")
    pg.evaluate("openAjustes('sEmp')"); pg.wait_for_timeout(200)
    ok(pg.locator("#mgJuntar").is_visible(), "Ajustes → Empreendimentos tem o botão 🔗 Juntar empreendimentos")
    pg.click("#mgJuntar"); pg.wait_for_timeout(300)
    ok(pg.evaluate("!document.getElementById('juOv').hidden && document.getElementById('ajOv').hidden"), "Abre a janela de juntar (Ajustes fecha)")
    pg.select_option("#juP", "NP3"); pg.wait_for_timeout(100); pg.select_option("#juD", "Novo Prado Teste"); pg.wait_for_timeout(150)
    t = pg.locator("#juBody").inner_text()
    ok("memorial de Novo Prado Teste passa para NP3" in t and "briefing de NP3 continua igual" in t, "Resumo antes: memorial passa, briefing continua")
    ok(pg.input_value("#juApel") == "Novo Prado Teste", "Apelido sugerido: o nome antigo")
    pg.fill("#juApel", "Novo Prado Teste, ARBO"); pg.dispatch_event("#juApel", "input")
    pg.locator("#juOv .panel").screenshot(path=f"{OUT}/v145_juntar.png")
    pg.click("#juOk"); pg.wait_for_timeout(400)
    ok(pg.evaluate("!!db.memoriais['NP3'] && !db.memoriais['Novo Prado Teste'] && db.memoriais['NP3'].ambientes[0].nome === 'Hall'"), "Memorial passou para NP3")
    ok(pg.evaluate("!!db.briefings['NP3'] && brCampo(db.briefings['NP3'], 'Nome comercial') === 'Novo Prado 3'"), "Briefing do NP3 continua igual")
    ok(pg.evaluate("findTask('n2').projeto") == "NP3" and pg.evaluate("db.contratos.c1.projeto") == "NP3", "Atividades e contratos passaram para NP3")
    ok(not pg.evaluate("juTodos().includes('Novo Prado Teste')"), "'Novo Prado Teste' saiu da lista")
    ok(pg.evaluate("apelidoDe('ARBO')") == "NP3" and pg.evaluate("apelidoDe('novo prado teste')") == "NP3", "Apelidos guardados (ARBO e Novo Prado Teste → NP3)")
    ok(pg.evaluate("mdAcharBriefing('ARBO') === db.briefings['NP3']"), "Memorial com o nome ARBO acha o briefing do NP3")
    ok(pg.evaluate("fxProj('ARBO')") == "NP3", "Planilha do Financeiro com ARBO vai para NP3")
    u1 = pg.evaluate("juDesfazerInfo()")
    ok(u1 and u1["d"] == "Novo Prado Teste", "Cópia de segurança da junção guardada")

    print("--- segunda junção: os dois têm briefing (escolher qual fica) e só a última cópia")
    pg.evaluate("db.briefings['NP03'] = novoBriefing({ ident: { 'Nome comercial': 'NP03 versão B' } }); renderJuntar()")
    pg.select_option("#juD", "NP03"); pg.wait_for_timeout(150)
    ok(pg.locator(".ju-esc").count() == 1 and "Qual fica" in pg.locator(".ju-esc").inner_text(), "Os dois têm briefing: pergunta qual fica")
    pg.check('input[name="ju_br"][value="d"]')
    ok(pg.input_value("#juApel") == "NP03", "Apelido sugerido: NP03")
    pg.click("#juOk"); pg.wait_for_timeout(400)
    ok(pg.evaluate("brCampo(db.briefings['NP3'], 'Nome comercial')") == "NP03 versão B" and not pg.evaluate("!!db.briefings['NP03']"), "Ficou o briefing escolhido, com o nome NP3")
    ok(pg.evaluate("findTask('n1').projeto") == "NP3" and pg.evaluate("siglaDe('NP3')") == "NP03", "Atividades NP03 e a sigla NP03 passaram para NP3")
    u2 = pg.evaluate("juDesfazerInfo()")
    ok(u2["d"] == "NP03", "Só a ÚLTIMA cópia fica guardada (a da 1ª junção foi substituída)")
    pg.evaluate("fecharJuntar(); openAjustes('sEmp')"); pg.wait_for_timeout(150); pg.click("#ajOk"); pg.wait_for_timeout(200)
    ok(pg.evaluate("apelidoDe('ARBO')") == "NP3", "Ajustes → OK não apaga os apelidos")
    pg.evaluate("abrirJuntarEmp()"); pg.wait_for_timeout(300)
    ok(pg.locator("#juDesf").count() == 1, "Janela mostra ↩ Desfazer a última junção")
    pg.click("#juDesf"); pg.wait_for_timeout(400)
    ok(pg.evaluate("brCampo(db.briefings['NP3'], 'Nome comercial')") == "Novo Prado 3" and pg.evaluate("brCampo(db.briefings['NP03'], 'Nome comercial')") == "NP03 versão B", "Desfazer: os dois briefings voltam como eram")
    ok(pg.evaluate("findTask('n1').projeto") == "NP03" and pg.evaluate("siglaDe('NP03')") == "NP03" and not pg.evaluate("siglaDe('NP3')"), "Desfazer: atividades e sigla voltam para NP03")
    ok(pg.evaluate("apelidoDe('ARBO')") == "NP3" and not pg.evaluate("apelidoDe('NP03')"), "Desfazer: apelidos da 1ª junção continuam; o NP03 sai")
    ok(pg.evaluate("!!db.memoriais['NP3']"), "Desfazer só desfaz a última junção (memorial continua no NP3)")
    m = pg.evaluate("""() => { const b = { atividades: [], config: { a: 1 } }, l = { atividades: [], config: { a: 1, apelidos: { ARBO: 'NP3' } } }, r = { atividades: [], config: { a: 1 } };
      return mergeDb(b, l, r).config.apelidos; }""")
    ok(m == {"ARBO": "NP3"}, "Apelidos sincronizam com o celular junto com as regras (config)")
    ok(not erros, f"Sem erros na página {erros[:3]}")
    br.close()
shutil.rmtree(tmp, ignore_errors=True)
print("\nRESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas)))
