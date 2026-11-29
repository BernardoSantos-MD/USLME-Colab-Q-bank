import type { UILanguage } from "../types/qbank";
import type { DeviceFormat } from "../utils/deviceFormat";
import type { HelpGuideId, HelpScreenId } from "../utils/helpState";
import { getHelpDocs, type HelpDocArticle } from "./helpDocs";

export type { HelpDocArticle };

export interface HelpSimulationFrame {
  step: number;
  title: string;
  caption: string;
  focusPin: number;
  highlightKey: string;
}

export interface HelpAnnotatedCallout {
  pin: number;
  label: string;
  detail: string;
  xPct: number;
  yPct: number;
}

export interface HelpGuideItem {
  id: HelpGuideId;
  badge: string;
  title: string;
  summary: string;
  targetView: HelpScreenId;
  targetSubTab?: "builder" | "history";
  screenshots: Record<DeviceFormat, string>;
  calloutsByDevice: Record<
    DeviceFormat,
    Array<{ pin: number; xPct: number; yPct: number }>
  >;
  simulationFrames: HelpSimulationFrame[];
  callouts: HelpAnnotatedCallout[];
  keywords: string;
}

export interface QuickStartMilestone {
  id:
    | "first_question"
    | "first_block"
    | "first_flashcard_or_note"
    | "checkin_tags"
    | "backup_or_sync";
  title: string;
  description: string;
  deviceHint: Record<DeviceFormat, string>;
  targetView: HelpScreenId;
  guideId: HelpGuideId;
}

export interface ScreenTipContent {
  screenId: HelpScreenId;
  guideId: HelpGuideId;
  beginnerTitle: string;
  beginnerBody: string;
  intermediateTitle: string;
  intermediateBody: string;
  deviceHint: Record<DeviceFormat, string>;
}

export interface HelpFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  shortcut?: string;
}

export interface LocalizedHelpCatalog {
  quickStart: QuickStartMilestone[];
  guides: HelpGuideItem[];
  screenTips: Record<HelpScreenId, ScreenTipContent>;
  faqs: HelpFaqItem[];
  docs: HelpDocArticle[];
}

function makeGuideScreenshots(id: HelpGuideId): Record<DeviceFormat, string> {
  return {
    mobile: `/screenshots/${id}_mobile.png`,
    tablet: `/screenshots/${id}_tablet.png`,
    desktop: `/screenshots/${id}_desktop.png`,
  };
}

const DEFAULT_DEVICE_CALLOUTS: Record<
  HelpGuideId,
  Record<DeviceFormat, Array<{ pin: number; xPct: number; yPct: number }>>
> = {
  capture_ocr_media: {
    desktop: [
      { pin: 1, xPct: 22, yPct: 44 },
      { pin: 2, xPct: 76, yPct: 92 },
      { pin: 3, xPct: 82, yPct: 53 },
      { pin: 4, xPct: 68, yPct: 30 },
    ],
    tablet: [
      { pin: 1, xPct: 28, yPct: 40 },
      { pin: 2, xPct: 68, yPct: 84 },
      { pin: 3, xPct: 74, yPct: 48 },
      { pin: 4, xPct: 68, yPct: 24 },
    ],
    mobile: [
      { pin: 1, xPct: 50, yPct: 36 },
      { pin: 2, xPct: 50, yPct: 86 },
      { pin: 3, xPct: 50, yPct: 68 },
      { pin: 4, xPct: 50, yPct: 56 },
    ],
  },
  blocks_tutor_translate: {
    desktop: [
      { pin: 1, xPct: 76, yPct: 15 },
      { pin: 2, xPct: 34, yPct: 30 },
      { pin: 3, xPct: 78, yPct: 44 },
      { pin: 4, xPct: 28, yPct: 68 },
    ],
    tablet: [
      { pin: 1, xPct: 50, yPct: 13 },
      { pin: 2, xPct: 46, yPct: 29 },
      { pin: 3, xPct: 24, yPct: 86 },
      { pin: 4, xPct: 48, yPct: 56 },
    ],
    mobile: [
      { pin: 1, xPct: 50, yPct: 14 },
      { pin: 2, xPct: 54, yPct: 31 },
      { pin: 3, xPct: 50, yPct: 78 },
      { pin: 4, xPct: 50, yPct: 56 },
    ],
  },
  flashcards_notes_pdf: {
    desktop: [
      { pin: 1, xPct: 54, yPct: 16 },
      { pin: 2, xPct: 87, yPct: 25 },
      { pin: 3, xPct: 93, yPct: 25 },
      { pin: 4, xPct: 67, yPct: 11 },
    ],
    tablet: [
      { pin: 1, xPct: 32, yPct: 20 },
      { pin: 2, xPct: 72, yPct: 28 },
      { pin: 3, xPct: 88, yPct: 28 },
      { pin: 4, xPct: 54, yPct: 14 },
    ],
    mobile: [
      { pin: 1, xPct: 40, yPct: 22 },
      { pin: 2, xPct: 62, yPct: 38 },
      { pin: 3, xPct: 84, yPct: 38 },
      { pin: 4, xPct: 58, yPct: 16 },
    ],
  },
  offline_drive_restore: {
    desktop: [
      { pin: 1, xPct: 66, yPct: 38 },
      { pin: 2, xPct: 74, yPct: 56 },
      { pin: 3, xPct: 70, yPct: 78 },
      { pin: 4, xPct: 28, yPct: 76 },
    ],
    tablet: [
      { pin: 1, xPct: 44, yPct: 52 },
      { pin: 2, xPct: 50, yPct: 68 },
      { pin: 3, xPct: 50, yPct: 82 },
      { pin: 4, xPct: 46, yPct: 28 },
    ],
    mobile: [
      { pin: 1, xPct: 50, yPct: 74 },
      { pin: 2, xPct: 50, yPct: 82 },
      { pin: 3, xPct: 50, yPct: 88 },
      { pin: 4, xPct: 50, yPct: 38 },
    ],
  },
  checkin_tags_analytics: {
    desktop: [
      { pin: 1, xPct: 80, yPct: 4 },
      { pin: 2, xPct: 85, yPct: 25 },
      { pin: 3, xPct: 36, yPct: 46 },
      { pin: 4, xPct: 30, yPct: 80 },
    ],
    tablet: [
      { pin: 1, xPct: 63, yPct: 3 },
      { pin: 2, xPct: 28, yPct: 27 },
      { pin: 3, xPct: 46, yPct: 57 },
      { pin: 4, xPct: 50, yPct: 78 },
    ],
    mobile: [
      { pin: 1, xPct: 62, yPct: 3 },
      { pin: 2, xPct: 50, yPct: 38 },
      { pin: 3, xPct: 50, yPct: 80 },
      { pin: 4, xPct: 50, yPct: 66 },
    ],
  },
};

