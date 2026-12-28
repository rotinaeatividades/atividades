# App do computador em módulos (desde V1.00.44)

O `agenda-de-atividades.html` que o Oiti instala continua sendo **um arquivo só**. Ele é **montado** juntando os
pedaços desta pasta, na ordem de `ordem.txt`, pelo `fonte/montar_pc.py`. A montagem é exata: cada pedaço é um
trecho contínuo do arquivo final (nenhum código é reescrito).

## Regra de ouro (para o Claude)
**Leia só o módulo que a tarefa muda.** Use a tabela abaixo para achar o módulo; para achar uma função,
`grep -n "function nome(" fonte/pc/js/*.js`. Não leia o HTML montado inteiro nem os arquivos privados.

## Mapa dos módulos

| Módulo | O que tem |
|---|---|
| `00_inicio.html` | `<!DOCTYPE>`, `<head>`, título (o ícone vem do privado `favicon.html`) |
| `css/01_geral.css` | Estilos gerais: barra do topo, painel principal, calendário, aguardando, filtros, abas, relatórios, foco, avisos, janelas grandes |
| `css/02_janelas.css` | Estilos do 📒 briefing, 🏆 prêmio, anexos, janela 📝, 👥 sócios, 🔁 Financeiro no Excel, marcos, telas sobrepostas |
| `css/02b_kpi.css` | Estilos da tela do 📊 KPI (o CSS dos slides fica em `KP_CSS`, no `js/20_kpi.js`). Fica antes do 03, que fecha o `</style>` |
| `css/03_memorial.css` | Estilos do 📐 memorial |
| `01_tela.html` | O HTML do corpo: barra do topo, janelas fixas (overlay, ajustes, briefing, financeiro, memorial…) |
| `js/01_arquivo_sincronizar_desfazer.js` | **`APP_VERSAO`**, abrir/gravar o atividades.json, cópia de emergência (IndexedDB), merge com o celular (`mergeDb`, `mergeBriefing`), desfazer (Ctrl+Z) |
| `js/02_regras_datas_visualizacao.js` | Atrasadas passam para hoje (`rollover`), datas, feriados, cores, preferências de visualização |
| `js/03_desenhar_agenda_painel.js` | Desenhar a agenda (`render`), 3 dias/semana e o painel principal (⏳ · dia · 💰📅⚑) |
| `js/04_interacoes_relatorios.js` | Cliques na agenda, concluir, editar, relatórios, utilidades; V1.00.51/52: divisórias do painel (`PAINEL_LADOS`, `larguraPainel`, `limiteLado`, `view.ladoEsq`/`ladoDir`, `#divEsq`/`#divDir`; limites repetidos no CSS `--esq`/`--dir`) |
| `js/05_avisos_marcos_ajustes_menu.js` | 🔔 avisos, ⚑ marcos (datas e avisos), 📋 resumo da semana, 📂 página do empreendimento, ⚙ Ajustes, ☰ menu |
| `js/06_atividade_anexos_historico_busca.js` | + Nova atividade, 📎 anexos (V1.00.46: 📧 .msg do Outlook com `lerMsgOutlook`, cartão `msgCardHtml`, baixar), 🕓 histórico, 🔎 busca rápida |
| `js/07_briefing_premio_pdf.js` | 📒 briefing (modelo, tela, edição), 🏆 prêmio, PDF do briefing, bloco de notas |
| `js/08_socios_parte1.js` / `js/08_socios_parte2.js` | 👥 qualificação e cadastro de sócios, janela Escolher sócios (o privado `blue_logo.js` fica entre as duas partes) |
| `js/09_briefing_excel_vinculo.js` | 📤📥 briefing no Excel, 🔗 vínculo atividade → briefing |
| `js/10_financeiro.js` | 💰 contratos por etapas, pagamentos, gastos avulsos, fechamento, planilha mensal |
| `js/11_financeiro_excel_etapas.js` | 🔁 Financeiro no Excel (baixar/importar/conferência), telas do Financeiro, 📅 etapas na agenda |
| `js/12_revisoes_status_atalhos_repeticao_detalhes.js` | 🔁 revisões do briefing, 📋 relatório de status, painel de marcos, ⌨️ atalhos, repetições, janela 📝 detalhes |
| `js/13_backup_etiquetas_aguardando_arrastar.js` | 🛡 backup e cópia do app, etiquetas/empreendimentos, ⏳ aguardando, arrastar e soltar, `startup()` |
| `js/13b_juntar_empreendimentos.js` | 🔗 juntar empreendimentos duplicados (V1.00.45), apelidos (`db.config.apelidos`, `apelidoDe`), ↩ desfazer a última junção (IndexedDB `juDesfazer`) |
| `js/20_kpi.js` | 📊 KPI (V1.00.48): `db.kpi`, tempos das etapas (`kpTempo`), ligação com a atividade (`a.kpiVinc`, `kpiSincronizar` chamado no `persist`), tela, importar do Excel (conferência, ↩ desfazer no IndexedDB `kpDesfazer`), slides, tela cheia e PDF. V1.00.49: `kpCef` (datas da CEF em `cefD`), `kpPaginas` (divisão das cidades). V1.00.50: `kpPilha` (cidades empilhadas), `kpGlossario` (slide Empreendimentos), `kpCefMotivo` (quem entra no slide da CEF; caixinha em `oculta.cef`), `kpLegenda` |
| `js/14_memorial_constantes.js` | 📐 memorial: constantes, modelos e dados iniciais |
| `js/15_memorial_documentos_word.js` | 📐 montar os documentos (construtora, Caixa, comercial) e gerar Word/PDF |
| `js/16_memorial_importar_word.js` | 📐 importar do Word (.docx) e 🔀 textos parecidos |
| `js/17_memorial_tela.js` | 📐 tela do memorial (abas 1 a 7, 📚 biblioteca, conferência); V1.00.46: etiquetas 🏷 `[[MARCAS:…]]` (`mdTagsLigar`, `mdAbrirMarca`); V1.00.51: porcentagem (`mdProgresso`, `mdAtualizarPct`, `m.naoAplica[aba]`) |
| `js/18_memorial_cliques.js` | 📐 cliques e edições do memorial |
| `js/19_memorial_word_moldes.js` | 📐 Word a partir dos moldes originais (V1.00.43) e `mdWordArrumar` (V1.00.45: paginação, tabelas centralizadas, colunas sem palavra quebrada, para os 4 Word) |
| `99_fim.html` | `</body></html>` |

## Pedaços privados (NUNCA no GitHub)
Ficam na pasta `/mnt/project-files/fonte-privada/` (projeto do Claude) e, de qualquer jeito, dentro do
`agenda-de-atividades.html` instalado no Drive do Oiti: `favicon.html` (ícone), `br_sementes.js` (dados de exemplo
dos briefings), `blue_logo.js` (logo da Blue), `md_infra_padrao.js` (modelo de infraestrutura do memorial) e
`md_moldes.js` (moldes dos Word originais, com logo da CAIXA).
Se a pasta sumir: `python3 fonte/montar_pc.py --extrair-privado agenda-de-atividades.html --para PASTA`.

## Comandos
```
python3 fonte/montar_pc.py --conferir                       # nada privado nos módulos?
python3 fonte/montar_pc.py --saida /home/claude/agenda-de-atividades.html     # monta o app do PC
PC_HTML=/home/claude/agenda-de-atividades.html python3 fonte/build.py         # gera o celular (como antes)
```
Novo módulo: criar o arquivo e pôr o nome em `ordem.txt` no lugar certo (a ordem importa: constantes antes de usar).
