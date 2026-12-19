import './theme.css';
import './app.css';
import briefingSample from './sample-briefing.json';
import { initLiquidGlass, refreshLiquidGlassTheme } from './liquid-glass.js';
import { initViewer } from './viewer.js';
import {
  buildModelHealth,
  DEFAULT_LOW_CLEARANCE,
  segmentOverlap,
} from './model-health.js';
import {
  MAX_IMPORT_BYTES,
  PUBLIC_SAMPLE,
  clearLastModel,
  deleteLibraryModel,
  fetchArrayBufferWithProgress,
  listLibraryModels,
  parsePropertySidecar,
  pickModelFiles,
  readFileArrayBuffer,
  readLastModel,
  readLibraryModel,
  saveImportedModel,
  setLastModelId,
  updateLibraryLocation,
} from './model-import.js';
import {
  DEFAULT_MATCH_RADIUS,
  formatDistance,
  locateWithAmapMcp,
  matchModelByLocation,
} from './location.js';
import { analyzeImportedModel } from './model-ai.js';
import {
  PIPE_STATUS,
  clearRecords,
  formatRecordTime,
  importRecords,
  listRecords,
  pipeStatusFromRecords,
  saveRecord,
  voidRecord,
} from './records.js';
import { APP_VERSION, BUILD_COMMIT, BUILD_TIME } from './app-meta.js';
import { compressPhotoFile, signatureDataUrl } from './proof-media.js';
import {
  buildQrPrintSheet,
  makeQrCanvas,
  qrPayloadForPipe,
  saveQrPrintSheetAsPdf,
} from './qr-print.js';
import { shareCardImage } from './share-card.js';
import { cameraSupported, preloadQrDecoder, scanImageFile, startQrScan } from './qr-scan.js';
import {
  estimateBase,
  estimateRework,
  formatMoney,
  formatQuantity,
  lookupCostRule,
} from './cost.js';
import changelog from './changelog.json';
import { checkCamera, checkOrientation, checkWebXr, recommendMode } from './ar-support.js';
import {
  chatCompletion,
  fetchModels,
  isAiConfigured,
  readAiConfig,
  saveAiConfig,
} from './chat.js';
import { answerFromFaq } from './local-ai.js';
import { MAX_CHAT_FILES, MAX_CHAT_FILE_BYTES, prepareChatFile } from './chat-files.js';

const root = document.documentElement;
const appShell = document.querySelector('.app');
const statusLine = document.querySelector('#stage-status');
const tabsBar = document.querySelector('.tabs');
const tabThumb = document.querySelector('.tab-thumb');
const tabs = Array.from(document.querySelectorAll('.tab'));
const menuButton = document.querySelector('#menu-button');
const sideMenuLayer = document.querySelector('#side-menu-layer');
const sideMenu = document.querySelector('#side-menu');
const sideMenuCloseButtons = Array.from(document.querySelectorAll('[data-close-side-menu]'));
const settingsEntry = document.querySelector('[data-open-settings]');
const aiEntry = document.querySelector('#ai-entry');
const chatLayer = document.querySelector('#chat-layer');
const chatPanel = document.querySelector('#chat-panel');
const chatBody = document.querySelector('#chat-body');
const chatMessages = document.querySelector('#chat-messages');
const chatEmpty = document.querySelector('#chat-empty');
const chatForm = document.querySelector('#chat-form');
const chatInput = document.querySelector('#chat-input');
const chatSend = document.querySelector('#chat-send');
const chatClear = document.querySelector('#chat-clear');
const chatAttach = document.querySelector('#chat-attach');
const chatFileInput = document.querySelector('#chat-file-input');
const chatAttachmentsWrap = document.querySelector('#chat-attachments');
const chatFileNote = document.querySelector('#chat-file-note');
const chatModelButton = document.querySelector('#chat-model-button');
const chatModelName = document.querySelector('#chat-model-name');
const chatModelSheet = document.querySelector('#chat-model-sheet');
const chatModelListEl = document.querySelector('#chat-model-list');
const chatModelStatus = document.querySelector('#chat-model-status');
const chatModelClose = document.querySelector('#chat-model-close');
const chatModelSettings = document.querySelector('#chat-model-settings');
const chatContext = document.querySelector('#chat-context');
const chatIncludePipe = document.querySelector('#chat-include-pipe');
const chatContextLabel = document.querySelector('#chat-context-label');
const chatCloseButtons = Array.from(document.querySelectorAll('[data-close-chat]'));
const projectName = document.querySelector('#project-name b');
const xrayToggle = document.querySelector('#xray-toggle');
const sectionToggle = document.querySelector('#section-toggle');
const sectionPanel = document.querySelector('#section-panel');
const sectionPeek = document.querySelector('#section-peek');
const sectionPeekText = document.querySelector('#section-peek-text');
const sectionTabs = Array.from(document.querySelectorAll('[data-section-axis]'));
const sectionRange = document.querySelector('#section-range');
const sectionValue = document.querySelector('#section-value');
const sectionLabel = document.querySelector('#section-label');
const zoneFilterToggle = document.querySelector('#zone-filter-toggle');
const zoneFilterOptions = document.querySelector('#zone-filter-options');
const zoneFilterSummary = document.querySelector('#zone-filter-summary');
const zoneFilterTabsWrap = document.querySelector('#zone-filter-tabs');
const zoneFilterNote = document.querySelector('#zone-filter-note');
const zoneFilterButtons = Array.from(document.querySelectorAll('[data-zone-filter]'));
const roamPad = document.querySelector('#roam-pad');
const roamKnob = document.querySelector('#roam-knob');
const roamHud = document.querySelector('#roam-hud');
const roamFloors = document.querySelector('#roam-floors');
const roamViewButtons = Array.from(document.querySelectorAll('[data-roam-view]'));
const roamExit = document.querySelector('#roam-exit');
const rotateHint = document.querySelector('#rotate-hint');
const roamPortraitDismiss = document.querySelector('#roam-portrait-dismiss');
const settingsLayer = document.querySelector('#settings-layer');
const sheet = settingsLayer?.querySelector('.settings-page');
const themeOptions = Array.from(document.querySelectorAll('[data-theme-option]'));
const fontOptions = Array.from(document.querySelectorAll('[data-font-option]'));
const glassInputs = Array.from(document.querySelectorAll('[data-glass-setting]'));
const glassOutputs = Array.from(document.querySelectorAll('[data-glass-output]'));
const resetGlassButton = document.querySelector('[data-reset-glass]');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const sheetTitle = document.querySelector('#sheet-title');
const settingsMenuView = document.querySelector('[data-settings-view="menu"]');
const appearanceView = document.querySelector('[data-settings-view="appearance"]');
const healthSettingsView = document.querySelector('[data-settings-view="health"]');
const petSettingsView = document.querySelector('[data-settings-view="pet"]');
const settingsBack = document.querySelector('[data-settings-back]');
const appearanceEntry = document.querySelector('[data-open-appearance]');
const healthSettingsEntry = document.querySelector('[data-open-health-settings]');
const aiSettingsView = document.querySelector('[data-settings-view="ai"]');
const aiSettingsEntry = document.querySelector('[data-open-ai-settings]');
const aiEndpoint = document.querySelector('#ai-endpoint');
const aiModel = document.querySelector('#ai-model');
const aiKey = document.querySelector('#ai-key');
const aiSave = document.querySelector('#ai-save');
const aiDisable = document.querySelector('#ai-disable');
const aiClear = document.querySelector('#ai-clear');
const aiStatus = document.querySelector('#ai-status');
const aiOpenChat = document.querySelector('#ai-open-chat');
const aiFetchModelsButton = document.querySelector('#ai-fetch-models');
const aiModelsStatus = document.querySelector('#ai-models-status');
const aiModelList = document.querySelector('#ai-model-list');
const aiTabButtons = Array.from(document.querySelectorAll('[data-ai-tab]'));
const aiPanels = Array.from(document.querySelectorAll('[data-ai-panel]'));
const aiVoiceEndpoint = document.querySelector('#ai-voice-endpoint');
const aiVoiceModel = document.querySelector('#ai-voice-model');
const aiVoiceKey = document.querySelector('#ai-voice-key');
const aiVoiceName = document.querySelector('#ai-voice-name');
const aiVoiceSave = document.querySelector('#ai-voice-save');
const aiVoiceStatus = document.querySelector('#ai-voice-status');
const aiEmbeddingEndpoint = document.querySelector('#ai-embedding-endpoint');
const aiEmbeddingModel = document.querySelector('#ai-embedding-model');
const aiEmbeddingKey = document.querySelector('#ai-embedding-key');
const aiEmbeddingSave = document.querySelector('#ai-embedding-save');
const aiEmbeddingStatus = document.querySelector('#ai-embedding-status');
const aiMcpEndpoint = document.querySelector('#ai-mcp-endpoint');
const aiMcpToken = document.querySelector('#ai-mcp-token');
const aiMcpSave = document.querySelector('#ai-mcp-save');
const aiMcpStatus = document.querySelector('#ai-mcp-status');
const startLayer = document.querySelector('#start-layer');
const startPage = startLayer?.querySelector('.start-page');
const startImport = document.querySelector('#start-import');
const startPublic = document.querySelector('#start-public');
const startTeaching = document.querySelector('#start-teaching');
const petSettingsEntry = document.querySelector('[data-open-pet-settings]');
const petSettingToggle = document.querySelector('#pet-setting-toggle');
const petSettingToggleValue = document.querySelector('#pet-setting-toggle-value');
const petVoiceToggle = document.querySelector('#pet-voice-toggle');
const petVoiceToggleValue = document.querySelector('#pet-voice-toggle-value');
const petTutorialReplay = document.querySelector('#pet-tutorial-replay');
const lowClearanceRange = document.querySelector('#low-clearance-range');
const lowClearanceOutput = document.querySelector('#low-clearance-output');
const viewerHost = document.querySelector('#viewer');
const pipeCard = document.querySelector('#pipe-card');
const pipeClose = document.querySelector('#pipe-close');
const pipeName = document.querySelector('#pipe-name');
const pipeSystem = document.querySelector('#pipe-system');
const pipeDiameter = document.querySelector('#pipe-diameter');
const pipeElevation = document.querySelector('#pipe-elevation');
const pipeClearance = document.querySelector('#pipe-clearance');
const pipeAlarm = document.querySelector('#pipe-alarm');
const pipeConflictRow = document.querySelector('#pipe-conflict-row');
const pipeConflict = document.querySelector('#pipe-conflict');
const pipeBriefing = document.querySelector('#pipe-briefing');
const pipeCost = document.querySelector('#pipe-cost');
const pipeCostOpen = document.querySelector('#pipe-cost-open');

const briefingLayer = document.querySelector('#briefing-layer');
const briefingPage = briefingLayer?.querySelector('.page');
const briefingBack = document.querySelector('#briefing-back');
const briefingRecordsButton = document.querySelector('#briefing-records');
const briefingName = document.querySelector('#briefing-name');
const briefingSystem = document.querySelector('#briefing-system');
const briefingDiameter = document.querySelector('#briefing-diameter');
const briefingElevation = document.querySelector('#briefing-elevation');
const briefingClearance = document.querySelector('#briefing-clearance');
const briefingAlarm = document.querySelector('#briefing-alarm');
const briefingConflictRow = document.querySelector('#briefing-conflict-row');
const briefingConflict = document.querySelector('#briefing-conflict');
const briefingList = document.querySelector('#briefing-list');
const briefingState = document.querySelector('#briefing-state');
const briefingConfirm = document.querySelector('#briefing-confirm');
const briefingConfirmNote = document.querySelector('#briefing-confirm-note');
const briefingHistory = document.querySelector('#briefing-history');
const briefingRecordList = document.querySelector('#briefing-record-list');
const briefingVoiceNote = document.querySelector('#briefing-voice-note');
const briefingListen = document.querySelector('#briefing-listen');
const briefingListenLabel = document.querySelector('#briefing-listen-label');
const briefingCaption = document.querySelector('#briefing-caption');
const briefingPause = document.querySelector('#briefing-pause');
const briefingReplay = document.querySelector('#briefing-replay');
const briefingRate = document.querySelector('#briefing-rate');
const briefingHeard = document.querySelector('#briefing-heard');
const briefingShare = document.querySelector('#briefing-share');
const briefingShareLabel = document.querySelector('#briefing-share-label');
const briefingShareStatus = document.querySelector('#briefing-share-status');
const recordSharePrompt = document.querySelector('#record-share-prompt');
const recordShareButton = document.querySelector('#record-share-button');
const recordShareStatus = document.querySelector('#record-share-status');

const recordsLayer = document.querySelector('#records-layer');
const recordsPage = recordsLayer?.querySelector('.page');
const recordsBack = document.querySelector('#records-back');
const recordsGo = document.querySelector('#records-go');
const recordsEmpty = document.querySelector('#records-empty');
const recordsList = document.querySelector('#records-list');
const recordsFootnote = document.querySelector('#records-footnote');
const recordsManage = document.querySelector('#records-manage');
const recordsClear = document.querySelector('#records-clear');
const recordsClearWarn = document.querySelector('#records-clear-warn');
const recordsNoneCount = document.querySelector('#records-none-count');
const recordsBriefedCount = document.querySelector('#records-briefed-count');
const recordsConfirmedCount = document.querySelector('#records-confirmed-count');
const recordsFilters = document.querySelector('#records-filters');
const recordsSearch = document.querySelector('#records-search');
const recordsStatusButtons = Array.from(document.querySelectorAll('[data-record-status]'));
const recordsDate = document.querySelector('#records-date');
const recordsDateClear = document.querySelector('#records-date-clear');
const recordsFilterEmpty = document.querySelector('#records-filter-empty');
const recordsFilterReset = document.querySelector('#records-filter-reset');
const recordsExportBlock = document.querySelector('#records-export-block');
const recordsExportButton = document.querySelector('#records-export');
const recordsExportStatus = document.querySelector('#records-export-status');
const recordsBackup = document.querySelector('#records-backup');
const recordsRestore = document.querySelector('#records-restore');
const recordsRestoreInput = document.querySelector('#records-restore-input');
const recordsBackupStatus = document.querySelector('#records-backup-status');

const qrLayer = document.querySelector('#qr-layer');
const qrPage = qrLayer?.querySelector('.page');
const qrBack = document.querySelector('#qr-back');
const qrEntry = document.querySelector('#qr-entry');
const qrPipeList = document.querySelector('#qr-pipe-list');
const qrEmpty = document.querySelector('#qr-empty');
const qrSelectedCount = document.querySelector('#qr-selected-count');
const qrSelectAll = document.querySelector('#qr-select-all');
const qrSelectNone = document.querySelector('#qr-select-none');
const qrExport = document.querySelector('#qr-export');
const qrStatus = document.querySelector('#qr-status');

const scanLayer = document.querySelector('#scan-layer');
const scanPage = scanLayer?.querySelector('.page');
const scanBack = document.querySelector('#scan-back');
// 扫码入口只在底栏,侧边面板不重复;保留空引用给旧流程兜底
const scanEntry = document.querySelector('#scan-entry');
const recordsEntry = document.querySelector('#records-entry');
const scanVideo = document.querySelector('#scan-video');
const scanStatus = document.querySelector('#scan-status');
const scanRetry = document.querySelector('#scan-retry');
const scanFileButton = document.querySelector('#scan-file-button');
const scanFileInput = document.querySelector('#scan-file-input');
let scanSession = null;
let scanRun = 0;
let scanBusy = false;

const costLayer = document.querySelector('#cost-layer');
const costPage = costLayer?.querySelector('.page');
const costBack = document.querySelector('#cost-back');
const costPipeName = document.querySelector('#cost-pipe-name');
const costFacts = document.querySelector('#cost-facts');
const costValue = document.querySelector('#cost-value');
const costFormula = document.querySelector('#cost-formula');
const costSource = document.querySelector('#cost-source');
const costReworkRows = document.querySelector('#cost-rework-rows');
const costMissing = document.querySelector('#cost-missing');
const costTotal = document.querySelector('#cost-total');
const costDelayDays = document.querySelector('#cost-delay-days');
const costDailyLoss = document.querySelector('#cost-daily-loss');
const costExport = document.querySelector('#cost-export');
const costStatus = document.querySelector('#cost-status');
let costRules = null;
let costRulesReady = false;
let costRulesError = false;
let costExporting = false;

const confirmLayer = document.querySelector('#confirm-layer');
const confirmPage = confirmLayer?.querySelector('.page');
const confirmBack = document.querySelector('#confirm-back');
const confirmTitle = document.querySelector('#confirm-title');
const confirmPipe = document.querySelector('#confirm-pipe');
const confirmCode = document.querySelector('#confirm-code');
const confirmTime = document.querySelector('#confirm-time');
const confirmActor = document.querySelector('#confirm-actor');
const confirmNote = document.querySelector('#confirm-note');
const confirmError = document.querySelector('#confirm-error');
const confirmSave = document.querySelector('#confirm-save');
const confirmNoteHint = document.querySelector('#confirm-note-hint');
const proofFields = document.querySelector('#proof-fields');
const proofPhotoInput = document.querySelector('#proof-photo-input');
const proofPhotoPick = document.querySelector('#proof-photo-pick');
const proofPhotoLabel = document.querySelector('#proof-photo-label');
const proofPhotoPreview = document.querySelector('#proof-photo-preview');
const proofPhotoImage = document.querySelector('#proof-photo-image');
const proofPhotoRemove = document.querySelector('#proof-photo-remove');
const signaturePad = document.querySelector('#signature-pad');
const signaturePlaceholder = document.querySelector('#signature-placeholder');
const signatureClear = document.querySelector('#signature-clear');

const voidLayer = document.querySelector('#void-layer');
const voidPage = voidLayer?.querySelector('.page');
const voidBack = document.querySelector('#void-back');
const voidPipe = document.querySelector('#void-pipe');
const voidStatus = document.querySelector('#void-status');
const voidTime = document.querySelector('#void-time');
const voidActor = document.querySelector('#void-actor');
const voidReason = document.querySelector('#void-reason');
const voidError = document.querySelector('#void-error');
const voidSave = document.querySelector('#void-save');

const aboutLayer = document.querySelector('#about-layer');
const aboutPage = aboutLayer?.querySelector('.page');
const aboutBack = document.querySelector('#about-back');
const aboutEntry = document.querySelector('[data-open-about]');
const appVersion = document.querySelector('#app-version');
const appBuild = document.querySelector('#app-build');
const buildStamp = document.querySelector('#build-stamp');

const pet = document.querySelector('#pet');
const petBody = document.querySelector('#pet-body');
const petImage = document.querySelector('#pet-image');
const petBubble = document.querySelector('#pet-bubble');
const petBubbleText = document.querySelector('#pet-bubble-text');
const petBubbleActions = document.querySelector('#pet-bubble-actions');
const petNext = document.querySelector('#pet-next');
const petSkip = document.querySelector('#pet-skip');
const aboutUpdate = document.querySelector('#about-update');
const aboutUpdateStatus = document.querySelector('#about-update-status');
const aboutChangelog = document.querySelector('#about-changelog');
const aboutChangelogList = document.querySelector('#about-changelog-list');

const manualLayer = document.querySelector('#manual-layer');
const manualPage = manualLayer?.querySelector('.page');
const manualBack = document.querySelector('#manual-back');
const manualEntry = document.querySelector('[data-open-manual]');

const faqLayer = document.querySelector('#faq-layer');
const faqPage = faqLayer?.querySelector('.page');
const faqBack = document.querySelector('#faq-back');
const faqEntry = document.querySelector('#faq-entry');
const faqList = document.querySelector('#faq-list');
const faqStatus = document.querySelector('#faq-status');
let faqItems = null;
let faqPromise = null;

const arLayer = document.querySelector('#ar-layer');
const arPage = arLayer?.querySelector('.page');
const arBack = document.querySelector('#ar-back');
const arEntry = document.querySelector('#ar-entry');
const arSummary = document.querySelector('#ar-summary');
const arDetectRun = document.querySelector('#ar-detect-run');
const arDetectSummary = document.querySelector('#ar-detect-summary');
const arDetectRecommend = document.querySelector('#ar-detect-recommend');
const arCheckXr = document.querySelector('#ar-check-xr');
const arCheckCamera = document.querySelector('#ar-check-camera');
const arCheckOrientation = document.querySelector('#ar-check-orientation');
const arModeStatus = document.querySelector('#ar-mode-status');
const arCameraOpen = document.querySelector('#ar-camera-open');
const arXrOpen = document.querySelector('#ar-xr-open');
const arXrAnchorField = document.querySelector('#ar-xr-anchor-field');
const arXrAnchorSelect = document.querySelector('#ar-xr-anchor');
const arXrNote = document.querySelector('#ar-xr-note');
const arAnchorList = document.querySelector('#ar-anchor-list');
const arAnchorPickButton = document.querySelector('#ar-anchor-pick');
const arAnchorStatus = document.querySelector('#ar-anchor-status');
const arAnchorForm = document.querySelector('#ar-anchor-form');
const arAnchorName = document.querySelector('#ar-anchor-name');
const arAnchorHeight = document.querySelector('#ar-anchor-height');
const arAnchorPicked = document.querySelector('#ar-anchor-picked');
const arAnchorSave = document.querySelector('#ar-anchor-save');
const arAnchorCancel = document.querySelector('#ar-anchor-cancel');
const arAnchorExport = document.querySelector('#ar-anchor-export');

const cameraLayer = document.querySelector('#camera-layer');
const cameraVideo = document.querySelector('#camera-video');
const cameraStage = document.querySelector('#camera-stage');
const cameraClose = document.querySelector('#camera-close');
const cameraStatus = document.querySelector('#camera-status');
const cameraCalibrate = document.querySelector('#camera-calibrate');
const cameraYaw = document.querySelector('#camera-yaw');
const cameraPitch = document.querySelector('#camera-pitch');
const cameraHeight = document.querySelector('#camera-height');
const cameraGyroToggle = document.querySelector('#camera-gyro-toggle');
const cameraScanAnchor = document.querySelector('#camera-scan-anchor');
const cameraHint = document.querySelector('#camera-hint');
const cameraPipe = document.querySelector('#camera-pipe');
const cameraPipeTitle = document.querySelector('#camera-pipe-title');
const cameraPipeFacts = document.querySelector('#camera-pipe-facts');
const cameraPipeClose = document.querySelector('#camera-pipe-close');
let arDetecting = false;
let arResults = { xr: null, camera: null, orientation: null };
const ANCHOR_STORAGE_KEY = 'bimxray-anchors';
let fileAnchors = [];
let anchorLoadPromise = null;
let localAnchors = [];
let pendingAnchor = null;
let anchorPickArmed = false;
let anchorFoundTimer = 0;

let cameraOpen = false;
let cameraStream = null;
let cameraStand = { x: 0, z: 0 };
let cameraBaseYaw = 0.6;
let cameraEyeFloor = 0;
let cameraSensorSeen = false;
let cameraGyroOn = false;
let cameraGyroCalibration = null;
let cameraOrientationHandler = null;
let cameraSensorTimer = 0;
let cameraSensorDelta = { yaw: 0, pitch: 0 };
let cameraReturnPending = false;
// 从 AR 页进来关闭后回 AR 页;从底栏「拍照」进来关闭后回模型
let cameraReturnTarget = 'ar';

const xrLayer = document.querySelector('#xr-layer');
const xrStatus = document.querySelector('#xr-status');
const xrRotateLeft = document.querySelector('#xr-rotate-left');
const xrRotateRight = document.querySelector('#xr-rotate-right');
const xrForward = document.querySelector('#xr-forward');
const xrBack = document.querySelector('#xr-back');
const xrUp = document.querySelector('#xr-up');
const xrDown = document.querySelector('#xr-down');
const xrSave = document.querySelector('#xr-save');
const xrEnd = document.querySelector('#xr-end');
const xrPipe = document.querySelector('#xr-pipe');
const xrPipeTitle = document.querySelector('#xr-pipe-title');
const xrPipeText = document.querySelector('#xr-pipe-text');
const xrPipeClose = document.querySelector('#xr-pipe-close');
const XR_CALIBRATION_KEY = 'bimxray-ar-calibration';
let xrRunning = false;
let xrAnchorNow = null;

const healthLayer = document.querySelector('#health-layer');
const healthPage = healthLayer?.querySelector('.page');
const healthBack = document.querySelector('#health-back');
const healthEntry = document.querySelector('#health-entry');
const healthSummary = document.querySelector('#health-summary');
const healthTotal = document.querySelector('#health-total');
const healthLowCount = document.querySelector('#health-low-count');
const healthMissingCount = document.querySelector('#health-missing-count');
const healthCollisionCount = document.querySelector('#health-collision-count');
const healthThreshold = document.querySelector('#health-threshold');
const healthCollisionSummary = document.querySelector('#health-collision-summary');
const healthCollisionList = document.querySelector('#health-collision-list');
const healthNamingList = document.querySelector('#health-naming-list');
const healthLowSummary = document.querySelector('#health-low-summary');
const healthLowList = document.querySelector('#health-low-list');
const healthMissingSummary = document.querySelector('#health-missing-summary');
const healthMissingList = document.querySelector('#health-missing-list');
const healthExport = document.querySelector('#health-export');
const healthExportStatus = document.querySelector('#health-export-status');
const healthIntro = document.querySelector('#health-intro');

const issuesLayer = document.querySelector('#issues-layer');
const issuesPage = issuesLayer?.querySelector('.page');
const issuesBack = document.querySelector('#issues-back');
const issuesEntry = document.querySelector('#issues-entry');
const issuesIntro = document.querySelector('#issues-intro');
const issuesLowCount = document.querySelector('#issues-low-count');
const issuesCollisionCount = document.querySelector('#issues-collision-count');
const issuesMissingCount = document.querySelector('#issues-missing-count');
const issuesThreshold = document.querySelector('#issues-threshold');
const issuesLowNote = document.querySelector('#issues-low-note');
const issuesLowList = document.querySelector('#issues-low-list');
const issuesCollisionNote = document.querySelector('#issues-collision-note');
const issuesCollisionList = document.querySelector('#issues-collision-list');
const issuesMissingNote = document.querySelector('#issues-missing-note');
const issuesMissingList = document.querySelector('#issues-missing-list');
const issuesExport = document.querySelector('#issues-export');
const issuesExportStatus = document.querySelector('#issues-export-status');

const importLayer = document.querySelector('#import-layer');
const importPage = importLayer?.querySelector('.page');
const importBack = document.querySelector('#import-back');
const importEntry = document.querySelector('#import-entry');
const importSummary = document.querySelector('#import-summary');
const importCurrentName = document.querySelector('#import-current-name');
const importCurrentSource = document.querySelector('#import-current-source');
const importCurrentCount = document.querySelector('#import-current-count');
const importAttribution = document.querySelector('#import-attribution');
const importChoose = document.querySelector('#import-choose');
const importSampleButton = document.querySelector('#import-sample');
const importRestoreSample = document.querySelector('#import-restore-sample');
const importInput = document.querySelector('#import-input');
const importProgress = document.querySelector('#import-progress');
const importProgressBar = document.querySelector('#import-progress-bar');
const importProgressText = document.querySelector('#import-progress-text');
const importCancel = document.querySelector('#import-cancel');
const importError = document.querySelector('#import-error');
const importCacheNote = document.querySelector('#import-cache-note');
const importAi = document.querySelector('#import-ai');
const importAiStatus = document.querySelector('#import-ai-status');
const importAiResult = document.querySelector('#import-ai-result');
const importLocate = document.querySelector('#import-locate');
const importLocateStatus = document.querySelector('#import-locate-status');
const importLibraryNote = document.querySelector('#import-library-note');
const importLibraryList = document.querySelector('#import-library-list');

const THEME_KEY = 'bimxray-theme';
const FONT_KEY = 'bimxray-font';
const GLASS_KEY = 'bimxray-glass';
const LOW_CLEARANCE_KEY = 'bimxray-low-clearance';
const LOW_CLEARANCE_MIN = 1.8;
const LOW_CLEARANCE_MAX = 3;
const LOW_CLEARANCE_STEP = 0.05;

const GLASS_DEFAULTS = {
  frostOpacity: 0.8,
  frostBlur: 16,
  liquidOpacity: null, // null = 跟随当前主题的默认值
  liquidBlur: 16,
};

let glassState = { ...GLASS_DEFAULTS };
let lowClearanceLimit = DEFAULT_LOW_CLEARANCE;
let collisionItems = [];
let collisionState = 'idle'; // idle | busy | ready | skipped | error
let collisionRun = 0;

let viewer = null;
let xrayOn = false;
let sectionOn = false;
let sectionAxis = 'y';
let sectionLimits = null;
let sectionPositions = {};
let sectionHideTimer = 0;

// 精细等级筛选(数据来自 public/data/zones.json)
let zonesData = null;
let zoneFilter = 'all';

// 漫游时剖切条闲置一会儿就收成小按钮,不挡视野
const SECTION_PEEK_DELAY = 4000;
let sectionPeekTimer = 0;
let sectionPeekHideTimer = 0;
let sectionPeekHold = false;

// 点选管线后的信息卡
let pipeCardHideTimer = 0;
let selectedPipeDetail = null;

const MODE_ACTIONS = {
  透视: '拖动旋转 · 点管线看信息',
  漫游: '摇杆走动 · 拖动转头',
  扫码: '扫描交底码或定位点',
  拍照: '打开透视相机',
};

// 当前显示的是哪一份模型。教学样板 / 公开样板 / 本机导入,界面文案跟着换。
let modelState = {
  kind: 'sample',
  name: '教学样板',
  prefix: '教学样板',
  source: '自制教学样板,不是真实项目',
  attribution: null,
  fileName: null,
  libraryId: null,
  mepCount: 0,
  elementCount: 0,
};

let importBusy = false;
let restoringModel = false;
let importRun = 0;
let importAbort = null;
let importCloseTimer = 0;
let importAiRun = 0;
let locateBusy = false;
let libraryModels = [];
let libraryLoading = false;
// 导入成功后的说明(没有属性表、没识别到机电)关掉页面再进来还要看得到
let importNotice = '';

function getActiveTab() {
  return tabs.find((tab) => tab.classList.contains('is-active')) || tabs[0];
}

function moveThumb(tab, animate = true) {
  if (!tabThumb || !tabsBar || !tab) return;

  const tabsRect = tabsBar.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const offsetX = tabRect.left - tabsRect.left - tabsBar.clientLeft;

  if (!animate) {
    tabThumb.style.transition = 'none';
  }

  tabThumb.style.width = `${tabRect.width}px`;
  tabThumb.style.setProperty('--thumb-x', `${offsetX}px`);

  if (!animate) {
    // 强制浏览器先应用新位置,再恢复过渡,避免入场时从 0 滑一下
    void tabThumb.offsetWidth;
    tabThumb.style.transition = '';
  }
}

const ZONE_LABELS = {
  a: '只看 A',
  ab: 'A+B',
  all: '全部',
};

const ZONE_STATUS = {
  a: ZONE_LABELS.a,
  ab: ZONE_LABELS.ab,
};

function withZoneStatus(text) {
  if (!text || !zonesData || zoneFilter === 'all') return text;
  const parts = text.split(' · ');
  parts.splice(1, 0, ZONE_STATUS[zoneFilter] || '');
  return parts.filter(Boolean).join(' · ');
}

function activeStatusText() {
  const mode = getActiveTab()?.dataset.mode;
  let action = MODE_ACTIONS[mode] ?? '';
  if (xrayOn && mode === '透视') action = 'X 光透视 · 点管线看信息';
  if (xrayOn && mode === '漫游') action = 'X 光透视 · 摇杆走动';
  return withZoneStatus([modelState.prefix, action].filter(Boolean).join(' · '));
}

function setActiveTab(activeTab) {
  // 导入模型的楼层和可走范围还没做,先不进漫游
  if (activeTab?.dataset.mode === '漫游' && viewer && !viewer.canRoam?.()) {
    if (statusLine) statusLine.textContent = `${modelState.prefix} · 这个模型暂不支持漫游,先用拖动旋转看`;
    return;
  }
  deselectPipe();
  tabs.forEach((tab) => {
    const isActive = tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  setRoamMode(activeTab?.dataset.mode === '漫游');

  if (statusLine) {
    statusLine.textContent = activeStatusText();
  }

  moveThumb(activeTab, true);
}

function setXray(on) {
  if (!viewer) return;
  xrayOn = on;
  xrayToggle?.setAttribute('aria-pressed', String(on));
  viewer?.setXray(on);
  if (statusLine) statusLine.textContent = activeStatusText();
}

xrayToggle?.addEventListener('click', () => setXray(!xrayOn));

/* ---------- 剖切 ---------- */

function sectionValueText(value) {
  return `${value.toFixed(2)} m`;
}

function syncSectionControls() {
  const config = sectionLimits?.[sectionAxis];
  if (!config) return;

  const position = sectionPositions[sectionAxis];

  if (sectionRange) {
    sectionRange.min = String(config.min);
    sectionRange.max = String(config.max);
    sectionRange.step = String(config.step);
    sectionRange.value = String(position);

    const progress = ((position - config.min) / (config.max - config.min)) * 100;
    sectionRange.style.setProperty('--range-progress', `${clamp(progress, 0, 100)}%`);
  }

  if (sectionLabel) sectionLabel.textContent = config.label;
  if (sectionValue) sectionValue.textContent = sectionValueText(position);

  sectionTabs.forEach((tab) => {
    const isActive = tab.dataset.sectionAxis === sectionAxis;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
}

function applySection() {
  viewer?.setSection(sectionOn, sectionAxis, sectionPositions[sectionAxis]);
  syncSectionControls();
}

function isRoamingNow() {
  return Boolean(appShell?.classList.contains('is-roaming'));
}

function clearSectionPeekTimers() {
  window.clearTimeout(sectionPeekTimer);
  window.clearTimeout(sectionPeekHideTimer);
  sectionPeekTimer = 0;
  sectionPeekHideTimer = 0;
}

function hideSectionPeek() {
  if (!sectionPeek) return;
  sectionPeek.classList.remove('is-visible');
  sectionPeek.hidden = true;
}

function showSectionPanel() {
  if (!sectionPanel) return;
  // 先按“收起”状态排一帧,再加类,展开的过渡才会跑
  sectionPanel.classList.remove('is-visible');
  sectionPanel.hidden = false;
  void sectionPanel.offsetWidth;
  sectionPanel.classList.add('is-visible');
}

function activeSectionTabText() {
  return (
    sectionTabs.find((tab) => tab.dataset.sectionAxis === sectionAxis)?.textContent.trim() || ''
  );
}

function startSectionPeekTimer() {
  window.clearTimeout(sectionPeekTimer);
  sectionPeekTimer = 0;
  if (!sectionOn || !isRoamingNow() || sectionPeekHold) return;
  if (!sectionPanel || sectionPanel.hidden || !sectionPanel.classList.contains('is-visible')) return;
  sectionPeekTimer = window.setTimeout(peekSectionPanel, SECTION_PEEK_DELAY);
}

function peekSectionPanel() {
  if (!sectionOn || !isRoamingNow() || !sectionPanel || !sectionPeek) return;
  if (sectionPanel.hidden) return;

  if (sectionPeekText) {
    sectionPeekText.textContent = `剖切 · ${activeSectionTabText()} ${sectionValueText(sectionPositions[sectionAxis])}`;
  }
  sectionPanel.classList.remove('is-visible');
  sectionPeek.hidden = false;
  void sectionPeek.offsetWidth;
  sectionPeek.classList.add('is-visible');

  // 面板收起动画走完再隐藏,剖面本身保持切开
  sectionPeekHideTimer = window.setTimeout(() => {
    if (sectionOn) sectionPanel.hidden = true;
  }, 360);

  if (sectionPanel.contains(document.activeElement)) {
    sectionPeek.focus({ preventScroll: true });
  }
}

function unpeekSectionPanel() {
  clearSectionPeekTimers();
  hideSectionPeek();
  if (!sectionOn) return;
  showSectionPanel();
  startSectionPeekTimer();
}

sectionPanel?.addEventListener('pointerdown', () => {
  sectionPeekHold = true;
  window.clearTimeout(sectionPeekTimer);
});

sectionPanel?.addEventListener('input', startSectionPeekTimer);
sectionPanel?.addEventListener('keydown', startSectionPeekTimer);
sectionPeek?.addEventListener('click', unpeekSectionPanel);

window.addEventListener('pointerup', () => {
  if (!sectionPeekHold) return;
  sectionPeekHold = false;
  startSectionPeekTimer();
});

window.addEventListener('pointercancel', () => {
  if (!sectionPeekHold) return;
  sectionPeekHold = false;
  startSectionPeekTimer();
});

function setSection(on) {
  if (!viewer) return;
  sectionOn = on;
  sectionToggle?.setAttribute('aria-pressed', String(on));

  if (sectionPanel) {
    window.clearTimeout(sectionHideTimer);
    clearSectionPeekTimers();
    if (on) {
      hideSectionPeek();
      if (sectionPanel.hidden || !sectionPanel.classList.contains('is-visible')) {
        showSectionPanel();
      }
    } else {
      sectionPeekHold = false;
      sectionPanel.classList.remove('is-visible');
      // 等收起动画走完再 display:none,不然看不到缓动
      sectionHideTimer = window.setTimeout(() => {
        if (!sectionOn) sectionPanel.hidden = true;
      }, 360);
    }
  }

  // 开剖切条时先把摇杆松回中间,避免一直往前走
  if (on) resetRoamPad();

  if (on) {
    deselectPipe();
    applySection();
    startSectionPeekTimer();
  } else {
    viewer.setSection(false);
  }
}

sectionToggle?.addEventListener('click', () => setSection(!sectionOn));

sectionTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const axis = tab.dataset.sectionAxis;
    if (!sectionLimits?.[axis]) return;
    sectionAxis = axis;
    syncSectionControls();
    if (sectionOn) viewer?.setSection(true, sectionAxis, sectionPositions[sectionAxis]);
  });
});

