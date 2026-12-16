"""V1.00.41 (PC) e V1.00.26 (celular): 📐 Memorial descritivo.
Um cadastro por empreendimento (ambientes + acabamentos + capítulos + pontos + exclusões + Caixa + infraestrutura),
📚 biblioteca de acabamentos e 🏷 marcas para todos os empreendimentos, importação do memorial geral do Word
(conferência antes de gravar, desfazer), editor de item ("só neste ambiente" / "em todos"), Word da construtora,
Caixa, infraestrutura e comercial + PDF comercial, MINUTA e revisões, sincronização (merge) no PC e no celular.
Só dados fictícios: o Word importado é montado aqui mesmo pelo teste."""
import os, json, zipfile, io
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CEL = "file://" + os.environ.get("CEL_HTML", "/home/claude/mobile/site/index.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
from docx import Document

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

# ---------- memorial geral fictício (mesmo formato do Word da construtora)
def faixa(doc, t):
    doc.add_table(rows=1, cols=1).cell(0, 0).text = t
def negrito(doc, t):
    doc.add_paragraph().add_run(t).bold = True
WORD = os.path.join(OUT, "v141_memorial_alfa.docx")
d = Document()
t = d.add_table(rows=1, cols=2); t.cell(0, 0).text = "Incorporação: Alfa Incorporadora Ltda"; t.cell(0, 1).text = "Arquitetura: Escritório Fictício"
faixa(d, "DADOS GERAIS")
t = d.add_table(rows=2, cols=2)
t.cell(0, 0).text = "Empreendimento:"; t.cell(0, 1).text = "Residencial Alfa"
t.cell(1, 0).text = "Endereço:"; t.cell(1, 1).text = "Rua Fictícia, 100 – Curitiba/PR"
faixa(d, "DETALHAMENTO GERAL")
negrito(d, "1. ESTRUTURA")
d.add_paragraph("Estrutura em concreto armado conforme projeto estrutural.")
negrito(d, "2. METAIS")
d.add_paragraph("Os metais sanitários serão das marcas Deca ou Docol ou Fabrimar.")
faixa(d, "ACABAMENTOS ÁREA PRIVATIVA E ÁREA COMUM")
d.add_paragraph("ÁREAS PRIVATIVAS")
d.add_paragraph("a) Banheiro:")
d.add_paragraph("PISO: Será entregue em porcelanato acetinado")
d.add_paragraph("PAREDE: Será entregue em revestimento cerâmico na área do box")
d.add_paragraph("b) Cozinha:")
d.add_paragraph("PISO: Será entregue em porcelanato acetinado")
d.add_paragraph("TETO: Será entregue com forro de gesso e pintura PVA na cor branca")
d.add_paragraph("ÁREAS COMUNS")
d.add_paragraph("a) Hall de entrada:")
d.add_paragraph("PISO: Será entregue em porcelanato polido")
faixa(d, "EXCLUSÕES")
d.add_paragraph("Não fazem parte do escopo:")
d.add_paragraph("Box do banheiro")
d.save(WORD)

PROJS = ["Residencial Alfa", "Residencial Beta"]
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": f"a{i}", "titulo": f"Atividade {i}", "projeto": p, "data": "2026-12-13"} for i, p in enumerate(PROJS)],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#5fc77a"}}

