"""V1.00.43 (PC): 📐 memoriais em Word no formato dos modelos originais.
Construtora, Caixa e Infraestrutura saem com a casca do Word original (fontes, cabeçalho, rodapé, logo CAIXA),
MINUTA no cabeçalho só enquanto não emitido, logo do briefing no cabeçalho da construtora; identificação da Caixa
completada com o 📒 briefing (achado mesmo com nome um pouco diferente) e aviso quando não acha; aba Pontos com ▲▼
(mínimo 0, "–" vale 0, "0" sai no Word) e títulos escuros; ◀ Anterior / Próximo ▶ e "Ir para…" nos ambientes.
Só dados fictícios."""
import os, io, re, zipfile, base64, struct, zlib
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright
from docx import Document

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

def png(w, h, cor=(200, 30, 30)):           # logo fictício
    raw = b"".join(b"\x00" + bytes(cor) * w for _ in range(h))
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")
LOGO = png(40, 20)
DB = {"versao": 1, "briefingsIniciais": True,
      "atividades": [{"id": "a1", "titulo": "x", "projeto": "ALFA", "data": "2026-12-13"}, {"id": "a2", "titulo": "y", "projeto": "Residencial Gama", "data": "2026-12-13"}],
      "cores": {"ALFA": "#2e7df3", "Residencial Gama": "#5fc77a"}}