sectionRange?.addEventListener('input', () => {
  const value = Number(sectionRange.value);
  if (!Number.isFinite(value)) return;
  sectionPositions[sectionAxis] = value;
  syncSectionControls();
  if (sectionOn) viewer?.setSection(true, sectionAxis, value);
});

/* ---------- 精细等级筛选 ---------- */

function syncZoneFilterButtons() {
  zoneFilterButtons.forEach((button) => {
    const active = button.dataset.zoneFilter === zoneFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function syncZoneFilterSummary() {
  if (!zoneFilterSummary) return;
  if (!zonesData) {
    zoneFilterSummary.textContent = modelState.kind === 'sample' ? '尚未设置区域' : '导入模型不分区';
    return;
  }
  zoneFilterSummary.textContent = ZONE_LABELS[zoneFilter] || ZONE_LABELS.all;
}

function setZoneOptionsOpen(open) {
  if (!zoneFilterToggle || !zoneFilterOptions) return;
  zoneFilterToggle.setAttribute('aria-expanded', String(open));
  zoneFilterOptions.hidden = !open;
}

function setZoneFilter(mode) {
  if (!zonesData) return;
  zoneFilter = mode === 'a' || mode === 'ab' ? mode : 'all';
  syncZoneFilterButtons();
  syncZoneFilterSummary();
  viewer?.setZoneFilter(zoneFilter);
  if (statusLine) statusLine.textContent = activeStatusText();
}

function applyProjectName(name) {
  if (!projectName || typeof name !== 'string') return;
  const trimmed = name.trim();
  if (!trimmed) return;
  projectName.textContent = trimmed;
  projectName.closest('#project-name')?.setAttribute('title', trimmed);
}

async function loadZones() {
  if (!viewer || modelState.kind !== 'sample') return;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/zones.json`, {
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const zones = Array.isArray(data?.zones) ? data.zones : [];
    if (!zones.length) throw new Error('没有区域数据');
    // 等待期间用户可能已经导入了别的模型,这时不要再把教学样板的区域套上去
    if (modelState.kind !== 'sample') return;

    zonesData = data;
    viewer.setZoneLevels(zones);
    applyProjectName(data.model);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = false;
    if (zoneFilterNote) zoneFilterNote.hidden = true;
    setZoneFilter('all');
    if (healthLayer && !healthLayer.hidden) renderHealthPage();
  } catch (error) {
    // 导入模型时不再套教学样板的区域提示
    if (modelState.kind !== 'sample') return;
    // 没有区域数据时只提示,不报错,也不影响模型原来的显示
    console.warn('[zones] 尚未设置区域', error);
    zonesData = null;
    viewer?.setZoneLevels(null);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = true;
    if (zoneFilterNote) zoneFilterNote.hidden = false;
    syncZoneFilterSummary();
    if (statusLine) statusLine.textContent = activeStatusText();
  }
}

// 公开样板等导入模型:按 viewer 识别出的分区类型加载示例分区
async function loadImportedZones(profile, token) {
  if (!viewer || !profile) return;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${profile}-zones.json`, {
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const zones = Array.isArray(data?.zones) ? data.zones : [];
    if (!zones.length) throw new Error('没有区域数据');
    // 等待期间用户可能已经换了别的模型,这时不要再套旧分区
    if (modelState !== token) return;

    zonesData = data;
    viewer.setZoneLevels(zones);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = false;
    if (zoneFilterNote) {
      zoneFilterNote.hidden = false;
      zoneFilterNote.textContent = data.note || '示例分区,不是项目规范。';
    }
    setZoneFilter('all');
    if (healthLayer && !healthLayer.hidden) renderHealthPage();
  } catch (error) {
    if (modelState !== token) return;
    console.warn('[zones] 这个模型没有分区数据', error);
    zonesData = null;
    viewer?.setZoneLevels(null);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = true;
    if (zoneFilterNote) {
      zoneFilterNote.hidden = false;
      zoneFilterNote.textContent = '这个模型没有精细等级分区。';
    }
    syncZoneFilterButtons();
    syncZoneFilterSummary();
    if (statusLine) statusLine.textContent = activeStatusText();
  }
}

zoneFilterToggle?.addEventListener('click', () => {
  const open = zoneFilterToggle.getAttribute('aria-expanded') !== 'true';
  setZoneOptionsOpen(open);
});

zoneFilterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setZoneFilter(button.dataset.zoneFilter);
    setZoneOptionsOpen(false);
  });
});

/* ---------- 点选管线:读类型 / 管径 / 标高 / 净高 ---------- */

function formatMeters(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} m` : '';
}

function setPipeValue(el, text) {
  if (!el) return;
  const missing = !text;
  el.textContent = missing ? '资料里没有' : text;
  el.classList.toggle('is-missing', missing);
}

function formatMillimeters(value) {
  return `${Math.round(value * 1000)} mm`;
}

function formatDiameter(detail) {
  if (detail.type === '矩形风管') {
    if (Number.isFinite(detail.width) && Number.isFinite(detail.height)) {
      return `${formatMillimeters(detail.width)} × ${formatMillimeters(detail.height)}`;
    }
    return '';
  }

  const property = Number.isFinite(detail.diameter) ? detail.diameter : null;
  const geometry = Number.isFinite(detail.geometryDiameter) ? detail.geometryDiameter : null;
  if (!detail.imported) return formatMeters(property);
  if (property !== null && geometry !== null) {
    return Math.abs(property - geometry) > 0.002
      ? `资料 ${formatMillimeters(property)} / 几何 ${formatMillimeters(geometry)}`
      : formatMillimeters(property);
  }
  if (property !== null) return formatMillimeters(property);
  if (geometry !== null) return `资料里没有 / 几何 ${formatMillimeters(geometry)}`;
  return '';
}

function formatElevation(detail) {
  const property = Number.isFinite(detail.elevation) ? detail.elevation : null;
  const geometry = Number.isFinite(detail.geometryElevation) ? detail.geometryElevation : null;
  if (!detail.imported) return formatMeters(property);
  if (property !== null && geometry !== null) {
    return Math.abs(property - geometry) > 0.03
      ? `资料 ${property.toFixed(2)} m / 几何 ${geometry.toFixed(2)} m`
      : formatMeters(property);
  }
  if (property !== null) return formatMeters(property);
  if (geometry !== null) return `资料里没有 / 几何 ${formatMeters(geometry)}`;
  return '';
}

function conflictText(detail) {
  if (!detail.imported || !Array.isArray(detail.conflicts) || detail.conflicts.length === 0) {
    return '';
  }
  return detail.conflicts.join('；');
}

function renderConflict(row, element, detail) {
  const text = conflictText(detail);
  if (row) row.hidden = !text;
  if (element) {
    element.hidden = !text;
    element.textContent = text;
  }
}

function renderPipeCard(detail) {
  if (pipeName) pipeName.textContent = detail.name || '未命名管线';
  setPipeValue(pipeSystem, detail.system);
  setPipeValue(pipeDiameter, formatDiameter(detail));
  setPipeValue(pipeElevation, formatElevation(detail));
  renderConflict(pipeConflictRow, pipeConflict, detail);

  const hasClearance = Number.isFinite(detail.clearance);
  setPipeValue(pipeClearance, formatMeters(detail.clearance));
  const low = hasClearance && Boolean(detail.low);
  pipeClearance?.classList.toggle('is-low', low);
  if (pipeAlarm) {
    pipeAlarm.hidden = !low;
    pipeAlarm.textContent =
      low && Number.isFinite(detail.lowLimit) ? `低于 ${detail.lowLimit.toFixed(2)} m` : '';
  }
  renderPipeCostSummary(detail);
}

function openPipeCard(detail) {
  if (!pipeCard) return;
  window.clearTimeout(pipeCardHideTimer);
  renderPipeCard(detail);
  // 和剖切条一样:先排一帧“收起”状态,再加类,展开才有缓动
  pipeCard.classList.remove('is-visible');
  pipeCard.hidden = false;
  appShell?.classList.add('is-pipe-open');
  void pipeCard.offsetWidth;
  pipeCard.classList.add('is-visible');
  syncChatContext();
}

function closePipeCard() {
  if (!pipeCard || pipeCard.hidden) return;
  pipeCard.classList.remove('is-visible');
  appShell?.classList.remove('is-pipe-open');
  window.clearTimeout(pipeCardHideTimer);
  pipeCardHideTimer = window.setTimeout(() => {
    if (!pipeCard.classList.contains('is-visible')) pipeCard.hidden = true;
  }, 360);
}

function deselectPipe() {
  selectedPipeDetail = null;
  closePipeCard();
  closeBriefingPage();
  viewer?.clearSelection?.();
  syncChatContext();
}

viewerHost?.addEventListener('pipepick', (event) => {
  const detail = event.detail;
  if (!detail) {
    deselectPipe();
    return;
  }
  selectedPipeDetail = detail;
  // 信息卡和剖切条占同一个位置,选中管线时先把剖切条收起来
  if (sectionOn) setSection(false);
  openPipeCard(detail);
  petExplainPipe(detail);
});

pipeClose?.addEventListener('click', deselectPipe);
pipeCostOpen?.addEventListener('click', openCostPage);
costBack?.addEventListener('click', closeCostPage);
costExport?.addEventListener('click', exportCostPdf);
costDelayDays?.addEventListener('input', renderCostPage);
costDailyLoss?.addEventListener('input', renderCostPage);

/* ---------- 桌宠:Clawd 图包、开关、一句话气泡 ---------- */

const PET_STORAGE_KEY = 'bimxray-pet';
const PET_TUTORIAL_KEY = 'bimxray-pet-tutorial';
const PET_VOICE_KEY = 'bimxray-pet-voice';
// 换图不用改代码:public/pet/ 里放 pet.png 或 pet.webp 会自动优先显示
const PET_ART_CANDIDATES = ['pet/pet.png', 'pet/pet.webp'];
// 用户提供的 Clawd 图包:六个状态各一张 GIF,同名 PNG 给减少动态效果时用
const PET_ART_STATES = ['idle', 'happy', 'sleeping', 'thinking', 'walk', 'working'];
const PET_ART_VERSION = '20261217';
const petMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const PET_TUTORIAL_STEPS = [
  '先用一根手指转动、两根手指缩放，看看这个房间。',
  '点顶栏的眼睛按钮，墙体和地板变透明，就能看到管线。',
  '点任意一根管线，我会说出类型、管径和标高；没有的会说资料里没有。',
  '底部「漫游」可以走进房间，走到矮管线下面我会提醒你小心头。',
  '侧边面板里有模型体检、交底二维码和扫码定位。',
  '双击我，可以打开 AI 助手问问题。接口和 Key 在设置 → AI 助手里自己填。',
];
let petEnabled = true;
let petBubbleTimer = 0;
let petTutorialActive = false;
let petTutorialIndex = 0;
let petVoiceEnabled = false;
let petVoiceUtterance = null;
let petRoamTimer = 0;
let petRoamKey = '';
let petHealthKey = '';
let petLayerVisible = true;

// 桌宠交互按 clawd-on-desk 的思路做:可拖动、双击贴边、闲置会睡、有状态动画。
// 只借鉴交互,没有拷贝它的 AGPL 代码;图包由用户提供并确认有授权,见 public/pet/来源.md。
// v2:默认位置改成趴在底栏第四个图标上方,旧版拖过的位置不再沿用
const PET_POSITION_KEY = 'bimxray-pet-position-v2';
const PET_SIZE = 56;
const PET_SLEEP_DELAY = 45000;
let petSleepTimer = 0;
let petReactionTimer = 0;
let petLastTapAt = 0;
let petDrag = null;
let petSuppressClick = false;
let petArtMode = 'gif';
let petArtState = '';

function readPetPosition() {
  try {
    const raw = localStorage.getItem(PET_POSITION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return null;
    return { x: data.x, y: data.y };
  } catch (error) {
    return null;
  }
}

function persistPetPosition(position) {
  try {
    if (position) localStorage.setItem(PET_POSITION_KEY, JSON.stringify(position));
  } catch (error) {}
}

function petPlacementClasses() {
  if (!pet || !appShell) return;
  const rect = appShell.getBoundingClientRect();
  const center = pet.offsetLeft + PET_SIZE / 2;
  pet.classList.toggle('is-left', center < rect.width / 2);
  pet.classList.toggle('is-right', center >= rect.width / 2);
  pet.classList.toggle('is-flip', pet.offsetTop < 120);
}

function setPetPosition(x, y, { persist = true } = {}) {
  if (!pet || !appShell) return null;
  const rect = appShell.getBoundingClientRect();
  const maxX = Math.max(8, rect.width - PET_SIZE - 8);
  const maxY = Math.max(8, rect.height - PET_SIZE - 8);
  const nextX = Math.min(Math.max(8, x), maxX);
  const nextY = Math.min(Math.max(8, y), maxY);
  pet.classList.add('is-placed');
  pet.style.left = `${nextX}px`;
  pet.style.top = `${nextY}px`;
  petPlacementClasses();
  if (persist) persistPetPosition({ x: nextX, y: nextY });
  return { x: nextX, y: nextY };
}

function restorePetPosition() {
  const position = readPetPosition();
  if (!position) return;
  setPetPosition(position.x, position.y, { persist: false });
}

function schedulePetSleep(delay = PET_SLEEP_DELAY) {
  window.clearTimeout(petSleepTimer);
  petSleepTimer = 0;
  if (!petEnabled || !pet || petTutorialActive || petDrag) return;
  petSleepTimer = window.setTimeout(() => {
    if (!petEnabled || !pet || petTutorialActive || petDrag) return;
    if (petBubble && !petBubble.hidden) {
      schedulePetSleep(15000);
      return;
    }
    pet.classList.add('is-sleeping');
    syncPetArt();
  }, delay);
}

function wakePet() {
  if (!pet) return false;
  const wasSleeping = pet.classList.contains('is-sleeping');
  pet.classList.remove('is-sleeping');
  syncPetArt();
  if (petEnabled) schedulePetSleep();
  return wasSleeping;
}

function petReact(kind, duration = 900) {
  if (!petEnabled || !pet || petTutorialActive) return;
  if (!['happy', 'alert', 'thinking'].includes(kind)) return;
  wakePet();
  window.clearTimeout(petReactionTimer);
  pet.classList.remove('is-happy', 'is-alert', 'is-thinking');
  void pet.offsetWidth;
  pet.classList.add(`is-${kind}`);
  syncPetArt();
  petReactionTimer = window.setTimeout(() => {
    pet.classList.remove(`is-${kind}`);
    syncPetArt();
  }, duration);
}

function handlePetPointerDown(event) {
  if (!petEnabled || !pet || !petBody) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  pet.classList?.remove('is-sleeping');
  syncPetArt();
  const rect = appShell?.getBoundingClientRect();
  const petRect = pet.getBoundingClientRect();
  if (!rect) return;
  const left = petRect.left - rect.left;
  const top = petRect.top - rect.top;
  if (!pet.classList.contains('is-placed')) {
    pet.classList.add('is-placed');
    pet.style.left = `${left}px`;
    pet.style.top = `${top}px`;
    petPlacementClasses();
  }
  petDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left,
    top,
    moved: false,
  };
  pet.classList.add('is-dragging');
  syncPetArt();
  window.clearTimeout(petSleepTimer);
  try {
    petBody.setPointerCapture(event.pointerId);
  } catch (error) {}
}

function handlePetPointerMove(event) {
  if (!petDrag || event.pointerId !== petDrag.pointerId) return;
  const dx = event.clientX - petDrag.startX;
  const dy = event.clientY - petDrag.startY;
  if (!petDrag.moved && Math.hypot(dx, dy) < 6) return;
  petDrag.moved = true;
  setPetPosition(petDrag.left + dx, petDrag.top + dy, { persist: false });
}

function handlePetPointerUp(event) {
  if (!petDrag || event.pointerId !== petDrag.pointerId) return;
  const moved = petDrag.moved;
  petDrag = null;
  pet.classList.remove('is-dragging');
  syncPetArt();
  try {
    petBody?.releasePointerCapture(event.pointerId);
  } catch (error) {}
  if (moved) {
    petSuppressClick = true;
    window.setTimeout(() => {
      petSuppressClick = false;
    }, 420);
    persistPetPosition({ x: pet.offsetLeft, y: pet.offsetTop });
    petPlacementClasses();
    schedulePetSleep();
  }
}

petBody?.addEventListener('pointerdown', handlePetPointerDown);
petBody?.addEventListener('pointermove', handlePetPointerMove);
petBody?.addEventListener('pointerup', handlePetPointerUp);
petBody?.addEventListener('pointercancel', handlePetPointerUp);

window.addEventListener('resize', () => {
  if (pet?.classList.contains('is-placed')) {
    setPetPosition(pet.offsetLeft, pet.offsetTop, { persist: false });
  }
});

function readPetEnabled() {
  try {
    return localStorage.getItem(PET_STORAGE_KEY) !== 'off';
  } catch (error) {
    return true;
  }
}

function readPetVoice() {
  try {
    return localStorage.getItem(PET_VOICE_KEY) === 'on';
  } catch (error) {
    return false;
  }
}

function petTutorialSeen() {
  try {
    return localStorage.getItem(PET_TUTORIAL_KEY) === 'done';
  } catch (error) {
    return false;
  }
}

function markPetTutorialSeen() {
  try {
    localStorage.setItem(PET_TUTORIAL_KEY, 'done');
  } catch (error) {}
}

function hidePetBubble() {
  window.clearTimeout(petBubbleTimer);
  petBubbleTimer = 0;
  if (petBubble) petBubble.hidden = true;
  if (petBubbleActions) petBubbleActions.hidden = true;
  if (petEnabled) schedulePetSleep();
}

function petSpeak(text) {
  if (!petVoiceEnabled || !text || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = chineseVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = 'zh-CN';
    }
    utterance.rate = 1;
    petVoiceUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  } catch (error) {}
}

function petSay(text, { duration = 4800, actions = false, tutorial = false } = {}) {
  if (!petEnabled || !petBubble || !petBubbleText) return;
  // 新手教程优先,别的提示等教程结束再说话
  if (petTutorialActive && !tutorial) return;
  if (!text) {
    hidePetBubble();
    return;
  }
  wakePet();
  window.clearTimeout(petBubbleTimer);
  petBubbleText.textContent = text;
  petBubble.hidden = false;
  if (petBubbleActions) petBubbleActions.hidden = !actions;
  if (duration > 0 && !actions) {
    petBubbleTimer = window.setTimeout(() => {
      if (petBubble) petBubble.hidden = true;
    }, duration);
  }
  petSpeak(text);
}

function syncPetSettingsUI() {
  if (petSettingToggle) petSettingToggle.setAttribute('aria-pressed', petEnabled ? 'true' : 'false');
  if (petSettingToggleValue) petSettingToggleValue.textContent = petEnabled ? '开' : '关';
  if (petVoiceToggle) petVoiceToggle.setAttribute('aria-pressed', petVoiceEnabled ? 'true' : 'false');
  if (petVoiceToggleValue) petVoiceToggleValue.textContent = petVoiceEnabled ? '开' : '关';
}

function setPetEnabled(on, { persist = true, quiet = false } = {}) {
  petEnabled = Boolean(on);
  if (persist) {
    try {
      localStorage.setItem(PET_STORAGE_KEY, petEnabled ? 'on' : 'off');
    } catch (error) {}
  }
  if (pet) pet.hidden = !petEnabled;
  if (!petEnabled) {
    window.clearTimeout(petSleepTimer);
    petSleepTimer = 0;
    pet?.classList.remove('is-sleeping', 'is-happy', 'is-alert', 'is-thinking');
    hidePetBubble();
    stopPetRoamWatch();
  } else {
    schedulePetSleep();
  }
  syncPetArt();
  syncPetSettingsUI();
  if (petEnabled && !quiet) {
    if (!petTutorialSeen()) {
      window.setTimeout(() => startPetTutorial(), 900);
    } else {
      petSay('双击我，打开 AI 助手。');
    }
  }
}

function setPetVoiceEnabled(on, { persist = true, test = false } = {}) {
  petVoiceEnabled = Boolean(on);
  if (persist) {
    try {
      localStorage.setItem(PET_VOICE_KEY, petVoiceEnabled ? 'on' : 'off');
    } catch (error) {}
  }
  if (!petVoiceEnabled && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (error) {}
    petVoiceUtterance = null;
  }
  syncPetSettingsUI();
  if (test) {
    petSay(petVoiceEnabled ? '语音已打开，提示会读出来。' : '语音已关闭。');
  }
}

function renderPetTutorialStep() {
  const step = PET_TUTORIAL_STEPS[petTutorialIndex] || '';
  const last = petTutorialIndex >= PET_TUTORIAL_STEPS.length - 1;
  if (petNext) petNext.textContent = last ? '知道了' : '下一步';
  petSay(step, { duration: 0, actions: true, tutorial: true });
}

function startPetTutorial({ force = false } = {}) {
  if (petTutorialActive) {
    renderPetTutorialStep();
    return;
  }
  if (!force && petTutorialSeen()) return;
  if (!petEnabled) {
    if (!force) return;
    setPetEnabled(true, { quiet: true });
  }
  petReact('happy');
  petTutorialActive = true;
  petTutorialIndex = 0;
  // 指引只在第一次打开时自动出现：一开始就记下，关掉页面也不会再来一遍。
  // 想重看可以在 设置 → 桌宠与指引 里点「重看新手引导」。
  markPetTutorialSeen();
  syncPetArt();
  renderPetTutorialStep();
}

function finishPetTutorial() {
  petTutorialActive = false;
  markPetTutorialSeen();
  hidePetBubble();
  syncPetArt();
  schedulePetSleep();
}

function advancePetTutorial() {
  if (!petTutorialActive) return;
  if (petTutorialIndex >= PET_TUTORIAL_STEPS.length - 1) {
    finishPetTutorial();
    return;
  }
  petTutorialIndex += 1;
  renderPetTutorialStep();
}

// 页面层打开时桌宠让位;只有模型体检页留它,用来播报结果
function syncPetLayerVisibility() {
  if (!pet) return;
  const layers = Array.from(document.querySelectorAll('.page-layer')).filter((layer) => !layer.hidden);
  const chatOpen = Boolean(chatLayer && !chatLayer.hidden);
  const blocked = chatOpen || layers.some((layer) => layer !== healthLayer);
  const overPage = !blocked && layers.includes(healthLayer);
  pet.classList.toggle('is-under-layer', blocked);
  pet.classList.toggle('is-over-page', overPage);
  petLayerVisible = !blocked;
  if (!petLayerVisible) hidePetBubble();
}

function petExplainPipe(detail) {
  if (!detail) return;
  const missing = '资料里没有';
  const system = (detail.system || detail.type || '').trim();
  const diameter = formatDiameter(detail) || missing;
  const elevation = formatElevation(detail) || missing;
  const head = system ? `这根是${system}` : `这根管线的类型${missing}`;
  let text = `${head}，管径 ${diameter}，标高 ${elevation}`;
  if (Number.isFinite(detail.clearance)) {
    text += `，净高 ${formatMeters(detail.clearance)}`;
  }
  petReact('thinking');
  petSay(`${text}。`, { duration: 5600 });
}

function petReportHealth() {
  if (!petEnabled || petTutorialActive) return;
  if (!petLayerVisible || !healthLayer || healthLayer.hidden) return;
  if (!viewer?.getPipeRecords) {
    petSay('这台设备读不到模型，暂时不能体检。');
    return;
  }
  const info = viewer.getModelInfo?.();
  if (info?.kind === 'imported' && !info.floors?.length) {
    petSay('这个模型没有楼板标高，算不出净高。');
    return;
  }
  const report = buildModelHealth(viewer.getPipeRecords(), lowClearanceLimit);
  const collisionText =
    collisionState === 'ready'
      ? `疑似碰撞 ${collisionItems.length} 处`
      : '疑似碰撞还在算';
  const key = `${report.lowClearance.count}|${report.missing.count}|${collisionItems.length}|${collisionState}`;
  if (key === petHealthKey) return;
  petHealthKey = key;
  petReact('happy', 1100);
  petSay(
    `体检完成：低净高 ${report.lowClearance.count} 处，缺失属性 ${report.missing.count} 处，${collisionText}。全部要人工复核。`,
    { duration: 7600 },
  );
}

function stopPetRoamWatch() {
  window.clearInterval(petRoamTimer);
  petRoamTimer = 0;
  petRoamKey = '';
}

function startPetRoamWatch() {
  stopPetRoamWatch();
  petRoamTimer = window.setInterval(() => {
    if (!petEnabled || !viewer?.getRoamPose?.().on) {
      stopPetRoamWatch();
      return;
    }
    const nearby = viewer.getNearbyLowPipes?.(1.8) || [];
    const hit = nearby[0];
    if (!hit) {
      petRoamKey = '';
      return;
    }
    if (hit.key === petRoamKey) return;
    petRoamKey = hit.key;
    const clearance = Number(hit.clearance);
    if (!Number.isFinite(clearance)) return;
    petReact('alert', 1200);
    petSay(`这里只有 ${clearance.toFixed(2)} 米，小心头。`);
  }, 700);
}

function petArtSource(state) {
  const ext = petMotionQuery?.matches ? 'png' : 'gif';
  return `${import.meta.env.BASE_URL}pet/${state}.${ext}?v=${PET_ART_VERSION}`;
}

function resolvePetArtState() {
  if (!pet) return 'idle';
  if (pet.classList.contains('is-sleeping')) return 'sleeping';
  if (pet.classList.contains('is-happy')) return 'happy';
  if (pet.classList.contains('is-thinking')) return 'thinking';
  if (pet.classList.contains('is-alert')) return 'idle';
  if (pet.classList.contains('is-dragging')) return 'walk';
  if (petTutorialActive) return 'working';
  if (appShell?.classList.contains('is-roaming')) return 'walk';
  return 'idle';
}

function syncPetArt() {
  if (!pet || !petImage || petArtMode !== 'gif') return;
  const state = resolvePetArtState();
  if (state === petArtState) return;
  petArtState = state;
  pet.classList.add('is-gif');
  petImage.src = petArtSource(state);
}

function preloadPetArt() {
  if (petArtMode !== 'gif') return;
  PET_ART_STATES.forEach((state) => {
    const image = new Image();
    image.src = petArtSource(state);
  });
}

function loadPetArt() {
  if (!petImage) return;
  const base = import.meta.env.BASE_URL;
  let index = 0;
  const tryNext = () => {
    if (index >= PET_ART_CANDIDATES.length) {
      petArtMode = 'gif';
      pet.classList.add('is-gif');
      syncPetArt();
      preloadPetArt();
      return;
    }
    const source = `${base}${PET_ART_CANDIDATES[index]}`;
    index += 1;
    const probe = new Image();
    probe.onload = () => {
      petArtMode = 'single';
      petArtState = '';
      pet.classList.remove('is-gif');
      petImage.src = source;
    };
    probe.onerror = tryNext;
    probe.src = source;
  };
  tryNext();
}

petImage?.addEventListener('error', () => {
  if (petArtMode !== 'gif') return;
  petArtMode = 'single';
  petArtState = '';
  pet.classList.remove('is-gif');
  petImage.src = `${import.meta.env.BASE_URL}pet/pet.svg?v=${PET_ART_VERSION}`;
});

petMotionQuery?.addEventListener?.('change', () => {
  if (petArtMode !== 'gif') return;
  const current = petArtState || 'idle';
  petArtState = '';
  petImage.src = petArtSource(current);
  preloadPetArt();
});

petBody?.addEventListener('click', () => {
  if (petSuppressClick) {
    petSuppressClick = false;
    return;
  }
  if (pet.classList.contains('is-sleeping')) {
    wakePet();
    petSay('醒了。双击我，打开 AI 助手。');
    petLastTapAt = Date.now();
    return;
  }
  if (petTutorialActive) {
    advancePetTutorial();
    return;
  }
  const now = Date.now();
  if (now - petLastTapAt < 500) {
    petLastTapAt = 0;
    openChatDrawer(petBody);
    return;
  }
  petLastTapAt = now;
  wakePet();
});

petNext?.addEventListener('click', advancePetTutorial);
petSkip?.addEventListener('click', finishPetTutorial);

petSettingToggle?.addEventListener('click', () => {
  setPetEnabled(!petEnabled);
});

petVoiceToggle?.addEventListener('click', () => {
  setPetVoiceEnabled(!petVoiceEnabled, { test: true });
});

petTutorialReplay?.addEventListener('click', () => {
  closeSettings();
  window.setTimeout(() => startPetTutorial({ force: true }), 480);
});

/* ---------- AI 助手:全屏聊天、接口设置 ---------- */

const CHAT_SYSTEM_PROMPT =
  '你是《透视筑检》的 AI 助手,面向施工现场和 BIM 交底。只回答 BIM、隐蔽工程、施工交底和本应用使用相关的问题。' +
  '不得编造模型里没有的管径、标高、走向、造价或现场数据;没有的数据就写「资料里没有」。' +
  'AR 只是示意,不能当施工放线依据;交底记录只是过程证据,不证明安装合格,也不防篡改。' +
  '回答用简体中文,先给结论,尽量短;涉及安全或规范时提醒以图纸、规范和现场核对为准。';

let aiConfig = readAiConfig();
let chatPending = false;
let chatCloseTimer = 0;
let chatReturnFocus = null;
let chatHistory = [];
let chatFrozenHeight = 0;
let chatFrozenBodyHeight = 0;
let chatKeyboardFrame = 0;
let chatAttachments = [];
let chatModelList = [];
let chatModelListEndpoint = '';
let chatModelLoading = false;
let chatFilesBusy = false;

function syncAiStatus() {
  syncChatModelLabel();
  if (!aiStatus) return;
  if (isAiConfigured(aiConfig)) {
    aiStatus.textContent = `已启用：${aiConfig.model}。`;
  } else if (aiConfig.endpoint || aiConfig.model || aiConfig.key) {
    aiStatus.textContent = '未启用。';
  } else {
    aiStatus.textContent = '未配置。';
  }
}

function sectionHasValues(section) {
  return Boolean(section && Object.values(section).some((value) => String(value || '').trim()));
}

function syncSectionStatus(element, section) {
  if (!element) return;
  element.textContent = sectionHasValues(section) ? '已保存。' : '未配置。';
}

function showAiPanel(name) {
  for (const button of aiTabButtons) {
    const active = button.dataset.aiTab === name;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  }
  for (const panel of aiPanels) {
    panel.hidden = panel.dataset.aiPanel !== name;
  }
}

function setAiModelsStatus(text) {
  if (!aiModelsStatus) return;
  aiModelsStatus.textContent = text || '';
  aiModelsStatus.hidden = !text;
}

function renderAiModels(models) {
  if (!aiModelList) return;
  aiModelList.replaceChildren();
  for (const id of models) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'ai-model-row';
    row.textContent = id;
    row.addEventListener('click', () => {
      if (aiModel) aiModel.value = id;
      setAiModelsStatus(`已选 ${id}。`);
    });
    aiModelList.append(row);
  }
  aiModelList.hidden = !models.length;
}

async function fetchAiModelList() {
  const endpoint = aiEndpoint?.value.trim() || '';
  const key = aiKey?.value.trim() || '';
  if (!endpoint || !key) {
    setAiModelsStatus('先填接口地址和 Key。');
    return;
  }
  if (aiFetchModelsButton) aiFetchModelsButton.disabled = true;
  setAiModelsStatus('正在拉取…');
  if (aiModelList) {
    aiModelList.replaceChildren();
    aiModelList.hidden = true;
  }
  try {
    const models = await fetchModels({ endpoint, key });
    renderAiModels(models);
    setAiModelsStatus(`共 ${models.length} 个。点一个填进模型名。`);
  } catch (error) {
    setAiModelsStatus(error?.message || '拉取失败。');
  } finally {
    if (aiFetchModelsButton) aiFetchModelsButton.disabled = false;
  }
}

function fillAiSettings() {
  aiConfig = readAiConfig();
  if (aiEndpoint) aiEndpoint.value = aiConfig.endpoint || '';
  if (aiModel) aiModel.value = aiConfig.model || '';
  if (aiKey) aiKey.value = aiConfig.key || '';
  if (aiVoiceEndpoint) aiVoiceEndpoint.value = aiConfig.voice?.endpoint || '';
  if (aiVoiceModel) aiVoiceModel.value = aiConfig.voice?.model || '';
  if (aiVoiceKey) aiVoiceKey.value = aiConfig.voice?.key || '';
  if (aiVoiceName) aiVoiceName.value = aiConfig.voice?.voice || '';
  if (aiEmbeddingEndpoint) aiEmbeddingEndpoint.value = aiConfig.embedding?.endpoint || '';
  if (aiEmbeddingModel) aiEmbeddingModel.value = aiConfig.embedding?.model || '';
  if (aiEmbeddingKey) aiEmbeddingKey.value = aiConfig.embedding?.key || '';
  if (aiMcpEndpoint) aiMcpEndpoint.value = aiConfig.mcp?.endpoint || '';
  if (aiMcpToken) aiMcpToken.value = aiConfig.mcp?.token || '';
  syncAiStatus();
  syncSectionStatus(aiVoiceStatus, aiConfig.voice);
  syncSectionStatus(aiEmbeddingStatus, aiConfig.embedding);
  syncSectionStatus(aiMcpStatus, aiConfig.mcp);
  setAiModelsStatus('');
  if (aiModelList) {
    aiModelList.replaceChildren();
    aiModelList.hidden = true;
  }
}

function saveAiSettings() {
  const next = {
    ...aiConfig,
    enabled: true,
    endpoint: aiEndpoint?.value.trim() || '',
    model: aiModel?.value.trim() || '',
    key: aiKey?.value.trim() || '',
  };
  if (!next.endpoint || !next.model || !next.key) {
    if (aiStatus) aiStatus.textContent = '接口地址、模型名和 Key 都要填。';
    return;
  }
  if (!/^https?:\/\//i.test(next.endpoint)) {
    if (aiStatus) aiStatus.textContent = '接口地址要以 http:// 或 https:// 开头。';
    return;
  }
  try {
    aiConfig = saveAiConfig(next);
  } catch (error) {
    if (aiStatus) aiStatus.textContent = '保存失败：浏览器不允许写本机存储。';
    return;
  }
  chatModelList = [];
  chatModelListEndpoint = '';
  syncAiStatus();
  syncChatEmpty();
  if (aiStatus) aiStatus.textContent = '已保存并启用。';
}

function saveAiVoice() {
  const endpoint = aiVoiceEndpoint?.value.trim() || '';
  if (endpoint && !/^https?:\/\//i.test(endpoint)) {
    if (aiVoiceStatus) aiVoiceStatus.textContent = '接口地址要以 http:// 或 https:// 开头。';
    return;
  }
  const voice = {
    endpoint,
    model: aiVoiceModel?.value.trim() || '',
    key: aiVoiceKey?.value.trim() || '',
    voice: aiVoiceName?.value.trim() || '',
  };
  try {
    aiConfig = saveAiConfig({ ...aiConfig, voice });
  } catch (error) {
    if (aiVoiceStatus) aiVoiceStatus.textContent = '保存失败。';
    return;
  }
  syncSectionStatus(aiVoiceStatus, aiConfig.voice);
}

function saveAiEmbedding() {
  const endpoint = aiEmbeddingEndpoint?.value.trim() || '';
  if (endpoint && !/^https?:\/\//i.test(endpoint)) {
    if (aiEmbeddingStatus) aiEmbeddingStatus.textContent = '接口地址要以 http:// 或 https:// 开头。';
    return;
  }
  const embedding = {
    endpoint,
    model: aiEmbeddingModel?.value.trim() || '',
    key: aiEmbeddingKey?.value.trim() || '',
  };
  try {
    aiConfig = saveAiConfig({ ...aiConfig, embedding });
  } catch (error) {
    if (aiEmbeddingStatus) aiEmbeddingStatus.textContent = '保存失败。';
    return;
  }
  syncSectionStatus(aiEmbeddingStatus, aiConfig.embedding);
}

function saveAiMcp() {
  const endpoint = aiMcpEndpoint?.value.trim() || '';
  if (endpoint && !/^https?:\/\//i.test(endpoint)) {
    if (aiMcpStatus) aiMcpStatus.textContent = '服务器地址要以 http:// 或 https:// 开头。';
    return;
  }
  const mcp = {
    endpoint,
    token: aiMcpToken?.value.trim() || '',
  };
  try {
    aiConfig = saveAiConfig({ ...aiConfig, mcp });
  } catch (error) {
    if (aiMcpStatus) aiMcpStatus.textContent = '保存失败。';
    return;
  }
  syncSectionStatus(aiMcpStatus, aiConfig.mcp);
}

function disableAi() {
  aiConfig = { ...aiConfig, enabled: false };
  try {
    saveAiConfig(aiConfig);
  } catch (error) {}
  syncAiStatus();
  syncChatEmpty();
  if (aiStatus) aiStatus.textContent = '已关闭。';
}

function clearAiKey() {
  aiConfig = { ...aiConfig, enabled: false, key: '' };
  try {
    saveAiConfig(aiConfig);
  } catch (error) {}
  if (aiKey) aiKey.value = '';
  chatModelList = [];
  chatModelListEndpoint = '';
  syncAiStatus();
  syncChatEmpty();
  if (aiStatus) aiStatus.textContent = 'Key 已清除。';
}

function syncChatContext() {
  if (!chatContext) return;
  const detail = selectedPipeDetail;
  if (!detail) {
    chatContext.hidden = true;
    return;
  }
  chatContext.hidden = false;
  if (chatContextLabel) {
    const name = detail.name || detail.code || '选中的管线';
    chatContextLabel.textContent = `带上「${name}」的参数`;
  }
}

function buildPipeContext(detail) {
  const missing = '资料里没有';
  const lines = [
    '以下是当前选中的构件资料，只读；没有的字段不要编造，写「资料里没有」。',
    `名称：${detail.name || missing}`,
    `系统：${detail.system || missing}`,
    `类型：${detail.type || missing}`,
    `管径：${formatDiameter(detail) || missing}`,
    `标高：${formatElevation(detail) || missing}`,
    `净高：${Number.isFinite(detail.clearance) ? formatMeters(detail.clearance) : missing}`,
    `构件编号：${detail.code || missing}`,
  ];
  if (detail.imported) {
    lines.push('注意：导入模型的资料值和几何量得值可能对不上，以页面显示为准。');
  }
  return lines.join('\n');
}

function chatHasMessages() {
  return Boolean(chatMessages && chatMessages.children.length);
}

function syncChatEmpty() {
  if (chatEmpty) chatEmpty.hidden = chatHasMessages();
}

function scrollChatToBottom() {
  if (!chatBody) return;
  chatBody.scrollTop = chatBody.scrollHeight;
}

function syncChatModelLabel() {
  if (!chatModelName) return;
  chatModelName.textContent = aiConfig.model || '未配置模型';
}

function setChatModelStatus(text) {
  if (!chatModelStatus) return;
  chatModelStatus.textContent = text || '';
}

function closeChatModelSheet() {
  if (!chatModelSheet) return;
  chatModelSheet.hidden = true;
  chatModelButton?.setAttribute('aria-expanded', 'false');
}

function renderChatModelList(models) {
  if (!chatModelListEl) return;
  chatModelListEl.replaceChildren();
  for (const id of models) {
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'chat-model-option';
    option.setAttribute('role', 'option');
    const active = id === aiConfig.model;
    option.classList.toggle('is-active', active);
    option.setAttribute('aria-selected', active ? 'true' : 'false');
    option.textContent = id;
    option.addEventListener('click', () => selectChatModel(id));
    chatModelListEl.append(option);
  }
}

async function loadChatModels() {
  if (chatModelLoading) return;
  const endpoint = String(aiConfig.endpoint || '').trim();
  const key = String(aiConfig.key || '').trim();
  if (!endpoint || !key) {
    chatModelListEndpoint = '';
    renderChatModelList([]);
    setChatModelStatus('先到 设置 → AI 助手 → API 配置 填接口地址和 Key。');
    return;
  }
  if (chatModelList.length && chatModelListEndpoint === endpoint) {
    renderChatModelList(chatModelList);
    setChatModelStatus(`共 ${chatModelList.length} 个。`);
    return;
  }
  chatModelLoading = true;
  renderChatModelList([]);
  setChatModelStatus('正在拉取模型列表…');
  try {
    const models = await fetchModels({ endpoint, key });
    chatModelList = models;
    chatModelListEndpoint = endpoint;
    renderChatModelList(models);
    setChatModelStatus(`共 ${models.length} 个。`);
  } catch (error) {
    chatModelList = [];
    chatModelListEndpoint = '';
    setChatModelStatus(error?.message || '拉取失败。');
  } finally {
    chatModelLoading = false;
  }
}

function openChatModelSheet() {
  if (!chatModelSheet) return;
  chatModelSheet.hidden = false;
  chatModelButton?.setAttribute('aria-expanded', 'true');
  loadChatModels();
}

function selectChatModel(id) {
  try {
    aiConfig = saveAiConfig({ ...aiConfig, model: id });
  } catch (error) {}
  if (aiModel) aiModel.value = id;
  syncAiStatus();
  closeChatModelSheet();
  chatInput?.focus({ preventScroll: true });
}

function goAiSettingsFromChat() {
  closeChatModelSheet();
  closeChatDrawer(false);
  openSettings();
  showAiSettings();
}

function setChatFileNote(text) {
  if (!chatFileNote) return;
  chatFileNote.textContent = text || '';
  chatFileNote.hidden = !text;
}

function makeRemoveIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M18 6 6 18', 'm6 6 12 12']) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function renderChatAttachments() {
  if (!chatAttachmentsWrap) return;
  chatAttachmentsWrap.replaceChildren();
  chatAttachmentsWrap.hidden = chatAttachments.length === 0;
  for (const item of chatAttachments) {
    const chip = document.createElement('div');
    chip.className = 'chat-attachment';
    if (item.kind === 'image' && item.dataUrl) {
      const thumb = document.createElement('img');
      thumb.src = item.dataUrl;
      thumb.alt = '';
      chip.append(thumb);
    }
    const name = document.createElement('span');
    name.className = 'chat-attachment-name';
    name.textContent = item.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'chat-attachment-remove';
    remove.setAttribute('aria-label', `移除 ${item.name}`);
    remove.append(makeRemoveIcon());
    remove.addEventListener('click', () => {
      chatAttachments = chatAttachments.filter((entry) => entry.id !== item.id);
      renderChatAttachments();
      setChatFileNote('');
    });
    chip.append(name, remove);
    chatAttachmentsWrap.append(chip);
  }
}

function clearChatAttachments() {
  chatAttachments = [];
  renderChatAttachments();
  setChatFileNote('');
}

async function handleChatFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length || chatFilesBusy) return;
  const remaining = MAX_CHAT_FILES - chatAttachments.length;
  if (remaining <= 0) {
    setChatFileNote(`一次最多 ${MAX_CHAT_FILES} 个文件。`);
    return;
  }
  const queue = files.slice(0, remaining);
  chatFilesBusy = true;
  setChatFileNote('正在读取文件…');
  const errors = [];
  for (const file of queue) {
    if (file.size > MAX_CHAT_FILE_BYTES) {
      errors.push(`${file.name} 超过 20 MB。`);
      continue;
    }
    try {
      const item = await prepareChatFile(file);
      chatAttachments.push(item);
    } catch (error) {
      errors.push(`${file.name}：${error?.message || '读不出来。'}`);
    }
  }
  chatFilesBusy = false;
  renderChatAttachments();
  if (files.length > queue.length) errors.push(`一次最多 ${MAX_CHAT_FILES} 个文件，多的没有加。`);
  setChatFileNote(errors.join(' '));
}

function formatAttachmentContext(attachments) {
  let budget = 40000;
  const blocks = [];
  for (const item of attachments) {
    if (item.kind !== 'text' || !item.text) continue;
    const chunk = String(item.text).slice(0, Math.min(budget, 40000));
    if (!chunk) continue;
    budget -= chunk.length;
    blocks.push(`附件「${item.name}」：\n${chunk}`);
    if (budget <= 0) break;
  }
  return blocks.join('\n\n');
}

function buildUserContent(text, attachments = []) {
  const images = attachments.filter((item) => item.kind === 'image' && item.dataUrl);
  const context = formatAttachmentContext(attachments);
  const combined = [text || '', context].filter(Boolean).join('\n\n') || '请阅读并分析这些附件。';
  if (!images.length) return combined;
  return [
    { type: 'text', text: combined },
    ...images.map((item) => ({ type: 'image_url', image_url: { url: item.dataUrl } })),
  ];
}

function appendChatMessage(role, text, { pending = false, error = false, attachments = [] } = {}) {
  if (!chatMessages) return null;
  const bubble = document.createElement('div');
  bubble.className = `chat-msg is-${role}`;
  if (pending) bubble.classList.add('is-pending');
  if (error) bubble.classList.add('is-error');
  if (attachments.length) {
    const list = document.createElement('div');
    list.className = 'chat-msg-files';
    for (const item of attachments) {
      if (item.kind === 'image' && item.dataUrl) {
        const image = document.createElement('img');
        image.className = 'chat-msg-image';
        image.src = item.dataUrl;
        image.alt = item.name || '图片';
        list.append(image);
      } else {
        const chip = document.createElement('span');
        chip.className = 'chat-msg-file';
        chip.textContent = item.name;
        list.append(chip);
      }
    }
    bubble.append(list);
  }
  if (text) {
    const body = document.createElement('p');
    body.className = 'chat-msg-text';
    body.textContent = text;
    bubble.append(body);
  }
  chatMessages.append(bubble);
  syncChatEmpty();
  scrollChatToBottom();
  return bubble;
}

function clearChatMessages() {
  if (chatMessages) chatMessages.replaceChildren();
  chatHistory = [];
  clearChatAttachments();
  syncChatEmpty();
  if (chatInput) {
    chatInput.value = '';
    chatInput.style.height = '';
  }
}

function setChatKeyboardInset(value) {
  if (!chatPanel) return;
  chatPanel.style.setProperty('--chat-keyboard', `${Math.max(0, Math.round(value))}px`);
}

// 只把输入栏抬到键盘上方,聊天标题和内容区不跟着整块上移
function syncChatKeyboard() {
  chatKeyboardFrame = 0;
  if (!chatPanel) return;
  if (!chatLayer || chatLayer.hidden || !chatLayer.classList.contains('is-open')) {
    setChatKeyboardInset(0);
    return;
  }
  const viewport = window.visualViewport;
  if (!viewport) {
    setChatKeyboardInset(0);
    return;
  }
  const panelRect = chatPanel.getBoundingClientRect();
  const viewportBottom = viewport.offsetTop + viewport.height;
  const overlap = panelRect.bottom - viewportBottom;
  const maxInset = panelRect.height * 0.62;
  setChatKeyboardInset(Math.min(Math.max(0, overlap), maxInset));
}

function scheduleChatKeyboardSync() {
  if (chatKeyboardFrame) return;
  chatKeyboardFrame = window.requestAnimationFrame(syncChatKeyboard);
}

// iOS 弹键盘时会把整个页面往上顶,这里拉住页面,只让输入栏自己抬
function resetChatPageScroll() {
  if (!chatLayer || chatLayer.hidden) return;
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  if (document.documentElement.scrollTop) document.documentElement.scrollTop = 0;
  if (document.body.scrollTop) document.body.scrollTop = 0;
}

// 聊天打开期间固定外壳和页面高度,防止键盘弹出时 100dvh 变化把整屏重新居中
function freezeChatAppHeight() {
  if (!appShell || chatFrozenHeight) return;
  const height = appShell.getBoundingClientRect().height;
  if (!height) return;
  chatFrozenHeight = height;
  appShell.style.height = `${Math.round(height)}px`;
  const bodyHeight = document.body.getBoundingClientRect().height;
  if (bodyHeight) {
    chatFrozenBodyHeight = bodyHeight;
    document.body.style.height = `${Math.round(bodyHeight)}px`;
  }
}

function releaseChatAppHeight() {
  if (!appShell || !chatFrozenHeight) return;
  appShell.style.height = '';
  chatFrozenHeight = 0;
  if (chatFrozenBodyHeight) {
    document.body.style.height = '';
    chatFrozenBodyHeight = 0;
  }
}

function openChatDrawer(returnFocus = null) {
  if (!chatLayer) return;
  window.clearTimeout(chatCloseTimer);
  chatReturnFocus = returnFocus || document.activeElement;
  closeSideMenu(false);
  freezeChatAppHeight();
  setChatKeyboardInset(0);
  chatLayer.hidden = false;
  void chatLayer.offsetWidth;
  chatLayer.classList.add('is-open');
  appShell?.classList.add('is-chat-open');
  hidePetBubble();
  syncChatContext();
  syncChatModelLabel();
  closeChatModelSheet();
  syncChatEmpty();
  syncPetLayerVisibility();
  window.setTimeout(() => {
    chatInput?.focus({ preventScroll: true });
    scheduleChatKeyboardSync();
  }, 320);
}

function closeChatDrawer(restoreFocus = true) {
  if (!chatLayer || chatLayer.hidden) return;
  chatLayer.classList.remove('is-open');
  closeChatModelSheet();
  appShell?.classList.remove('is-chat-open');
  window.clearTimeout(chatCloseTimer);
  chatCloseTimer = window.setTimeout(() => {
    if (!chatLayer.classList.contains('is-open')) {
      chatLayer.hidden = true;
      setChatKeyboardInset(0);
      window.setTimeout(() => {
        if (!chatLayer.classList.contains('is-open')) releaseChatAppHeight();
      }, 140);
    }
    syncPetLayerVisibility();
    if (petTutorialPending) maybeStartPetTutorial();
  }, 380);
  if (restoreFocus) {
    const target = chatReturnFocus || petBody || menuButton;
    target?.focus?.({ preventScroll: true });
  }
}

function buildChatMessages(text, attachments = []) {
  const messages = [{ role: 'system', content: CHAT_SYSTEM_PROMPT }];
  if (chatIncludePipe?.checked && selectedPipeDetail) {
    messages.push({ role: 'system', content: buildPipeContext(selectedPipeDetail) });
  }
  const history = chatHistory.slice(-12);
  messages.push(...history, { role: 'user', content: buildUserContent(text, attachments) });
  return messages;
}

function localChatAnswer(text, items) {
  const { item, keywords, related } = answerFromFaq(items, text);
  const keywordLine = keywords.length ? `关键词：${keywords.join('、')}\n` : '';
  if (!item) {
    return `${keywordLine}本地问题列表里没有匹配的答案。到「设置 → AI 助手 → API 配置」填接口和 Key 后可以自由提问。`;
  }
  const more = related.length
    ? `\n\n还可以看：${related.map((entry) => entry.question).join(' / ')}`
    : '';
  return `${keywordLine}${item.answer}${more}`;
}

async function sendLocalChat(text) {
  const pendingBubble = appendChatMessage('ai', '正在查本地问题…', { pending: true });
  let items = [];
  try {
    items = await ensureFaqItems();
  } catch (error) {}
  pendingBubble?.remove();
  appendChatMessage('ai', localChatAnswer(text, items));
}

async function sendChat() {
  if (chatPending) return;
  const text = chatInput?.value.trim() || '';
  const attachments = chatAttachments.slice();
  if (!text && !attachments.length) return;

  const offline = navigator.onLine === false;
  if (offline || !isAiConfigured(aiConfig)) {
    if (attachments.length) {
      appendChatMessage(
        'ai',
        offline
          ? '没网，附件现在分析不了，联网后再试。'
          : '附件要先用 AI 接口：到「设置 → AI 助手 → API 配置」填接口和 Key。',
        { error: true },
      );
      return;
    }
    chatPending = true;
    if (chatSend) chatSend.disabled = true;
    if (chatInput) {
      chatInput.value = '';
      chatInput.style.height = '';
    }
    appendChatMessage('user', text);
    try {
      await sendLocalChat(text);
    } finally {
      chatPending = false;
      if (chatSend) chatSend.disabled = false;
      chatInput?.focus({ preventScroll: true });
    }
    return;
  }

  chatPending = true;
  if (chatSend) chatSend.disabled = true;
  const userContent = buildUserContent(text, attachments);
  if (chatInput) {
    chatInput.value = '';
    chatInput.style.height = '';
  }
  clearChatAttachments();
  appendChatMessage('user', text, { attachments });
  const pendingBubble = appendChatMessage('ai', '正在想…', { pending: true });

  try {
    const content = await chatCompletion({
      config: aiConfig,
      messages: buildChatMessages(text, attachments),
    });
    pendingBubble?.remove();
    appendChatMessage('ai', content);
    chatHistory.push({ role: 'user', content: userContent }, { role: 'assistant', content });
    if (chatHistory.length > 24) chatHistory = chatHistory.slice(-24);
  } catch (error) {
    pendingBubble?.remove();
    const reason = error?.message || '接口没回话。';
    appendChatMessage('ai', reason, { error: true });
    if (chatInput && !chatInput.value) chatInput.value = text;
    if (attachments.length && !chatAttachments.length) {
      chatAttachments = attachments;
      renderChatAttachments();
    }
  } finally {
    chatPending = false;
    if (chatSend) chatSend.disabled = false;
    chatInput?.focus({ preventScroll: true });
  }
}

chatCloseButtons.forEach((button) => {
  button.addEventListener('click', () => closeChatDrawer());
});

chatForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  sendChat();
});

chatInput?.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  sendChat();
});

chatInput?.addEventListener('input', () => {
  if (!chatInput) return;
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 120)}px`;
});

