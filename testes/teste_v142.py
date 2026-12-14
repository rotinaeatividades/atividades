"""V1.00.42 (PC): 📚 biblioteca do memorial sem textos duplicados.
Na importação, cada texto é comparado com a biblioteca inteira (1-2 letras diferentes, palavras em outra ordem,
"será entregue", pontuação); números diferentes (60x60 x 60x120) e palavras curtas diferentes (PVC x PVA) nunca são
juntados. Na biblioteca, 🔀 Procurar parecidos + Juntar (escolhe o texto que fica, conta os ambientes, cópia antes,
memorial emitido volta a MINUTA) e ↩ Desfazer a última junção. Só dados fictícios."""
import os, json
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
from docx import Document

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

WORD = os.path.join(OUT, "v142_memorial_beta.docx")
d = Document()
d.add_table(rows=1, cols=1).cell(0, 0).text = "ACABAMENTOS ÁREA PRIVATIVA E ÁREA COMUM"
d.add_paragraph("ÁREAS PRIVATIVAS")
d.add_paragraph("a) Banheiro:")
d.add_paragraph("PISO: Sera entregue em porcelanato acetinaod")          # erro de digitação
d.add_paragraph("PAREDE: Será entregue com pintura PVA e massa corrida")  # ordem invertida
d.add_paragraph("TETO: Será entregue com forro de PVC")                   # PVA x PVC: não junta
d.add_paragraph("b) Cozinha:")
d.add_paragraph("PISO: Sera entregue em porcelanato acetinaod")
d.add_paragraph("RODAPÉ: Será entregue em porcelanato 60x120")            # 60x60 x 60x120: não junta
d.save(WORD)

