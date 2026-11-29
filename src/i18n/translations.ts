import type { UILanguage } from "../types/qbank";

export interface UIStrings {
  nav: {
    bank: string;
    blocks: string;
    activeBlock: string;
    flashcards: string;
    notes: string;
    analytics: string;
    settings: string;
    newQuestion: string;
    newQuestionShort: string;
    more: string;
    resumeActiveBlock: string;
    back: string;
    backTo: string;
  };
  auth: {
    gateTitle: string;
    gateSubtitle: string;
    googleBenefits: string;
    anonBenefits: string;
    signInGoogle: string;
    continueAnonymous: string;
    connectedAs: string;
    anonymousBadge: string;
    signOut: string;
    switchGoogle: string;
    aiLockedTitle: string;
    aiLockedDesc: string;
    keepSignedIn: string;
    keepSignedInHint: string;
    sessionPersistedDriveHint: string;
    authorizeDrive: string;
  };
  bank: {
    title: string;
    subtitleCount: string;
    wrongLastAttempt: string;
    lightTheme: string;
    darkTheme: string;
    exportSqlite: string;
    importSqlite: string;
    resetDemo: string;
    confirm: string;
    yes: string;
    no: string;
    searchPlaceholder: string;
    allSteps: string;
    allTags: string;
    statusAll: string;
    statusIncorrect: string;
    statusFlagged: string;
    statusUnseen: string;
    showSummaries: string;
    hideSummaries: string;
    emptyTitle: string;
    study: string;
    edit: string;
    lastCorrect: string;
    lastWrong: string;
    unsolved: string;
    hintsUsedLabel: string;
    share: string;
    reviewedBy: string;
  };
  register: {
    back: string;
    editTitle: string;
    newTitle: string;
    subtitle: string;
    tabScreenshot: string;
    tabLink: string;
    tabManual: string;
    tabAiGenerate: string;
    ocrTitle: string;
    ocrDesc: string;
    dropHint: string;
    smartCameraBtn: string;
    lensScanBtn: string;
    aiGenTitle: string;
    aiGenDesc: string;
    aiGenPromptPlaceholder: string;
    aiGenAttachHint: string;
    aiGenBtn: string;
    aiGenReviewNotice: string;
    stepLabel: string;
    titleLabel: string;
    summaryLabel: string;
    sourceLabel: string;
    stemEnLabel: string;
    labsLabel: string;
    translatedLabel: string;
    hintLabel: string;
    hintPlaceholder: string;
    optionsLabel: string;
    tagsLabel: string;
    addTag: string;
    explanationLabel: string;
    notesLabel: string;
    errorReasonLabel: string;
    flagLabel: string;
    cancel: string;
    saveDeletePrint: string;
    saveSqlite: string;
    aiAssistTitle: string;
    aiFillAll: string;
    aiSuggestTags: string;
    aiGenerateSummary: string;
    aiGenerateHint: string;
    aiSuggestAnswer: string;
    aiGenerateExplanation: string;
    aiAllFilledNotice: string;
    aiCompletedPrefix: string;
    answerNotConfirmedHint: string;
    rawOcrLabel: string;
    rawOcrHint: string;
    rawOcrDiscard: string;
    rawOcrExtractBtn: string;
    rawOcrLocalParse: string;
    rawOcrExtractedPrefix: string;
    cropOcrBtn: string;
    cropOcrDragHint: string;
    cropOcrAttachedMsg: string;
    copyCropBtn: string;
    discardPrintBtn: string;
    aiVisionOcrBtn: string;
    aiVisionOcrRunning: string;
    offlineOcrBtn: string;
  };
  blocks: {
    title: string;
    subtitle: string;
    modeLabel: string;
    tutorMode: string;
    timedMode: string;
    tutorDesc: string;
    timedDesc: string;
    blockNameLabel: string;
    stepLabel: string;
    statusLabel: string;
    tagsFilterLabel: string;
    clearTags: string;
    errorFilterLabel: string;
    countLabel: string;
    matchedCount: string;
    shuffleLabel: string;
    startBlock: string;
    historyTitle: string;
    historySubtitle: string;
    noBlocks: string;
    resume: string;
    review: string;
    builderTab: string;
    historyTab: string;
  };
  simulator: {
    exitPause: string;
    mark: string;
    marked: string;
    labValues: string;
    spoilerFree: string;
    finishBlock: string;
    translateBtn: string;
    originalEnBtn: string;
    listen: string;
    stopAudio: string;
    hintBtn: string;
    hintUsedBadge: string;
    noHintSaved: string;
    generateHintAi: string;
    previous: string;
    next: string;
    confirmAnswer: string;
    explanationTitle: string;
    correctBanner: string;
    officialAnswerPrefix: string;
    notesLabel: string;
    errorReasonLabel: string;
    saveNote: string;
    savedToast: string;
    tutorTitle: string;
    tutorSubtitle: string;
    timedLockTitle: string;
    timedLockDesc: string;
    askPlaceholder: string;
    recordingPlaceholder: string;
    createFlashcard: string;
    translateSelection: string;
    askGemini: string;
    editTranslation: string;
    saveTranslation: string;
    regenerateTranslation: string;
    cachedLocalBadge: string;
    reviewSectionTitle: string;
    ratingLabel: string;
    reviewerLabel: string;
    reviewCommentLabel: string;
    saveReview: string;
    shareQuestion: string;
    shareNote: string;
    startRevisionSession: string;
    giveFeedback: string;
    tooEasy: string;
    aboutRight: string;
    tooDifficult: string;
    studyNotesBtn: string;
    studyNotesTitle: string;
    insertTemplate: string;
    generateNoteAi: string;
    exportNoteMd: string;
    saveToNotesLibrary: string;
    optionExplanationFallback: string;
    copyConversation: string;
    saveConversationNote: string;
    saveExcerptNote: string;
    copiedChatToast: string;
    savedToNotesToast: string;
  };
  notesView: {
    title: string;
    subtitle: string;
    newNote: string;
    exportAllMd: string;
    exportAllJson: string;
    exportBookletBtn: string;
    searchPlaceholder: string;
    emptyTitle: string;
    fromQuestion: string;
    standalone: string;
    saveNote: string;
    deleteNote: string;
    formattedView: string;
    rawView: string;
    templatesBtn: string;
    manageTemplates: string;
    referenceCodeLabel: string;
    patternBtn: string;
    generateRefBtn: string;
    allTags: string;
    customTagsLabel: string;
    addTagPlaceholder: string;
    recoverDraftTitle: string;
    restoreDraftBtn: string;
    discardDraftBtn: string;
    recordVoiceBtn: string;
    stopRecordingBtn: string;
    transcribeVoiceBtn: string;
    transcribingVoice: string;
    voiceClipsLabel: string;
    setCoverBtn: string;
    coverBadge: string;
    addImageBtn: string;
    ttsSpeedLabel: string;
    archiveFilterActive: string;
    archiveFilterArchived: string;
    archiveFilterAll: string;
    archiveBtn: string;
    unarchiveBtn: string;
    archivedBadge: string;
    bulkArchiveBtn: string;
    bulkUnarchiveBtn: string;
    createdAtLabel: string;
    locationLabel: string;
    locationPlaceholder: string;
    detectLocationBtn: string;
    detectingLocation: string;
    attachmentLayoutLabel: string;
    layoutBelow: string;
    layoutGrid: string;
    layoutListRight: string;
    layoutListLeft: string;
    offlineOcrBtn: string;
    aiHandwritingOcrBtn: string;
    aiAnalyzeAttachmentBtn: string;
    analyzingAttachment: string;
    uploadMultipleImagesBtn: string;
    pdfPreviewBtn: string;
    noNotesArchived: string;
  };
  flashcards: {
    title: string;
    dueNow: string;
    totalInDeck: string;
    reviewTab: string;
    browseTab: string;
    allDecks: string;
    manageDecks: string;
    newDeckPlaceholder: string;
    createDeck: string;
    exportApkg: string;
    exportCsv: string;
    exportJson: string;
    printCardsBtn: string;
    importCards: string;
    newCard: string;
    showAnswer: string;
    viewOriginalQuestion: string;
    again: string;
    hard: string;
    good: string;
    easy: string;
    allCaughtUpTitle: string;
    allCaughtUpDesc: string;
  };
  analytics: {
    title: string;
    subtitle: string;
    questionsInBank: string;
    attemptsRecorded: string;
    overallAccuracy: string;
    completedBlocks: string;
    dueFlashcards: string;
    hintsUsed: string;
    trendTitle: string;
    trendSubtitle: string;
    errorJournalTitle: string;
    errorJournalSubtitle: string;
    byTagTitle: string;
    byTagSubtitle: string;
    periodSectionTitle: string;
    periodSectionSubtitle: string;
    period24h: string;
    period7d: string;
    period30d: string;
    period6m: string;
    period1y: string;
    periodAll: string;
    periodCustom: string;
    fromDate: string;
    toDate: string;
    periodSolved: string;
    periodTotalTime: string;
    periodAvgTime: string;
    periodAccuracy: string;
  };
  settings: {
    title: string;
    subtitle: string;
    langSection: string;
    uiLangLabel: string;
    targetLangLabel: string;
    promptsSection: string;
    addPrompt: string;
    promptTitleLabel: string;
    promptTextLabel: string;
    promptModeLabel: string;
    savePrompt: string;
    colabSection: string;
    colabDesc: string;
    exportBundle: string;
    importBundle: string;
    copyPromptPack: string;
    driveSection: string;
    driveSyncNow: string;
    driveRestoreConfig: string;
    driveRestoreDb: string;
    restorePointsTitle: string;
    restorePointsSubtitle: string;
    createLocalSnapshot: string;
    createDriveSnapshot: string;
    domainQuestions: string;
    domainFlashcards: string;
    domainNotes: string;
    domainConfig: string;
    restoreSelected: string;
    localSnapshotsTab: string;
    driveSnapshotsTab: string;
    snapshotLabelPlaceholder: string;
    selectAll: string;
    deleteSelected: string;
    clearAutoSnapshots: string;
    clearAllSnapshots: string;
    triggerManual: string;
    triggerAuto: string;
    triggerPreRestore: string;
    autoSyncTitle: string;
    autoSyncSubtitle: string;
    autoSyncEnable: string;
    autoSyncTimestampToggle: string;
    autoSyncTimestampHint: string;
    autoSyncNowBtn: string;
    autoSyncLastSynced: string;
    autoSyncNever: string;
    autoSyncPending: string;
    autoSyncConflictTitle: string;
    autoSyncKeepLocal: string;
    autoSyncUseCloud: string;
    autoSyncMergeBoth: string;
    driveAuthExplanation: string;
    driveTokenActive: string;
    driveTokenExpired: string;
    timezoneSectionTitle: string;
    timezoneSectionDesc: string;
    deviceTimezoneLabel: string;
    activeTimezoneLabel: string;
    syncFromDeviceBtn: string;
    defaultAttachmentLayoutLabel: string;
    refCodePreviewLabel: string;
    detectCurrentLocationBtn: string;
    aiRouterSectionTitle: string;
    aiRouterSectionDesc: string;
    aiProviderLabel: string;
    aiProviderAuto: string;
    aiAutoFallbackLabel: string;
    aiAutoFallbackHint: string;
    aiFallbackOrderLabel: string;
    aiServerStatusReady: string;
    aiServerStatusMissing: string;
    aiSecretsHint: string;
    aiRefreshStatusBtn: string;
    aiAttachmentLangLabel: string;
    aiAttachmentLangEn: string;
    aiAttachmentLangTarget: string;
    aiAttachmentLangHint: string;
  };
  pdfExport: {
    modalTitle: string;
    modalSubtitle: string;
    exportBtn: string;
    exportBtnShort: string;
    downloadPdf: string;
    generatingPdf: string;
    printSheet: string;
    close: string;
    layoutSection: string;
    columnsLabel: string;
    oneColumn: string;
    twoColumns: string;
    paperSizeLabel: string;
    languageLabel: string;
    langOriginal: string;
    langTarget: string;
    langBilingual: string;
    letterheadSection: string;
    includeLetterhead: string;
    customSubtitleLabel: string;
    customSubtitlePlaceholder: string;
    showSummaryStats: string;
    answerKeySection: string;
    answerKeyNone: string;
    answerKeyEnd: string;
    answerKeyInline: string;
    includeUserSelections: string;
    contentSectionsLabel: string;
    includeLabs: string;
    includeImages: string;
    includeHints: string;
    includeOfficialExp: string;
    includeOptionExp: string;
    includeNotes: string;
    includeReviews: string;
    livePreviewTitle: string;
    previewShowingSubset: string;
    timedModeNotice: string;
    answerKeyTitle: string;
    letterheadTagline: string;
    generatedLocally: string;
    scoreLabel: string;
    modeLabel: string;
    questionsCountLabel: string;
    dateLabel: string;
    reviewerHeaderLabel: string;
    labsBoxTitle: string;
    hintBoxTitle: string;
    correctChoiceLabel: string;
    yourChoiceLabel: string;
    officialExpTitle: string;
    optionExpTitle: string;
    notesBoxTitle: string;
    reviewBoxTitle: string;
  };
  media: {
    sectionTitle: string;
    localTab: string;
    urlTab: string;
    uploadBtn: string;
    cameraBtn: string;
    pasteBtn: string;
    pasteClipboardHint: string;
    presetBalanced: string;
    presetHighDetail: string;
    cropBtn: string;
    cropHint: string;
    removeImage: string;
    downloadToDbBtn: string;
    downloadingToDb: string;
    urlPlaceholder: string;
    citationLabel: string;
    citationPlaceholder: string;
    sourcePrefix: string;
    savedInDbBadge: string;
    externalUrlBadge: string;
    offlineUrlFallback: string;
    openOriginalLink: string;
    zoomImage: string;
    compressionStatsPrefix: string;
    corsDownloadError: string;
    clipboardNoImage: string;
    copyImageBtn: string;
    copiedImageToast: string;
    copyTextBtn: string;
    pasteTextBtn: string;
    copiedTextToast: string;
    pasteBoxPlaceholder: string;
    clipboardMobileFallbackHint?: string;
  };
  help: {
    navButton: string;
    mobileNavItem: string;
    drawerTitle: string;
    drawerSubtitle: string;
    searchPlaceholder: string;
    experienceLabel: string;
    expBeginner: string;
    expIntermediate: string;
    expAdvanced: string;
    restoreTipsBtn: string;
    tabQuickStart: string;
    tabGuides: string;
    tabDocs: string;
    tabShortcuts: string;
    searchMatchesLabel: string;
    allCategoriesLabel: string;
    stepsHeading: string;
    proTipsHeading: string;
    quickStartProgress: string;
    quickStartComplete: string;
    goToScreen: string;
    markDone: string;
    playSim: string;
    pauseSim: string;
    simModeLabel: string;
    annotatedModeLabel: string;
    tipDismissScreen: string;
    tipOpenGuide: string;
    tipSwitchAdvanced: string;
    tipsRestoredToast: string;
    noSearchMatches: string;
    deviceFormatLabel: string;
    deviceAuto: string;
    deviceMobile: string;
    deviceTablet: string;
    deviceDesktop: string;
    detectedDeviceHint: string;
    realCaptureBadge: string;
    replicaFallbackBadge: string;
  };
  tagsManager: {
    openBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    createLabel: string;
    namePlaceholder: string;
    categoryLabel: string;
    catSystem: string;
    catDiscipline: string;
    catCustom: string;
    saveBtn: string;
    editBtn: string;
    deleteBtn: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    usageLabel: string;
    emptyLabel: string;
    filterByTag: string;
    assignTagsLabel: string;
    allTagsFilter: string;
    searchPlaceholder: string;
    syncOfficialBtn: string;
    syncOfficialDesc: string;
    syncOfficialSuccess: string;
    groupSubjects: string;
    groupSystems: string;
    groupCustom: string;
  };
  checkin: {
    navBtn: string;
    navCheckOut: string;
    modalTitle: string;
    modalSubtitle: string;
    activeBadge: string;
    idleBadge: string;
    checkInBtn: string;
    checkOutBtn: string;
    elapsedLabel: string;
    stationLabel: string;
    activityLabel: string;
    notesPlaceholder: string;
    tabOverview: string;
    tabQr: string;
    tabNfc: string;
    tabHistory: string;
    stationsTitle: string;
    addStationBtn: string;
    stationCodePlaceholder: string;
    stationLabelPlaceholder: string;
    qrGenTitle: string;
    qrScanTitle: string;
    qrStartCamera: string;
    qrStopCamera: string;
    qrUploadImage: string;
    qrDownloadCard: string;
    qrPrintCard: string;
    qrCopyLink: string;
    qrUrlLabel: string;
    nfcTitle: string;
    nfcSupported: string;
    nfcUnsupported: string;
    nfcReadBtn: string;
    nfcStopReadBtn: string;
    nfcWriteBtn: string;
    nfcStatusListening: string;
    nfcStatusWritten: string;
    historyTitle: string;
    noSessions: string;
    methodButton: string;
    methodQr: string;
    methodNfc: string;
    methodUrl: string;
    analyticsTitle: string;
    analyticsSubtitle: string;
    totalSessionsLabel: string;
    checkinHoursLabel: string;
    byMethodLabel: string;
  };
  flashcardPrint: {
    modalTitle: string;
    modalSubtitle: string;
    scopeLabel: string;
    scopeAllFiltered: string;
    scopeDueOnly: string;
    layoutModeLabel: string;
    modeDuplex: string;
    modeDuplexDesc: string;
    modeFoldable: string;
    modeFoldableDesc: string;
    modeSheet: string;
    modeSheetDesc: string;
    gridLabel: string;
    grid2x4: string;
    grid2x3: string;
    grid1x3: string;
    grid3x4: string;
    grid3x5: string;
    grid4x5: string;
    gridCustom: string;
    customColsLabel: string;
    customRowsLabel: string;
    paperSizeLabel: string;
    optionsLabel: string;
    includeImages: string;
    includeCitations: string;
    revealCloze: string;
    includeCutMarks: string;
    includeHeader: string;
    frontLabel: string;
    backLabel: string;
    foldLineHint: string;
    downloadPdf: string;
    generating: string;
    printBtn: string;
    previewTitle: string;
    previewHint: string;
    apkgImageSummary: string;
  };
  notesBooklet: {
    modalTitle: string;
    modalSubtitle: string;
    bookTitleLabel: string;
    authorLabel: string;
    scopeLabel: string;
    scopeAll: string;
    scopeStandalone: string;
    scopeQuestion: string;
    stepFilterLabel: string;
    sortByLabel: string;
    sortStep: string;
    sortTitle: string;
    sortRecent: string;
    paperSizeLabel: string;
    optionsLabel: string;
    includeCover: string;
    includeToc: string;
    includeImages: string;
    includeCitations: string;
    includeLinkedContext: string;
    chaptersLabel: string;
    tocHeading: string;
    compiledLocallyLabel: string;
    downloadPdf: string;
    downloadEpub: string;
    generatingPdf: string;
    generatingEpub: string;
    printBtn: string;
    previewTitle: string;
    emptyWarning: string;
    filterTagsLabel: string;
    allTagsOption: string;
    chaptersSelectionLabel: string;
    selectAllChapters: string;
    downloadBlogHtml: string;
    generatingBlog: string;
  };
  notes: {
    attachmentsSectionTitle: string;
    markdownGuideModal: {
      title: string;
      subtitle: string;
      groupEmphasis: string;
      boldLabel: string;
      italicLabel: string;
      underlineLabel: string;
      strikeLabel: string;
      inlineCodeLabel: string;
      groupStructure: string;
      h1Label: string;
      h2Label: string;
      bulletLabel: string;
      numberedLabel: string;
      checklistLabel: string;
      quoteLabel: string;
      groupTablesLinks: string;
      tableLabel: string;
      linkLabel: string;
      crossRefLabel: string;
      insertBtn: string;
    };
    mdImportBtn: string;
    mdImportTitle: string;
    mdImportSubtitle: string;
    mdImportDropHint: string;
    mdImportFolderLabel: string;
    mdImportCollisionLabel: string;
    mdImportCollisionCreate: string;
    mdImportCollisionUpdate: string;
    mdImportConfirmBtn: string;
    mdExportMdBtn: string;
    mdExportZipBtn: string;
    richPdfBtn: string;
    underlineBtn: string;
    guideBtn: string;
    attachmentsAddVideoBtn: string;
    attachmentsAddDocBtn: string;
    attachmentUrlPlaceholder: string;
    attachmentTitlePlaceholder: string;
    attachmentDescPlaceholder: string;
    attachmentSourcePlaceholder: string;
    attachmentCommentsPlaceholder: string;
    attachmentTimestampPlaceholder: string;
    attachmentSaveBtn: string;
    watchEmbedBtn: string;
    openExternalBtn: string;
    backlinksTitle: string;
    linkEntityBtn: string;
    linkSearchPlaceholder: string;
    pdfPreviewTitle: string;
    pdfPreviewSubtitle: string;
    includeAttachmentMeta: string;
    includeAudioTranscripts: string;
    includeTimestampsLocation: string;
    includeImagesOption: string;
    includeCitationsOption: string;
    includeLinkedContextOption: string;
    downloadPdfBtn: string;
    printPdfBtn: string;
  };
  drafts: {
    navBtn: string;
    autosaveDisabledBadge: string;
    statusEditing: string;
    statusSaving: string;
    statusSaved: string;
    drawerTitle: string;
    drawerSubtitle: string;
    tabActive: string;
    tabArchived: string;
    filterAllTypes: string;
    typeQuestion: string;
    typeNote: string;
    typeFlashcard: string;
    typeComment: string;
    emptyState: string;
    untitledDraft: string;
    resumeBtn: string;
    archiveBtn: string;
    unarchiveBtn: string;
    deleteBtn: string;
    settingsSectionTitle: string;
    settingsToggle: string;
    settingsToggleHint: string;
    purgeArchivedBtn: string;
    activeCountLabel: string;
  };
  collectionViews: {
    viewModeLabel: string;
    modeList: string;
    modeCards: string;
    modeGrid: string;
    modeTableResponsive: string;
    modeTableCompact: string;
    groupByLabel: string;
    expandAllBtn: string;
    collapseAllBtn: string;
    sortByLabel: string;
    columnsBtn: string;
    savedViewsBtn: string;
    noSavedViews: string;
    saveViewPlaceholder: string;
    saveViewBtn: string;
    selectBtn: string;
    selectedCountLabel: string;
    selectAllBtn: string;
    clearSelectionBtn: string;
    pinBtn: string;
    unpinBtn: string;
    groupNone: string;
    noGroupLabel: string;
    bulkAssignTag: string;
    bulkAssignFolder: string;
    bulkDelete: string;
    bulkMoveDeck: string;
    bulkUnlock: string;
    bulkExport: string;
    bulkBuildBlock: string;
    groupActionBlock: string;
    groupActionReview: string;
    groupActionExport: string;
    sortUpdated: string;
    sortCreated: string;
    sortTitle: string;
    sortStep: string;
    sortDue: string;
    sortRating: string;
  };
  planner: {
    navTitle: string;
    subtitle: string;
    foldersTitle: string;
    foldersSubtitle: string;
    newFolderBtn: string;
    seedPresetsBtn: string;
    folderNamePlaceholder: string;
    folderDescPlaceholder: string;
    folderScopeAll: string;
    folderScopeQuestions: string;
    folderScopeNotes: string;
    folderMatchAny: string;
    folderMatchAll: string;
    folderPhaseLabel: string;
    phase1Label: string;
    phase2Label: string;
    phase3Label: string;
    saveFolderBtn: string;
    allFoldersChip: string;
    buildBlockFromFolder: string;
    checkinStationTitle: string;
    goalCountLabel: string;
    activeFolderLabel: string;
  };
  flashcardRules: {
    releaseModeLabel: string;
    immediate: string;
    on_solve_all: string;
    on_solve_limit: string;
    on_incorrect: string;
    by_option: string;
    limitLabel: string;
    optionsTriggerLabel: string;
    lockedBadge: string;
    availableFilter: string;
    lockedFilter: string;
    allFilter: string;
    unlockNowBtn: string;
    unlockedToastPrefix: string;
    defaultSettingLabel: string;
  };
}

