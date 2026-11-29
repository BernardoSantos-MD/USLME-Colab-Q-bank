import type { UILanguage } from "../types/qbank";
import type { HelpGuideId, HelpScreenId } from "../utils/helpState";

export interface HelpDocArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  steps: string[];
  tips?: string[];
  keywords: string;
  targetView: HelpScreenId;
  targetSubTab?: "builder" | "history";
  guideId?: HelpGuideId;
}

const PT_BR_DOCS: HelpDocArticle[] = [
  {
    id: "doc_capture_ocr",
    category: "Banco & Captura",
    title: "Cadastro de Questões, Dual OCR, Câmera Lens & Compressão WebP",
    summary:
      "Cadastre vinhetas clínicas digitando, colando prints (Ctrl+V), fotografando com a Câmera Lens ou usando OCR Duplo (Tesseract offline + IA Vision) com recorte de figuras e compressão WebP inteligente.",
    steps: [
      "Clique em '+ Nova Questão' no cabeçalho para abrir o formulário de cadastro.",
      "Cole uma captura de tela com Ctrl+V, envie uma imagem ou toque em 'Câmera Lens' para ler o texto automaticamente.",
      "Escolha entre OCR Offline (Tesseract local, funciona sem internet) ou OCR IA Vision (extração estruturada de enunciado, opções A–E e gabarito).",
      "Se o print contiver ECG, radiografia ou lâmina, use o recorte interativo para isolar apenas a figura médica antes de descartar o print temporário.",
      "Selecione o perfil WebP (Equilibrada ~105 KB ou Alta Definição ~215 KB) ou informe uma URL externa com o campo 'Optional source'.",
      "Use 'Completar Vazios com IA' para preencher automaticamente apenas os campos em branco (resumo, dica, explicações e tags) sem sobrescrever o que você já digitou.",
    ],
    tips: [
      "O campo 'Tags' aceita as 39 tags oficiais do USMLE e tags personalizadas sincronizadas com Notas e Flashcards.",
      "Rascunhos são salvos automaticamente enquanto você digita — se sair da página, recupere tudo pelo botão 'Rascunhos' no topo.",
    ],
    keywords:
      "questao cadastro ocr tesseract vision ia camera lens print ctrl+v recorte crop imagem webp compressao url optional source rascunho autosave",
    targetView: "register",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_exam_simulator",
    category: "Simulados & Tutor IA",
    title: "Blocos de Simulado, Modo Tutor vs Cronometrado, Tradução & Tutor IA",
    summary:
      "Crie blocos sob medida no estilo USMLE filtrando por Step, pastas, tags ou erros anteriores; traduza vinhetas com cache offline editável e estude com o Tutor IA multimodal.",
    steps: [
      "Acesse 'Blocos' e defina Step, Pasta de Similaridade, Tags, status (Inéditas, Erradas, Marcadas) ou motivo no Diário de Erros.",
      "Escolha Modo Tutor (feedback imediato, explicação e chat do Tutor IA) ou Modo Cronometrado (trava gabarito e IA até finalizar o bloco).",
      "Durante a questão, clique com o botão direito (ou toque longo no celular) em qualquer alternativa A–E para riscar distratores.",
      "Use 'Traduzir' para gerar uma tradução médica armazenada localmente no SQLite; clique em 'Editar Tradução' para refinar termos offline.",
      "Abra o painel Tutor IA para tirar dúvidas sobre o caso e sobre a imagem clínica anexada; converta trechos ou a conversa inteira em Flashcard ou Nota de Estudo em 1 clique.",
    ],
    tips: [
      "O botão de Valores Laboratoriais (Labs) e a calculadora/flag ficam acessíveis na barra superior do simulado.",
      "No Diário de Erros, classifique a causa raiz (Lacuna de Conhecimento, Leitura Rápida, Interpretação de Imagem, etc.) para gerar microblocos cirúrgicos depois.",
    ],
    keywords:
      "bloco simulado tutor cronometrado timed traducao bilingue cache offline riscar strike distrator labs laboratorio diario erros tutor ia multimodal voz microfone",
    targetView: "blocks",
    guideId: "blocks_tutor_translate",
  },
  {
    id: "doc_notes_folders",
    category: "Notas & Pastas",
    title: "Notas de Estudo Markdown, Pastas Diretas, Código #NOTE & Arquivamento",
    summary:
      "Escreva resumos em Markdown com editor estilo StackEdit, crie e gerencie Pastas de Similaridade diretamente na tela de Notas, use códigos #NOTE automáticos e arquive capítulos concluídos.",
    steps: [
      "Abra a aba 'Notas' e clique em '+ Nova Pasta' na faixa de pastas logo acima da lista para criar uma pasta diretamente ali (sem precisar sair de Notas).",
      "Defina nome, cor, escopo (Todas / Notas / Questões) e modo de agrupamento: Manual (você fixa as notas), Qualquer Tag ou Todas as Tags.",
      "Para editar ou excluir uma pasta existente, clique no ícone de lápis ao lado do nome da pasta selecionada.",
      "Ao criar ou editar uma nota, selecione as pastas desejadas diretamente na barra 'Pastas' dentro do editor ou use o botão de fixar no card da nota.",
      "O código de referência da nota segue o padrão #NOTEAAAAMMDDHHMM sem criar tags automáticas indesejadas.",
      "Use o botão 'Arquivar' (individual ou em lote) e o filtro Ativas / Arquivadas / Todas para manter sua área de trabalho limpa sem apagar histórico.",
    ],
    tips: [
      "Alterne entre Editar, Dividido e Prévia no editor Markdown com atalhos de negrito, itálico, tabelas, citações e templates reutilizáveis.",
      "Você pode clicar em qualquer referência cruzada dentro da nota para saltar direto à questão ou flashcard e usar o botão 'Voltar' no cabeçalho (Alt + ←) para retornar à nota exata.",
    ],
    keywords:
      "nota estudo pasta criar pasta nova pasta folder similarity manual tag markdown stackedit editor codigo #note referencia arquivar archive template",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_attachments_ai",
    category: "Notas & Anexos IA",
    title: "Anexos de Notas, Sinopse & Pré-preenchimento por IA, Idioma e Layouts",
    summary:
      "Anexe múltiplas imagens (WebP ou URL), links externos, vídeos incorporados e gravações de áudio off-line; gere sinopses e campos automaticamente via IA em inglês ou no seu idioma de tradução.",
    steps: [
      "Dentro do editor da nota, abra o painel de Anexos para adicionar Imagens (upload, Ctrl+V ou URL), Links Web, Vídeos ou Áudio Off-line.",
      "No topo do painel de Anexos, escolha rapidamente o idioma de saída da IA usando o seletor 'AI: EN' ou 'AI: {Idioma de Tradução}' (o padrão global pode ser ajustado em Configurações).",
      "Clique em 'Analisar com IA' em uma imagem ou 'Sinopse IA' em um link para preencher automaticamente Título, Sinopse Clínica, Tags sugeridas e OCR.",
      "Use o campo 'Optional source' para registrar a fonte/citação opcional de qualquer imagem ou anexo.",
      "Escolha o layout visual dos anexos por nota (Lista / Grade / Lateral Dividida) ou defina o layout padrão em Configurações.",
      "Grave áudios mesmo sem internet; quando reconectar, use 'Transcrever' para converter a fala em Markdown ou ouça seus resumos via Text-to-Speech (TTS) com controle de velocidade.",
    ],
    tips: [
      "Clique em 'Definir como Capa' em qualquer imagem anexada para destacá-la no card da nota e na capa da Apostila PDF.",
      "A sinopse por IA usa o Roteador Multi-Provedor configurado no servidor (Gemini, OpenAI ou Claude com fallback automático).",
    ],
    keywords:
      "anexo imagem link video audio offline gravacao transcricao tts sinopse ia pre-preenchimento idioma ingles traducao layout grade lista lateral optional source capa",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_flashcards_fsrs",
    category: "Flashcards & Retenção",
    title: "Flashcards FSRS, Cloze, Regras de Liberação, Anki (.apkg) & PDF Recortável",
    summary:
      "Memorize conceitos de alto rendimento com agendamento FSRS, cards Cloze, liberação vinculada à resolução da questão, importação/exportação Anki (.apkg) e folhas PDF em grade customizável.",
    steps: [
      "Acesse 'Flashcards' para revisar cards vencidos (Errei / Difícil / Bom / Fácil) ou criar novos cards com frente, verso, Cloze ({{c1::termo}}) e imagens WebP.",
      "Configure a Regra de Liberação padrão em Configurações ou por card: Imediata, Liberar após responder a questão vinculada ou Liberar apenas se errar.",
      "Organize cards em Decks e filtre por qualquer Tag compartilhada com o Banco de Questões e Notas.",
      "Exporte seus decks no formato nativo do Anki (.apkg) preservando imagens, ou importe arquivos .apkg / JSON / CSV.",
      "Para revisão impressa, abra a exportação PDF de Flashcards e personalize o número exato de linhas × colunas para recortar os cartões.",
    ],
    tips: [
      "Ao responder uma questão no Simulado que possui cards condicionais, uma notificação confirma quantos flashcards foram desbloqueados.",
      "Use a barra de coleção para alternar entre Revisão, Lista e Tabela ou aplicar ações em lote.",
    ],
    keywords:
      "flashcard fsrs revisao espacada cloze deck baralho anki apkg exportar importar pdf grade recortavel liberacao condicional regra desbloqueio",
    targetView: "flashcards",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_exports_pdf_epub",
    category: "Exportação & Impressão",
    title: "Pré-visualização de PDF, Cadernos de Prova, Apostilas, EPUB & Markdown",
    summary:
      "Exporte cadernos de simulado em 1 ou 2 colunas, apostilas ilustradas de notas com índice, e-books .epub e arquivos Markdown (.md / .zip) com prévia fiel antes de salvar.",
    steps: [
      "Em 'Blocos → Histórico' (ou dentro do Simulado), clique em 'PDF' para configurar layout em 1 ou 2 colunas, gabarito ao final, explicações, notas e imagens.",
      "Em 'Notas', clique em 'Prévia PDF' em uma nota individual para inspecionar a paginação em tempo real (incluindo anexos, sinopses e fontes) antes de baixar ou imprimir.",
      "Para compilar múltiplos capítulos, clique em 'Exportar Apostila / EPUB / Blog' na barra superior de Notas, filtre por tags ou pastas e escolha PDF, EPUB (.epub), HTML ou ZIP de Markdown.",
      "Também é possível importar arquivos .md diretamente para criar novas Notas de Estudo preservando títulos e tags.",
    ],
    tips: [
      "Em blocos Cronometrados ainda em andamento, a exportação PDF protege contra spoilers ocultando gabarito e explicações até o término.",
      "As imagens WebP embutidas nas notas são incluídas automaticamente nos arquivos PDF e EPUB.",
    ],
    keywords:
      "pdf previa preview apostila booklet epub ebook html blog markdown md zip exportar imprimir caderno prova colunas gabarito",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_tags_usmle",
    category: "Tags & Taxonomia",
    title: "39 Tags Oficiais do USMLE & Gerenciador de Tags Unificadas",
    summary:
      "Padronize todo o estudo com o catálogo oficial de 39 Disciplinas e Sistemas Orgânicos do USMLE compartilhado entre Questões, Flashcards, Notas e Analytics.",
    steps: [
      "Clique em 'Gerenciar Tags' (disponível no Banco de Questões, Cadastro, Flashcards e Notas).",
      "Toque em 'Sincronizar 39 Tags Oficiais USMLE' para importar ou atualizar todas as disciplinas (Biochemistry, Pathology, Pharmacology, etc.) e sistemas (Cardiovascular, Renal, Nervous, etc.) sem duplicar tags existentes.",
      "Crie tags personalizadas (ex: High-Yield, NBME, Revisão Final), renomeie ou recategorize qualquer item — as alterações se propagam automaticamente por todo o banco SQLite.",
      "Consulte as contagens em tempo real (Questões · Cards · Notas) ao lado de cada tag para identificar lacunas no seu material.",
    ],
    tips: [
      "Os códigos de referência #NOTE das notas não poluem seu catálogo de tags.",
      "Use combinações de tags dentro de Pastas de Similaridade para agrupar automaticamente questões e notas de um mesmo sistema.",
    ],
    keywords:
      "tag tags oficial usmle 39 disciplinas sistemas organicos subjects systems gerenciar catalogo unificado sincronizar",
    targetView: "bank",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_collections_nav",
    category: "Produtividade & Navegação",
    title: "Voltar no Cabeçalho, Referências Cruzadas, Vistas Salvas & Rascunhos",
    summary:
      "Navegue entre notas, questões e cards sem perder o contexto usando o botão Voltar (Alt + ←), conecte conteúdos com referências cruzadas, salve filtros favoritos e nunca perca edições com Autosave.",
    steps: [
      "Sempre que você saltar de uma Nota para uma Questão ou Flashcard referenciado (ou navegar entre telas), clique no botão '← Voltar' no cabeçalho — ou pressione Alt + Seta Esquerda — para retornar ao item exato de origem.",
      "Use o seletor de visualização (Cards / Lista / Tabela / Kanban) e o agrupamento por Tag, Step ou Pasta nas telas de Banco e Notas.",
      "Salve combinações frequentes de busca e filtros em 'Vistas Salvas' para reabrir com 1 clique.",
      "Selecione múltiplos itens para ações em lote (aplicar tag, mover para pasta, arquivar ou excluir).",
      "Abra 'Rascunhos' no cabeçalho a qualquer momento para retomar textos salvos automaticamente em Questões, Notas, Flashcards ou Comentários.",
    ],
    tips: [
      "Você pode ativar ou desativar o salvamento automático de rascunhos em Configurações → Produtividade.",
      "O histórico do botão Voltar lembra inclusive se o editor da nota estava aberto e qual questão estava ativa no simulado.",
    ],
    keywords:
      "voltar back navegacao alt seta historico referencia cruzada link vista salva saved view kanban tabela lista lote bulk rascunho draft autosave",
    targetView: "bank",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_checkin_analytics",
    category: "Check-In & Métricas",
    title: "Check-In de Estudo (Botão, QR Code, NFC) & Analytics por Período",
    summary:
      "Meça suas horas líquidas de estudo com cronômetro no cabeçalho, cartões QR imprimíveis ou adesivos NFC, e cruze tempo investido com acurácia por tag em Analytics.",
    steps: [
      "Clique no botão 'Check-In' no cabeçalho para iniciar ou encerrar uma sessão imediatamente e acompanhar o cronômetro ao vivo enquanto estuda.",
      "Cadastre Estações de Estudo (ex: Escrivaninha, Biblioteca, Hospital) para gerar links únicos, imprimir cartões QR ou gravar tags NFC (Web NFC em navegadores compatíveis).",
      "Escaneie o QR pela câmera/imagem ou aproxime a tag NFC para alternar Check-In e Check-Out automaticamente.",
      "Abra 'Analytics' e filtre por 24h, 7d, 30d, 6m, 1a ou intervalo personalizado para analisar taxa de acerto, tempo médio por questão (meta 1m30s), desempenho por tag e horas por estação.",
    ],
    tips: [
      "Vincule a sessão de Check-In a uma Pasta de Similaridade ou atividade (Banco, Blocos, Cards, Notas) para relatórios mais precisos.",
      "Todas as sessões de Check-In ficam salvas localmente no SQLite e são incluídas nos backups e sincronizações.",
    ],
    keywords:
      "checkin checkout cronometro timer qrcode leitor impressao nfc estacao estudo analytics metricas acuracia grafico periodo horas",
    targetView: "analytics",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_ai_router_sync",
    category: "IA, Fuso Horário & Sync",
    title: "Roteador IA Multi-Provedor, Fuso Horário/GPS, Google Drive & Restore Points",
    summary:
      "Configure qual provedor de IA usar (Gemini, OpenAI ou Claude) com fallback automático seguro no servidor, ajuste seu fuso horário/GPS e proteja seus dados com SQLite local, Auto-Sync no Drive e Restore Points.",
    steps: [
      "Acesse 'Configurações' e abra o cartão 'Provedor de IA & Fallback Automático' para ver em tempo real quais provedores (Gemini, OpenAI, Claude) estão prontos no servidor.",
      "Escolha o provedor primário (ou Auto), ative o Fallback Automático e reordene a prioridade de reserva. Se um provedor falhar ou estiver sem cota, o servidor alterna automaticamente para o próximo.",
      "As chaves de API (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY) ficam exclusivamente nos Segredos do servidor (Settings > Secrets), nunca no navegador nem no Google Drive; apenas suas preferências de roteamento sincronizam.",
      "Em 'Idioma & Tradução Bilíngue', defina o idioma padrão das sinopses IA nos anexos (Inglês ou seu Idioma de Tradução).",
      "Em 'Fuso Horário & Localização', detecte automaticamente seu fuso IANA e cidade (GPS opcional) para carimbar datas de notas, sessões e backups corretamente.",
      "Conecte sua conta Google para habilitar Auto-Sync com resolução de conflitos (Manter Local / Usar Nuvem / Mesclar), Restore Points independentes por domínio (Questões, Cards, Notas, Config) ou exportação portátil .sqlite / .json.",
    ],
    tips: [
      "Se aparecer 'API key not valid', atualize GEMINI_API_KEY (ou adicione OPENAI_API_KEY / ANTHROPIC_API_KEY) em Settings > Secrets e recarregue o aplicativo.",
      "No Modo Anônimo 100% offline, todo o banco SQLite WASM, OCR Tesseract, simulados, editor Markdown, flashcards e exportações continuam operando normalmente.",
    ],
    keywords:
      "ia ai provedor provider router roteador gemini openai claude anthropic fallback chave api key secrets segredo fuso horario timezone gps localizacao google drive autosync conflito restore point backup sqlite json anonimo offline",
    targetView: "settings",
    guideId: "offline_drive_restore",
  },
];