chatAttach?.addEventListener('click', () => chatFileInput?.click());

chatFileInput?.addEventListener('change', () => {
  const files = chatFileInput.files;
  chatFileInput.value = '';
  handleChatFiles(files);
});

chatModelButton?.addEventListener('click', () => {
  if (!chatModelSheet) return;
  if (chatModelSheet.hidden) openChatModelSheet();
  else closeChatModelSheet();
});

chatModelClose?.addEventListener('click', () => {
  closeChatModelSheet();
  chatModelButton?.focus({ preventScroll: true });
});

chatModelSettings?.addEventListener('click', goAiSettingsFromChat);

chatPanel?.addEventListener('click', (event) => {
  if (!chatModelSheet || chatModelSheet.hidden) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('#chat-model-sheet') || target.closest('#chat-model-button')) return;
  closeChatModelSheet();
});

function syncChatKeyboardAndScroll() {
  resetChatPageScroll();
  scheduleChatKeyboardSync();
}

chatInput?.addEventListener('focus', () => {
  syncChatKeyboardAndScroll();
  window.setTimeout(syncChatKeyboardAndScroll, 120);
  window.setTimeout(syncChatKeyboardAndScroll, 320);
  window.setTimeout(syncChatKeyboardAndScroll, 600);
});

chatInput?.addEventListener('blur', () => {
  window.setTimeout(scheduleChatKeyboardSync, 100);
});

window.visualViewport?.addEventListener('resize', syncChatKeyboardAndScroll);
window.visualViewport?.addEventListener('scroll', syncChatKeyboardAndScroll);
window.addEventListener('resize', scheduleChatKeyboardSync);

chatClear?.addEventListener('click', () => {
  if (chatHasMessages() && !window.confirm('清空这次对话？')) return;
  clearChatMessages();
});

aiEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openChatDrawer(menuButton);
});

aiSettingsEntry?.addEventListener('click', showAiSettings);
for (const button of aiTabButtons) {
  button.addEventListener('click', () => showAiPanel(button.dataset.aiTab));
}
aiSave?.addEventListener('click', saveAiSettings);
aiDisable?.addEventListener('click', disableAi);
aiClear?.addEventListener('click', clearAiKey);
aiFetchModelsButton?.addEventListener('click', fetchAiModelList);
aiVoiceSave?.addEventListener('click', saveAiVoice);
aiEmbeddingSave?.addEventListener('click', saveAiEmbedding);
aiMcpSave?.addEventListener('click', saveAiMcp);
aiOpenChat?.addEventListener('click', () => {
  closeSettings();
  window.setTimeout(() => openChatDrawer(menuButton), 480);
});

/* ---------- 造价与返工 ---------- */

function setCostStatus(text) {
  if (costStatus) costStatus.textContent = text || '';
}

async function loadCostRules() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/cost-rules.json`, {
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || typeof data !== 'object') throw new Error('格式不对');
    costRules = data;
    costRulesError = false;
  } catch (error) {
    console.warn('[cost] 单价资料没加载', error);
    costRules = null;
    costRulesError = true;
  } finally {
    costRulesReady = true;
    if (selectedPipeDetail) renderPipeCostSummary(selectedPipeDetail);
    if (costLayer && !costLayer.hidden) renderCostPage();
  }
}

function renderPipeCostSummary(detail) {
  if (!pipeCost) return;
  if (!costRulesReady) {
    pipeCost.textContent = '正在读单价…';
    pipeCost.classList.remove('is-missing');
    return;
  }
  const found = lookupCostRule(costRules, detail);
  if (!found) {
    pipeCost.textContent = costRulesError ? '单价资料没加载' : '未设置单价';
    pipeCost.classList.add('is-missing');
    return;
  }
  const base = estimateBase(detail, found.rule);
  if (base.total !== null) {
    pipeCost.textContent = `约 ${formatMoney(base.total)}`;
    pipeCost.classList.remove('is-missing');
    return;
  }
  pipeCost.textContent = base.missing.includes('综合单价') ? '未设置单价' : '缺少长度';
  pipeCost.classList.add('is-missing');
}

function addCostFact(label, value, note) {
  if (!costFacts) return;
  const row = document.createElement('div');
  row.className = 'briefing-row';
  const dt = document.createElement('dt');
  dt.textContent = label;
  const dd = document.createElement('dd');
  dd.textContent = value || '资料里没有';
  if (!value) dd.classList.add('is-missing');
  if (note) {
    const small = document.createElement('span');
    small.className = 'cost-row-note';
    small.textContent = note;
    dd.append(small);
  }
  row.append(dt, dd);
  costFacts.append(row);
}

function addCostReworkRow(item) {
  if (!costReworkRows) return;
  const row = document.createElement('div');
  row.className = 'briefing-row';
  if (item.value === null) row.classList.add('is-missing');
  const dt = document.createElement('dt');
  dt.textContent = item.label;
  const dd = document.createElement('dd');
  dd.textContent = item.value === null ? '还不能算' : formatMoney(item.value);
  if (item.value === null) dd.classList.add('is-missing');

  const note = document.createElement('span');
  note.className = 'cost-row-note';
  if (item.value !== null) {
    note.textContent = `公式：${item.formula} · 来源：cost-rules.json`;
  } else {
    note.textContent = `缺：${item.missing.join('、') || '数据'}，没有算进去`;
  }
  dd.append(note);
  row.append(dt, dd);
  costReworkRows.append(row);
}

function renderCostPage() {
  const detail = selectedPipeDetail;
  if (!detail) return;
  if (costPipeName) costPipeName.textContent = detail.name || detail.code || '未命名构件';
  costFacts?.replaceChildren();

  if (!costRulesReady) {
    if (costValue) {
      costValue.textContent = '正在读取单价资料…';
      costValue.classList.remove('is-missing');
    }
    if (costFormula) costFormula.textContent = '';
    if (costSource) costSource.textContent = '';
    costReworkRows?.replaceChildren();
    if (costMissing) costMissing.hidden = true;
    if (costTotal) costTotal.textContent = '读取后显示';
    return;
  }

  const found = lookupCostRule(costRules, detail);
  const base = found ? estimateBase(detail, found.rule) : null;
  const rule = found?.rule || null;

  addCostFact('类型', detail.type || '资料里没有');
  addCostFact('构件编号', detail.code && detail.code !== '资料里没有' ? detail.code : '资料里没有');
  if (base && base.unit === 'm') {
    addCostFact(
      '长度',
      Number.isFinite(detail.length) ? `${detail.length.toFixed(2)} m` : '资料里没有',
      '按模型几何最长边量得，是近似值',
    );
  }
  addCostFact(
    '计量单位',
    base ? (base.unit === 'm' ? '米（按长度）' : '个（按数量）') : '资料里没有',
  );
  addCostFact(
    '综合单价',
    base && base.unitPrice !== null
      ? `${formatMoney(base.unitPrice)}/${base.unit === 'm' ? 'm' : '个'}`
      : '未设置',
    found ? found.scope : '',
  );
  addCostFact(
    '单价来源',
    rule?.priceSource ? String(rule.priceSource) : rule ? '未填写' : '资料里没有',
    rule && !rule.priceSource ? '没写来源，先别当结算依据' : '',
  );

  if (costValue) {
    if (!found) {
      costValue.textContent = costRulesError ? '单价资料没加载' : '未设置单价';
      costValue.classList.add('is-missing');
    } else if (base.total === null) {
      costValue.textContent = base.missing.includes('综合单价') ? '未设置单价' : '缺少长度';
      costValue.classList.add('is-missing');
    } else {
      costValue.textContent = `约 ${formatMoney(base.total)}`;
      costValue.classList.remove('is-missing');
    }
  }
  if (costFormula) {
    if (found && base.total !== null) {
      const unit = base.unit === 'm' ? 'm' : '个';
      costFormula.textContent = `${formatQuantity(base.quantity, base.unit)} × ${formatMoney(base.unitPrice)}/${unit} = ${formatMoney(base.total)}`;
    } else if (found) {
      costFormula.textContent = `还缺：${base.missing.join('、')}，所以没有算金额。`;
    } else {
      costFormula.textContent = costRulesError
        ? '单价资料没加载，检查网络后刷新再试。'
        : '没有找到这个类型的单价规则，到 cost-rules.json 里补一条。';
    }
  }
  if (costSource) {
    costSource.textContent = rule
      ? `单价来源：${rule.priceSource || '未填写'}。没有来源的数字只作草稿，不能当结算依据。`
      : '';
  }

  costReworkRows?.replaceChildren();
  const rework = found
    ? estimateRework(detail, rule, {
      delayDays: costDelayDays?.value,
      dailyLoss: costDailyLoss?.value,
    })
    : null;

  if (!rework) {
    const row = document.createElement('div');
    row.className = 'briefing-row is-missing';
    const dt = document.createElement('dt');
    dt.textContent = '返工估算';
    const dd = document.createElement('dd');
    dd.textContent = '还没有单价规则';
    dd.classList.add('is-missing');
    row.append(dt, dd);
    costReworkRows?.append(row);
  } else {
    rework.items.forEach(addCostReworkRow);
  }

  if (costMissing) {
    const missing = rework?.missing || [];
    costMissing.hidden = missing.length === 0;
    costMissing.textContent = missing.length
      ? `还缺：${missing.join('、')}。缺的项没有算进去，不拿 0 或猜测值代替。`
      : '';
  }
  if (costTotal) {
    if (rework && rework.total !== null) {
      const partial = rework.missing.length ? '（只算了已有项）' : '';
      costTotal.textContent = `合计约 ${formatMoney(rework.total)}${partial}`;
    } else {
      costTotal.textContent = '还不能算，先把缺的项补齐。';
    }
  }
}

function openCostPage() {
  if (!selectedPipeDetail) return;
  if (costDelayDays) costDelayDays.value = '';
  if (costDailyLoss) costDailyLoss.value = '';
  setCostStatus('');
  renderCostPage();
  openPageLayer(costLayer, costPage, costBack);
}

function closeCostPage() {
  closePageLayer(costLayer, pipeCostOpen);
}

function costSheetFact(label, value) {
  const row = document.createElement('div');
  row.className = 'share-fact';
  const dt = document.createElement('dt');
  dt.textContent = label;
  const dd = document.createElement('dd');
  dd.textContent = value || '资料里没有';
  row.append(dt, dd);
  return row;
}

function buildCostSheet() {
  const detail = selectedPipeDetail;
  const found = lookupCostRule(costRules, detail);
  const rule = found?.rule || null;
  const base = found ? estimateBase(detail, rule) : null;
  const rework = found
    ? estimateRework(detail, rule, {
      delayDays: costDelayDays?.value,
      dailyLoss: costDailyLoss?.value,
    })
    : null;

  const sheet = document.createElement('div');
  sheet.className = 'share-card cost-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const head = document.createElement('div');
  head.className = 'share-head';
  const brand = document.createElement('p');
  brand.className = 'share-brand';
  brand.textContent = '透视筑检';
  const kind = document.createElement('span');
  kind.className = 'share-kind';
  kind.textContent = '返工估算';
  head.append(brand, kind);

  const title = document.createElement('h1');
  title.className = 'share-title';
  title.textContent = detail?.name || '未命名构件';

  const sub = document.createElement('p');
  sub.className = 'share-sub';
  sub.textContent = `构件编号 ${detail?.code && detail.code !== '资料里没有' ? detail.code : '资料里没有'} · 模型 ${modelState.name || '透视筑检'}`;

  sheet.append(head, title, sub);

  if (modelState.kind === 'sample' || modelState.kind === 'public') {
    const sample = document.createElement('p');
    sample.className = 'share-sample';
    sample.textContent = modelState.kind === 'sample'
      ? '教学样板 · 不是真实项目'
      : '公开样板 · 不是真实项目';
    sheet.append(sample);
  }

  const facts = document.createElement('dl');
  facts.className = 'share-facts';
  facts.append(
    costSheetFact('类型', detail?.type || ''),
    costSheetFact('计量单位', base ? (base.unit === 'm' ? '米（按长度）' : '个（按数量）') : ''),
    costSheetFact('长度', base && base.unit === 'm' && Number.isFinite(detail?.length)
      ? `${detail.length.toFixed(2)} m（按模型量得，近似值）`
      : base?.unit === '个' ? '按数量，不按长度' : ''),
    costSheetFact('综合单价', base && base.unitPrice !== null
      ? `${formatMoney(base.unitPrice)}/${base.unit === 'm' ? 'm' : '个'}`
      : '未设置'),
    costSheetFact('单价来源', rule?.priceSource || '未填写'),
  );
  sheet.append(facts);

  const baseTotal = document.createElement('p');
  baseTotal.className = 'share-alarm';
  baseTotal.textContent = base && base.total !== null
    ? `估算造价约 ${formatMoney(base.total)}`
    : '估算造价还不能算';
  sheet.append(baseTotal);

  if (base && base.total !== null) {
    const formula = document.createElement('p');
    formula.className = 'share-source';
    formula.textContent = `公式：${formatQuantity(base.quantity, base.unit)} × ${formatMoney(base.unitPrice)}/${base.unit === 'm' ? 'm' : '个'} = ${formatMoney(base.total)}`;
    sheet.append(formula);
  }

  const reworkTitle = document.createElement('h2');
  reworkTitle.className = 'share-cost-title';
  reworkTitle.textContent = '假设装错一次，返工大约多花';
  sheet.append(reworkTitle);

  const rows = document.createElement('dl');
  rows.className = 'share-facts';
  if (rework) {
    rework.items.forEach((item) => {
      rows.append(costSheetFact(
        item.label,
        item.value === null ? `缺：${item.missing.join('、')}` : formatMoney(item.value),
      ));
    });
  } else {
    rows.append(costSheetFact('返工估算', '还没有单价规则'));
  }
  sheet.append(rows);

  if (rework) {
    const total = document.createElement('p');
    total.className = 'share-alarm';
    total.textContent = rework.total !== null
      ? `返工直接费用合计约 ${formatMoney(rework.total)}${rework.missing.length ? '（只算了已有项）' : ''}`
      : '返工费用还不能算，先补齐缺的项';
    sheet.append(total);

    if (rework.missing.length) {
      const missing = document.createElement('p');
      missing.className = 'share-conflict';
      missing.textContent = `还缺：${rework.missing.join('、')}。缺的项没有算进去。`;
      sheet.append(missing);
    }
  }

  const warn = document.createElement('p');
  warn.className = 'share-warn';
  warn.textContent = '长度按模型几何量得，是近似值，不代替翻样和合同工程量。单价、工日、损耗率来自本机 cost-rules.json；没填的项不拿 0 或猜测值代替。只算直接费用，不含管理费、利润、规费、税金。估算仅供参考，以招标、定额、合同为准；不是预测会错几次，也不是「能省多少钱」。';
  sheet.append(warn);

  const foot = document.createElement('p');
  foot.className = 'share-foot';
  foot.textContent = `来自透视筑检 · ${new Date().toLocaleDateString('zh-CN')} · 生成时间 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;
  sheet.append(foot);

  return sheet;
}

async function exportCostPdf() {
  if (costExporting || !selectedPipeDetail) return;
  costExporting = true;
  if (costExport) costExport.disabled = true;
  setCostStatus('正在生成 PDF…');
  try {
    const name = selectedPipeDetail.code && selectedPipeDetail.code !== '资料里没有'
      ? selectedPipeDetail.code
      : selectedPipeDetail.name || '构件';
    const sheet = buildCostSheet();
    await saveSheetAsPdf(
      sheet,
      `透视筑检-返工估算-${safeFilePart(name)}-${recordDateKey(Date.now())}.pdf`,
    );
    setCostStatus('PDF 已生成，检查下载文件夹。');
  } catch (error) {
    console.warn('[cost] PDF 没生成', error);
    setCostStatus('PDF 没生成，稍后再试。');
  } finally {
    costExporting = false;
    if (costExport) costExport.disabled = false;
  }
}

/* ---------- 交底卡 / 交底记录(示例页) ---------- */

function openPageLayer(layer, page, focusTarget) {
  if (!layer) return;
  layer.hidden = false;
  void layer.offsetWidth;
  layer.classList.add('is-open');
  syncPetLayerVisibility();
  (focusTarget || page)?.focus({ preventScroll: true });
}

function closePageLayer(layer, restoreFocus) {
  if (!layer || layer.hidden) return;
  layer.classList.remove('is-open');
  window.setTimeout(() => {
    if (!layer.classList.contains('is-open')) layer.hidden = true;
    syncPetLayerVisibility();
    if (petTutorialPending) maybeStartPetTutorial();
  }, 460);
  restoreFocus?.focus?.({ preventScroll: true });
}

function renderBriefingRules(system) {
  if (!briefingList) return;
  const rules = briefingSample.rules?.[system];
  const items = Array.isArray(rules) && rules.length ? rules : null;
  briefingList.replaceChildren();

  if (!items) {
    const item = document.createElement('li');
    item.className = 'is-missing';
    item.textContent = briefingSample.fallback || '资料里没有这条管线的交底要点。';
    briefingList.append(item);
    return;
  }

  for (const rule of items) {
    const item = document.createElement('li');
    item.textContent = rule;
    briefingList.append(item);
  }
}

function renderBriefingPage(detail) {
  if (briefingName) briefingName.textContent = detail.name || '未命名管线';
  setPipeValue(briefingSystem, detail.system);
  setPipeValue(briefingDiameter, formatDiameter(detail));
  setPipeValue(briefingElevation, formatElevation(detail));
  renderConflict(briefingConflictRow, briefingConflict, detail);

  const hasClearance = Number.isFinite(detail.clearance);
  setPipeValue(briefingClearance, formatMeters(detail.clearance));
  const low = hasClearance && Boolean(detail.low);
  briefingClearance?.classList.toggle('is-low', low);
  if (briefingAlarm) {
    briefingAlarm.hidden = !low;
    briefingAlarm.textContent =
      low && Number.isFinite(detail.lowLimit) ? `低于 ${detail.lowLimit.toFixed(2)} m` : '';
  }

  renderBriefingRules(detail.system);
}

/* ---------- 交底长图:本机排版,交给系统分享菜单 ---------- */

function shareFact(label, value, { low = false } = {}) {
  const item = document.createElement('div');
  item.className = 'share-fact';
  const term = document.createElement('dt');
  term.textContent = label;
  const detail = document.createElement('dd');
  detail.textContent = value || '资料里没有';
  if (!value) detail.classList.add('is-missing');
  if (low) detail.classList.add('is-low');
  item.append(term, detail);
  return item;
}

function buildBriefingShareCard(detail) {
  const card = document.createElement('div');
  card.className = 'share-card';
  card.setAttribute('aria-hidden', 'true');

  const head = document.createElement('div');
  head.className = 'share-head';
  const brand = document.createElement('div');
  const appName = document.createElement('p');
  appName.className = 'share-brand';
  appName.textContent = '透视筑检';
  const kind = document.createElement('p');
  kind.className = 'share-kind';
  kind.textContent = '现场交底卡';
  brand.append(appName, kind);
  const state = document.createElement('p');
  state.className = 'share-state';
  state.textContent = `状态：${briefingCurrentStatus}`;
  head.append(brand, state);

  const title = document.createElement('h1');
  title.className = 'share-title';
  title.textContent = detail.name || '未命名管线';

  const sub = document.createElement('p');
  sub.className = 'share-sub';
  const modelName = projectName?.textContent?.trim() || modelState.name || '透视筑检';
  sub.textContent = `模型：${modelName}`;

  card.append(head, title, sub);

  if (modelState.kind === 'sample' || modelState.kind === 'public') {
    const sample = document.createElement('p');
    sample.className = 'share-sample';
    sample.textContent = modelState.kind === 'sample'
      ? '教学样板 · 不是真实项目'
      : '公开样板 · 不是真实项目';
    card.append(sample);
  }

  const facts = document.createElement('dl');
  facts.className = 'share-facts';
  const hasClearance = Number.isFinite(detail.clearance) && detail.clearanceRelevant !== false;
  facts.append(
    shareFact('构件编号', detail.code || ''),
    shareFact('系统', detail.system || ''),
    shareFact('类型', detail.type || ''),
    shareFact('管径', formatDiameter(detail)),
    shareFact('标高', formatElevation(detail)),
    shareFact('净高', hasClearance ? formatMeters(detail.clearance) : '', { low: Boolean(detail.low) }),
  );
  card.append(facts);

  if (detail.low && Number.isFinite(detail.lowLimit)) {
    const alarm = document.createElement('p');
    alarm.className = 'share-alarm';
    alarm.textContent = `净高报警：低于 ${detail.lowLimit.toFixed(2)} m，封板前先处理。`;
    card.append(alarm);
  }

  const conflict = conflictText(detail);
  if (conflict) {
    const note = document.createElement('p');
    note.className = 'share-conflict';
    note.textContent = `资料提示：${conflict}`;
    card.append(note);
  }

  const rulesSection = document.createElement('section');
  rulesSection.className = 'share-rules';
  const rulesTitle = document.createElement('h2');
  rulesTitle.textContent = '禁止事项';
  const rulesList = document.createElement('ul');
  const ruleItems = briefingSample.rules?.[detail.system];
  const rules = Array.isArray(ruleItems) && ruleItems.length ? ruleItems : null;
  const list = rules || [briefingSample.fallback || '资料里没有这条管线的交底要点。'];
  for (const rule of list) {
    const item = document.createElement('li');
    item.textContent = rule;
    if (!rules) item.className = 'is-missing';
    rulesList.append(item);
  }
  rulesSection.append(rulesTitle, rulesList);
  card.append(rulesSection);

  const qr = document.createElement('div');
  qr.className = 'share-qr';
  const qrCanvas = makeQrCanvas(qrPayloadForPipe(detail, {
    baseUrl: qrBaseUrl(),
    modelKey: currentModelKey(),
  }));
  qrCanvas.className = 'share-qr-canvas';
  const qrText = document.createElement('div');
  qrText.className = 'share-qr-text';
  const qrTitle = document.createElement('strong');
  qrTitle.textContent = '扫码打开交底卡';
  const qrNote = document.createElement('p');
  qrNote.textContent = '手机相机扫，会定位到这根构件；对方要先有同一模型。';
  const qrGuide = document.createElement('p');
  qrGuide.className = 'share-qr-guide';
  qrGuide.textContent = '封板前看一次，装完再确认。';
  qrText.append(qrTitle, qrNote, qrGuide);
  qr.append(qrCanvas, qrText);
  card.append(qr);

  const warn = document.createElement('p');
  warn.className = 'share-warn';
  warn.textContent = '长图只含交底信息，不含照片、签字和本机记录。交底记录是过程证据，不证明安装合格，也不防篡改。';
  card.append(warn);

  const source = document.createElement('p');
  source.className = 'share-source';
  source.textContent = `模型来源：${qrSourceLine()}`;
  card.append(source);

  const now = new Date();
  const foot = document.createElement('div');
  foot.className = 'share-foot';
  const from = document.createElement('span');
  from.textContent = `来自透视筑检 · ${now.toLocaleDateString('zh-CN')}`;
  const madeAt = document.createElement('span');
  madeAt.textContent = `生成于 ${now.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })}`;
  foot.append(from, madeAt);
  card.append(foot);

  return card;
}