const EN: UIStrings = {
  nav: {
    bank: "QBank",
    blocks: "Blocks",
    activeBlock: "Active Block",
    flashcards: "Flashcards",
    notes: "Study Notes",
    analytics: "Analytics",
    settings: "Settings & Sync",
    newQuestion: "+ New Question",
    newQuestionShort: "+ New",
    more: "More",
    resumeActiveBlock: "Resume Active Block",
    back: "Back",
    backTo: "Back to",
  },
  auth: {
    gateTitle: "Welcome to USLME-Colab-Q-bank",
    gateSubtitle:
      "Choose how you want to study today. Your question bank always stays local-first in SQLite WASM on your device.",
    googleBenefits:
      "Sign in with Google to unlock Gemini AI Tutor, real-time bilingual translation, voice transcription, and Google Drive cloud sync.",
    anonBenefits:
      "Use Anonymous Mode completely offline without signing in: full SQLite QBank, offline screenshot OCR, hints, FSRS flashcards, and file import/export for GitHub or WhatsApp sharing.",
    signInGoogle: "Sign in with Google",
    continueAnonymous: "Continue in Anonymous Mode",
    connectedAs: "Connected",
    anonymousBadge: "Anonymous Mode",
    signOut: "Sign out",
    switchGoogle: "Connect Google",
    aiLockedTitle: "Google Sign-In Required for AI Features",
    aiLockedDesc:
      "You are currently in Anonymous Mode. Connect your Google account to unlock Gemini AI Tutor, real-time translation, and Google Drive sync without exposing any API key.",
    keepSignedIn: "Keep Google session signed in on this device",
    keepSignedInHint: "Stays connected across app restarts so AI Tutor and translation remain ready.",
    sessionPersistedDriveHint: "Google session active for AI. Authorize Google Drive in 1 click to list or sync backups in this tab.",
    authorizeDrive: "Authorize Google Drive",
  },
  bank: {
    title: "USMLE Question Bank",
    subtitleCount: "questions stored locally in SQLite WASM",
    wrongLastAttempt: "missed on last attempt",
    lightTheme: "Light Theme",
    darkTheme: "Dark Theme",
    exportSqlite: "Export .sqlite",
    importSqlite: "Import .sqlite",
    resetDemo: "Reset Demo",
    confirm: "Confirm?",
    yes: "Yes",
    no: "No",
    searchPlaceholder: "Search vignette, medical term, tag, or note...",
    allSteps: "All",
    allTags: "All Tags",
    statusAll: "Status: All",
    statusIncorrect: "Incorrect Only",
    statusFlagged: "Flagged Only",
    statusUnseen: "Unseen",
    showSummaries: "Show Summaries",
    hideSummaries: "Hide Summaries",
    emptyTitle: "No questions match the selected filters.",
    study: "Study",
    edit: "Edit",
    lastCorrect: "Last: Correct",
    lastWrong: "Last: Incorrect",
    unsolved: "Not answered yet",
    hintsUsedLabel: "hints used",
    share: "Share",
    reviewedBy: "Reviewed by",
  },
  register: {
    back: "Back",
    editTitle: "Edit Question",
    newTitle: "Add New Question",
    subtitle: "Spoiler-free automatic title · Local SQLite WASM storage",
    tabScreenshot: "Screenshot (Offline OCR)",
    tabLink: "From URL",
    tabManual: "Manual Entry",
    tabAiGenerate: "AI Generator",
    ocrTitle: "On-Device Offline Transcription",
    ocrDesc: "Paste (Ctrl+V), upload screenshot, or open Smart Camera with Lens Visual Scan.",
    dropHint: "Paste screenshot (Ctrl+V) or click to browse",
    smartCameraBtn: "Smart Camera (Lens / Live Text)",
    lensScanBtn: "Visual Scan (Lens)",
    aiGenTitle: "Generate Full Question with Gemini AI",
    aiGenDesc: "Enter a clinical prompt or attach images, camera scans, or documents (PDF, TXT, MD, DOCX). All fields, choices A–E, and explanations will be populated for your review.",
    aiGenPromptPlaceholder: "Ex: Create a Step 1 vignette on acute intermittent porphyria with abdominal pain, neuropsychiatric symptoms, and dark urine...",
    aiGenAttachHint: "Attach images, PDFs, or text documents (or paste Ctrl+V)",
    aiGenBtn: "Generate Full Question Draft",
    aiGenReviewNotice: "Draft generated with AI assistance — review all fields, answer key, and per-option explanations before saving.",
    stepLabel: "Exam / Step",
    titleLabel: "Title (spoiler-free format for blocks)",
    summaryLabel: "Clinical Summary (hidden in spoiler-free mode)",
    sourceLabel: "Source / Reference (optional URL)",
    stemEnLabel: "Clinical Vignette (English) *",
    labsLabel: "Lab Values / Vitals (optional)",
    translatedLabel: "Stored Translation (in your target language)",
    hintLabel: "Question Hint (optional, tracked as 'used' if revealed)",
    hintPlaceholder: "Ex: Notice the timing between NSAID initiation and ACE inhibitor use...",
    optionsLabel: "Answer Choices (select the correct option) *",
    tagsLabel: "Tags (Systems, Disciplines, or Custom)",
    addTag: "Add Tag",
    explanationLabel: "Official Explanation / Reasoning",
    notesLabel: "Personal Notes / Clinical Pearls",
    errorReasonLabel: "Error Journal Classification",
    flagLabel: "Flag question for priority review",
    cancel: "Cancel",
    saveDeletePrint: "Save Question & Delete Screenshot",
    saveSqlite: "Save to SQLite",
    aiAssistTitle: "Gemini AI Question Assistant",
    aiFillAll: "Complete Empty Fields with AI",
    aiSuggestTags: "Suggest Tags",
    aiGenerateSummary: "Generate Spoiler",
    aiGenerateHint: "Generate Hint",
    aiSuggestAnswer: "Suggest Answer",
    aiGenerateExplanation: "Generate Explanation",
    aiAllFilledNotice: "All AI-assistable fields are already filled. Use an individual button below to regenerate a specific field.",
    aiCompletedPrefix: "Completed in 1 AI call:",
    answerNotConfirmedHint: "Click A–E to confirm the answer key, or let AI suggest it when completing empty fields.",
    rawOcrLabel: "Provisional OCR Raw Text (Reference Only — Discarded on Save)",
    rawOcrHint: "All OCR text stays here first so other fields remain empty. Extract only what appears in the OCR text (plus updating the auto-title date if found); use 'Complete Empty Fields with AI' afterward for new hints, tags, or explanations.",
    rawOcrDiscard: "Discard Raw Text",
    rawOcrExtractBtn: "Pre-fill from OCR (Strict Extract)",
    rawOcrLocalParse: "Local Parse (Offline)",
    rawOcrExtractedPrefix: "Extracted strictly from OCR:",
    cropOcrBtn: "Crop Figure for Question / Clipboard",
    cropOcrDragHint: "Drag over the figure (ECG / X-Ray / Slide) inside screenshot...",
    cropOcrAttachedMsg: "Cropped image attached to question (preserved when you discard the screenshot).",
    copyCropBtn: "Copy Crop to Clipboard",
    discardPrintBtn: "Discard Screenshot",
    aiVisionOcrBtn: "AI Vision OCR (Handwriting)",
    aiVisionOcrRunning: "Scanning with AI Vision...",
    offlineOcrBtn: "Offline OCR",
  },
  blocks: {
    title: "Build Exam Block",
    subtitle: "Filter by Step, tag, status, or error reason to launch a USMLE block (1 of 40)",
    modeLabel: "Block Mode",
    tutorMode: "Tutor Mode",
    timedMode: "Timed Mode",
    tutorDesc: "Immediate grading, hints, translation, and Gemini AI Tutor unlocked per question.",
    timedDesc: "90s per question, spoiler-free, AI and translation locked until block completion.",
    blockNameLabel: "Block Name (optional)",
    stepLabel: "Exam / Step",
    statusLabel: "Question Status",
    tagsFilterLabel: "Filter by Tags (empty = all)",
    clearTags: "Clear tags",
    errorFilterLabel: "Filter by Error Reason",
    countLabel: "Question Count",
    matchedCount: "matching questions found",
    shuffleLabel: "Shuffle question order",
    startBlock: "Start Block",
    historyTitle: "Block History",
    historySubtitle: "Resume paused blocks right where you left off",
    noBlocks: "No blocks created yet.",
    resume: "Resume",
    review: "Review",
    builderTab: "Build Block",
    historyTab: "History",
  },
  simulator: {
    exitPause: "Pause / Exit",
    mark: "Flag",
    marked: "Flagged",
    labValues: "Lab Values",
    spoilerFree: "Spoiler-Free",
    finishBlock: "Finish Block",
    translateBtn: "Translate",
    originalEnBtn: "Show English",
    listen: "Listen",
    stopAudio: "Stop",
    hintBtn: "Show Hint",
    hintUsedBadge: "Hint Used",
    noHintSaved: "No manual hint saved for this question.",
    generateHintAi: "Generate Hint with Gemini",
    previous: "Previous",
    next: "Next",
    confirmAnswer: "Submit Answer",
    explanationTitle: "Explanation & Error Journal",
    correctBanner: "Correct answer!",
    officialAnswerPrefix: "Correct option:",
    notesLabel: "Your Notes (select text to create flashcard)",
    errorReasonLabel: "Error Reason",
    saveNote: "Save Note",
    savedToast: "Saved to SQLite",
    tutorTitle: "Bilingual Gemini Tutor",
    tutorSubtitle: "Speak or type · Highlight AI replies to create flashcards",
    timedLockTitle: "Timed Mode Active",
    timedLockDesc: "AI Tutor and translation are locked during timed blocks. Finish the block to review with Gemini.",
    askPlaceholder: "Ask Gemini in your preferred language or English...",
    recordingPlaceholder: "Recording bilingual audio...",
    createFlashcard: "Create Flashcard",
    translateSelection: "Translate",
    askGemini: "Ask Gemini",
    editTranslation: "Edit Translation",
    saveTranslation: "Save Edit",
    regenerateTranslation: "Regenerate",
    cachedLocalBadge: "Cached on device",
    reviewSectionTitle: "Question Review & Rating",
    ratingLabel: "Quality Rating (1–5 stars)",
    reviewerLabel: "Reviewed By",
    reviewCommentLabel: "Review Comment (included on export)",
    saveReview: "Save Review",
    shareQuestion: "Share Question",
    shareNote: "Share Note",
    startRevisionSession: "Start a revision session for this question",
    giveFeedback: "Give feedback",
    tooEasy: "Too easy",
    aboutRight: "About right",
    tooDifficult: "Too difficult",
    studyNotesBtn: "Study Notes",
    studyNotesTitle: "Study Notes (Saved locally in SQLite)",
    insertTemplate: "Insert Template",
    generateNoteAi: "Generate Note with Tutor",
    exportNoteMd: "Export .md",
    saveToNotesLibrary: "Pin to Notes Library",
    optionExplanationFallback: "No individual explanation recorded for this choice yet.",
    copyConversation: "Copy Conversation",
    saveConversationNote: "Save Conversation as Study Note",
    saveExcerptNote: "Save to Study Notes",
    copiedChatToast: "Tutor chat copied to clipboard",
    savedToNotesToast: "Saved to Study Notes",
  },
  notesView: {
    title: "Study Notes Manager",
    subtitle: "Create, edit, organize, and export high-yield USMLE study notes locally — works offline and in Anonymous Mode.",
    newNote: "New Study Note",
    exportAllMd: "Export All (.md)",
    exportAllJson: "Export Pack (.json)",
    exportBookletBtn: "Booklet / E-book / Blog",
    searchPlaceholder: "Search study notes, titles, references, questions, or tags...",
    emptyTitle: "No study notes yet. Create one here or write notes during question blocks.",
    fromQuestion: "Question Note",
    standalone: "Standalone Note",
    saveNote: "Save Note",
    deleteNote: "Delete",
    formattedView: "Formatted",
    rawView: "Raw Source",
    templatesBtn: "Templates",
    manageTemplates: "Manage Templates",
    referenceCodeLabel: "Reference Code",
    patternBtn: "Pattern",
    generateRefBtn: "Generate",
    allTags: "All Tags",
    customTagsLabel: "Custom Tags",
    addTagPlaceholder: "Add tag and press Enter...",
    recoverDraftTitle: "Unsaved study note draft found on this device",
    restoreDraftBtn: "Restore Draft",
    discardDraftBtn: "Discard",
    recordVoiceBtn: "Record Voice (Offline)",
    stopRecordingBtn: "Stop Recording",
    transcribeVoiceBtn: "Transcribe to Note (AI)",
    transcribingVoice: "Transcribing...",
    voiceClipsLabel: "Offline Voice Recordings",
    setCoverBtn: "Set Cover",
    coverBadge: "Cover",
    addImageBtn: "Add Image",
    ttsSpeedLabel: "Speed",
    archiveFilterActive: "Active",
    archiveFilterArchived: "Archived",
    archiveFilterAll: "All",
    archiveBtn: "Archive",
    unarchiveBtn: "Unarchive",
    archivedBadge: "Archived",
    bulkArchiveBtn: "Archive",
    bulkUnarchiveBtn: "Unarchive",
    createdAtLabel: "Created",
    locationLabel: "Location",
    locationPlaceholder: "City / Library / Desk (optional)...",
    detectLocationBtn: "Detect GPS",
    detectingLocation: "Locating...",
    attachmentLayoutLabel: "Attachments Layout",
    layoutBelow: "Below text",
    layoutGrid: "Grid (side by side)",
    layoutListRight: "List · Media right",
    layoutListLeft: "List · Media left",
    offlineOcrBtn: "Offline OCR",
    aiHandwritingOcrBtn: "AI Handwriting OCR",
    aiAnalyzeAttachmentBtn: "AI Synopsis",
    analyzingAttachment: "Analyzing...",
    uploadMultipleImagesBtn: "Upload Images",
    pdfPreviewBtn: "PDF Preview",
    noNotesArchived: "No archived study notes yet.",
  },
  flashcards: {
    title: "Flashcards & Spaced Repetition (FSRS)",
    dueNow: "due now",
    totalInDeck: "cards total",
    reviewTab: "Review",
    browseTab: "Browse & Manage",
    allDecks: "All Decks",
    manageDecks: "Manage Decks",
    newDeckPlaceholder: "New deck name...",
    createDeck: "Create Deck",
    exportApkg: "Anki (.apkg)",
    exportCsv: "CSV (.csv)",
    exportJson: "Pack (.json)",
    printCardsBtn: "Print / PDF Grid",
    importCards: "Import (.json/.csv)",
    newCard: "New Card",
    showAnswer: "Show Answer",
    viewOriginalQuestion: "View Original Question",
    again: "Again",
    hard: "Hard",
    good: "Good",
    easy: "Easy",
    allCaughtUpTitle: "FSRS reviews caught up!",
    allCaughtUpDesc: "You finished all due cards in this deck. Select text from questions or AI Tutor chats to build more cards.",
  },
  analytics: {
    title: "Progress & Performance Analytics",
    subtitle: "Live metrics computed directly from your local SQLite WASM tables",
    questionsInBank: "Questions in Bank",
    attemptsRecorded: "attempts recorded",
    overallAccuracy: "Overall Accuracy",
    completedBlocks: "Completed Blocks",
    dueFlashcards: "Due Flashcards",
    hintsUsed: "Hints Used",
    trendTitle: "Accuracy Across Completed Blocks",
    trendSubtitle: "Score progression over your simulated blocks",
    errorJournalTitle: "Error Journal Breakdown",
    errorJournalSubtitle: "Root causes recorded across missed questions",
    byTagTitle: "Performance by Organ System & Tag",
    byTagSubtitle: "Sorted from lowest to highest accuracy to prioritize targeted blocks",
    periodSectionTitle: "Study Volume & Pacing by Period",
    periodSectionSubtitle: "Filter solved questions, total study time, average pace per question, and accuracy across timeframes.",
    period24h: "24h",
    period7d: "7d",
    period30d: "30d",
    period6m: "6m",
    period1y: "1y",
    periodAll: "All",
    periodCustom: "Custom",
    fromDate: "From",
    toDate: "To",
    periodSolved: "Solved in Period",
    periodTotalTime: "Total Study Time",
    periodAvgTime: "Avg Time / Question",
    periodAccuracy: "Period Accuracy",
  },
  settings: {
    title: "Preferences, Prompts & Collaborative Sync",
    subtitle: "Configure your bilingual language, manage reusable AI prompts, share packs via GitHub/WhatsApp, and sync with Google Drive.",
    langSection: "Language & Bilingual Translation",
    uiLangLabel: "Interface Language (Default: English)",
    targetLangLabel: "Question Translation Target Language",
    promptsSection: "Custom AI Tutor Prompts",
    addPrompt: "Add Prompt",
    promptTitleLabel: "Button Label",
    promptTextLabel: "Prompt Instruction",
    promptModeLabel: "Tutor Mode",
    savePrompt: "Save Prompt",
    colabSection: "Collaborative Sharing (GitHub / WhatsApp / Files)",
    colabDesc: "Export or import portable JSON bundles with questions, flashcard decks, and custom prompts — works in both Google and Anonymous modes.",
    exportBundle: "Export Colab Pack (.json)",
    importBundle: "Import Colab Pack (.json)",
    copyPromptPack: "Copy Prompts JSON",
    driveSection: "Google Drive Cloud Sync",
    driveSyncNow: "Sync All to Google Drive",
    driveRestoreConfig: "Restore Config & Prompts from Drive",
    driveRestoreDb: "Restore Full SQLite DB from Drive",
    restorePointsTitle: "Independent Restore Points",
    restorePointsSubtitle: "Back up and restore Questions, Flashcards, Study Notes, or Settings & Prompts separately without overwriting your other data.",
    createLocalSnapshot: "Save Local Restore Point",
    createDriveSnapshot: "Save Restore Point to Drive",
    domainQuestions: "Questions & Tags",
    domainFlashcards: "Flashcards & Decks (FSRS)",
    domainNotes: "Study Notes",
    domainConfig: "Settings & Prompts",
    restoreSelected: "Restore...",
    localSnapshotsTab: "Device (Offline)",
    driveSnapshotsTab: "Google Drive",
    snapshotLabelPlaceholder: "Optional label (e.g., Before Step 2 import)",
    selectAll: "Select all",
    deleteSelected: "Delete selected",
    clearAutoSnapshots: "Clear auto",
    clearAllSnapshots: "Clear all",
    triggerManual: "Manual",
    triggerAuto: "Auto daily",
    triggerPreRestore: "Pre-restore",
    autoSyncTitle: "AutoSync (Continuous Cloud Mirror)",
    autoSyncSubtitle: "Automatically keeps Questions, Flashcards, Study Notes, Templates & Config identical across devices using 3-way hash conflict detection — independent from manual backups.",
    autoSyncEnable: "Enable automatic synchronization with Google Drive",
    autoSyncTimestampToggle: "Auto-resolve simultaneous conflicts by newest timestamp",
    autoSyncTimestampHint: "Off (Recommended): asks you before overwriting if two devices edited offline. On: automatically keeps the most recent save.",
    autoSyncNowBtn: "Sync Now",
    autoSyncLastSynced: "Last synced",
    autoSyncNever: "Not synced yet",
    autoSyncPending: "Offline changes queued for sync",
    autoSyncConflictTitle: "Sync Conflict Detected Between This Device & Cloud",
    autoSyncKeepLocal: "Keep This Device",
    autoSyncUseCloud: "Use Cloud (Saves Safety Backup)",
    autoSyncMergeBoth: "Smart Merge Both",
    driveAuthExplanation: "Gemini AI stays signed in across restarts via your Firebase session. Under client-side Google OAuth rules, Google Drive write access expires after ~60 min and renews in 1 click here without exposing any client secret.",
    driveTokenActive: "Drive access active",
    driveTokenExpired: "Drive token expired or not granted in this session",
    timezoneSectionTitle: "Timezone & Note Creation Locale",
    timezoneSectionDesc: "Controls note reference codes (#NOTE{YYYY}{MM}{DD}{HH}{mm}), timestamps, autosave display, and backup labels.",
    deviceTimezoneLabel: "Device detected",
    activeTimezoneLabel: "Active IANA Timezone",
    syncFromDeviceBtn: "Sync from Device",
    defaultAttachmentLayoutLabel: "Default Study Note Attachment Layout",
    refCodePreviewLabel: "Live Reference Code Preview",
    detectCurrentLocationBtn: "Test GPS Location",
    aiRouterSectionTitle: "AI Provider & Automatic Fallback",
    aiRouterSectionDesc: "Select your preferred AI engine. API keys stay strictly on the server via Settings > Secrets; only your provider choice syncs with Google Drive.",
    aiProviderLabel: "Primary AI Provider",
    aiProviderAuto: "Auto (First Configured in Priority Order)",
    aiAutoFallbackLabel: "Automatic fallback if primary provider is unavailable or rate-limited",
    aiAutoFallbackHint: "If Gemini, OpenAI, or Claude returns a quota, auth, or network error, the server seamlessly tries the next configured provider.",
    aiFallbackOrderLabel: "Fallback Priority Order",
    aiServerStatusReady: "Ready on server",
    aiServerStatusMissing: "Not configured in Settings > Secrets",
    aiSecretsHint: "Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in the platform's Settings > Secrets panel.",
    aiRefreshStatusBtn: "Refresh status",
    aiAttachmentLangLabel: "AI Attachment Synopsis & Metadata Language",
    aiAttachmentLangEn: "English (USMLE Standard)",
    aiAttachmentLangTarget: "Configured Translation Language",
    aiAttachmentLangHint: "Controls the default language used when AI pre-fills attachment Title, Source, Description, and Clinical Synopsis (can also be toggled inside the Note Editor).",
  },
  pdfExport: {
    modalTitle: "Export Block to PDF",
    modalSubtitle: "Format columns, app letterhead, answer key, explanations, and notes before exporting.",
    exportBtn: "Export PDF",
    exportBtnShort: "PDF",
    downloadPdf: "Download PDF (.pdf)",
    generatingPdf: "Generating PDF...",
    printSheet: "Print",
    close: "Close",
    layoutSection: "Page & Typography Layout",
    columnsLabel: "Columns",
    oneColumn: "1 Column",
    twoColumns: "2 Columns",
    paperSizeLabel: "Paper Size",
    languageLabel: "Content Language",
    langOriginal: "English",
    langTarget: "Translated",
    langBilingual: "Bilingual",
    letterheadSection: "App Letterhead & Header",
    includeLetterhead: "Include USLME-Colab-Q-bank letterhead",
    customSubtitleLabel: "Header Subtitle / Student Name (optional)",
    customSubtitlePlaceholder: "e.g., Cohort Study Session · Dr. Silva",
    showSummaryStats: "Show block score & date summary bar",
    answerKeySection: "Answer Key (Gabarito)",
    answerKeyNone: "None (Printable Exam)",
    answerKeyEnd: "End Grid (Sheet)",
    answerKeyInline: "Inline Below Question",
    includeUserSelections: "Include your selected answers & hit/miss marks",
    contentSectionsLabel: "Optional Content & Comments",
    includeLabs: "Lab Values / Vitals box",
    includeImages: "Clinical Images (when attached)",
    includeHints: "Question Hints",
    includeOfficialExp: "Official Explanations",
    includeOptionExp: "Per-option explanations (A–E)",
    includeNotes: "Personal Study Notes",
    includeReviews: "Quality Rating & Review Comments",
    livePreviewTitle: "Report Preview",
    previewShowingSubset: "Showing first 6 questions in preview — the exported PDF includes all",
    timedModeNotice: "Timed Mode is active: answer key, hints, and explanations are locked until you finish the block.",
    answerKeyTitle: "Answer Key & Summary",
    letterheadTagline: "Collaborative USMLE Question Bank · Local-First Study Report",
    generatedLocally: "Generated locally offline",
    scoreLabel: "Score",
    modeLabel: "Mode",
    questionsCountLabel: "Questions",
    dateLabel: "Date",
    reviewerHeaderLabel: "Prepared by",
    labsBoxTitle: "Lab Values / Vitals",
    hintBoxTitle: "Hint",
    correctChoiceLabel: "Correct",
    yourChoiceLabel: "Yours",
    officialExpTitle: "Official Explanation",
    optionExpTitle: "Option-by-Option Breakdown",
    notesBoxTitle: "Personal Study Notes",
    reviewBoxTitle: "Peer Review & Rating",
  },
  media: {
    sectionTitle: "Clinical Image & Source Citation",
    localTab: "Local Compressed (SQLite)",
    urlTab: "External Image URL",
    uploadBtn: "Choose Image",
    cameraBtn: "Camera",
    pasteBtn: "Paste Image",
    pasteClipboardHint: "Or drop / paste an image (Ctrl+V). High-res captures are downscaled cleanly to WebP inside SQLite.",
    presetBalanced: "Balanced (~105 KB · 1280px)",
    presetHighDetail: "High Detail (~215 KB · 1680px)",
    cropBtn: "Crop Area",
    cropHint: "Drag over the image to crop ECG/X-ray/Histology...",
    removeImage: "Remove Image",
    downloadToDbBtn: "Download & Compress into DB",
    downloadingToDb: "Compressing...",
    urlPlaceholder: "https://upload.wikimedia.org/... or journal figure URL",
    citationLabel: "Source / Citation (optional)",
    citationPlaceholder: "Optional source",
    sourcePrefix: "Source",
    savedInDbBadge: "Compressed in SQLite",
    externalUrlBadge: "External URL",
    offlineUrlFallback: "External image unavailable offline or blocked by host.",
    openOriginalLink: "Open source URL",
    zoomImage: "Expand image",
    compressionStatsPrefix: "Multi-pass WebP",
    corsDownloadError: "Host blocked browser fetch (CORS). Keep the URL + citation linked, or screenshot/paste the image to compress locally.",
    clipboardNoImage: "No image found in clipboard. Copy an image from another app (WhatsApp, Photos, Browser) and paste here (Ctrl+V or long-press).",
    copyImageBtn: "Copy Image",
    copiedImageToast: "Image copied to device clipboard",
    copyTextBtn: "Copy Text",
    pasteTextBtn: "Paste Text",
    copiedTextToast: "Copied to clipboard",
    pasteBoxPlaceholder: "Tap & paste here (Ctrl+V / long-press Paste) from WhatsApp or another app",
    clipboardMobileFallbackHint: "Browser blocked one-tap clipboard read. Tap inside the paste box below and choose Paste.",
  },
  help: {
    navButton: "Help",
    mobileNavItem: "Help & Quick Start",
    drawerTitle: "Help Center & Quick Start",
    drawerSubtitle: "Interactive UI simulations, annotated visual guides, and adaptive study tips",
    searchPlaceholder: "Search features, compression, OCR, FSRS, PDF, backups...",
    experienceLabel: "Experience Level",
    expBeginner: "Beginner",
    expIntermediate: "Intermediate",
    expAdvanced: "Advanced (Clean)",
    restoreTipsBtn: "Restore Tips",
    tabQuickStart: "Quick Start",
    tabGuides: "Visual Guides",
    tabDocs: "Full Docs",
    tabShortcuts: "Shortcuts & FAQ",
    searchMatchesLabel: "matches",
    allCategoriesLabel: "All Topics",
    stepsHeading: "How to use",
    proTipsHeading: "Tips & Shortcuts",
    quickStartProgress: "Completed",
    quickStartComplete: "Ready! Core study workflow mastered.",
    goToScreen: "Go to screen",
    markDone: "Toggle",
    playSim: "Play",
    pauseSim: "Pause",
    simModeLabel: "Animated Simulation",
    annotatedModeLabel: "Annotated Capture",
    tipDismissScreen: "Hide on this screen",
    tipOpenGuide: "See visual guide",
    tipSwitchAdvanced: "Advanced (Clean)",
    tipsRestoredToast: "All screen tips restored.",
    noSearchMatches: "No guides or shortcuts matched your search.",
    deviceFormatLabel: "Screen Format",
    deviceAuto: "Auto",
    deviceMobile: "Mobile",
    deviceTablet: "Tablet",
    deviceDesktop: "Desktop",
    detectedDeviceHint: "Detected on this device",
    realCaptureBadge: "Real App Capture",
    replicaFallbackBadge: "Interactive Preview",
  },
  tagsManager: {
    openBtn: "Manage Tags",
    modalTitle: "Independent Tag Manager",
    modalSubtitle: "Create, categorize, rename, or remove tags linked across Questions, Flashcards, and Study Notes.",
    createLabel: "Create New Tag",
    namePlaceholder: "e.g. Cardiology, ECG, Step2-HighYield...",
    categoryLabel: "Category",
    catSystem: "Organ System",
    catDiscipline: "Discipline",
    catCustom: "Custom",
    saveBtn: "Save",
    editBtn: "Edit",
    deleteBtn: "Delete",
    deleteConfirmTitle: "Delete this tag?",
    deleteConfirmDesc: "It will be unlinked from all questions, flashcards, and notes.",
    usageLabel: "Q · Cards · Notes",
    emptyLabel: "No tags match your search yet.",
    filterByTag: "Filter by Tag",
    assignTagsLabel: "Linked Tags",
    allTagsFilter: "All Tags",
    searchPlaceholder: "Search tags...",
    syncOfficialBtn: "Sync Official USMLE Tags (39)",
    syncOfficialDesc: "Adds missing Subjects (13) & Systems (26) cleanly and migrates legacy defaults without removing custom tags.",
    syncOfficialSuccess: "Official 39 USMLE tags synchronized.",
    groupSubjects: "Subjects",
    groupSystems: "Systems",
    groupCustom: "Custom Tags",
  },
  checkin: {
    navBtn: "Check-In",
    navCheckOut: "Check-Out",
    modalTitle: "Study Session Check-In & Check-Out",
    modalSubtitle: "Track live study hours via 1-click button, printable QR stations, or NFC desk tags.",
    activeBadge: "Session Active",
    idleBadge: "Checked Out",
    checkInBtn: "Start Check-In",
    checkOutBtn: "Finish & Check-Out",
    elapsedLabel: "Elapsed Study Time",
    stationLabel: "Study Station",
    activityLabel: "Study Mode",
    notesPlaceholder: "Optional focus goal or topic for this session...",
    tabOverview: "Check-In & Stations",
    tabQr: "QR Code",
    tabNfc: "NFC Tag",
    tabHistory: "Session Log",
    stationsTitle: "Saved Study Stations",
    addStationBtn: "Add Station",
    stationCodePlaceholder: "Code (e.g. DESK-01)",
    stationLabelPlaceholder: "Name (e.g. Home Desk)",
    qrGenTitle: "Generate Station QR Card",
    qrScanTitle: "Scan QR Code to Check-In / Out",
    qrStartCamera: "Scan with Camera",
    qrStopCamera: "Stop Camera",
    qrUploadImage: "Scan QR Image",
    qrDownloadCard: "Download QR Card",
    qrPrintCard: "Print Card",
    qrCopyLink: "Copy Check-In Link",
    qrUrlLabel: "Check-In Deep Link",
    nfcTitle: "NFC Tag Reader & Writer",
    nfcSupported: "Web NFC ready on this browser. Tap a writable NTAG tag to program or toggle study sessions.",
    nfcUnsupported: "Web NFC requires Android Chrome over HTTPS. On iOS/Desktop you can still use QR codes or deep links.",
    nfcReadBtn: "Listen for NFC Tag",
    nfcStopReadBtn: "Stop Listening",
    nfcWriteBtn: "Write Station to NFC Tag",
    nfcStatusListening: "Hold your device near an NFC tag to toggle Check-In / Check-Out...",
    nfcStatusWritten: "NFC tag programmed! Tap it anytime to toggle this station.",
    historyTitle: "Recorded Study Sessions",
    noSessions: "No completed study check-ins recorded yet.",
    methodButton: "Button",
    methodQr: "QR Code",
    methodNfc: "NFC Tag",
    methodUrl: "Link",
    analyticsTitle: "Study Check-In Time Tracking",
    analyticsSubtitle: "Monitored sessions logged via Button, QR Code, or NFC Tag.",
    totalSessionsLabel: "Check-In Sessions",
    checkinHoursLabel: "Check-In Time",
    byMethodLabel: "By Trigger Method",
  },
  flashcardPrint: {
    modalTitle: "Printable Cut-Out Flashcards (PDF)",
    modalSubtitle: "Format card grid, cut & fold guides, images, and duplex front/back mirroring.",
    scopeLabel: "Cards to Include",
    scopeAllFiltered: "All cards in selected deck",
    scopeDueOnly: "Due cards only",
    layoutModeLabel: "Cut & Print Mode",
    modeDuplex: "Duplex (Mirrored Back)",
    modeDuplexDesc: "Odd pages = Front, Even pages = mirrored Back for double-sided printing.",
    modeFoldable: "Foldable Strips (1-Sided)",
    modeFoldableDesc: "Front | Back side by side per row with a center fold line.",
    modeSheet: "Reference Study Sheet",
    modeSheetDesc: "Front and answer stacked together for quick review.",
    gridLabel: "Grid per Page",
    grid2x4: "2 × 4 (8 cards)",
    grid2x3: "2 × 3 (6 cards)",
    grid1x3: "1 × 3 (3 wide cards)",
    grid3x4: "3 × 4 (12 cards)",
    grid3x5: "3 × 5 (15 cards)",
    grid4x5: "4 × 5 (20 cards)",
    gridCustom: "Custom Grid",
    customColsLabel: "Columns",
    customRowsLabel: "Rows",
    paperSizeLabel: "Paper Size",
    optionsLabel: "Card Content & Cut Guides",
    includeImages: "Include embedded & URL images",
    includeCitations: "Include source citations on back",
    revealCloze: "Reveal Cloze blanks on Front",
    includeCutMarks: "Dashed cut lines & corner crop ticks",
    includeHeader: "Deck header & sheet counter",
    frontLabel: "FRONT",
    backLabel: "BACK",
    foldLineHint: "Cut outer · Fold center",
    downloadPdf: "Download Cut-Out PDF",
    generating: "Generating PDF...",
    printBtn: "Print Cards",
    previewTitle: "Sheet Layout Preview",
    previewHint: "Showing first page layout. Dashed lines mark scissors cut / center fold edges.",
    apkgImageSummary: "Anki .apkg exported with embedded media images ready for Anki Desktop & Mobile.",
  },
  notesBooklet: {
    modalTitle: "Export Booklet, E-book (.epub) or Blog (.html)",
    modalSubtitle: "Compile standalone and question-linked notes into a formatted PDF compendium, native e-book, or responsive blog article.",
    bookTitleLabel: "Booklet / E-book / Article Title",
    authorLabel: "Author / Cohort",
    scopeLabel: "Notes Scope",
    scopeAll: "All notes (Standalone + Question)",
    scopeStandalone: "Standalone study notes only",
    scopeQuestion: "Question-linked notes only",
    stepFilterLabel: "Exam / Step Filter",
    sortByLabel: "Chapter Order",
    sortStep: "By Step & Title",
    sortTitle: "Alphabetical (A–Z)",
    sortRecent: "Most Recent First",
    paperSizeLabel: "PDF Paper Size",
    optionsLabel: "Structure & Media",
    includeCover: "Editorial cover page",
    includeToc: "Table of contents (with page numbers)",
    includeImages: "Embed all note images inside chapters",
    includeCitations: "Include source citations below figures",
    includeLinkedContext: "Include linked question title & error tag",
    chaptersLabel: "chapters",
    tocHeading: "Table of Contents",
    compiledLocallyLabel: "Compiled offline in SQLite WASM · Images & citations preserved",
    downloadPdf: "Download Booklet (.pdf)",
    downloadEpub: "Download E-book (.epub)",
    generatingPdf: "Building PDF...",
    generatingEpub: "Packaging EPUB...",
    printBtn: "Print",
    previewTitle: "Booklet Live Preview",
    emptyWarning: "No notes match the selected scope, Step, or tag filters.",
    filterTagsLabel: "Filter by Tags",
    allTagsOption: "All Tags",
    chaptersSelectionLabel: "Chapters Included",
    selectAllChapters: "Select all",
    downloadBlogHtml: "Blog Article (.html)",
    generatingBlog: "Building HTML...",
  },
  notes: {
    attachmentsSectionTitle: "Attachments, Videos & Links",
    markdownGuideModal: {
      title: "Markdown Quick Guide",
      subtitle: "Syntax reference with live formatting preview and 1-click insert.",
      groupEmphasis: "Text Emphasis",
      boldLabel: "Bold",
      italicLabel: "Italic",
      underlineLabel: "Underline",
      strikeLabel: "Strikethrough",
      inlineCodeLabel: "Inline Code",
      groupStructure: "Headings, Lists & Callouts",
      h1Label: "Heading 1",
      h2Label: "Heading 2",
      bulletLabel: "Bullet List",
      numberedLabel: "Numbered List",
      checklistLabel: "Task Checklist",
      quoteLabel: "Blockquote",
      groupTablesLinks: "Tables & Cross-References",
      tableLabel: "Markdown Table",
      linkLabel: "External Link",
      crossRefLabel: "Cross-Reference Chip",
      insertBtn: "Insert",
    },
    mdImportBtn: "Import .md",
    mdImportTitle: "Import Markdown Files (.md)",
    mdImportSubtitle: "Upload or drag-drop one or more .md files to create or update study notes with tags and folders.",
    mdImportDropHint: "Drag .md files here or click to select",
    mdImportFolderLabel: "Assign to Similarity Folder (optional)",
    mdImportCollisionLabel: "If matching reference code exists",
    mdImportCollisionCreate: "Create new note",
    mdImportCollisionUpdate: "Update existing note",
    mdImportConfirmBtn: "Import Selected Notes",
    mdExportMdBtn: "Download .md",
    mdExportZipBtn: "Export .zip (MD + Media)",
    richPdfBtn: "Rich PDF",
    underlineBtn: "Underline",
    guideBtn: "Markdown Guide",
    attachmentsAddVideoBtn: "Add Video Link",
    attachmentsAddDocBtn: "Add PDF / Doc Link",
    attachmentUrlPlaceholder: "https://youtube.com/watch?v=... or document URL",
    attachmentTitlePlaceholder: "Optional title (left blank = hidden)",
    attachmentDescPlaceholder: "Optional description (left blank = hidden)",
    attachmentSourcePlaceholder: "Optional source",
    attachmentCommentsPlaceholder: "Optional comments / clinical synopsis",
    attachmentTimestampPlaceholder: "Timestamp e.g. 04:15",
    attachmentSaveBtn: "Add Attachment",
    watchEmbedBtn: "Watch Here",
    openExternalBtn: "Open Link",
    backlinksTitle: "Linked References & Backlinks",
    linkEntityBtn: "Link Note / Q / Card",
    linkSearchPlaceholder: "Search notes, questions, or flashcards to link...",
    pdfPreviewTitle: "Study Note PDF Preview & Layout",
    pdfPreviewSubtitle: "Adjust attachment layout, audio transcripts, metadata visibility, and paper size before exporting.",
    includeAttachmentMeta: "Include title, source, description & comments",
    includeAudioTranscripts: "Include voice recording transcriptions",
    includeTimestampsLocation: "Include creation date/time & location",
    includeImagesOption: "Include images & video thumbnails",
    includeCitationsOption: "Include source citations",
    includeLinkedContextOption: "Include linked question & tags",
    downloadPdfBtn: "Download PDF (.pdf)",
    printPdfBtn: "Print",
  },
  drafts: {
    navBtn: "Drafts",
    autosaveDisabledBadge: "Autosave off",
    statusEditing: "Editing...",
    statusSaving: "Saving draft...",
    statusSaved: "Changes saved",
    drawerTitle: "Saved Drafts",
    drawerSubtitle: "Resume interrupted questions, study notes, flashcards, or comments locally.",
    tabActive: "Active",
    tabArchived: "Archived",
    filterAllTypes: "All Types",
    typeQuestion: "Question",
    typeNote: "Study Note",
    typeFlashcard: "Flashcard",
    typeComment: "Review / Note",
    emptyState: "No drafts in this category yet.",
    untitledDraft: "Untitled draft",
    resumeBtn: "Resume",
    archiveBtn: "Archive",
    unarchiveBtn: "Restore",
    deleteBtn: "Delete draft",
    settingsSectionTitle: "Workspace & Study Preferences",
    settingsToggle: "Automatically save drafts while editing (Google Docs style)",
    settingsToggleHint: "Saves in-progress questions, flashcards, notes, and comments locally without triggering cloud sync until saved.",
    purgeArchivedBtn: "Purge Archived Drafts",
    activeCountLabel: "active drafts",
  },
  collectionViews: {
    viewModeLabel: "View Mode",
    modeList: "List",
    modeCards: "Cards",
    modeGrid: "Grid",
    modeTableResponsive: "Responsive Table",
    modeTableCompact: "Compact Table",
    groupByLabel: "Group by",
    expandAllBtn: "Expand All",
    collapseAllBtn: "Collapse All",
    sortByLabel: "Sort",
    columnsBtn: "Columns",
    savedViewsBtn: "Saved Views",
    noSavedViews: "No saved view presets yet.",
    saveViewPlaceholder: "Preset name...",
    saveViewBtn: "Save View",
    selectBtn: "Select",
    selectedCountLabel: "selected",
    selectAllBtn: "Select All",
    clearSelectionBtn: "Clear",
    pinBtn: "Pin",
    unpinBtn: "Unpin",
    groupNone: "No Grouping",
    noGroupLabel: "Ungrouped",
    bulkAssignTag: "+ Tag",
    bulkAssignFolder: "+ Folder",
    bulkDelete: "Delete",
    bulkMoveDeck: "Move Deck",
    bulkUnlock: "Unlock FSRS",
    bulkExport: "Export",
    bulkBuildBlock: "Build Block",
    groupActionBlock: "Build Block from Group",
    groupActionReview: "Review Group",
    groupActionExport: "Export Group",
    sortUpdated: "Recently Updated",
    sortCreated: "Newest Created",
    sortTitle: "Title (A–Z)",
    sortStep: "Exam Step",
    sortDue: "Due Date",
    sortRating: "Rating",
  },
  planner: {
    navTitle: "Study Planner & Exam Blocks",
    subtitle: "Check in to track live study hours, organize Similarity Folders, and launch focused USMLE blocks.",
    foldersTitle: "Similarity Folders (Tag Groups)",
    foldersSubtitle: "Organize questions and study notes into custom color-coded folders with tag matching rules.",
    newFolderBtn: "New Folder",
    seedPresetsBtn: "USMLE Method Presets",
    folderNamePlaceholder: "Folder name (e.g. Cardiology Phase 2)",
    folderDescPlaceholder: "Optional description...",
    folderScopeAll: "Questions & Notes",
    folderScopeQuestions: "Questions Only",
    folderScopeNotes: "Notes Only",
    folderMatchAny: "Match ANY tag (OR)",
    folderMatchAll: "Match ALL tags (AND)",
    folderPhaseLabel: "USMLE Study Phase",
    phase1Label: "Phase 1 · Foundations",
    phase2Label: "Phase 2 · Targeted QBank",
    phase3Label: "Phase 3 · Mock & Synthesis",
    saveFolderBtn: "Save Folder",
    allFoldersChip: "All Folders",
    buildBlockFromFolder: "Launch Block",
    checkinStationTitle: "Live Study Check-In Station",
    goalCountLabel: "Session Question Goal",
    activeFolderLabel: "Linked Folder",
  },
  flashcardRules: {
    releaseModeLabel: "FSRS Deck Release Trigger",
    immediate: "Immediate (available right away)",
    on_solve_all: "Unlock all linked cards when question is answered",
    on_solve_limit: "Unlock N cards when question is answered",
    on_incorrect: "Unlock only if answered incorrectly",
    by_option: "Unlock when specific choice(s) are selected",
    limitLabel: "Cards to unlock",
    optionsTriggerLabel: "Trigger choices",
    lockedBadge: "Locked until solved",
    availableFilter: "Available for Review",
    lockedFilter: "Waiting for Question",
    allFilter: "All Cards",
    unlockNowBtn: "Unlock Now",
    unlockedToastPrefix: "Flashcards unlocked for FSRS review:",
    defaultSettingLabel: "Default FSRS Unlock Rule for Question-Linked Cards",
  },
};