const EN_DOCS: HelpDocArticle[] = [
  {
    id: "doc_capture_ocr",
    category: "QBank & Capture",
    title: "Question Capture, Dual OCR, Smart Camera Lens & WebP Compression",
    summary:
      "Author clinical vignettes by typing, pasting screenshots (Ctrl+V), scanning with Smart Camera Lens, or running Dual OCR (offline Tesseract + Vision AI) with interactive figure cropping and multi-pass WebP compression.",
    steps: [
      "Click '+ New Question' in the top bar to open the question authoring form.",
      "Paste any screenshot with Ctrl+V, upload a file, or launch 'Smart Camera Lens' to capture text automatically.",
      "Choose Offline OCR (local Tesseract, works with zero internet) or Vision AI OCR (structured extraction of stem, options A–E, and answer key).",
      "If the screenshot includes an ECG, X-ray, or histology slide, use the interactive crop canvas to isolate the clinical figure before discarding the temporary screenshot.",
      "Select Balanced (~105 KB) or High Detail (~215 KB) WebP compression, or attach an external URL with the 'Optional source' citation field.",
      "Click 'Complete Empty with AI' to fill only missing fields (summary, hint, explanations, and tags) without overwriting your edits.",
    ],
    tips: [
      "The Tags selector supports all 39 official USMLE tags plus custom tags shared with Notes and Flashcards.",
      "Drafts autosave continuously as you type — recover unfinished work anytime from the 'Drafts' button in the header.",
    ],
    keywords:
      "question register ocr tesseract vision ai camera lens screenshot ctrl+v crop image webp compression url optional source draft autosave",
    targetView: "register",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_exam_simulator",
    category: "Exam Simulator & AI Tutor",
    title: "Exam Blocks, Tutor vs Timed Mode, Translation Cache & Multimodal AI Tutor",
    summary:
      "Build USMLE-style blocks filtered by Step, folders, tags, or error journal; translate vignettes with editable offline cache; and study with a multimodal AI Tutor that sees your clinical images.",
    steps: [
      "Open 'Blocks' and filter by Step, Similarity Folder, Tags, completion status (Unused, Incorrect, Flagged), or Error Journal reason.",
      "Choose Tutor Mode (immediate feedback, explanations, and AI Tutor chat) or Timed Mode (locks answer key and AI until submission).",
      "Right-click (or long-press on mobile) options A–E to strike through distractors during practice.",
      "Click 'Translate' to generate a medical translation cached locally in SQLite; click 'Edit Translation' anytime to refine terminology offline.",
      "Open the AI Tutor sidebar to ask questions about the vignette and attached clinical image, then turn excerpts or entire threads into a Flashcard or Study Note in 1 click.",
    ],
    tips: [
      "Lab Values reference modal and Flag controls stay pinned in the simulator toolbar.",
      "Logging root-cause errors in the Error Journal lets you build laser-focused remediation blocks later.",
    ],
    keywords:
      "block simulator tutor timed translation bilingual cache offline strikethrough distractor labs reference error journal ai tutor multimodal voice mic",
    targetView: "blocks",
    guideId: "blocks_tutor_translate",
  },
  {
    id: "doc_notes_folders",
    category: "Notes & Folders",
    title: "Markdown Study Notes, Direct Folders, #NOTE Codes & Archiving",
    summary:
      "Write high-yield Markdown notes in a StackEdit-style editor, create and manage Unified Similarity Folders directly inside Study Notes, track notes with #NOTE codes, and archive completed chapters.",
    steps: [
      "Open 'Notes' and click '+ New Folder' in the folder strip right above your notes list to create a folder directly in place.",
      "Configure name, color, scope (All / Notes / Questions), and match mode: Manual (pin notes yourself), Any Tag, or All Tags.",
      "Click the pencil icon next to any selected folder chip to edit or delete it right inside Study Notes.",
      "Inside the Note Editor, assign or unassign folders directly via the 'Folders' chip row, or pin notes from list cards.",
      "Every note receives an automatic #NOTEYYYYMMDDHHMM reference code without creating unwanted automatic tags.",
      "Use Archive (single or bulk) together with the Active / Archived / All filter to keep your study workspace focused.",
    ],
    tips: [
      "Switch between Edit, Split, and Preview panes in the Markdown editor with formatting shortcuts and reusable templates.",
      "Click any cross-reference inside a note to jump straight to a Question or Flashcard, then hit the header Back button (Alt + ←) to return to that exact note.",
    ],
    keywords:
      "study note folder create folder new folder similarity manual tag markdown stackedit editor #note reference code archive template",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_attachments_ai",
    category: "Notes & AI Attachments",
    title: "Note Attachments, AI Synopsis & Field Pre-Fill, Language Toggle & Layouts",
    summary:
      "Attach multiple images (WebP or URL), web links, embedded videos, and offline voice clips; auto-generate titles, synopses, OCR, and tags in English or your configured translation language.",
    steps: [
      "Open the Attachments panel in the Note Editor to add Images (upload, Ctrl+V, or URL), Web Links, Videos, or Offline Audio clips.",
      "Use the quick 'AI: EN' / 'AI: {Target Language}' toggle right in the Attachments header to choose the output language for AI synopses and fields (global default is in Settings).",
      "Click 'AI Analyze' on an image or 'AI Synopsis' on a link to auto-fill Title, Clinical Synopsis, Suggested Tags, and OCR text.",
      "Use the 'Optional source' field to store an optional bibliographic or URL source for any attachment.",
      "Choose per-note attachment display layouts (List / Grid / Split Side) or set your default layout in Settings.",
      "Record voice notes completely offline; once back online, transcribe them into Markdown or listen back with speed-adjustable Text-to-Speech (TTS).",
    ],
    tips: [
      "Mark any attached image as Cover to highlight it on the note card and PDF Booklet title page.",
      "AI synopsis and field pre-fill automatically use your configured Multi-Provider AI Router (Gemini, OpenAI, or Claude with fallback).",
    ],
    keywords:
      "attachment image link video audio offline recording transcription tts ai synopsis prefill language english translation layout grid list split optional source cover",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_flashcards_fsrs",
    category: "Flashcards & Retention",
    title: "FSRS Flashcards, Cloze, Release Rules, Anki (.apkg) & Cut-Out PDF Grids",
    summary:
      "Retain high-yield concepts with FSRS spaced repetition, Cloze deletions, question-linked release rules, native Anki (.apkg) exchange, and customizable cut-out PDF print sheets.",
    steps: [
      "Open 'Flashcards' to review due cards (Again / Hard / Good / Easy) or create cards with Front, Back, Cloze ({{c1::term}}), and compressed WebP images.",
      "Set a Release Rule globally in Settings or per card: Immediate, Unlock after answering linked question, or Unlock only if answered incorrectly.",
      "Group cards in Decks and filter across shared tags used by QBank and Notes.",
      "Export decks as native Anki (.apkg) bundles preserving images, or import .apkg / JSON / CSV files.",
      "Print physical study cards via PDF Export by selecting exact custom rows × columns cut-out grids.",
    ],
    tips: [
      "When you answer a question in the Simulator that unlocks conditional cards, a toast notifies you how many flashcards became active.",
      "Use the collection toolbar to switch between Review, List, and Table modes or run bulk actions.",
    ],
    keywords:
      "flashcard fsrs spaced repetition cloze deck anki apkg export import pdf cut-out grid release rule conditional unlock",
    targetView: "flashcards",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_exports_pdf_epub",
    category: "Export & Printing",
    title: "Live PDF Preview, Exam Booklets, Study Booklets, EPUB & Markdown",
    summary:
      "Export 1- or 2-column exam PDFs, illustrated multi-chapter Study Booklets, .epub e-books, and Markdown (.md / .zip) bundles with live preview before downloading.",
    steps: [
      "In 'Blocks → History' (or inside an active block), click 'PDF' to configure 1- or 2-column layout, end answer key, explanations, notes, and clinical figures.",
      "In 'Notes', click 'PDF Preview' on any individual note to inspect live pagination (including attachments, synopses, and sources) before printing or downloading.",
      "To compile a multi-chapter syllabus, click 'Export Booklet / EPUB / Blog' in Notes, filter by tags or folders, and export as PDF, EPUB (.epub), Blog HTML, or Markdown ZIP.",
      "Import existing .md files directly to create new Study Notes with titles and tags preserved.",
    ],
    tips: [
      "In-progress Timed blocks automatically keep answer keys and explanations hidden in PDF exports to prevent spoilers.",
      "Embedded WebP figures are bundled seamlessly inside generated PDFs and EPUB files.",
    ],
    keywords:
      "pdf live preview booklet epub ebook html blog markdown md zip export print exam sheet columns answer key",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_tags_usmle",
    category: "Tags & Taxonomy",
    title: "39 Official USMLE Tags & Unified Tag Manager",
    summary:
      "Standardize your entire study workspace with the official 39 USMLE Subjects & Organ Systems taxonomy shared across Questions, Flashcards, Notes, and Analytics.",
    steps: [
      "Click 'Manage Tags' from Question Bank, Register, Flashcards, or Study Notes.",
      "Click 'Sync 39 Official USMLE Tags' to populate or update all official disciplines and organ systems without duplicating existing tags.",
      "Create custom tags (e.g., High-Yield, NBME, Weak-Spot), rename, or recategorize anytime — updates sync across SQLite automatically.",
      "Inspect real-time usage counts (Questions · Cards · Notes) beside each tag to spot coverage gaps.",
    ],
    tips: [
      "Automatic #NOTE reference codes never pollute your tag catalog.",
      "Combine multiple tags inside Similarity Folders to dynamically group related questions and notes.",
    ],
    keywords:
      "tag tags official usmle 39 subjects disciplines organ systems manager unified catalog sync",
    targetView: "bank",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_collections_nav",
    category: "Productivity & Navigation",
    title: "Header Back Button, Cross-References, Saved Views & Autosave Drafts",
    summary:
      "Jump freely between notes, questions, and flashcards and return in one click using Header Back (Alt + ←), save custom collection views, run bulk actions, and protect edits with Autosave Drafts.",
    steps: [
      "Whenever you follow a cross-reference from a Note to a Question or Flashcard (or switch tabs), click '← Back' in the header — or press Alt + Left Arrow — to return to your exact starting item.",
      "Switch collection layouts (Cards / List / Table / Kanban) and group items by Tag, Step, or Folder.",
      "Save frequently used search and filter combinations as 1-click 'Saved Views'.",
      "Select multiple items for bulk tagging, folder assignment, archiving, or deletion.",
      "Open 'Drafts' in the top bar anytime to resume autosaved edits across Questions, Notes, Flashcards, and Comments.",
    ],
    tips: [
      "Autosave Drafts can be toggled in Settings → Productivity.",
      "Header Back remembers whether the note editor was open and which simulator item index you were viewing.",
    ],
    keywords:
      "back button navigation alt arrow history cross-reference link saved view kanban table list bulk actions draft autosave",
    targetView: "bank",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_checkin_analytics",
    category: "Check-In & Analytics",
    title: "Study Check-In (Button, QR Code, NFC) & Period Analytics",
    summary:
      "Log focused study hours via the header stopwatch, printable QR desk cards, or NFC stickers, and correlate study time with per-tag accuracy in Analytics.",
    steps: [
      "Click 'Check-In' in the top bar to start/stop a live stopwatch that persists as you switch tabs.",
      "Create Study Stations (e.g., Desk, Library, Hospital) to generate unique links, printable QR cards, or writable Web NFC payloads.",
      "Scan a QR code via camera/file or tap an NFC tag to toggle Check-In/Out instantaneously.",
      "Open 'Analytics' and filter by 24h, 7d, 30d, 6m, 1y, or custom dates to inspect accuracy trends, average seconds per question (target 1m30s), weakest tags, and logged Check-In hours.",
    ],
    tips: [
      "Associate Check-In sessions with a Similarity Folder or activity area for richer breakdowns.",
      "All Check-In sessions persist in local SQLite and travel with your backups and Drive sync.",
    ],
    keywords:
      "checkin checkout stopwatch timer qrcode scanner print nfc study station analytics metrics accuracy chart period hours",
    targetView: "analytics",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_ai_router_sync",
    category: "AI Router, Timezone & Sync",
    title: "Multi-Provider AI Router, Timezone/GPS, Google Drive & Restore Points",
    summary:
      "Select your primary AI provider (Gemini, OpenAI, or Claude) with server-side automatic fallback, configure IANA timezone/GPS stamps, and protect data with local SQLite, Drive Auto-Sync, and 4-domain Restore Points.",
    steps: [
      "Open 'Settings' and check the 'AI Provider & Automatic Fallback' card to see live server readiness for Gemini, OpenAI, and Claude.",
      "Pick a Primary Provider (or Auto), enable Automatic Fallback, and adjust the Fallback Priority order. If one provider fails or hits quota, the server automatically fails over to the next configured provider.",
      "API keys (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY) remain strictly on the server in Settings > Secrets — never entered in the browser or stored in Google Drive; only your non-secret routing preferences sync.",
      "In 'Language & Bilingual Translation', set the default output language for AI attachment synopses (English or your configured translation language).",
      "In 'Timezone & Location', auto-detect your IANA timezone and optional GPS city label for accurate timestamps.",
      "Sign in with Google to enable conflict-aware Auto-Sync (Keep Local / Use Cloud / Smart Merge), 4-domain Restore Points (Questions, Cards, Notes, Config), or portable .sqlite / .json export.",
    ],
    tips: [
      "If you see 'API key not valid', verify GEMINI_API_KEY (or add OPENAI_API_KEY / ANTHROPIC_API_KEY) in Settings > Secrets and reload.",
      "In 100% offline Anonymous Mode, SQLite WASM, Tesseract OCR, blocks, Markdown notes, FSRS flashcards, and PDF/EPUB/APKG exports all work locally.",
    ],
    keywords:
      "ai provider router gemini openai claude anthropic fallback api key secrets timezone gps location google drive autosync conflict restore point backup sqlite json anonymous offline",
    targetView: "settings",
    guideId: "offline_drive_restore",
  },
];