def docx_txt(b):
    z = zipfile.ZipFile(io.BytesIO(b)); return {n: z.read(n).decode("utf-8", "ignore") for n in z.namelist() if n.endswith(".xml")}

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True)
    pg = ctx.new_page(); erros = []; dialogos = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda dd: (dialogos.append(dd.message), dd.accept()))
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); persist = () => {}; fxCopiaAntes = async () => null; document.getElementById('overlay').hidden = true; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.47", "PC mostra V1.00.47")

    print("--- botão 📐 Memorial e janela")
    ok(pg.locator("#mdBtn").is_visible(), "Botão 📐 na barra de cima")
    pg.evaluate("view.filtro = 'Residencial Alfa'"); pg.click("#mdBtn"); pg.wait_for_timeout(300)
    ok(pg.locator("#mdOv").is_visible(), "Janela do memorial abriu")
    bx = pg.locator("#mdOv .br-wrap").bounding_box()
    ok(bx["x"] >= 0 and bx["y"] >= 0 and bx["x"] + bx["width"] <= 1366 and bx["y"] + bx["height"] <= 768, f"Cabe na tela do notebook 1366x768 ({int(bx['width'])}x{int(bx['height'])})")
    ok("ainda não tem memorial" in pg.locator("#mdMain").inner_text(), "Empreendimento sem memorial: mostra as 3 formas de começar")

    print("--- começar do modelo padrão (Residencial Beta)")
    pg.evaluate("abrirMemorial('Residencial Beta')"); pg.wait_for_timeout(200)
    pg.click('[data-a="criar"]'); pg.wait_for_timeout(300)
    m = pg.evaluate("db.memoriais['Residencial Beta']")
    ok(m and len([e for e in m["estrutura"] if e["tipo"] == "cap"]) >= 5 and len(m["infra"]) > 20, "Modelo padrão: capítulos e infraestrutura")
    ok(m["rev"] is None and pg.evaluate("mdMinuta(db.memoriais['Residencial Beta'])"), "Nasce como MINUTA")

    print("--- importar o Word (Residencial Alfa)")
    pg.evaluate("abrirMemorial('Residencial Alfa')"); pg.wait_for_timeout(200)
    pg.set_input_files("#mdFile", WORD); pg.wait_for_timeout(900)
    ok(pg.evaluate("mdImport && mdImport.tipo") == "geral", "Reconhece o memorial geral")
    ok("nada foi gravado ainda" in pg.locator("#mdMain").inner_text() and pg.locator('[data-a="impgravar"]').is_visible(), "Mostra a conferência antes de gravar (botão Gravar)")
    ok(pg.evaluate("!db.memoriais['Residencial Alfa']"), "Nada gravado antes de confirmar")
    pg.screenshot(path=f"{OUT}/v141_conferencia_1366.png")
    pg.click('[data-a="impgravar"]'); pg.wait_for_timeout(600)
    m = pg.evaluate("db.memoriais['Residencial Alfa']")
    nomes = [a["nome"] for a in m["ambientes"]]
    ok(nomes == ["Banheiro", "Cozinha", "Hall de entrada"], f"3 ambientes ({nomes})")
    ok([a["grupo"] for a in m["ambientes"]] == ["ÁREAS PRIVATIVAS", "ÁREAS PRIVATIVAS", "ÁREAS COMUNS"], "Grupos (privativas / comuns)")
    ok(m["dados"][0]["r"] == "Empreendimento" and m["dados"][0]["v"] == "Residencial Alfa", "Dados gerais lidos")
    pisos = [it for a in m["ambientes"] for it in a["itens"] if it["item"] == "Piso"]
    cod = pisos[0].get("lib")
    ok(cod and pisos[1].get("lib") == cod and pisos[2].get("lib") != cod, f"Texto repetido em 2 ambientes vira 📚 {cod}; o diferente não")
    bib = pg.evaluate("db.memBiblioteca")
    ok(bib["acab"][cod]["texto"] == "Será entregue em porcelanato acetinado", "Texto guardado na biblioteca")
    cat = [c for c in bib["marcas"] if c["marcas"] == ["Deca", "Docol", "Fabrimar"]]
    ok(len(cat) == 1, f"Lista de marcas virou categoria do cadastro ({[c['cat'] for c in bib['marcas']]})")
    cap = [e for e in m["estrutura"] if e["tipo"] == "cap" and e["titulo"] == "METAIS"][0]
    ok(f"[[MARCAS:{cat[0]['cat']}]]" in cap["texto"], "No capítulo fica a marcação [[MARCAS:…]]")
    ok(pg.evaluate("mdExpandir(db.memoriais['Residencial Alfa'].estrutura.find(e => e.titulo === 'METAIS').texto, db.memoriais['Residencial Alfa'])").find("Deca ou Docol ou Fabrimar") >= 0, "A marcação vira 'Deca ou Docol ou Fabrimar'")
    ok(pg.evaluate("!!mdUltimoDesfazer && mdUltimoDesfazer.k === 'Residencial Alfa'"), "Guarda o 'desfazer esta importação'")
    pg.screenshot(path=f"{OUT}/v141_ambientes_1366.png")

    print("--- editor de item: biblioteca 'só aqui' / 'em todos'")
    pg.evaluate("mdAba = 'amb'; mdAmb = db.memoriais['Residencial Alfa'].ambientes[0].id; renderMd()"); pg.wait_for_timeout(200)
    pg.locator(".md-it").first.click(); pg.wait_for_timeout(200)
    ok(pg.locator("#mdItOv").is_visible(), "Editor do item abriu")
    bx = pg.locator("#mdItBody").bounding_box()
    ok(bx["y"] >= 0 and bx["y"] + bx["height"] <= 768, "Editor cabe na tela")
    pg.fill("#mdItTexto", "Será entregue em porcelanato retificado"); pg.click('[data-ia="salvar"]'); pg.wait_for_timeout(200)
    ok(pg.locator(".md-pergunta").count() == 1 and "Aplicar onde" in pg.locator(".md-pergunta").inner_text(), "Pergunta onde aplicar (texto usado em 2 ambientes)")
    pg.click('[data-ia="soaqui"]'); pg.wait_for_timeout(200)
    m = pg.evaluate("db.memoriais['Residencial Alfa']")
    ok(m["ambientes"][0]["itens"][0].get("texto") == "Será entregue em porcelanato retificado" and not m["ambientes"][0]["itens"][0].get("lib"), "'Só neste ambiente': o Banheiro ganha texto próprio")
    ok(m["ambientes"][1]["itens"][0]["lib"] == cod and pg.evaluate(f"db.memBiblioteca.acab['{cod}'].texto") == "Será entregue em porcelanato acetinado", "A Cozinha e a biblioteca não mudam")
    pg.evaluate("mdAmb = db.memoriais['Residencial Alfa'].ambientes[1].id; renderMd()"); pg.wait_for_timeout(200)
    pg.evaluate(f"db.memoriais['Residencial Alfa'].ambientes[2].itens[0] = {{id: 'x1', item: 'Piso', lib: '{cod}'}}")
    pg.locator(".md-it").first.click(); pg.wait_for_timeout(200)
    pg.fill("#mdItTexto", "Será entregue em porcelanato 60x60"); pg.click('[data-ia="salvar"]'); pg.wait_for_timeout(200)
    pg.click('[data-ia="todos"]'); pg.wait_for_timeout(200)
    ok(pg.evaluate(f"db.memBiblioteca.acab['{cod}'].texto") == "Será entregue em porcelanato 60x60", "'Em todos': muda na biblioteca")
    ok(pg.evaluate("mdTexto(db.memoriais['Residencial Alfa'].ambientes[2].itens[0])") == "Será entregue em porcelanato 60x60", "… e em todos os ambientes que usam o código")

    print("--- abas (cabem na tela, sem erro)")
    for aba in ["dados", "sis", "pontos", "excl", "caixa", "infra"]:
        pg.evaluate(f"mdAba = '{aba}'; renderMd()"); pg.wait_for_timeout(120)
        w = pg.evaluate("document.getElementById('mdMain').scrollWidth <= document.getElementById('mdMain').clientWidth + 2")
        ok(w, f"Aba {aba}: sem rolagem para o lado")
    pg.evaluate("mdSel = '__bib'; renderMd()"); pg.wait_for_timeout(150)
    ok("vale para todos os empreendimentos" in pg.locator("#mdMain").inner_text(), "📚 Biblioteca única para todos os empreendimentos")
    pg.screenshot(path=f"{OUT}/v141_biblioteca_1366.png")
    pg.evaluate("mdSel = 'Residencial Alfa'; mdAba = 'amb'; renderMd()")

    print("--- os 4 Word + PDF comercial")
    docs = {}
    for q in ["obra", "cx", "infra", "com"]:
        with pg.expect_download() as dl: pg.evaluate(f"mdGerar('Residencial Alfa', '{q}')")
        f = os.path.join(OUT, f"v141_{q}.docx"); dl.value.save_as(f)
        docs[q] = (dl.value.suggested_filename, open(f, "rb").read())
        try: Document(f); abre = True
        except Exception: abre = False
        ok(abre, f"Word {q} abre ({dl.value.suggested_filename})")
    nome, b = docs["obra"]; x = docx_txt(b)
    ok("MINUTA" in nome and "construtora" in nome, "Nome do arquivo com 'construtora' e 'MINUTA'")
    ok(any("MINUTA" in v for k, v in x.items() if "header" in k), "Marca d'água MINUTA no cabeçalho")
    ok("Deca ou Docol ou Fabrimar" in x["word/document.xml"] and "Será entregue em porcelanato retificado" in x["word/document.xml"], "Construtora: marcas e acabamentos")
    xc = docx_txt(docs["cx"][1])["word/document.xml"]
    ok("HABITAÇÃO E EQUIPAMENTO COMUNITÁRIO" in xc and "Hall de entrada" in xc.replace("HALL DE ENTRADA", "Hall de entrada"), "Caixa: modelo Caixa com os ambientes")
    xi = docx_txt(docs["infra"][1])["word/document.xml"]
    ok("TERRAPLENAGEM" in xi.upper(), "Infraestrutura: capítulos do modelo")
    xm = docx_txt(docs["com"][1])["word/document.xml"]
    ok("BANHEIRO" in xm.upper() and "Box do banheiro" not in xm, "Comercial: ambientes, sem as exclusões da construtora")
    html = pg.evaluate("(() => { const w = window.open; let h = ''; window.open = () => ({ document: { open() {}, write(x) { h += x }, close() {} }, focus() {}, print() {} }); mdGerar('Residencial Alfa', 'compdf'); window.open = w; return h })()")
    ok("BANHEIRO" in html.upper() and "MINUTA" in html, "PDF comercial montado (com MINUTA)")
    open(os.path.join(OUT, "v141_comercial.html"), "w", encoding="utf-8").write(html)

    print("--- revisão")
    pg.evaluate("window.prompt = () => 'Primeira emissão'; mdEmitirRevisao()"); pg.wait_for_timeout(200)
    ok(pg.evaluate("db.memoriais['Residencial Alfa'].rev") == 0 and not pg.evaluate("mdMinuta(db.memoriais['Residencial Alfa'])"), "Rev. 00 emitida: deixa de ser minuta")
    with pg.expect_download() as dl: pg.evaluate("mdGerar('Residencial Alfa', 'obra')")
    ok("Rev 00" in dl.value.suggested_filename, f"Arquivo com 'Rev 00' ({dl.value.suggested_filename})")
    pg.evaluate("db.memoriais['Residencial Alfa'].ambientes[0].itens[0].texto = 'Outro texto'")
    ok(pg.evaluate("mdMinuta(db.memoriais['Residencial Alfa'])"), "Mudou algo depois da Rev. 00: volta a ser MINUTA")

    print("--- desfazer a importação")
    pg.evaluate("window.confirm = () => true")
    pg.evaluate("mdDesfazer()"); pg.wait_for_timeout(300)
    ok(pg.evaluate("!db.memoriais['Residencial Alfa']"), "Desfazer volta ao que era antes (sem memorial)")

    print("--- sincronização (merge)")
    M = """() => { const base = {atividades: [], memoriais: {A: {upd: '1'}}, memBiblioteca: {acab: {X: {texto: 'base'}}}};
      const local = {atividades: [], memoriais: {A: {upd: '2', v: 'local'}, B: {upd: '1'}}, memBiblioteca: {acab: {X: {texto: 'local'}}}};
      const remoto = {atividades: [], memoriais: {A: {upd: '1'}, C: {upd: '1'}}, memBiblioteca: {acab: {X: {texto: 'base'}}}};
      const m = mergeDb(base, local, remoto); return Object.keys(m.memoriais).sort().join() + '|' + m.memoriais.A.v + '|' + m.memBiblioteca.acab.X.texto; }"""
    ok(pg.evaluate(M) == "A,B,C|local|local", "PC: memorial e biblioteca do PC não se perdem ao sincronizar")
    ok(pg.evaluate("() => { const m = mergeDb({atividades: []}, {atividades: []}, {atividades: []}); return !('memoriais' in m) && !('memBiblioteca' in m) }"), "Arquivo sem memorial continua sem")
    ok(not erros, f"Sem erros na página {erros[:3]}")

    print("--- celular")
    cel = ctx.new_page(); ecel = []
    cel.on("pageerror", lambda e: ecel.append(str(e)))
    cel.set_viewport_size({"width": 390, "height": 800})
    cel.goto(CEL); cel.wait_for_timeout(600)
    ok(cel.evaluate("APP_VERSAO") == "V1.00.27", "Celular mostra V1.00.27")
    ok(cel.evaluate(M) == "A,B,C|local|local", "Celular: mesmo merge (não apaga o memorial feito no PC)")
    sw = os.path.join(os.path.dirname(CEL[7:]), "sw.js")
    ok(not os.path.exists(sw) or "agenda-app-V1.00.27" in open(sw, encoding="utf-8").read(), "sw.js com o cache V1.00.27")
    h = open(CEL[7:], encoding="utf-8").read()
    ok(all(x not in h for x in ["BR_SEMENTES", "52.933", "_LOGO"]), "Celular sem dados de exemplo nem logo")
    ok("abrirMemorial" not in h and "MD_INFRA_PADRAO" not in h, "Memorial é só do PC (não vai para o celular)")
    ok(not ecel, f"Celular sem erros {ecel[:3]}")
    br.close()

print("\nRESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas)))