function setBriefingShareStatus(text) {
  if (!briefingShareStatus) return;
  briefingShareStatus.textContent = text || '';
  briefingShareStatus.hidden = !text;
}

function updateBriefingShareButton() {
  if (!briefingShare) return;
  briefingShare.disabled = !briefingShareReady || briefingShareBusy;
  if (!briefingShareLabel) return;
  if (briefingShareBusy) briefingShareLabel.textContent = '正在生成长图…';
  else if (briefingShareError) briefingShareLabel.textContent = '记录读不出来';
  else if (!briefingShareReady) briefingShareLabel.textContent = '正在读记录…';
  else briefingShareLabel.textContent = '生成交底长图';
}

async function shareBriefingCard() {
  if (!briefingShareReady || briefingShareBusy || !selectedPipeDetail) return;
  briefingShareBusy = true;
  updateBriefingShareButton();
  setBriefingShareStatus('正在生成长图…');

  try {
    const card = buildBriefingShareCard(selectedPipeDetail);
    const code = safeFilePart(selectedPipeDetail.code || selectedPipeDetail.name || '交底卡');
    const filename = `透视筑检-交底卡-${code}-${recordDateKey(Date.now())}.png`;
    const result = await shareCardImage(card, filename);
    if (result === 'shared') setBriefingShareStatus('已打开分享，选微信或存相册。');
    else if (result === 'downloaded') setBriefingShareStatus('这个浏览器不能直接分享，图片已下载。');
    else setBriefingShareStatus('已取消，图没有发出去。');
  } catch (error) {
    console.error('[share] 交底长图生成失败', error);
    setBriefingShareStatus('长图没生成，再试一次。');
  } finally {
    briefingShareBusy = false;
    updateBriefingShareButton();
  }
}

/* ---------- 装好了:把安装确认卡发到群,发送动作仍由人完成 ---------- */

function setRecordShareStatus(text) {
  if (!recordShareStatus) return;
  recordShareStatus.textContent = text || '';
  recordShareStatus.hidden = !text;
}

function syncRecordSharePrompt(records = []) {
  const latest = records
    .slice()
    .reverse()
    .find((record) => !record.voided && record.status === PIPE_STATUS.confirmed) || null;
  recordShareTarget = latest;
  if (recordSharePrompt) recordSharePrompt.hidden = !latest;
  if (recordShareButton && !recordShareBusy) {
    recordShareButton.disabled = !latest;
    recordShareButton.textContent = '发到群';
  }
  if (!latest) setRecordShareStatus('');
}

function buildRecordShareCard(record) {
  const card = document.createElement('div');
  card.className = 'share-card';
  card.setAttribute('aria-hidden', 'true');

  const head = document.createElement('div');
  head.className = 'share-head';
  const brand = document.createElement('div');
  const appName = document.createElement('p');
  appName.className = 'share-brand';
  appName.textContent = '透视筑检';
  const kind = document.createElement('p');
  kind.className = 'share-kind';
  kind.textContent = '安装确认';
  brand.append(appName, kind);
  const state = document.createElement('p');
  state.className = 'share-state';
  state.textContent = '状态：已确认';
  head.append(brand, state);

  const title = document.createElement('h1');
  title.className = 'share-title';
  title.textContent = record.pipeName || '未命名构件';

  const sub = document.createElement('p');
  sub.className = 'share-sub';
  sub.textContent = record.pipeCode ? `构件编号 ${record.pipeCode}` : '构件编号：资料里没有';

  card.append(head, title, sub);

  if (modelState.kind === 'sample' || modelState.kind === 'public') {
    const sample = document.createElement('p');
    sample.className = 'share-sample';
    sample.textContent = modelState.kind === 'sample'
      ? '教学样板 · 不是真实项目'
      : '公开样板 · 不是真实项目';
    card.append(sample);
  }

  if (record.photo) {
    const photo = document.createElement('img');
    photo.className = 'share-proof-photo';
    photo.src = record.photo;
    photo.alt = '现场照片';
    card.append(photo);
  } else {
    const noPhoto = document.createElement('p');
    noPhoto.className = 'share-record-note';
    noPhoto.textContent = '这条记录没有留现场照片。';
    card.append(noPhoto);
  }

  const facts = document.createElement('dl');
  facts.className = 'share-facts';
  facts.append(
    shareFact('状态', record.status || ''),
    shareFact('系统', record.pipeSystem || ''),
    shareFact('确认人', record.actor || ''),
    shareFact('确认时间', formatRecordTime(record.createdAt)),
  );
  card.append(facts);

  if (record.note) {
    const note = document.createElement('p');
    note.className = 'share-record-note';
    note.textContent = `备注：${record.note}`;
    card.append(note);
  }

  const warn = document.createElement('p');
  warn.className = 'share-warn';
  warn.textContent = '这是一条存在本机的过程记录，不证明安装合格，也不防篡改。';
  card.append(warn);

  const sendNote = document.createElement('p');
  sendNote.className = 'share-send-note';
  sendNote.textContent = '发到群里要你自己点发送。';
  card.append(sendNote);

  const now = new Date();
  const foot = document.createElement('div');
  foot.className = 'share-foot';
  const from = document.createElement('span');
  from.textContent = `来自透视筑检 · ${now.toLocaleDateString('zh-CN')}`;
  const madeAt = document.createElement('span');
  madeAt.textContent = `生成于 ${now.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })}`;
  foot.append(from, madeAt);
  card.append(foot);

  return card;
}

async function shareRecordToGroup() {
  if (recordShareBusy || !recordShareTarget) return;
  recordShareBusy = true;
  if (recordShareButton) {
    recordShareButton.disabled = true;
    recordShareButton.textContent = '正在生成…';
  }
  setRecordShareStatus('正在生成确认卡…');

  try {
    const record = recordShareTarget;
    const card = buildRecordShareCard(record);
    const code = safeFilePart(record.pipeCode || record.pipeName || '安装确认');
    const filename = `透视筑检-安装确认-${code}-${recordDateKey(record.createdAt || Date.now())}.png`;
    const result = await shareCardImage(card, filename);
    if (result === 'shared') setRecordShareStatus('已打开分享，选群后自己点发送。');
    else if (result === 'downloaded') setRecordShareStatus('浏览器不能直接分享，图片已下载，自己发到群里。');
    else setRecordShareStatus('已取消，图没有发出去。');
  } catch (error) {
    console.error('[share] 安装确认卡生成失败', error);
    setRecordShareStatus('卡片没生成，再试一次。');
  } finally {
    recordShareBusy = false;
    if (recordShareButton) {
      recordShareButton.disabled = !recordShareTarget;
      recordShareButton.textContent = '发到群';
    }
  }
}

/* ---------- 语音交底:用浏览器自带的中文语音,不调用本项目服务器或付费服务 ---------- */

const VOICE_RATES = [0.8, 1, 1.2];
const VOICE_CAPTION_IDLE = '点「朗读交底」开始，字幕会显示在这里。';

let voiceSupported = false;
try {
  voiceSupported = Boolean(
    window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function',
  );
} catch (error) {
  voiceSupported = false;
}

let briefingVoiceFinished = false;
let briefingVoiceRecordReady = false;
let briefingVoiceRun = 0;
let briefingVoiceSegments = [];
let briefingVoiceRate = 1;
let briefingVoicePaused = false;
let briefingVoiceUtterance = null;
let briefingVoiceStartTimer = 0;
let briefingVoiceStarted = false;
let briefingVoiceBeginAt = 0;

function speechMillimeters(value) {
  return `${Math.round(value * 1000)} 毫米`;
}

function speechDiameter(detail) {
  if (detail.type === '矩形风管') {
    if (Number.isFinite(detail.width) && Number.isFinite(detail.height)) {
      return `宽 ${speechMillimeters(detail.width)}，高 ${speechMillimeters(detail.height)}`;
    }
    return '资料里没有';
  }

  const property = Number.isFinite(detail.diameter) ? detail.diameter : null;
  const geometry = Number.isFinite(detail.geometryDiameter) ? detail.geometryDiameter : null;
  if (!detail.imported) return property === null ? '资料里没有' : speechMillimeters(property);
  if (property !== null && geometry !== null) {
    return Math.abs(property - geometry) > 0.002
      ? `资料 ${speechMillimeters(property)}，几何量出来 ${speechMillimeters(geometry)}`
      : speechMillimeters(property);
  }
  if (property !== null) return speechMillimeters(property);
  if (geometry !== null) return `资料里没有，几何量出来 ${speechMillimeters(geometry)}`;
  return '资料里没有';
}

function speechElevation(detail) {
  const property = Number.isFinite(detail.elevation) ? detail.elevation : null;
  const geometry = Number.isFinite(detail.geometryElevation) ? detail.geometryElevation : null;
  if (!detail.imported) return property === null ? '资料里没有' : `${property.toFixed(2)} 米`;
  if (property !== null && geometry !== null) {
    return Math.abs(property - geometry) > 0.03
      ? `资料 ${property.toFixed(2)} 米，几何量出来 ${geometry.toFixed(2)} 米`
      : `${property.toFixed(2)} 米`;
  }
  if (property !== null) return `${property.toFixed(2)} 米`;
  if (geometry !== null) return `资料里没有，几何量出来 ${geometry.toFixed(2)} 米`;
  return '资料里没有';
}

function speechClearance(detail) {
  if (!Number.isFinite(detail.clearance) || detail.clearanceRelevant === false) {
    return '资料里没有';
  }
  let text = `${detail.clearance.toFixed(2)} 米`;
  if (detail.low) {
    const limit = Number.isFinite(detail.lowLimit) ? detail.lowLimit.toFixed(2) : '';
    text += limit ? `，低于 ${limit} 米报警线，注意` : '，低于报警线，注意';
  }
  return text;
}

function buildBriefingVoiceSegments(detail) {
  const segments = [
    `交底卡：${detail.name || '未命名管线'}。系统：${detail.system || '资料里没有'}。类型：${detail.type || '资料里没有'}。`,
    `管径：${speechDiameter(detail)}。`,
    `标高：${speechElevation(detail)}。`,
  ];

  if (Number.isFinite(detail.clearance) && detail.clearanceRelevant !== false) {
    segments.push(`净高：${speechClearance(detail)}。`);
  }

  const rules = briefingSample.rules?.[detail.system];
  const items = Array.isArray(rules) && rules.length ? rules : null;
  segments.push('禁止事项。');
  if (items) {
    for (const rule of items) segments.push(rule);
  } else {
    segments.push(briefingSample.fallback || '资料里没有这条管线的交底要点。');
  }

  if (detail.imported && Array.isArray(detail.conflicts) && detail.conflicts.length) {
    segments.push('资料值和模型量出来的值有对不上的地方，请核对卡片上的提示。');
  }

  segments.push('语音只是辅助，不能代替书面交底和签字。');
  return segments;
}

function chineseVoice() {
  if (!voiceSupported) return null;
  const voices = window.speechSynthesis.getVoices?.() || [];
  return voices.find((voice) => /^zh/i.test(voice.lang) && voice.localService)
    || voices.find((voice) => /^zh/i.test(voice.lang))
    || null;
}

function setBriefingCaption(text) {
  if (briefingCaption) briefingCaption.textContent = text;
}

function setBriefingPauseLabel(paused) {
  if (!briefingPause) return;
  briefingPause.textContent = paused ? '继续' : '暂停';
  briefingPause.setAttribute('aria-label', paused ? '继续朗读' : '暂停朗读');
}

function updateBriefingHeard() {
  if (!briefingHeard) return;
  const show = Boolean(
    voiceSupported
    && briefingVoiceFinished
    && briefingVoiceRecordReady
    && briefingCurrentStatus === PIPE_STATUS.none,
  );
  briefingHeard.hidden = !show;
  if (briefingVoiceFinished && briefingVoiceRecordReady && !briefingVoiceUtterance) {
    setBriefingCaption(
      briefingCurrentStatus === PIPE_STATUS.none
        ? '朗读完毕。点「我已听清」继续，或点「重播」再听一遍。'
        : '朗读完毕。',
    );
  }
}

function refreshBriefingVoiceNote() {
  if (!briefingVoiceNote) return;
  if (!voiceSupported) {
    briefingVoiceNote.textContent = '这个浏览器不能朗读，请看文字交底。换一个浏览器可能可以。';
    return;
  }
  const voices = window.speechSynthesis.getVoices?.() || [];
  const hasChinese = voices.some((voice) => /^zh/i.test(voice.lang));
  if (voices.length > 0 && !hasChinese) {
    briefingVoiceNote.textContent =
      '没有检测到中文语音，可能不会出声。请到手机系统设置里下载中文语音；字幕仍然可以看。';
  } else {
    briefingVoiceNote.textContent =
      '第一次必须手动点按钮才会出声。朗读大约半分钟，可以暂停或重播。';
  }
}

function stopBriefingVoice() {
  briefingVoiceRun += 1;
  briefingVoiceFinished = false;
  briefingVoicePaused = false;
  briefingVoiceStarted = false;
  briefingVoiceBeginAt = 0;
  window.clearTimeout(briefingVoiceStartTimer);
  briefingVoiceStartTimer = 0;
  briefingVoiceUtterance = null;
  if (briefingPause) briefingPause.disabled = true;
  if (
    voiceSupported
    && (window.speechSynthesis.speaking
      || window.speechSynthesis.pending
      || window.speechSynthesis.paused)
  ) {
    try {
      window.speechSynthesis.cancel();
    } catch (error) {}
  }
  setBriefingPauseLabel(false);
  updateBriefingHeard();
  setBriefingCaption(VOICE_CAPTION_IDLE);
}

function setupBriefingVoice() {
  briefingVoiceSegments = [];
  stopBriefingVoice();
  if (briefingRate) briefingRate.textContent = `语速 ${briefingVoiceRate.toFixed(1)}×`;

  if (!voiceSupported) {
    if (briefingListen) briefingListen.disabled = true;
    if (briefingListenLabel) briefingListenLabel.textContent = '不能朗读';
    [briefingPause, briefingReplay, briefingRate].forEach((button) => {
      if (button) button.disabled = true;
    });
    refreshBriefingVoiceNote();
    setBriefingCaption('这个浏览器不能朗读，请看文字。');
    return;
  }

  if (briefingListen) briefingListen.disabled = false;
  if (briefingListenLabel) briefingListenLabel.textContent = '朗读交底';
  if (briefingPause) briefingPause.disabled = true;
  [briefingReplay, briefingRate].forEach((button) => {
    if (button) button.disabled = false;
  });
  refreshBriefingVoiceNote();
}

function finishBriefingVoice(run) {
  if (run !== briefingVoiceRun) return;

  // 有的浏览器没有中文语音时会瞬间把所有句子“读完”。没有真正开始过，就不算听完。
  const played = briefingVoiceStarted
    || (briefingVoiceBeginAt > 0 && performance.now() - briefingVoiceBeginAt > 1500);
  if (!played) {
    briefingVoiceUtterance = null;
    briefingVoicePaused = false;
    briefingVoiceFinished = false;
    setBriefingPauseLabel(false);
    if (briefingPause) briefingPause.disabled = true;
    updateBriefingHeard();
    setBriefingCaption('没有听到朗读。请检查手机的中文语音设置；字幕仍然可以看。');
    if (briefingVoiceNote) {
      briefingVoiceNote.textContent =
        '没有出声。请到手机系统设置里下载中文语音，或换一个浏览器；文字交底不受影响。';
    }
    return;
  }

  briefingVoiceUtterance = null;
  briefingVoicePaused = false;
  briefingVoiceFinished = true;
  setBriefingPauseLabel(false);
  if (briefingPause) briefingPause.disabled = true;
  setBriefingCaption(
    briefingCurrentStatus === PIPE_STATUS.none
      ? '朗读完毕。点「我已听清」继续，或点「重播」再听一遍。'
      : '朗读完毕。',
  );
  updateBriefingHeard();
}

function speakBriefingSegment(run, index) {
  if (run !== briefingVoiceRun) return;
  if (index >= briefingVoiceSegments.length) {
    finishBriefingVoice(run);
    return;
  }

  const text = briefingVoiceSegments[index];
  const utterance = new window.SpeechSynthesisUtterance(text);
  const voice = chineseVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang || 'zh-CN';
  utterance.rate = briefingVoiceRate;
  utterance.pitch = 1;
  utterance.volume = 1;

  utterance.onstart = () => {
    if (run !== briefingVoiceRun) return;
    window.clearTimeout(briefingVoiceStartTimer);
    briefingVoiceStartTimer = 0;
    briefingVoiceStarted = true;
    setBriefingCaption(text);
  };

  utterance.onend = () => {
    if (run !== briefingVoiceRun) return;
    window.clearTimeout(briefingVoiceStartTimer);
    briefingVoiceStartTimer = 0;
    briefingVoiceUtterance = null;
    speakBriefingSegment(run, index + 1);
  };

  utterance.onerror = (event) => {
    if (run !== briefingVoiceRun) return;
    if (event.error === 'interrupted' || event.error === 'canceled') return;
    window.clearTimeout(briefingVoiceStartTimer);
    briefingVoiceStartTimer = 0;
    briefingVoiceUtterance = null;
    briefingVoiceFinished = false;
    briefingVoicePaused = false;
    setBriefingPauseLabel(false);
    if (briefingPause) briefingPause.disabled = true;
    updateBriefingHeard();
    setBriefingCaption('朗读出错了，可以看上面的文字，或再点一次「朗读交底」。');
    if (briefingVoiceNote) {
      briefingVoiceNote.textContent =
        '朗读没有完成。请检查手机的中文语音设置；语音只是辅助，文字交底不受影响。';
    }
  };

  briefingVoiceUtterance = utterance;
  // 先把字幕放上去:有些浏览器不派发 onstart,字幕也不能空着
  setBriefingCaption(text);
  window.clearTimeout(briefingVoiceStartTimer);
  briefingVoiceStartTimer = window.setTimeout(() => {
    if (run !== briefingVoiceRun || briefingVoiceUtterance !== utterance) return;
    // 有些浏览器不会报错,只是一直不出声;等不到开始就提示一次
    if (
      window.speechSynthesis.speaking
      || window.speechSynthesis.pending
      || window.speechSynthesis.paused
    ) return;
    briefingVoiceUtterance = null;
    briefingVoiceFinished = false;
    setBriefingPauseLabel(false);
    if (briefingPause) briefingPause.disabled = true;
    updateBriefingHeard();
    setBriefingCaption('没有听到朗读。请检查手机的中文语音设置；字幕仍然可以看。');
    if (briefingVoiceNote) {
      briefingVoiceNote.textContent =
        '没有出声。请到手机系统设置里下载中文语音，或换一个浏览器；文字交底不受影响。';
    }
  }, 4000);

  window.speechSynthesis.speak(utterance);
}

function startBriefingVoice() {
  if (!voiceSupported || !selectedPipeDetail) return;
  stopBriefingVoice();
  briefingVoiceSegments = buildBriefingVoiceSegments(selectedPipeDetail);
  briefingVoicePaused = false;
  briefingVoiceStarted = false;
  briefingVoiceBeginAt = performance.now();
  setBriefingPauseLabel(false);
  if (briefingPause) briefingPause.disabled = false;
  setBriefingCaption('正在准备朗读…');
  speakBriefingSegment(briefingVoiceRun, 0);
}

function toggleBriefingPause() {
  if (!voiceSupported || !briefingVoiceUtterance) return;
  if (briefingVoicePaused) {
    window.speechSynthesis.resume();
    briefingVoicePaused = false;
  } else {
    window.speechSynthesis.pause();
    briefingVoicePaused = true;
  }
  setBriefingPauseLabel(briefingVoicePaused);
}

function cycleBriefingRate() {
  const index = VOICE_RATES.indexOf(briefingVoiceRate);
  briefingVoiceRate = VOICE_RATES[(index + 1) % VOICE_RATES.length];
  if (briefingRate) briefingRate.textContent = `语速 ${briefingVoiceRate.toFixed(1)}×`;
}

if (voiceSupported) {
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshBriefingVoiceNote);
  } catch (error) {}
}

/* ---------- 交底状态和本地记录 ---------- */

let briefingRecordRun = 0;
let briefingCurrentStatus = PIPE_STATUS.none;
let briefingShareReady = false;
let briefingShareBusy = false;
let briefingShareError = false;
let recordShareTarget = null;
let recordShareBusy = false;
let confirmStatus = PIPE_STATUS.briefed;

// 现场照片和签字只在这次确认里有效,保存后跟着记录走
let confirmPhoto = '';
let signatureInk = false;
let signatureDrawing = false;
let signatureLast = null;

// 作废记录:原记录保留,只加标记
let voidingRecord = null;
let voidReturnFocus = null;

// 清空本机记录要点两次
let recordsClearArmed = false;
let recordsClearTimer = 0;

// 记录页:一次读出当前模型的全部记录,筛选只在这份缓存上做
let recordsCache = [];
let recordsStatusFilter = 'all';
let recordsExportBusy = false;
let recordsBackupBusy = false;

// 交底二维码:每次打开页面时读当前模型的构件,默认全选
const QR_EXPORT_LIMIT = 120;
let qrPipes = [];
let qrSelected = new Set();
let qrBusy = false;
let deepLinkHandled = false;

// 记录按模型分开存,换模型不会把别的项目的记录混进来
function currentModelKey() {
  if (modelState.kind === 'sample') return 'sample';
  return `${modelState.kind}:${modelState.fileName || modelState.name || 'untitled'}`;
}

function createRecordItem(record, { showName = true } = {}) {
  const item = document.createElement('li');
  item.className = 'record-item';
  if (record.voided) item.classList.add('is-voided');

  const statusText = record.voided ? '已作废' : record.status;
  const head = document.createElement('div');
  head.className = 'record-head';
  const name = document.createElement('b');
  name.className = 'record-name';
  name.textContent = showName ? (record.pipeName || '未命名构件') : statusText;
  head.append(name);
  if (showName) {
    const status = document.createElement('span');
    status.className = 'record-status';
    status.textContent = statusText;
    head.append(status);
  }

  const meta = document.createElement('p');
  meta.className = 'record-meta';
  const parts = [];
  if (record.pipeCode) parts.push(`构件编号 ${record.pipeCode}`);
  if (record.voided) parts.push(`原${record.status}`);
  parts.push(formatRecordTime(record.createdAt));
  parts.push(`确认人 ${record.actor || '未填'}`);
  if (record.voided) {
    parts.push(`作废人 ${record.voidedBy || '未填'}`);
    if (record.voidedAt) parts.push(`作废时间 ${formatRecordTime(record.voidedAt)}`);
  }
  meta.textContent = parts.join(' · ');

  item.append(head, meta);
  if (record.note) {
    const note = document.createElement('p');
    note.className = 'record-note';
    note.textContent = record.note;
    item.append(note);
  }
  if (record.voided && record.voidReason) {
    const reason = document.createElement('p');
    reason.className = 'record-void-note';
    reason.textContent = `作废原因：${record.voidReason}`;
    item.append(reason);
  }
  if (record.photo || record.signature) {
    const media = document.createElement('div');
    media.className = 'record-media';
    if (record.photo) {
      const photo = document.createElement('img');
      photo.className = 'record-photo';
      photo.src = record.photo;
      photo.alt = '现场照片';
      media.append(photo);
    }
    if (record.signature) {
      const signature = document.createElement('img');
      signature.className = 'record-signature';
      signature.src = record.signature;
      signature.alt = '手写签字';
      media.append(signature);
    }
    item.append(media);
  }
  const actions = document.createElement('div');
  actions.className = 'record-actions';

  const exportButton = document.createElement('button');
  exportButton.className = 'record-void';
  exportButton.type = 'button';
  exportButton.textContent = '导出这条';
  exportButton.addEventListener('click', () => {
    const name = record.pipeCode || record.pipeName || recordDateKey(record.createdAt);
    exportRecordsPdf(
      [record],
      '交底记录',
      `透视筑检-交底记录-${safeFilePart(name)}.pdf`,
    );
  });
  actions.append(exportButton);

  if (!record.voided) {
    const voidButton = document.createElement('button');
    voidButton.className = 'record-void';
    voidButton.type = 'button';
    voidButton.textContent = '作废这条记录';
    voidButton.addEventListener('click', () => openVoidPage(record, voidButton));
    actions.append(voidButton);
  }

  item.append(actions);
  return item;
}

function renderBriefingHistory(records) {
  if (!briefingHistory || !briefingRecordList) return;
  briefingRecordList.replaceChildren();
  if (!records.length) {
    briefingHistory.hidden = true;
    return;
  }
  briefingHistory.hidden = false;
  const newestFirst = records.slice().reverse();
  for (const record of newestFirst) {
    briefingRecordList.append(createRecordItem(record, { showName: false }));
  }
}

function setBriefingAction(status, failed = false) {
  if (!briefingConfirm || !briefingConfirmNote) return;

  if (failed) {
    briefingConfirm.hidden = true;
    briefingConfirmNote.textContent = '记录读不出来。换个浏览器试试，或看看是不是开了无痕模式。';
    updateBriefingHeard();
    return;
  }

  if (status === PIPE_STATUS.confirmed) {
    briefingConfirm.hidden = true;
    briefingConfirmNote.textContent = '这根管线已经确认安装。';
    updateBriefingHeard();
    return;
  }

  briefingConfirm.hidden = false;
  if (status === PIPE_STATUS.briefed) {
    briefingConfirm.textContent = '确认已安装';
    briefingConfirmNote.textContent = '装完再确认一次。';
  } else {
    briefingConfirm.textContent = '我已看懂';
    briefingConfirmNote.textContent = '装前确认，装完再确认。';
  }
  updateBriefingHeard();
}