const PT_BR: UIStrings = {
  nav: {
    bank: "Banco",
    blocks: "Simulados",
    activeBlock: "Bloco Ativo",
    flashcards: "Flashcards",
    notes: "Notas",
    analytics: "Progresso",
    settings: "Config & Sync",
    newQuestion: "+ Nova Questão",
    newQuestionShort: "+ Nova",
    more: "Mais",
    resumeActiveBlock: "Retomar Bloco Ativo",
    back: "Voltar",
    backTo: "Voltar para",
  },
  auth: {
    gateTitle: "Bem-vindo ao USLME-Colab-Q-bank",
    gateSubtitle:
      "Escolha como deseja estudar hoje. Seu banco de questões sempre roda local-first em SQLite WASM no dispositivo.",
    googleBenefits:
      "Entre com sua conta Google para liberar Tutor IA Gemini, tradução em tempo real, transcrição de voz e sincronização com Google Drive.",
    anonBenefits:
      "Use o Modo Anônimo totalmente offline sem login: banco SQLite completo, OCR offline de prints, dicas, flashcards FSRS e importação/exportação para GitHub ou WhatsApp.",
    signInGoogle: "Conectar com Google",
    continueAnonymous: "Continuar no Modo Anônimo",
    connectedAs: "Conectado",
    anonymousBadge: "Modo Anônimo",
    signOut: "Deslogar",
    switchGoogle: "Conectar Google",
    aiLockedTitle: "Login Google Necessário para IA",
    aiLockedDesc:
      "Você está no Modo Anônimo. Conecte sua conta Google para liberar Tutor IA Gemini, tradução em tempo real e sincronização com o Drive sem expor nenhuma chave de API.",
    keepSignedIn: "Manter sessão do Google aberta neste dispositivo",
    keepSignedInHint: "Permanece conectado ao reiniciar o app para usar Tutor IA e tradução sem logar de novo.",
    sessionPersistedDriveHint: "Sessão Google ativa para IA. Autorize o Google Drive em 1 clique para listar ou sincronizar nesta aba.",
    authorizeDrive: "Liberar Google Drive",
  },
  bank: {
    title: "Banco de Questões USMLE",
    subtitleCount: "questões armazenadas localmente no SQLite WASM",
    wrongLastAttempt: "erradas na última tentativa",
    lightTheme: "Tema Claro",
    darkTheme: "Tema Escuro",
    exportSqlite: "Exportar .sqlite",
    importSqlite: "Importar .sqlite",
    resetDemo: "Restaurar Demo",
    confirm: "Confirmar?",
    yes: "Sim",
    no: "Não",
    searchPlaceholder: "Buscar vinheta, termo médico, tag ou nota...",
    allSteps: "Todos",
    allTags: "Todas as Tags",
    statusAll: "Status: Todas",
    statusIncorrect: "Somente Erradas",
    statusFlagged: "Marcadas (Flag)",
    statusUnseen: "Nunca Feitas",
    showSummaries: "Ver Resumos",
    hideSummaries: "Ocultar Resumos",
    emptyTitle: "Nenhuma questão corresponde aos filtros selecionados.",
    study: "Estudar",
    edit: "Editar",
    lastCorrect: "Última: Acerto",
    lastWrong: "Última: Erro",
    unsolved: "Não resolvida",
    hintsUsedLabel: "dicas usadas",
    share: "Compartilhar",
    reviewedBy: "Revisada por",
  },
  register: {
    back: "Voltar",
    editTitle: "Editar Questão",
    newTitle: "Cadastrar Nova Questão",
    subtitle: "Título automático sem spoiler · Armazenamento local em SQLite WASM",
    tabScreenshot: "Captura / Câmera",
    tabLink: "Via Link (URL)",
    tabManual: "Entrada Manual",
    tabAiGenerate: "Gerar com IA",
    ocrTitle: "Transcrição & Leitura Visual",
    ocrDesc: "Cole (Ctrl+V), envie um print ou abra a Câmera Inteligente com Reconhecimento Visual (Lens).",
    dropHint: "Cole um print (Ctrl+V) ou clique para selecionar",
    smartCameraBtn: "Câmera Inteligente (Lens / Live Text)",
    lensScanBtn: "Leitura Visual (Lens)",
    aiGenTitle: "Gerar Questão Completa com IA Gemini",
    aiGenDesc: "Descreva um tema/prompt ou anexe imagens, capturas da câmera e documentos (PDF, TXT, MD, DOCX). Todos os campos, alternativas A–E e explicações serão preenchidos para você revisar.",
    aiGenPromptPlaceholder: "Ex: Crie uma questão Step 1 sobre nefrite intersticial aguda por AINEs, com vinheta clínica completa, exames e explicações detalhadas...",
    aiGenAttachHint: "Anexar imagens, PDFs ou documentos de texto (ou colar Ctrl+V)",
    aiGenBtn: "Gerar Questão Completa com IA",
    aiGenReviewNotice: "Rascunho gerado com auxílio de IA — revise todos os campos, alternativas, gabarito e explicações antes de salvar.",
    stepLabel: "Prova / Step",
    titleLabel: "Título (padrão sem spoiler para simulados)",
    summaryLabel: "Resumo Clínico (ocultado no modo sem spoiler)",
    sourceLabel: "Fonte / Referência (URL opcional)",
    stemEnLabel: "Vinheta Clínica (Inglês) *",
    labsLabel: "Exames Laboratoriais / Sinais (opcional)",
    translatedLabel: "Tradução Salva (no idioma configurado)",
    hintLabel: "Dica da Questão (Hint — marcada como usada se revelada)",
    hintPlaceholder: "Ex: Observe o efeito combinado do AINE e IECA nas arteríolas...",
    optionsLabel: "Alternativas (marque o gabarito correto) *",
    tagsLabel: "Tags (Sistemas, Disciplinas ou Personalizadas)",
    addTag: "Adicionar Tag",
    explanationLabel: "Explicação Oficial / Raciocínio",
    notesLabel: "Comentários / Pérolas Pessoais",
    errorReasonLabel: "Classificação no Diário de Erros",
    flagLabel: "Marcar com bandeira (Flag) para revisão",
    cancel: "Cancelar",
    saveDeletePrint: "Salvar Questão & Deletar Print",
    saveSqlite: "Salvar no Banco SQLite",
    aiAssistTitle: "Assistente IA Gemini no Cadastro",
    aiFillAll: "Completar Vazios com IA",
    aiSuggestTags: "Sugerir Tags",
    aiGenerateSummary: "Gerar Spoiler",
    aiGenerateHint: "Gerar Dica",
    aiSuggestAnswer: "Sugerir Gabarito",
    aiGenerateExplanation: "Gerar Explicação",
    aiAllFilledNotice: "Todos os campos assistidos por IA já estão preenchidos. Use os botões individuais abaixo se quiser regenerar algum campo.",
    aiCompletedPrefix: "Preenchido em 1 chamada IA:",
    answerNotConfirmedHint: "Clique em A–E para confirmar o gabarito ou deixe para a IA sugerir ao completar os campos vazios.",
    rawOcrLabel: "Texto Bruto OCR Provisório (Referência — Descartado ao Salvar)",
    rawOcrHint: "Todo o texto do OCR fica apenas aqui para referência. Clique abaixo para extrair somente o que existe no texto (atualizando a data do título se presente), sem inventar campos ausentes.",
    rawOcrDiscard: "Descartar Texto Bruto",
    rawOcrExtractBtn: "Pré-preencher via OCR (Extrair)",
    rawOcrLocalParse: "Extrair Local (Offline)",
    rawOcrExtractedPrefix: "Extraído apenas do texto OCR:",
    cropOcrBtn: "Recortar Imagem do Print",
    cropOcrDragHint: "Arraste sobre ECG / Raio-X / Lâmina no print...",
    cropOcrAttachedMsg: "Recorte anexado à questão (mantido mesmo após descartar o print).",
    copyCropBtn: "Copiar Recorte",
    discardPrintBtn: "Descartar Print",
    aiVisionOcrBtn: "OCR IA (Manuscrito/Visão)",
    aiVisionOcrRunning: "Analisando com OCR IA...",
    offlineOcrBtn: "OCR Offline",
  },
  blocks: {
    title: "Montar Bloco de Simulado",
    subtitle: "Filtre por Step, tag, status ou motivo de erro para gerar blocos estilo USMLE (1 of 40)",
    modeLabel: "Modo do Simulado",
    tutorMode: "Modo Tutor",
    timedMode: "Cronometrado",
    tutorDesc: "Feedback imediato, dicas, tradução e Tutor Gemini liberados por questão.",
    timedDesc: "90s por questão, sem spoilers ou IA até finalizar o bloco.",
    blockNameLabel: "Nome do Bloco (opcional)",
    stepLabel: "Prova / Step",
    statusLabel: "Status das Questões",
    tagsFilterLabel: "Filtrar por Tags (vazio = todas)",
    clearTags: "Limpar tags",
    errorFilterLabel: "Filtrar por Motivo de Erro",
    countLabel: "Quantidade de Questões",
    matchedCount: "questões compatíveis encontradas",
    shuffleLabel: "Embaralhar ordem das questões",
    startBlock: "Iniciar Bloco",
    historyTitle: "Histórico de Simulados",
    historySubtitle: "Retome blocos pausados exatamente onde parou",
    noBlocks: "Nenhum simulado criado ainda.",
    resume: "Retomar",
    review: "Revisar",
    builderTab: "Montar Bloco",
    historyTab: "Histórico",
  },
  simulator: {
    exitPause: "Pausar / Sair",
    mark: "Marcar",
    marked: "Marcada",
    labValues: "Lab Values",
    spoilerFree: "Sem Spoiler",
    finishBlock: "Finalizar Bloco",
    translateBtn: "Traduzir",
    originalEnBtn: "Ver Original (EN)",
    listen: "Ouvir",
    stopAudio: "Parar",
    hintBtn: "Usar Dica (Hint)",
    hintUsedBadge: "Dica Usada",
    noHintSaved: "Nenhuma dica manual cadastrada nesta questão.",
    generateHintAi: "Gerar Dica com Gemini",
    previous: "Anterior",
    next: "Próxima",
    confirmAnswer: "Confirmar Resposta",
    explanationTitle: "Explicação & Diário de Erros",
    correctBanner: "Você acertou esta questão!",
    officialAnswerPrefix: "Gabarito oficial:",
    notesLabel: "Suas Anotações (selecione trechos para flashcard)",
    errorReasonLabel: "Motivo do Erro",
    saveNote: "Salvar Nota",
    savedToast: "Salvo no SQLite",
    tutorTitle: "Tutor Bilíngue Gemini",
    tutorSubtitle: "Fale ou digite · Selecione respostas da IA para gerar flashcards",
    timedLockTitle: "Modo Cronometrado Ativo",
    timedLockDesc: "O Tutor IA e a tradução ficam bloqueados durante a prova. Finalize o bloco para revisar com o Gemini.",
    askPlaceholder: "Pergunte ao Gemini no seu idioma ou em inglês...",
    recordingPlaceholder: "Gravando áudio bilíngue...",
    createFlashcard: "Gerar Flashcard",
    translateSelection: "Traduzir",
    askGemini: "Perguntar ao Gemini",
    editTranslation: "Editar Tradução",
    saveTranslation: "Salvar Edição",
    regenerateTranslation: "Regenerar",
    cachedLocalBadge: "Cache local no dispositivo",
    reviewSectionTitle: "Revisão & Avaliação da Questão",
    ratingLabel: "Nota de Qualidade (1–5 estrelas)",
    reviewerLabel: "Responsável pela Revisão",
    reviewCommentLabel: "Comentário da Revisão (salvo ao exportar)",
    saveReview: "Salvar Revisão",
    shareQuestion: "Compartilhar Questão",
    shareNote: "Compartilhar Nota",
    startRevisionSession: "Iniciar sessão de revisão desta questão",
    giveFeedback: "Dar feedback",
    tooEasy: "Muito fácil",
    aboutRight: "Na medida certa",
    tooDifficult: "Muito difícil",
    studyNotesBtn: "Notas de Estudo",
    studyNotesTitle: "Notas de Estudo (Salvas localmente no SQLite)",
    insertTemplate: "Inserir Modelo",
    generateNoteAi: "Gerar Nota com Tutor",
    exportNoteMd: "Exportar .md",
    saveToNotesLibrary: "Fixar na Biblioteca de Notas",
    optionExplanationFallback: "Nenhuma explicação individual cadastrada para esta alternativa ainda.",
    copyConversation: "Copiar Conversa",
    saveConversationNote: "Salvar Conversa em Notas de Estudo",
    saveExcerptNote: "Salvar em Notas",
    copiedChatToast: "Conversa copiada para a área de transferência",
    savedToNotesToast: "Salvo em Notas de Estudo",
  },
  notesView: {
    title: "Gerenciador de Notas de Estudo",
    subtitle: "Crie, edite, organize e exporte suas notas de estudo USMLE localmente — funciona offline e no Modo Anônimo.",
    newNote: "Nova Nota de Estudo",
    exportAllMd: "Exportar Tudo (.md)",
    exportAllJson: "Exportar Pacote (.json)",
    exportBookletBtn: "Apostila / E-book / Blog",
    searchPlaceholder: "Buscar notas, títulos, referências, questões ou tags...",
    emptyTitle: "Nenhuma nota de estudo ainda. Crie aqui ou anote durante os simulados.",
    fromQuestion: "Nota da Questão",
    standalone: "Nota Avulsa",
    saveNote: "Salvar Nota",
    deleteNote: "Excluir",
    formattedView: "Formatado",
    rawView: "Texto Bruto",
    templatesBtn: "Templates",
    manageTemplates: "Gerenciar Templates",
    referenceCodeLabel: "Código de Referência",
    patternBtn: "Padrão",
    generateRefBtn: "Gerar",
    allTags: "Todas as Tags",
    customTagsLabel: "Tags Customizadas",
    addTagPlaceholder: "Digite uma tag e tecle Enter...",
    recoverDraftTitle: "Rascunho de nota não salvo encontrado neste dispositivo",
    restoreDraftBtn: "Restaurar Rascunho",
    discardDraftBtn: "Descartar",
    recordVoiceBtn: "Gravar Áudio (Offline)",
    stopRecordingBtn: "Parar Gravação",
    transcribeVoiceBtn: "Transcrever p/ Nota (IA)",
    transcribingVoice: "Transcrevendo...",
    voiceClipsLabel: "Notas em Áudio (Offline no Dispositivo)",
    setCoverBtn: "Capa",
    coverBadge: "Capa",
    addImageBtn: "Adicionar Imagem",
    ttsSpeedLabel: "Velocidade",
    archiveFilterActive: "Ativas",
    archiveFilterArchived: "Arquivadas",
    archiveFilterAll: "Todas",
    archiveBtn: "Arquivar",
    unarchiveBtn: "Desarquivar",
    archivedBadge: "Arquivada",
    bulkArchiveBtn: "Arquivar",
    bulkUnarchiveBtn: "Desarquivar",
    createdAtLabel: "Criada em",
    locationLabel: "Local",
    locationPlaceholder: "Cidade / Biblioteca / Mesa (opcional)...",
    detectLocationBtn: "Detectar GPS",
    detectingLocation: "Localizando...",
    attachmentLayoutLabel: "Layout dos Anexos",
    layoutBelow: "Abaixo do texto",
    layoutGrid: "Grade (lado a lado)",
    layoutListRight: "Lista · Mídia à direita",
    layoutListLeft: "Lista · Mídia à esquerda",
    offlineOcrBtn: "OCR Offline",
    aiHandwritingOcrBtn: "OCR IA (Manuscrito)",
    aiAnalyzeAttachmentBtn: "Sinopse IA",
    analyzingAttachment: "Analisando...",
    uploadMultipleImagesBtn: "Enviar Imagens",
    pdfPreviewBtn: "Prévia PDF",
    noNotesArchived: "Nenhuma nota arquivada ainda.",
  },
  flashcards: {
    title: "Flashcards & Repetição Espaçada (FSRS)",
    dueNow: "para revisar agora",
    totalInDeck: "cards no total",
    reviewTab: "Revisar",
    browseTab: "Gerenciar Cards",
    allDecks: "Todos os Decks",
    manageDecks: "Gerenciar Decks",
    newDeckPlaceholder: "Nome do novo deck...",
    createDeck: "Criar Deck",
    exportApkg: "Anki (.apkg)",
    exportCsv: "CSV (.csv)",
    exportJson: "Pacote (.json)",
    printCardsBtn: "Imprimir / PDF Recorte",
    importCards: "Importar (.json/.csv)",
    newCard: "Novo Card",
    showAnswer: "Mostrar Resposta",
    viewOriginalQuestion: "Ver Questão Original",
    again: "Errei",
    hard: "Difícil",
    good: "Bom",
    easy: "Fácil",
    allCaughtUpTitle: "Revisão FSRS em dia!",
    allCaughtUpDesc: "Você concluiu todos os cards pendentes deste deck. Selecione trechos das questões ou do chat com Gemini para criar novos.",
  },
  analytics: {
    title: "Progresso & Análise de Desempenho",
    subtitle: "Métricas calculadas em tempo real diretamente do seu SQLite WASM",
    questionsInBank: "Questões no Banco",
    attemptsRecorded: "resoluções registradas",
    overallAccuracy: "Acurácia Geral",
    completedBlocks: "Blocos Concluídos",
    dueFlashcards: "Flashcards Pendentes",
    hintsUsed: "Dicas Utilizadas",
    trendTitle: "Evolução por Simulado Concluído",
    trendSubtitle: "Percentual de acerto ao longo dos blocos",
    errorJournalTitle: "Diário de Erros (Causas Raiz)",
    errorJournalSubtitle: "Motivos registrados nas questões erradas",
    byTagTitle: "Desempenho por Sistema & Tag",
    byTagSubtitle: "Ordenado da menor para a maior acurácia",
    periodSectionTitle: "Volume de Estudo & Ritmo por Período",
    periodSectionSubtitle: "Filtre questões resolvidas, tempo total de estudo, média por questão e acurácia no intervalo escolhido.",
    period24h: "24h",
    period7d: "7d",
    period30d: "30d",
    period6m: "6m",
    period1y: "1 ano",
    periodAll: "Tudo",
    periodCustom: "Personalizado",
    fromDate: "De",
    toDate: "Até",
    periodSolved: "Resolvidas no Período",
    periodTotalTime: "Tempo Total",
    periodAvgTime: "Média / Questão",
    periodAccuracy: "Acurácia no Período",
  },
  settings: {
    title: "Preferências, Prompts & Sincronização Colaborativa",
    subtitle: "Configure o idioma da interface e tradução, gerencie seus prompts, compartilhe pacotes via GitHub/WhatsApp e sincronize com o Google Drive.",
    langSection: "Idioma & Tradução Bilíngue",
    uiLangLabel: "Idioma da Interface (Padrão: Inglês)",
    targetLangLabel: "Idioma de Destino ao Traduzir Questões",
    promptsSection: "Prompts Personalizados do Tutor IA",
    addPrompt: "Novo Prompt",
    promptTitleLabel: "Rótulo do Botão",
    promptTextLabel: "Instrução do Prompt",
    promptModeLabel: "Modo do Tutor",
    savePrompt: "Salvar Prompt",
    colabSection: "Compartilhamento Colaborativo (GitHub / WhatsApp / Arquivos)",
    colabDesc: "Exporte ou importe pacotes JSON portáteis com questões, decks de flashcards e prompts — funciona no modo Google e no modo Anônimo.",
    exportBundle: "Exportar Pacote Colab (.json)",
    importBundle: "Importar Pacote Colab (.json)",
    copyPromptPack: "Copiar JSON dos Prompts",
    driveSection: "Sincronização em Nuvem (Google Drive)",
    driveSyncNow: "Sincronizar Tudo no Google Drive",
    driveRestoreConfig: "Restaurar Preferências e Prompts do Drive",
    driveRestoreDb: "Restaurar Banco SQLite Completo do Drive",
    restorePointsTitle: "Pontos de Restauração Independentes",
    restorePointsSubtitle: "Salve e restaure Questões, Flashcards, Notas de Estudo ou Configurações & Prompts separadamente, sem sobrescrever seus outros dados.",
    createLocalSnapshot: "Salvar Ponto Local (Offline)",
    createDriveSnapshot: "Salvar Ponto no Google Drive",
    domainQuestions: "Questões & Tags",
    domainFlashcards: "Flashcards & Decks (FSRS)",
    domainNotes: "Notas de Estudo",
    domainConfig: "Configurações & Prompts",
    restoreSelected: "Restaurar...",
    localSnapshotsTab: "Dispositivo (Local)",
    driveSnapshotsTab: "Google Drive",
    snapshotLabelPlaceholder: "Nome opcional (ex: Antes de importar Step 2)",
    selectAll: "Selecionar todos",
    deleteSelected: "Apagar selecionados",
    clearAutoSnapshots: "Limpar automáticos",
    clearAllSnapshots: "Limpar tudo",
    triggerManual: "Manual",
    triggerAuto: "Auto diário",
    triggerPreRestore: "Pré-restauração",
    autoSyncTitle: "AutoSync (Espelhamento Contínuo)",
    autoSyncSubtitle: "Mantém Questões, Flashcards, Notas, Templates e Preferências sincronizados entre seus dispositivos mesmo após edição offline, independente dos backups manuais.",
    autoSyncEnable: "Ativar sincronização automática com o Google Drive",
    autoSyncTimestampToggle: "Resolver conflitos simultâneos automaticamente pela alteração mais recente",
    autoSyncTimestampHint: "Desligado (Recomendado): pergunta antes de sobrescrever se dois dispositivos editaram offline. Ligado: mantém sempre o registro mais recente.",
    autoSyncNowBtn: "Sincronizar Agora",
    autoSyncLastSynced: "Última sincronização",
    autoSyncNever: "Ainda não sincronizado",
    autoSyncPending: "Alterações offline aguardando sincronização",
    autoSyncConflictTitle: "Conflito Detectado Entre Este Dispositivo e a Nuvem",
    autoSyncKeepLocal: "Manter Deste Dispositivo",
    autoSyncUseCloud: "Usar da Nuvem (Salva Backup Local)",
    autoSyncMergeBoth: "Mesclar Ambos (Recomendado)",
    driveAuthExplanation: "A sessão do Gemini IA permanece aberta ao reiniciar o app via Firebase. Pelas regras de segurança OAuth no navegador, a permissão de escrita no Google Drive expira após ~60 min e é renovada em 1 clique aqui.",
    driveTokenActive: "Permissão do Drive ativa",
    driveTokenExpired: "Token do Drive expirado ou não autorizado nesta aba",
    timezoneSectionTitle: "Fuso Horário & Local de Criação",
    timezoneSectionDesc: "Controla códigos de referência (#NOTE{YYYY}{MM}{DD}{HH}{mm}), horários de notas, rascunhos e nomes de backup.",
    deviceTimezoneLabel: "Detectado no dispositivo",
    activeTimezoneLabel: "Fuso Horário IANA Ativo",
    syncFromDeviceBtn: "Sincronizar do Dispositivo",
    defaultAttachmentLayoutLabel: "Layout Padrão de Anexos em Notas",
    refCodePreviewLabel: "Prévia do Código de Referência",
    detectCurrentLocationBtn: "Testar Localização GPS",
    aiRouterSectionTitle: "Provedor de IA & Fallback Automático",
    aiRouterSectionDesc: "Escolha seu provedor de IA preferido. As chaves ficam protegidas apenas no servidor (Settings > Secrets); apenas sua preferência sincroniza com o Google Drive.",
    aiProviderLabel: "Provedor Principal de IA",
    aiProviderAuto: "Automático (Primeiro Configurado na Ordem)",
    aiAutoFallbackLabel: "Fallback automático se o provedor principal falhar ou atingir limite",
    aiAutoFallbackHint: "Se Gemini, OpenAI ou Claude retornar erro de chave, cota ou instabilidade, o servidor tenta automaticamente o próximo provedor disponível.",
    aiFallbackOrderLabel: "Ordem de Prioridade do Fallback",
    aiServerStatusReady: "Pronto no servidor",
    aiServerStatusMissing: "Não configurado em Settings > Secrets",
    aiSecretsHint: "Cadastre GEMINI_API_KEY, OPENAI_API_KEY ou ANTHROPIC_API_KEY no painel Settings > Secrets da plataforma.",
    aiRefreshStatusBtn: "Atualizar status",
    aiAttachmentLangLabel: "Idioma da IA para Sinopse e Campos de Anexos",
    aiAttachmentLangEn: "Inglês (Padrão USMLE)",
    aiAttachmentLangTarget: "Idioma de Tradução Configurado",
    aiAttachmentLangHint: "Define o idioma padrão ao pré-preencher Título, Fonte, Descrição e Sinopse de anexos com IA (também alternável direto no editor da nota).",
  },
  pdfExport: {
    modalTitle: "Exportar Bloco em PDF",
    modalSubtitle: "Formate colunas, timbre do app, gabarito, explicações e comentários antes de gerar o arquivo.",
    exportBtn: "Exportar PDF",
    exportBtnShort: "PDF",
    downloadPdf: "Baixar PDF (.pdf)",
    generatingPdf: "Gerando PDF...",
    printSheet: "Imprimir",
    close: "Fechar",
    layoutSection: "Layout & Colunas",
    columnsLabel: "Colunas",
    oneColumn: "1 Coluna",
    twoColumns: "2 Colunas",
    paperSizeLabel: "Tamanho do Papel",
    languageLabel: "Idioma do Conteúdo",
    langOriginal: "Inglês",
    langTarget: "Traduzido",
    langBilingual: "Bilíngue",
    letterheadSection: "Timbre do App & Cabeçalho",
    includeLetterhead: "Incluir timbre oficial USLME-Colab-Q-bank",
    customSubtitleLabel: "Subtítulo / Nome no Cabeçalho (opcional)",
    customSubtitlePlaceholder: "ex: Revisão em Grupo · Turma Step 1",
    showSummaryStats: "Exibir barra com pontuação, modo e data",
    answerKeySection: "Gabarito",
    answerKeyNone: "Sem gabarito (Prova em branco)",
    answerKeyEnd: "Tabela no final",
    answerKeyInline: "Logo abaixo da questão",
    includeUserSelections: "Incluir suas respostas marcadas e acertos/erros",
    contentSectionsLabel: "Seções & Comentários Opcionais",
    includeLabs: "Caixa de Exames Laboratoriais / Sinais",
    includeImages: "Imagens Clínicas anexadas",
    includeHints: "Dicas (Hints) das questões",
    includeOfficialExp: "Explicação Oficial / Raciocínio",
    includeOptionExp: "Explicações por alternativa (A–E)",
    includeNotes: "Suas Anotações de Estudo",
    includeReviews: "Avaliação (Estrelas) & Comentários de Revisão",
    livePreviewTitle: "Pré-visualização do Relatório",
    previewShowingSubset: "Prévia exibindo as 6 primeiras questões — o PDF completo conterá todas as",
    timedModeNotice: "Modo Cronometrado ativo: gabarito, dicas e explicações ficam bloqueados até finalizar o bloco.",
    answerKeyTitle: "Gabarito & Resumo do Bloco",
    letterheadTagline: "Banco Colaborativo USMLE · Relatório Gerado Localmente",
    generatedLocally: "Gerado offline no dispositivo",
    scoreLabel: "Desempenho",
    modeLabel: "Modo",
    questionsCountLabel: "Questões",
    dateLabel: "Data",
    reviewerHeaderLabel: "Responsável",
    labsBoxTitle: "Exames Laboratoriais / Sinais",
    hintBoxTitle: "Dica (Hint)",
    correctChoiceLabel: "Gabarito",
    yourChoiceLabel: "Sua escolha",
    officialExpTitle: "Explicação Oficial",
    optionExpTitle: "Comentários por Alternativa",
    notesBoxTitle: "Notas de Estudo",
    reviewBoxTitle: "Revisão & Avaliação",
  },
  media: {
    sectionTitle: "Imagem Clínica & Citação de Fonte",
    localTab: "Comprimida no Banco (SQLite)",
    urlTab: "Via URL Externa",
    uploadBtn: "Enviar Imagem",
    cameraBtn: "Câmera",
    pasteBtn: "Colar Imagem",
    pasteClipboardHint: "Ou solte/cole uma imagem (Ctrl+V). Fotos em alta resolução são reduzidas em múltiplas passagens para WebP leve no SQLite.",
    presetBalanced: "Equilibrada (~105 KB · 1280px)",
    presetHighDetail: "Alta Definição (~215 KB · 1680px)",
    cropBtn: "Recortar Área",
    cropHint: "Arraste sobre ECG / Raio-X / Lâmina para recortar...",
    removeImage: "Remover Imagem",
    downloadToDbBtn: "Baixar e Comprimir no Banco",
    downloadingToDb: "Comprimindo...",
    urlPlaceholder: "https://upload.wikimedia.org/... ou URL da figura",
    citationLabel: "Fonte / Citação Bibliográfica (opcional)",
    citationPlaceholder: "Optional source",
    sourcePrefix: "Fonte",
    savedInDbBadge: "Comprimida no SQLite",
    externalUrlBadge: "URL Externa",
    offlineUrlFallback: "Imagem externa indisponível offline ou bloqueada pelo site de origem.",
    openOriginalLink: "Abrir link original",
    zoomImage: "Ampliar imagem",
    compressionStatsPrefix: "WebP multipassagem",
    corsDownloadError: "O site bloqueou o download direto (CORS). Você pode manter a URL + citação vinculada ou colar um recorte (Ctrl+V) para comprimir no banco.",
    clipboardNoImage: "Nenhuma imagem encontrada. Copie uma imagem de outro app (WhatsApp, Galeria, Rede Social) e cole aqui (Ctrl+V ou tocar e segurar → Colar).",
    copyImageBtn: "Copiar Imagem",
    copiedImageToast: "Imagem copiada para a área de transferência",
    copyTextBtn: "Copiar Texto",
    pasteTextBtn: "Colar Texto",
    copiedTextToast: "Texto copiado",
    pasteBoxPlaceholder: "Toque e cole aqui (Ctrl+V ou segurar → Colar) do WhatsApp ou outro app",
    clipboardMobileFallbackHint: "O navegador bloqueou a leitura direta. Toque na caixa abaixo e escolha Colar.",
  },
  help: {
    navButton: "Ajuda",
    mobileNavItem: "Ajuda & Quick Start",
    drawerTitle: "Central de Ajuda & Quick Start",
    drawerSubtitle: "Simulações animadas da UI, capturas anotadas e dicas adaptativas por experiência",
    searchPlaceholder: "Buscar recursos, compressão de imagens, OCR, FSRS, PDF, backup...",
    experienceLabel: "Seu Nível de Experiência",
    expBeginner: "Iniciante",
    expIntermediate: "Intermediário",
    expAdvanced: "Avançado (Limpo)",
    restoreTipsBtn: "Restaurar Dicas",
    tabQuickStart: "Quick Start",
    tabGuides: "Guias Ilustrados",
    tabDocs: "Documentação",
    tabShortcuts: "Atalhos & FAQ",
    searchMatchesLabel: "resultados",
    allCategoriesLabel: "Todos os Tópicos",
    stepsHeading: "Passo a passo",
    proTipsHeading: "Dicas & Atalhos",
    quickStartProgress: "Concluído",
    quickStartComplete: "Excelente! Fluxo principal dominado.",
    goToScreen: "Ir para tela",
    markDone: "Marcar",
    playSim: "Reproduzir",
    pauseSim: "Pausar",
    simModeLabel: "Simulação Animada",
    annotatedModeLabel: "Captura Anotada",
    tipDismissScreen: "Não mostrar nesta tela",
    tipOpenGuide: "Ver guia ilustrado",
    tipSwitchAdvanced: "Avançado (Limpo)",
    tipsRestoredToast: "Todas as dicas por tela foram reativadas.",
    noSearchMatches: "Nenhum guia ou atalho encontrado para sua busca.",
    deviceFormatLabel: "Formato de Tela",
    deviceAuto: "Auto",
    deviceMobile: "Celular",
    deviceTablet: "Tablet",
    deviceDesktop: "Desktop",
    detectedDeviceHint: "Detectado neste dispositivo",
    realCaptureBadge: "Captura Real do App",
    replicaFallbackBadge: "Prévia Interativa",
  },
  tagsManager: {
    openBtn: "Gerenciar Tags",
    modalTitle: "Gerenciador de Tags Independentes",
    modalSubtitle: "Crie, categorize, renomeie ou remova tags associadas a Questões, Flashcards e Notas de Estudo.",
    createLabel: "Criar Nova Tag",
    namePlaceholder: "Ex: Cardiologia, ECG, Alta-Relevância...",
    categoryLabel: "Categoria",
    catSystem: "Sistema Orgânico",
    catDiscipline: "Disciplina",
    catCustom: "Personalizada",
    saveBtn: "Salvar",
    editBtn: "Editar",
    deleteBtn: "Excluir",
    deleteConfirmTitle: "Excluir esta tag?",
    deleteConfirmDesc: "Ela será desvinculada de todas as questões, flashcards e notas.",
    usageLabel: "Q · Cards · Notas",
    emptyLabel: "Nenhuma tag corresponde à sua busca.",
    filterByTag: "Filtrar por Tag",
    assignTagsLabel: "Tags Vinculadas",
    allTagsFilter: "Todas as Tags",
    searchPlaceholder: "Buscar tags...",
    syncOfficialBtn: "Sincronizar Tags Oficiais USMLE (39)",
    syncOfficialDesc: "Adiciona Disciplinas (13) e Sistemas (26) oficiais e migra padrões antigos sem remover tags customizadas.",
    syncOfficialSuccess: "39 tags oficiais do USMLE sincronizadas.",
    groupSubjects: "Disciplinas (Subjects)",
    groupSystems: "Sistemas (Systems)",
    groupCustom: "Tags Personalizadas",
  },
  checkin: {
    navBtn: "Check-In",
    navCheckOut: "Check-Out",
    modalTitle: "Check-In & Check-Out de Estudo",
    modalSubtitle: "Monitore horas líquidas de estudo por botão rápido, QR Code impresso ou tag NFC na mesa.",
    activeBadge: "Sessão Ativa",
    idleBadge: "Fora de Sessão",
    checkInBtn: "Iniciar Check-In",
    checkOutBtn: "Encerrar & Check-Out",
    elapsedLabel: "Tempo em Sessão",
    stationLabel: "Estação de Estudo",
    activityLabel: "Atividade",
    notesPlaceholder: "Objetivo ou tópico opcional desta sessão...",
    tabOverview: "Check-In & Estações",
    tabQr: "QR Code",
    tabNfc: "Tag NFC",
    tabHistory: "Histórico",
    stationsTitle: "Estações de Estudo Salvas",
    addStationBtn: "Nova Estação",
    stationCodePlaceholder: "Código (ex: MESA-01)",
    stationLabelPlaceholder: "Nome (ex: Mesa de Casa)",
    qrGenTitle: "Gerar Cartão QR da Estação",
    qrScanTitle: "Ler QR Code para Check-In / Out",
    qrStartCamera: "Ler com Câmera",
    qrStopCamera: "Parar Câmera",
    qrUploadImage: "Ler Imagem QR",
    qrDownloadCard: "Baixar Cartão QR",
    qrPrintCard: "Imprimir Cartão",
    qrCopyLink: "Copiar Link de Check-In",
    qrUrlLabel: "Link Direto da Estação",
    nfcTitle: "Leitor e Gravador de Tag NFC",
    nfcSupported: "Web NFC pronto neste navegador. Encoste uma tag NTAG gravável para programar ou alternar o estudo.",
    nfcUnsupported: "Web NFC requer Chrome no Android (HTTPS). No iOS ou Desktop, use QR Code ou o link da estação.",
    nfcReadBtn: "Ativar Leitura NFC",
    nfcStopReadBtn: "Parar Leitura NFC",
    nfcWriteBtn: "Gravar Estação na Tag NFC",
    nfcStatusListening: "Aproxime o celular da tag NFC para registrar Check-In / Check-Out...",
    nfcStatusWritten: "Tag NFC gravada! Encoste nela sempre que iniciar ou encerrar o estudo.",
    historyTitle: "Sessões de Estudo Registradas",
    noSessions: "Nenhuma sessão de check-in concluída ainda.",
    methodButton: "Botão",
    methodQr: "QR Code",
    methodNfc: "Tag NFC",
    methodUrl: "Link",
    analyticsTitle: "Monitoramento de Tempo por Check-In",
    analyticsSubtitle: "Sessões registradas via Botão, QR Code ou Tag NFC.",
    totalSessionsLabel: "Sessões Check-In",
    checkinHoursLabel: "Tempo em Check-In",
    byMethodLabel: "Por Método",
  },
  flashcardPrint: {
    modalTitle: "PDF de Flashcards para Impressão e Recorte",
    modalSubtitle: "Formate grade de cards, marcas de corte/dobra, imagens clínicas e modo frente-e-verso espelhado.",
    scopeLabel: "Cards a Incluir",
    scopeAllFiltered: "Todos os cards do deck selecionado",
    scopeDueOnly: "Somente cards pendentes hoje",
    layoutModeLabel: "Modo de Corte & Impressão",
    modeDuplex: "Frente e Verso (Duplex)",
    modeDuplexDesc: "Páginas ímpares = Frente; páginas pares = Verso espelhado para impressão frente e verso.",
    modeFoldable: "Tira Dobrável (Só 1 lado)",
    modeFoldableDesc: "Frente | Verso lado a lado com linha central pontilhada para cortar e dobrar ao meio.",
    modeSheet: "Folha de Revisão Contínua",
    modeSheetDesc: "Frente e resposta juntas na mesma célula para leitura direta.",
    gridLabel: "Grade por Página",
    grid2x4: "2 × 4 (8 cards)",
    grid2x3: "2 × 3 (6 cards)",
    grid1x3: "1 × 3 (3 cards largos)",
    grid3x4: "3 × 4 (12 cards)",
    grid3x5: "3 × 5 (15 cards)",
    grid4x5: "4 × 5 (20 cards)",
    gridCustom: "Grade Customizada",
    customColsLabel: "Colunas",
    customRowsLabel: "Linhas",
    paperSizeLabel: "Tamanho do Papel",
    optionsLabel: "Conteúdo & Marcas de Corte",
    includeImages: "Incluir imagens do banco e URLs",
    includeCitations: "Incluir citação da fonte no verso",
    revealCloze: "Revelar lacunas Cloze na Frente",
    includeCutMarks: "Linhas pontilhadas de corte e marcas de canto",
    includeHeader: "Cabeçalho com nome do deck e folha",
    frontLabel: "FRENTE",
    backLabel: "VERSO",
    foldLineHint: "Corte nas bordas · Dobre ao meio",
    downloadPdf: "Baixar PDF de Recorte",
    generating: "Gerando PDF...",
    printBtn: "Imprimir Cards",
    previewTitle: "Prévia da Grade na Folha",
    previewHint: "Exibindo a primeira folha. Linhas tracejadas indicam o corte da tesoura ou dobra central.",
    apkgImageSummary: "Pacote Anki (.apkg) gerado com imagens embutidas pronto para importar no Anki Desktop e Mobile.",
  },
  notesBooklet: {
    modalTitle: "Apostila PDF, E-book (.epub) e Artigo Blog (.html)",
    modalSubtitle: "Compile notas avulsas e vinculadas a questões em apostila PDF com sumário, e-book nativo ou artigo formatado para blog.",
    bookTitleLabel: "Título da Apostila / E-book / Artigo",
    authorLabel: "Autor / Turma",
    scopeLabel: "Escopo das Notas",
    scopeAll: "Todas (Avulsas + Notas de Questões)",
    scopeStandalone: "Somente Notas Avulsas",
    scopeQuestion: "Somente Notas de Questões",
    stepFilterLabel: "Filtrar por Prova / Step",
    sortByLabel: "Ordenação dos Capítulos",
    sortStep: "Por Step e Título",
    sortTitle: "Ordem Alfabética (A–Z)",
    sortRecent: "Mais Recentes Primeiro",
    paperSizeLabel: "Papel (para PDF)",
    optionsLabel: "Estrutura & Mídia",
    includeCover: "Capa editorial com timbre do app",
    includeToc: "Sumário automático com nº de página",
    includeImages: "Incluir todas as imagens nos capítulos",
    includeCitations: "Incluir citação bibliográfica nas figuras",
    includeLinkedContext: "Exibir questão vinculada e motivo de erro",
    chaptersLabel: "capítulos",
    tocHeading: "Sumário",
    compiledLocallyLabel: "Compilado offline no SQLite WASM · Imagens e citações preservadas",
    downloadPdf: "Baixar Apostila (.pdf)",
    downloadEpub: "Baixar E-book (.epub)",
    generatingPdf: "Gerando PDF...",
    generatingEpub: "Empacotando EPUB...",
    printBtn: "Imprimir",
    previewTitle: "Prévia da Apostila / Livro",
    emptyWarning: "Nenhuma nota corresponde aos filtros selecionados.",
    filterTagsLabel: "Filtrar por Tags",
    allTagsOption: "Todas as Tags",
    chaptersSelectionLabel: "Capítulos Incluídos",
    selectAllChapters: "Selecionar todos",
    downloadBlogHtml: "Artigo Blog (.html)",
    generatingBlog: "Gerando HTML...",
  },
  notes: {
    attachmentsSectionTitle: "Anexos, Vídeos & Links",
    markdownGuideModal: {
      title: "Guia Rápido de Markdown",
      subtitle: "Referência visual com prévia formatada e inserção em 1 clique.",
      groupEmphasis: "Ênfase de Texto",
      boldLabel: "Negrito",
      italicLabel: "Itálico",
      underlineLabel: "Sublinhado",
      strikeLabel: "Tachado",
      inlineCodeLabel: "Código Inline",
      groupStructure: "Títulos, Listas & Destaques",
      h1Label: "Título Principal (H1)",
      h2Label: "Subtítulo (H2)",
      bulletLabel: "Lista com Marcadores",
      numberedLabel: "Lista Numerada",
      checklistLabel: "Lista de Tarefas",
      quoteLabel: "Citação / Pérola",
      groupTablesLinks: "Tabelas & Referências Cruzadas",
      tableLabel: "Tabela Markdown",
      linkLabel: "Link Externo",
      crossRefLabel: "Link Cruzado ([[Nota:...]])",
      insertBtn: "Inserir",
    },
    mdImportBtn: "Importar .md",
    mdImportTitle: "Importar Arquivos Markdown (.md)",
    mdImportSubtitle: "Envie ou arraste um ou mais arquivos .md para criar ou atualizar notas com tags e pastas.",
    mdImportDropHint: "Arraste arquivos .md aqui ou clique para selecionar",
    mdImportFolderLabel: "Associar à Pasta de Similaridade (opcional)",
    mdImportCollisionLabel: "Se já existir código de referência igual",
    mdImportCollisionCreate: "Criar nova nota",
    mdImportCollisionUpdate: "Atualizar nota existente",
    mdImportConfirmBtn: "Importar Notas Selecionadas",
    mdExportMdBtn: "Baixar .md",
    mdExportZipBtn: "Exportar .zip (MD + Mídia)",
    richPdfBtn: "PDF Completo",
    underlineBtn: "Sublinhar",
    guideBtn: "Guia Markdown",
    attachmentsAddVideoBtn: "Anexar Vídeo (YouTube/Vimeo)",
    attachmentsAddDocBtn: "Anexar PDF / Link",
    attachmentUrlPlaceholder: "https://youtube.com/watch?v=... ou link do documento",
    attachmentTitlePlaceholder: "Título opcional (vazio = não exibido)",
    attachmentDescPlaceholder: "Descrição opcional (vazia = não exibida)",
    attachmentSourcePlaceholder: "Optional source",
    attachmentCommentsPlaceholder: "Comentários / sinopse clínica opcional",
    attachmentTimestampPlaceholder: "Minuto ex: 04:15",
    attachmentSaveBtn: "Adicionar Anexo",
    watchEmbedBtn: "Assistir Aqui",
    openExternalBtn: "Abrir Link",
    backlinksTitle: "Referências Vinculadas & Backlinks",
    linkEntityBtn: "Vincular Nota / Q / Card",
    linkSearchPlaceholder: "Buscar notas, questões ou flashcards para vincular...",
    pdfPreviewTitle: "Pré-visualização e Layout do PDF da Nota",
    pdfPreviewSubtitle: "Ajuste layout dos anexos, transcrições de áudio, metadados e papel antes de gerar o PDF.",
    includeAttachmentMeta: "Incluir título, fonte, descrição e comentários",
    includeAudioTranscripts: "Incluir transcrições das gravações de áudio",
    includeTimestampsLocation: "Incluir data/hora de criação e local",
    includeImagesOption: "Incluir imagens e miniaturas de vídeo",
    includeCitationsOption: "Incluir citações de fonte",
    includeLinkedContextOption: "Incluir questão vinculada e tags",
    downloadPdfBtn: "Baixar PDF (.pdf)",
    printPdfBtn: "Imprimir",
  },
  drafts: {
    navBtn: "Rascunhos",
    autosaveDisabledBadge: "Autosave desligado",
    statusEditing: "Editando...",
    statusSaving: "Salvando rascunho...",
    statusSaved: "Alterações salvas",
    drawerTitle: "Rascunhos Salvos",
    drawerSubtitle: "Retome questões, notas, flashcards ou revisões interrompidas neste dispositivo.",
    tabActive: "Ativos",
    tabArchived: "Arquivados",
    filterAllTypes: "Todos os Tipos",
    typeQuestion: "Questão",
    typeNote: "Nota de Estudo",
    typeFlashcard: "Flashcard",
    typeComment: "Revisão / Comentário",
    emptyState: "Nenhum rascunho nesta categoria ainda.",
    untitledDraft: "Rascunho sem título",
    resumeBtn: "Continuar",
    archiveBtn: "Arquivar",
    unarchiveBtn: "Restaurar",
    deleteBtn: "Excluir rascunho",
    settingsSectionTitle: "Preferências de Edição & Estudo",
    settingsToggle: "Salvar rascunhos automaticamente ao editar (estilo Google Docs)",
    settingsToggleHint: "Salva automaticamente edições em questões, flashcards, notas e comentários no dispositivo sem disparar sincronização em nuvem.",
    purgeArchivedBtn: "Limpar Rascunhos Arquivados",
    activeCountLabel: "rascunhos ativos",
  },
  collectionViews: {
    viewModeLabel: "Modo de Visualização",
    modeList: "Lista",
    modeCards: "Cards",
    modeGrid: "Grade",
    modeTableResponsive: "Tabela Responsiva",
    modeTableCompact: "Tabela Compacta",
    groupByLabel: "Agrupar por",
    expandAllBtn: "Expandir Tudo",
    collapseAllBtn: "Recolher Tudo",
    sortByLabel: "Ordenar",
    columnsBtn: "Colunas",
    savedViewsBtn: "Visões Salvas",
    noSavedViews: "Nenhuma visão salva ainda.",
    saveViewPlaceholder: "Nome da visão...",
    saveViewBtn: "Salvar Visão",
    selectBtn: "Selecionar",
    selectedCountLabel: "selecionados",
    selectAllBtn: "Selecionar Tudo",
    clearSelectionBtn: "Limpar",
    pinBtn: "Fixar",
    unpinBtn: "Desafixar",
    groupNone: "Sem Agrupamento",
    noGroupLabel: "Sem Grupo",
    bulkAssignTag: "+ Tag",
    bulkAssignFolder: "+ Pasta",
    bulkDelete: "Excluir",
    bulkMoveDeck: "Mover Deck",
    bulkUnlock: "Liberar FSRS",
    bulkExport: "Exportar",
    bulkBuildBlock: "Gerar Bloco",
    groupActionBlock: "Gerar Bloco deste Grupo",
    groupActionReview: "Revisar Grupo",
    groupActionExport: "Exportar Grupo",
    sortUpdated: "Atualizados Recentemente",
    sortCreated: "Mais Recentes",
    sortTitle: "Título (A–Z)",
    sortStep: "Prova / Step",
    sortDue: "Vencimento FSRS",
    sortRating: "Avaliação",
  },
  planner: {
    navTitle: "Central de Planejamento & Blocos",
    subtitle: "Faça check-in ao vivo, organize Pastas de Similaridade por tags e monte blocos filtrados do USMLE.",
    foldersTitle: "Pastas de Similaridade (Grupos de Tags)",
    foldersSubtitle: "Agrupe questões e notas com cores, fases do método USMLE e regras de tags.",
    newFolderBtn: "Nova Pasta",
    seedPresetsBtn: "Modelos do Método USMLE",
    folderNamePlaceholder: "Nome da pasta (ex: Cardiologia Fase 2)",
    folderDescPlaceholder: "Descrição opcional...",
    folderScopeAll: "Questões & Notas",
    folderScopeQuestions: "Somente Questões",
    folderScopeNotes: "Somente Notas",
    folderMatchAny: "Qualquer tag (OU)",
    folderMatchAll: "Todas as tags (E)",
    folderPhaseLabel: "Fase do Método USMLE",
    phase1Label: "Fase 1 · Base Conceitual",
    phase2Label: "Fase 2 · QBank Direcionado",
    phase3Label: "Fase 3 · Simulados & Síntese",
    saveFolderBtn: "Salvar Pasta",
    allFoldersChip: "Todas as Pastas",
    buildBlockFromFolder: "Gerar Bloco",
    checkinStationTitle: "Estação de Check-In ao Vivo",
    goalCountLabel: "Meta de Questões na Sessão",
    activeFolderLabel: "Pasta Associada",
  },
  flashcardRules: {
    releaseModeLabel: "Regra de Liberação no Deck FSRS",
    immediate: "Imediato (disponível desde já)",
    on_solve_all: "Liberar todos ao resolver a questão",
    on_solve_limit: "Liberar limite de N cards ao resolver",
    on_incorrect: "Liberar apenas se errar a questão",
    by_option: "Liberar ao marcar alternativa(s) específica(s)",
    limitLabel: "Qtd. para liberar",
    optionsTriggerLabel: "Alternativas gatilho",
    lockedBadge: "Aguardando questão",
    availableFilter: "Disponíveis para Revisão",
    lockedFilter: "Aguardando Questão",
    allFilter: "Todos os Cards",
    unlockNowBtn: "Liberar Agora",
    unlockedToastPrefix: "Flashcards liberados para revisão FSRS:",
    defaultSettingLabel: "Regra Padrão de Liberação FSRS para Cards Vinculados",
  },
};