BIB = {"acab": {
    "PISO-01": {"item": "Piso", "texto": "Será entregue em porcelanato acetinado", "curto": ""},
    "PAREDE-01": {"item": "Parede", "texto": "Será entregue com massa corrida e pintura PVA", "curto": ""},
    "TETO-01": {"item": "Teto", "texto": "Será entregue com forro de PVA", "curto": ""},
    "RODAPE-01": {"item": "Rodapé", "texto": "Será entregue em porcelanato 60x60", "curto": ""}},
    "marcas": [], "textos": {}}
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": "a1", "titulo": "x", "projeto": "Residencial Alfa", "data": "2026-12-13"}, {"id": "a2", "titulo": "y", "projeto": "Residencial Beta", "data": "2026-12-13"}],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#5fc77a"}, "memBiblioteca": BIB}

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    pg = br.new_page(viewport={"width": 1366, "height": 768}); erros = []; dialogos = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda dd: (dialogos.append(dd.message), dd.accept()))
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); persist = () => {}; window.copias = 0; fxCopiaAntes = async () => { copias++; return 'copia.json' }; document.getElementById('overlay').hidden = true; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.45", "PC mostra V1.00.45")

    print("--- regra de 'parecido'")
    casos = [("Piso", "Será entregue em porcelanato acetinado", "Sera entregue em porcelanato acetinaod", True, "1 letra trocada"),
             ("Parede", "Massa corrida e pintura PVA na cor branca", "Pintura PVA e massa corrida na cor branca", True, "palavras em outra ordem"),
             ("Piso", "SERÁ ENTREGUE EM PORCELANATO.", "porcelanato", True, "maiúsculas, ponto e 'será entregue'"),
             ("Teto", "Forro de PVC", "Forro de PVA", False, "PVC x PVA (palavra curta) não junta"),
             ("Piso", "Porcelanato 60x60", "Porcelanato 60x120", False, "60x60 x 60x120 não junta"),
             ("Piso", "Piso vinílico", "Piso laminado", False, "vinílico x laminado não junta")]
    for it, a, b, esp, nome in casos:
        ok(pg.evaluate("([i, a, b]) => mdParecido(i, a, i, b)", [it, a, b]) == esp, nome)
    ok(not pg.evaluate("mdParecido('Piso', 'porcelanato acetinado', 'Parede', 'porcelanato acetinado')"), "Itens diferentes (Piso x Parede) não juntam")

    print("--- importação compara com a biblioteca")
    pg.evaluate("abrirMemorial('Residencial Beta')"); pg.wait_for_timeout(200)
    pg.set_input_files("#mdFile", WORD); pg.wait_for_timeout(900)
    L = pg.evaluate("mdImport.lig")
    sug = {v["cod"]: v["n"] for v in L["sugBib"].values()}
    ok(sug == {"PISO-01": 2, "PAREDE-01": 1}, f"Sugere PISO-01 (2 ambientes) e PAREDE-01 ({sug})")
    ok(not L["novos"], "Não cria acabamento novo parecido")
    txt = pg.locator("#mdMain").inner_text()
    ok("parecidos com textos que já estão na" in txt.lower() and "acetinaod" in txt, "Conferência mostra os parecidos, com os dois textos")
    ok(pg.locator('input[data-juntar^="bib|"]:checked').count() == 2, "Já vêm marcados")
    pg.screenshot(path=f"{OUT}/v142_importar_parecidos_1366.png")
    pg.locator('input[data-juntar^="bib|parede"]').uncheck()                  # o usuário desmarca a parede
    pg.click('[data-a="impgravar"]'); pg.wait_for_timeout(500)
    m = pg.evaluate("db.memoriais['Residencial Beta']")
    its = {(a["nome"], i["item"]): i for a in m["ambientes"] for i in a["itens"]}
    ok(its[("Banheiro", "Piso")].get("lib") == "PISO-01" and its[("Cozinha", "Piso")].get("lib") == "PISO-01", "Marcado: os 2 pisos usam PISO-01")
    ok(not its[("Banheiro", "Parede")].get("lib") and "pintura PVA e massa corrida" in its[("Banheiro", "Parede")]["texto"], "Desmarcado: a parede fica com o texto próprio")
    ok(not its[("Banheiro", "Teto")].get("lib"), "Teto (PVC) não foi ligado ao TETO-01 (PVA)")
    ok(not any("_sug" in i for i in its.values()), "Nada de marcação interna gravada")
    ok(sorted(pg.evaluate("Object.keys(db.memBiblioteca.acab)")) == ["PAREDE-01", "PISO-01", "RODAPE-01", "TETO-01"], "Biblioteca sem código duplicado")

    print("--- 🔀 Procurar parecidos e Juntar")
    pg.evaluate("""db.memBiblioteca.acab['PISO-02'] = {item: 'Piso', texto: 'Porcelanato acetinado será entregue', curto: 'Porcelanato'};
      db.memoriais['Residencial Alfa'] = mdNovo('Residencial Alfa');
      db.memoriais['Residencial Alfa'].ambientes = [{id: 'x1', grupo: 'ÁREAS PRIVATIVAS', sub: '', nome: 'Sala', itens: [{id: 'i1', item: 'Piso', lib: 'PISO-02'}]},
        {id: 'x2', grupo: 'ÁREAS PRIVATIVAS', sub: '', nome: 'Quarto', itens: [{id: 'i2', item: 'Piso', lib: 'PISO-02'}]}];
      const ma = db.memoriais['Residencial Alfa']; ma.rev = 0; ma.revBase = mdConteudo(ma);
      mdSel = '__bib'; mdBibAba = 'acab'; renderMd();""")
    ok(not pg.evaluate("mdMinuta(db.memoriais['Residencial Alfa'])"), "Alfa está emitido (Rev. 00)")
    pg.click('[data-a="bibpar"]'); pg.wait_for_timeout(300)
    ok(pg.evaluate("JSON.stringify(mdBibPares)") == json.dumps([["PISO-01", "PISO-02"]], separators=(",", ":")), "Acha 1 par: PISO-01 ≈ PISO-02 (o mais usado vem marcado)")
    bx = pg.locator(".md-pares").bounding_box()
    ok(bx["x"] + bx["width"] <= 1366, "Lista cabe na largura do notebook")
    pg.screenshot(path=f"{OUT}/v142_parecidos_1366.png")
    pg.locator('input[name="mdpar0"][value="PISO-01"]').check()
    c0 = pg.evaluate("copias")
    pg.click('[data-a="bibjuntar"]'); pg.wait_for_timeout(400)
    msg = dialogos[-1] if dialogos else ""
    ok("Juntar PISO-02 em PISO-01" in msg and "2 ambiente(s) de 1 empreendimento(s) (Residencial Alfa)" in msg, "Pergunta antes, com quantos ambientes mudam")
    ok("próxima revisão" in msg and "cópia de segurança" in msg, "Avisa do memorial emitido e da cópia de segurança")
    ok(pg.evaluate("copias") == c0 + 1, "Guardou a cópia antes de juntar")
    ok("PISO-02" not in pg.evaluate("Object.keys(db.memBiblioteca.acab)"), "PISO-02 saiu da biblioteca")
    ok(pg.evaluate("db.memoriais['Residencial Alfa'].ambientes.every(a => a.itens[0].lib === 'PISO-01')"), "Sala e Quarto (Alfa) passam a usar PISO-01")
    ok(pg.evaluate("db.memBiblioteca.acab['PISO-01'].curto") == "Porcelanato", "Texto curto do comercial aproveitado")
    ok(pg.evaluate("mdMinuta(db.memoriais['Residencial Alfa'])"), "Alfa (emitido) volta a MINUTA: entra na próxima revisão")
    ok(pg.evaluate("mdUso('PISO-01').amb") == 4, "PISO-01 agora em 4 ambientes")

    print("--- ↩ Desfazer a última junção")
    ok(pg.locator('[data-a="bibdesjuntar"]').count() == 1, "Botão ↩ Desfazer a última junção")
    pg.click('[data-a="bibdesjuntar"]'); pg.wait_for_timeout(300)
    ok("PISO-02" in pg.evaluate("Object.keys(db.memBiblioteca.acab)") and pg.evaluate("db.memoriais['Residencial Alfa'].ambientes[0].itens[0].lib") == "PISO-02", "Volta como antes")
    ok(not pg.evaluate("mdMinuta(db.memoriais['Residencial Alfa'])"), "Alfa volta a ser Rev. 00")
    pg.evaluate("delete db.memBiblioteca.acab['PISO-02']; db.memoriais['Residencial Alfa'].ambientes.forEach(a => a.itens[0].lib = 'PISO-01'); mdBibPar = false; renderMd()")
    pg.click('[data-a="bibpar"]'); pg.wait_for_timeout(200)
    ok("Nenhum texto parecido" in pg.locator(".md-pares").inner_text(), "Sem parecidos: avisa que está tudo certo")
    ok(not erros, f"Sem erros na página {erros[:3]}")
    br.close()

print("\nRESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas)))
