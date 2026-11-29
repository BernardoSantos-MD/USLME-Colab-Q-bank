# USLME-Colab-Q-bank

**Banco de questões colaborativo e local-first para preparação do USMLE (Step 1, Step 2 CK e Step 3)** — construído com SQLite WASM no navegador, OCR duplo (offline + IA Vision), simulados em blocos estilo exame, Tutor IA multimodal com roteador multi-provedor, Flashcards FSRS, Notas de Estudo em Markdown com pastas e anexos inteligentes, Check-In de estudo (QR/NFC) e sincronização com Google Drive.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![SQLite WASM](https://img.shields.io/badge/SQLite-WASM%20(sql.js)-003B57?logo=sqlite&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline--First-5A0FC8?logo=pwa&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

---

## Visão Geral

O **USLME-Colab-Q-bank** permite montar, organizar e compartilhar um banco de questões e caderno de estudos próprio sem depender de servidores externos para armazenar seu conteúdo. Todos os dados — questões, imagens comprimidas em WebP, blocos, flashcards FSRS, notas, pastas, tags e histórico de sessões — ficam salvos localmente em **SQLite WASM** (com suporte a **Modo Anônimo 100% offline**) e podem ser sincronizados de forma opcional via **Google Drive** ou exportados em `.sqlite` / `.json`.

| Notas, Pastas Diretas & 39 Tags USMLE | Configurações, Roteador IA & Sync |
| :---: | :---: |
| ![Notas e Pastas](public/screenshots/flashcards_notes_pdf_desktop.png) | ![Configurações e Roteador IA](public/screenshots/offline_drive_restore_desktop.png) |

---

## Principais Funcionalidades

### 1. Banco de Questões & Captura Inteligente
- **Cadastro rápido com OCR Duplo**:
  - **OCR Offline (Tesseract.js)** diretamente no navegador, sem internet.
  - **OCR IA Vision** para extração estruturada de enunciado, alternativas A–E e gabarito.
  - **Câmera Smart Lens** e colagem direta via `Ctrl+V`.
- **Mídia Clínica Otimizada**: recorte interativo de figuras (ECG, radiografias, lâminas) direto do print, compressão multipassagem em **WebP** (*Equilibrada ~105 KB* ou *Alta Definição ~215 KB*) e suporte a URL externa com fonte opcional.
- **Assistente IA no Cadastro**: preenche apenas campos vazios (resumo, dica, explicações e tags) sem sobrescrever o que você digitou.
- **39 Tags Oficiais do USMLE**: catálogo sincronizável com todas as Disciplinas e Sistemas Orgânicos oficiais, compartilhado entre Questões, Flashcards, Notas e Analytics.

### 2. Simulados em Blocos & Tutor IA Multimodal
- **Modo Tutor & Modo Cronometrado**: filtros por Step, Pastas de Similaridade, Tags, status (Inéditas, Erradas, Marcadas) e motivos do **Diário de Erros**.
- **Ferramentas de Prova**: riscar distratores A–E (botão direito / toque longo), tabela de Valores Laboratoriais (*Labs*), cronômetro e modo Sem Spoiler.
- **Tradução Bilíngue com Cache Local**: traduza vinhetas e opções (EN ↔ PT-BR / ES) uma única vez e edite termos médicos offline no SQLite.
- **Tutor IA Multimodal**: lê enunciado, alternativas, explicações e imagens clínicas; permite converter trechos ou toda a conversa em **Flashcard** ou **Nota de Estudo** em 1 clique.

### 3. Notas de Estudo, Pastas & Anexos com IA
- **Pastas Diretas em Notas**: crie, edite, colorize e filtre Pastas de Similaridade (`Manual`, `Qualquer Tag` ou `Todas as Tags`) diretamente na tela de Notas, sincronizadas com Blocos e Banco.
- **Editor Markdown Estilo StackEdit**: modos Editar / Dividido / Prévia, templates reutilizáveis, código de referência automático `#NOTEAAAAMMDDHHMM` (sem poluir o catálogo de tags) e **Arquivamento** individual ou em lote.
- **Anexos Inteligentes & Sinopse por IA**: anexe imagens, links, vídeos e gravações de áudio off-line; gere título, sinopse clínica, OCR e tags automaticamente escolhendo entre **Inglês (padrão USMLE)** ou seu **Idioma de Tradução** (padrão em Configurações + alternância rápida no editor).
- **Layouts & Áudio**: escolha o layout visual dos anexos (*Lista*, *Grade* ou *Lateral Dividida*), transcreva gravações de voz e ouça resumos com **Text-to-Speech (TTS)** de velocidade ajustável.

### 4. Flashcards FSRS & Exportações Profissionais
- **Repetição Espaçada FSRS (`ts-fsrs`)**: suporte a cards padrão, **Cloze** (`{{c1::termo}}`), imagens WebP e regras de liberação vinculadas à resolução da questão.
- **Intercâmbio Anki & Impressão**: importe/exporte decks nativos `.apkg` com mídias e gere folhas **PDF recortáveis** com grade customizável (`linhas × colunas`).
- **Exportador Completo**: pré-visualização ao vivo de PDF por nota, Cadernos de Prova (1 ou 2 colunas com gabarito), **Apostilas PDF**, **E-books `.epub`**, Blog HTML e pacote `.zip` de Markdown.

### 5. Produtividade, Check-In & Analytics
- **Navegação com Botão Voltar (`Alt + ←`)**: salte de uma nota para uma questão ou flashcard referenciado e volte ao ponto exato de origem em 1 clique.
- **Views de Coleção & Autosave**: modos *Lista*, *Cards*, *Grade*, *Tabela* e *Kanban*, Vistas Salvas, ações em lote e **Rascunhos com Autosave**.
- **Check-In de Estudo (Botão, QR Code & NFC)**: cronômetro no cabeçalho, estações de estudo com cartões QR imprimíveis, leitura por câmera e gravação/leitura **Web NFC**.
- **Analytics por Período**: filtros `24h`, `7d`, `30d`, `6m`, `1a` e intervalo livre cruzando acurácia, ritmo por questão e horas líquidas de estudo.

### 6. Roteador de IA Multi-Provedor, Fuso Horário & Sincronização
- **Roteador Multi-Provedor no Servidor**: suporte a **Google Gemini**, **OpenAI** e **Anthropic Claude** com **Fallback Automático** e ordem de prioridade configurável.
- **Segurança por Design**: chaves de API ficam exclusivamente no servidor via variáveis de ambiente — nunca no navegador, `localStorage` ou Google Drive. Apenas preferências não-secretas (provedor, ordem de fallback, idioma e fuso horário) sincronizam.
- **Offline-First & Google Drive**: Auto-Sync com detecção/resolução de conflitos (*Manter Local*, *Usar Nuvem* ou *Mesclar*), **Restore Points** independentes em 4 domínios (*Questões*, *Flashcards*, *Notas*, *Configurações*) e exportação portátil `.sqlite` / `.json`.
- **Central de Ajuda Completa**: *Quick Start* com capturas reais (Desktop, Tablet e Mobile), Guias Visuais interativos, **Documentação Completa pesquisável** (PT-BR / EN / ES) e atalhos.

---

## Stack Tecnológica

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion
- **Banco Local**: `sql.js` (SQLite compilado em WebAssembly) + persistência em IndexedDB
- **Backend / Roteador IA**: Node.js + Express (`server.ts`, `server/aiRouter.ts`)
- **IA & Mídia**: `@google/genai`, OpenAI REST API, Anthropic Messages API, `tesseract.js` (OCR offline)
- **Estudo & Exportação**: `ts-fsrs`, `jspdf`, `jszip`, `qrcode`, `jsqr`
- **Autenticação & Nuvem**: Firebase Auth + Google Drive API (OAuth client-side)
- **PWA**: `vite-plugin-pwa`

---

## Como Executar Localmente

### Pré-requisitos
- Node.js 20+
- npm ou Bun

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie o arquivo de exemplo e preencha no mínimo uma chave de provedor de IA:

```bash
cp .env.example .env
```

```env
# Provedor principal (recomendado)
GEMINI_API_KEY="sua-chave-gemini"

# Provedores opcionais para seleção direta ou fallback automático no servidor
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""

# URL pública da aplicação
APP_URL="http://localhost:3000"
```

> **Nota de segurança:** nunca versione o arquivo `.env` nem insira chaves de API no código do cliente. Todas as chamadas aos provedores passam pelo roteador server-side (`/api/*`).

### 3. Rodar em desenvolvimento
```bash
npm run dev
```
A aplicação estará disponível em `http://localhost:3000`.

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor Express + Vite em desenvolvimento na porta `3000` |
| `npm run build` | Gera o bundle de produção do frontend em `dist/` |
| `npm run start` | Executa o servidor de produção (`tsx server.ts`) |
| `npm run lint` | Verifica tipagem TypeScript sem emitir arquivos (`tsc --noEmit`) |
| `npm run clean` | Remove artefatos de build (`dist/` e `server.js`) |

---

## Estrutura do Projeto

```text
├── server.ts                  # Servidor Express, rotas /api/* e middleware Vite
├── server/
│   └── aiRouter.ts            # Roteador multi-provedor (Gemini, OpenAI, Claude + fallback)
├── public/
│   └── screenshots/           # Capturas reais (Desktop, Tablet e Mobile) usadas na Ajuda
├── src/
│   ├── App.tsx                # Shell principal, histórico de navegação (Voltar) e estado
│   ├── components/            # Views (Banco, Cadastro, Blocos, Simulador, Cards, Notas, Analytics, Ajustes, Ajuda)
│   ├── data/                  # Catálogo de Guias Visuais, Documentação Completa e Tags USMLE
│   ├── db/                    # SQLite WASM (sqlite.ts) e recursos estendidos (extendedDb.ts)
│   ├── i18n/                  # Traduções completas da interface (EN, PT-BR, ES)
│   ├── services/              # Auth Google, Auto-Sync e Google Drive
│   ├── types/                 # Tipagens de domínio (qbank.ts)
│   └── utils/                 # OCR, compressão WebP, FSRS, PDF/EPUB/APKG, fuso horário e áudio
└── .env.example               # Modelo de variáveis de ambiente
```

---

## Licença

Este projeto está licenciado sob a licença **MIT** — consulte o arquivo [LICENSE](LICENSE) para mais detalhes.