function signaturePoint(event) {
  const rect = signaturePad.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function resizeSignaturePad() {
  if (!signaturePad || !signaturePad.offsetWidth) return;
  const rect = signaturePad.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  signaturePad.width = Math.round(rect.width * ratio);
  signaturePad.height = Math.round(rect.height * ratio);

  const context = signaturePad.getContext('2d');
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = getComputedStyle(root).getPropertyValue('--signature-ink').trim() || '#1d1f22';
}

function clearSignature() {
  if (signaturePad) {
    const context = signaturePad.getContext('2d');
    context?.save();
    context?.setTransform(1, 0, 0, 1, 0, 0);
    context?.clearRect(0, 0, signaturePad.width, signaturePad.height);
    context?.restore();
  }
  signatureInk = false;
  signatureDrawing = false;
  signatureLast = null;
  if (signaturePlaceholder) signaturePlaceholder.hidden = false;
}

function beginSignature(event) {
  if (!signaturePad || signatureDrawing || event.button > 0) return;
  event.preventDefault();
  signaturePad.setPointerCapture?.(event.pointerId);
  const point = signaturePoint(event);
  const context = signaturePad.getContext('2d');
  if (!context) return;

  signatureDrawing = true;
  signatureInk = true;
  signatureLast = point;
  if (signaturePlaceholder) signaturePlaceholder.hidden = true;

  context.beginPath();
  context.moveTo(point.x, point.y);
  context.lineTo(point.x + 0.01, point.y + 0.01);
  context.stroke();
}

function moveSignature(event) {
  if (!signatureDrawing || !signatureLast) return;
  event.preventDefault();
  const point = signaturePoint(event);
  const context = signaturePad.getContext('2d');
  if (!context) return;

  context.beginPath();
  context.moveTo(signatureLast.x, signatureLast.y);
  context.lineTo(point.x, point.y);
  context.stroke();
  signatureLast = point;
}

function endSignature(event) {
  if (!signatureDrawing) return;
  signatureDrawing = false;
  signatureLast = null;
  try {
    signaturePad?.releasePointerCapture?.(event.pointerId);
  } catch (error) {}
}

function resetProofFields() {
  confirmPhoto = '';
  if (proofPhotoInput) proofPhotoInput.value = '';
  if (proofPhotoImage) proofPhotoImage.removeAttribute('src');
  if (proofPhotoPreview) proofPhotoPreview.hidden = true;
  if (proofPhotoLabel) proofPhotoLabel.textContent = '拍照或从相册选';
  clearSignature();
}

async function handleProofPhoto() {
  const file = proofPhotoInput?.files?.[0];
  if (!file) return;

  if (confirmError) {
    confirmError.hidden = true;
    confirmError.textContent = '';
  }
  if (proofPhotoPick) proofPhotoPick.disabled = true;
  if (confirmSave) confirmSave.disabled = true;

  try {
    confirmPhoto = await compressPhotoFile(file);
    if (proofPhotoImage) proofPhotoImage.src = confirmPhoto;
    if (proofPhotoPreview) proofPhotoPreview.hidden = false;
    if (proofPhotoLabel) proofPhotoLabel.textContent = '重新拍照或选图';
  } catch (error) {
    confirmPhoto = '';
    if (proofPhotoPreview) proofPhotoPreview.hidden = true;
    if (confirmError) {
      confirmError.textContent = error.message || '这张照片读不出来，换一张试试。';
      confirmError.hidden = false;
    }
  } finally {
    if (proofPhotoInput) proofPhotoInput.value = '';
    if (proofPhotoPick) proofPhotoPick.disabled = false;
    if (confirmSave) confirmSave.disabled = false;
  }
}

function removeProofPhoto() {
  confirmPhoto = '';
  if (proofPhotoInput) proofPhotoInput.value = '';
  if (proofPhotoImage) proofPhotoImage.removeAttribute('src');
  if (proofPhotoPreview) proofPhotoPreview.hidden = true;
  if (proofPhotoLabel) proofPhotoLabel.textContent = '拍照或从相册选';
}

async function refreshBriefingRecords(detail = selectedPipeDetail) {
  if (!detail?.key || !briefingState) return;
  const run = ++briefingRecordRun;
  briefingVoiceRecordReady = false;
  briefingShareReady = false;
  briefingShareError = false;
  updateBriefingHeard();
  updateBriefingShareButton();

  let records = null;
  try {
    records = await listRecords({ modelKey: currentModelKey(), pipeKey: detail.key });
  } catch (error) {
    if (run !== briefingRecordRun) return;
    briefingCurrentStatus = PIPE_STATUS.none;
    briefingVoiceRecordReady = false;
    briefingShareReady = false;
    briefingShareError = true;
    setBriefingAction(PIPE_STATUS.none, true);
    briefingState.textContent = '记录读不出来';
    renderBriefingHistory([]);
    syncRecordSharePrompt([]);
    updateBriefingHeard();
    updateBriefingShareButton();
    return;
  }
  if (run !== briefingRecordRun) return;

  const status = pipeStatusFromRecords(records);
  briefingCurrentStatus = status;
  briefingVoiceRecordReady = true;
  briefingShareReady = true;
  briefingShareError = false;
  briefingState.textContent = status;
  setBriefingAction(status);
  renderBriefingHistory(records);
  syncRecordSharePrompt(records);
  updateBriefingHeard();
  updateBriefingShareButton();
}

function openConfirmPage(status) {
  if (!selectedPipeDetail) return;
  // 填确认表和签字时不要让朗读继续在后台响;已经读完就保留「我已听清」
  if (
    voiceSupported
    && (window.speechSynthesis.speaking
      || window.speechSynthesis.pending
      || window.speechSynthesis.paused)
  ) {
    stopBriefingVoice();
  }
  confirmStatus = status === PIPE_STATUS.confirmed ? PIPE_STATUS.confirmed : PIPE_STATUS.briefed;

  if (confirmTitle) confirmTitle.textContent = confirmStatus === PIPE_STATUS.confirmed ? '确认已安装' : '确认已交底';
  if (confirmPipe) confirmPipe.textContent = selectedPipeDetail.name || '未命名管线';
  if (confirmCode) confirmCode.textContent = selectedPipeDetail.code || '资料里没有';
  if (confirmTime) confirmTime.textContent = '保存时自动记录';
  if (confirmActor) confirmActor.value = '';
  if (confirmNote) confirmNote.value = '';
  if (confirmError) {
    confirmError.hidden = true;
    confirmError.textContent = '';
  }
  if (confirmSave) confirmSave.disabled = false;
  if (confirmNoteHint) {
    confirmNoteHint.textContent = confirmStatus === PIPE_STATUS.confirmed
      ? '保存后状态会变成已确认。'
      : '保存后状态会变成已交底。';
  }

  if (proofFields) proofFields.hidden = confirmStatus !== PIPE_STATUS.confirmed;
  resetProofFields();

  openPageLayer(confirmLayer, confirmPage, confirmBack);
  if (proofFields && !proofFields.hidden) {
    requestAnimationFrame(() => resizeSignaturePad());
  }
}

function closeConfirmPage() {
  closePageLayer(confirmLayer, briefingConfirm);
}

function openVoidPage(record, focusTarget) {
  if (!record) return;
  voidingRecord = record;
  voidReturnFocus = focusTarget || null;

  if (voidPipe) voidPipe.textContent = record.pipeName || '未命名构件';
  if (voidStatus) {
    const code = record.pipeCode ? ` · ${record.pipeCode}` : '';
    voidStatus.textContent = `${record.status || '未交底'}${code}`;
  }
  if (voidTime) voidTime.textContent = formatRecordTime(record.createdAt);
  if (voidActor) voidActor.value = '';
  if (voidReason) voidReason.value = '';
  if (voidError) {
    voidError.hidden = true;
    voidError.textContent = '';
  }
  if (voidSave) voidSave.disabled = false;

  openPageLayer(voidLayer, voidPage, voidActor);
}

function closeVoidPage() {
  closePageLayer(voidLayer, voidReturnFocus);
  voidingRecord = null;
}

async function submitVoid() {
  if (!voidingRecord) return;
  const actor = voidActor?.value?.trim() || '';
  const reason = voidReason?.value?.trim() || '';

  if (!actor) {
    if (voidError) {
      voidError.textContent = '请填写作废人姓名。';
      voidError.hidden = false;
    }
    voidActor?.focus();
    return;
  }
  if (!reason) {
    if (voidError) {
      voidError.textContent = '请填写作废原因。';
      voidError.hidden = false;
    }
    voidReason?.focus();
    return;
  }

  if (voidSave) voidSave.disabled = true;
  if (voidError) {
    voidError.hidden = true;
    voidError.textContent = '';
  }

  try {
    await voidRecord(voidingRecord.id, { actor, reason });
  } catch (error) {
    console.warn('[records] 作废失败', error);
    if (voidError) {
      voidError.textContent = error.message || '记录没作废，再试一次。';
      voidError.hidden = false;
    }
    if (voidSave) voidSave.disabled = false;
    return;
  }

  if (voidSave) voidSave.disabled = false;
  closeVoidPage();
  if (statusLine) statusLine.textContent = '已作废这条记录';
  await refreshBriefingRecords(selectedPipeDetail);
  if (recordsLayer && !recordsLayer.hidden) await renderRecordsPage();
}

function resetRecordsClear() {
  recordsClearArmed = false;
  window.clearTimeout(recordsClearTimer);
  if (recordsClear) recordsClear.textContent = '清空本机记录';
  if (recordsClearWarn) {
    recordsClearWarn.hidden = true;
    recordsClearWarn.textContent = '再点一次，清空这台设备上的全部记录，不能恢复。';
  }
}

async function handleRecordsClear() {
  if (!recordsClearArmed) {
    recordsClearArmed = true;
    window.clearTimeout(recordsClearTimer);
    if (recordsClear) recordsClear.textContent = '确认清空全部记录';
    if (recordsClearWarn) recordsClearWarn.hidden = false;
    recordsClearTimer = window.setTimeout(resetRecordsClear, 6000);
    return;
  }

  resetRecordsClear();
  if (recordsClear) recordsClear.disabled = true;
  try {
    await clearRecords();
    if (statusLine) statusLine.textContent = '已清空本机记录';
    await refreshBriefingRecords(selectedPipeDetail);
    await renderRecordsPage();
  } catch (error) {
    console.warn('[records] 清空失败', error);
    if (recordsClearWarn) {
      recordsClearWarn.textContent = error.message || '记录没清掉，再试一次。';
      recordsClearWarn.hidden = false;
    }
  } finally {
    if (recordsClear) recordsClear.disabled = false;
  }
}

async function submitConfirmRecord() {
  if (!selectedPipeDetail) return;
  const actor = confirmActor?.value?.trim() || '';
  if (!actor) {
    if (confirmError) {
      confirmError.textContent = '请填写确认人姓名。';
      confirmError.hidden = false;
    }
    confirmActor?.focus();
    return;
  }

  const withProof = Boolean(proofFields && !proofFields.hidden);
  const photo = withProof ? confirmPhoto : '';
  const signature = withProof ? signatureDataUrl(signaturePad, signatureInk) : '';

  if (confirmSave) confirmSave.disabled = true;
  if (confirmError) {
    confirmError.hidden = true;
    confirmError.textContent = '';
  }

  try {
    await saveRecord({
      modelKey: currentModelKey(),
      pipeKey: selectedPipeDetail.key,
      pipeCode: selectedPipeDetail.code || '',
      pipeName: selectedPipeDetail.name || '',
      pipeSystem: selectedPipeDetail.system || '',
      status: confirmStatus,
      actor,
      note: confirmNote?.value || '',
      photo,
      signature,
    });
  } catch (error) {
    console.warn('[records] 保存失败', error);
    if (confirmError) {
      confirmError.textContent = error.message || '记录没存进去，再试一次。';
      confirmError.hidden = false;
    }
    if (confirmSave) confirmSave.disabled = false;
    return;
  }

  if (confirmSave) confirmSave.disabled = false;
  const savedStatus = confirmStatus;
  closeConfirmPage();
  if (statusLine) {
    statusLine.textContent = savedStatus === PIPE_STATUS.confirmed
      ? '已记录：确认安装'
      : '已记录：已交底';
  }
  await refreshBriefingRecords(selectedPipeDetail);
}

function recordDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function renderRecordsSummary(records) {
  if (!recordsNoneCount || !recordsBriefedCount || !recordsConfirmedCount) return;

  if (!viewer?.getPipeRecords) {
    recordsNoneCount.textContent = '--';
    recordsBriefedCount.textContent = '--';
    recordsConfirmedCount.textContent = '--';
    return;
  }

  const byPipe = new Map();
  for (const record of records) {
    if (record.voided) continue;
    const list = byPipe.get(record.pipeKey) || [];
    list.push(record);
    byPipe.set(record.pipeKey, list);
  }

  const counts = { none: 0, briefed: 0, confirmed: 0 };
  for (const pipe of viewer.getPipeRecords()) {
    const status = pipeStatusFromRecords(byPipe.get(pipe.key) || []);
    if (status === PIPE_STATUS.confirmed) counts.confirmed += 1;
    else if (status === PIPE_STATUS.briefed) counts.briefed += 1;
    else counts.none += 1;
  }

  recordsNoneCount.textContent = String(counts.none);
  recordsBriefedCount.textContent = String(counts.briefed);
  recordsConfirmedCount.textContent = String(counts.confirmed);
}

function recordsMatchingFilters(records) {
  const query = String(recordsSearch?.value || '').trim().toLowerCase();
  const date = recordsDate?.value || '';

  return records.filter((record) => {
    if (recordsStatusFilter === '已作废') {
      if (!record.voided) return false;
    } else if (recordsStatusFilter !== 'all') {
      if (record.voided || record.status !== recordsStatusFilter) return false;
    }
    if (query) {
      const text = `${record.pipeName || ''} ${record.pipeCode || ''} ${record.actor || ''}`.toLowerCase();
      if (!text.includes(query)) return false;
    }
    if (date && recordDateKey(record.createdAt) !== date) return false;
    return true;
  });
}

function applyRecordsView() {
  if (!recordsEmpty || !recordsList) return;

  const hasRecords = recordsCache.length > 0;
  recordsEmpty.hidden = hasRecords;
  if (recordsFilters) recordsFilters.hidden = !hasRecords;
  if (recordsExportBlock) recordsExportBlock.hidden = !hasRecords;
  if (recordsFootnote) recordsFootnote.hidden = !hasRecords;
  if (recordsManage) recordsManage.hidden = false;
  if (recordsClear) recordsClear.hidden = !hasRecords;
  if (!hasRecords) {
    recordsList.hidden = true;
    if (recordsFilterEmpty) recordsFilterEmpty.hidden = true;
    recordsList.replaceChildren();
    return;
  }

  const filtered = recordsMatchingFilters(recordsCache);
  if (!filtered.length) {
    recordsList.hidden = true;
    if (recordsFilterEmpty) recordsFilterEmpty.hidden = false;
    recordsList.replaceChildren();
    return;
  }

  if (recordsFilterEmpty) recordsFilterEmpty.hidden = true;
  recordsList.hidden = false;
  recordsList.replaceChildren(...filtered.slice().reverse().map((record) => createRecordItem(record)));
}

function resetRecordsFilters() {
  if (recordsSearch) recordsSearch.value = '';
  if (recordsDate) recordsDate.value = '';
  recordsStatusFilter = 'all';
  recordsStatusButtons.forEach((button) => {
    const active = button.dataset.recordStatus === 'all';
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  applyRecordsView();
}

async function renderRecordsPage() {
  if (!recordsEmpty || !recordsList) return;
  resetRecordsClear();

  let records = null;
  try {
    records = await listRecords({ modelKey: currentModelKey() });
  } catch (error) {
    console.warn('[records] 读取失败', error);
  }

  if (records === null) {
    recordsCache = [];
    recordsEmpty.hidden = false;
    recordsList.hidden = true;
    if (recordsFootnote) recordsFootnote.hidden = true;
    if (recordsManage) recordsManage.hidden = true;
    if (recordsFilters) recordsFilters.hidden = true;
    if (recordsExportBlock) recordsExportBlock.hidden = true;
    if (recordsNoneCount) recordsNoneCount.textContent = '--';
    if (recordsBriefedCount) recordsBriefedCount.textContent = '--';
    if (recordsConfirmedCount) recordsConfirmedCount.textContent = '--';
    const title = recordsEmpty.querySelector('h3');
    const text = recordsEmpty.querySelector('p');
    if (title) title.textContent = '记录读不出来';
    if (text) text.textContent = '这个浏览器可能不支持本地记录。换个浏览器，或关掉无痕模式再试。';
    return;
  }

  recordsCache = records;
  const title = recordsEmpty.querySelector('h3');
  const text = recordsEmpty.querySelector('p');
  if (title) title.textContent = '还没有交底记录';
  if (text) text.textContent = '在交底卡上点「我已看懂」或「确认已安装」，记录会出现在这里。';

  renderRecordsSummary(records);
  applyRecordsView();
}

function normalizeLowClearance(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULT_LOW_CLEARANCE;
  const clamped = Math.min(LOW_CLEARANCE_MAX, Math.max(LOW_CLEARANCE_MIN, number));
  return Number((Math.round(clamped / LOW_CLEARANCE_STEP) * LOW_CLEARANCE_STEP).toFixed(2));
}

function readLowClearance() {
  try {
    const raw = localStorage.getItem(LOW_CLEARANCE_KEY);
    if (raw === null) return DEFAULT_LOW_CLEARANCE;
    return normalizeLowClearance(raw);
  } catch (error) {
    return DEFAULT_LOW_CLEARANCE;
  }
}

function refreshSelectedPipeThreshold() {
  if (!selectedPipeDetail) return;
  const clearance = selectedPipeDetail.clearance;
  const relevant = selectedPipeDetail.clearanceRelevant !== false;
  selectedPipeDetail = {
    ...selectedPipeDetail,
    low: relevant && Number.isFinite(clearance) && clearance >= 0 && clearance < lowClearanceLimit,
    lowLimit: lowClearanceLimit,
  };
  if (pipeCard && !pipeCard.hidden) renderPipeCard(selectedPipeDetail);
  if (briefingLayer && !briefingLayer.hidden) renderBriefingPage(selectedPipeDetail);
}

function zoneName(zoneId) {
  if (!zoneId) return '';
  const zone = zonesData?.zones?.find((item) => item.id === zoneId);
  return zone?.name || '';
}

function appendHealthEmpty(list, text) {
  if (!list) return;
  const item = document.createElement('li');
  item.className = 'health-empty';
  item.textContent = text;
  list.append(item);
}

function appendHealthItem(list, { title, meta, issue, value, alarm = false }) {
  if (!list) return;
  const item = document.createElement('li');
  item.className = 'about-item health-item';

  const heading = document.createElement('h4');
  heading.textContent = title;
  if (value) {
    const amount = document.createElement('span');
    amount.className = alarm ? 'health-value is-alarm' : 'health-value';
    amount.textContent = value;
    heading.append(amount);
  }
  item.append(heading);

  const detail = document.createElement('p');
  detail.textContent = meta;
  item.append(detail);

  if (issue) {
    const note = document.createElement('p');
    note.className = 'health-issue';
    note.textContent = issue;
    item.append(note);
  }

  list.append(item);
}

// 导入模型的构件可能上千个,页面只列前 50 条,总数照实写在统计里
const HEALTH_LIST_LIMIT = 50;

function appendHealthItems(list, items, renderItem) {
  const shown = items.slice(0, HEALTH_LIST_LIMIT);
  for (const item of shown) renderItem(item);
  if (items.length > shown.length) {
    appendHealthEmpty(list, `只列出前 ${HEALTH_LIST_LIMIT} 条,另有 ${items.length - shown.length} 条没有展开。`);
  }
}

function yieldToUi() {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function loadCollisionItems() {
  if (collisionState === 'busy' || collisionState === 'ready' || collisionState === 'skipped') return;

  // 导入模型的机电构件可能上千个,两两比较会拖慢手机,这次直接说清楚不做
  const componentCount = viewer?.getPipeRecords?.().length || 0;
  if (componentCount > 200) {
    collisionState = 'skipped';
    renderCollisionSection(true);
    refreshIssuesPageIfOpen();
    return;
  }

  collisionState = 'busy';
  renderCollisionSection(true);
  refreshIssuesPageIfOpen();
  const run = ++collisionRun;
  // 先让画面把“正在检查”画出来,再开始切段和比较
  await yieldToUi();
  const pipes = viewer?.getCollisionPipes?.() || [];
  const found = new Map();
  let checked = 0;

  try {
    // 管线多的时候分批让出主线程,手机上不会一直转圈卡住
    for (let i = 0; i < pipes.length; i += 1) {
      const a = pipes[i];
      if (!a?.segments?.length) continue;

      for (let j = i + 1; j < pipes.length; j += 1) {
        const b = pipes[j];
        if (!b?.segments?.length) continue;
        // 同一系统内部的弯头、三通、阀门是正常连接,不报
        if (a.system && b.system && a.system === b.system) continue;

        for (const segmentA of a.segments) {
          for (const segmentB of b.segments) {
            const overlap = segmentOverlap(segmentA, segmentB);
            checked += 1;
            if (overlap) {
              const key = [a.id, b.id].sort().join('|');
              const previous = found.get(key);
              if (!previous || overlap.volume > previous.volume) {
                found.set(key, { key, a, b, point: overlap.center, volume: overlap.volume });
              }
            }

            if (checked % 300 === 0) {
              await yieldToUi();
              if (run !== collisionRun) return;
            }
          }
        }
      }
    }

    collisionItems = [...found.values()].sort((left, right) => right.volume - left.volume);
    collisionState = 'ready';
  } catch (error) {
    console.warn('[collision] 疑似碰撞检查没有完成', error);
    collisionState = 'error';
  }

  if (run === collisionRun && healthLayer && !healthLayer.hidden) {
    renderHealthPage();
    petReportHealth();
  }
  if (run === collisionRun) refreshIssuesPageIfOpen();
}

function renderCollisionSection(hasViewer) {
  if (healthCollisionCount) {
    if (!hasViewer) healthCollisionCount.textContent = '--';
    else if (collisionState === 'ready') healthCollisionCount.textContent = String(collisionItems.length);
    else if (collisionState === 'skipped') healthCollisionCount.textContent = '—';
    else healthCollisionCount.textContent = '…';
  }

  if (healthCollisionSummary) {
    if (!hasViewer) {
      healthCollisionSummary.textContent = '读不到模型，暂时不能检查碰撞。';
    } else if (collisionState === 'skipped') {
      healthCollisionSummary.textContent =
        '这个模型的机电构件比较多，两两比较会拖慢手机，这次跳过疑似碰撞检查。命名、低净高和缺失属性照常检查。';
    } else if (collisionState === 'busy') {
      healthCollisionSummary.textContent = '正在检查，手机上可能要等几秒。';
    } else if (collisionState === 'error') {
      healthCollisionSummary.textContent = '这次没有检查完，返回后重新打开模型体检再试一次。';
    } else if (collisionState !== 'ready') {
      healthCollisionSummary.textContent = '还没有检查。';
    } else if (collisionItems.length === 0) {
      healthCollisionSummary.textContent = '没有发现不同系统管线之间的疑似碰撞。';
    } else {
      healthCollisionSummary.textContent =
        `发现 ${collisionItems.length} 处。包围盒是粗算，贴着或相交都会报，全部是疑似，需要人工复核。`;
    }
  }

  if (!healthCollisionList) return;
  healthCollisionList.replaceChildren();
  if (!hasViewer || collisionState !== 'ready' || collisionItems.length === 0) return;

  for (const item of collisionItems) {
    const listItem = document.createElement('li');
    listItem.className = 'about-item health-item health-collision-item';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'health-collision';
    button.dataset.collisionKey = item.key;

    const heading = document.createElement('h4');
    const names = document.createElement('span');
    names.textContent = `${item.a.name || '未命名管线'} × ${item.b.name || '未命名管线'}`;
    const value = document.createElement('span');
    value.className = 'health-value';
    value.textContent = '疑似';
    heading.append(names, value);

    const meta = document.createElement('p');
    meta.textContent = `${item.a.system || '资料里没有'} / ${item.b.system || '资料里没有'}`;

    const hint = document.createElement('p');
    hint.className = 'health-action-hint';
    hint.textContent = '点一下在模型里定位';

    button.append(heading, meta, hint);
    listItem.append(button);
    healthCollisionList.append(listItem);
  }
}

function renderHealthPage() {
  if (!healthLayer) return;

  const records = viewer?.getPipeRecords?.() || [];
  const report = buildModelHealth(records, lowClearanceLimit);
  const hasViewer = Boolean(viewer?.getPipeRecords);
  const modelInfo = viewer?.getModelInfo?.();
  // 导入模型没有楼板标高时,净高算不出来;不能写成“没有低净高”
  const noFloors = modelInfo?.kind === 'imported' && !modelInfo.floors?.length;

  if (healthTotal) healthTotal.textContent = hasViewer ? String(report.total) : '--';
  if (healthLowCount) {
    healthLowCount.textContent = hasViewer ? String(report.lowClearance.count) : '--';
    healthLowCount.classList.toggle('is-alarm', hasViewer && report.lowClearance.count > 0);
  }
  if (healthMissingCount) {
    healthMissingCount.textContent = hasViewer ? String(report.missing.count) : '--';
  }
  renderCollisionSection(hasViewer);
  if (hasViewer && collisionState === 'idle') loadCollisionItems();
  if (healthThreshold) healthThreshold.textContent = `${report.threshold.toFixed(2)} m`;

  if (healthNamingList) {
    healthNamingList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthNamingList, '这台设备不支持 3D 预览，读不到构件。');
    } else if (report.naming.count === 0) {
      appendHealthEmpty(healthNamingList, '所有构件的名称和系统都能识别。');
    } else {
      appendHealthItems(healthNamingList, report.naming.items, (item) => {
        appendHealthItem(healthNamingList, {
          title: item.record.name || '未命名管线',
          meta: `系统：${item.record.system || '资料里没有'} · 类型：${item.record.type || '资料里没有'}`,
          issue: `问题：${item.issues.join('、')}`,
        });
      });
    }
  }

  if (healthLowList) {
    healthLowList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthLowList, '读不到模型，暂时不能检查净高。');
    } else if (noFloors) {
      appendHealthEmpty(healthLowList, '这个模型里没有可用的楼板标高，算不出净高。');
    } else if (report.lowClearance.count > 0) {
      appendHealthItems(healthLowList, report.lowClearance.items, (item) => {
        const zone = zoneName(item.record.zoneId);
        appendHealthItem(healthLowList, {
          title: item.record.name || '未命名管线',
          meta: [item.record.system || '资料里没有', zone].filter(Boolean).join(' · '),
          issue: `低于 ${report.threshold.toFixed(2)} m`,
          value: `${item.clearance.toFixed(2)} m`,
          alarm: true,
        });
      });
    }
  }

  if (healthLowSummary) {
    if (!hasViewer) healthLowSummary.textContent = '';
    else if (noFloors) {
      healthLowSummary.textContent = '这个模型里没有可用的楼板标高，算不出净高。';
    } else if (report.lowClearance.count === 0) {
      healthLowSummary.textContent = `没有低于 ${report.threshold.toFixed(2)} m 的点位。`;
    } else {
      const lowest = report.lowClearance.items[0].clearance;
      healthLowSummary.textContent =
        `共 ${report.lowClearance.count} 处，最低 ${lowest.toFixed(2)} m。`;
    }
  }

  if (healthMissingList) {
    healthMissingList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthMissingList, '读不到模型，暂时不能检查属性。');
    } else if (report.missing.count > 0) {
      appendHealthItems(healthMissingList, report.missing.items, (item) => {
        appendHealthItem(healthMissingList, {
          title: item.record.name || '未命名管线',
          meta: `系统：${item.record.system || '资料里没有'} · 类型：${item.record.type || '资料里没有'}`,
          issue: `缺：${item.fields.join('、')}`,
        });
      });
    }
  }

  if (healthMissingSummary) {
    if (!hasViewer) {
      healthMissingSummary.textContent = '';
    } else {
      const parts = Object.entries(report.missing.byField)
        .map(([field, count]) => `${field} ${count} 根`);
      healthMissingSummary.textContent = parts.length ? parts.join(' · ') : '没有缺失属性。';
    }
  }
}

function syncHealthSummary() {
  if (!healthSummary) return;
  if (!viewer?.getPipeRecords) {
    healthSummary.textContent = '--';
    return;
  }
  const info = viewer.getModelInfo?.();
  if (info?.kind === 'imported' && !info.floors?.length) {
    healthSummary.textContent = '低净高 —';
    return;
  }
  const report = buildModelHealth(viewer.getPipeRecords(), lowClearanceLimit);
  healthSummary.textContent = `低净高 ${report.lowClearance.count}`;
}

function applyLowClearance(value, persist = true) {
  lowClearanceLimit = normalizeLowClearance(value);

  if (lowClearanceRange) lowClearanceRange.value = String(lowClearanceLimit);
  if (lowClearanceOutput) lowClearanceOutput.textContent = `${lowClearanceLimit.toFixed(2)} m`;
  viewer?.setLowClearanceLimit?.(lowClearanceLimit);

  if (persist) {
    try {
      localStorage.setItem(LOW_CLEARANCE_KEY, String(lowClearanceLimit));
    } catch (error) {}
  }

  refreshSelectedPipeThreshold();
  syncHealthSummary();
  if (healthLayer && !healthLayer.hidden) renderHealthPage();
  refreshIssuesPageIfOpen();
}

function openHealthPage() {
  setHealthExportStatus('');
  if (collisionState === 'error') collisionState = 'idle';
  updateHealthIntro();
  renderHealthPage();
  openPageLayer(healthLayer, healthPage, healthBack);
  petHealthKey = '';
  petReportHealth();
}

function closeHealthPage() {
  closePageLayer(healthLayer, menuButton);
}

function updateHealthIntro() {
  if (!healthIntro) return;
  const tail = '只查命名、低净高、缺失属性和疑似碰撞，结果要人工复核；不生成管径、标高。';
  if (modelState.kind === 'public') {
    healthIntro.textContent = `公开样板 Duplex Apartment（buildingSMART，CC BY 4.0），不是真实项目。${tail}`;
  } else if (modelState.kind === 'file') {
    healthIntro.textContent = `本机导入的 ${modelState.fileName || '模型文件'}。模型来源和许可请自行确认。${tail}`;
  } else {
    healthIntro.textContent = `教学样板，不是真实项目。${tail}`;
  }
}

/* ---------- 问题清单 ---------- */

function updateIssuesIntro() {
  if (!issuesIntro) return;
  const tail = '只列低净高、疑似碰撞和缺失属性，点条目回模型定位；结果要人工复核。';
  if (modelState.kind === 'public') {
    issuesIntro.textContent = `公开样板 Duplex Apartment（buildingSMART，CC BY 4.0），不是真实项目。${tail}`;
  } else if (modelState.kind === 'file') {
    issuesIntro.textContent = `本机导入的 ${modelState.fileName || '模型文件'}。模型来源和许可请自行确认。${tail}`;
  } else {
    issuesIntro.textContent = `教学样板，不是真实项目。${tail}`;
  }
}

function refreshIssuesPageIfOpen() {
  if (issuesLayer && !issuesLayer.hidden) renderIssuesPage();
}

function appendIssueItem(list, { title, meta, issue, value, alarm = false, onLocate }) {
  if (!list) return;
  const listItem = document.createElement('li');
  listItem.className = 'about-item health-item health-collision-item';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'health-collision';

  const heading = document.createElement('h4');
  const name = document.createElement('span');
  name.textContent = title;
  heading.append(name);
  if (value) {
    const amount = document.createElement('span');
    amount.className = alarm ? 'health-value is-alarm' : 'health-value';
    amount.textContent = value;
    heading.append(amount);
  }
  button.append(heading);

  if (meta) {
    const detail = document.createElement('p');
    detail.textContent = meta;
    button.append(detail);
  }
  if (issue) {
    const note = document.createElement('p');
    note.className = 'health-issue';
    note.textContent = issue;
    button.append(note);
  }

  const hint = document.createElement('p');
  hint.className = 'health-action-hint';
  hint.textContent = '点一下在模型里定位';
  button.append(hint);

  button.addEventListener('click', onLocate);
  listItem.append(button);
  list.append(listItem);
}

function enterPerspectiveForLocate() {
  const perspectiveTab = tabs.find((tab) => tab.dataset.mode === '透视');
  if (perspectiveTab && getActiveTab() !== perspectiveTab) setActiveTab(perspectiveTab);
  setZoneFilter('all');
}

function locateIssueRecord(record) {
  closeIssuesPage();
  enterPerspectiveForLocate();
  const code = record.code && record.code !== '资料里没有' ? record.code : '';
  viewer?.selectPipeByKey?.(record.key, code);
}

function locateIssueCollision(item) {
  closeIssuesPage();
  enterPerspectiveForLocate();
  viewer?.focusOnCollision?.(item.a.id, item.point);
}

function renderIssuesPage() {
  if (!issuesLayer) return;

  const hasViewer = Boolean(viewer?.getPipeRecords);
  const records = viewer?.getPipeRecords?.() || [];
  const report = buildModelHealth(records, lowClearanceLimit);
  const modelInfo = viewer?.getModelInfo?.();
  const noFloors = modelInfo?.kind === 'imported' && !modelInfo.floors?.length;

  if (issuesLowCount) {
    issuesLowCount.textContent = hasViewer && !noFloors
      ? String(report.lowClearance.count)
      : '—';
    issuesLowCount.classList.toggle(
      'is-alarm',
      hasViewer && !noFloors && report.lowClearance.count > 0,
    );
  }
  if (issuesCollisionCount) {
    if (!hasViewer) issuesCollisionCount.textContent = '--';
    else if (collisionState === 'ready') issuesCollisionCount.textContent = String(collisionItems.length);
    else if (collisionState === 'skipped') issuesCollisionCount.textContent = '—';
    else if (collisionState === 'busy') issuesCollisionCount.textContent = '…';
    else issuesCollisionCount.textContent = '--';
  }
  if (issuesMissingCount) {
    issuesMissingCount.textContent = hasViewer ? String(report.missing.count) : '--';
  }
  if (issuesThreshold) issuesThreshold.textContent = `${report.threshold.toFixed(2)} m`;

  if (issuesLowList) {
    issuesLowList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(issuesLowList, '读不到模型，暂时不能检查净高。');
    } else if (noFloors) {
      appendHealthEmpty(issuesLowList, '这个模型里没有可用的楼板标高，算不出净高。');
    } else if (report.lowClearance.count === 0) {
      appendHealthEmpty(issuesLowList, `没有低于 ${report.threshold.toFixed(2)} m 的点位。`);
    } else {
      appendHealthItems(issuesLowList, report.lowClearance.items, (item) => {
        const zone = zoneName(item.record.zoneId);
        appendIssueItem(issuesLowList, {
          title: item.record.name || '未命名管线',
          meta: [item.record.system || '资料里没有', zone].filter(Boolean).join(' · '),
          issue: `低于 ${report.threshold.toFixed(2)} m`,
          value: `${item.clearance.toFixed(2)} m`,
          alarm: true,
          onLocate: () => locateIssueRecord(item.record),
        });
      });
    }
  }
  if (issuesLowNote) {
    if (!hasViewer) issuesLowNote.textContent = '';
    else if (noFloors) issuesLowNote.textContent = '这个模型里没有可用的楼板标高，算不出净高。';
    else if (report.lowClearance.count === 0) {
      issuesLowNote.textContent = `没有低于 ${report.threshold.toFixed(2)} m 的点位。`;
    } else {
      issuesLowNote.textContent = `共 ${report.lowClearance.count} 处，最低 ${report.lowClearance.items[0].clearance.toFixed(2)} m。`;
    }
  }

  if (issuesCollisionList) {
    issuesCollisionList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(issuesCollisionList, '读不到模型，暂时不能检查碰撞。');
    } else if (collisionState === 'skipped') {
      appendHealthEmpty(issuesCollisionList, '机电构件太多，这次跳过疑似碰撞检查。');
    } else if (collisionState === 'busy') {
      appendHealthEmpty(issuesCollisionList, '正在检查，手机上可能要等几秒。');
    } else if (collisionState === 'error') {
      appendHealthEmpty(issuesCollisionList, '这次没有检查完，重新打开问题清单再试一次。');
    } else if (collisionState === 'ready' && collisionItems.length === 0) {
      appendHealthEmpty(issuesCollisionList, '没有发现不同系统管线之间的疑似碰撞。');
    } else if (collisionState === 'ready') {
      appendHealthItems(issuesCollisionList, collisionItems, (item) => {
        appendIssueItem(issuesCollisionList, {
          title: `${item.a.name || '未命名管线'} × ${item.b.name || '未命名管线'}`,
          meta: `${item.a.system || '资料里没有'} / ${item.b.system || '资料里没有'}`,
          issue: '包围盒粗算，需人工复核',
          value: '疑似',
          onLocate: () => locateIssueCollision(item),
        });
      });
    }
  }
  if (issuesCollisionNote) {
    if (!hasViewer) {
      issuesCollisionNote.textContent = '';
    } else if (collisionState === 'skipped') {
      issuesCollisionNote.textContent = '构件太多，两两比较会拖慢手机，这次跳过；低净高和缺失属性照常列出。';
    } else if (collisionState === 'busy') {
      issuesCollisionNote.textContent = '正在检查，手机上可能要等几秒。';
    } else if (collisionState === 'error') {
      issuesCollisionNote.textContent = '这次没有检查完，重新打开再试一次。';
    } else if (collisionState === 'ready' && collisionItems.length === 0) {
      issuesCollisionNote.textContent = '没有发现不同系统管线之间的疑似碰撞。';
    } else if (collisionState === 'ready') {
      issuesCollisionNote.textContent = `发现 ${collisionItems.length} 处，全部是疑似，需要人工复核。`;
    } else {
      issuesCollisionNote.textContent = '还没有检查。';
    }
  }

  if (issuesMissingList) {
    issuesMissingList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(issuesMissingList, '读不到模型，暂时不能检查属性。');
    } else if (report.missing.count === 0) {
      appendHealthEmpty(issuesMissingList, '没有缺失属性。');
    } else {
      appendHealthItems(issuesMissingList, report.missing.items, (item) => {
        appendIssueItem(issuesMissingList, {
          title: item.record.name || '未命名管线',
          meta: `系统：${item.record.system || '资料里没有'} · 类型：${item.record.type || '资料里没有'}`,
          issue: `缺：${item.fields.join('、')}`,
          onLocate: () => locateIssueRecord(item.record),
        });
      });
    }
  }
  if (issuesMissingNote) {
    if (!hasViewer) {
      issuesMissingNote.textContent = '';
    } else {
      const parts = Object.entries(report.missing.byField)
        .map(([field, count]) => `${field} ${count} 根`);
      issuesMissingNote.textContent = parts.length ? parts.join(' · ') : '没有缺失属性。';
    }
  }
}

function openIssuesPage() {
  setIssuesExportStatus('');
  if (collisionState === 'error') collisionState = 'idle';
  updateIssuesIntro();
  renderIssuesPage();
  openPageLayer(issuesLayer, issuesPage, issuesBack);
  if (collisionState === 'idle') loadCollisionItems();
}

function closeIssuesPage() {
  closePageLayer(issuesLayer, menuButton);
}

function buildIssuesPrintSheet() {
  const sheet = document.createElement('div');
  sheet.className = 'about-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h1');
  heading.textContent = '问题清单';
  const subtitle = document.createElement('p');
  subtitle.className = 'about-print-sub';
  const date = new Date().toLocaleDateString('zh-CN');
  const modelLine = modelState.attribution || modelState.source || '';
  subtitle.textContent = `透视筑检 · ${modelLine} · ${date} · 需人工复核`;
  sheet.append(heading, subtitle);

  const source = issuesLayer?.querySelector('.page-body');
  if (source) {
    const clone = source.cloneNode(true);
    clone.querySelector('.about-export')?.remove();
    // 纸上看不到“点一下”,提示行去掉
    clone.querySelectorAll('.health-action-hint').forEach((hint) => hint.remove());
    sheet.append(...clone.childNodes);
  }
  return sheet;
}

function setIssuesExportStatus(text) {
  if (issuesExportStatus) issuesExportStatus.textContent = text || '';
}

async function exportIssuesPdf() {
  if (issuesExportBusy) return;
  if (collisionState === 'busy') {
    setIssuesExportStatus('等疑似碰撞检查完再导出。');
    return;
  }
  if (collisionState === 'idle') {
    setIssuesExportStatus('正在检查疑似碰撞，等几秒再点一次。');
    loadCollisionItems();
    return;
  }

  issuesExportBusy = true;
  if (issuesExport) issuesExport.disabled = true;
  setIssuesExportStatus('正在生成…');

  let sheet;
  try {
    sheet = buildIssuesPrintSheet();
    await saveSheetAsPdf(sheet, '透视筑检-问题清单.pdf');
    setIssuesExportStatus('已导出');
  } catch (error) {
    console.error('[pdf] 问题清单导出失败', error);
    setIssuesExportStatus('导出失败，请再试一次。');
  } finally {
    sheet?.remove();
    issuesExportBusy = false;
    if (issuesExport) issuesExport.disabled = false;
    window.setTimeout(() => setIssuesExportStatus(''), 2500);
  }
}

/* ---------- 模型导入 ---------- */

function setImportError(text) {
  if (!importError) return;
  importError.hidden = !text;
  importError.textContent = text || '';
}

function setImportNotice(text) {
  importNotice = text || '';
  setImportError(importNotice);
}

function setImportProgress(visible, percent, text) {
  if (!importProgress) return;
  importProgress.hidden = !visible;
  if (!visible) return;
  const indeterminate = !Number.isFinite(percent);
  importProgress.classList.toggle('is-indeterminate', indeterminate);
  if (importProgressBar) {
    importProgressBar.style.width = indeterminate ? '35%' : `${clamp(percent, 0, 100)}%`;
  }
  if (importProgressText) importProgressText.textContent = text || '';
}

function setImportCacheNote(text) {
  if (!importCacheNote) return;
  importCacheNote.hidden = !text;
  importCacheNote.textContent = text || '';
}

function setImportBusy(busy) {
  importBusy = busy;
  if (importChoose) importChoose.disabled = busy;
  if (importSampleButton) importSampleButton.disabled = busy;
  if (importRestoreSample) importRestoreSample.disabled = busy;
  if (importInput) importInput.disabled = busy;
  if (importCancel) importCancel.hidden = !busy;
  updateImportPage();
}

function updateImportPage() {
  const sampleNow = modelState.kind === 'sample';
  const count = sampleNow
    ? (viewer?.getPipeRecords?.().length || 0)
    : modelState.elementCount;

  if (importCurrentName) importCurrentName.textContent = modelState.name || '教学样板';
  if (importCurrentSource) importCurrentSource.textContent = modelState.source || '';
  if (importCurrentCount) {
    importCurrentCount.textContent = sampleNow
      ? `${count} 根管线`
      : `${count} 个构件，其中机电 ${modelState.mepCount} 个`;
  }
  if (importAttribution) {
    importAttribution.hidden = !modelState.attribution;
    importAttribution.textContent = modelState.attribution || '';
  }
  if (importRestoreSample) importRestoreSample.hidden = sampleNow;
  if (importSummary) {
    importSummary.textContent = sampleNow
      ? '教学样板'
      : (modelState.kind === 'public' ? '公开样板' : (modelState.fileName || '导入模型'));
  }
  const locked = importBusy || restoringModel || locateBusy || !viewer;
  if (importChoose) importChoose.disabled = locked;
  // 已经是公开样板时不再重复下载 17 MB
  if (importSampleButton) importSampleButton.disabled = locked || modelState.kind === 'public';
  if (importRestoreSample) importRestoreSample.disabled = locked;
  if (importLocate) importLocate.disabled = locked || locateBusy || libraryLoading || !libraryModels.length;
}

/* ---------- 导入后的 AI 分析、本机模型库、按位置找模型 ---------- */

function setImportAiStatus(text) {
  if (importAiStatus) importAiStatus.textContent = text || '';
}

function setImportAiResult(text) {
  if (!importAiResult) return;
  importAiResult.hidden = !text;
  importAiResult.textContent = text || '';
}

function resetImportAi() {
  importAiRun += 1;
  if (importAi) importAi.hidden = true;
  setImportAiStatus('');
  setImportAiResult('');
}

function setLocateStatus(text) {
  if (!importLocateStatus) return;
  importLocateStatus.hidden = !text;
  importLocateStatus.textContent = text || '';
}

function friendlyAiError(error) {
  const message = String(error?.message || '').trim();
  if (!message) return '未知原因，稍后再试。';
  if (error?.name === 'AbortError' || /abort/i.test(message)) return '等了 60 秒 AI 接口还没回话，稍后再导入试一次。';
  return message;
}

function startImportAiAnalysis(run) {
  importAiRun += 1;
  const aiRun = importAiRun;
  if (importAi) importAi.hidden = false;
  setImportAiResult('');

  const config = readAiConfig();
  if (!isAiConfigured(config)) {
    setImportAiStatus('还没启用 AI 接口，这次没有分析。到「设置 → AI 助手 → API 配置」填好后再导入。');
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setImportAiStatus('现在没有网络，AI 分析没开始。联网后重新导入这个模型。');
    return;
  }

  const fileName = modelState.fileName || modelState.name || '';
  const modelInfo = viewer?.getModelInfo?.() || null;
  const records = viewer?.getPipeRecords?.() || [];
  const threshold = lowClearanceLimit;

  setImportAiStatus('AI 分析中…');
  analyzeImportedModel({ config, fileName, modelInfo, records, threshold })
    .then((content) => {
      if (aiRun !== importAiRun || run !== importRun) return;
      const text = String(content || '').trim();
      if (!text) {
        setImportAiStatus('AI 接口没有返回内容，稍后再导入试一次。');
        return;
      }
      setImportAiStatus('分析完成。');
      setImportAiResult(text);
    })
    .catch((error) => {
      if (aiRun !== importAiRun || run !== importRun) return;
      console.warn('[import] AI 分析失败', error);
      setImportAiStatus(`AI 分析没完成：${friendlyAiError(error)}`);
    });
}

function renderLibraryList(errorText = '') {
  if (!importLibraryList) return;
  importLibraryList.replaceChildren();
  const addEmpty = (text) => {
    const item = document.createElement('li');
    item.className = 'about-item';
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    item.append(paragraph);
    importLibraryList.append(item);
  };
  if (errorText) {
    addEmpty(`模型库读不出来：${errorText}`);
    return;
  }
  if (!libraryModels.length) {
    addEmpty('还没有保存的模型。点上面「选择本机文件」导入一次，模型会存到这里。');
    return;
  }

  for (const meta of libraryModels) {
    const item = document.createElement('li');
    item.className = 'about-item import-library-item';

    const title = document.createElement('h4');
    title.textContent = meta.fileName || '导入模型';

    const detail = document.createElement('p');
    detail.textContent = meta.location?.address
      ? `登记位置：${meta.location.address}`
      : '登记位置：还没登记';

    const actions = document.createElement('div');
    actions.className = 'import-library-actions';
    const locked = importBusy || restoringModel || locateBusy;

    if (meta.id === modelState.libraryId) {
      const current = document.createElement('span');
      current.className = 'import-library-current';
      current.textContent = '当前已打开';
      actions.append(current);
    }

    const makeButton = (label, handler) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'page-text';
      button.textContent = label;
      button.disabled = locked;
      button.addEventListener('click', handler);
      actions.append(button);
    };

    makeButton('打开', () => openLibraryModel(meta.id));
    makeButton(meta.location ? '重新登记位置' : '登记当前位置', () => registerModelLocation(meta.id));
    makeButton('删除', () => removeLibraryModel(meta));

    item.append(title, detail, actions);
    importLibraryList.append(item);
  }
}

