# Testes automáticos do app (PC e celular)

Rede de segurança: rodar **todos** estes testes antes de entregar uma versão nova.
Usam só **dados fictícios** (Residencial Alfa, Beta…). Nenhum dado real, nenhum `atividades.json`.

O arquivo do computador (`agenda-de-atividades.html`) **não fica no GitHub**. Os testes o leem de fora.

## Como rodar

Precisa de Python com Playwright, openpyxl e do Google Chrome (o LibreOffice é opcional).

```
PC_HTML=/caminho/agenda-de-atividades.html \
CEL_HTML=/caminho/mobile/site/index.html \
python3 testes/teste_v131.py
```

Desde V1.00.44 o `PC_HTML` é o arquivo **montado** pelo `fonte/montar_pc.py` (veja `fonte/pc/LEIA-ME.md`).

Rodar todos: `for t in testes/teste_v1*.py; do python3 "$t"; done`. Cada teste termina com `RESULTADO: TUDO OK`.

Variáveis opcionais: `CHROME` (caminho do Chrome) e `OUT` (pasta dos prints; padrão `/tmp/agenda-testes`).

## O que cada um cobre

| Arquivo | Versão | Cobre |
|---|---|---|
| teste_v128.py | V1.00.28 | Coluna SPE na planilha/PDF do Financeiro, caixinhas 📒/💰 por etiqueta, merge, celular sem dados de exemplo |
| teste_v129.py | V1.00.29 | Vínculo com o briefing para linhas novas (Aprovações e Seguros), PC e celular |
| teste_v130.py | V1.00.30 | Janela 📝 no centro da tela (fecha só em Salvar/✕/Cancelar), notebook e monitor grande |
| teste_v131.py | V1.00.31 | Desfazer leve (20), JSON compacto, cópia de emergência no IndexedDB, redesenho só quando muda, barra ☰, ajuda, siglas, agrupar hoje |
| teste_v132.py | V1.00.32 | Financeiro no Excel (baixar, conferência, importar sem apagar, desmarcar pago só com confirmação, desfazer) · celular com cópia local no IndexedDB |
| teste_v1cel24.py | celular V1.00.24 | Tablet deitado: painel em 3 colunas (⏳ aguardando · dia · marcos e próximos 30 dias), busca no topo, janela centralizada, virar o tablet; celular e tablet em pé continuam iguais |