const ES_DOCS: HelpDocArticle[] = [
  {
    id: "doc_capture_ocr",
    category: "Banco y Captura",
    title: "Registro de Preguntas, Dual OCR, Cámara Lens y Compresión WebP",
    summary:
      "Crea viñetas clínicas escribiendo, pegando capturas (Ctrl+V), escaneando con Cámara Lens o usando OCR Dual (Tesseract offline + IA Vision) con recorte de figuras y WebP.",
    steps: [
      "Haz clic en '+ Nueva Pregunta' en la barra superior para abrir el formulario.",
      "Pega una captura con Ctrl+V, sube un archivo o abre 'Cámara Lens' para extraer texto automáticamente.",
      "Elige OCR Offline (Tesseract local, sin internet) o OCR IA Vision (extracción estructurada de enunciado, opciones A–E y respuesta).",
      "Recorta únicamente la figura médica (ECG, radiografía, lámina) antes de descartar la captura temporal.",
      "Elige compresión WebP (Equilibrada ~105 KB o Alta Definición ~215 KB) o agrega una URL con el campo 'Optional source'.",
      "Usa 'Completar Vacíos con IA' para rellenar solo los campos en blanco sin sobrescribir tus ediciones.",
    ],
    tips: [
      "Los borradores se guardan automáticamente mientras escribes y se recuperan desde 'Borradores' en el encabezado.",
    ],
    keywords:
      "pregunta registro ocr tesseract vision ia camara lens captura ctrl+v recorte imagen webp url optional source borrador autosave",
    targetView: "register",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_exam_simulator",
    category: "Simulador y Tutor IA",
    title: "Bloques de Simulacro, Modo Tutor vs Cronometrado, Traducción y Tutor IA",
    summary:
      "Arma bloques estilo USMLE por Step, carpetas, etiquetas o errores; traduce con caché offline editable y estudia con el Tutor IA multimodal.",
    steps: [
      "Abre 'Bloques' y filtra por Step, Carpeta de Similitud, Etiquetas, estado o motivo del Diario de Errores.",
      "Elige Modo Tutor (feedback inmediato y Tutor IA) o Modo Cronometrado (bloquea respuestas e IA hasta finalizar).",
      "Haz clic derecho (o pulsación larga en móvil) en opciones A–E para tachar distractores.",
      "Usa 'Traducir' para guardar la traducción médica en SQLite y edítala offline cuando quieras.",
      "Convierte fragmentos o conversaciones completas del Tutor IA en Flashcard o Nota de Estudio en 1 clic.",
    ],
    keywords:
      "bloque simulacro tutor cronometrado traduccion bilingue cache tachar labs laboratorio diario errores tutor ia multimodal",
    targetView: "blocks",
    guideId: "blocks_tutor_translate",
  },
  {
    id: "doc_notes_folders",
    category: "Notas y Carpetas",
    title: "Notas Markdown, Carpetas Directas, Código #NOTE y Archivo",
    summary:
      "Redacta notas Markdown estilo StackEdit, crea y edita Carpetas de Similitud directamente en Notas, usa códigos #NOTE automáticos y archiva capítulos terminados.",
    steps: [
      "En 'Notas', pulsa '+ Nueva Carpeta' en la barra de carpetas superior para crear una carpeta directamente ahí.",
      "Configura nombre, color, alcance y modo de coincidencia (Manual, Cualquier Tag o Todos los Tags).",
      "Pulsa el lápiz junto a una carpeta seleccionada para editarla o eliminarla sin salir de Notas.",
      "Asigna carpetas desde el editor de la nota o fijando tarjetas; cada nota usa #NOTEAAAAMMDDHHMM sin generar tags automáticas.",
      "Archiva notas individuales o en lote y alterna entre Activas / Archivadas / Todas.",
    ],
    keywords:
      "nota estudio carpeta crear carpeta nueva carpeta folder markdown stackedit editor codigo #note archivar plantilla",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_attachments_ai",
    category: "Notas y Adjuntos IA",
    title: "Adjuntos de Notas, Sinopsis IA, Selector de Idioma y Diseños",
    summary:
      "Adjunta imágenes, enlaces, videos y audio offline; genera sinopsis y metadatos con IA en inglés o en tu idioma de traducción configurado.",
    steps: [
      "En el panel de Adjuntos del editor, añade Imágenes, Enlaces, Videos o Audio Offline.",
      "Alterna 'AI: EN' o 'AI: {Idioma de Traducción}' en el encabezado de Adjuntos (el predeterminado se configura en Ajustes).",
      "Usa 'Analizar con IA' en imágenes o 'Sinopsis IA' en enlaces para completar Título, Sinopsis, Tags y OCR.",
      "Usa el campo 'Optional source' para registrar la fuente opcional del adjunto y elige diseño Lista, Cuadrícula o Dividido.",
      "Graba notas de voz offline, transcríbelas al reconectar o escúchalas con TTS de velocidad ajustable.",
    ],
    keywords:
      "adjunto imagen enlace video audio offline transcripcion tts sinopsis ia idioma ingles traduccion diseno optional source portada",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_flashcards_fsrs",
    category: "Flashcards y Retención",
    title: "Flashcards FSRS, Cloze, Reglas de Liberación, Anki (.apkg) y PDF",
    summary:
      "Repasa con algoritmo FSRS, tarjetas Cloze, desbloqueo al resolver preguntas, intercambio Anki (.apkg) y hojas PDF recortables personalizadas.",
    steps: [
      "Repasa tarjetas pendientes en 'Flashcards' o crea tarjetas con Cloze ({{c1::término}}) e imágenes WebP.",
      "Configura la Regra de Liberación: Inmediata, Al responder la pregunta o Solo al fallar.",
      "Exporta o importa mazos en formato nativo Anki (.apkg) o genera PDFs recortables eligiendo filas × columnas.",
    ],
    keywords:
      "flashcard fsrs cloze mazo anki apkg exportar importar pdf cuadricula regla liberacion desbloqueo",
    targetView: "flashcards",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_exports_pdf_epub",
    category: "Exportación e Impresión",
    title: "Vista Previa PDF, Cuadernillos, Libros EPUB y Markdown",
    summary:
      "Exporta simulacros en 1 o 2 columnas, cuadernillos ilustrados de notas, e-books .epub y paquetes Markdown (.md / .zip) con vista previa.",
    steps: [
      "En 'Bloques → Historial', pulsa 'PDF' para generar exámenes en 1 o 2 columnas con clave de respuestas.",
      "En 'Notas', usa 'Vista Previa PDF' por nota o 'Exportar Cuadernillo / EPUB / Blog' filtrando por tags o carpetas.",
      "Importa archivos .md directamente para convertirlos en Notas de Estudio.",
    ],
    keywords:
      "pdf vista previa cuadernillo booklet epub ebook html blog markdown md zip exportar imprimir",
    targetView: "notes",
    guideId: "flashcards_notes_pdf",
  },
  {
    id: "doc_tags_usmle",
    category: "Etiquetas y Taxonomía",
    title: "39 Etiquetas Oficiales USMLE y Gestor de Etiquetas Unificado",
    summary:
      "Organiza Preguntas, Flashcards, Notas y Analíticas con las 39 Disciplinas y Sistemas Orgánicos oficiales del USMLE.",
    steps: [
      "Abre 'Gestionar Etiquetas' desde Banco, Registro, Flashcards o Notas.",
      "Pulsa 'Sincronizar 39 Etiquetas Oficiales USMLE' para importar disciplinas y sistemas sin duplicados.",
      "Renombra o categoriza etiquetas viendo el conteo en vivo (Preguntas · Cards · Notas).",
    ],
    keywords:
      "etiqueta tag tags oficial usmle 39 disciplinas sistemas organicos gestor catalogo sincronizar",
    targetView: "bank",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_collections_nav",
    category: "Productividad y Navegación",
    title: "Botón Volver en Encabezado, Referencias Cruzadas, Vistas y Borradores",
    summary:
      "Navega entre notas, preguntas y cards y regresa en 1 clic con Volver (Alt + ←), guarda vistas filtradas y protege tus cambios con Autosave.",
    steps: [
      "Tras abrir una referencia desde una Nota, pulsa '← Volver' en el encabezado (o Alt + Flecha Izquierda) para regresar al punto exacto.",
      "Alterna vistas (Tarjetas / Lista / Tabla / Kanban), agrupa por Tag/Step/Carpeta y guarda Vistas Favoritas.",
      "Abre 'Borradores' en el encabezado para retomar ediciones guardadas automáticamente.",
    ],
    keywords:
      "volver atras navegacion alt flecha historial referencia cruzada vista guardada kanban tabla lote borrador autosave",
    targetView: "bank",
    guideId: "capture_ocr_media",
  },
  {
    id: "doc_checkin_analytics",
    category: "Check-In y Analíticas",
    title: "Check-In de Estudio (Botón, QR, NFC) y Analíticas por Período",
    summary:
      "Registra tus horas de estudio con cronómetro en vivo, tarjetas QR imprimibles o etiquetas NFC y cruza tiempo con precisión por etiqueta.",
    steps: [
      "Pulsa 'Check-In' en la barra superior para cronometrar tu sesión de estudio.",
      "Crea Estaciones de Estudio para imprimir tarjetas QR o grabar etiquetas NFC (Web NFC).",
      "En 'Analíticas', filtra por 24h, 7d, 30d, 6m, 1a o fechas personalizadas.",
    ],
    keywords:
      "checkin checkout cronometro qrcode nfc estacion estudio analiticas metricas precision grafico horas",
    targetView: "analytics",
    guideId: "checkin_tags_analytics",
  },
  {
    id: "doc_ai_router_sync",
    category: "IA, Zona Horaria y Sync",
    title: "Enrutador IA Multi-Proveedor, Zona Horaria/GPS, Drive y Restore Points",
    summary:
      "Elige proveedor de IA (Gemini, OpenAI o Claude) con respaldo automático en el servidor, configura tu zona horaria/GPS y protege tus datos con Drive Auto-Sync y Restore Points.",
    steps: [
      "En 'Ajustes', revisa 'Proveedor de IA y Respaldo Automático' para ver el estado en vivo de Gemini, OpenAI y Claude en el servidor.",
      "Selecciona el proveedor primario, activa el respaldo automático y ordena la prioridad.",
      "Las claves API (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY) viven únicamente en Settings > Secrets del servidor; solo las preferencias de proveedor se sincronizan con Drive.",
      "Configura el idioma predeterminado de sinopsis IA, zona horaria IANA / GPS, Auto-Sync de Drive y Restore Points por dominio.",
    ],
    keywords:
      "ia proveedor router gemini openai claude anthropic respaldo fallback api key secrets zona horaria timezone gps google drive autosync restore point sqlite offline",
    targetView: "settings",
    guideId: "offline_drive_restore",
  },
];

export function getHelpDocs(lang: UILanguage): HelpDocArticle[] {
  if (lang === "pt-BR") return PT_BR_DOCS;
  if (lang === "es") return ES_DOCS;
  return EN_DOCS;
}