async function refreshLibrary() {
  libraryLoading = true;
  updateImportPage();
  try {
    libraryModels = await listLibraryModels();
    renderLibraryList();
  } catch (error) {
    console.warn('[library] 读不到模型库', error);
    libraryModels = [];
    renderLibraryList(error?.message || '未知原因');
  } finally {
    libraryLoading = false;
    updateImportPage();
  }
}

function libraryMetaText(modelId) {
  const meta = libraryModels.find((item) => item.id === modelId);
  return {
    kind: 'file',
    name: meta?.fileName || '导入模型',
    prefix: '导入模型',
    source: '本机文件 · 来源和许可请自行确认',
    attribution: null,
    fileName: meta?.fileName || null,
    libraryId: modelId,
  };
}

async function openLibraryModel(id) {
  if (!viewer || importBusy || restoringModel || locateBusy) return;
  restoringModel = true;
  setImportError('');
  updateImportPage();
  renderLibraryList();
  try {
    const record = await readLibraryModel(id);
    if (!record?.buffer) throw new Error('模型库里找不到这个模型了，可能已经被删掉。');
    const result = await viewer.loadImportedModel({
      buffer: record.buffer,
      properties: record.properties || null,
      fileName: record.fileName || '',
    });
    resetImportAi();
    applyImportedResult(result, libraryMetaText(id));
    setImportNotice('');
    setImportCacheNote('已存到本机模型库，下次打开不用重新选文件。');
    await setLastModelId(id).catch(() => {});
  } catch (error) {
    console.warn('[library] 打不开模型', error);
    setImportError(`打开没有完成：${error?.message || '未知原因'}`);
  } finally {
    restoringModel = false;
    renderLibraryList();
    updateImportPage();
    if (statusLine) statusLine.textContent = activeStatusText();
  }
}

async function registerModelLocation(id) {
  if (locateBusy) return;
  const meta = libraryModels.find((item) => item.id === id);
  if (!meta) return;
  locateBusy = true;
  setImportError('');
  setLocateStatus('正在获取当前位置…');
  renderLibraryList();
  updateImportPage();
  try {
    const config = readAiConfig();
    const point = await locateWithAmapMcp(config.mcp);
    const updated = await updateLibraryLocation(id, {
      lng: point.lng,
      lat: point.lat,
      address: point.address,
      radiusMeters: DEFAULT_MATCH_RADIUS,
      registeredAt: Date.now(),
    });
    if (!updated) throw new Error('模型库里找不到这个模型，可能已经被删了。');
    await refreshLibrary();
    setLocateStatus(`已给「${updated.fileName || '导入模型'}」登记当前位置：${point.address}。以后在登记点 ${DEFAULT_MATCH_RADIUS} 米内点「位置自动适配」会打开它。位置匹配仅作示意，有误差，不能当施工放线依据。`);
  } catch (error) {
    console.warn('[locate] 登记位置没完成', error);
    setLocateStatus(`登记位置没完成：${error?.message || '未知原因'}`);
  } finally {
    locateBusy = false;
    renderLibraryList();
    updateImportPage();
  }
}

async function removeLibraryModel(meta) {
  if (!meta || importBusy || restoringModel || locateBusy) return;
  const name = meta.fileName || '导入模型';
  if (typeof window.confirm === 'function' && !window.confirm(`从本机模型库删掉「${name}」？删了以后要重新导入。`)) return;
  try {
    await deleteLibraryModel(meta.id);
    if (modelState.libraryId === meta.id) {
      modelState.libraryId = null;
      setImportCacheNote('当前模型已从本机模型库删掉，下次打开要重新导入。');
    }
    await refreshLibrary();
    setLocateStatus('');
  } catch (error) {
    console.warn('[library] 删不掉模型', error);
    setImportError(`删除没有完成：${error?.message || '未知原因'}`);
  }
  renderLibraryList();
  updateImportPage();
}

async function autoAdaptLocation() {
  if (!viewer || locateBusy || importBusy || restoringModel) return;
  locateBusy = true;
  setImportError('');
  setLocateStatus('正在获取当前位置…');
  renderLibraryList();
  updateImportPage();
  try {
    const config = readAiConfig();
    const point = await locateWithAmapMcp(config.mcp);
    setLocateStatus(`当前位置：${point.address}。正在本机模型库里找登记在这里的模型…`);
    try {
      libraryModels = await listLibraryModels();
    } catch (error) {
      // 读不到就用进来时那份列表
    }
    renderLibraryList();
    const { match, nearest, withLocationCount } = matchModelByLocation(libraryModels, point, DEFAULT_MATCH_RADIUS);
    if (!withLocationCount) {
      setLocateStatus(`当前位置：${point.address}。模型库里还没有登记位置的模型，先导入模型再点「登记当前位置」。`);
      return;
    }
    if (!match) {
      const nearestText = nearest
        ? `最近的是「${nearest.model.fileName || '导入模型'}」，距离${formatDistance(nearest.distance)}`
        : '';
      setLocateStatus(`当前位置：${point.address}。附近 ${DEFAULT_MATCH_RADIUS} 米内没有登记过的模型${nearestText ? `；${nearestText}` : ''}。位置匹配仅作示意，有误差。`);
      return;
    }

    const modelName = match.model.fileName || '导入模型';
    setLocateStatus(`已匹配「${modelName}」，距离${formatDistance(match.distance)}，正在打开…`);
    const record = await readLibraryModel(match.model.id);
    if (!record?.buffer) throw new Error('找到匹配的模型，但模型库里打不开它了。');

    restoringModel = true;
    updateImportPage();
    try {
      const result = await viewer.loadImportedModel({
        buffer: record.buffer,
        properties: record.properties || null,
        fileName: record.fileName || '',
      });
      resetImportAi();
      applyImportedResult(result, libraryMetaText(match.model.id));
      setImportNotice('');
      setImportCacheNote('已存到本机模型库，下次打开不用重新选文件。');
      await setLastModelId(match.model.id).catch(() => {});
    } finally {
      restoringModel = false;
    }
    const registered = match.model.location?.address;
    setLocateStatus(`位置自动适配：已打开「${modelName}」，离登记位置${formatDistance(match.distance)}（${point.address}${registered ? `；登记的是：${registered}` : ''}）。位置匹配仅作示意，有误差，不能当施工放线依据。`);
  } catch (error) {
    console.warn('[locate] 位置自动适配没完成', error);
    setLocateStatus(`位置自动适配没完成：${error?.message || '未知原因'}`);
  } finally {
    locateBusy = false;
    renderLibraryList();
    updateImportPage();
    if (statusLine) statusLine.textContent = activeStatusText();
  }
}

function resetSectionForModel() {
  sectionLimits = viewer?.sectionLimits || sectionLimits;
  sectionPositions = {};
  for (const [axis, config] of Object.entries(sectionLimits || {})) {
    sectionPositions[axis] = config.initial;
  }
  syncSectionControls();
  if (sectionOn) applySection();
}

function applyImportedResult(result, meta) {
  modelState = {
    kind: meta.kind,
    name: meta.name || meta.fileName || '导入模型',
    prefix: meta.prefix || '导入模型',
    source: meta.source || '',
    attribution: meta.attribution || null,
    fileName: meta.fileName || result.fileName || null,
    libraryId: meta.libraryId || null,
    mepCount: result.mepCount,
    elementCount: result.elementCount,
  };

  zonesData = null;
  zoneFilter = 'all';
  viewer?.setZoneLevels(null);
  if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = true;
  if (zoneFilterNote) {
    zoneFilterNote.hidden = false;
    zoneFilterNote.textContent = result.zoneProfile
      ? '正在读取示例分区…'
      : '导入的模型没有精细等级分区。';
  }
  syncZoneFilterButtons();
  syncZoneFilterSummary();
  setZoneOptionsOpen(false);
  if (result.zoneProfile) loadImportedZones(result.zoneProfile, modelState);

  collisionItems = [];
  collisionRun += 1;
  collisionState = result.mepCount > 200 ? 'skipped' : 'idle';

  applyProjectName(modelState.name);
  resetSectionForModel();
  updateHealthIntro();
  syncHealthSummary();
  updateImportPage();

  const roaming = getActiveTab()?.dataset.mode === '漫游';
  if (roaming) {
    const perspectiveTab = tabs.find((tab) => tab.dataset.mode === '透视');
    if (perspectiveTab) setActiveTab(perspectiveTab);
  } else {
    deselectPipe();
  }

  if (statusLine) statusLine.textContent = activeStatusText();
  if (healthLayer && !healthLayer.hidden) renderHealthPage();
}

function friendlyImportError(error) {
  const message = String(error?.message || '');
  if (error?.name === 'AbortError' || /aborted/i.test(message)) return '已取消。';
  if (/DRACOLoader/i.test(message)) {
    return '这个模型用了 Draco 压缩，当前还不支持。请在电脑上导出未压缩的 GLB，或先解压再导入。';
  }
  if (/Failed to load (buffer|texture)|Could ?n[o']t load|fetch for .* failed/i.test(message)) {
    return '这个 .gltf 还引用了外面的文件（.bin 或贴图）。请在电脑上导出成单文件 .glb 再导入。';
  }
  if (/JSON|Unexpected token/i.test(message)) {
    return '模型文件读不出来，可能不是 GLB，或者文件损坏了。';
  }
  if (/没有场景|没有可显示|几何是空|没有读到/.test(message)) return message;
  return `导入没有完成：${message || '未知原因'}`;
}

function cancelImport() {
  importRun += 1;
  importAbort?.abort();
  importAbort = null;
  importNotice = '';
  setImportProgress(false);
  setImportError('已取消。');
  setImportBusy(false);
}

async function finishImport(run, { buffer, properties, fileName, meta, cache }) {
  if (run !== importRun) return;
  setImportProgress(true, 45, '正在生成 3D…');
  // 先让进度条画出来,再做会占主线程的解析
  await yieldToUi();

  const result = await viewer.loadImportedModel({ buffer, properties, fileName });
  if (run !== importRun) return;

  setImportProgress(true, 92, '正在整理构件信息…');
  applyImportedResult(result, { ...meta, fileName: fileName || result.fileName });

  if (result.mepCount === 0) {
    setImportNotice('模型已经打开，但没有识别到机电构件。点选只会读到建筑外壳；模型节点需要带 role，或配一份属性表。');
  } else if (result.hasProperties && result.propertyCount === 0) {
    setImportNotice('属性表里的构件名和模型节点对不上，系统、管径和标高会写“资料里没有”。');
  } else if (!result.hasProperties) {
    setImportNotice('模型已经打开，但没有属性表：只显示几何，系统、管径和标高会写“资料里没有”。');
  } else {
    setImportNotice('');
  }

  if (cache) {
    setImportProgress(true, 96, '正在存到本机模型库…');
    try {
      const savedMeta = await saveImportedModel({ buffer, properties, fileName, savedAt: Date.now() });
      modelState.libraryId = savedMeta.id;
      setImportCacheNote('已存到本机模型库，下次打开不用重新选文件。');
      await refreshLibrary();
    } catch (error) {
      console.warn('[import] 缓存失败', error);
      modelState.libraryId = null;
      setImportCacheNote(error?.message || '模型太大，没能存到手机；下次打开要重新选文件。');
    }
  } else {
    // 公开样板不存本机;顺手清掉上一份本机文件,保证“最多一份”
    await clearLastModel().catch(() => {});
  }

  if (run !== importRun) return;
  setImportProgress(false);
  setImportBusy(false);
  window.clearTimeout(importCloseTimer);

  if (meta.kind === 'file') {
    renderLibraryList();
    updateImportPage();
    startImportAiAnalysis(run);
    return;
  }

  resetImportAi();
  // 有“没有属性表 / 没识别到机电”的说明时留在页面上,让用户看完
  if (!importNotice) {
    importCloseTimer = window.setTimeout(() => {
      if (!importBusy && importLayer && !importLayer.hidden) closeImportPage();
    }, 700);
  }
}

function handleImportFailure(run, error) {
  if (run !== importRun) return;
  console.warn('[import] 导入没有完成', error);
  setImportProgress(false);
  importNotice = '';
  setImportError(friendlyImportError(error));
  setImportBusy(false);
}

async function importFromFiles(fileList) {
  if (importBusy || restoringModel) return;

  let picked;
  try {
    picked = pickModelFiles(fileList);
  } catch (error) {
    importNotice = '';
    setImportError(error.message);
    return;
  }

  const { modelFile, propertiesFile } = picked;
  if (modelFile.size > MAX_IMPORT_BYTES) {
    const size = (modelFile.size / 1024 / 1024).toFixed(1);
    importNotice = '';
    setImportError(`这个文件 ${size} MB，超过 60 MB 上限。请先在电脑上简化或转成更小的 GLB。`);
    return;
  }

  importRun += 1;
  const run = importRun;
  importAbort = new AbortController();
  importNotice = '';
  resetImportAi();
  setImportError('');
  setImportCacheNote('');
  setImportBusy(true);
  setImportProgress(true, 0, '正在读取文件…');

  try {
    const buffer = await readFileArrayBuffer(modelFile, (progress) => {
      if (run !== importRun) return;
      setImportProgress(true, Math.round(progress * 30), '正在读取文件…');
    });
    if (run !== importRun) return;

    let properties = null;
    if (propertiesFile) {
      setImportProgress(true, 34, '正在读属性表…');
      properties = parsePropertySidecar(await propertiesFile.text());
    }
    if (run !== importRun) return;

    await finishImport(run, {
      buffer,
      properties,
      fileName: modelFile.name,
      meta: {
        kind: 'file',
        name: modelFile.name,
        prefix: '导入模型',
        source: '本机文件 · 来源和许可请自行确认',
        attribution: null,
      },
      cache: true,
    });
  } catch (error) {
    handleImportFailure(run, error);
  }
}

async function openPublicSample() {
  if (importBusy || restoringModel) return;
  if (modelState.kind === 'public') {
    closeImportPage();
    return;
  }

  importRun += 1;
  const run = importRun;
  importAbort = new AbortController();
  importNotice = '';
  resetImportAi();
  setImportError('');
  setImportCacheNote('');
  setImportBusy(true);
  setImportProgress(true, 2, '正在下载公开样板…');

  const base = import.meta.env.BASE_URL;

  try {
    const buffer = await fetchArrayBufferWithProgress(`${base}${PUBLIC_SAMPLE.modelUrl}`, {
      signal: importAbort.signal,
      onProgress: (progress) => {
        if (run !== importRun) return;
        setImportProgress(
          true,
          progress === null ? NaN : 2 + progress * 53,
          '正在下载公开样板…',
        );
      },
    });
    if (run !== importRun) return;

    setImportProgress(true, 60, '正在读属性表…');
    const response = await fetch(`${base}${PUBLIC_SAMPLE.propertiesUrl}`, {
      signal: importAbort.signal,
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`属性表下载失败（HTTP ${response.status}）。`);
    const properties = parsePropertySidecar(await response.text());
    if (run !== importRun) return;

    await finishImport(run, {
      buffer,
      properties,
      fileName: 'duplex.glb',
      meta: {
        kind: 'public',
        name: PUBLIC_SAMPLE.name,
        prefix: PUBLIC_SAMPLE.prefix,
        source: PUBLIC_SAMPLE.source,
        attribution: PUBLIC_SAMPLE.attribution,
      },
      cache: false,
    });
  } catch (error) {
    handleImportFailure(run, error);
  }
}

async function restoreTeachingSample() {
  if (importBusy || restoringModel) return;
  try {
    await clearLastModel();
  } catch (error) {}
  window.location.reload();
}

async function restoreLastModel() {
  // 只在还显示教学样板时自动恢复,避免覆盖用户刚打开的模型
  if (!viewer || modelState.kind !== 'sample' || importBusy || restoringModel) return;

  let record;
  try {
    record = await readLastModel();
  } catch (error) {
    return;
  }
  if (!record?.buffer || modelState.kind !== 'sample' || importBusy || restoringModel) return;

  // 恢复期间锁住导入按钮,避免用户再选一个模型和它互相覆盖
  restoringModel = true;
  updateImportPage();
  if (statusLine) statusLine.textContent = '正在打开上次导入的模型…';
  try {
    const result = await viewer.loadImportedModel({
      buffer: record.buffer,
      properties: record.properties || null,
      fileName: record.fileName || '',
    });
    if (modelState.kind !== 'sample') return;
    resetImportAi();
    applyImportedResult(result, {
      kind: 'file',
      name: record.fileName || '导入模型',
      prefix: '导入模型',
      source: '本机文件 · 来源和许可请自行确认',
      attribution: null,
      fileName: record.fileName || null,
      libraryId: record.modelId || null,
    });
    if (statusLine) statusLine.textContent = activeStatusText();
  } catch (error) {
    console.warn('[import] 上次的模型打不开', error);
    await clearLastModel().catch(() => {});
    if (statusLine) statusLine.textContent = activeStatusText();
  } finally {
    restoringModel = false;
    updateImportPage();
    if (statusLine && modelState.kind === 'sample') statusLine.textContent = activeStatusText();
  }
}

/* ---------- 开屏欢迎 ---------- */

let startHandled = false;
let petTutorialPending = false;
let startCloseTimer = 0;

function showStartScreen() {
  if (!startLayer || !startPage) return;
  startHandled = false;
  window.clearTimeout(startCloseTimer);
  startLayer.classList.remove('is-leaving');
  appShell?.classList.remove('is-start-leaving');
  startLayer.hidden = false;
  void startLayer.offsetWidth;
  startLayer.classList.add('is-open');
  syncPetLayerVisibility();
  window.setTimeout(() => startPage.focus({ preventScroll: true }), 80);
}

function closeStartScreen() {
  if (!startLayer || startLayer.hidden) return;
  if (startLayer.classList.contains('is-leaving')) return;
  startLayer.classList.add('is-leaving');
  appShell?.classList.add('is-start-leaving');
  window.clearTimeout(startCloseTimer);
  startCloseTimer = window.setTimeout(() => {
    startLayer.hidden = true;
    startLayer.classList.remove('is-open', 'is-leaving');
    appShell?.classList.remove('is-start-leaving');
    syncPetLayerVisibility();
    maybeStartPetTutorial();
    menuButton?.focus({ preventScroll: true });
  }, 480);
}

function tutorialBlocked() {
  if (startLayer && !startLayer.hidden) return true;
  const pageOpen = Array.from(document.querySelectorAll('.page-layer')).some((layer) => !layer.hidden);
  return pageOpen || Boolean(chatLayer && !chatLayer.hidden);
}

function maybeStartPetTutorial() {
  if (petTutorialSeen()) return;
  if (tutorialBlocked()) {
    petTutorialPending = true;
    return;
  }
  petTutorialPending = false;
  window.setTimeout(() => {
    if (petTutorialSeen()) return;
    if (tutorialBlocked()) {
      petTutorialPending = true;
      return;
    }
    startPetTutorial();
  }, 700);
}

async function startWithImport() {
  if (startHandled) return;
  startHandled = true;
  closeStartScreen();
  let record = null;
  try {
    record = await readLastModel();
  } catch (error) {}
  if (record?.buffer) {
    await restoreLastModel();
    if (modelState.kind === 'sample') openImportPage();
  } else {
    openImportPage();
  }
  maybeStartPetTutorial();
}

function startWithPublicSample() {
  if (startHandled) return;
  startHandled = true;
  closeStartScreen();
  openImportPage();
  openPublicSample();
  maybeStartPetTutorial();
}

function startWithTeachingSample() {
  if (startHandled) return;
  startHandled = true;
  closeStartScreen();
  maybeStartPetTutorial();
}

startImport?.addEventListener('click', startWithImport);
startPublic?.addEventListener('click', startWithPublicSample);
startTeaching?.addEventListener('click', startWithTeachingSample);

function openImportPage() {
  window.clearTimeout(importCloseTimer);
  setImportError(importNotice);
  if (!importBusy) setImportProgress(false);
  updateImportPage();
  openPageLayer(importLayer, importPage, importBack);
  refreshLibrary();
}

function closeImportPage() {
  window.clearTimeout(importCloseTimer);
  closePageLayer(importLayer, importBack);
}

importEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openImportPage();
});
importBack?.addEventListener('click', closeImportPage);
importChoose?.addEventListener('click', () => importInput?.click());
importSampleButton?.addEventListener('click', openPublicSample);
importRestoreSample?.addEventListener('click', restoreTeachingSample);
importCancel?.addEventListener('click', cancelImport);
importLocate?.addEventListener('click', autoAdaptLocation);
importInput?.addEventListener('change', () => {
  const files = importInput.files;
  importInput.value = '';
  if (files && files.length) importFromFiles(files);
});

function openBriefingPage() {
  if (!selectedPipeDetail) return;
  setupBriefingVoice();
  renderBriefingPage(selectedPipeDetail);
  if (briefingState) briefingState.textContent = '正在读记录…';
  if (briefingConfirm) briefingConfirm.hidden = true;
  if (briefingHistory) briefingHistory.hidden = true;
  briefingRecordList?.replaceChildren();
  briefingShareReady = false;
  briefingShareError = false;
  setBriefingShareStatus('');
  syncRecordSharePrompt([]);
  updateBriefingShareButton();
  openPageLayer(briefingLayer, briefingPage, briefingBack);
  refreshBriefingRecords(selectedPipeDetail);
}

function closeBriefingPage() {
  stopBriefingVoice();
  closePageLayer(confirmLayer);
  closePageLayer(briefingLayer, pipeBriefing);
  closePageLayer(recordsLayer);
}

let recordsReturnFocus = null;

function openRecordsPage(returnFocus = briefingRecordsButton) {
  recordsReturnFocus = returnFocus || briefingRecordsButton;
  resetRecordsClear();
  // 每次进来先看全部记录,免得上次的筛选把新记录藏起来
  resetRecordsFilters();
  openPageLayer(recordsLayer, recordsPage, recordsBack);
  renderRecordsPage();
}

function closeRecordsPage() {
  resetRecordsClear();
  closePageLayer(recordsLayer, recordsReturnFocus || briefingRecordsButton);
  recordsReturnFocus = null;
}

/* ---------- 交底二维码 ---------- */

function qrBaseUrl() {
  const { protocol, hostname, origin, pathname } = window.location;
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  // 本机调试时二维码仍然指向线上,手机扫了才打得开
  if ((protocol === 'https:' || protocol === 'http:') && !local) return `${origin}${pathname}`;
  return 'https://bim.chenshen.site/';
}

function qrSourceLine() {
  // 公开样板的署名已经含许可证,不用再把 source 拼一遍
  return modelState.attribution || modelState.source || '来源请自行确认';
}

function setQrStatus(text) {
  if (qrStatus) qrStatus.textContent = text || '';
}

function updateQrSelection() {
  if (qrSelectedCount) qrSelectedCount.textContent = `已选 ${qrSelected.size} 个构件`;
  if (qrSelectAll) qrSelectAll.disabled = qrPipes.length === 0;
  if (qrSelectNone) qrSelectNone.disabled = qrSelected.size === 0;
  if (qrExport) {
    qrExport.disabled = qrBusy || qrSelected.size === 0;
    qrExport.textContent = qrBusy ? '正在生成…' : '生成 A4 二维码 PDF';
  }
}

function renderQrPipeList() {
  if (!qrPipeList) return;
  qrPipeList.replaceChildren();
  const fragment = document.createDocumentFragment();

  for (const pipe of qrPipes) {
    const item = document.createElement('li');
    item.className = 'qr-pipe-item';

    const label = document.createElement('label');
    label.className = 'qr-pipe-label';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'qr-pipe-check';
    input.dataset.qrKey = pipe.key;
    input.checked = qrSelected.has(pipe.key);
    input.setAttribute('aria-label', `选择 ${pipe.name || pipe.code || '这个构件'}`);
    input.addEventListener('change', () => {
      if (input.checked) qrSelected.add(pipe.key);
      else qrSelected.delete(pipe.key);
      updateQrSelection();
    });

    const text = document.createElement('span');
    text.className = 'qr-pipe-text';
    const name = document.createElement('span');
    name.className = 'qr-pipe-name';
    name.textContent = pipe.name || pipe.code || '未命名构件';
    const meta = document.createElement('span');
    meta.className = 'qr-pipe-meta';
    const codeText = pipe.code && pipe.code !== '资料里没有' ? pipe.code : '资料里没有编号';
    meta.textContent = [codeText, pipe.system, pipe.type]
      .filter((part, index, list) => part && list.indexOf(part) === index)
      .join(' · ');
    text.append(name, meta);

    label.append(input, text);
    item.append(label);
    fragment.append(item);
  }

  qrPipeList.append(fragment);
  if (qrEmpty) qrEmpty.hidden = qrPipes.length > 0;
  updateQrSelection();
}

function setQrSelection(all) {
  qrSelected = all
    ? new Set(qrPipes.map((pipe) => pipe.key).filter(Boolean))
    : new Set();
  qrPipeList?.querySelectorAll('[data-qr-key]').forEach((input) => {
    input.checked = all;
  });
  updateQrSelection();
}

function openQrPage() {
  qrPipes = (viewer?.getPipeRecords?.() || []).filter((pipe) => pipe?.key);
  qrSelected = new Set(qrPipes.map((pipe) => pipe.key));
  setQrStatus('');
  renderQrPipeList();
  openPageLayer(qrLayer, qrPage, qrBack);
}

function closeQrPage() {
  closePageLayer(qrLayer, qrEntry);
}

/* ---------- 应用内扫码 ---------- */

function setScanStatus(text) {
  if (scanStatus) scanStatus.textContent = text || '';
}

function parseQrText(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw, window.location.href);
    const key = url.searchParams.get('pipe') || '';
    const code = url.searchParams.get('code') || '';
    const linkModel = url.searchParams.get('model') || '';
    const anchor = url.searchParams.get('anchor') || '';
    if (key || code || anchor) return { key, code, linkModel, anchor };
  } catch (error) {}
  // 只写了编号的码,整段就是编号
  if (raw.length <= 64 && !/[\r\n]/.test(raw)) {
    if (/^ANCHOR-[A-Z0-9]+$/i.test(raw)) {
      return { key: '', code: '', linkModel: '', anchor: raw.toUpperCase() };
    }
    return { key: '', code: raw, linkModel: '', anchor: '' };
  }
  return null;
}

function locatePipeFromLink({ key = '', code = '', linkModel = '' } = {}) {
  if (!viewer) {
    return { detail: null, reason: '这台设备不支持 3D 预览，换个新一点的浏览器试试。' };
  }
  if (!key && !code) {
    return { detail: null, reason: '这个码里没有构件信息。' };
  }
  // 扫码默认回到透视模式,并把区域筛选放开,免得构件被藏起来
  const perspectiveTab = tabs.find((tab) => tab.dataset.mode === '透视');
  if (perspectiveTab && getActiveTab() !== perspectiveTab) setActiveTab(perspectiveTab);
  setZoneFilter('all');

  const detail = viewer.selectPipeByKey?.(key, code);
  if (!detail) {
    const reason = linkModel && linkModel !== currentModelKey()
      ? `${modelState.prefix} · 这个码对应另一个模型，先打开同一个模型再扫`
      : `${modelState.prefix} · 这个码对应的构件不在当前模型里`;
    return { detail: null, reason };
  }
  return { detail, reason: '' };
}

function focusPipeFromLink(link) {
  const result = locatePipeFromLink(link);
  if (result.detail) openBriefingPage();
  else if (statusLine) statusLine.textContent = result.reason;
  return result;
}

async function focusAnchorFromLink(anchorId) {
  const id = String(anchorId || '').trim().toUpperCase();
  if (!id) return { ok: false, reason: '这个码里没有定位点编号。' };
  await loadFileAnchors();
  const anchor = allAnchors().find((item) => String(item.id).toUpperCase() === id) || null;
  if (!anchor) {
    return {
      ok: false,
      reason: '这个定位点不在这台手机上。先打开同一个模型，在「AR 透视」里保存同样的定位点，或导入对应的 anchors.json。',
    };
  }

  const modelKey = currentModelKey();
  const anchorKey = String(anchor.modelKey || '');
  const sameModel = !anchorKey
    || anchorKey === modelKey
    || (modelKey === 'sample' && (anchorKey === 'sample' || anchorKey === 'teaching-sample'));
  if (!sameModel) {
    return {
      ok: false,
      reason: `这个定位点属于另一个模型（${anchor.modelKey}），先打开同一个模型再扫。`,
    };
  }

  if (cameraReturnPending) {
    cameraReturnPending = false;
    closeScanPage(false);
    openCameraMode(anchor);
    return { ok: true, anchor };
  }

  closeScanPage(false);
  openArPage();
  renderAnchorList();

  let foundRow = null;
  arAnchorList?.querySelectorAll('.ar-anchor-row').forEach((row) => {
    const match = row.dataset.anchorId === anchor.id;
    row.classList.toggle('is-found', match);
    if (match) foundRow = row;
  });
  window.clearTimeout(anchorFoundTimer);
  anchorFoundTimer = window.setTimeout(() => {
    foundRow?.classList.remove('is-found');
  }, 8000);

  const height = Number.isFinite(anchor.height)
    ? `离地 ${anchor.height.toFixed(2)} m`
    : '离地高度没有记录';
  setArAnchorStatus(
    `扫码认到「${anchor.name || anchor.id}」，${height}，朝向 ${anchor.facingLabel || '没有记录'}。`
    + '把手机对准这个二维码，站到说明卡写的距离处，再打开透视相机校准。',
  );
  window.setTimeout(() => {
    if (foundRow) foundRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 260);
  return { ok: true, anchor };
}

function stopScanCamera() {
  scanRun += 1;
  scanSession?.stop();
  scanSession = null;
  scanBusy = false;
}

function startScanCamera() {
  stopScanCamera();
  const run = scanRun;
  if (scanRetry) scanRetry.hidden = true;
  setScanStatus('正在打开摄像头…');
  if (!cameraSupported()) {
    setScanStatus('这台设备不能打开摄像头。可以从相册选一张二维码图片。');
    if (scanRetry) scanRetry.hidden = false;
    return;
  }
  scanBusy = true;
  startQrScan({
    video: scanVideo,
    onCode: (text) => {
      if (run === scanRun) handleScannedText(text);
    },
    onError: (message) => {
      if (run !== scanRun) return;
      scanBusy = false;
      setScanStatus(message);
      if (scanRetry) scanRetry.hidden = false;
    },
  }).then((session) => {
    if (run !== scanRun || scanLayer?.hidden) {
      session.stop();
      return;
    }
    scanSession = session;
  }).catch(() => {
    if (run !== scanRun) return;
    scanBusy = false;
    setScanStatus('摄像头没打开。可以检查权限，或从相册选一张二维码图片。');
    if (scanRetry) scanRetry.hidden = false;
  });
}

async function handleScannedText(text) {
  if (!scanBusy) return;
  scanBusy = false;
  stopScanCamera();

  const link = parseQrText(text);
  if (!link) {
    setScanStatus('这个码里没有构件信息。扫本应用打印的交底码或定位点码，或者只写了构件编号的码。');
    if (scanRetry) scanRetry.hidden = false;
    return;
  }

  if (link.anchor) {
    const anchorResult = await focusAnchorFromLink(link.anchor);
    if (!anchorResult.ok) {
      setScanStatus(anchorResult.reason);
      if (scanRetry) scanRetry.hidden = false;
    }
    return;
  }

  const result = locatePipeFromLink(link);
  if (!result.detail) {
    setScanStatus(result.reason);
    if (scanRetry) scanRetry.hidden = false;
    return;
  }

  closeScanPage(false);
  openBriefingPage();
}

async function handleScanFile(file) {
  if (!file) return;
  stopScanCamera();
  const run = scanRun;
  scanBusy = true;
  if (scanRetry) scanRetry.hidden = true;
  setScanStatus('正在认这张图片…');
  try {
    const text = await scanImageFile(file);
    if (run !== scanRun) return;
    handleScannedText(text);
  } catch (error) {
    if (run !== scanRun) return;
    scanBusy = false;
    setScanStatus(error?.message || '这张图片没有认出二维码，换一张清楚一点的。');
    if (scanRetry) scanRetry.hidden = false;
  }
}

function openScanPage() {
  if (!scanLayer) return;
  setScanStatus('正在打开摄像头…');
  if (scanRetry) scanRetry.hidden = true;
  openPageLayer(scanLayer, scanPage, scanBack);
  startScanCamera();
}

function closeScanPage(restoreFocus = true) {
  stopScanCamera();
  setScanStatus('');
  if (scanRetry) scanRetry.hidden = true;
  if (scanFileInput) scanFileInput.value = '';
  closePageLayer(scanLayer, restoreFocus ? (scanEntry || getActiveTab()) : null);
}

window.addEventListener('pagehide', stopScanCamera);

async function exportQrPdf() {
  if (qrBusy) return;
  const selected = qrPipes.filter((pipe) => qrSelected.has(pipe.key));
  if (!selected.length) {
    setQrStatus('先选至少一个构件。');
    return;
  }
  if (selected.length > QR_EXPORT_LIMIT) {
    setQrStatus(`一次最多生成 ${QR_EXPORT_LIMIT} 个，先少选一些。`);
    return;
  }

  qrBusy = true;
  updateQrSelection();
  setQrStatus('正在生成…');

  try {
    const sheet = buildQrPrintSheet({
      pipes: selected,
      meta: {
        projectName: projectName?.textContent?.trim() || modelState.name || '透视筑检',
        modelLabel: modelState.prefix,
        sourceLine: qrSourceLine(),
        baseUrl: qrBaseUrl(),
        modelKey: currentModelKey(),
      },
    });
    await saveQrPrintSheetAsPdf(
      sheet,
      `透视筑检-交底二维码-${recordDateKey(Date.now())}.pdf`,
    );
    setQrStatus('已导出');
  } catch (error) {
    console.error('[qr] 二维码 PDF 导出失败', error);
    setQrStatus('导出失败，请再试一次。');
  } finally {
    qrBusy = false;
    updateQrSelection();
    window.setTimeout(() => setQrStatus(''), 2500);
  }
}

let updateChecking = false;

function setAboutUpdateStatus(text) {
  if (aboutUpdateStatus) aboutUpdateStatus.textContent = text || APP_VERSION;
}

function renderChangelog() {
  if (!aboutChangelogList || aboutChangelogList.childElementCount) return;
  for (const entry of changelog) {
    const item = document.createElement('li');
    item.className = 'changelog-item';

    const date = document.createElement('span');
    date.className = 'changelog-date';
    date.textContent = entry.date || '';

    const title = document.createElement('b');
    title.className = 'changelog-title';
    title.textContent = entry.title || '';

    item.append(date, title);

    if (Array.isArray(entry.items) && entry.items.length) {
      const points = document.createElement('ul');
      points.className = 'changelog-points';
      for (const text of entry.items) {
        const point = document.createElement('li');
        point.textContent = text;
        points.append(point);
      }
      item.append(points);
    }

    aboutChangelogList.append(item);
  }
}

function setChangelogOpen(open) {
  if (!aboutChangelog || !aboutChangelogList) return;
  if (open) renderChangelog();
  aboutChangelogList.hidden = !open;
  aboutChangelog.setAttribute('aria-expanded', String(open));
}

function formatBuildStamp() {
  const parts = [];
  if (BUILD_TIME) {
    const date = new Date(BUILD_TIME);
    if (!Number.isNaN(date.getTime())) {
      parts.push(date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }));
    }
  }
  if (BUILD_COMMIT) parts.push(BUILD_COMMIT);
  return parts.join(' · ');
}

async function checkForUpdates() {
  if (updateChecking || !aboutUpdateStatus) return;
  updateChecking = true;
  if (aboutUpdate) aboutUpdate.disabled = true;
  aboutUpdateStatus.textContent = '正在检查…';

  try {
    const response = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const next = String(data?.version || '').trim();
    if (!next) throw new Error('版本号缺失');
    const nextBuiltAt = String(data?.builtAt || '');
    const newer = next !== APP_VERSION
      || Boolean(nextBuiltAt && BUILD_TIME && nextBuiltAt !== BUILD_TIME);
    aboutUpdateStatus.textContent = newer
      ? `有新版本 ${next}，刷新页面`
      : '已是最新版本';
  } catch (error) {
    console.warn('[update] 检查失败', error);
    aboutUpdateStatus.textContent = '检查失败，稍后再试';
  } finally {
    updateChecking = false;
    if (aboutUpdate) aboutUpdate.disabled = false;
  }
}

function openAboutPage() {
  setAboutUpdateStatus(APP_VERSION);
  openPageLayer(aboutLayer, aboutPage, aboutBack);
}

function closeAboutPage() {
  closePageLayer(aboutLayer, menuButton);
}

function setRecordsExportStatus(text) {
  if (recordsExportStatus) recordsExportStatus.textContent = text || '';
}

function setRecordsBackupStatus(text) {
  if (recordsBackupStatus) recordsBackupStatus.textContent = text || '';
}