const ES: UIStrings = {
  ...EN,
  nav: {
    bank: "Banco",
    blocks: "Simulacros",
    activeBlock: "Bloque Activo",
    flashcards: "Flashcards",
    notes: "Notas",
    analytics: "Progreso",
    settings: "Ajustes & Sync",
    newQuestion: "+ Nueva Pregunta",
    newQuestionShort: "+ Nueva",
    more: "Más",
    resumeActiveBlock: "Reanudar Bloque Activo",
    back: "Volver",
    backTo: "Volver a",
  },
  auth: {
    ...EN.auth,
    gateTitle: "Bienvenido a USLME-Colab-Q-bank",
    signInGoogle: "Conectar con Google",
    continueAnonymous: "Continuar en Modo Anónimo",
    signOut: "Cerrar sesión",
    anonymousBadge: "Modo Anónimo",
  },
  blocks: {
    ...EN.blocks,
    builderTab: "Crear Bloque",
    historyTab: "Historial",
  },
  settings: {
    ...EN.settings,
    title: "Preferencias, Prompts y Sincronización",
    langSection: "Idioma y Traducción Bilingüe",
    uiLangLabel: "Idioma de la Interfaz (Por defecto: Inglés)",
    targetLangLabel: "Idioma de Traducción de Preguntas",
  },
  pdfExport: {
    ...EN.pdfExport,
    modalTitle: "Exportar Bloque a PDF",
    modalSubtitle: "Configura columnas, membrete de la app, respuestas, explicaciones y comentarios.",
    exportBtn: "Exportar PDF",
    downloadPdf: "Descargar PDF (.pdf)",
    oneColumn: "1 Columna",
    twoColumns: "2 Columnas",
    answerKeySection: "Hoja de Respuestas",
    answerKeyNone: "Sin respuestas (Examen)",
    answerKeyEnd: "Al final",
    answerKeyInline: "Debajo de cada pregunta",
  },
  media: {
    ...EN.media,
    sectionTitle: "Imagen Clínica y Citación de Fuente",
    localTab: "Comprimida en SQLite",
    urlTab: "URL Externa",
    uploadBtn: "Subir Imagen",
    cameraBtn: "Cámara",
    pasteBtn: "Pegar Imagen",
    cropBtn: "Recortar Área",
    removeImage: "Quitar Imagen",
    downloadToDbBtn: "Descargar y Comprimir en BD",
    citationLabel: "Fuente / Cita (opcional)",
    sourcePrefix: "Fuente",
    copyImageBtn: "Copiar Imagen",
    copiedImageToast: "Imagen copiada al portapapeles",
    copyTextBtn: "Copiar Texto",
    pasteTextBtn: "Pegar Texto",
    copiedTextToast: "Copiado al portapapeles",
    pasteBoxPlaceholder: "Toca y pega aquí (Ctrl+V / Pegar) desde WhatsApp u otra app",
  },
  help: {
    ...EN.help,
    navButton: "Ayuda",
    mobileNavItem: "Ayuda y Quick Start",
    drawerTitle: "Centro de Ayuda y Quick Start",
    experienceLabel: "Nivel de Experiencia",
    expBeginner: "Principiante",
    expIntermediate: "Intermedio",
    expAdvanced: "Avanzado (Limpio)",
    restoreTipsBtn: "Restaurar Consejos",
    tabQuickStart: "Quick Start",
    tabGuides: "Guías Ilustradas",
    tabDocs: "Documentación",
    tabShortcuts: "Atajos y FAQ",
    searchMatchesLabel: "resultados",
    allCategoriesLabel: "Todos los Temas",
    stepsHeading: "Cómo usar",
    proTipsHeading: "Consejos y Atajos",
    goToScreen: "Ir a pantalla",
    tipDismissScreen: "Ocultar en esta pantalla",
    tipOpenGuide: "Ver guía ilustrada",
    deviceFormatLabel: "Formato de Pantalla",
    deviceAuto: "Auto",
    deviceMobile: "Móvil",
    deviceTablet: "Tablet",
    deviceDesktop: "Escritorio",
    detectedDeviceHint: "Detectado en este dispositivo",
    realCaptureBadge: "Captura Real de la App",
    replicaFallbackBadge: "Vista Interactiva",
  },
  tagsManager: {
    ...EN.tagsManager,
    openBtn: "Gestionar Tags",
    modalTitle: "Gestor de Tags Independientes",
    createLabel: "Crear Nuevo Tag",
    saveBtn: "Guardar",
    editBtn: "Editar",
    deleteBtn: "Eliminar",
    filterByTag: "Filtrar por Tag",
    allTagsFilter: "Todos los Tags",
  },
  checkin: {
    ...EN.checkin,
    navBtn: "Check-In",
    navCheckOut: "Check-Out",
    modalTitle: "Check-In y Check-Out de Estudio",
    checkInBtn: "Iniciar Check-In",
    checkOutBtn: "Finalizar Check-Out",
    tabOverview: "Check-In y Estaciones",
    tabHistory: "Historial",
    qrStartCamera: "Escanear con Cámara",
    qrStopCamera: "Detener Cámara",
  },
  flashcardPrint: {
    ...EN.flashcardPrint,
    modalTitle: "PDF de Flashcards Recortables",
    modeDuplex: "Doble Cara (Espejado)",
    modeFoldable: "Tira Plegable (1 Cara)",
    modeSheet: "Hoja de Estudio",
    frontLabel: "FRENTE",
    backLabel: "REVERSO",
    downloadPdf: "Descargar PDF Recortable",
    printBtn: "Imprimir",
  },
  notesBooklet: {
    ...EN.notesBooklet,
    modalTitle: "Cuaderno PDF y E-book (.epub) de Notas",
    tocHeading: "Índice",
    downloadPdf: "Descargar PDF",
    downloadEpub: "Descargar EPUB",
    printBtn: "Imprimir",
  },
  notes: {
    ...EN.notes,
    mdImportBtn: "Importar .md",
    mdExportMdBtn: "Descargar .md",
    richPdfBtn: "PDF Completo",
    underlineBtn: "Subrayar",
    guideBtn: "Guía Markdown",
    attachmentCommentsPlaceholder: "Comentarios / sinopsis clínica opcional",
    pdfPreviewTitle: "Vista Previa y Diseño de PDF",
    downloadPdfBtn: "Descargar PDF (.pdf)",
    printPdfBtn: "Imprimir",
  },
  notesView: {
    ...EN.notesView,
    archiveFilterActive: "Activas",
    archiveFilterArchived: "Archivadas",
    archiveFilterAll: "Todas",
    archiveBtn: "Archivar",
    unarchiveBtn: "Desarchivar",
    archivedBadge: "Archivada",
    createdAtLabel: "Creada",
    locationLabel: "Ubicación",
    detectLocationBtn: "Detectar GPS",
    attachmentLayoutLabel: "Diseño de Adjuntos",
    layoutBelow: "Debajo del texto",
    layoutGrid: "Cuadrícula",
    layoutListRight: "Lista · Derecha",
    layoutListLeft: "Lista · Izquierda",
    offlineOcrBtn: "OCR Offline",
    aiHandwritingOcrBtn: "OCR IA (Manuscrito)",
    aiAnalyzeAttachmentBtn: "Sinopsis IA",
    pdfPreviewBtn: "Vista PDF",
  },
  drafts: {
    ...EN.drafts,
    navBtn: "Borradores",
    statusEditing: "Editando...",
    statusSaving: "Guardando borrador...",
    statusSaved: "Cambios guardados",
    drawerTitle: "Borradores Guardados",
    tabActive: "Activos",
    tabArchived: "Archivados",
    resumeBtn: "Reanudar",
    archiveBtn: "Archivar",
    unarchiveBtn: "Restaurar",
    deleteBtn: "Eliminar",
  },
  collectionViews: {
    ...EN.collectionViews,
    modeList: "Lista",
    modeCards: "Tarjetas",
    modeGrid: "Cuadrícula",
    modeTableResponsive: "Tabla Responsiva",
    modeTableCompact: "Tabla Compacta",
    groupByLabel: "Agrupar por",
    expandAllBtn: "Expandir Todo",
    collapseAllBtn: "Contraer Todo",
    savedViewsBtn: "Vistas Guardadas",
    selectBtn: "Seleccionar",
  },
  planner: {
    ...EN.planner,
    navTitle: "Planificación y Bloques",
    foldersTitle: "Carpetas de Similitud",
  },
  flashcardRules: {
    ...EN.flashcardRules,
    unlockNowBtn: "Desbloquear Ahora",
  },
};

export function getStrings(lang: UILanguage): UIStrings {
  if (lang === "pt-BR") return PT_BR;
  if (lang === "es") return ES;
  return EN;
}