const PT_BR_CATALOG: Omit<LocalizedHelpCatalog, "docs"> = {
  quickStart: [
    {
      id: "first_question",
      title: "1. Cadastrar Questão (OCR, Câmera, IA ou Imagem)",
      description:
        "Use Captura/OCR offline, Câmera Lens ou anexe imagens comprimidas em WebP com citação de fonte.",
      deviceHint: {
        mobile:
          "No celular, toque em '+ Questão' no topo e use 'Câmera Lens' ou cole prints direto do WhatsApp/galeria.",
        tablet:
          "No tablet, abra Cadastro e use a divisão lado a lado para revisar o OCR e recortar figuras.",
        desktop:
          "No desktop, arraste prints ou pressione Ctrl+V em qualquer área do formulário para iniciar OCR + recorte.",
      },
      targetView: "register",
      guideId: "capture_ocr_media",
    },
    {
      id: "first_block",
      title: "2. Gerar e Estudar um Bloco de Simulado",
      description:
        "Filtre por Step, tags ou erros anteriores para estudar no Modo Tutor (com Gemini) ou Cronometrado.",
      deviceHint: {
        mobile:
          "No celular, acesse 'Blocos' na barra inferior; no simulado, toque longo nas alternativas risca distratores.",
        tablet:
          "No tablet, alterne entre enunciado e o painel Tutor Gemini com navegação rápida no rodapé.",
        desktop:
          "No desktop, estude em tela dupla (questão + Tutor Gemini) e use o botão direito para riscar opções A–E.",
      },
      targetView: "blocks",
      guideId: "blocks_tutor_translate",
    },
    {
      id: "first_flashcard_or_note",
      title: "3. Criar Pastas de Notas, Anexos com Sinopse IA, Cards FSRS ou PDF",
      description:
        "Crie pastas direto em Notas ('+ Nova Pasta'), gere sinopses IA nos anexos (EN ou seu idioma), crie cards FSRS, Apostilas PDF ou EPUB.",
      deviceHint: {
        mobile:
          "No celular, toque em 'Notas' na barra inferior, crie pastas na faixa superior e alterne 'AI: EN' / tradução nos anexos.",
        tablet:
          "No tablet, use pastas diretas na barra de Notas e o editor Markdown dividido com layouts de anexos.",
        desktop:
          "No desktop, crie/edite pastas direto em Notas, edite Markdown estilo StackEdit e exporte PDF com prévia ao vivo ou EPUB.",
      },
      targetView: "notes",
      guideId: "flashcards_notes_pdf",
    },
    {
      id: "checkin_tags",
      title: "4. Ativar Check-In (QR / NFC) & 39 Tags Oficiais USMLE",
      description:
        "Monitore horas líquidas com cronômetro, cartões QR ou NFC e sincronize as 39 Tags Oficiais do USMLE entre Questões, Cards e Notas.",
      deviceHint: {
        mobile:
          "No celular, leia adesivos NFC no Android ou escaneie o QR da sua mesa pela câmera direto no modal Check-In.",
        tablet:
          "No tablet, acompanhe o cronômetro no cabeçalho superior e gerencie as 39 tags oficiais por disciplina ou sistema.",
        desktop:
          "No desktop, imprima cartões QR para sua mesa/biblioteca e filtre Analytics por período e método de Check-In.",
      },
      targetView: "analytics",
      guideId: "checkin_tags_analytics",
    },
    {
      id: "backup_or_sync",
      title: "5. Configurar Roteador IA (Gemini/OpenAI/Claude), Fuso & Drive",
      description:
        "Escolha o provedor de IA primário com fallback automático, idioma das sinopses, fuso horário/GPS, Auto-Sync no Drive e Restore Points.",
      deviceHint: {
        mobile:
          "No celular, acesse 'Mais → Ajustes' para configurar o Roteador IA, idioma dos anexos, fuso horário e Drive 1-clique.",
        tablet:
          "No tablet, visualize status dos provedores IA, Auto-Sync e Restore Points sem rolagem lateral.",
        desktop:
          "No desktop, gerencie prioridade de provedores IA, snapshots por domínio ou baixe o arquivo .sqlite portátil.",
      },
      targetView: "settings",
      guideId: "offline_drive_restore",
    },
  ],
  guides: [
    {
      id: "capture_ocr_media",
      badge: "Fluxo 1 · Cadastro & Mídia",
      title: "Cadastro com OCR, Câmera, Recorte & Compressão WebP",
      summary:
        "Transcreva prints offline com Tesseract, recorte figuras do screenshot, comprima fotos para WebP leve no SQLite e cite fontes de URLs.",
      targetView: "register",
      screenshots: makeGuideScreenshots("capture_ocr_media"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.capture_ocr_media,
      keywords:
        "ocr camera lens tesseract imagem compressao webp url citacao fonte ia gemini paste print recorte clipboard",
      simulationFrames: [
        {
          step: 1,
          title: "OCR Offline & Câmera Inteligente (Lens)",
          caption:
            "Cole um print (Ctrl+V), envie arquivo ou abra a Câmera Lens. O OCR roda no navegador e extrai o texto bruto preservando seus campos.",
          focusPin: 1,
          highlightKey: "ocr_drop",
        },
        {
          step: 2,
          title: "Recorte da Figura do Screenshot & Compressão WebP",
          caption:
            "Se o print tiver uma imagem médica, recorte apenas a figura antes de descartar o screenshot, copie para a área de transferência ou salve comprimida em WebP.",
          focusPin: 2,
          highlightKey: "compression_meter",
        },
        {
          step: 3,
          title: "URL Externa + Citação & Tags Independentes",
          caption:
            "Use 'Via URL Externa' com citação bibliográfica, baixe para SQLite em 1 clique quando permitido e associe tags unificadas.",
          focusPin: 3,
          highlightKey: "url_citation",
        },
        {
          step: 4,
          title: "Assistente IA Gemini no Formulário",
          caption:
            "Clique em 'Completar Vazios com IA' para preencher apenas campos ausentes (tags, resumo, dica, gabarito A–E e explicações).",
          focusPin: 4,
          highlightKey: "ai_assist",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Captura / Câmera & OCR Bruto",
          detail: "Aceita Ctrl+V, arquivos, câmera e recorte antes de descartar o print.",
          xPct: 26,
          yPct: 30,
        },
        {
          pin: 2,
          label: "Compressor WebP (Equilibrada vs Alta Definição)",
          detail: "Reduz fotos em MB para ~105 KB (1280px) ou ~215 KB (1680px).",
          xPct: 26,
          yPct: 68,
        },
        {
          pin: 3,
          label: "Citação de Fonte, URL & Tags",
          detail: "Mantém atribuição da figura e vincula tags independentes.",
          xPct: 68,
          yPct: 72,
        },
        {
          pin: 4,
          label: "Assistente IA & Salvamento SQLite",
          detail: "Completa apenas lacunas sem sobrescrever seus dados.",
          xPct: 76,
          yPct: 22,
        },
      ],
    },
    {
      id: "blocks_tutor_translate",
      badge: "Fluxo 2 · Simulados & Tutor",
      title: "Simulados em Blocos, Tradução Local & Tutor Gemini",
      summary:
        "Monte blocos estilo USMLE, traduza com cache editável no dispositivo e envie conversas do Tutor (com imagens da questão) para Cards ou Notas.",
      targetView: "blocks",
      screenshots: makeGuideScreenshots("blocks_tutor_translate"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.blocks_tutor_translate,
      keywords:
        "bloco simulado tutor cronometrado timed traducao translation cache voz microfone gemini riscar strike nota flashcard",
      simulationFrames: [
        {
          step: 1,
          title: "Controles de Prova (Tutor vs Cronometrado)",
          caption:
            "Combine Step, tags e Diário de Erros. Use Modo Cronometrado para simular prova real ou Tutor para feedback imediato.",
          focusPin: 1,
          highlightKey: "block_builder",
        },
        {
          step: 2,
          title: "Tradução Bilíngue com Cache Editável",
          caption:
            "Traduza enunciado e opções A–E uma vez e edite termos médicos offline a qualquer momento sem gastar novas chamadas.",
          focusPin: 2,
          highlightKey: "translate_cache",
        },
        {
          step: 3,
          title: "Tutor Gemini Multimodal (Campos + Imagens)",
          caption:
            "O Tutor lê todos os campos e a imagem clínica da questão. Copie trechos ou converta toda a conversa em Flashcards ou Nota de Estudo.",
          focusPin: 3,
          highlightKey: "tutor_chat",
        },
        {
          step: 4,
          title: "Figura Ampliável, Diário de Erros & Notas",
          caption:
            "Amplie figuras no Lightbox, classifique o motivo do erro e fixe anotações direto na Biblioteca de Notas.",
          focusPin: 4,
          highlightKey: "error_journal",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Barra de Prova (Timer, Flag, Labs, PDF)",
          detail: "Modo Sem Spoiler oculta resumos até você responder.",
          xPct: 28,
          yPct: 20,
        },
        {
          pin: 2,
          label: "Alternância EN / Tradução Editável",
          detail: "Armazenada localmente no SQLite para acesso offline.",
          xPct: 54,
          yPct: 36,
        },
        {
          pin: 3,
          label: "Tutor Gemini Contextual (Texto, Voz & Conversa → Nota)",
          detail: "Considera alternativas, explicações, notas e figuras clínicas.",
          xPct: 80,
          yPct: 48,
        },
        {
          pin: 4,
          label: "Figura Clínica + Diário de Erros",
          detail: "Registre causa raiz do erro e envie trechos para Flashcards.",
          xPct: 34,
          yPct: 74,
        },
      ],
    },
    {
      id: "flashcards_notes_pdf",
      badge: "Fluxo 3 · Retenção & Exportação",
      title: "Flashcards FSRS, Editor Markdown StackEdit, Apostilas & EPUB",
      summary:
        "Estude cards com imagens, gere PDFs em grade customizável para recorte, use o editor Markdown com TTS/áudio off-line e compile Apostilas/EPUB.",
      targetView: "notes",
      screenshots: makeGuideScreenshots("flashcards_notes_pdf"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.flashcards_notes_pdf,
      keywords:
        "flashcard fsrs grade customizavel anki apkg nota estudo markdown stackedit tts audio transcricao apostila ebook epub pdf tag",
      simulationFrames: [
        {
          step: 1,
          title: "Flashcards FSRS + Grade PDF Customizável & Anki (.apkg)",
          caption:
            "Anexe imagens e tags aos cards. Exporte em .apkg com mídias ou gere PDFs recortáveis escolhendo linhas/colunas personalizadas.",
          focusPin: 1,
          highlightKey: "fsrs_card",
        },
        {
          step: 2,
          title: "Pastas Diretas, Editor Markdown, Sinopse IA & Ref #NOTE",
          caption:
            "Crie pastas direto em Notas ('+ Nova Pasta'), gere sinopses IA nos anexos em EN ou no seu idioma, escolha layouts e use códigos #NOTEAAAAMMDDHHMM sem criar tags extras.",
          focusPin: 2,
          highlightKey: "study_notes",
        },
        {
          step: 3,
          title: "Áudio Off-line, Transcrição IA & Text-to-Speech",
          caption:
            "Grave notas em áudio offline, transcreva para Markdown quando conectado e ouça seus resumos com TTS de velocidade ajustável.",
          focusPin: 3,
          highlightKey: "pdf_config",
        },
        {
          step: 4,
          title: "Prévia PDF, Compilação de Apostila, Blog HTML & EPUB",
          caption:
            "Visualize o PDF de qualquer nota ao vivo, filtre por pastas ou tags e compile capítulos ilustrados em Apostila PDF ou E-book .epub.",
          focusPin: 4,
          highlightKey: "pdf_preview",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Pastas Diretas, Editor Markdown & Código #NOTE",
          detail: "Crie/edite pastas direto em Notas, anexe mídias com sinopse IA e autosave local.",
          xPct: 26,
          yPct: 28,
        },
        {
          pin: 2,
          label: "Visualização Markdown Formatada vs Bruta",
          detail: "Toggle nos cards para ler tabelas, listas e códigos formatados.",
          xPct: 30,
          yPct: 66,
        },
        {
          pin: 3,
          label: "TTS com Velocidade & Notas em Áudio Off-line",
          detail: "Ouça revisões ou grave voz no celular mesmo sem internet.",
          xPct: 66,
          yPct: 28,
        },
        {
          pin: 4,
          label: "Exportador de Apostila PDF, EPUB & Cards Recortáveis",
          detail: "Inclui imagens comprimidas, citações e tags filtradas.",
          xPct: 74,
          yPct: 70,
        },
      ],
    },
    {
      id: "checkin_tags_analytics",
      badge: "Fluxo 4 · Check-In, Tags & Métricas",
      title: "Check-In de Estudo (Botão, QR, NFC) & Tags Independentes",
      summary:
        "Cronometre sessões reais de estudo com cartões QR impressos ou tags NFC e gerencie tags unificadas entre Questões, Flashcards e Notas.",
      targetView: "analytics",
      screenshots: makeGuideScreenshots("checkin_tags_analytics"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.checkin_tags_analytics,
      keywords:
        "checkin checkout nfc qrcode leitor gerador timer cronometro estudo metricas tags independentes gerenciar",
      simulationFrames: [
        {
          step: 1,
          title: "Cronômetro 1-Clique no Cabeçalho & Estações de Estudo",
          caption:
            "Inicie o Check-In na barra superior para registrar tempo líquido em Mesa, Biblioteca ou Plantão mesmo trocando de aba.",
          focusPin: 1,
          highlightKey: "checkin_header",
        },
        {
          step: 2,
          title: "Gerador e Leitor de QR Code + Tags NFC (Web NFC)",
          caption:
            "Imprima cartões QR para sua escrivaninha ou grave links em adesivos NFC. Aproximar o celular ou ler o QR alterna Check-In/Out na hora.",
          focusPin: 2,
          highlightKey: "qr_nfc_station",
        },
        {
          step: 3,
          title: "Gerenciador de Tags Independentes (Q · Cards · Notas)",
          caption:
            "Crie, renomeie, categorize e acompanhe quantas Questões, Flashcards e Notas usam cada tag em um painel único.",
          focusPin: 3,
          highlightKey: "tags_manager",
        },
        {
          step: 4,
          title: "Analytics por Período + Horas de Check-In",
          caption:
            "Filtre 24h, 7d, 30d, 6m, 1a ou datas livres para cruzar acurácia, ritmo por questão e tempo total por método (Botão/QR/NFC).",
          focusPin: 4,
          highlightKey: "analytics_period",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Botão Check-In / Cronômetro ao Vivo no Topo",
          detail: "Fica visível em verde enquanto a sessão de estudo está ativa.",
          xPct: 74,
          yPct: 16,
        },
        {
          pin: 2,
          label: "Filtro de Período & Cartões QR / NFC",
          detail: "Suporta webcam, leitura de imagem e gravação direta NDEF.",
          xPct: 36,
          yPct: 36,
        },
        {
          pin: 3,
          label: "Resumo Check-In & Tags Compartilhadas",
          detail: "Conecta métricas de tempo com suas tags entre módulos.",
          xPct: 72,
          yPct: 50,
        },
        {
          pin: 4,
          label: "Histórico de Sessões & Acurácia por Tag",
          detail: "Identifique matérias com menor desempenho e horas investidas.",
          xPct: 42,
          yPct: 78,
        },
      ],
    },
    {
      id: "offline_drive_restore",
      badge: "Fluxo 5 · Roteador IA, Fuso & Sync",
      title: "Roteador IA Multi-Provedor, Fuso Horário, Google Drive & Restore Points",
      summary:
        "Alterne entre Gemini, OpenAI e Claude com fallback automático no servidor, defina idioma das sinopses IA, ajuste fuso/GPS e sincronize no Google Drive.",
      targetView: "settings",
      screenshots: makeGuideScreenshots("offline_drive_restore"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.offline_drive_restore,
      keywords:
        "ia ai router roteador gemini openai claude fallback api key secrets fuso horario timezone anonimo offline google sessao drive autosync conflito merge restore point snapshot sqlite",
      simulationFrames: [
        {
          step: 1,
          title: "Roteador IA (Gemini · OpenAI · Claude) & Fallback Automático",
          caption:
            "Visualize quais provedores estão configurados nos Segredos do servidor, escolha o primário e defina a ordem de reserva automática (chaves nunca ficam no navegador).",
          focusPin: 1,
          highlightKey: "session_auth",
        },
        {
          step: 2,
          title: "Auto-Sync Contínuo com Detecção de Conflitos",
          caption:
            "Sincronize alterações offline e suas preferências não-secretas de IA ao reconectar, com resolução Manter Local, Usar Nuvem ou Mesclar.",
          focusPin: 2,
          highlightKey: "restore_domains",
        },
        {
          step: 3,
          title: "Restore Points Independentes & Fuso Horário / GPS",
          caption:
            "Restaure apenas Questões, Flashcards, Notas ou Config, limpe snapshots antigos e configure seu fuso horário IANA para carimbar datas.",
          focusPin: 3,
          highlightKey: "snapshot_cleanup",
        },
        {
          step: 4,
          title: "Pacotes Colab (.json) & Arquivo SQLite (.sqlite)",
          caption:
            "Exporte pacotes completos incluindo imagens WebP, pastas, 39 tags oficiais, citações e histórico de sessões.",
          focusPin: 4,
          highlightKey: "colab_sqlite",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Sessão Google & Autorização Persistente do Drive",
          detail: "Botões responsivos sem rolagem lateral em telas pequenas.",
          xPct: 26,
          yPct: 26,
        },
        {
          pin: 2,
          label: "Auto-Sync & Restore Domains (4 Domínios)",
          detail: "Separa sincronização contínua dos pontos manuais de restauração.",
          xPct: 70,
          yPct: 34,
        },
        {
          pin: 3,
          label: "Seleção em Lote & Limpeza de Snapshots",
          detail: "Gerencie histórico local e arquivos do Google Drive facilmente.",
          xPct: 70,
          yPct: 68,
        },
        {
          pin: 4,
          label: "Exportação Portátil (.sqlite / .json)",
          detail: "Leva todo o banco e anexos sem depender de servidor.",
          xPct: 28,
          yPct: 72,
        },
      ],
    },
  ],
  screenTips: {
    bank: {
      screenId: "bank",
      guideId: "capture_ocr_media",
      beginnerTitle: "Comece explorando ou filtrando o Banco Local",
      beginnerBody:
        "Filtre por Step, tags independentes ou erros, clique em qualquer card para ampliar imagens ou gerencie tags no botão 'Gerenciar Tags'.",
      intermediateTitle: "Dica de Produtividade no Banco",
      intermediateBody:
        "Alterne 'Ocultar Resumos' para estudar sem spoilers e use 'Estudar' para abrir qualquer questão direto no Modo Tutor.",
      deviceHint: {
        mobile: "Use a busca e filtros empilhados; toque no título para expandir a questão.",
        tablet: "Visualize cartões em 2 colunas e alterne filtros de Step/Tags rapidamente.",
        desktop: "Filtre por tags e exporte o banco .sqlite completo direto do cabeçalho da lista.",
      },
    },
    register: {
      screenId: "register",
      guideId: "capture_ocr_media",
      beginnerTitle: "Cole prints (Ctrl+V), recorte figuras e comprima em WebP",
      beginnerBody:
        "Use Captura/Câmera para OCR offline e recorte imagens médicas do próprio print antes de descartar o screenshot.",
      intermediateTitle: "Compressão & Preenchimento Inteligente",
      intermediateBody:
        "Escolha 'Alta Definição (~215 KB)' para ECGs e use 'Completar Vazios com IA' + Gerenciador de Tags para classificar rápido.",
      deviceHint: {
        mobile: "Abra a Câmera Lens ou cole imagens copiadas do WhatsApp na caixa de mídia.",
        tablet: "Use o recorte por toque no canvas para isolar ECGs ou lâminas do print.",
        desktop: "Use Ctrl+V na tela para processar screenshot por OCR e recortar a figura na hora.",
      },
    },
    blocks: {
      screenId: "blocks",
      guideId: "blocks_tutor_translate",
      beginnerTitle: "Monte simulados no Modo Tutor ou Cronometrado",
      beginnerBody:
        "No Modo Tutor você vê explicações e o Tutor Gemini a cada questão. Na aba Histórico, exporte cadernos em PDF (1 ou 2 colunas).",
      intermediateTitle: "Atalho de Revisão Focada",
      intermediateBody:
        "Combine 'Somente Erradas' + motivo do Diário de Erros para gerar microblocos cirúrgicos com gabarito ao final.",
      deviceHint: {
        mobile: "Deslize entre Construtor e Histórico no topo da tela.",
        tablet: "Configure filtros de Step e tags em grade confortável de 2 colunas.",
        desktop: "Monte blocos de até 40 questões e exporte cadernos em PDF 2 colunas.",
      },
    },
    simulator: {
      screenId: "simulator",
      guideId: "blocks_tutor_translate",
      beginnerTitle: "Selecione trechos ou converse com o Tutor Gemini Multimodal",
      beginnerBody:
        "O Tutor considera todos os campos e figuras da questão. Você pode copiar conversas ou convertê-las em Flashcard ou Nota de Estudo.",
      intermediateTitle: "Cache Local de Tradução & Notas Fixadas",
      intermediateBody:
        "Use 'Editar Tradução' para ajustar termos offline e botão direito (ou toque longo) nas opções A–E para riscar distratores.",
      deviceHint: {
        mobile: "Toque longo nas opções A–E risca distratores; alterne o Tutor Gemini pela barra de ferramentas.",
        tablet: "Use o Tutor lateral ou abaixo da vinheta com botões rápidos de Card e Nota.",
        desktop: "Estude com enunciado à esquerda e Tutor Gemini + mídia à direita sem trocar de aba.",
      },
    },
    flashcards: {
      screenId: "flashcards",
      guideId: "flashcards_notes_pdf",
      beginnerTitle: "Revisão FSRS, Grade PDF Recortável & Tags",
      beginnerBody:
        "Avalie cada card (Errei/Difícil/Bom/Fácil), filtre por tags compartilhadas, exporte .apkg com imagens ou imprima PDFs em grade customizável.",
      intermediateTitle: "Intercâmbio Anki & Grade Customizada",
      intermediateBody:
        "Personalize linhas × colunas da grade de cards PDF e edite mídia WebP ou URLs citadas diretamente pelo ícone de lápis.",
      deviceHint: {
        mobile: "Toque no card para virar e avalie nos 4 botões de espaçamento na base.",
        tablet: "Alterne facilmente entre Revisão, Lista filtrada por tag e Exportação PDF/Anki.",
        desktop: "Configure densidade personalizada (linhas × colunas) na exportação PDF para recorte.",
      },
    },
    notes: {
      screenId: "notes",
      guideId: "flashcards_notes_pdf",
      beginnerTitle: "Pastas Diretas, Editor Markdown, Sinopse IA & Apostilas",
      beginnerBody:
        "Clique em '+ Nova Pasta' acima da lista para organizar capítulos, gere sinopses IA nos anexos em EN ou no seu idioma e compile Apostilas PDF ou EPUB.",
      intermediateTitle: "Layouts de Anexos, Arquivamento & Ref #NOTE",
      intermediateBody:
        "Anexe imagens/links/áudio, escolha layout Lista/Grade/Lateral, arquive notas prontas e use códigos #NOTEAAAAMMDDHHMM + botão Voltar (Alt+←).",
      deviceHint: {
        mobile: "Crie pastas no topo, use Editar/Prévia, alterne idioma da IA nos anexos e ouça no TTS.",
        tablet: "Ative o modo Dividido para escrever Markdown à esquerda e ver a formatação à direita.",
        desktop: "Gerencie pastas inline, redimensione o editor dividido e veja a Prévia PDF em 1 clique.",
      },
    },
    analytics: {
      screenId: "analytics",
      guideId: "checkin_tags_analytics",
      beginnerTitle: "Acompanhe Acurácia por Período & Horas de Check-In",
      beginnerBody:
        "Filtre 24h, 7d, 30d ou datas customizadas e abra o modal Check-In para registrar tempo de estudo por Botão, QR Code ou tag NFC.",
      intermediateTitle: "Cruze Tempo Líquido, Erros e Tags",
      intermediateBody:
        "Compare tempo médio por questão (meta 1m30s), breakdown de Check-In (Botão/QR/NFC) e tags com menor acurácia.",
      deviceHint: {
        mobile: "Confira os cards empilhados e abra Check-In pelo menu topo ou 'Mais'.",
        tablet: "Alterne os períodos no topo e inspecione sessões recentes em 2 colunas.",
        desktop: "Analise gráfico de tendência, matriz por tag e histórico de Check-In na mesma vista.",
      },
    },
    settings: {
      screenId: "settings",
      guideId: "offline_drive_restore",
      beginnerTitle: "Auto-Sync, Drive Persistente & Restore Points Independentes",
      beginnerBody:
        "Mantenha o Drive conectado em 1 clique, ative o Auto-Sync com resolução de conflitos e salve Restore Points por domínio.",
      intermediateTitle: "Higiene de Backups & Tags",
      intermediateBody:
        "Limpe snapshots automáticos em lote sem tocar nos backups manuais e exporte pacotes Colab JSON ou .sqlite.",
      deviceHint: {
        mobile: "Cards adaptados para tela estreita sem rolagem horizontal; toque nas seções para gerenciar.",
        tablet: "Controle Auto-Sync, Drive e Restore Points em layout fluido de 2 colunas.",
        desktop: "Gerencie backups locais, lista do Drive e resolução de conflitos lado a lado.",
      },
    },
  },
  faqs: [
    {
      id: "compression",
      category: "Imagens & Banco",
      question: "Como fotos em alta resolução são comprimidas sem perder legibilidade médica?",
      answer:
        "O compressor multipassagem corrige orientação EXIF, recorta se selecionado, reduz progressivamente em etapas de 0.5x com suavização alta e ajusta a qualidade WebP via busca binária até ~105 KB (Equilibrada) ou ~215 KB (Alta Definição).",
    },
    {
      id: "checkin_qr_nfc",
      category: "Check-In & Métricas",
      question: "Como funcionam os cartões QR Code e as tags NFC no fluxo de estudo?",
      answer:
        "Cada estação de estudo (ex: Escrivaninha, Biblioteca) gera um link único e cartão QR imprimível ou gravável em tag NFC (Web NFC em navegadores compatíveis). Ler o código ou aproximar a tag inicia ou encerra a sessão de estudo automaticamente.",
    },
    {
      id: "independent_tags",
      category: "Tags & Organização",
      question: "As tags são compartilhadas entre Questões, Flashcards e Notas?",
      answer:
        "Sim! O Gerenciador de Tags Independentes mantém um catálogo único no SQLite com contagem em tempo real (Questões · Cards · Notas) para filtrar e organizar apostilas ou simulados sem perder consistência.",
    },
    {
      id: "offline_anon",
      category: "Offline & Sessão",
      question: "O que funciona 100% offline no Modo Anônimo?",
      answer:
        "SQLite WASM, cadastro, OCR Tesseract, recorte/compressão de imagens, simulados, cache de tradução editável, editor Markdown com autosave e áudio off-line, flashcards FSRS, check-in/out local, analytics, Restore Points e exportação PDF/EPUB/APKG.",
    },
    {
      id: "note_folders",
      category: "Notas & Pastas",
      question: "Como criar e organizar pastas para minhas Notas de Estudo?",
      answer:
        "Na aba Notas, clique em '+ Nova Pasta' na faixa logo acima da lista. Escolha nome, cor e modo (Manual para fixar notas livremente, ou Qualquer/Todas as Tags). Você pode editar pastas clicando no lápis ao lado do chip da pasta ou atribuir pastas direto no editor da nota.",
    },
    {
      id: "ai_router_keys",
      category: "IA & Provedores",
      question: "Por que apareceu 'API key not valid' e como configurar Gemini, OpenAI ou Claude?",
      answer:
        "As chaves de IA (GEMINI_API_KEY, OPENAI_API_KEY e ANTHROPIC_API_KEY) ficam protegidas apenas no servidor em Settings > Secrets — nunca no navegador ou no Google Drive. Se uma chave expirar ou for inválida, atualize-a em Settings > Secrets ou configure um provedor reserva e ative o Fallback Automático em Configurações.",
    },
    {
      id: "ai_attachment_lang",
      category: "Notas & Anexos IA",
      question: "Como escolher se a sinopse e os campos IA dos anexos são gerados em inglês ou português?",
      answer:
        "Defina seu padrão em Configurações → Idioma & Tradução Bilíngue ('Idioma de Saída IA para Anexos') e alterne instantaneamente dentro do editor de Notas usando o botão 'AI: EN | AI: {Idioma}' no cabeçalho de Anexos.",
    },
    {
      id: "shortcuts",
      category: "Atalhos",
      question: "Principais atalhos de teclado e gestos",
      answer:
        "Alt + Seta Esquerda aciona o botão Voltar no cabeçalho (ideal para retornar à nota após abrir uma referência); Ctrl+V cola prints/imagens; botão direito (ou toque longo) risca alternativas A–E no simulado; Esc fecha modais.",
      shortcut: "Alt+← · Ctrl+V · Botão Direito (A–E) · Esc",
    },
  ],
};

const EN_CATALOG: Omit<LocalizedHelpCatalog, "docs"> = {
  quickStart: [
    {
      id: "first_question",
      title: "1. Add a Question (OCR, Camera, AI, or Image)",
      description:
        "Use offline OCR, Smart Camera Lens, or attach multi-pass compressed WebP images with source citations.",
      deviceHint: {
        mobile:
          "On mobile, tap '+ Q' in the top bar and use Smart Camera or paste images directly from messaging apps.",
        tablet:
          "On tablet, use side-by-side OCR review and touch crop to isolate figures cleanly.",
        desktop:
          "On desktop, drag screenshots or press Ctrl+V anywhere in Register to run OCR and crop figures.",
      },
      targetView: "register",
      guideId: "capture_ocr_media",
    },
    {
      id: "first_block",
      title: "2. Build & Practice an Exam Block",
      description:
        "Filter by Step, tags, or error journal to study in Tutor Mode (with Gemini) or Timed Mode.",
      deviceHint: {
        mobile:
          "On mobile, open Blocks from the bottom bar; long-press options A–E during simulation to strike distractors.",
        tablet:
          "On tablet, switch smoothly between the vignette and multimodal Gemini Tutor.",
        desktop:
          "On desktop, study side by side (vignette + Gemini Tutor) and right-click options A–E to strike out.",
      },
      targetView: "blocks",
      guideId: "blocks_tutor_translate",
    },
    {
      id: "first_flashcard_or_note",
      title: "3. Organize Note Folders, AI Attachment Synopses, FSRS Cards & PDF",
      description:
        "Create folders right inside Study Notes ('+ New Folder'), run AI attachment synopses in EN or your target language, build FSRS cards, or export PDF/EPUB.",
      deviceHint: {
        mobile:
          "On mobile, open Notes, create folders in the top strip, and toggle 'AI: EN' / target language in Attachments.",
        tablet:
          "On tablet, organize Unified Folders directly in Notes and use Split Markdown preview with attachment layouts.",
        desktop:
          "On desktop, create/edit folders in Notes, author Markdown side-by-side, and open live PDF Preview or EPUB export.",
      },
      targetView: "notes",
      guideId: "flashcards_notes_pdf",
    },
    {
      id: "checkin_tags",
      title: "4. Track Study Check-In (QR / NFC) & 39 Official USMLE Tags",
      description:
        "Time study sessions via header stopwatch, printable QR cards, or NFC tags and sync the 39 Official USMLE Tags across QBank, Cards, and Notes.",
      deviceHint: {
        mobile:
          "On mobile, scan desk QR codes via camera or tap NFC tags (Web NFC) to start/stop your study timer.",
        tablet:
          "On tablet, watch the live header stopwatch and organize the 39 official USMLE tags across modules.",
        desktop:
          "On desktop, print desk QR station cards and inspect period Analytics broken down by Check-In method.",
      },
      targetView: "analytics",
      guideId: "checkin_tags_analytics",
    },
    {
      id: "backup_or_sync",
      title: "5. Configure AI Router (Gemini/OpenAI/Claude), Timezone & Drive",
      description:
        "Pick your primary AI provider with automatic fallback, set AI attachment language, configure timezone/GPS, and enable Drive Auto-Sync or Restore Points.",
      deviceHint: {
        mobile:
          "On mobile, open 'More → Settings' to configure AI provider routing, attachment language, timezone, and 1-click Drive sync.",
        tablet:
          "On tablet, inspect live AI provider readiness, Auto-Sync, and domain restore points without horizontal scrolling.",
        desktop:
          "On desktop, order AI fallback priority, prune snapshots in batch, or export portable .sqlite files.",
      },
      targetView: "settings",
      guideId: "offline_drive_restore",
    },
  ],
  guides: [
    {
      id: "capture_ocr_media",
      badge: "Track 1 · Capture & Media",
      title: "Question Capture with OCR, Camera, Cropping & Compression",
      summary:
        "Transcribe screenshots offline via Tesseract, crop embedded figures before discarding the print, compress photos into SQLite WebP, and cite URLs.",
      targetView: "register",
      screenshots: makeGuideScreenshots("capture_ocr_media"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.capture_ocr_media,
      keywords:
        "ocr camera lens tesseract image compression webp url citation source ai gemini paste screenshot crop clipboard",
      simulationFrames: [
        {
          step: 1,
          title: "Offline OCR & Smart Camera (Lens)",
          caption:
            "Paste a screenshot (Ctrl+V) or launch Smart Camera. Offline OCR auto-inverts dark mode and stages raw text safely.",
          focusPin: 1,
          highlightKey: "ocr_drop",
        },
        {
          step: 2,
          title: "Crop Embedded Figures & Multi-Pass WebP Compression",
          caption:
            "Crop just the clinical image from an OCR screenshot before discarding it, copy to clipboard, or store compressed WebP in SQLite.",
          focusPin: 2,
          highlightKey: "compression_meter",
        },
        {
          step: 3,
          title: "External URL + Citation & Independent Tags",
          caption:
            "Attach external URLs with citations, download CORS-enabled URLs to SQLite in 1 click, and link shared tags.",
          focusPin: 3,
          highlightKey: "url_citation",
        },
        {
          step: 4,
          title: "Gemini AI Registration Assistant",
          caption:
            "Click 'Complete Empty with AI' to populate only missing fields (tags, summary, hint, answer A–E, and explanations).",
          focusPin: 4,
          highlightKey: "ai_assist",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Screenshot / Camera & Raw OCR Box",
          detail: "Supports Ctrl+V paste, Lens scan, and crop before discarding prints.",
          xPct: 26,
          yPct: 30,
        },
        {
          pin: 2,
          label: "WebP Compressor (Balanced vs High Detail)",
          detail: "Shrinks multi-MB photos to ~105 KB (1280px) or ~215 KB (1680px).",
          xPct: 26,
          yPct: 68,
        },
        {
          pin: 3,
          label: "Source Citation, URL Mode & Tags",
          detail: "Preserves attribution and binds independent cross-module tags.",
          xPct: 68,
          yPct: 72,
        },
        {
          pin: 4,
          label: "AI Assistant & SQLite Persistence",
          detail: "Fills only blanks; discards temporary screenshot buffer on save.",
          xPct: 76,
          yPct: 22,
        },
      ],
    },
    {
      id: "blocks_tutor_translate",
      badge: "Track 2 · Simulator & Tutor",
      title: "Block Simulator, Local Translation & Multimodal Gemini Tutor",
      summary:
        "Run USMLE-style blocks, edit cached translations stored on device, and convert Gemini Tutor chats (with clinical images) into flashcards or notes.",
      targetView: "blocks",
      screenshots: makeGuideScreenshots("blocks_tutor_translate"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.blocks_tutor_translate,
      keywords:
        "block simulator tutor timed translation cache voice mic gemini strikethrough multimodal chat note flashcard",
      simulationFrames: [
        {
          step: 1,
          title: "Smart Block Builder (Tutor vs Timed)",
          caption:
            "Filter by Step, tags, wrong answers, or error reason. Timed Mode locks answer key and AI until completion; Tutor Mode gives instant review.",
          focusPin: 1,
          highlightKey: "block_builder",
        },
        {
          step: 2,
          title: "Bilingual Translation with Editable Device Cache",
          caption:
            "Translate vignette and choices once, stored locally. Edit medical phrasing offline anytime with zero repeat API calls.",
          focusPin: 2,
          highlightKey: "translate_cache",
        },
        {
          step: 3,
          title: "Multimodal Gemini Tutor + Chat Export",
          caption:
            "Tutor receives full question fields and attached clinical images. Copy chats or convert excerpts/threads into Flashcards or Study Notes.",
          focusPin: 3,
          highlightKey: "tutor_chat",
        },
        {
          step: 4,
          title: "Zoomable Figures, Error Journal & Pinned Notes",
          caption:
            "Inspect figures in Lightbox zoom, log root-cause errors, and pin notes with clinical images straight to your Notes Library.",
          focusPin: 4,
          highlightKey: "error_journal",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Exam Controls (Timer, Flag, Lab Values, PDF)",
          detail: "Spoiler-Free toggle hides summaries until you answer.",
          xPct: 28,
          yPct: 20,
        },
        {
          pin: 2,
          label: "EN / Editable Translation Toggle",
          detail: "Cached locally on device for instant offline switching.",
          xPct: 54,
          yPct: 36,
        },
        {
          pin: 3,
          label: "Multimodal Gemini Tutor (Copy & Convert to Note)",
          detail: "Reads options, explanations, notes, and clinical figures.",
          xPct: 80,
          yPct: 48,
        },
        {
          pin: 4,
          label: "Zoomable Figure + Error Journal",
          detail: "Track error causes and turn excerpts into FSRS cards.",
          xPct: 34,
          yPct: 74,
        },
      ],
    },
    {
      id: "flashcards_notes_pdf",
      badge: "Track 3 · Retention & Export",
      title: "FSRS Flashcards, StackEdit Markdown Notes, Booklets & EPUB",
      summary:
        "Print customizable cut-out PDF card grids or Anki (.apkg), edit Markdown notes with offline audio/TTS, and compile PDF Booklets or EPUB e-books.",
      targetView: "notes",
      screenshots: makeGuideScreenshots("flashcards_notes_pdf"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.flashcards_notes_pdf,
      keywords:
        "flashcard fsrs custom grid anki apkg study note markdown stackedit tts audio transcription booklet ebook epub pdf tag",
      simulationFrames: [
        {
          step: 1,
          title: "FSRS Flashcards, Custom PDF Grids & Anki (.apkg)",
          caption:
            "Attach images and tags to cards. Export native .apkg with embedded media or configure custom rows × columns cut-out PDF sheets.",
          focusPin: 1,
          highlightKey: "fsrs_card",
        },
        {
          step: 2,
          title: "Direct Folders, Markdown Editor, AI Synopsis & #NOTE Refs",
          caption:
            "Create folders right in Notes ('+ New Folder'), run AI attachment synopses in EN or your target language, switch attachment layouts, and use #NOTEYYYYMMDDHHMM refs.",
          focusPin: 2,
          highlightKey: "study_notes",
        },
        {
          step: 3,
          title: "Offline Voice Notes, AI Transcription & Speed TTS",
          caption:
            "Record audio notes offline on your device, transcribe with AI when online, and listen back with adjustable TTS speed.",
          focusPin: 3,
          highlightKey: "pdf_config",
        },
        {
          step: 4,
          title: "Live PDF Preview, Booklets, Blog HTML & EPUB E-books",
          caption:
            "Preview any note's paginated PDF live, filter by folders or tags, and compile illustrated chapters into PDF Booklets or .epub files.",
          focusPin: 4,
          highlightKey: "pdf_preview",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Direct Note Folders, Markdown Editor & #NOTE Ref",
          detail: "Create/edit folders in Notes, run AI synopses on attachments, and autosave locally.",
          xPct: 26,
          yPct: 28,
        },
        {
          pin: 2,
          label: "Formatted vs Raw Markdown Card Toggle",
          detail: "Read styled Markdown headings, tables, and callouts right on cards.",
          xPct: 30,
          yPct: 66,
        },
        {
          pin: 3,
          label: "Speed TTS & Offline Voice Recording",
          detail: "Review hands-free or dictate notes offline with later transcription.",
          xPct: 66,
          yPct: 28,
        },
        {
          pin: 4,
          label: "Booklet PDF, EPUB & Cut-Out Card Exporter",
          detail: "Bundles WebP images, citations, and filtered tag chapters.",
          xPct: 74,
          yPct: 70,
        },
      ],
    },
    {
      id: "checkin_tags_analytics",
      badge: "Track 4 · Check-In, Tags & Metrics",
      title: "Study Check-In (Button, QR, NFC) & Independent Tags",
      summary:
        "Log focused study hours using the header stopwatch, printable QR cards, or NFC tags, and manage unified tags across QBank, Cards, and Notes.",
      targetView: "analytics",
      screenshots: makeGuideScreenshots("checkin_tags_analytics"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.checkin_tags_analytics,
      keywords:
        "checkin checkout nfc qrcode scanner generator study timer analytics independent tags manage",
      simulationFrames: [
        {
          step: 1,
          title: "1-Click Header Stopwatch & Study Stations",
          caption:
            "Start Check-In from the top bar to log focused time across Desk, Library, or Hospital stations while navigating views.",
          focusPin: 1,
          highlightKey: "checkin_header",
        },
        {
          step: 2,
          title: "QR Code Generator/Scanner & Web NFC Tags",
          caption:
            "Print desk QR station cards or write NDEF links onto NFC stickers. Scanning toggles Check-In/Out automatically.",
          focusPin: 2,
          highlightKey: "qr_nfc_station",
        },
        {
          step: 3,
          title: "Independent Tag Manager (Q · Cards · Notes)",
          caption:
            "Create, rename, categorize, and inspect usage counts across Questions, Flashcards, and Study Notes from one catalog.",
          focusPin: 3,
          highlightKey: "tags_manager",
        },
        {
          step: 4,
          title: "Period Analytics & Check-In Breakdown",
          caption:
            "Filter 24h, 7d, 30d, 6m, 1y, or custom dates to compare accuracy, pacing, and Check-In study hours by method.",
          focusPin: 4,
          highlightKey: "analytics_period",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Live Header Check-In Stopwatch",
          detail: "Shows elapsed MM:SS in green while a study session is active.",
          xPct: 74,
          yPct: 16,
        },
        {
          pin: 2,
          label: "Period Filter & QR / NFC Station Cards",
          detail: "Camera/file QR scanner and Web NFC reader/writer built in.",
          xPct: 36,
          yPct: 36,
        },
        {
          pin: 3,
          label: "Check-In Method Summary & Unified Tags",
          detail: "Tracks Button, QR, NFC, and URL sessions alongside shared tags.",
          xPct: 72,
          yPct: 50,
        },
        {
          pin: 4,
          label: "Recent Sessions & Per-Tag Accuracy",
          detail: "Spot weakest topics alongside logged study duration.",
          xPct: 42,
          yPct: 78,
        },
      ],
    },
    {
      id: "offline_drive_restore",
      badge: "Track 5 · AI Router, Timezone & Sync",
      title: "Multi-Provider AI Router, Timezone, Google Drive & Restore Points",
      summary:
        "Route AI requests across Gemini, OpenAI, and Claude with server-side automatic fallback, set AI synopsis language and timezone, and sync via Drive Auto-Sync.",
      targetView: "settings",
      screenshots: makeGuideScreenshots("offline_drive_restore"),
      calloutsByDevice: DEFAULT_DEVICE_CALLOUTS.offline_drive_restore,
      keywords:
        "ai provider router gemini openai claude fallback api key secrets timezone gps anonymous offline google session drive autosync conflict merge restore point snapshot sqlite",
      simulationFrames: [
        {
          step: 1,
          title: "Multi-Provider AI Router (Gemini · OpenAI · Claude) & Fallback",
          caption:
            "Check live server readiness for each provider, select a primary model, and order automatic fallback priority — API keys stay strictly on the server.",
          focusPin: 1,
          highlightKey: "session_auth",
        },
        {
          step: 2,
          title: "Automatic Cloud Sync with Conflict Resolution",
          caption:
            "Debounced Auto-Sync queues offline changes and syncs non-secret AI routing preferences, offering Keep Local, Use Cloud, or Smart Merge.",
          focusPin: 2,
          highlightKey: "restore_domains",
        },
        {
          step: 3,
          title: "Domain-Independent Restore Points & Timezone / GPS",
          caption:
            "Restore only Questions, Flashcards, Notes, or Config, prune auto snapshots, and stamp entries using your configured IANA timezone.",
          focusPin: 3,
          highlightKey: "snapshot_cleanup",
        },
        {
          step: 4,
          title: "Colab JSON Packs & Full .sqlite Export",
          caption:
            "Export portable bundles carrying WebP images, folders, 39 USMLE tags, citations, and study check-in sessions.",
          focusPin: 4,
          highlightKey: "colab_sqlite",
        },
      ],
      callouts: [
        {
          pin: 1,
          label: "Persistent Google & Drive Authorization",
          detail: "Mobile-friendly cards with zero horizontal overflow.",
          xPct: 26,
          yPct: 26,
        },
        {
          pin: 2,
          label: "Auto-Sync & 4-Domain Selective Restore",
          detail: "Independent from manual snapshots with smart conflict merge.",
          xPct: 70,
          yPct: 34,
        },
        {
          pin: 3,
          label: "Multi-Select & Auto-Snapshot Cleanup",
          detail: "Delete outdated restore points locally or on Google Drive.",
          xPct: 70,
          yPct: 68,
        },
        {
          pin: 4,
          label: "Portable .sqlite & Colab .json",
          detail: "Full data ownership with zero vendor lock-in.",
          xPct: 28,
          yPct: 72,
        },
      ],
    },
  ],
  screenTips: {
    bank: {
      screenId: "bank",
      guideId: "capture_ocr_media",
      beginnerTitle: "Explore & Filter Your Local SQLite Question Bank",
      beginnerBody:
        "Filter by Step, independent tags, or missed questions, click any item for Lightbox zoom, or open 'Manage Tags' anytime.",
      intermediateTitle: "Group Study Tip",
      intermediateBody:
        "Toggle 'Hide Summaries' before reviewing with peers to keep vignettes spoiler-free, or click 'Study' to launch Tutor Mode.",
      deviceHint: {
        mobile: "Use stacked filters and tap any question title to expand full details.",
        tablet: "Browse in 2-column grid and jump straight to Tag Manager from the filter bar.",
        desktop: "Filter by unified tags and export your full .sqlite file anytime.",
      },
    },
    register: {
      screenId: "register",
      guideId: "capture_ocr_media",
      beginnerTitle: "Paste Screenshots (Ctrl+V), Crop Figures & Compress WebP",
      beginnerBody:
        "Use Screenshot/Camera for offline OCR, crop clinical figures from prints before discarding them, and bind shared tags.",
      intermediateTitle: "Smart Compression & AI Gap-Filling",
      intermediateBody:
        "Switch to 'High Detail (~215 KB)' for fine ECGs and use 'Complete Empty with AI' to populate only blank fields.",
      deviceHint: {
        mobile: "Launch Smart Camera or paste copied images from WhatsApp/social apps.",
        tablet: "Use touch crop on the OCR screenshot canvas to extract diagnostic figures.",
        desktop: "Press Ctrl+V anywhere in the form to stage OCR and crop embedded figures.",
      },
    },
    blocks: {
      screenId: "blocks",
      guideId: "blocks_tutor_translate",
      beginnerTitle: "Launch Tutor or Timed Blocks & Export PDFs",
      beginnerBody:
        "Tutor Mode gives instant feedback and Gemini access per question. In Block History, click 'PDF' to format 1- or 2-column sheets.",
      intermediateTitle: "Targeted Weak-Spot Drills",
      intermediateBody:
        "Combine 'Incorrect Only' with an Error Journal reason to build focused remediation blocks with an end answer key.",
      deviceHint: {
        mobile: "Switch between Builder and History tabs at the top of the screen.",
        tablet: "Configure Step and tag filters cleanly across 2 columns.",
        desktop: "Build up to 40-item blocks and preview 2-column PDF sheets live.",
      },
    },
    simulator: {
      screenId: "simulator",
      guideId: "blocks_tutor_translate",
      beginnerTitle: "Multimodal Gemini Tutor & Highlight-to-Flashcard",
      beginnerBody:
        "Tutor reads all question fields and clinical images. Copy threads or convert excerpts directly into Flashcards or Study Notes.",
      intermediateTitle: "Editable Local Translations & Distractor Strike",
      intermediateBody:
        "Use 'Edit Translation' offline and right-click (or long-press) options A–E to strike distractors.",
      deviceHint: {
        mobile: "Long-press options A–E to strike distractors and toggle Tutor from the toolbar.",
        tablet: "Review explanations and Gemini Tutor side-by-side or stacked cleanly.",
        desktop: "Inspect clinical figures on the left while chatting with Gemini Tutor on the right.",
      },
    },
    flashcards: {
      screenId: "flashcards",
      guideId: "flashcards_notes_pdf",
      beginnerTitle: "FSRS Review, Custom Cut-Out PDF Grids & Shared Tags",
      beginnerBody:
        "Grade cards Again/Hard/Good/Easy, filter by shared tags, export Anki (.apkg) with media, or print custom row × column PDF cards.",
      intermediateTitle: "Anki & Colab Exchange",
      intermediateBody:
        "Customize cut-out PDF grid density and edit compressed WebP or cited URL figures anytime via the pencil button.",
      deviceHint: {
        mobile: "Tap card to flip and grade using the 4 thumb-zone FSRS buttons.",
        tablet: "Filter decks by shared tags and toggle Browse or Review modes smoothly.",
        desktop: "Configure custom rows × columns cut-out grids and batch-export .apkg.",
      },
    },
    notes: {
      screenId: "notes",
      guideId: "flashcards_notes_pdf",
      beginnerTitle: "Direct Folders, Markdown Editor, AI Synopses & Booklets",
      beginnerBody:
        "Click '+ New Folder' right above your notes list to organize chapters, run AI attachment synopses in EN or your target language, and compile PDF Booklets or EPUBs.",
      intermediateTitle: "Attachment Layouts, Archiving & #NOTE Refs",
      intermediateBody:
        "Attach images/links/audio, switch List/Grid/Split layouts, archive finished chapters, and use #NOTEYYYYMMDDHHMM codes + Header Back (Alt+←).",
      deviceHint: {
        mobile: "Create folders at the top, toggle Edit/Preview, switch AI attachment language, and listen via TTS.",
        tablet: "Enable Split mode to author Markdown alongside live formatted preview.",
        desktop: "Manage folders inline, resize the Split editor, and open live PDF Preview in 1 click.",
      },
    },
    analytics: {
      screenId: "analytics",
      guideId: "checkin_tags_analytics",
      beginnerTitle: "Period Performance & Study Check-In Hours",
      beginnerBody:
        "Slice accuracy across 24h, 7d, 30d, or custom ranges and open Check-In to log study hours via Button, QR Code, or NFC tags.",
      intermediateTitle: "Correlate Study Time, Pacing & Tag Accuracy",
      intermediateBody:
        "Compare avg time per question against Check-In totals (Button/QR/NFC) and target your lowest-accuracy tags.",
      deviceHint: {
        mobile: "Tap Check-In in the header or More menu to scan QR/NFC on the go.",
        tablet: "Switch period presets and browse Check-In sessions in a 2-column grid.",
        desktop: "Inspect trend curves, Check-In breakdowns, and per-tag bars together.",
      },
    },
    settings: {
      screenId: "settings",
      guideId: "offline_drive_restore",
      beginnerTitle: "Auto-Sync, Persistent Drive & Domain Restore Points",
      beginnerBody:
        "Keep Drive connected across reloads, turn on conflict-aware Auto-Sync, and save independent Restore Points.",
      intermediateTitle: "Keep Snapshot History Lean",
      intermediateBody:
        "Use checkboxes or 'Clear auto' inside Restore Points to prune older local and Google Drive snapshots.",
      deviceHint: {
        mobile: "Responsive mobile cards prevent horizontal scrolling; scroll vertically for Sync & Drive.",
        tablet: "Manage Auto-Sync conflict alerts and Drive files in comfortable 2-column layout.",
        desktop: "Inspect cloud sync state, Drive listing, and selective restore side by side.",
      },
    },
  },
  faqs: [
    {
      id: "compression",
      category: "Images & Storage",
      question: "How are high-resolution phone photos compressed without losing diagnostic clarity?",
      answer:
        "Multi-pass compression applies EXIF orientation, optional crop, progressive 0.5x downscaling with high smoothing, and binary-search WebP encoding targeting ~105 KB (Balanced) or ~215 KB (High Detail).",
    },
    {
      id: "checkin_qr_nfc",
      category: "Check-In & Metrics",
      question: "How do QR Code cards and NFC tags track study sessions?",
      answer:
        "Each study station generates a unique link, printable QR station card, and Web NFC payload. Scanning the QR or tapping the NFC sticker toggles Check-In/Out and logs elapsed study time into SQLite Analytics.",
    },
    {
      id: "independent_tags",
      category: "Tags & Organization",
      question: "Are tags shared across Questions, Flashcards, and Study Notes?",
      answer:
        "Yes. The Independent Tag Manager stores a single SQLite tag catalog with live usage counts (Q · Cards · Notes) and propagates renames cleanly across all modules.",
    },
    {
      id: "offline_anon",
      category: "Offline & Session",
      question: "What works 100% offline in Anonymous Mode?",
      answer:
        "SQLite WASM database, question authoring, Tesseract OCR, cropping & compression, simulator, editable translation cache, Markdown editor with local autosave & offline voice recording, FSRS flashcards, Check-In/Out, analytics, restore points, and PDF/EPUB/APKG export.",
    },
    {
      id: "note_folders",
      category: "Notes & Folders",
      question: "How do I create and organize folders for my Study Notes?",
      answer:
        "Open Study Notes and click '+ New Folder' in the folder bar directly above the notes list. Pick a name, color, and match mode (Manual pinning or Any/All Tags). Edit any folder via the pencil icon beside its chip or assign folders right inside the Note Editor.",
    },
    {
      id: "ai_router_keys",
      category: "AI & Providers",
      question: "Why did I see 'API key not valid' and how do Gemini, OpenAI, and Claude work?",
      answer:
        "API keys (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY) live strictly on the server in Settings > Secrets — never in browser fields or Google Drive. Update any invalid key in Settings > Secrets or add a backup provider and turn on Automatic Fallback in Settings.",
    },
    {
      id: "ai_attachment_lang",
      category: "Notes & AI Attachments",
      question: "How do I choose English or my translation language for AI attachment synopses?",
      answer:
        "Set your global default under Settings → Language & Bilingual Translation ('AI Attachment Output Language'), and override it anytime right inside the Note Editor's Attachments header using the 'AI: EN | AI: {Target}' toggle.",
    },
    {
      id: "shortcuts",
      category: "Shortcuts",
      question: "Quick keyboard & touch shortcuts",
      answer:
        "Alt + Left Arrow triggers the header Back button (returning to your origin note after following a cross-reference); Ctrl+V pastes clipboard text/images; right-click (or long-press) options A–E strikes distractors; Esc closes modals.",
      shortcut: "Alt+← · Ctrl+V · Right-Click (A–E) · Esc",
    },
  ],
};

const ES_CATALOG: Omit<LocalizedHelpCatalog, "docs"> = {
  ...EN_CATALOG,
  quickStart: [
    {
      id: "first_question",
      title: "1. Registrar Pregunta (OCR Dual, Cámara, IA o Imagen)",
      description:
        "Usa OCR offline o Vision IA, Cámara Lens o adjunta imágenes WebP comprimidas con fuente opcional.",
      deviceHint: EN_CATALOG.quickStart[0].deviceHint,
      targetView: "register",
      guideId: "capture_ocr_media",
    },
    {
      id: "first_block",
      title: "2. Crear y Practicar un Bloque de Simulacro",
      description:
        "Filtra por Step, carpetas, etiquetas o errores para estudiar en Modo Tutor o Cronometrado.",
      deviceHint: EN_CATALOG.quickStart[1].deviceHint,
      targetView: "blocks",
      guideId: "blocks_tutor_translate",
    },
    {
      id: "first_flashcard_or_note",
      title: "3. Crear Carpetas de Notas, Sinopsis IA en Adjuntos, Cards o PDF",
      description:
        "Crea carpetas directamente en Notas ('+ Nueva Carpeta'), genera sinopsis IA en EN o tu idioma, tarjetas FSRS, PDF o EPUB.",
      deviceHint: EN_CATALOG.quickStart[2].deviceHint,
      targetView: "notes",
      guideId: "flashcards_notes_pdf",
    },
    {
      id: "checkin_tags",
      title: "4. Activar Check-In (QR / NFC) y 39 Etiquetas Oficiales USMLE",
      description:
        "Registra horas reales con cronómetro, QR o NFC y sincroniza las 39 Etiquetas Oficiales USMLE entre módulos.",
      deviceHint: EN_CATALOG.quickStart[3].deviceHint,
      targetView: "analytics",
      guideId: "checkin_tags_analytics",
    },
    {
      id: "backup_or_sync",
      title: "5. Configurar Enrutador IA (Gemini/OpenAI/Claude), Zona y Drive",
      description:
        "Elige proveedor primario con respaldo automático, idioma de sinopsis IA, zona horaria y Auto-Sync en Google Drive.",
      deviceHint: EN_CATALOG.quickStart[4].deviceHint,
      targetView: "settings",
      guideId: "offline_drive_restore",
    },
  ],
};

export function getHelpCatalog(lang: UILanguage): LocalizedHelpCatalog {
  const base =
    lang === "pt-BR" ? PT_BR_CATALOG : lang === "es" ? ES_CATALOG : EN_CATALOG;
  return {
    ...base,
    docs: getHelpDocs(lang),
  };
}