Os testes de versões antigas continuam valendo: confirmam que nada do que já funcionava quebrou.
Ao rodar numa versão nova, ajuste só a linha que confere o número da versão.
| teste_v133.py | V1.00.33 | Anexo que não salva (pasta movida/renomeada): instrução em português, botão para escolher a pasta de novo e salvar sozinho |
| teste_v134.py | V1.00.34 | ⏳ Aguardando numa janela no centro (sem a coluna da esquerda; muda junto com a agenda; Esc/✕/clique fora fecham; filtro) · aviso do backup em português (HTML ou pasta mudou de lugar) |
| teste_v138.py | V1.00.38 | Cópia do app no backup com o nome "App de Atividades-V….html" (as antigas "agenda-de-atividades-" continuam na limpeza das 10 últimas) · Escolher o arquivo do app com a pasta de backup sem autorização: aviso em português com botão Autorizar (sem o erro em inglês), backup do dia + cópia do app depois de autorizar, recusa sem erro |
| teste_v139.py | V1.00.39 | Barras de rolagem finas e escuras · 🏆 prêmio do briefing: comemoração uma única vez ao passar de 90%, troféu com o percentual na lista (cinza se cair abaixo de 90%), placar "N de M completos" |
| teste_v140.py | V1.00.40 · celular V1.00.25 | 👥 Cadastro de sócios: montado sozinho a partir dos briefings (mesmo CPF/CNPJ = mesmo sócio; dados diferentes para conferir), lista curta no ✏️ Editar, janela "Escolher sócios" (marcar, ordem, sócio novo, participação só do empreendimento, CPF repetido, levar a correção para outros briefings), PDF/Excel com os sócios, merge do cadastro no PC e no celular |
| teste_v141.py | V1.00.41 · celular V1.00.26 | 📐 Memorial descritivo: botão e janela (cabe em 1366x768), começar do modelo, importar o memorial geral do Word (conferência, ambientes, 📚 biblioteca, 🏷 marcas → [[MARCAS:…]], desfazer), editor de item "só neste ambiente / em todos", Word da construtora, Caixa, infraestrutura e comercial + PDF comercial, MINUTA e revisão, merge do memorial e da biblioteca no PC e no celular |
| teste_v142.py | V1.00.42 | 📚 Biblioteca sem duplicados: na importação compara com a biblioteca inteira (1-2 letras, ordem das palavras; números e palavras curtas diferentes nunca juntam), conferência com os parecidos marcados, 🔀 Procurar parecidos + Juntar (conta ambientes, cópia antes, memorial emitido volta a MINUTA) e ↩ Desfazer a última junção |
| teste_v143.py | V1.00.43 | 📐 Word no formato dos modelos originais (construtora, Caixa, infraestrutura: fontes, cabeçalho, rodapé, logo; MINUTA só antes da Rev. 00; logo do briefing na construtora) · identificação da Caixa completada com o briefing (nome um pouco diferente) e aviso quando não acha · Pontos com ▲▼ (mínimo 0) e títulos escuros · ◀ Anterior / Próximo ▶ e "Ir para…" nos ambientes |
| teste_v144.py | V1.00.44 | 🧩 Código em módulos (`fonte/pc/` + `fonte/montar_pc.py`): montagem idêntica à versão anterior (só muda a versão), nada privado nos módulos (para se aparecer logo/CNPJ), pasta privada recriável do HTML instalado, celular gerado igual, telas (painel, briefing, Financeiro, memorial) iguais pixel a pixel à V1.00.43. Variáveis extras: `PC_ANTIGO` (HTML da versão anterior) e `PRIVADO` (pasta privada) |
| teste_v145.py | V1.00.45 | Word do memorial (linhas não divididas, cabeçalho repetido, altura "pelo menos", títulos presos, sumário inteiro, tabelas centralizadas, Caixa com ÁREA em todas as linhas e sem "PRIVATIV/A"; confere em PDF pelo LibreOffice) · 🔗 juntar empreendimentos (apelidos, escolha do briefing, só a última cópia, desfazer) · coluna da esquerda do memorial · Cancelar na janela 📒 |
| teste_v146.py | V1.00.46 | 🗓 Totalizador verde no rodapé da lista do dia (tarefas do dia + ⏳ aguardando, sem contar duas vezes, respeita o filtro) · 📐 etiquetas [[MARCAS:…]] no memorial (verde/vermelha, clique abre 🏷 Marcas, ↩ Voltar) · 📧 anexo .msg do Outlook (assunto, remetente e data no cartão; clique baixa o .msg original; anexos antigos lidos ao abrir) |
| teste_v147.py | V1.00.47 · celular V1.00.27 | ⏳ Aguardando: botão "+10" virou "Hoje" (põe a espera para hoje, mesmo tamanho, PC e celular) · barrinha de ícones da 1ª linha da coluna ⏳ do painel dentro da linha, à direita (antes ficava cortada atrás do título) |
| teste_v148.py | V1.00.48 · celular V1.00.28 | 📊 KPI: regras dos tempos, importar do Excel (conferência, desfazer), caixinhas e médias, atividade ligada à data (concluir, reabrir, ⏳, Ctrl+Z), slides com 1 a 5 cidades e até 25 empreendimentos sem nada cortado, tela cheia, PDF, merge PC e celular, renomear/juntar/excluir empreendimento · barra do topo com 🔔 ↶ ☰ visíveis de 1000 a 2560 px · ⏳ sem o botão "Zerar" |
| teste_v149.py | V1.00.49 | 📊 KPI: caixinhas alinhadas na Visão geral, cidade maior sozinha e menores juntas nos slides, nota e situação do slide da CEF na ficha, datas de pedido e atendimento em cada análise, "Aprovação Bancária" (planilha com o nome antigo continua entrando) |
| teste_v150.py | V1.00.50 | 📊 Slides do KPI: cidades pequenas empilhadas com as Notas à direita, slide "Empreendimentos" (TAG e nome por cidade, só quem aparece, continuação), aprovado continua no slide da CEF até desmarcar a caixinha, legenda só com o que existe no slide |
| teste_v151.py | V1.00.51 | ↔ Divisória do painel que se arrasta com o mouse (limites, lembra no computador, duplo clique volta ao original, botões − / +) · 📐 porcentagem do memorial geral e por aba, o que falta, "Não se aplica", memorial antigo sem mudar os dados |
| teste_v152.py | V1.00.52 | ↔ Divisória também no lado esquerdo do painel (⏳ Aguardando): cada lado com a sua largura, limites, botões − / +, duplo clique só no lado clicado, janela menor não mexe no outro lado |