function buildRecordsPrintSheet(records, title) {
  const sheet = document.createElement('div');
  sheet.className = 'about-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h1');
  heading.textContent = title;
  const subtitle = document.createElement('p');
  subtitle.className = 'about-print-sub';
  const date = new Date().toLocaleDateString('zh-CN');
  subtitle.textContent = `透视筑检 · ${date} · 共 ${records.length} 条 · 过程记录，不是合格证明`;
  sheet.append(heading, subtitle);

  for (const record of records) {
    const section = document.createElement('section');
    section.className = 'about-section record-print';

    const name = document.createElement('h2');
    name.className = 'record-print-name';
    name.textContent = record.pipeName || '未命名构件';

    const meta = document.createElement('p');
    meta.className = 'record-print-meta';
    const parts = [
      record.voided ? '已作废' : record.status,
      formatRecordTime(record.createdAt),
      `确认人 ${record.actor || '未填'}`,
    ];
    if (record.pipeCode) parts.push(`构件编号 ${record.pipeCode}`);
    meta.textContent = parts.join(' · ');

    section.append(name, meta);

    if (record.note) {
      const note = document.createElement('p');
      note.className = 'record-print-note';
      note.textContent = `备注：${record.note}`;
      section.append(note);
    }
    if (record.voided) {
      const voidLine = document.createElement('p');
      voidLine.className = 'record-print-void';
      const voidParts = [`原${record.status}`, `作废人 ${record.voidedBy || '未填'}`];
      if (record.voidedAt) voidParts.push(`作废时间 ${formatRecordTime(record.voidedAt)}`);
      voidLine.textContent = voidParts.join(' · ');
      section.append(voidLine);
      if (record.voidReason) {
        const reason = document.createElement('p');
        reason.className = 'record-print-void';
        reason.textContent = `作废原因：${record.voidReason}`;
        section.append(reason);
      }
    }
    if (record.photo || record.signature) {
      const media = document.createElement('div');
      media.className = 'record-print-media';
      if (record.photo) {
        const photo = document.createElement('img');
        photo.className = 'record-print-photo';
        photo.src = record.photo;
        photo.alt = '现场照片';
        media.append(photo);
      }
      if (record.signature) {
        const signature = document.createElement('img');
        signature.className = 'record-print-signature';
        signature.src = record.signature;
        signature.alt = '手写签字';
        media.append(signature);
      }
      section.append(media);
    }
    sheet.append(section);
  }

  return sheet;
}

function safeFilePart(text) {
  return String(text || '').replace(/[\\/:*?"<>|]/g, '-').slice(0, 40);
}

async function exportRecordsPdf(records, title, filename) {
  if (recordsExportBusy || recordsBackupBusy) return;
  if (!records.length) {
    setRecordsExportStatus('没有记录可以导出。');
    return;
  }

  recordsExportBusy = true;
  if (recordsExportButton) recordsExportButton.disabled = true;
  setRecordsExportStatus('正在生成…');

  let sheet;
  try {
    sheet = buildRecordsPrintSheet(records, title);
    await saveSheetAsPdf(sheet, filename);
    setRecordsExportStatus('已导出');
  } catch (error) {
    console.error('[pdf] 交底记录导出失败', error);
    setRecordsExportStatus('导出失败，请再试一次。');
  } finally {
    sheet?.remove();
    recordsExportBusy = false;
    if (recordsExportButton) recordsExportButton.disabled = false;
    window.setTimeout(() => setRecordsExportStatus(''), 2500);
  }
}

function downloadTextFile(text, filename, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportRecordsBackup() {
  if (recordsBackupBusy || recordsExportBusy) return;
  recordsBackupBusy = true;
  if (recordsBackup) recordsBackup.disabled = true;
  if (recordsRestore) recordsRestore.disabled = true;
  setRecordsBackupStatus('正在导出…');

  try {
    const all = await listRecords();
    if (!all.length) {
      setRecordsBackupStatus('还没有记录，不用备份。');
      return;
    }
    const payload = {
      app: '透视筑检',
      schema: 1,
      exportedAt: new Date().toISOString(),
      records: all,
    };
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `透视筑检-备份-${recordDateKey(Date.now())}.json`,
      'application/json;charset=utf-8',
    );
    setRecordsBackupStatus(`已导出 ${all.length} 条记录`);
  } catch (error) {
    console.error('[records] 备份导出失败', error);
    setRecordsBackupStatus('备份没导出，再试一次。');
  } finally {
    recordsBackupBusy = false;
    if (recordsBackup) recordsBackup.disabled = false;
    if (recordsRestore) recordsRestore.disabled = false;
    window.setTimeout(() => setRecordsBackupStatus(''), 2500);
  }
}

async function handleRecordsRestore() {
  const file = recordsRestoreInput?.files?.[0];
  if (!file) return;
  if (recordsBackupBusy || recordsExportBusy) return;

  if (file.size > 80 * 1024 * 1024) {
    setRecordsBackupStatus('这个备份超过 80 MB，先在电脑上分一分。');
    if (recordsRestoreInput) recordsRestoreInput.value = '';
    return;
  }

  recordsBackupBusy = true;
  if (recordsBackup) recordsBackup.disabled = true;
  if (recordsRestore) recordsRestore.disabled = true;
  setRecordsBackupStatus('正在恢复…');

  try {
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch (error) {
      throw new Error('这个文件不是备份 JSON。');
    }
    const list = Array.isArray(data) ? data : data?.records;
    if (!Array.isArray(list)) throw new Error('备份文件里没有记录列表。');

    const added = await importRecords(list);
    setRecordsBackupStatus(added ? `已恢复 ${added} 条记录` : '这些记录已经在本机了');
    await renderRecordsPage();
    await refreshBriefingRecords(selectedPipeDetail);
  } catch (error) {
    console.warn('[records] 恢复失败', error);
    setRecordsBackupStatus(error.message || '备份没恢复，再试一次。');
  } finally {
    if (recordsRestoreInput) recordsRestoreInput.value = '';
    recordsBackupBusy = false;
    if (recordsBackup) recordsBackup.disabled = false;
    if (recordsRestore) recordsRestore.disabled = false;
    window.setTimeout(() => setRecordsBackupStatus(''), 3500);
  }
}

async function saveSheetAsPdf(sheet, filename) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  if (document.fonts?.ready) await document.fonts.ready;
  document.body.append(sheet);

  try {
    await Promise.all(
      Array.from(sheet.querySelectorAll('img')).map((image) => (
        image.decode ? image.decode().catch(() => {}) : Promise.resolve()
      )),
    );
    const scale = 2;
    const sheetRect = sheet.getBoundingClientRect();
    // 记下每一节的起始位置,分页时尽量从节的缝隙切开,不把一段话拦腰截断。
    const sectionBreaks = Array.from(sheet.querySelectorAll('.about-section'))
      .map((section) => (section.getBoundingClientRect().top - sheetRect.top) * scale)
      .filter((position) => position > 0)
      .sort((a, b) => a - b);

    const canvas = await html2canvas(sheet, {
      scale,
      backgroundColor: '#ffffff',
      logging: false,
    });

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const margin = 10;
    const contentWidth = 210 - margin * 2;
    const contentHeight = 297 - margin * 2;
    const imageHeight = (canvas.height * contentWidth) / canvas.width;
    const image = canvas.toDataURL('image/png');

    if (imageHeight <= contentHeight) {
      pdf.addImage(image, 'PNG', margin, margin, contentWidth, imageHeight);
    } else {
      const sliceHeight = Math.floor((contentHeight * canvas.width) / contentWidth);
      let offset = 0;
      let page = 0;
      while (offset < canvas.height) {
        const maxEnd = Math.min(offset + sliceHeight, canvas.height);
        let end = maxEnd;
        if (end < canvas.height) {
          const fits = sectionBreaks.filter(
            (position) => position > offset + sliceHeight * 0.5 && position <= maxEnd,
          );
          if (fits.length) end = fits[fits.length - 1];
        }

        const height = end - offset;
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = height;
        const context = slice.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, slice.width, slice.height);
        context.drawImage(canvas, 0, offset, canvas.width, height, 0, 0, canvas.width, height);

        if (page > 0) pdf.addPage();
        const sliceHeightMm = (height * contentWidth) / canvas.width;
        pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, sliceHeightMm);
        offset = end;
        page += 1;
      }
    }

    pdf.save(filename);
  } finally {
    sheet.remove();
  }
}

function buildHealthPrintSheet() {
  const sheet = document.createElement('div');
  sheet.className = 'about-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h1');
  heading.textContent = '模型体检报告';
  const subtitle = document.createElement('p');
  subtitle.className = 'about-print-sub';
  const date = new Date().toLocaleDateString('zh-CN');
  subtitle.textContent = `透视筑检 · ${date} · 结果需人工复核`;
  sheet.append(heading, subtitle);

  const source = healthLayer?.querySelector('.page-body');
  if (source) {
    const clone = source.cloneNode(true);
    clone.querySelector('.about-export')?.remove();
    // 纸上看不到“点一下”,提示行去掉
    clone.querySelectorAll('.health-action-hint').forEach((hint) => hint.remove());
    sheet.append(...clone.childNodes);
  }
  return sheet;
}

function setHealthExportStatus(text) {
  if (healthExportStatus) healthExportStatus.textContent = text || '';
}

let healthExportBusy = false;
let issuesExportBusy = false;

async function exportHealthPdf() {
  if (healthExportBusy) return;
  if (collisionState === 'busy') {
    setHealthExportStatus('等碰撞检查完再导出。');
    return;
  }

  healthExportBusy = true;
  if (healthExport) healthExport.disabled = true;
  setHealthExportStatus('正在生成…');

  let sheet;
  try {
    sheet = buildHealthPrintSheet();
    await saveSheetAsPdf(sheet, '透视筑检-模型体检.pdf');
    setHealthExportStatus('已导出');
  } catch (error) {
    console.error('[pdf] 模型体检导出失败', error);
    setHealthExportStatus('导出失败，请再试一次。');
  } finally {
    sheet?.remove();
    healthExportBusy = false;
    if (healthExport) healthExport.disabled = false;
    window.setTimeout(() => setHealthExportStatus(''), 2500);
  }
}

pipeBriefing?.addEventListener('click', openBriefingPage);
briefingBack?.addEventListener('click', closeBriefingPage);
briefingRecordsButton?.addEventListener('click', openRecordsPage);
briefingListen?.addEventListener('click', startBriefingVoice);
briefingPause?.addEventListener('click', toggleBriefingPause);
briefingReplay?.addEventListener('click', startBriefingVoice);
briefingRate?.addEventListener('click', cycleBriefingRate);
briefingHeard?.addEventListener('click', () => {
  if (briefingCurrentStatus !== PIPE_STATUS.none || !briefingVoiceRecordReady) return;
  openConfirmPage(PIPE_STATUS.briefed);
});
briefingShare?.addEventListener('click', shareBriefingCard);
recordShareButton?.addEventListener('click', shareRecordToGroup);
briefingConfirm?.addEventListener('click', () => {
  if (!selectedPipeDetail) return;
  if (briefingCurrentStatus === PIPE_STATUS.briefed) {
    openConfirmPage(PIPE_STATUS.confirmed);
  } else {
    openConfirmPage(PIPE_STATUS.briefed);
  }
});
confirmBack?.addEventListener('click', closeConfirmPage);
confirmSave?.addEventListener('click', submitConfirmRecord);
voidBack?.addEventListener('click', closeVoidPage);
voidSave?.addEventListener('click', submitVoid);
recordsClear?.addEventListener('click', handleRecordsClear);
recordsStatusButtons.forEach((button) => {
  button.addEventListener('click', () => {
    recordsStatusFilter = button.dataset.recordStatus || 'all';
    recordsStatusButtons.forEach((other) => {
      const active = other === button;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    applyRecordsView();
  });
});
recordsSearch?.addEventListener('input', applyRecordsView);
recordsDate?.addEventListener('change', applyRecordsView);
recordsDateClear?.addEventListener('click', () => {
  if (recordsDate) recordsDate.value = '';
  applyRecordsView();
});
recordsFilterReset?.addEventListener('click', resetRecordsFilters);
recordsExportButton?.addEventListener('click', () => {
  exportRecordsPdf(
    recordsCache,
    '交底记录',
    `透视筑检-交底记录-${recordDateKey(Date.now())}.pdf`,
  );
});
recordsBackup?.addEventListener('click', exportRecordsBackup);
recordsRestore?.addEventListener('click', () => recordsRestoreInput?.click());
recordsRestoreInput?.addEventListener('change', handleRecordsRestore);
proofPhotoPick?.addEventListener('click', () => proofPhotoInput?.click());
proofPhotoInput?.addEventListener('change', handleProofPhoto);
proofPhotoRemove?.addEventListener('click', removeProofPhoto);
signatureClear?.addEventListener('click', clearSignature);
signaturePad?.addEventListener('pointerdown', beginSignature);
signaturePad?.addEventListener('pointermove', moveSignature);
signaturePad?.addEventListener('pointerup', endSignature);
signaturePad?.addEventListener('pointercancel', endSignature);
window.addEventListener('resize', () => {
  if (confirmLayer && !confirmLayer.hidden && proofFields && !proofFields.hidden && !signatureInk) {
    resizeSignaturePad();
  }
});
recordsBack?.addEventListener('click', closeRecordsPage);
// 空状态给一个真的去处:回到模型、清掉选中,等用户重新点一根管线
recordsGo?.addEventListener('click', deselectPipe);
aboutEntry?.addEventListener('click', () => {
  closeSettings();
  closeSideMenu(false);
  openAboutPage();
});
aboutBack?.addEventListener('click', closeAboutPage);
aboutUpdate?.addEventListener('click', checkForUpdates);
aboutChangelog?.addEventListener('click', () => {
  setChangelogOpen(aboutChangelog.getAttribute('aria-expanded') !== 'true');
});

function openManualPage() {
  openPageLayer(manualLayer, manualPage, manualBack);
}

function closeManualPage() {
  closePageLayer(manualLayer, menuButton);
}

manualEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openManualPage();
});
manualBack?.addEventListener('click', closeManualPage);

function renderFaq() {
  if (!faqList) return;
  faqList.replaceChildren();
  const items = Array.isArray(faqItems) ? faqItems : [];
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'health-note';
    empty.textContent = '问题列表是空的，可以在 public/data/pet-faq.json 里添加。';
    faqList.append(empty);
    return;
  }
  for (const item of items) {
    const details = document.createElement('details');
    details.className = 'faq-item';
    const question = document.createElement('summary');
    question.className = 'faq-question';
    question.textContent = item?.question || '未命名问题';
    const answer = document.createElement('p');
    answer.className = 'faq-answer';
    answer.textContent = item?.answer || '这个问题的答案还没写，请在 public/data/pet-faq.json 里补上。';
    details.append(question, answer);
    faqList.append(details);
  }
}

async function fetchFaqItems() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/pet-faq.json`, {
    cache: 'no-cache',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  if (!data || !Array.isArray(data.items)) throw new Error('格式不对');
  faqItems = data.items;
  return faqItems;
}

function ensureFaqItems() {
  if (Array.isArray(faqItems)) return Promise.resolve(faqItems);
  if (!faqPromise) {
    faqPromise = fetchFaqItems().catch((error) => {
      faqPromise = null;
      throw error;
    });
  }
  return faqPromise;
}

async function loadFaq() {
  if (faqStatus) faqStatus.textContent = '正在读本机的问题列表…';
  try {
    await ensureFaqItems();
    renderFaq();
    if (faqStatus) faqStatus.textContent = '';
  } catch (error) {
    if (faqItems) renderFaq();
    if (faqStatus) {
      faqStatus.textContent =
        '这次没读到问题列表。联网打开一次后会留在本机；也可以检查 public/data/pet-faq.json 的格式。';
    }
  }
}

function openFaqPage() {
  openPageLayer(faqLayer, faqPage, faqBack);
  if (faqItems) renderFaq();
  else loadFaq();
}

function closeFaqPage() {
  closePageLayer(faqLayer, menuButton);
}

faqEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openFaqPage();
});
faqBack?.addEventListener('click', closeFaqPage);

/* ---------- AR 透视:能力检测(6.1) ---------- */

const AR_STATUS_LABELS = {
  supported: '可用',
  unsupported: '不可用',
  denied: '权限被拒',
  timeout: '超时',
};

function arResultText(result) {
  if (!result) return '未检测';
  const label = AR_STATUS_LABELS[result.status] || '未检测';
  return `${label}。${result.text || ''}`.trim();
}

function renderArChecks() {
  if (arCheckXr) arCheckXr.textContent = arResultText(arResults.xr);
  if (arCheckCamera) arCheckCamera.textContent = arResultText(arResults.camera);
  if (arCheckOrientation) {
    arCheckOrientation.textContent = arResultText(arResults.orientation);
  }
  const xrSupported = arResults.xr?.status === 'supported';
  if (arXrOpen) arXrOpen.hidden = !xrSupported;
  if (arXrAnchorField) arXrAnchorField.hidden = !xrSupported;
  if (arXrNote) arXrNote.hidden = !xrSupported;
  if (arSummary) {
    arSummary.textContent =
      arResults.xr?.status === 'supported'
        ? '可试实验'
        : arResults.camera?.status === 'supported'
          ? '透视相机'
          : '仅 3D';
  }
  if (arDetectRecommend) {
    arDetectRecommend.textContent = arResults.xr || arResults.camera
      ? recommendMode(arResults)
      : '';
  }
}

async function runArDetection({ full = true } = {}) {
  if (arDetecting) return;
  arDetecting = true;
  if (arDetectRun) {
    arDetectRun.disabled = true;
    arDetectRun.textContent = full ? '正在检测…' : '正在检测 AR…';
  }
  if (arDetectSummary) {
    arDetectSummary.textContent = full
      ? '会请求摄像头和方向传感器权限，只在本机检测，不录像、不上传。'
      : '先查网页 AR 支持情况；摄像头和方向传感器点「开始检测」时再请求权限。';
  }
  try {
    const xr = await checkWebXr();
    arResults = {
      xr,
      camera: full ? await checkCamera() : arResults.camera,
      orientation: full ? await checkOrientation() : arResults.orientation,
    };
    if (arDetectSummary) arDetectSummary.textContent = full ? '检测完成。' : 'AR 检测完成。';
  } catch (error) {
    if (arDetectSummary) arDetectSummary.textContent = '检测没有完成，可以直接试「透视相机」。';
  } finally {
    arDetecting = false;
    if (arDetectRun) {
      arDetectRun.disabled = false;
      arDetectRun.textContent = '开始检测';
    }
    renderArChecks();
    if (arModeStatus && full) {
      arModeStatus.textContent =
        arResults.camera?.status === 'supported'
          ? '相机可用。打开「透视相机」后站定，先校准朝向。'
          : '相机不可用。仍可回到模型用 3D 透视和扫码。';
    }
  }
}

function openArPage() {
  openPageLayer(arLayer, arPage, arBack);
  loadFileAnchors();
  if (arResults.xr || arResults.camera) renderArChecks();
  else runArDetection({ full: false });
}

function closeArPage() {
  closePageLayer(arLayer, menuButton);
}

arEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openArPage();
});
arBack?.addEventListener('click', closeArPage);
arDetectRun?.addEventListener('click', () => runArDetection({ full: true }));

/* ---------- AR 定位点(6.2) ---------- */

function readLocalAnchors() {
  try {
    const data = JSON.parse(localStorage.getItem(ANCHOR_STORAGE_KEY) || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter((anchor) => (
      anchor
      && typeof anchor.id === 'string'
      && Number.isFinite(anchor.x)
      && Number.isFinite(anchor.z)
    ));
  } catch (error) {
    return [];
  }
}

function persistLocalAnchors() {
  try {
    localStorage.setItem(ANCHOR_STORAGE_KEY, JSON.stringify(localAnchors));
  } catch (error) {}
}

function allAnchors() {
  return [...fileAnchors, ...localAnchors];
}

function findAnchor(id) {
  const target = String(id || '');
  return allAnchors().find((anchor) => anchor.id === target) || null;
}

function setArAnchorStatus(text) {
  if (arAnchorStatus) arAnchorStatus.textContent = text || '';
}

function loadFileAnchors() {
  if (anchorLoadPromise) return anchorLoadPromise;
  anchorLoadPromise = (async () => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}data/anchors.json`, {
        cache: 'no-cache',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      fileAnchors = Array.isArray(data?.anchors)
        ? data.anchors.filter((anchor) => anchor && anchor.id)
          .map((anchor) => ({ ...anchor, source: anchor.source || 'file' }))
        : [];
    } catch (error) {
      fileAnchors = [];
    }
    renderAnchorList();
  })();
  return anchorLoadPromise;
}

function anchorMetaText(anchor) {
  const height = Number.isFinite(anchor.height) ? `离地 ${anchor.height.toFixed(2)} m` : '离地未填';
  const facing = anchor.facingLabel || '朝向未填';
  return `${anchor.id} · ${height} · ${facing}`;
}

function renderAnchorList() {
  if (!arAnchorList) return;
  arAnchorList.replaceChildren();
  const anchors = allAnchors();
  if (!anchors.length) {
    const empty = document.createElement('p');
    empty.className = 'health-note';
    empty.textContent = '还没有定位点。先在下面点一个墙面，保存后可以打印贴码说明卡。';
    arAnchorList.append(empty);
    renderXrAnchorOptions();
    return;
  }

  for (const anchor of anchors) {
    const row = document.createElement('div');
    row.className = 'ar-anchor-row';
    row.dataset.anchorId = anchor.id;

    const info = document.createElement('div');
    info.className = 'ar-anchor-info';
    const name = document.createElement('b');
    name.textContent = anchor.name || '未命名定位点';
    const meta = document.createElement('span');
    meta.textContent = anchorMetaText(anchor);
    info.append(name, meta);

    const actions = document.createElement('div');
    actions.className = 'ar-anchor-actions';
    const stand = document.createElement('button');
    stand.type = 'button';
    stand.className = 'ar-anchor-action';
    stand.dataset.anchorStand = anchor.id;
    stand.textContent = '站到这里';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ar-anchor-action';
    card.dataset.anchorCard = anchor.id;
    card.textContent = '贴码说明卡';
    actions.append(stand, card);
    if (anchor.source !== 'file') {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'ar-anchor-action is-quiet';
      remove.dataset.anchorDelete = anchor.id;
      remove.textContent = '删除';
      actions.append(remove);
    }

    row.append(info, actions);
    arAnchorList.append(row);
  }
  renderXrAnchorOptions();
}

function renderXrAnchorOptions() {
  if (!arXrAnchorSelect) return;
  const current = arXrAnchorSelect.value;
  arXrAnchorSelect.replaceChildren();
  const none = document.createElement('option');
  none.value = '';
  none.textContent = '先不选，进去手动对齐';
  arXrAnchorSelect.append(none);
  for (const anchor of allAnchors()) {
    const option = document.createElement('option');
    option.value = anchor.id;
    option.textContent = `${anchor.name || '未命名定位点'}（${anchor.id}）`;
    arXrAnchorSelect.append(option);
  }
  if (Array.from(arXrAnchorSelect.options).some((option) => option.value === current)) {
    arXrAnchorSelect.value = current;
  }
}

function anchorQrPayload(anchor) {
  const url = new URL(import.meta.env.BASE_URL || './', window.location.href);
  url.searchParams.set('anchor', anchor.id);
  return url.toString();
}

function buildAnchorPrintSheet(anchor) {
  const sheet = document.createElement('div');
  sheet.className = 'qr-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const page = document.createElement('section');
  page.className = 'anchor-print-page';

  const head = document.createElement('header');
  head.className = 'anchor-print-head';
  const title = document.createElement('h1');
  title.textContent = 'AR 定位点贴码说明';
  const sub = document.createElement('p');
  const sampleLabel = modelState.kind === 'sample'
    ? '教学样板 · 不是真实项目 · '
    : modelState.kind === 'public' ? '公开样板 · 不是真实项目 · ' : '';
  sub.textContent = `${sampleLabel}${modelState.name || '模型'} · ${anchor.id}`;
  head.append(title, sub);

  const body = document.createElement('div');
  body.className = 'anchor-print-body';

  const qrWrap = document.createElement('div');
  qrWrap.className = 'anchor-print-qr';
  const qrCanvas = makeQrCanvas(anchorQrPayload(anchor));
  qrCanvas.className = 'anchor-print-code';
  const qrNote = document.createElement('p');
  qrNote.textContent = '二维码内容：本应用的定位点链接';
  qrWrap.append(qrCanvas, qrNote);

  const facts = document.createElement('dl');
  facts.className = 'anchor-print-facts';
  const rows = [
    ['位置名称', anchor.name || '未命名定位点'],
    ['定位点编号', anchor.id],
    ['离地高度', Number.isFinite(anchor.height)
      ? `${anchor.height.toFixed(2)} m`
      : Number.isFinite(anchor.y) ? `${anchor.y.toFixed(2)} m` : '未填'],
    ['二维码朝向', anchor.facingLabel || '未填'],
    ['模型坐标', `X ${Number(anchor.x).toFixed(2)} m · Z ${Number(anchor.z).toFixed(2)} m`],
  ];
  const distances = anchor.distances || {};
  if (Number.isFinite(distances.left) && Number.isFinite(distances.back)) {
    rows.push([
      '离墙距离（粗算）',
      `离左墙 ${distances.left.toFixed(2)} m · 离后墙 ${distances.back.toFixed(2)} m`,
    ]);
  }
  for (const [label, value] of rows) {
    const item = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    item.append(dt, dd);
    facts.append(item);
  }

  body.append(qrWrap, facts);

  const plan = document.createElement('div');
  plan.className = 'anchor-print-plan';
  const planBox = document.createElement('div');
  planBox.className = 'anchor-print-plan-box';
  const dot = document.createElement('span');
  dot.className = 'anchor-print-dot';
  const bounds = anchor.bounds;
  let left = 50;
  let top = 50;
  if (bounds?.min && bounds?.max) {
    const width = bounds.max[0] - bounds.min[0];
    const depth = bounds.max[2] - bounds.min[2];
    if (width > 0) left = ((anchor.x - bounds.min[0]) / width) * 100;
    if (depth > 0) top = 100 - ((anchor.z - bounds.min[2]) / depth) * 100;
  }
  dot.style.left = `${clamp(left, 4, 96)}%`;
  dot.style.top = `${clamp(top, 4, 96)}%`;
  planBox.append(dot);
  const planCaption = document.createElement('p');
  planCaption.textContent = '俯视示意（上方为模型 +Z 前方）。圆点是二维码位置，按外框粗算，现场用卷尺复核。';
  plan.append(planBox, planCaption);

  const guide = document.createElement('ul');
  guide.className = 'anchor-print-guide';
  const tips = [
    '贴在平整、光线好、不被遮挡的墙面，二维码面朝房间内。',
    '靠近要看的天花板，离管线不要太远；每个房间至少一个。',
    '不要贴在会拆改、会淋水或经常被碰撞的位置。',
    '用卷尺按上面的离墙距离复核，量准再贴。',
    '贴好后用应用里的「扫码定位」扫一下，确认能认到对应的定位点。',
  ];
  for (const tip of tips) {
    const item = document.createElement('li');
    item.textContent = tip;
    guide.append(item);
  }

  const warning = document.createElement('p');
  warning.className = 'anchor-print-warning';
  warning.textContent =
    'AR 仅为示意，位置有误差，施工以图纸和实测为准。二维码只用于定位，不证明安装合格，也不能代替现场核对。';

  const foot = document.createElement('footer');
  foot.className = 'anchor-print-foot';
  const date = new Date().toLocaleDateString('zh-CN');
  foot.textContent = `透视筑检 · 制卡 ${date} · 二维码只在本机有同一模型和定位点时才能识别`;

  page.append(head, body, plan, guide, warning, foot);
  sheet.append(page);
  return sheet;
}

async function exportAnchorCard(anchor) {
  if (!anchor) return;
  setArAnchorStatus(`正在生成 ${anchor.name || anchor.id} 的说明卡…`);
  try {
    const sheet = buildAnchorPrintSheet(anchor);
    const safeName = (anchor.name || anchor.id).replace(/[\\/:*?"<>|]/g, '-');
    await saveSheetAsPdf(sheet, `定位点-${safeName}.pdf`);
    setArAnchorStatus('说明卡已生成。打印后按卡片上的距离复核、贴码。');
  } catch (error) {
    console.warn('[ar] 定位点说明卡没有生成', error);
    setArAnchorStatus(error?.message || '说明卡没有生成，可以重试一次。');
  }
}

function exportAnchorsJson() {
  const data = {
    schemaVersion: 1,
    anchors: allAnchors().map((anchor) => ({ ...anchor, source: anchor.source || 'local' })),
  };
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'anchors.json';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setArAnchorStatus('已导出 anchors.json。放回 public/data/ 并重新构建，换手机也能带上。');
  } catch (error) {
    setArAnchorStatus('导出失败，可以稍后再试。');
  }
}

function fillPendingAnchorForm() {
  if (!pendingAnchor || !arAnchorForm) return;
  if (arAnchorName) arAnchorName.value = `定位点 ${localAnchors.length + 1}`;
  if (arAnchorHeight) {
    const pickedHeight = Number(pendingAnchor.heightFromFloor);
    arAnchorHeight.value = (Number.isFinite(pickedHeight)
      ? clamp(pickedHeight, 0.4, 2.6)
      : 1.4
    ).toFixed(2);
  }
  const point = pendingAnchor.point || {};
  const distances = pendingAnchor.distances || {};
  const surfaceWarn = pendingAnchor.surface === 'wall'
    ? ''
    : ' 这一下点到的是地面或天花板，建议取消后重新点墙面。';
  if (arAnchorPicked) {
    arAnchorPicked.textContent =
      `模型坐标 X ${Number(point.x || 0).toFixed(2)} m，Z ${Number(point.z || 0).toFixed(2)} m；`
      + `朝向 ${pendingAnchor.facingLabel || '未识别'}。`
      + `按外框粗算：离左墙 ${Number(distances.left || 0).toFixed(2)} m，`
      + `离后墙 ${Number(distances.back || 0).toFixed(2)} m；现场用卷尺复核。${surfaceWarn}`;
  }
  arAnchorForm.hidden = false;
}

function handleAnchorPicked(picked) {
  if (!anchorPickArmed) return;
  anchorPickArmed = false;
  viewer?.setAnchorPick?.(null);
  appShell?.classList.remove('is-anchor-picking');
  if (!picked) return;
  pendingAnchor = picked;
  closeArPage();
  openArPage();
  fillPendingAnchorForm();
  setArAnchorStatus('已记下墙面位置，填名称和高度后保存。');
  window.setTimeout(() => {
    arAnchorForm?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 300);
}

function armAnchorPick() {
  if (!viewer?.setAnchorPick) {
    setArAnchorStatus('这台设备不能点选墙面，换个支持 3D 的浏览器再试。');
    return;
  }
  if (isRoamingNow()) setActiveTab(tabs.find((tab) => tab.dataset.mode === '透视') || tabs[0]);
  enterPerspectiveForLocate();
  anchorPickArmed = true;
  viewer.setAnchorPick(handleAnchorPicked);
  closeArPage();
  appShell?.classList.add('is-anchor-picking');
  if (statusLine) statusLine.textContent = '在模型上点一下要贴二维码的墙面';
  petSay('在模型上点一下要贴二维码的墙面，点歪了可以回来重点。');
}

function savePendingAnchor() {
  if (!pendingAnchor) return;
  const name = (arAnchorName?.value || '').trim() || `定位点 ${localAnchors.length + 1}`;
  const rawHeight = Number(arAnchorHeight?.value);
  const pickedHeight = Number(pendingAnchor.heightFromFloor);
  const height = clamp(
    Number.isFinite(rawHeight) ? rawHeight : Number.isFinite(pickedHeight) ? pickedHeight : 1.4,
    0.4,
    2.6,
  );
  const floor = Number.isFinite(pendingAnchor.floor) ? pendingAnchor.floor : 0;
  const point = pendingAnchor.point || {};
  const normal = pendingAnchor.normal || {};
  const distances = pendingAnchor.distances || {};
  const anchor = {
    id: `ANCHOR-${Date.now().toString(36).toUpperCase()}`,
    name,
    modelKey: currentModelKey(),
    x: Number(Number(point.x || 0).toFixed(3)),
    y: Number((floor + height).toFixed(3)),
    z: Number(Number(point.z || 0).toFixed(3)),
    height,
    floor: Number(floor.toFixed(3)),
    facing: {
      x: Number(Number(normal.x || 0).toFixed(3)),
      y: Number(Number(normal.y || 0).toFixed(3)),
      z: Number(Number(normal.z || 0).toFixed(3)),
    },
    facingLabel: pendingAnchor.facingLabel || '',
    surface: pendingAnchor.surface || 'wall',
    distances: {
      left: Number(Number(distances.left || 0).toFixed(2)),
      right: Number(Number(distances.right || 0).toFixed(2)),
      back: Number(Number(distances.back || 0).toFixed(2)),
      front: Number(Number(distances.front || 0).toFixed(2)),
    },
    bounds: pendingAnchor.bounds || null,
    source: 'local',
    createdAt: new Date().toISOString(),
  };
  localAnchors = [...localAnchors, anchor];
  persistLocalAnchors();
  pendingAnchor = null;
  if (arAnchorForm) arAnchorForm.hidden = true;
  renderAnchorList();
  setArAnchorStatus(`已保存「${name}」。可以生成贴码说明卡，打印后贴到墙面。`);
}

arAnchorPickButton?.addEventListener('click', armAnchorPick);
arAnchorSave?.addEventListener('click', savePendingAnchor);
arAnchorCancel?.addEventListener('click', () => {
  pendingAnchor = null;
  if (arAnchorForm) arAnchorForm.hidden = true;
  setArAnchorStatus('已取消这次选点。');
});
arAnchorExport?.addEventListener('click', exportAnchorsJson);
arAnchorList?.addEventListener('click', (event) => {
  const stand = event.target.closest('[data-anchor-stand]');
  if (stand) {
    const anchor = findAnchor(stand.dataset.anchorStand);
    if (anchor) openCameraMode(anchor);
    return;
  }
  const card = event.target.closest('[data-anchor-card]');
  if (card) {
    exportAnchorCard(findAnchor(card.dataset.anchorCard));
    return;
  }
  const remove = event.target.closest('[data-anchor-delete]');
  if (remove) {
    const id = remove.dataset.anchorDelete;
    localAnchors = localAnchors.filter((anchor) => anchor.id !== id);
    persistLocalAnchors();
    renderAnchorList();
    setArAnchorStatus('已删除这个本机定位点。');
  }
});

/* ---------- 透视相机:相机画面 + 管线叠加(6.3) ---------- */

const CAMERA_FOV = 62;

function setCameraStatus(text) {
  if (cameraStatus) cameraStatus.textContent = text || '';
}

function setCameraHint(text) {
  if (cameraHint) cameraHint.textContent = text || '';
}

function cameraErrorMessage(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return '相机权限被拒了，可以在浏览器设置里允许相机后重开。仍可看模型叠加。';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return '没找到可用的后置相机。仍可看模型叠加，用滑杆转视角。';
  }
  if (name === 'NotReadableError') {
    return '相机被别的应用占用了，先关掉相机应用再重开。仍可看模型叠加。';
  }
  return '后置相机没打开。仍可看模型叠加，用滑杆转视角。';
}

function stopCameraStream() {
  if (cameraStream) {
    for (const track of cameraStream.getTracks()) track.stop();
    cameraStream = null;
  }
  if (cameraVideo) {
    cameraVideo.srcObject = null;
    cameraVideo.hidden = true;
  }
}

async function startCameraStream() {
  stopCameraStream();
  if (!cameraOpen) return;
  setCameraStatus('正在打开后置相机…');
  if (!navigator.mediaDevices?.getUserMedia) {
    setCameraStatus('这台设备的浏览器不能打开相机。仍可看模型叠加，用滑杆转视角。');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    if (!cameraOpen) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    cameraStream = stream;
    if (cameraVideo) {
      cameraVideo.srcObject = stream;
      cameraVideo.hidden = false;
      cameraVideo.play?.().catch(() => {});
    }
    setCameraStatus('相机已打开。站定，点「校准朝向」再转身看。');
  } catch (error) {
    setCameraStatus(cameraErrorMessage(error));
  }
}

function stopCameraGyro() {
  cameraGyroOn = false;
  cameraGyroCalibration = null;
  cameraSensorDelta = { yaw: 0, pitch: 0 };
  window.clearTimeout(cameraSensorTimer);
  if (cameraGyroToggle) {
    cameraGyroToggle.hidden = true;
    cameraGyroToggle.setAttribute('aria-pressed', 'false');
    cameraGyroToggle.textContent = '陀螺仪 开';
  }
}

async function startCameraGyro() {
  cameraSensorSeen = false;
  if (typeof DeviceOrientationEvent === 'undefined') {
    setCameraHint('这台设备没有方向传感器，用下面的滑杆转视角。');
    return;
  }

  let permission = 'granted';
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      permission = await DeviceOrientationEvent.requestPermission();
    } catch (error) {
      permission = 'denied';
    }
  }
  if (!cameraOpen) return;
  if (permission !== 'granted') {
    setCameraHint('方向传感器没有授权，用下面的滑杆转视角。iPhone 可在系统设置里允许「运动与方向」。');
    return;
  }

  cameraGyroOn = true;
  cameraGyroCalibration = null;
  cameraSensorDelta = { yaw: 0, pitch: 0 };
  if (!cameraOrientationHandler) {
    cameraOrientationHandler = handleCameraOrientation;
    window.addEventListener('deviceorientation', cameraOrientationHandler, true);
  }
  if (cameraGyroToggle) {
    cameraGyroToggle.hidden = false;
    cameraGyroToggle.setAttribute('aria-pressed', 'true');
    cameraGyroToggle.textContent = '陀螺仪 开';
  }
  window.clearTimeout(cameraSensorTimer);
  cameraSensorTimer = window.setTimeout(() => {
    if (!cameraOpen || cameraSensorSeen || !cameraGyroOn) return;
    cameraGyroOn = false;
    cameraSensorDelta = { yaw: 0, pitch: 0 };
    if (cameraGyroToggle) {
      cameraGyroToggle.setAttribute('aria-pressed', 'false');
      cameraGyroToggle.textContent = '陀螺仪 关';
    }
    setCameraHint('没有读到方向数据，用下面的滑杆转视角。');
    applyCameraPose();
  }, 2000);
}

