"""V1.00.46 (PC):
1) 🗓 Lista do dia: totalizador verde no rodapé = tarefas do dia + ⏳ aguardando (sem contar duas vezes).
2) 📐 Memorial: [[MARCAS:Categoria]] aparece como etiqueta colorida embaixo do texto (verde = tem marcas, vermelho =
   sem marca cadastrada); clicar abre a categoria em 📚 Biblioteca → 🏷 Marcas (cria se não existe) e há ↩ Voltar.
3) 📧 Anexo .msg do Outlook: o arquivo original é guardado; o cartão mostra assunto, remetente e data; clicar baixa o .msg
   (antes abria uma tela de símbolos). Anexos .msg antigos (sem os dados) são lidos na primeira vez que a janela abre.
O e-mail .msg do teste é montado aqui mesmo (formato "compound file" da Microsoft), só com dados fictícios."""
import os, struct, base64
PC = "file://" + os.environ.get("PC_HTML", "/home/claude/agenda-de-atividades.html")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/agenda-testes'); os.makedirs(OUT, exist_ok=True)
falhas = []
def ok(c, m):
    print(("  OK  " if c else "  FALHOU  ") + m)
    if not c: falhas.append(m)

# ---------------------------------------------------------------- monta um .msg fictício (compound file v3)
def cfb(streams):
    """streams: lista de (nome, bytes), todos no primeiro nível. Streams < 4096 vão para o mini stream."""
    SS, MSS, FREE, END, FATSEC = 512, 64, 0xFFFFFFFF, 0xFFFFFFFE, 0xFFFFFFFD
    mini, minifat, ents = bytearray(), [], []
    big = []
    for nome, dados in streams:
        if len(dados) < 4096:
            ini = len(mini) // MSS; n = max(1, -(-len(dados) // MSS))
            minifat += [ini + k + 1 for k in range(n - 1)] + [END]
            mini += dados + b"\0" * (n * MSS - len(dados))
            ents.append([nome, 2, ini, len(dados)])
        else:
            big.append(len(ents)); ents.append([nome, 2, None, len(dados), dados])
    # setores: 0 = FAT, depois minifat, diretório, mini stream, streams grandes
    def nsec(b): return max(1, -(-b // SS))
    mfb = struct.pack(f"<{len(minifat)}I", *minifat); mfb += b"\xff" * (nsec(len(mfb)) * SS - len(mfb))
    nents = len(ents) + 1; dirn = nsec(nents * 128)
    minin = nsec(len(mini)); mini += b"\0" * (minin * SS - len(mini))
    fat, setores = [FATSEC], []
    def cadeia(n):
        ini = len(fat); fat.extend([ini + k + 1 for k in range(n - 1)] + [END]); return ini
    mf_ini = cadeia(len(mfb) // SS); setores.append(mfb)
    dir_ini = cadeia(dirn)
    mini_ini = cadeia(minin)
    corpo_big = []
    for i in big:
        d = ents[i][4]; n = nsec(len(d)); ents[i][2] = cadeia(n); corpo_big.append(d + b"\0" * (n * SS - len(d)))
    assert len(fat) <= SS // 4
    fatb = struct.pack(f"<{len(fat)}I", *fat) + b"\xff" * (SS - 4 * len(fat))
    def ent(nome, tipo, ini, tam, filho=FREE, dir_=FREE):
        nb = (nome + "\0").encode("utf-16le")
        return nb + b"\0" * (64 - len(nb)) + struct.pack("<HBB", len(nb), tipo, 1) + struct.pack("<III", FREE, dir_, filho) + b"\0" * 16 + b"\0" * 4 + b"\0" * 16 + struct.pack("<IQ", ini, tam)
    d = ent("Root Entry", 5, mini_ini, minin * SS, filho=1)
    for k, e in enumerate(ents):   # irmãos encadeados pela direita
        d += ent(e[0], 2, e[2], e[3], dir_=(k + 2 if k + 1 < len(ents) else FREE))
    d += b"\0" * (dirn * SS - len(d))
    h = bytes.fromhex("D0CF11E0A1B11AE1") + b"\0" * 16 + struct.pack("<HHHHH", 0x3E, 3, 0xFFFE, 9, 6) + b"\0" * 6
    h += struct.pack("<IIIIIIIII", 0, 1, dir_ini, 0, 4096, mf_ini, len(mfb) // SS, END, 0)
    h += struct.pack("<I", 0) + b"\xff" * (436 - 4)
    assert len(h) == 512
    return h + fatb + mfb + d + bytes(mini) + b"".join(corpo_big)

def msg_ficticio(assunto, de, email, quando_filetime):
    u = lambda s: s.encode("utf-16le")
    props = b"\0" * 32 + struct.pack("<IIQ", (0x0039 << 16) | 0x0040, 6, quando_filetime)
    return cfb([("__substg1.0_0037001F", u(assunto)), ("__substg1.0_0C1A001F", u(de)),
                ("__substg1.0_5D01001F", u(email)), ("__substg1.0_0C1F001F", u("/O=EXCHANGE/OU=FICTICIO/CN=RECIPIENTS/CN=X")),
                ("__substg1.0_1000001F", u("Texto do e-mail fictício. " * 200)),   # corpo grande (> 4096 bytes)
                ("__properties_version1.0", props)])

# 15/12/2026 14:30 em Curitiba (UTC-3) = 17:30 UTC
import datetime
ft = int((datetime.datetime(2026, 12, 15, 17, 30, tzinfo=datetime.timezone.utc) - datetime.datetime(1601, 1, 1, tzinfo=datetime.timezone.utc)).total_seconds() * 10_000_000)
MSG = msg_ficticio("Aprovação do projeto legal – Residencial Alfa", "Prefeitura Fictícia", "protocolo@prefeitura-ficticia.gov.br", ft)
try:
    import olefile
    o = olefile.OleFileIO(MSG)
    ok(o.exists("__substg1.0_0037001F") and o.openstream("__substg1.0_1000001F").read()[:10] == "Texto do e".encode("utf-16le")[:10], "(conferência) .msg fictício é um compound file válido (olefile)")
except ImportError:
    print("  (olefile não instalado: pulando a conferência independente do .msg)")

DB = {"versao": 1,
      "atividades": [{"id": "a1", "titulo": "Pedir alvará", "projeto": "Residencial Alfa", "data": "2026-12-15"},
                     {"id": "a2", "titulo": "Conferir planta", "projeto": "Residencial Alfa", "data": "2026-12-15"},
                     {"id": "a3", "titulo": "Concluída hoje", "projeto": "Residencial Beta", "data": "2026-12-15", "feita": True, "concluidaEm": "2026-12-15T10:00:00"},
                     {"id": "w1", "titulo": "Minuta do contrato", "projeto": "Residencial Beta", "data": "2026-12-15", "aguardando": {"quem": "JURÍDICO", "desde": "2026-12-12", "ate": "2026-12-18"}},
                     {"id": "w2", "titulo": "Retorno da vistoria", "projeto": "Residencial Gama", "data": "2026-12-10", "aguardando": {"quem": "ENGENHARIA", "desde": "2026-12-08"}},
                     {"id": "f1", "titulo": "Tarefa de amanhã", "projeto": "Residencial Alfa", "data": "2026-12-16"}],
      "cores": {"Residencial Alfa": "#2e7df3", "Residencial Beta": "#f39a2e", "Residencial Gama": "#5fc77a"},
      "memBiblioteca": {"acab": {}, "marcas": [{"cat": "Fechaduras e dobradiças", "marcas": ["Pado", "Papaiz"]}], "textos": {}}}

FAKES = """() => {
  const nf = () => { throw new DOMException("not found", "NotFoundError"); };
  const arqs = new Map();
  window.pastaTeste = { name: "Anexos", kind: "directory", arqs,
    queryPermission: async () => "granted", requestPermission: async () => "granted",
    getFileHandle: async (n, o) => { if (!arqs.has(n) && !(o && o.create)) nf();
      return { getFile: async () => arqs.get(n) || new File([], n), createWritable: async () => ({ write: async b => arqs.set(n, b), close: async () => {} }) }; },
    removeEntry: async n => arqs.delete(n), entries: async function* () {} };
  anexosDir = pastaTeste;
}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = br.new_context(viewport={"width": 1366, "height": 768}, accept_downloads=True, timezone_id="America/Sao_Paulo")
    ctx.add_init_script("""(() => { const R = Date; const f = new R('2026-12-15T09:30:00').getTime();
      class D extends R { constructor(...a) { if (!a.length) super(f); else super(...a); } static now() { return f; } } window.Date = D; })()""")
    pg = ctx.new_page(); erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.goto(PC); pg.wait_for_timeout(600)
    pg.evaluate("d => { db = normalizeDb(d); rollover(); persist = () => {}; document.getElementById('overlay').hidden = true; render(); }", DB)
    ok(pg.evaluate("APP_VERSAO") == "V1.00.47", "PC mostra V1.00.47")

    # ------------------------------------------------------------------ 1) totalizador
    print("--- 🗓 totalizador no rodapé da lista do dia")
    ok(pg.evaluate("modoPainel()"), "Painel principal aberto (lista do dia)")
    foot = pg.locator(".day.today .foot")
    ok(foot.locator(".badge").first.inner_text() == "1/3", "Contador de sempre continua: 1/3 (feitas/tarefas do dia)")
    tot = foot.locator(".tot-hoje")
    ok(tot.count() == 1 and tot.inner_text() == "5", "Totalizador verde = 3 do dia + 2 aguardando = 5")
    ok("3 tarefas do dia + 2 ⏳ aguardando" in (tot.get_attribute("title") or ""), "Ao passar o mouse explica a conta")
    cor = pg.evaluate("getComputedStyle(document.querySelector('.tot-hoje')).backgroundColor")
    ok(cor == "rgb(46, 160, 67)", f"Totalizador em verde ({cor})")
    pg.screenshot(path=f"{OUT}/v146_totalizador_1366.png")
    foot.screenshot(path=f"{OUT}/v146_totalizador_rodape.png")
    # filtro por empreendimento: conta só o que aparece
    pg.evaluate("view.filtro = 'Residencial Alfa'; render()")
    ok(pg.locator(".day.today .tot-hoje").inner_text() == "2", "Com filtro (Alfa): só as 2 do Alfa (nenhum aguardando)")
    pg.evaluate("view.filtro = ''; render()")
    # na visão de semana o aguardando de hoje já está no dia: não conta duas vezes
    pg.evaluate("view.modo = 'semana'; render()")
    if True:
        ok(pg.locator(".day.today .tot-hoje").inner_text() == "5", "Visão da semana: também 5 (aguardando de hoje não conta duas vezes)")
        ok(pg.locator(".day:not(.today) .tot-hoje").count() == 0, "Só o dia de hoje tem o totalizador")
    pg.evaluate("view.modo = 'painel'; render()")

    # ------------------------------------------------------------------ 2) etiquetas de marcas no memorial
    print("--- 📐 etiquetas [[MARCAS:…]]")
    pg.evaluate("abrirMemorial('Residencial Alfa')"); pg.wait_for_timeout(200); pg.click('[data-a="criar"]'); pg.wait_for_timeout(300)
    pg.evaluate("""() => { const m = db.memoriais['Residencial Alfa']; const e = m.estrutura.find(x => x.tipo === 'cap');
      e.titulo = 'ESQUADRIAS'; e.texto = 'Portas internas semi-ocas com ferragens [[MARCAS:Fechaduras e dobradiças]].' + String.fromCharCode(10) + 'Louças [[MARCAS:Louças sanitárias]].';
      mdAba = 'sis'; renderMd(); }"""); pg.wait_for_timeout(300)
    tags = pg.locator("#mdMain .md-mtag")
    ok(tags.count() == 2, "Duas etiquetas embaixo do texto do capítulo")
    verde = pg.locator('#mdMain .md-mtag.ok').first
    ok(verde.count() and verde.inner_text() == "🏷 Fechaduras e dobradiças: Pado, Papaiz ou similar", f"Verde com as marcas: {verde.inner_text() if verde.count() else '-'}")
    vermelha = pg.locator('#mdMain .md-mtag.sem').first
    ok(vermelha.count() and "Louças sanitárias: sem marca cadastrada" in vermelha.inner_text(), "Vermelha: 'sem marca cadastrada'")
    ok(pg.evaluate("getComputedStyle(document.querySelector('.md-mtag.ok')).borderTopColor") == "rgb(46, 160, 67)" and
       pg.evaluate("getComputedStyle(document.querySelector('.md-mtag.sem')).borderTopColor") == "rgb(218, 54, 51)", "Cores verde e vermelha")
    ta = pg.locator("#mdMain .md-mtag").first.locator("xpath=../preceding-sibling::textarea[1]")
    ok(ta.count() == 1, "Etiquetas ficam logo abaixo do campo de texto")
    vermelha.scroll_into_view_if_needed(); cap = pg.locator("#mdMain .md-cap").first
    cap.screenshot(path=f"{OUT}/v146_memorial_etiquetas.png")
    pg.screenshot(path=f"{OUT}/v146_memorial_etiquetas_1366.png")
    # digitar uma nova marcação: a etiqueta aparece na hora
    ta.click(); pg.keyboard.press("End"); pg.keyboard.type(" Pisos [[MARCAS:Fechaduras e dobradiças]] e [[MARCAS:Pisos]]")
    ok(pg.locator("#mdMain .md-cap").first.locator(".md-mtag").count() == 3, "Ao digitar, a etiqueta nova aparece na hora (repetida não duplica)")
    # clicar na vermelha: abre 🏷 Marcas com a categoria criada e em foco
    pg.locator('#mdMain .md-mtag.sem', has_text="Louças").click(); pg.wait_for_timeout(300)
    ok(pg.evaluate("mdSel === '__bib' && mdBibAba === 'marcas'"), "Clique abre 📚 Biblioteca → 🏷 Marcas")
    ok(pg.evaluate("mdBib().marcas.some(c => c.cat === 'Louças sanitárias')"), "Categoria que faltava foi criada no cadastro")
    ok(pg.evaluate("document.activeElement && document.activeElement.closest('tr.md-mfoco') && document.activeElement.dataset.mlist !== undefined"), "Cursor já no campo das marcas dessa categoria")
    ok(pg.evaluate("db.memoriais['Residencial Alfa'].estrutura.find(x => x.titulo === 'ESQUADRIAS').texto.includes('[[MARCAS:Pisos]]')"), "O que foi digitado antes do clique ficou gravado")
    pg.keyboard.type("Deca, Celite"); pg.keyboard.press("Tab"); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{OUT}/v146_memorial_marcas_1366.png")
    ok(pg.locator('[data-a="mdvoltar"]').is_visible(), "Botão ↩ Voltar ao memorial")
    pg.click('[data-a="mdvoltar"]'); pg.wait_for_timeout(300)
    ok(pg.evaluate("mdSel === 'Residencial Alfa' && mdAba === 'sis'"), "Voltar leva de volta à mesma aba do memorial")
    ok(pg.locator('#mdMain .md-mtag.ok', has_text="Louças sanitárias: Deca, Celite ou similar").count() == 1, "Etiqueta ficou verde com as marcas novas")
    ok("Deca ou Celite" in pg.evaluate("mdExpandir(db.memoriais['Residencial Alfa'].estrutura.find(x => x.titulo === 'ESQUADRIAS').texto, db.memoriais['Residencial Alfa'])"),
       "Word continua igual: a marcação vira 'Deca ou Celite'")
    pg.evaluate("fecharMemorial()")

    # ------------------------------------------------------------------ 3) anexo .msg
    print("--- 📧 anexo .msg do Outlook")
    pg.evaluate(FAKES)
    pg.evaluate("() => openDetails(document.querySelector('.day.today .item[data-id=a1]') || document.body, findTask('a1'))"); pg.wait_for_timeout(300)
    b64 = base64.b64encode(MSG).decode()
    pg.evaluate("""b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      [...document.querySelectorAll('*')].find(e => e._anexar)._anexar([new File([u], 'RE Aprovação do projeto legal.msg', { type: 'application/vnd.ms-outlook' })]); }""", b64)
    pg.wait_for_timeout(600)
    x = pg.evaluate("findTask('a1').anexos[0]")
    ok(x["nome"] == "RE Aprovação do projeto legal.msg" and x["arq"].endswith(".msg"), "Arquivo .msg guardado na pasta de anexos")
    ok(pg.evaluate("pastaTeste.arqs.values().next().value.size") == len(MSG), "O .msg original é guardado inteiro (mesmo tamanho)")
    m = x.get("msg") or {}
    ok(m.get("assunto") == "Aprovação do projeto legal – Residencial Alfa", f"Assunto lido: {m.get('assunto')}")
    ok(m.get("de") == "Prefeitura Fictícia" and m.get("email") == "protocolo@prefeitura-ficticia.gov.br", f"Remetente lido: {m.get('de')} <{m.get('email')}>")
    ok(m.get("data", "").startswith("2026-12-15T17:30"), f"Data lida: {m.get('data')}")
    card = pg.locator(".anx-mail")
    ok(card.count() == 1, "Cartão de e-mail no lugar do ícone 📎")
    t = card.inner_text()
    ok("Aprovação do projeto legal – Residencial Alfa" in t and "De: Prefeitura Fictícia <protocolo@prefeitura-ficticia.gov.br>" in t and "15/12/2026 14:30" in t,
       "Cartão mostra assunto, remetente e data (horário de Curitiba)")
    ok("abrir no Outlook" in t, "Cartão avisa que abre no Outlook")
    pg.locator(".det-modal").screenshot(path=f"{OUT}/v146_anexo_msg.png")
    pg.screenshot(path=f"{OUT}/v146_anexo_msg_1366.png")
    abas = len(ctx.pages)
    with pg.expect_download() as dl:
        card.click()
    d = dl.value
    ok(d.suggested_filename == "RE Aprovação do projeto legal.msg", f"Clique baixa o e-mail com o nome original ({d.suggested_filename})")
    ok(open(d.path(), "rb").read() == MSG, "O arquivo baixado é o .msg original, byte a byte")
    pg.wait_for_timeout(300)
    ok(len(ctx.pages) == abas, "Não abre aba nova com símbolos")
    # .msg anexado antes desta versão (sem os dados): lê na primeira vez que a janela abre
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    pg.evaluate("() => { const a = findTask('a1'); delete a.anexos[0].msg; render(); }")
    pg.evaluate("() => openDetails(document.querySelector('.day.today .item[data-id=a1]') || document.body, findTask('a1'))"); pg.wait_for_timeout(700)
    ok((pg.evaluate("findTask('a1').anexos[0].msg") or {}).get("assunto") == "Aprovação do projeto legal – Residencial Alfa", "Anexo .msg antigo: dados lidos ao abrir a janela")
    ok("Prefeitura Fictícia" in pg.locator(".anx-mail").inner_text(), "Anexo antigo também mostra o remetente")
    # arquivo que não é .msg de verdade: não quebra
    ok(pg.evaluate("lerMsgOutlook(new Uint8Array(600).buffer)") is None, "Arquivo estragado/não-Outlook: não quebra (fica só com o nome)")
    # imagem continua igual
    pg.evaluate("[...document.querySelectorAll('*')].find(e => e._anexar)._anexar([new File(['png'], 'foto.png', { type: 'image/png' })])"); pg.wait_for_timeout(400)
    ok(pg.locator(".anx-t img").count() == 1 and pg.locator(".anx-mail").count() == 1, "Imagens continuam como miniatura ao lado do e-mail")

    ok(not erros, "Sem erros na tela" + (f": {erros}" if erros else ""))
    br.close()

print("\nRESULTADO:", "TUDO OK" if not falhas else f"{len(falhas)} FALHA(S)")