def xmls(b):
    z = zipfile.ZipFile(io.BytesIO(b)); return z, {n: z.read(n).decode("utf-8", "ignore") for n in z.namelist() if n.endswith((".xml", ".rels"))}

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True)
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("""([d, logo]) => { db = normalizeDb(d); rollover(); persist = () => {}; fxCopiaAntes = async () => '';
      db.briefings = { "Residencial Alfa": novoBriefing({ ident: { "Nome comercial": "Residencial Alfa", "Incorporadora (SPE)": "Alfa Incorporadora SPE Ltda",
        "Construtora": "Construtora Fictícia Ltda", "Endereço do terreno": "Rua das Flores, 100 – Curitiba/PR", "CEP": "80000-000" } }) };
      db.briefings["Residencial Alfa"].logo = "data:image/png;base64," + logo;
      document.getElementById('overlay').hidden = true; render(); }""", [DB, base64.b64encode(LOGO).decode()])
    ok(pg.evaluate("APP_VERSAO") == "V1.00.46", "PC mostra V1.00.46")

    print("--- briefing achado mesmo com nome diferente (etiqueta ALFA x briefing Residencial Alfa)")
    ok(pg.evaluate("mdAcharBriefing('ALFA') === db.briefings['Residencial Alfa']"), "ALFA → briefing Residencial Alfa")
    ok(pg.evaluate("mdAcharBriefing('Residencial Gama') === null"), "Sem briefing parecido: não inventa")
    pg.evaluate("abrirMemorial('ALFA')"); pg.wait_for_timeout(200); pg.click('[data-a="criar"]'); pg.wait_for_timeout(300)
    pg.evaluate("""const m = db.memoriais['ALFA']; m.caixa.ident = {proponente: '', construtora: '', empreendimento: '', endereco: '', cidade: 'Curitiba - PR'};
      m.ambientes = [{id: 'b1', grupo: 'ÁREAS PRIVATIVAS', sub: '', nome: 'Sala', itens: [{id: 'i1', item: 'Piso', texto: 'Será entregue em porcelanato'}]},
        {id: 'b2', grupo: 'ÁREAS PRIVATIVAS', sub: '', nome: 'Quarto', itens: [{id: 'i2', item: 'Piso', texto: 'Será entregue em laminado'}]},
        {id: 'b3', grupo: 'ÁREAS COMUNS', sub: '', nome: 'Hall', itens: [{id: 'i3', item: 'Piso', texto: 'Será entregue em granito'}]}];
      mdAmb = 'b1'; mdAba = 'amb'; renderMd();""")
    idf = pg.evaluate("mdIdentFinal(db.memoriais['ALFA'], 'ALFA')")
    ok(idf["proponente"] == "Alfa Incorporadora SPE Ltda" and idf["construtora"] == "Construtora Fictícia Ltda" and "Rua das Flores" in idf["endereco"], "Identificação vazia vem do briefing na hora de gerar")
    ok("Não achei o 📒 briefing" not in pg.locator("#mdMain").inner_text(), "Sem aviso quando o briefing é achado")

    print("--- ◀ Anterior / Próximo ▶ / Ir para…")
    ok("1 de 3" in pg.locator(".md-nav").inner_text() and pg.locator('[data-a="ambprev"]').is_disabled(), "Mostra 1 de 3, ◀ desligado no primeiro")
    pg.click('[data-a="ambnext"]'); pg.wait_for_timeout(150)
    ok(pg.evaluate("mdAmb") == "b2" and "2 de 3" in pg.locator(".md-nav").inner_text(), "Próximo ▶ vai para o Quarto (2 de 3)")
    pg.select_option("#mdIrAmb", "b3"); pg.wait_for_timeout(150)
    ok(pg.evaluate("mdAmb") == "b3" and pg.locator('[data-a="ambnext"]').is_disabled(), "'Ir para…' vai direto ao Hall; ▶ desligado no último")
    pg.click('[data-a="ambprev"]'); pg.wait_for_timeout(150)
    ok(pg.evaluate("mdAmb") == "b2", "◀ Anterior volta")
    pg.screenshot(path=f"{OUT}/v143_navegar_ambientes_1366.png")

    print("--- aba Pontos: ▲▼")
    pg.evaluate("""db.memoriais['ALFA'].pontos.linhas[0] = ['Sala', '–', '1', '2 + 1 USB', '', 'texto livre']; mdAba = 'pontos'; renderMd();""")
    cel = lambda j: pg.evaluate(f"db.memoriais['ALFA'].pontos.linhas[0][{j}]")
    pg.click('[data-a="pmais"][data-pl="0"][data-j="1"]'); pg.wait_for_timeout(100)
    ok(cel(1) == "1", "▲ em '–' vira 1")
    pg.click('[data-a="pmenos"][data-pl="0"][data-j="2"]'); pg.wait_for_timeout(100)
    pg.click('[data-a="pmenos"][data-pl="0"][data-j="2"]'); pg.wait_for_timeout(100)
    ok(cel(2) == "0", "▼ para em 0 (nunca negativo)")
    pg.click('[data-a="pmais"][data-pl="0"][data-j="3"]'); pg.wait_for_timeout(100)
    ok(cel(3) == "3 + 1 USB", "▲ em '2 + 1 USB' vira '3 + 1 USB'")
    pg.click('[data-a="pmenos"][data-pl="0"][data-j="4"]'); pg.wait_for_timeout(100)
    ok(cel(4) == "0", "▼ em campo vazio fica 0")
    pg.click('[data-a="pmais"][data-pl="0"][data-j="5"]'); pg.wait_for_timeout(100)
    ok(cel(5) == "texto livre", "Campo com texto não muda (só digitando)")
    ok(pg.locator('[data-a="pmais"][data-j="0"]').count() == 0, "Coluna Ambiente sem botões")
    bg = pg.evaluate("getComputedStyle(document.querySelector('#mdOv .br-t th input.br-col')).backgroundColor")
    ok(bg != "rgb(255, 255, 255)", f"Títulos das colunas escuros ({bg})")
    bx = pg.locator("#mdMain .br-sec").first.bounding_box()
    ok(bx["x"] + bx["width"] <= 1366, "Tabela de pontos cabe na largura do notebook")
    pg.screenshot(path=f"{OUT}/v143_pontos_1366.png")

    print("--- Word no molde original")
    docs = {}
    for q in ["obra", "cx", "infra", "com"]:
        with pg.expect_download(timeout=20000) as dl: pg.evaluate(f"mdGerar('ALFA', '{q}')")
        f = os.path.join(OUT, f"v143_{q}.docx"); dl.value.save_as(f); docs[q] = open(f, "rb").read()
        try: Document(f); abre = True
        except Exception as e: abre = False; print(e)
        ok(abre, f"Word {q} abre")
    z, x = xmls(docs["cx"])
    d = x["word/document.xml"]
    ok("MEMORIAL DESCRITIVO - Especificações" in d and "HABITAÇÃO E EQUIPAMENTO COMUNITÁRIO" in d, "Caixa: cabeça do modelo (título e subtítulo)")
    ok("Verdana" in d, "Caixa: fonte Verdana do modelo")
    ok(any(n.startswith("word/media/") for n in z.namelist()) and "image" in x["word/_rels/document.xml.rels"], "Caixa: logo da CAIXA no documento")
    ok("ALFA INCORPORADORA SPE LTDA" in d and "CONSTRUTORA FICTÍCIA LTDA" in d and "RUA DAS FLORES" in d, "Caixa: proponente, construtora e endereço do briefing")
    ok(re.search(r">0<", d) is not None, "Ponto 0 sai como '0' no Word")
    ok(any("MINUTA" in v for k, v in x.items() if "header" in k), "Caixa: MINUTA no cabeçalho")
    ok(any("Versão CEF" in "".join(re.findall(r"<w:t[^>]*>([^<]*)<", v)) for k, v in x.items() if "footer" in k), "Caixa: rodapé do modelo")
    z, x = xmls(docs["infra"])
    ok("TERRAPLENAGEM" in x["word/document.xml"] and "INFRAESTRUTURA" in x["word/document.xml"], "Infra: modelo com TERRAPLENAGEM")
    ok(any("MINUTA" in v for k, v in x.items() if "header" in k), "Infra: MINUTA no cabeçalho")
    z, x = xmls(docs["obra"])
    hd = "".join(v for k, v in x.items() if re.match(r"word/header\d*\.xml", k))
    ok("Residencial Alfa" in hd and "Memorial Descritivo" in hd, "Construtora: cabeçalho do modelo com o nome do empreendimento")
    ok(z.read("word/media/image1.png") == LOGO and "<w:drawing>" in hd, "Construtora: logo do briefing no cabeçalho")
    ok("§" not in "".join(x.values()), "Nenhuma marcação § sobrando")
    ok("Será entregue em porcelanato" in x["word/document.xml"], "Construtora: acabamentos")

    print("--- sem MINUTA depois da Rev. 00")
    pg.evaluate("window.prompt = () => 'Primeira emissão'; mdEmitirRevisao()"); pg.wait_for_timeout(200)
    with pg.expect_download(timeout=20000) as dl: pg.evaluate("mdGerar('ALFA', 'cx')")
    f = os.path.join(OUT, "v143_cx_rev00.docx"); dl.value.save_as(f)
    z, x = xmls(open(f, "rb").read())
    ok(not any("MINUTA" in v for k, v in x.items() if "header" in k), "Rev. 00: sai sem a marca MINUTA")

    print("--- aviso quando não acha o briefing")
    pg.evaluate("abrirMemorial('Residencial Gama')"); pg.wait_for_timeout(150); pg.click('[data-a="criar"]'); pg.wait_for_timeout(300)
    ok("Não achei o 📒 briefing" in pg.locator("#mdMain").inner_text(), "Aviso amarelo: briefing não encontrado")
    ok(not erros, f"Sem erros na página {erros[:3]}")
    br.close()

print("\nRESULTADO: " + ("TUDO OK" if not falhas else f"{len(falhas)} FALHA(S): " + "; ".join(falhas)))