function handleCameraOrientation(event) {
  if (!cameraOpen || !cameraGyroOn) return;
  if (event.alpha == null && event.beta == null) return;
  cameraSensorSeen = true;

  const alpha = Number(event.alpha) || 0;
  const beta = Number(event.beta) || 0;
  if (!cameraGyroCalibration) cameraGyroCalibration = { alpha, beta };
  const calibration = cameraGyroCalibration;
  const deltaAlpha = ((alpha - calibration.alpha + 540) % 360) - 180;
  const deltaBeta = ((beta - calibration.beta + 540) % 360) - 180;
  cameraSensorDelta = {
    yaw: (deltaAlpha * Math.PI) / 180,
    pitch: (deltaBeta * Math.PI) / 180,
  };
  applyCameraPose();
}

function applyCameraPose() {
  if (!cameraOpen || !viewer?.setCameraPose) return;
  const yawOffset = ((Number(cameraYaw?.value) || 0) * Math.PI) / 180;
  const sliderPitch = ((Number(cameraPitch?.value) || 20) * Math.PI) / 180;
  const height = Number(cameraHeight?.value) || 1.6;
  const yaw = cameraBaseYaw + yawOffset + (cameraGyroOn ? cameraSensorDelta.yaw : 0);
  const pitch = clamp(
    sliderPitch - (cameraGyroOn ? cameraSensorDelta.pitch : 0),
    -1.25,
    1.45,
  );
  viewer.setCameraPose({
    x: cameraStand.x,
    y: clamp(cameraEyeFloor + height, 0.4, 8),
    z: cameraStand.z,
    yaw,
    pitch,
    fov: CAMERA_FOV,
  });
}

function fillCameraPipe(detail) {
  if (!cameraPipe) return;
  if (!detail) {
    cameraPipe.hidden = true;
    return;
  }
  const rows = [
    ['系统 / 类型', [detail.system, detail.type].filter(Boolean).join(' · ') || '资料里没有'],
    ['管径 / 尺寸', formatDiameter(detail) || '资料里没有'],
    ['标高', formatElevation(detail) || '资料里没有'],
    ['构件编号', detail.code || '资料里没有'],
  ];
  if (cameraPipeTitle) cameraPipeTitle.textContent = detail.name || detail.type || '管线';
  if (cameraPipeFacts) {
    cameraPipeFacts.replaceChildren();
    for (const [label, value] of rows) {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      cameraPipeFacts.append(dt, dd);
    }
  }
  cameraPipe.hidden = false;
}

function fillXrPipe(detail) {
  if (!xrPipe) return;
  if (!detail) {
    xrPipe.hidden = true;
    return;
  }
  if (xrPipeTitle) xrPipeTitle.textContent = detail.name || detail.type || '管线';
  if (xrPipeText) {
    const system = detail.system || detail.type || '类型资料里没有';
    const size = formatDiameter(detail) || '资料里没有';
    const elevation = formatElevation(detail) || '资料里没有';
    xrPipeText.textContent = `${system} · 管径 ${size} · 标高 ${elevation}`;
  }
  xrPipe.hidden = false;
}

function openCameraMode(anchor = null, { returnTo = null } = {}) {
  if (!viewer?.setCameraOverlay) {
    if (arModeStatus) arModeStatus.textContent = '这台设备不能做 3D 叠加，换新一点的浏览器试试。';
    if (statusLine) statusLine.textContent = '这台设备不能做 3D 叠加，换新一点的浏览器试试。';
    return;
  }
  // 先定好关闭后去哪,再关旧会话,避免从底栏打开时被带回 AR 页
  if (returnTo === 'viewer' || returnTo === 'ar') cameraReturnTarget = returnTo;
  if (cameraOpen) closeCameraMode({ navigate: false });
  cameraOpen = true;
  cameraReturnPending = false;
  if (arLayer && !arLayer.hidden) closeArPage();

  const roamPose = viewer.getRoamPose?.() || null;
  cameraStand = anchor
    ? { x: Number(anchor.x) || 0, z: Number(anchor.z) || 0 }
    : { x: Number(roamPose?.x) || 0, z: Number(roamPose?.z) || 0 };
  cameraEyeFloor = anchor && Number.isFinite(anchor.floor) ? anchor.floor : 0;
  const facing = anchor?.facing || null;
  cameraBaseYaw = facing && (facing.x || facing.z)
    ? Math.atan2(-(Number(facing.x) || 0), -(Number(facing.z) || 0))
    : 0.6;
  cameraSensorDelta = { yaw: 0, pitch: 0 };
  cameraGyroCalibration = null;

  if (cameraYaw) cameraYaw.value = '0';
  if (cameraPitch) cameraPitch.value = '20';
  if (cameraHeight) cameraHeight.value = '1.6';

  cameraLayer.hidden = false;
  if (cameraPipe) cameraPipe.hidden = true;
  const canvas = viewer.getCanvas?.();
  if (canvas && cameraStage) cameraStage.append(canvas);
  viewer.setCameraOverlay(true);
  viewer.setCameraViewport(cameraLayer.clientWidth, cameraLayer.clientHeight);
  applyCameraPose();

  if (anchor) {
    setCameraStatus(`站在「${anchor.name || anchor.id}」，朝向按二维码估算。站定后再校准。`);
  } else {
    setCameraStatus('还没选定位点，位置按模型默认点估算，只作参考。');
  }
  setCameraHint('站定再转身看，不要边走边看。画面转得不准，先点「校准朝向」，或关掉陀螺仪用滑杆。');

  startCameraStream();
  startCameraGyro();
}

function closeCameraMode({ navigate = true } = {}) {
  if (!cameraOpen) return;
  const returnTarget = cameraReturnTarget;
  cameraReturnTarget = 'ar';
  cameraOpen = false;
  stopCameraStream();
  stopCameraGyro();
  cameraLayer.hidden = true;
  if (cameraPipe) cameraPipe.hidden = true;
  const canvas = viewer?.getCanvas?.();
  if (canvas && viewerHost) viewerHost.append(canvas);
  viewer?.setCameraOverlay?.(false);
  setCameraStatus('');
  if (navigate && returnTarget === 'ar') openArPage();
}

function handleCameraViewportResize() {
  if (!cameraOpen) return;
  viewer?.setCameraViewport(cameraLayer.clientWidth, cameraLayer.clientHeight);
}

window.addEventListener('resize', handleCameraViewportResize);
window.addEventListener('orientationchange', () => {
  window.setTimeout(handleCameraViewportResize, 350);
});
document.addEventListener('visibilitychange', () => {
  if (!cameraOpen) return;
  if (document.hidden) stopCameraStream();
  else startCameraStream();
});
window.addEventListener('pagehide', () => {
  if (cameraOpen) stopCameraStream();
});

cameraClose?.addEventListener('click', () => {
  closeCameraMode();
});
cameraCalibrate?.addEventListener('click', () => {
  cameraGyroCalibration = null;
  cameraSensorDelta = { yaw: 0, pitch: 0 };
  applyCameraPose();
  setCameraStatus(cameraGyroOn
    ? '已校准。当前手机朝向作为起点，再转身看。'
    : '没有陀螺仪，当前滑杆位置就是朝向。');
});
cameraYaw?.addEventListener('input', applyCameraPose);
cameraPitch?.addEventListener('input', applyCameraPose);
cameraHeight?.addEventListener('input', applyCameraPose);
cameraGyroToggle?.addEventListener('click', () => {
  cameraGyroOn = !cameraGyroOn;
  cameraGyroCalibration = null;
  cameraSensorDelta = { yaw: 0, pitch: 0 };
  if (cameraGyroToggle) {
    cameraGyroToggle.setAttribute('aria-pressed', String(cameraGyroOn));
    cameraGyroToggle.textContent = cameraGyroOn ? '陀螺仪 开' : '陀螺仪 关';
  }
  applyCameraPose();
});
cameraScanAnchor?.addEventListener('click', () => {
  cameraReturnPending = true;
  closeCameraMode();
  openScanPage();
});
cameraPipeClose?.addEventListener('click', () => {
  if (cameraPipe) cameraPipe.hidden = true;
});
xrPipeClose?.addEventListener('click', () => {
  if (xrPipe) xrPipe.hidden = true;
});
viewerHost?.addEventListener('camerapick', (event) => fillCameraPipe(event.detail));
arCameraOpen?.addEventListener('click', () => openCameraMode(null, { returnTo: 'ar' }));

/* ---------- AR 实验模式:WebXR 放置和手动校准(6.4) ---------- */

let xrPlacedNow = false;

function setXrStatus(text) {
  if (xrStatus) xrStatus.textContent = text || '';
}

function xrCalibrationKey(anchor) {
  return `${currentModelKey()}:${anchor?.id || 'manual'}`;
}

function readXrCalibration(anchor) {
  try {
    const all = JSON.parse(localStorage.getItem(XR_CALIBRATION_KEY) || '{}');
    const item = all?.[xrCalibrationKey(anchor)];
    if (item && typeof item === 'object') return item;
  } catch (error) {}
  return null;
}

function writeXrCalibration(anchor, calibration) {
  if (!calibration) return;
  try {
    const all = JSON.parse(localStorage.getItem(XR_CALIBRATION_KEY) || '{}');
    all[xrCalibrationKey(anchor)] = {
      x: Number(calibration.x) || 0,
      y: Number(calibration.y) || 0,
      z: Number(calibration.z) || 0,
      rotY: Number(calibration.rotY) || 0,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(XR_CALIBRATION_KEY, JSON.stringify(all));
  } catch (error) {}
}

function adjustXr(step, label) {
  if (!xrRunning) return;
  if (!xrPlacedNow) {
    setXrStatus('先在地面点一下放置模型，再微调。');
    return;
  }
  viewer?.adjustArPlacement?.(step);
  setXrStatus(`${label}了一下。对齐后点「保存校准」。`);
}

async function startXrMode() {
  if (xrRunning) return;
  if (!viewer?.startArSession) {
    if (arModeStatus) arModeStatus.textContent = '这台设备不能进入 AR 实验模式，可以改用「透视相机」。';
    return;
  }

  const anchorId = arXrAnchorSelect?.value || '';
  const anchor = anchorId ? findAnchor(anchorId) : null;
  xrAnchorNow = anchor;
  xrRunning = true;
  xrPlacedNow = false;
  xrLayer.hidden = false;
  if (xrPipe) xrPipe.hidden = true;
  setXrStatus('正在进入 AR 实验模式…');
  if (arModeStatus) arModeStatus.textContent = '正在进入 AR 实验模式…';

  try {
    await viewer.startArSession({
      overlayRoot: xrLayer,
      anchor,
      calibration: readXrCalibration(anchor),
      onPlaced: () => {
        xrPlacedNow = true;
        setXrStatus('模型已放置。用下面的按钮对齐，然后点「保存校准」。');
      },
      onPick: (detail) => fillXrPipe(detail),
      onStatus: (text) => setXrStatus(text),
      onEnd: () => {
        xrRunning = false;
        xrPlacedNow = false;
        xrAnchorNow = null;
        xrLayer.hidden = true;
        if (arModeStatus) arModeStatus.textContent = '已退出 AR 实验模式。';
      },
    });
    if (arModeStatus) arModeStatus.textContent = '已进入 AR 实验模式。在地面点一下放置模型。';
  } catch (error) {
    xrRunning = false;
    xrPlacedNow = false;
    xrLayer.hidden = true;
    const reason = error?.name === 'NotSupportedError'
      ? '这台手机没有可用的 AR 服务。可以改用「透视相机」。'
      : error?.message || 'AR 实验模式没打开。可以改用「透视相机」。';
    if (arModeStatus) arModeStatus.textContent = reason;
  }
}

arXrOpen?.addEventListener('click', startXrMode);
xrRotateLeft?.addEventListener('click', () => adjustXr({ rotY: Math.PI / 12 }, '左转'));
xrRotateRight?.addEventListener('click', () => adjustXr({ rotY: -Math.PI / 12 }, '右转'));
xrForward?.addEventListener('click', () => adjustXr({ forward: 0.2 }, '前移'));
xrBack?.addEventListener('click', () => adjustXr({ forward: -0.2 }, '后移'));
xrUp?.addEventListener('click', () => adjustXr({ y: 0.1 }, '升高'));
xrDown?.addEventListener('click', () => adjustXr({ y: -0.1 }, '降低'));
xrSave?.addEventListener('click', () => {
  if (!xrRunning) return;
  if (!xrPlacedNow) {
    setXrStatus('先在地面点一下放置模型，再保存。');
    return;
  }
  const calibration = viewer?.getArCalibration?.();
  if (!calibration) {
    setXrStatus('还没读到校准数据，再试一次。');
    return;
  }
  writeXrCalibration(xrAnchorNow, calibration);
  setXrStatus('校准已保存，同一模型和定位点下次进入会带上。');
});
xrEnd?.addEventListener('click', () => {
  setXrStatus('正在退出…');
  viewer?.endArSession?.();
});

healthEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openHealthPage();
});
healthBack?.addEventListener('click', closeHealthPage);
recordsEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openRecordsPage(menuButton);
});
qrEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openQrPage();
});
qrBack?.addEventListener('click', closeQrPage);
scanEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openScanPage();
});
scanBack?.addEventListener('click', () => {
  cameraReturnPending = false;
  closeScanPage();
});
scanRetry?.addEventListener('click', startScanCamera);
scanFileButton?.addEventListener('click', () => scanFileInput?.click());
scanFileInput?.addEventListener('change', () => {
  const file = scanFileInput.files?.[0];
  scanFileInput.value = '';
  handleScanFile(file);
});
qrSelectAll?.addEventListener('click', () => setQrSelection(true));
qrSelectNone?.addEventListener('click', () => setQrSelection(false));
qrExport?.addEventListener('click', exportQrPdf);
healthExport?.addEventListener('click', exportHealthPdf);
issuesEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openIssuesPage();
});
issuesBack?.addEventListener('click', closeIssuesPage);
issuesExport?.addEventListener('click', exportIssuesPdf);
healthCollisionList?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-collision-key]');
  if (!button) return;
  const item = collisionItems.find((entry) => entry.key === button.dataset.collisionKey);
  if (!item) return;
  closeHealthPage();
  viewer?.focusOnCollision?.(item.a.id, item.point);
});
lowClearanceRange?.addEventListener('input', () => {
  applyLowClearance(Number(lowClearanceRange.value));
});

/* ---------- 漫游摇杆 ---------- */

let roamPointer = null;

function resetRoamPad() {
  roamPointer = null;
  roamPad?.classList.remove('is-active');
  if (roamKnob) roamKnob.style.transform = '';
  viewer?.setRoamInput(0, 0);
}

function updateRoamPad(event) {
  if (!roamPad || !roamKnob) return;

  const rect = roamPad.getBoundingClientRect();
  const maxOffset = Math.max(1, rect.width / 2 - 28);
  let dx = event.clientX - (rect.left + rect.width / 2);
  let dy = event.clientY - (rect.top + rect.height / 2);

  const distance = Math.hypot(dx, dy);
  if (distance > maxOffset) {
    dx = (dx / distance) * maxOffset;
    dy = (dy / distance) * maxOffset;
  }

  roamKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

  let nx = dx / maxOffset;
  let ny = dy / maxOffset;
  // 中间留一个小死区,手指轻微晃动不会让相机漂
  if (Math.hypot(nx, ny) < 0.14) {
    nx = 0;
    ny = 0;
  }

  viewer?.setRoamInput(-ny, nx);
}

roamPad?.addEventListener('pointerdown', (event) => {
  if (roamPointer !== null) return;
  roamPointer = event.pointerId;
  roamPad.setPointerCapture?.(event.pointerId);
  roamPad.classList.add('is-active');
  updateRoamPad(event);
  event.preventDefault();
});

roamPad?.addEventListener('pointermove', (event) => {
  if (event.pointerId !== roamPointer) return;
  updateRoamPad(event);
  event.preventDefault();
});

function endRoamPad(event) {
  if (event.pointerId !== roamPointer) return;
  resetRoamPad();
}

roamPad?.addEventListener('pointerup', endRoamPad);
roamPad?.addEventListener('pointercancel', endRoamPad);
roamPad?.addEventListener('lostpointercapture', resetRoamPad);

/* ---------- 漫游视角和横屏 ---------- */

let roamView = 'first';
let fullscreenRequested = false;
let portraitDismissed = false;
const portraitQuery = window.matchMedia('(orientation: portrait)');

function syncRoamViewUI() {
  roamViewButtons.forEach((button) => {
    const isActive = button.dataset.roamView === roamView;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-checked', String(isActive));
  });
}

roamViewButtons.forEach((button) => {
  button.addEventListener('click', () => {
    roamView = button.dataset.roamView === 'third' ? 'third' : 'first';
    viewer?.setRoamView(roamView);
    syncRoamViewUI();
  });
});

// 导入模型有多个可走楼层时,在漫游界面显示楼层切换
function syncRoamFloors() {
  if (!roamFloors) return;
  const floors = viewer?.getRoamFloors?.() || [];
  const current = viewer?.getRoamFloorIndex?.() || 0;
  if (floors.length <= 1) {
    roamFloors.hidden = true;
    roamFloors.replaceChildren();
    return;
  }
  roamFloors.hidden = false;
  roamFloors.replaceChildren();
  floors.forEach((floor) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'roam-view-option';
    button.setAttribute('role', 'radio');
    const active = floor.index === current;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    button.textContent = floor.label;
    button.addEventListener('click', () => {
      viewer?.setRoamFloor?.(floor.index);
      syncRoamFloors();
    });
    roamFloors.append(button);
  });
}

function syncRotateHint() {
  if (!rotateHint) return;
  const roaming = appShell?.classList.contains('is-roaming');
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const show = Boolean(roaming && touch && portraitQuery.matches && !portraitDismissed);
  rotateHint.hidden = !show;
}

if (portraitQuery.addEventListener) {
  portraitQuery.addEventListener('change', syncRotateHint);
} else {
  portraitQuery.addListener?.(syncRotateHint);
}
window.addEventListener('orientationchange', syncRotateHint);

// 进入漫游时尝试全屏 + 锁定横屏。安卓浏览器支持;不支持就显示“把手机横过来”的提示。
async function enterRoamDisplay() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      fullscreenRequested = Boolean(document.fullscreenElement);
    }
  } catch (error) {}

  try {
    await screen.orientation?.lock?.('landscape');
  } catch (error) {}

  syncRotateHint();
}

function exitRoamDisplay() {
  try {
    screen.orientation?.unlock?.();
  } catch (error) {}

  if (fullscreenRequested && document.fullscreenElement) {
    try {
      const request = document.exitFullscreen?.();
      request?.catch?.(() => {});
    } catch (error) {}
  }
  fullscreenRequested = false;
  syncRotateHint();
}

roamPortraitDismiss?.addEventListener('click', () => {
  portraitDismissed = true;
  syncRotateHint();
});

roamExit?.addEventListener('click', () => {
  const perspectiveTab = tabs.find((tab) => tab.dataset.mode === '透视');
  if (perspectiveTab) setActiveTab(perspectiveTab);
});

function setRoamMode(on) {
  const canRoam = Boolean(viewer) && (viewer.canRoam?.() ?? true);
  const active = on && canRoam;

  if (roamPad) {
    roamPad.hidden = !active;
    if (!active) resetRoamPad();
  }
  if (roamHud) roamHud.hidden = !active;
  if (!active && roamFloors) roamFloors.hidden = true;

  appShell?.classList.toggle('is-roaming', active);
  document.body.classList.toggle('is-roaming', active);

  if (active) {
    portraitDismissed = false;
    viewer?.setRoam(true);
    viewer?.setRoamView(roamView);
    syncRoamViewUI();
    syncRoamFloors();
    startPetRoamWatch();
    enterRoamDisplay();
    // 剖切条如果已经开着,进漫游后同样会闲置收起
    startSectionPeekTimer();
  } else {
    clearSectionPeekTimers();
    sectionPeekHold = false;
    hideSectionPeek();
    if (sectionOn && sectionPanel && !sectionPanel.classList.contains('is-visible')) {
      showSectionPanel();
    }
    viewer?.setRoam(false);
    stopPetRoamWatch();
    exitRoamDisplay();
  }
  syncPetArt();
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const mode = tab.dataset.mode;
    // 扫码、拍照是动作,不是常驻模式:打开页面后底栏仍停在当前模式
    if (mode === '扫码') {
      openScanPage();
      return;
    }
    if (mode === '拍照') {
      openCameraMode(null, { returnTo: 'viewer' });
      return;
    }
    setActiveTab(tab);
  });
});

if (tabsBar) {
  tabsBar.addEventListener('pointerdown', () => {
    tabsBar.classList.add('is-pressing');
  });

  const releasePress = () => tabsBar.classList.remove('is-pressing');
  document.addEventListener('pointerup', releasePress);
  document.addEventListener('pointercancel', releasePress);
  tabsBar.addEventListener('pointerleave', releasePress);

  const reposition = () => moveThumb(getActiveTab(), false);
  new ResizeObserver(reposition).observe(tabsBar);
  window.addEventListener('orientationchange', reposition);
}

/* ---------- 主题色 ---------- */

function updateThemeMeta() {
  if (!themeMeta) return;
  const background = getComputedStyle(root).getPropertyValue('--bg-app').trim();
  if (background) themeMeta.setAttribute('content', background);
}

function applyTheme(name, persist = true) {
  root.dataset.theme = name;

  themeOptions.forEach((option) => {
    const isActive = option.dataset.themeOption === name;
    option.classList.toggle('is-active', isActive);
    option.setAttribute('aria-checked', String(isActive));
  });

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, name);
    } catch (error) {}
  }

  refreshLiquidGlassTheme();
  viewer?.refreshTheme();
  updateThemeMeta();
  // 没有手动改过动态玻璃不透明度时,滑杆显示当前主题的默认值
  syncGlassUI();
}

themeOptions.forEach((option) => {
  option.addEventListener('click', () => applyTheme(option.dataset.themeOption));
});

/* ---------- 字体 ---------- */

function applyFont(name, persist = true) {
  root.classList.toggle('font-round', name === 'round');
  root.classList.toggle('font-serif', name === 'serif');

  fontOptions.forEach((option) => {
    const isActive = option.dataset.fontOption === name;
    option.classList.toggle('is-active', isActive);
    option.setAttribute('aria-checked', String(isActive));
  });

  if (persist) {
    try {
      localStorage.setItem(FONT_KEY, name);
    } catch (error) {}
  }

  // 字体宽度变了,选中块要重新量一次
  requestAnimationFrame(() => moveThumb(getActiveTab(), false));
}

fontOptions.forEach((option) => {
  option.addEventListener('click', () => applyFont(option.dataset.fontOption));
});

/* ---------- 玻璃外观(毛玻璃 / 动态玻璃) ---------- */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function loadGlassState() {
  try {
    const saved = JSON.parse(localStorage.getItem(GLASS_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return;

    if (Number.isFinite(saved.frostOpacity)) {
      glassState.frostOpacity = clamp(saved.frostOpacity, 0.2, 1);
    }
    if (Number.isFinite(saved.frostBlur)) {
      glassState.frostBlur = clamp(saved.frostBlur, 0, 32);
    }
    if (Number.isFinite(saved.liquidBlur)) {
      glassState.liquidBlur = clamp(saved.liquidBlur, 0, 32);
    }
    if (Number.isFinite(saved.liquidOpacity)) {
      glassState.liquidOpacity = clamp(saved.liquidOpacity, 0.1, 0.9);
    }
  } catch (error) {}
}

// 没手动调过时,动态玻璃不透明度跟随主题(墨灰主题默认更实一点)
function getLiquidOpacity() {
  if (glassState.liquidOpacity != null) return glassState.liquidOpacity;
  const value = Number.parseFloat(
    getComputedStyle(root).getPropertyValue('--glass-optics-opacity'),
  );
  return Number.isFinite(value) ? value : 0.4;
}

function syncGlassUI() {
  for (const input of glassInputs) {
    const key = input.dataset.glassSetting;
    const isOpacity = key === 'frostOpacity' || key === 'liquidOpacity';
    const value = key === 'liquidOpacity' ? getLiquidOpacity() : glassState[key];
    const displayValue = isOpacity ? Math.round(value * 100) : Math.round(value);
    const nextValue = String(displayValue);

    if (input.value !== nextValue) input.value = nextValue;

    // 滑杆会按 step 取整,显示以它实际采用的值准
    const applied = Number(input.value);
    const min = Number(input.min);
    const max = Number(input.max);
    const progress = max > min ? ((applied - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--range-progress', `${clamp(progress, 0, 100)}%`);

    const output = glassOutputs.find((item) => item.dataset.glassOutput === key);
    if (output) output.textContent = isOpacity ? `${applied}%` : `${applied}px`;
  }
}

let glassRefreshFrame = 0;

function scheduleGlassRefresh() {
  if (glassRefreshFrame) return;
  glassRefreshFrame = requestAnimationFrame(() => {
    glassRefreshFrame = 0;
    refreshLiquidGlassTheme();
  });
}

function applyGlass(persist = true) {
  root.style.setProperty('--frost-opacity', glassState.frostOpacity.toFixed(2));
  root.style.setProperty('--frost-blur', `${glassState.frostBlur}px`);
  root.style.setProperty('--liquid-blur', `${glassState.liquidBlur}px`);

  if (glassState.liquidOpacity == null) {
    // 交还给主题变量
    root.style.removeProperty('--glass-optics-opacity');
  } else {
    root.style.setProperty('--glass-optics-opacity', String(glassState.liquidOpacity));
  }

  if (persist) {
    try {
      localStorage.setItem(GLASS_KEY, JSON.stringify(glassState));
    } catch (error) {}
  }

  syncGlassUI();
  scheduleGlassRefresh();
}

glassInputs.forEach((input) => {
  input.addEventListener('input', () => {
    const key = input.dataset.glassSetting;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;

    if (key === 'frostOpacity' || key === 'liquidOpacity') {
      glassState[key] = value / 100;
    } else {
      glassState[key] = value;
    }

    applyGlass();
  });
});

resetGlassButton?.addEventListener('click', () => {
  glassState = { ...GLASS_DEFAULTS };
  try {
    localStorage.removeItem(GLASS_KEY);
  } catch (error) {}
  applyGlass(false);
  syncGlassUI();
});

/* ---------- 设置面板 ---------- */

let closeTimer = 0;

function hideSettingsSubviews() {
  if (appearanceView) appearanceView.hidden = true;
  if (healthSettingsView) healthSettingsView.hidden = true;
  if (aiSettingsView) aiSettingsView.hidden = true;
  if (petSettingsView) petSettingsView.hidden = true;
}

function showSettingsMenu() {
  if (!settingsMenuView) return;
  settingsMenuView.hidden = false;
  hideSettingsSubviews();
  if (settingsBack) settingsBack.hidden = true;
  if (sheetTitle) sheetTitle.textContent = '设置';
  const body = sheet?.querySelector('.page-body');
  if (body) body.scrollTop = 0;
}

function showAppearance() {
  if (!settingsMenuView || !appearanceView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  appearanceView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '外观与美化';
  const body = sheet?.querySelector('.page-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

function showHealthSettings() {
  if (!settingsMenuView || !healthSettingsView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  healthSettingsView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '检查设置';
  if (lowClearanceRange) lowClearanceRange.value = String(lowClearanceLimit);
  if (lowClearanceOutput) lowClearanceOutput.textContent = `${lowClearanceLimit.toFixed(2)} m`;
  const body = sheet?.querySelector('.page-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

function showAiSettings() {
  if (!settingsMenuView || !aiSettingsView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  aiSettingsView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = 'AI 助手';
  fillAiSettings();
  showAiPanel('api');
  const body = sheet?.querySelector('.page-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

function showPetSettings() {
  if (!settingsMenuView || !petSettingsView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  petSettingsView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '桌宠与指引';
  syncPetSettingsUI();
  const body = sheet?.querySelector('.page-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

appearanceEntry?.addEventListener('click', showAppearance);
healthSettingsEntry?.addEventListener('click', showHealthSettings);
petSettingsEntry?.addEventListener('click', showPetSettings);
settingsBack?.addEventListener('click', showSettingsMenu);

function openSettings() {
  if (!settingsLayer) return;
  showSettingsMenu();
  window.clearTimeout(closeTimer);
  settingsLayer.hidden = false;
  appShell?.classList.add('is-settings-open');
  syncPetLayerVisibility();

  requestAnimationFrame(() => {
    settingsLayer.classList.add('is-open');
    sheet?.focus({ preventScroll: true });
  });
}

function closeSettings() {
  if (!settingsLayer || settingsLayer.hidden) return;
  settingsLayer.classList.remove('is-open');
  appShell?.classList.remove('is-settings-open');
  window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    if (!settingsLayer.classList.contains('is-open')) {
      settingsLayer.hidden = true;
      syncPetLayerVisibility();
      if (petTutorialPending) maybeStartPetTutorial();
    }
  }, 480);
}

/* ---------- 侧边控制面板 ---------- */

let sideMenuCloseTimer = 0;

function openSideMenu() {
  if (!sideMenuLayer) return;
  window.clearTimeout(sideMenuCloseTimer);
  setZoneOptionsOpen(false);
  sideMenuLayer.hidden = false;
  void sideMenuLayer.offsetWidth;
  sideMenuLayer.classList.add('is-open');
  appShell?.classList.add('is-menu-open');
  menuButton?.setAttribute('aria-expanded', 'true');
  sideMenu?.focus({ preventScroll: true });
}

function closeSideMenu(restoreFocus = true) {
  if (!sideMenuLayer || sideMenuLayer.hidden) return;
  sideMenuLayer.classList.remove('is-open');
  appShell?.classList.remove('is-menu-open');
  menuButton?.setAttribute('aria-expanded', 'false');
  window.clearTimeout(sideMenuCloseTimer);
  sideMenuCloseTimer = window.setTimeout(() => {
    if (!sideMenuLayer.classList.contains('is-open')) sideMenuLayer.hidden = true;
  }, 360);
  if (restoreFocus) menuButton?.focus({ preventScroll: true });
}

menuButton?.addEventListener('click', openSideMenu);

sideMenuCloseButtons.forEach((button) => {
  button.addEventListener('click', () => closeSideMenu());
});

settingsEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openSettings();
});

settingsLayer?.querySelectorAll('[data-close-settings]').forEach((button) => {
  button.addEventListener('click', closeSettings);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (startLayer && !startLayer.hidden) return;
  if (chatModelSheet && !chatModelSheet.hidden) {
    closeChatModelSheet();
    chatModelButton?.focus({ preventScroll: true });
    return;
  }
  if (cameraOpen) {
    closeCameraMode();
    return;
  }
  if (anchorPickArmed) {
    anchorPickArmed = false;
    viewer?.setAnchorPick?.(null);
    appShell?.classList.remove('is-anchor-picking');
    openArPage();
    setArAnchorStatus('已取消选点。');
    return;
  }
  if (voidLayer && !voidLayer.hidden) {
    closeVoidPage();
    return;
  }
  if (manualLayer && !manualLayer.hidden) {
    closeManualPage();
    return;
  }
  if (faqLayer && !faqLayer.hidden) {
    closeFaqPage();
    return;
  }
  if (arLayer && !arLayer.hidden) {
    closeArPage();
    return;
  }
  if (aboutLayer && !aboutLayer.hidden) {
    closeAboutPage();
    return;
  }
  if (healthLayer && !healthLayer.hidden) {
    closeHealthPage();
    return;
  }
  if (issuesLayer && !issuesLayer.hidden) {
    closeIssuesPage();
    return;
  }
  if (importLayer && !importLayer.hidden) {
    closeImportPage();
    return;
  }
  if (confirmLayer && !confirmLayer.hidden) {
    closeConfirmPage();
    return;
  }
  if (costLayer && !costLayer.hidden) {
    closeCostPage();
    return;
  }
  if (scanLayer && !scanLayer.hidden) {
    cameraReturnPending = false;
    closeScanPage();
    return;
  }
  if (qrLayer && !qrLayer.hidden) {
    closeQrPage();
    return;
  }
  if (recordsLayer && !recordsLayer.hidden) {
    closeRecordsPage();
    return;
  }
  if (briefingLayer && !briefingLayer.hidden) {
    closeBriefingPage();
    return;
  }
  if (settingsLayer && !settingsLayer.hidden) {
    closeSettings();
    // 从侧边面板进来的设置关掉后,先回到面板;直接在模型上打开设置的,仍然清掉点选
    if (!(sideMenuLayer && !sideMenuLayer.hidden)) deselectPipe();
    return;
  }
  if (chatLayer && !chatLayer.hidden) {
    closeChatDrawer();
    return;
  }
  if (sideMenuLayer && !sideMenuLayer.hidden) {
    closeSideMenu();
    return;
  }
  closeSettings();
  deselectPipe();
});

/* ---------- 扫码链接:?pipe=构件key ---------- */

function hasEntryDeepLink() {
  try {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('pipe') || params.get('code') || params.get('anchor'));
  } catch (error) {
    return false;
  }
}

function handlePipeDeepLink() {
  if (deepLinkHandled) return;
  deepLinkHandled = true;

  let key = '';
  let code = '';
  let linkModel = '';
  let anchor = '';
  try {
    const params = new URLSearchParams(window.location.search);
    key = params.get('pipe') || '';
    code = params.get('code') || '';
    linkModel = params.get('model') || '';
    anchor = params.get('anchor') || '';
  } catch (error) {
    key = '';
  }
  if (anchor) {
    focusAnchorFromLink(anchor);
    return;
  }
  if (!key && !code) return;
  focusPipeFromLink({ key, code, linkModel });
}

/* ---------- 离线缓存 ---------- */

const updateBanner = document.querySelector('#update-banner');
const updateReload = document.querySelector('#update-reload');
const updateLater = document.querySelector('#update-later');
let updateReloading = false;

function hideUpdateBanner() {
  if (updateBanner) updateBanner.hidden = true;
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  try {
    const registration = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
    const showUpdate = () => {
      // 第一次安装时页面还没有被旧缓存接管,不弹更新
      if (updateBanner && navigator.serviceWorker.controller) updateBanner.hidden = false;
    };
    if (registration.waiting) showUpdate();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') showUpdate();
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      hideUpdateBanner();
      if (updateReloading) window.location.reload();
    });
  } catch (error) {
    console.warn('[offline] 离线缓存没有开启', error);
  }
}

updateLater?.addEventListener('click', hideUpdateBanner);
updateReload?.addEventListener('click', async () => {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration?.waiting) {
      updateReloading = true;
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(() => window.location.reload(), 600);
      return;
    }
  } catch (error) {}
  window.location.reload();
});

if (import.meta.env.PROD) registerServiceWorker();

// 空闲时预取扫码组件,第一次断网扫码也能用
if ('requestIdleCallback' in window) {
  window.requestIdleCallback(preloadQrDecoder, { timeout: 6000 });
} else {
  window.setTimeout(preloadQrDecoder, 3000);
}

/* ---------- 启动 ---------- */

if (appVersion) appVersion.textContent = APP_VERSION;
if (aboutUpdateStatus) aboutUpdateStatus.textContent = APP_VERSION;

const stampText = formatBuildStamp();
if (appBuild) appBuild.textContent = stampText ? `构建 ${stampText}` : `版本 ${APP_VERSION}`;
if (buildStamp) {
  buildStamp.textContent = stampText ? `v${APP_VERSION} · ${stampText}` : `v${APP_VERSION}`;
  buildStamp.title = '用于确认手机打开的是哪一次构建';
}

initLiquidGlass();
loadPetArt();
setPetEnabled(readPetEnabled(), { persist: false, quiet: true });
restorePetPosition();
setPetVoiceEnabled(readPetVoice(), { persist: false });
loadCostRules();
localAnchors = readLocalAnchors();
loadFileAnchors();
viewer = initViewer(viewerHost);

if (!viewer) {
  MODE_ACTIONS['透视'] = '这台设备不支持 3D 预览,换个新一点的浏览器试试';
  if (statusLine) statusLine.textContent = MODE_ACTIONS['透视'];
  updateImportPage();
} else {
  sectionLimits = viewer.sectionLimits;
  sectionPositions = {};
  for (const [axis, config] of Object.entries(sectionLimits)) {
    sectionPositions[axis] = config.initial;
  }
  syncSectionControls();
  syncRoamViewUI();
  updateImportPage();
  loadZones().finally(() => {
    if (hasEntryDeepLink()) {
      restoreLastModel().finally(handlePipeDeepLink);
      return;
    }
    showStartScreen();
  });
}

applyLowClearance(readLowClearance(), false);

const THEMES = ['silver', 'warm', 'mist', 'ink'];
const savedTheme = THEMES.includes(root.dataset.theme) ? root.dataset.theme : 'silver';
const savedFont = root.classList.contains('font-serif')
  ? 'serif'
  : root.classList.contains('font-round')
    ? 'round'
    : 'system';

loadGlassState();
applyTheme(savedTheme, false);
applyFont(savedFont, false);
applyGlass(false);

requestAnimationFrame(() => {
  moveThumb(getActiveTab(), false);
  tabsBar?.classList.add('is-ready');
});

// 第一次打开自动走一遍新手教程;开屏选择模型时先不打断,选完再出现。
const petTutorialDelay = window.setTimeout(() => {
  if (startLayer && !startLayer.hidden) return;
  if (hasEntryDeepLink()) return;
  maybeStartPetTutorial();
}, 1800);
window.addEventListener('pagehide', () => window.clearTimeout(petTutorialDelay));

if (document.fonts?.ready) {
  document.fonts.ready.then(() => moveThumb(getActiveTab(), false));
}
