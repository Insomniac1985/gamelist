import { svgAsset, loadSvgAssets, hydrateSvgAssets } from "./svg-assets.js";
import { bindCardHoverSounds, playRatingSound, playUiSound, scrollWithSound, setSoundsDisabled, setSessionSoundsEnabled, getSoundStatus } from "./card-hover-sound.js";
import { renderBatchedList, stopBatchedList, reorderVisibleItems } from "./batched-list.js";
import { createDataPatch, applyDataPatch, hasDataPatch, shelfShape, gamelistShape } from "./data-patch.js";
import { fetchCollectionJson, invalidateCollectionCache, readLocalGames, saveLocalGames } from "./collection-cache.js";
import { createSearchCache } from "./search-cache.js";
import { syncMediaFormatToggle } from "./media-format-toggle.js";
import { mountCollectionWorkspace, prepareCollectionWorkspace } from "./collection-workspace.js";
import { openSharedAddGame, warmSharedAddGame } from "./shared-add-game.js";
import { normalizeSearchText, bindModalTouchGuard, createGameCardShell, bindActivityCardParallax, mountActivitySlider, mountTwitchPreview, mountReleaseCalendar, finishedGameMarkup, achievementCardMarkup, achievementDashboardMarkup, achievementPanelMarkup, completedCardMarkup, horizontalCarouselState, syncViewModeButton, slideHorizontalCarousel, comparePlayingGames, timeBadgeMarkup, guideLinksMarkup, storeButtonsMarkup, activityTrailerUrl, activityTrailerFrameMarkup, preloadPausedActivityTrailers, activityReleaseStatus, activityCoverOverride, activityAllowsPsnCardTrophies, formatFooterDate, formatFooterDateTime, formatFooterShortDate, confirmGameDelete } from "./activity-ui.js";
import { applySiteTheme, normalizeThemeSettings, ownerCardColorClass, ownerColorClass, themeSettingsContent, bindThemeSettingsContent, readThemeSettingsContent } from "./theme-system.js";
import { applyDocumentTranslations, languageOptions, normalizeLanguage, t } from "./i18n.js";
import { accountSettingsMarkup } from "./account-settings-ui.js";
import { isPlayasiaStore, syncGameListControls, syncGameListSlider, syncStoreFieldIcon, SHELF_COUNTRIES, preventImplicitGameSubmit } from "./game-editor-controls.js";

await loadSvgAssets();
hydrateSvgAssets(document);
document.querySelector("#settingsAccountsMount").innerHTML = accountSettingsMarkup();

mountActivitySlider(document.querySelector("#playingSection"), { title: "playingTitle", count: "playingCount", streamToggle: "playingStreamToggleButton", previous: "playingPrevButton", next: "playingNextButton", list: "playingList", dataSection: "playing", finished: "playingFinished", finishedList: "playingFinishedList" });

const STORAGE_KEY = "gamelist:v1";
const LEGACY_STORAGE_KEY = "buylist-tracker:v6";
const SESSION_KEY = "gamelist-editor";
const VIEW_MODE_KEY = "gamelist:view-mode";
const PLATINUM_VIEW_MODE_KEY = "gamelist:platinum-view-mode";
const PLATINUM_META_CACHE_KEY = "gamelist:platinum-meta:v1";
const PLATINUM_COVER_CACHE_KEY = "gamelist:platinum-covers:v1";
const SETTINGS_KEY = "gamelist:settings:v1";
const ACHIEVEMENT_CACHE_KEY = "gamelist:achievement-cache:v2";
const ACHIEVEMENT_CACHE_REFRESH_MS = 60 * 60 * 1000;
const DEFAULT_PAGE_ORDER = ["showcase", "trophies", "calendar", "highlights", "search", "gamelist", "finished"];
const LAYOUT_SECTION_KEYS = ["playing", ...DEFAULT_PAGE_ORDER, "latestFinished"];
const VERSION_STORAGE_KEY = "gamelist:site-version";
const UPDATES_NOTIFICATION_STORAGE_KEY = "gamelist:updates-notification-version";
const GOTY_DOCK_DISMISSED_KEY = "gamelist:goty-dock-dismissed";
const CACHE_HOUR_STORAGE_KEY = "gamelist:cache-hour";

const STORE_OPTIONS = ["Amazon", "eBay", "GAME.es", "Xtralife", "Retro Island NY", "GameStop", "Walmart"];
const CURRENCY_OPTIONS = ["EUR", "USD", "GBP", "JPY"];
const REGION_OPTIONS = ["ES", "IT", "IE", "FR", "PT", "JP", "MX", "US", "UK"];
const MAX_PRICE_STORES = 5;
const COOP_ACCENT = "#bdf279";
const GAME_OF_YEAR_CATEGORIES = [
  ["fun", "MOST FUN"],
  ["singleplayer", "FAVORITE SINGLEPLAYER"],
  ["multiplayer", "FAVORITE MULTIPLAYER"],
  ["indie", "FAVORITE INDIE"],
  ["soundtrack", "FAVORITE SOUNDTRACK"],
  ["surprise", "BIGGEST SURPRISE"],
  ["disappointment", "BIGGEST DISAPPOINTMENT"],
];
const GAME_RATING_CATEGORIES = [
  ["gameplay", "Gameplay"],
  ["story", "Story"],
  ["soundtrack", "Soundtrack"],
  ["graphics", "Graphics"],
  ["performance", "Performance"],
];
const THEMES = {
  shabii: {
    name: "Shabii",
    title: "Shabii's Gamelist",
    shortName: "Gamelist",
    icon: "assets/branding/Icon.png",
    appIcon: "assets/branding/app-icons/app-Icon.png",
    themeColor: "#ff0039",
  },
  kash: {
    name: "Kash",
    title: "Kash's Gamelist",
    shortName: "Kash",
    icon: "assets/branding/kh_icon.png",
    appIcon: "assets/branding/app-icons/kh_app-icon.png",
    themeColor: "#005cff",
  },
};
const siteVersion = { version: "", updatedAt: "", notificationVersion: 0 };
let updatesPopupLoadPromise = null;
let activeCompletedCoverPreview = null;
let nintendoSetupStarted = false;
let psnTokenDaysLeft = null;
const steamApiAccount = { available: false, personaName: "" };
const xboxApiAccount = { available: false };
const igdbApiAccount = { configured: false, source: "" };
const DEFAULT_SETTINGS = {
  pageOrder: DEFAULT_PAGE_ORDER,
  hiddenSections: [],
  theme: "shabii",
  customTheme: {},
  defaultOrder: "custom",
  defaultList: "backlog",
  shelfDigitalGames: false,
  shelfHidePrices: false,
  psnUser: "",
  microsoftUser: "",
  steamUser: "",
  twitchUser: "",
  currency: "EUR",
  region: "ES",
  stores: ["Amazon"],
  storeSettingsVersion: 2,
  defaultOwner: "User",
  shelfSync: true,
  shelfSyncWishlist: true,

  streamFilterPriority: "all",
  prioritizeFinishedStream: false,
  hideNonStreamPlaying: false,
  disableLoginAnimation: false,
  disableSounds: false,
  hideShelf: false,
  forceCacheOnLoad: false,
  syncPreorders: false,
  gotyAlwaysShow: false,
  gameOfTheYear: {},
  weekStart: "monday",
  language: "en",
};
const WEEK_START_OPTIONS = [
  ["monday", "Monday"],
  ["tuesday", "Tuesday"],
  ["wednesday", "Wednesday"],
  ["thursday", "Thursday"],
  ["friday", "Friday"],
  ["saturday", "Saturday"],
  ["sunday", "Sunday"],
];
const STATUS_OPTIONS = [
  "To Collect",
  "Scarce",
  "Waiting for Physical",
];
const STREAM_FILTER_MODES = ["all", "stream", "nonstream"];
const UI_ICON_URLS = [
  "/assets/branding/Icon.png",
  "/assets/branding/kh_icon.png",
  "/assets/branding/app-icons/kh_app-icon.png",
  "/assets/platforms/playstation.png",
  "/assets/platforms/steam.png",
  "/assets/platforms/switch.png",
  "/assets/platforms/xbox.png",
  "/assets/platforms/wii.png",
  "/assets/platforms/wiiu.png",
  "/assets/platforms/n64.png",
  "/assets/platforms/gc.png",
  "/assets/platforms/nes.png",
  "/assets/platforms/snes.png",
  "/assets/platforms/nds.png",
  "/assets/platforms/3ds.png",
  "/assets/platforms/gba.png",
  "/assets/platforms/gbc.png",
  "/assets/platforms/gb.png",
  "/assets/platforms/sega.png",
  "/assets/platforms/dreamcast.png",
  "/assets/sites/howlongtobeat.png",
  "/assets/sites/neoseeker.png",
  "/assets/sites/nintendo.png",
  "/assets/sites/playstation.png",
  "/assets/sites/psnprofiles.png",
  "/assets/sites/rpgsite.png",
  "/assets/sites/steam.png",
  "/assets/sites/wikipedia.ico",
  "/assets/stores/amazon.ico",
  "/assets/stores/game.ico",
  "/assets/stores/limited-run-games.png",
  "/assets/stores/retroisland.png",
  "/assets/stores/square-enix-store.png",
  "/assets/stores/xtralife.ico",
];
const MANUAL_GAME_COVER_OVERRIDES = {
  mandagon: "https://cdn2.steamgriddb.com/grid/a0ac3f221e625a1f87857b7d19c4c7d5.png",
};
const MANUAL_PLATINUM_COVER_OVERRIDES = [
  { exact: ["Cartoon Network PTE: XL"], match: [], cover: "https://m.media-amazon.com/images/I/81gYqhi47AL.jpg" },
  { exact: ["DBZ Budokai HD Collection"], match: [], cover: "https://m.media-amazon.com/images/I/81fZrgq67NL._AC_UF1000,1000_QL80_.jpg" },
  { exact: ["Ultimate MK3"], match: [], cover: "https://upload.wikimedia.org/wikipedia/en/f/f9/Ultimate_MK3.png" },
  { exact: ["Turtles in Time RS"], match: [], cover: "https://upload.wikimedia.org/wikipedia/en/c/c7/TMNTreshelled_cover.png" },
  { exact: ["TMNT 1989 Arcade"], match: [], cover: "https://media.vandal.net/m/6852/teenage-mutant-ninja-turtles-1989-arcade-xbla-2016109124838_1.jpg" },
  { exact: ["Sonic's UGC"], match: [], cover: "https://upload.wikimedia.org/wikipedia/en/0/02/Sonic_Ultimate_Genesis_Collection.jpg" },
  { exact: ["tmnt"], match: [], cover: "https://static.fnac-static.com/multimedia/ES/images_produits/ES/Grandes150/8/2/8/3307210253828/tsp20090724110531/Teenage-Mutant-Ninja-Turtles-Xbox-360.gif" },
  { match: ["we", "were", "here", "together"], cover: "https://cdn.cloudflare.steamstatic.com/steam/apps/865360/library_600x900_2x.jpg" },
  { match: ["we", "were", "here", "too"], cover: "https://m.media-amazon.com/images/M/MV5BODY0YzhlZTgtMTE1OS00NzI4LTk4YjktYjliNGYyMDU0NmUzXkEyXkFqcGc@._V1_.jpg" },
  { match: ["we", "were", "here"], exclude: ["too", "together"], cover: "https://store-images.s-microsoft.com/image/apps.35419.14623959840279805.b70e315b-f457-43e0-ae70-9c5caadb7e59.6f028cbc-8306-4423-b49b-43e1f6e75ee8" },
  { match: ["nier", "automata"], cover: "https://howlongtobeat.com/games/38029_Nier_Automata.jpg?width=250" },
  { match: ["persona", "3", "reload"], cover: "https://howlongtobeat.com/games/129805_Persona_3_Reload.jpg?width=250" },
  { match: ["spider", "man", "2"], ids: ["23918"], exclude: ["miles"], cover: "https://howlongtobeat.com/games/79769_Marvels_Spider-Man_2.jpg?width=250" },
  { match: ["spider", "man"], exclude: ["2", "miles"], cover: "https://howlongtobeat.com/games/44852_Spider-Man_(2017).jpg?width=250" },
];
const MANUAL_PLATINUM_META_OVERRIDES = [
  { match: ["spider", "man", "2"], ids: ["23918"], exclude: ["miles"], trophyName: "Dedicated", icon: "https://img.psnprofiles.com/trophy/m/23918/c6620db1-4320-4a50-99af-fce3f5be2b41.png" },
  { match: ["spider", "man"], ids: ["8143"], exclude: ["2", "23918", "miles"], trophyName: "Be Greater", icon: "https://img.psnprofiles.com/trophy/m/8143/ccb3b536-eaae-4c03-beb5-4d9b3f8cb72c.png" },
];
const MANUAL_PSN_TITLE_OVERRIDES = [
  { match: ["baldur", "gate"], platforms: ["PS5"], ids: ["NPWR36088_00"], fallback: { title: "Baldur's Gate 3", npServiceName: "trophy2", rarity: "PS5" } },
  { match: ["mortal", "kombat", "1"], exclude: ["11"], platforms: ["PS5"], ids: ["NPWR29323_00"] },
  { match: ["mortal", "kombat", "11"], platforms: ["PS5"], ids: ["NPWR21249_00"] },
  { match: ["mortal", "kombat", "11"], platforms: ["PS4"], ids: ["NPWR15142_00"] },
  { match: ["mortal", "kombat", "x"], platforms: ["PS4"], ids: ["NPWR07810_00"] },
  { match: ["mkx"], platforms: ["PS4"], ids: ["NPWR07810_00"] },
  { match: ["mortal", "kombat"], platforms: ["PS3"], ids: ["NPWR01747_00"] },
  { match: ["ai", "somnium", "files", "nirvana", "initiative"], platforms: ["PS4", "PS5"], ids: ["NPWR27307_00"] },
  { match: ["nirvana", "initiative"], platforms: ["PS4", "PS5"], ids: ["NPWR27307_00"] },
  { match: ["ace", "attorney", "investigations"], platforms: ["PS4", "PS5"], ids: ["NPWR40588_00"] },
  { match: ["miles", "edgeworth"], platforms: ["PS4", "PS5"], ids: ["NPWR40588_00"] },
  { match: ["zero", "escape", "nine", "hours", "nine", "persons", "nine", "doors"], platforms: ["PS4", "PSVita"], ids: ["NPWR12149_00"] },
  { match: ["nine", "hours", "nine", "persons", "nine", "doors"], platforms: ["PS4", "PSVita"], ids: ["NPWR12149_00"] },
  { match: ["999"], platforms: ["PS4", "PSVita"], ids: ["NPWR12149_00"] },
  { match: ["j", "stars", "victory"], platforms: ["PS3", "PS4", "PSVita"], ids: ["NPWR08138_00"] },
  { match: ["jstars", "victory"], platforms: ["PS3", "PS4", "PSVita"], ids: ["NPWR08138_00"] },
  { match: ["final", "fantasy", "7", "remake", "episode", "intermission"], platforms: ["PS5"], ids: ["NPWR22029_00"] },
  { match: ["final", "fantasy", "vii", "remake", "episode", "intermission"], platforms: ["PS5"], ids: ["NPWR22029_00"] },
  { match: ["klonoa", "2", "lunatea", "veil"], platforms: ["PS4", "PS5"], ids: ["NPWR25832_00"] },
  { match: ["klonoa", "door", "phantomile"], platforms: ["PS4", "PS5"], ids: ["NPWR25832_00"] },
];
const SEARCH_CACHE_TTL = 1000 * 60 * 60;
let titleLookupTimer = 0;
let newGameListTouched = false;
let selectMeasureContext = null;
let selectOverflowPopover = null;
let platformLogoOverlay = null;
let playingTrailerFrame = 0;
const searchCache = new Map();
const searchInflight = new Map();
let achievementRefreshPromise = null;
const platinumMetaCache = loadPlatinumMetaCache();
const initialSettings = loadLocalSettings();

function defaultViewModeForDevice() {
  return window.matchMedia?.("(max-width: 689px)")?.matches ? "list" : "grid";
}

function loadSharedViewMode() {
  const saved = localStorage.getItem(VIEW_MODE_KEY);
  return saved === "grid" || saved === "list" ? saved : defaultViewModeForDevice();
}

function saveSharedViewMode(mode) {
  localStorage.setItem(VIEW_MODE_KEY, mode === "list" ? "list" : "grid");
}

function syncSharedViewModeFromStorage() {
  const next = loadSharedViewMode();
  if (next === state.viewMode) return;
  state.viewMode = next;
  state.completedVisiblePages = 1;
  render();
}

let settingsDirty = false;
let settingsSnapshot = null;
let settingsExitDestination = "";
let gameEditorDirty = false;
let newGameEditorContentBaseline = "";

const state = {
  games: [],
  psnActivity: { achievements: [], games: [], platinums: [], sourceUrl: "" },
  steamActivity: { achievements: [], games: [], completed: [], totalEarned: 0, sourceUrl: "" },
  xboxActivity: { achievements: [], games: [], completed: [], totalEarned: 0, sourceUrl: "" },
  achievementNoticeKey: "",
  integrationStatus: null,
  steamOwnedAppIds: null,
  cardTrophies: {},
  cardPlaytime: {},
  platinumCoverCache: loadPlatinumCoverCache(),
  settings: initialSettings,
  filters: { query: "", platform: "all", tag: "all", region: "all", condition: "all", sort: mainSortForDefault(initialSettings.defaultOrder), direction: ["added", "value", "rating"].includes(mainSortForDefault(initialSettings.defaultOrder)) ? "desc" : "asc", preordered: false, lent: false },
  sortTouched: false,
  viewMode: loadSharedViewMode(),
  editingId: "",
  addDestination: "gamelist",
  finishSetupId: "",
  finishTimeGameId: "",
  pendingDescription: "",
  canEdit: sessionStorage.getItem(SESSION_KEY) === "true",
  draggingId: "",
  mobileSection: "backlog",
  mobileSwipeStart: null,
  completedYear: "all",
  completedYearSelected: false,
  completedStreamMode: streamFilterPriorityForSettings(initialSettings),
  completedVisiblePages: 1,
  gotyYear: String(new Date().getFullYear()),
  gotyPickerOrder: gotyOrderForDefault(initialSettings.defaultOrder),
  gotyPromptShown: false,
  gotyDockDismissed: localStorage.getItem(GOTY_DOCK_DISMISSED_KEY) === "true",
  historyYear: String(new Date().getFullYear()),
  platinumYear: "all",
  platinumPlatform: "all",
  platinumSort: listSortForDefault(initialSettings.defaultOrder),
  platinumDirection: "desc",
  platinumViewMode: localStorage.getItem(PLATINUM_VIEW_MODE_KEY) === "list" ? "list" : "grid",
  releaseCalendarOffset: 0,
  finishedStatsStreamMode: "all",
  statsSource: "gamelist",
  topGamesCarouselMode: "time",
  detailTrophyRequest: "",
  detailReturnToHistory: false,
  detailGameId: "",
  detailTrophiesData: [],
  detailTrophyProvider: "psn",
  detailTrophySort: "order",
  detailTrophyDirection: "asc",
  playingTrailerObserver: null,
  playingTrailerVisibility: new Map(),
  activeTrailerCard: null,
  playingHeightFrame: 0,
  paintRefreshFrame: 0,
  renderSettleFrame: 0,
  renderSettleTimer: 0,
  renderSettleObserver: null,
};

const el = {
  brandLink: document.querySelector(".brand"),
  brandVersion: document.querySelector("#brandVersion"),
  playingSection: document.querySelector("#playingSection"),
  playingCurrent: document.querySelector("#playingSection .playing-current"),
  playingTitle: document.querySelector("#playingTitle"),
  playingCount: document.querySelector("#playingCount"),
  playingList: document.querySelector(".playing-list"),
  playingFinished: document.querySelector("#playingFinished"),
  playingFinishedList: document.querySelector(".playing-finished-list"),
  playingStreamToggleButton: document.querySelector("#playingStreamToggleButton"),
  playingPrevButton: document.querySelector("#playingPrevButton"),
  playingNextButton: document.querySelector("#playingNextButton"),
  gotySection: document.querySelector("#gotySection"),
  gotyTitle: document.querySelector("#gotyTitle"),
  gotyYearSelect: document.querySelector("#gotyYearSelect"),
  gotyYearCount: document.querySelector("#gotyYearCount"),
  gotySaveButton: document.querySelector("#gotySaveButton"),
  gotyEditButton: document.querySelector("#gotyEditButton"),
  gotyResetButton: document.querySelector("#gotyResetButton"),
  gotyGrid: document.querySelector("#gotyGrid"),
  achievementSection: document.querySelector("#achievementSection"),
  calendarSection: document.querySelector(".calendar-section"),
  highlightsSection: document.querySelector(".highlights-section"),
  achievementPanel: document.querySelector("#achievementPanel"),
  stats: document.querySelector("#stats"),
  loginButton: document.querySelector("#loginButton"),
  addButton: document.querySelector("#addButton"),
  searchButton: document.querySelector("#searchButton"),
  syncButton: document.querySelector("#syncButton"),
  settingsButton: document.querySelector("#settingsButton"),
  fetchDataButton: document.querySelector("#fetchDataButton"),
  fetchPricesButton: document.querySelector("#fetchPricesButton"),
  searchInput: document.querySelector("#searchInput"),
  platformFilter: document.querySelector("#platformFilter"),
  tagFilter: document.querySelector("#tagFilter"),
  sortFilter: document.querySelector("#sortFilter"),
  sortDirectionButton: document.querySelector("#sortDirectionButton"),
  viewToggleButton: document.querySelector("#viewToggleButton"),
  preorderedFilter: document.querySelector("#preorderedFilter"),
  lentFilter: document.querySelector("#lentFilter"),
  completedCount: document.querySelector("#completedCount"),
  completedYearControl: document.querySelector("#completedYearControl"),
  completedYearFilter: document.querySelector("#completedYearFilter"),
  completedStreamToggleButton: document.querySelector("#completedStreamToggleButton"),
  completedStatsButton: document.querySelector("#completedStatsButton"),
  completedMoreButton: document.querySelector("#completedMoreButton"),
  footerDataUpdate: document.querySelector("#footerDataUpdate"),
  footerVersion: document.querySelector("#footerVersion"),
  scrollTopButton: document.querySelector("#scrollTopButton"),
  floatingEditActions: document.querySelector("#floatingEditActions"),
  floatingAddButton: document.querySelector("#floatingAddButton"),
  floatingSearchButton: document.querySelector("#floatingSearchButton"),
  mobileActionDock: document.querySelector("#mobileActionDock"),
  mobileDockAdd: document.querySelector("#mobileDockAdd"),
  mobileDockEdit: document.querySelector("#mobileDockEdit"),
  mobileDockUp: document.querySelector("#mobileDockUp"),
  mobileDockSearch: document.querySelector("#mobileDockSearch"),
  mobileDockStats: document.querySelector("#mobileDockStats"),
  mobileDockGoty: document.querySelector("#mobileDockGoty"),
  mobileDockSettings: document.querySelector("#mobileDockSettings"),

  mobileTabs: document.querySelectorAll("[data-mobile-section]"),
  board: document.querySelector(".board"),
  detailDialog: document.querySelector("#detailDialog"),
  detailCloseButton: document.querySelector("#detailCloseButton"),
  detailEditButton: document.querySelector("#detailEditButton"),
  historyDialog: document.querySelector("#historyDialog"),
  historyCloseButton: document.querySelector("#historyCloseButton"),
  historyYearTabs: document.querySelector("#historyYearTabs"),
  historyList: document.querySelector("#historyList"),
  gotyDialog: document.querySelector("#gotyDialog"),
  gotyForm: document.querySelector("#gotyForm"),
  gotyDialogTitle: document.querySelector("#gotyDialogTitle"),
  gotyCloseButton: document.querySelector("#gotyCloseButton"),
  gotyPickerOrder: document.querySelector("#gotyPickerOrder"),
  gotyPickerGrid: document.querySelector("#gotyPickerGrid"),
  gotyStatsPreviewDialog: document.querySelector("#gotyStatsPreviewDialog"),
  gotyStatsPreviewContinueButton: document.querySelector("#gotyStatsPreviewContinueButton"),
  gotyStatsPreviewBrow: document.querySelector("#gotyStatsPreviewBrow"),
  gotyStatsPreviewTitle: document.querySelector("#gotyStatsPreviewTitle"),
  gotyStatsPreviewBody: document.querySelector("#gotyStatsPreviewBody"),
  platinumDialog: document.querySelector("#platinumDialog"),
  finishedStatsDialog: document.querySelector("#finishedStatsDialog"),
  finishedStatsCloseButton: document.querySelector("#finishedStatsCloseButton"),
  finishedStatsBrow: document.querySelector("#finishedStatsBrow"),
  finishedStatsTitle: document.querySelector("#finishedStatsTitle"),
  finishedStatsYearPicker: document.querySelector("#finishedStatsYearPicker"),
  finishedStatsYearSelect: document.querySelector("#finishedStatsYearSelect"),
  finishedStatsBody: document.querySelector("#finishedStatsBody"),
  platinumCloseButton: document.querySelector("#platinumCloseButton"),
  platinumTitle: document.querySelector("#platinumTitle"),
  platinumCount: document.querySelector("#platinumCount"),
  platinumSortSelect: document.querySelector("#platinumSortSelect"),
  platinumSortDirection: document.querySelector("#platinumSortDirection"),
  platinumViewToggleButton: document.querySelector("#platinumViewToggleButton"),
  platinumYearTabs: document.querySelector("#platinumYearTabs"),
  platinumYearSelect: document.querySelector("#platinumYearSelect"),
  platinumPlatformSelect: document.querySelector("#platinumPlatformSelect"),
  platinumList: document.querySelector("#platinumList"),
  releaseCalendar: document.querySelector("#releaseCalendar"),
  releaseDialog: document.querySelector("#releaseDialog"),
  releaseCloseButton: document.querySelector("#releaseCloseButton"),
  releaseDialogTitle: document.querySelector("#releaseDialogTitle"),
  releaseDialogList: document.querySelector("#releaseDialogList"),
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  settingsCloseButton: document.querySelector("#settingsCloseButton"),
  authDialog: document.querySelector("#authDialog"),
  authForm: document.querySelector("#authForm"),
  authCloseButton: document.querySelector("#authCloseButton"),
  authCancelButton: document.querySelector("#authCancelButton"),
  authPasswordInput: document.querySelector("#authPasswordInput"),
  authError: document.querySelector("#authError"),
  updatesDialog: document.querySelector("#updatesDialog"),
  updatesCloseButton: document.querySelector("#updatesCloseButton"),
  finishTimeDialog: document.querySelector("#finishTimeDialog"),
  finishTimeForm: document.querySelector("#finishTimeForm"),
  finishTimeInput: document.querySelector("#finishTimeInput"),
  finishTimeRefreshButton: document.querySelector("#finishTimeRefreshButton"),
  editorPlaytimeRefreshButton: document.querySelector("#editorPlaytimeRefreshButton"),
  finishPlatinumInput: document.querySelector("#finishPlatinumInput"),
  finishCoopInput: document.querySelector("#finishCoopInput"),
  finishMultiplayerInput: document.querySelector("#finishMultiplayerInput"),
  finishRatingGrid: document.querySelector("#finishRatingGrid"),
  finishTimeError: document.querySelector("#finishTimeError"),
  finishTimeCloseButton: document.querySelector("#finishTimeCloseButton"),
  finishTimeSkipButton: document.querySelector("#finishTimeSkipButton"),
  platformFieldIcon: document.querySelector(".platform-field-icon"),
  preorderStoreFieldIcon: document.querySelector(".preorder-store-field-icon"),
  preorderCheck: document.querySelector("#gamePreorderCheck"),
  preorderStoreField: document.querySelector("#gamePreorderStoreField"),
  preferredStoreFieldIcon: document.querySelector(".preferred-store-field-icon"),
  settingsLayoutList: document.querySelector("#settingsLayoutList"),
  settingsPreferencesBeforeCurrency: document.querySelector("#settingsPreferencesBeforeCurrency"),
  settingsPreferencesAfterLanguage: document.querySelector("#settingsPreferencesAfterLanguage"),
  settingsPsnUser: document.querySelector("#settingsPsnUser"),
  settingsIgdbIntro: document.querySelector("#settingsIgdbIntro"),
  settingsIgdbSteps: document.querySelector("#settingsIgdbSteps"),
  settingsIgdbStatus: document.querySelector("#settingsIgdbStatus"),
  settingsIgdbApiStatus: document.querySelector("#settingsIgdbApiStatus"),
  settingsIgdbOpen: document.querySelector("#settingsIgdbOpen"),
  settingsIgdbCredentialSetup: document.querySelector("#settingsIgdbCredentialSetup"),
  settingsIgdbClientId: document.querySelector("#settingsIgdbClientId"),
  settingsIgdbClientSecret: document.querySelector("#settingsIgdbClientSecret"),
  settingsIgdbConnect: document.querySelector("#settingsIgdbConnect"),
  settingsIgdbDisconnect: document.querySelector("#settingsIgdbDisconnect"),
  settingsMicrosoftUser: document.querySelector("#settingsMicrosoftUser"),
  settingsSteamUser: document.querySelector("#settingsSteamUser"),
  settingsSteamStatus: document.querySelector("#settingsSteamStatus"),
  settingsSteamApiStatus: document.querySelector("#settingsSteamApiStatus"),
  settingsSteamApiIntro: document.querySelector("#settingsSteamApiIntro"),
  settingsSteamApiSetup: document.querySelector("#settingsSteamApiSetup"),
  settingsSteamApiKey: document.querySelector("#settingsSteamApiKey"),
  settingsSteamConnect: document.querySelector("#settingsSteamConnect"),
  settingsSteamDisconnect: document.querySelector("#settingsSteamDisconnect"),
  settingsXboxStatus: document.querySelector("#settingsXboxStatus"),
  settingsXboxApiStatus: document.querySelector("#settingsXboxApiStatus"),
  settingsXboxIntro: document.querySelector("#settingsXboxIntro"),
  settingsXboxApiSetup: document.querySelector("#settingsXboxApiSetup"),
  settingsXboxApiOpen: document.querySelector("#settingsXboxApiOpen"),
  settingsXboxApiEntry: document.querySelector("#settingsXboxApiEntry"),
  settingsXboxApiKey: document.querySelector("#settingsXboxApiKey"),
  settingsXboxDisconnect: document.querySelector("#settingsXboxDisconnect"),
  settingsPsnStatus: document.querySelector("#settingsPsnStatus"),
  settingsPsnConnect: document.querySelector("#settingsPsnConnect"),
  settingsPsnDisconnect: document.querySelector("#settingsPsnDisconnect"),
  settingsPsnIntro: document.querySelector("#settingsPsnIntro"),
  settingsPsnCallback: document.querySelector("#settingsPsnCallback"),
  settingsPsnNpsso: document.querySelector("#settingsPsnNpsso"),
  settingsPsnTokenPage: document.querySelector("#settingsPsnTokenPage"),
  settingsPsnPasteInfo: document.querySelector("#settingsPsnPasteInfo"),
  settingsPsnConfirmInfo: document.querySelector("#settingsPsnConfirmInfo"),
  settingsPsnTokenLabel: document.querySelector("#settingsPsnTokenLabel"),
  settingsPsnUserLabel: document.querySelector("#settingsPsnUserLabel"),
  settingsPsnConfirm: document.querySelector("#settingsPsnConfirm"),
  settingsNintendoStatus: document.querySelector("#settingsNintendoStatus"),
  settingsNintendoConnect: document.querySelector("#settingsNintendoConnect"),
  settingsNintendoDisconnect: document.querySelector("#settingsNintendoDisconnect"),
  settingsNintendoCallback: document.querySelector("#settingsNintendoCallback"),
  settingsNintendoIntro: document.querySelector("#settingsNintendoIntro"),
  settingsNintendoCallbackUrl: document.querySelector("#settingsNintendoCallbackUrl"),
  settingsTwitchUser: document.querySelector("#settingsTwitchUser"),
  settingsCurrency: document.querySelector("#settingsCurrency"),
  settingsRegion: document.querySelector("#settingsRegion"),
  settingsLanguage: document.querySelector("#settingsLanguage"),
  settingsStores: document.querySelector("#settingsStores"),
  settingsThemeEditor: document.querySelector("#settingsThemeEditor"),
  settingsDefaultOwner: document.querySelector("#settingsDefaultOwner"),
  settingsDevFeatures: document.querySelector("#settingsDevFeatures"),
  settingsDevPanelFeatures: document.querySelector("#settingsDevPanelFeatures"),
  settingsDevHome: document.querySelector("#settingsDevHome"),
  detailTitle: document.querySelector("#detailTitle"),
  detailStudio: document.querySelector("#detailStudio"),
  detailMeta: document.querySelector("#detailMeta"),
  detailDates: document.querySelector("#detailDates"),
  detailChips: document.querySelector("#detailChips"),
  detailStoreLinks: document.querySelector("#detailStoreLinks"),
  detailDescription: document.querySelector("#detailDescription"),
  detailPrices: document.querySelector("#detailPrices"),
  detailGuides: document.querySelector("#detailGuides"),
  detailGuideLinks: document.querySelector("#detailGuideLinks"),
  detailRating: document.querySelector("#detailRating"),
  detailRatingTitle: document.querySelector("#detailRatingTitle"),
  detailRatingScore: document.querySelector("#detailRatingScore"),
  detailRatingGrid: document.querySelector("#detailRatingGrid"),
  detailTrophies: document.querySelector("#detailTrophies"),
  detailTrophyTitle: document.querySelector("#detailTrophyTitle"),
  detailTrophyCount: document.querySelector("#detailTrophyCount"),
  detailTrophyPercent: document.querySelector("#detailTrophyPercent"),
  detailTrophySort: document.querySelector("#detailTrophySort"),
  detailTrophyDirection: document.querySelector("#detailTrophyDirection"),
  detailTrophyScroller: document.querySelector("#detailTrophyScroller"),
  detailTrophyList: document.querySelector("#detailTrophyList"),
  detailCover: document.querySelector(".detail-cover img"),
  dialog: document.querySelector("#gameDialog"),
  gameAddTargetPicker: document.querySelector("#gameAddTargetPicker"),
  gameAddDestinationPicker: document.querySelector("#gameAddDestinationPicker"),
  form: document.querySelector("#gameForm"),
  dialogTitle: document.querySelector("#dialogTitle"),
  gameDialogSaveButton: document.querySelector("#gameDialogSaveButton"),
  gameDialogBottomSaveButton: document.querySelector("#gameDialogBottomSaveButton"),
  lookupInput: document.querySelector("#lookupInput"),
  lookupButton: document.querySelector("#lookupButton"),
  lookupResults: document.querySelector("#lookupResults"),
  deleteButton: document.querySelector("#deleteButton"),
  closeDialogButton: document.querySelector("#closeDialogButton"),
  pricesButton: document.querySelector("#pricesButton"),
  coverUpload: document.querySelector("#coverUpload"),
  template: document.querySelector("#cardTemplate"),
  fields: {
    id: document.querySelector("#gameId"),
    title: document.querySelector("#titleInput"),
    platform: document.querySelector("#platformInput"),
    dlc: document.querySelector("#dlcInput"),
    psPlus: document.querySelector("#psPlusInput"), gamesWithGold: document.querySelector("#gamesWithGoldInput"),
    section: document.querySelector("#sectionInput"),
    releaseDate: document.querySelector("#releaseDateInput"),
    releaseText: document.querySelector("#releaseTextInput"),
    length: document.querySelector("#lengthInput"),
    startedAt: document.querySelector("#startedAtInput"),
    completedAt: document.querySelector("#completedAtInput"),
    finishHours: document.querySelector("#finishHoursInput"),
    replayCount: document.querySelector("#replayCountInput"),
    platinum: document.querySelector("#platinumInput"),
    preorderStore: document.querySelector("#preorderStoreInput"),
    preferredStore: document.querySelector("#preferredStoreInput"),
    owners: document.querySelector("#ownersInput"),
    statuses: document.querySelector("#statusesInput"),
    digital: document.querySelector("#digitalInput"),
    emulator: document.querySelector("#emulatorInput"),
    coop: document.querySelector("#coopInput"),
    multiplayer: document.querySelector("#multiplayerInput"),
    stream: document.querySelector("#streamInput"),
    playing: document.querySelector("#playingInput"),
    genres: document.querySelector("#genresInput"),
    trophyName: document.querySelector("#trophyNameInput"),
    developer: document.querySelector("#developerInput"),
    publisher: document.querySelector("#publisherInput"),
    description: document.querySelector("#descriptionInput"),
    igdbUrl: document.querySelector("#igdbUrlInput"),
    hltbUrl: document.querySelector("#hltbUrlInput"),
    trailerUrl: document.querySelector("#trailerUrlInput"),
    playstationUrl: document.querySelector("#playstationUrlInput"),
    nintendoUrl: document.querySelector("#nintendoUrlInput"),
    xboxUrl: document.querySelector("#xboxUrlInput"),
    steamUrl: document.querySelector("#steamUrlInput"),
    cover: document.querySelector("#coverInput"),
    keyArt: document.querySelector("#keyArtInput"),
    notes: document.querySelector("#notesInput"),
  },
  playingRatingGrid: document.querySelector("#playingRatingGrid"),
};

renderRatingInputs(el.playingRatingGrid, "edit");
renderRatingInputs(el.finishRatingGrid, "finish");

const loginAnimation = createLoginAnimation();

init();

async function init() {
  if (await checkSiteVersion()) return;
  const authPromise = fetch("/api/auth", { cache: "no-store" }).then((response) => response.json()).catch(() => ({}));
  const initialTheme = await window.__initialThemeReady?.catch(() => "shabii");
  registerServiceWorker();
  syncDisplayMode();
  const authStatus = await authPromise;
  state.canEdit = Boolean(authStatus.ok);
  if (!state.canEdit) {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(`${SESSION_KEY}:password`);
  }
  document.body.classList.toggle("can-edit", state.canEdit);
  bindEvents();
  bindCardHoverSounds(document);
  initRenderSettling();
  warmUiIcons();
  bindTextureParallax();
  await loadData();
  void logConsoleInfo(initialTheme, authStatus);
  const cloudPromise = pullCloudData();
  void ensureCollectionWorkspace();
  await cloudPromise;
  const requestedList = new URLSearchParams(location.search).get("list");
  state.mobileSection = ["backlog", "shelf", "upcoming", "wanted"].includes(requestedList) ? requestedList : state.settings.defaultList || "backlog";
  defaultCollectionListApplied = true;
  const requestedSearch = new URLSearchParams(location.search).get("search");
  if (requestedSearch) {
    el.searchInput.value = requestedSearch;
    state.filters.query = normalizeSearchText(requestedSearch);
  }
  if (new URLSearchParams(location.search).get("tab") === "drive" && state.settings.shelfDigitalGames === true) collectionMedia = "digital";
  void ensureCollectionWorkspace();
  window.addEventListener("focus", () => {
    if (!collectionUI || document.hidden || document.querySelector("dialog[open]")) return;
    void Promise.all([refreshCollectionData(), pullCloudData()]).then(() => render()).catch(() => {});
  });

  if (await maybeRenderGameOfTheYearExportPreview()) return;
  render();
  loginAnimation.start(state.settings.disableLoginAnimation);
  document.documentElement.classList.remove("theme-booting");
  if (state.canEdit) {
    const warmEditor = () => warmSharedAddGame();
    for (const button of [el.addButton, el.floatingAddButton, el.mobileDockAdd]) {
      button?.addEventListener("pointerenter", warmEditor, { once: true });
      button?.addEventListener("focus", warmEditor, { once: true });
    }
  }
  void refreshPlayingCardPlaytime();
  void refreshPlayingKeyArt();
  window.setInterval(refreshPlayingCardPlaytime, 5 * 60 * 1000);
  const requestedParams = new URLSearchParams(location.search);
  const requestedEdit = requestedParams.get("edit");
  const requestedGame = requestedParams.get("game");
  const requestedStats = requestedParams.get("stats");
  const embeddedStats = requestedParams.get("embed") === "1";
  const achievementStats = requestedParams.get("statsSource") === "achievements";
  if (embeddedStats) document.documentElement.classList.add("stats-embed");
  if (requestedStats && !requestedEdit && !requestedGame) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("stats");
    if (!embeddedStats) window.history.replaceState({}, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    openFinishedStatsDialog(requestedStats === "all" ? "all" : requestedStats, { yearPicker: achievementStats });
    if (embeddedStats) el.finishedStatsDialog.addEventListener("close", () => window.parent.postMessage("gamelist-stats-close", window.location.origin), { once: true });
  }
  if (requestedEdit && state.games.some((game) => game.id === requestedEdit && !game.deletedAt)) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("edit");
    window.history.replaceState({}, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    await openEditor(requestedEdit);
  }
  else if (requestedGame && state.games.some((game) => game.id === requestedGame && !game.deletedAt)) openDetail(requestedGame);
  refreshAchievements();
  scheduleBackgroundRefreshes();
  maybeShowUpdatesPopup();
}

function createLoginAnimation() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const animated = new WeakSet();
  const running = new Set();
  let started = false;
  let enabled = false;
  const cancel = () => {
    running.forEach(animation => animation.cancel());
    running.clear();
  };
  reducedMotion.addEventListener("change", event => { if (event.matches) cancel(); });
  const refresh = () => {
    if (!started || !enabled || reducedMotion.matches) return;
    const components = [...document.querySelectorAll(
      ".topbar, main.shell > :not(.board):not(.playing-section):not(.mobile-section-tabs-anchor), .playing-current > .column-head, .playing-list > *, .playing-finished > .achievement-subtitle, .playing-finished-list > *, .board > .column, .board > #collectionLibrary, .board > .unified-new-head, .site-footer, .mobile-action-dock, .floating-edit-actions, .floating-search-button, .scroll-top-button"
    )].filter(element => !animated.has(element) && !element.hidden && element.getBoundingClientRect().height > 0);
    components.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    components.forEach((element, index) => {
      animated.add(element);
      const fromLeft = element.matches(".playing-list > *, .playing-finished-list > *");
      const animation = element.animate([
        { opacity: 0, translate: fromLeft ? "-36px 0" : "0 18px" },
        { opacity: 1, translate: "0 0" },
      ], {
        duration: fromLeft ? 620 : 520,
        delay: Math.min(index * 70, 490),
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
        fill: "backwards",
      });
      running.add(animation);
      const finish = () => { running.delete(animation); animation.cancel(); };
      animation.finished.then(finish, () => running.delete(animation));
    });
  };
  return {
    start(disabled) {
      if (started) return;
      started = true;
      enabled = disabled !== true;
      refresh();
    },
    setDisabled(disabled) {
      if (disabled !== true) return;
      enabled = false;
      cancel();
    },
  };
}

function isShabiiMainOwner() {
  return normalizeTag(state.settings.defaultOwner) === "shabii";
}

async function logConsoleInfo(theme = "shabii", authStatus = {}) {
  try {
    const response = await fetch("/api/secret-status", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const status = await response.json();
    state.integrationStatus = status;
    const repoCopies = authStatus.ok && isShabiiMainOwner() ? await fetchRepoCopies() : [];
    logPageVersion(status.CURRENT_REPO, repoCopies);
    logStatusLines(status, theme, authStatus.status || (authStatus.ok ? "LOGGED IN" : "NOT LOGGED IN"));
  } catch (error) {
    logPageVersion();
    console.warn("Could not check secret status", error);
  }
}

async function fetchRepoCopies() {
  try {
    const response = await fetch("/api/repo-copies", { cache: "no-store" });
    if (!response.ok) return [];
    const data = await response.json().catch(() => ({}));
    return Array.isArray(data.repos) ? data.repos : [];
  } catch {
    return [];
  }
}

function logStatusLines(status, theme = "shabii", editorStatus = "NOT LOGGED IN") {
  const headerStyle = "color:#67c5ab;font-weight:900;font-size:12px;line-height:1.35;";
  const labelStyle = "font-weight:700;";
  const apiStatus = (value) => Boolean(value) ? "online" : "offline";
  const igdbApiStatus = (value) => status.IGDB_CLIENT_ID && status.IGDB_CLIENT_SECRET ? apiStatus(value) : "no api set";
  const accountApiStatus = (value, username, apiSet) => {
    const label = !apiSet
      ? "no api set"
      : !username
        ? "no username"
        : Boolean(value)
          ? "online"
          : "offline";
    return label;
  };
  const secretStatus = (value) => Boolean(value) ? "true" : "false";
  const psnApiStatus = accountApiStatus(status.working?.PSN, state.settings.psnUser, status.PSN_NPSSO);
  const psnStatusDaysLeft = Number.isFinite(status.PSN_TOKEN_DAYS_LEFT) ? Math.max(0, status.PSN_TOKEN_DAYS_LEFT) : null;
  const psnTokenStatus = !status.PSN_NPSSO ? "" : Number.isFinite(psnStatusDaysLeft) ? psnStatusDaysLeft === 0 ? "refresh needed today" : `refresh in ${psnStatusDaysLeft} ${psnStatusDaysLeft === 1 ? "day" : "days"}` : "refresh date unavailable";
  const statusLines = [
    ...(theme !== "shabii" ? [["UPDATE", apiStatus(status.UPDATE)]] : []),
    ["EDITOR", String(editorStatus || "not logged in").toLowerCase()],
    ["GOTY", gotyAvailabilityStatus()],
    ["IGDB API", igdbApiStatus(status.working?.IGDB)],
    ["PRICECHARTING API", status.working?.PRICECHARTING_BLOCKED ? "blocked by PriceCharting" : apiStatus(status.working?.PRICECHARTING)],
    ["PSN API", [psnApiStatus, psnTokenStatus].filter(Boolean).join(", ")],
    ["OPENXBL API", accountApiStatus(status.working?.XBOX, state.settings.microsoftUser, status.OPENXBL_API_KEY)],
    ["STEAM API", accountApiStatus(status.working?.STEAM, state.settings.steamUser, status.STEAM_API_KEY)],
  ];
  const secretLines = [
    ["IGDB_CLIENT_ID", secretStatus(status.IGDB_CLIENT_ID)],
    ["IGDB_CLIENT_SECRET", secretStatus(status.IGDB_CLIENT_SECRET)],
    ["PSN_NPSSO", secretStatus(status.PSN_NPSSO)],
    ["OpenXBL API key", secretStatus(status.OPENXBL_API_KEY)],
    ["STEAM_API_KEY", secretStatus(status.STEAM_API_KEY)],
    ["GOOGLE_PRIVATE_KEY", secretStatus(status.GOOGLE_PRIVATE_KEY)],
    ["PRICECHARTING_TOKEN", secretStatus(status.PRICECHARTING_TOKEN)],
  ];
  logConsoleBlock("STATUS:", statusLines, { headerStyle, labelStyle });
  logConsoleBlock("SECRETS:", secretLines, { headerStyle, labelStyle });
}

function logConsoleBlock(title, rows, styles) {
  const message = [`%c${title}`];
  const args = [styles.headerStyle];
  rows.forEach(([label, value]) => {
    message.push(`\n%c${label}:%c ${value}`);
    args.push(styles.labelStyle, consoleValueStyle(value));
  });
  console.log(message.join(""), ...args);
}

function consoleValueStyle(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (["offline", "false"].includes(normalized) || normalized.startsWith("available in ")) return "color:#8b0000;font-weight:900;";
  if (["online", "true", "logged in"].includes(normalized) || normalized.startsWith("available") || normalized.startsWith("online,")) return "color:#38d878;font-weight:900;";
  return "color:#ff9f1a;font-weight:900;";
}

function bindTextureParallax() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let frame = 0;
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const x = ((event.clientX / window.innerWidth) - 0.5) * -14;
      const y = ((event.clientY / window.innerHeight) - 0.5) * -14;
      const backdropX = ((event.clientX / window.innerWidth) - 0.5) * -26;
      const backdropY = ((event.clientY / window.innerHeight) - 0.5) * -26;
      document.documentElement.style.setProperty("--grid-x", `${x.toFixed(2)}px`);
      document.documentElement.style.setProperty("--grid-y", `${y.toFixed(2)}px`);
      document.documentElement.style.setProperty("--backdrop-x", `${backdropX.toFixed(2)}px`);
      document.documentElement.style.setProperty("--backdrop-y", `${backdropY.toFixed(2)}px`);
    });
  }, { passive: true });
}

function quickAddGame() {
  openEditor();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/service-worker.js").catch(() => {
    // Asset caching is optional; the app still works without it.
  });
}

async function checkSiteVersion() {
  try {
    await clearSiteCachesForNewHour();
    const response = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return false;
    const remote = await response.json();
    applySiteVersion(remote);
    const remoteVersion = siteVersion.version;
    if (!remoteVersion) return false;
    const current = localStorage.getItem(VERSION_STORAGE_KEY);
    if (!current) {
      localStorage.setItem(VERSION_STORAGE_KEY, remoteVersion);
      return false;
    }
    if (current === remoteVersion) {
      localStorage.setItem(VERSION_STORAGE_KEY, remoteVersion);
      return false;
    }
    if (!forceCacheOnLoadEnabled()) return false;
    await clearSiteCaches();
    localStorage.setItem(VERSION_STORAGE_KEY, remoteVersion);
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

async function clearSiteCachesForNewHour() {
  const currentHour = currentCacheHour();
  const previousHour = localStorage.getItem(CACHE_HOUR_STORAGE_KEY);
  if (!previousHour) {
    localStorage.setItem(CACHE_HOUR_STORAGE_KEY, currentHour);
    return;
  }
  if (previousHour === currentHour) return;
  await clearSiteCaches();
  localStorage.setItem(CACHE_HOUR_STORAGE_KEY, currentHour);
}

function currentCacheHour() {
  return new Date().toISOString().slice(0, 13);
}

function forceCacheOnLoadEnabled() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")?.forceCacheOnLoad === true;
  } catch {
    return false;
  }
}

function applySiteVersion(value = {}) {
  siteVersion.version = String(value.version || "").trim();
  siteVersion.updatedAt = String(value.updatedAt || "").trim();
  siteVersion.notificationVersion = Math.max(0, Math.floor(Number(value.notificationVersion) || 0));
}

async function maybeShowUpdatesPopup() {
  if (!state.canEdit || !siteVersion.notificationVersion) return;
  const previousVersion = localStorage.getItem(UPDATES_NOTIFICATION_STORAGE_KEY);
  if (previousVersion === String(siteVersion.notificationVersion)) return;
  if (!el.updatesDialog) await loadUpdatesPopup();
  if (!state.canEdit || !el.updatesDialog || el.updatesDialog.open) return;
  el.updatesDialog.showModal();
  el.updatesDialog.focus({ preventScroll: true });
  syncScrollLock();
}

async function loadUpdatesPopup() {
  if (!updatesPopupLoadPromise) {
    updatesPopupLoadPromise = fetch("/updates-popup.html", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`Update popup unavailable (${response.status})`);
        return response.text();
      })
      .then((markup) => {
        document.body.insertAdjacentHTML("beforeend", markup);
        el.updatesDialog = document.querySelector("#updatesDialog");
        el.updatesCloseButton = document.querySelector("#updatesCloseButton");
        el.updatesCloseButton?.addEventListener("click", () => el.updatesDialog.close("acknowledged"));
        el.updatesDialog?.addEventListener("close", () => {
          if (state.canEdit && siteVersion.notificationVersion > 0) {
            localStorage.setItem(UPDATES_NOTIFICATION_STORAGE_KEY, String(siteVersion.notificationVersion));
          }
          syncScrollLock();
        });
      })
      .catch((error) => {
        updatesPopupLoadPromise = null;
        console.warn("[updates] Could not load update popup", error);
      });
  }
  await updatesPopupLoadPromise;
}

function logPageVersion(currentRepo = "", repoCopies = []) {
  const originalRepo = "https://github.com/ShabiiEXE/Gamelist";
  const currentRepoLine = repoUrlsMatch(currentRepo, originalRepo) ? "" : `\n%c  repo: ${currentRepo}`;
  const repoEntries = repoCopies.map(repoConsoleEntry);
  const repoStyles = repoEntries.flatMap((entry) => entry.styles);
  const reposLine = repoEntries.length ? `\n%c  repos (${repoEntries.length}):\n${repoEntries.map((entry) => entry.text).join("\n")}` : "";
  const logoStyle = "color:#ff0039;font-weight:900;font-size:8px;line-height:1;";
  const versionStyle = "color:#ff0039;font-weight:900;font-size:12px;line-height:1.35;";
  const originalRepoStyle = "color:#67c5ab;font-weight:900;font-size:12px;line-height:1.35;";
  const reposHeaderStyle = "color:#67c5ab;font-weight:900;font-size:12px;line-height:1.35;";
  const currentRepoStyle = "color:#67c5ab;font-weight:900;line-height:1.35;";
  const optionalStyles = [
    ...(repoEntries.length ? [reposHeaderStyle] : []),
    ...repoStyles,
    ...(currentRepoLine ? [currentRepoStyle] : []),
  ];
  console.log(String.raw`%c
    {{{{{{{{{{{     {{{{{{{{{{{{{{{{{{{{
   {{{{{{{{{{{       {{{{{{{{{{{{{{{{{{ 
  {{{{{{{{{{{          {{{{{{{{{{{{{{   
 {{{{{{{{{{{            {{{{{{{{{{{{   
{{{{{{{{{{{              {{{{{{{{{{     
           {{{{{{{{{{                   
            {{{{{{{{{{                 
             {{{{{{{{{{                 
              {{{{{{{{{{               
     {{{{{{{{{{{{{{{{{{{{{{{{{{{{{{     
   {{{{{{{{{{{  {{{{{{{{{{{{{{{{{{      
   {{{{{{{{{{    {{{{{{{{{{{{{{{{       
 {{{{{{{{{{{      {{{{{{{{{{{{{{        
{{{{{{{{{{{        {{{{{{{{{{{{         
%c
  ${consoleVersionLabel()}
%c  original repo: ${originalRepo}${reposLine}${currentRepoLine}
`, logoStyle, versionStyle, originalRepoStyle, ...optionalStyles);
}

function repoConsoleEntry(repo = {}, index = 0) {
  const url = String(repo.url || "").trim();
  const siteUrl = String(repo.siteUrl || "").trim();
  const color = index % 2 ? "#9aa3b2" : "#ffffff";
  const weight = index % 2 ? "400" : "900";
  const style = `color:${color};font-weight:${weight};line-height:1.35;`;
  const emptyStyle = "color:#ffffff;font-weight:900;line-height:1.35;";
  if (!siteUrl) {
    return {
      text: `%c  -site: %c---%c\n   repo: ${url || "-"}`,
      styles: [style, emptyStyle, style],
    };
  }
  return {
    text: `%c  -site: ${siteUrl}\n   repo: ${url || "-"}`,
    styles: [style],
  };
}

function repoUrlsMatch(left, right) {
  const normalize = (value) => String(value || "").trim().toLowerCase().replace(/\.git$/, "").replace(/\/$/, "");
  return !normalize(left) || normalize(left) === normalize(right);
}

function consoleVersionLabel() {
  return siteVersion.version
    ? `${siteVersion.version}.${formatFooterShortDate(siteVersion.updatedAt) || "--.--"}`
    : "unknown";
}

async function clearSiteCaches() {
  if ("caches" in window) {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("gamelist-cache-"))
      .map((key) => caches.delete(key)));
  }
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.update().catch(() => {})));
  }
}

async function clearSiteCachesAndReload() {
  await clearSiteCaches();
  localStorage.removeItem(ACHIEVEMENT_CACHE_KEY);
  if (siteVersion.version) localStorage.setItem(VERSION_STORAGE_KEY, siteVersion.version);
  window.location.reload();
}

function bindEvents() {
  initMobileBrandOverlay();
  initMobileSectionNavigation();
  bindModalTouchGuard();
  syncStyledSelect(el.detailTrophySort);
  const toolbar = document.querySelector(".toolbar");
  const sectionTabs = document.querySelector(".mobile-section-tabs");
  const syncSectionTabsStickyOffset = () => {
    if (!toolbar || !sectionTabs) return;
    if (toolbar.hidden) {
      sectionTabs.style.removeProperty("--toolbar-sticky-height");
      return;
    }
    sectionTabs.style.setProperty("--toolbar-sticky-height", `${toolbar.getBoundingClientRect().height}px`);
  };
  syncSectionTabsStickyOffset();
  if (toolbar && sectionTabs && "ResizeObserver" in window) {
    new ResizeObserver(syncSectionTabsStickyOffset).observe(toolbar);
  }
  if (sectionTabs && el.board && "ResizeObserver" in window) {
    new ResizeObserver(() => requestAnimationFrame(syncSectionTabsVisibility)).observe(el.board);
  }
  requestAnimationFrame(syncSectionTabsVisibility);
  window.addEventListener("keydown", (event) => {
    if (window.innerWidth < 761 || typeof event.key !== "string" || event.key.toLowerCase() !== "f" || event.repeat || event.isComposing) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true'], [role='textbox'], dialog[open]")) return;
    event.preventDefault();
    scrollToSearchArea();
  });
  el.brandLink.addEventListener("click", (event) => {
    event.preventDefault();
    const twitchUrl = twitchChannelUrl(normalizeSettings(state.settings).twitchUser);
    if (twitchUrl) {
      window.open(twitchUrl, "_blank", "noopener,noreferrer");
      return;
    }
    scrollToGameList();
  });
  el.loginButton.addEventListener("click", () => state.canEdit ? toggleEditMode() : quickAddGame());
  document.querySelector("#settingsLogoutButton")?.addEventListener("click", () => {
    el.settingsDialog.close();
    toggleEditMode();
  });
  el.addButton.addEventListener("click", quickAddGame);
  el.floatingAddButton.addEventListener("click", quickAddGame);
  el.mobileDockAdd?.addEventListener("click", quickAddGame);
  el.mobileDockEdit?.addEventListener("click", quickAddGame);
  el.searchButton?.addEventListener("click", scrollToSearchArea);
  el.floatingSearchButton?.addEventListener("click", scrollToSearchArea);
  el.mobileDockSearch?.addEventListener("click", () => {
    el.mobileDockSearch.classList.add("is-active");
    scrollToSearchArea();
  });
  el.mobileActionDock?.addEventListener("click", (event) => {
    const action = event.target.closest(".mobile-dock-action");
    el.mobileDockAdd?.classList.remove("stats-just-closed");
    if (action && action !== el.mobileDockSearch) el.mobileDockSearch?.classList.remove("is-active");
  });
  document.addEventListener("pointerdown", (event) => {
    if (!el.mobileActionDock?.contains(event.target)) el.mobileDockSearch?.classList.remove("is-active");
  });
  document.querySelector("#floatingStatsButton")?.addEventListener("click", () => openStatsOrGameOfTheYear());
  el.mobileDockStats?.addEventListener("click", () => openStatsOrGameOfTheYear());
  el.mobileDockGoty?.addEventListener("click", () => openGameOfTheYearDialogWithAutofillLoading(currentGameOfTheYear(), { force: true, autoPick: true }));
  el.syncButton.addEventListener("click", syncNow);
  el.settingsButton?.addEventListener("click", openSettingsDialog);
  document.querySelector("#localSoundToggle")?.addEventListener("click", () => {
    setSessionSoundsEnabled(getSoundStatus().disabled);
    renderLocalSoundToggle();
  });
  el.mobileDockSettings?.addEventListener("click", openSettingsDialog);

  el.settingsDialog?.querySelectorAll("[data-settings-panel]").forEach((button) => {
    button.addEventListener("click", () => {
      const panel = button.dataset.settingsPanel;
      const home = document.querySelector("#settingsHome");
      if (home) home.hidden = true;
      const sectionTitle = button.querySelector(".settings-category-text strong")?.textContent.trim() || "Settings";
      document.querySelector("#settingsDialogEyebrow").textContent = tt("Settings");
      document.querySelector("#settingsDialogTitle").hidden = true;
      document.querySelector("#settingsDialogSectionTitle").textContent = sectionTitle;
      document.querySelector("#settingsDialogBackTitle").hidden = false;
      el.settingsDialog.querySelectorAll("[data-settings-window]").forEach((section) => {
        section.hidden = section.dataset.settingsWindow !== panel;
      });
      el.settingsDialog.classList.toggle("settings-data-active", panel === "data");
      el.settingsDialog.classList.add("has-settings-window");
      el.settingsDialog.querySelector(".settings-modal")?.scrollTo({ top: 0 });
    });
  });
  el.settingsDialog?.querySelectorAll("[data-settings-back]").forEach((button) => {
    button.addEventListener("click", () => requestSettingsExit("back"));
  });
  el.authCloseButton?.addEventListener("click", () => el.authDialog.close("cancel"));
  el.authCancelButton?.addEventListener("click", () => el.authDialog.close("cancel"));
  el.fetchDataButton?.addEventListener("click", refreshAllGameData);
  el.fetchPricesButton.addEventListener("click", refreshAllPrices);
  el.playingStreamToggleButton?.addEventListener("click", cycleCompletedStreamMode);
  el.playingPrevButton.addEventListener("click", () => slidePlaying(-1));
  el.playingNextButton.addEventListener("click", () => slidePlaying(1));
  el.playingList.addEventListener("scroll", () => {
    updatePlayingSliderControls();
    scheduleFocusedPlayingTrailerUpdate();
  }, { passive: true });
  el.playingList.addEventListener("twitch-preview-toggle", schedulePlayingCardHeightSync);
  el.playingFinishedList.addEventListener("scroll", updatePlayingFinishedEdges, { passive: true });
  bindLatestFinishedHeading();
  el.detailTrophyList.addEventListener("scroll", updateDetailTrophyEdges, { passive: true });
  el.platinumCloseButton.addEventListener("click", () => el.platinumDialog.close());
  el.platinumDialog.addEventListener("click", (event) => {
    if (event.target === el.platinumDialog) el.platinumDialog.close();
  });
  el.platinumDialog.addEventListener("close", syncScrollLock);
  el.finishedStatsCloseButton?.addEventListener("click", () => el.finishedStatsDialog.close());
  el.finishedStatsDialog?.addEventListener("click", (event) => {
    if (event.target === el.finishedStatsDialog) el.finishedStatsDialog.close();
  });
  let statsTouchStart = null;
  el.finishedStatsDialog?.addEventListener("touchstart", (event) => {
    if (!window.matchMedia("(max-width: 689px)").matches || event.touches.length !== 1) {
      statsTouchStart = null;
      return;
    }
    const touch = event.touches[0];
    statsTouchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  el.finishedStatsDialog?.addEventListener("touchend", (event) => {
    if (!statsTouchStart || !window.matchMedia("(max-width: 689px)").matches) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - statsTouchStart.x;
    const dy = touch.clientY - statsTouchStart.y;
    statsTouchStart = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    if (dx < 0 && state.statsSource === "gamelist") changeStatsSource("collection");
    else if (dx > 0 && state.statsSource === "collection") changeStatsSource("gamelist");
  }, { passive: true });
  el.finishedStatsDialog?.addEventListener("close", () => {
    el.finishedStatsDialog.classList.remove("has-mini-overlay");
    document.querySelector(".finished-stats-hover-float")?.remove();
    el.finishedStatsBody?.querySelector(".finished-stats-floating-source")?.classList.remove("finished-stats-floating-source");
    if (window.matchMedia("(max-width: 689px)").matches) el.mobileDockAdd?.classList.add("stats-just-closed");
    syncScrollLock();
  });
  window.addEventListener("scroll", () => {
    updateScrollTopButton();
    scheduleFocusedPlayingTrailerUpdate();
    syncSectionTabsVisibility();
  }, { passive: true });
  window.addEventListener("resize", () => {
    schedulePlayingCardHeightSync();
    requestAnimationFrame(updateAllRowTitleOverflow);
    scheduleFocusedPlayingTrailerUpdate();
    requestAnimationFrame(renderMobileTabs);
    requestAnimationFrame(() => updatePlayingCountText());
    requestAnimationFrame(renderCompletedStreamToggle);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseAllPlayingTrailers();
    else {
      scheduleFocusedPlayingTrailerUpdate();
      syncSharedEditorSession();
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key === "gamelist-editor-signal") syncSharedEditorSession();
    if (event.key === VIEW_MODE_KEY) syncSharedViewModeFromStorage();
  });
  document.addEventListener("pointerover", handleSelectOverflowTitle);
  document.addEventListener("focusin", handleSelectOverflowTitle);
  document.addEventListener("pointerout", handleSelectOverflowLeave);
  document.addEventListener("focusout", handleSelectOverflowLeave);
  document.addEventListener("click", toggleLivePlaytimePill, true);
  document.addEventListener("click", closePlatformLogoSelects);
  document.addEventListener("change", (event) => {
    if (event.target.matches?.("select")) updateSelectOverflowTitle(event.target);
  });
  window.addEventListener("scroll", hideSelectOverflowPopover, { passive: true });
  el.searchInput.addEventListener("input", (event) => {
    state.filters.query = normalizeSearchText(event.target.value);
    state.completedVisiblePages = 1;
    scheduleSearchRender();
  });
  el.platformFilter.addEventListener("change", (event) => {
    state.filters.platform = event.target.value;
    state.completedVisiblePages = 1;
    renderFilteredWorkspace();
  });
  el.tagFilter.addEventListener("change", (event) => {
    state.filters.tag = event.target.value;
    state.completedVisiblePages = 1;
    renderFilteredWorkspace();
  });
  document.querySelector("#collectionRegionFilter").addEventListener("change", event => { state.filters.region = event.target.value; renderFilteredWorkspace(); });
  document.querySelector("#collectionConditionFilter").addEventListener("change", event => { state.filters.condition = event.target.value; renderFilteredWorkspace(); });
  el.sortFilter.addEventListener("change", (event) => {
    state.sortTouched = true;
    state.filters.sort = event.target.value;
    if (["added", "value", "rating"].includes(state.filters.sort)) state.filters.direction = "desc";
    state.completedVisiblePages = 1;
    render();
  });
  el.sortDirectionButton.addEventListener("click", () => {
    state.sortTouched = true;
    state.filters.direction = state.filters.direction === "asc" ? "desc" : "asc";
    state.completedVisiblePages = 1;
    render();
  });
  el.viewToggleButton.addEventListener("click", () => {
    state.viewMode = state.viewMode === "grid" ? "list" : "grid";
    saveSharedViewMode(state.viewMode);
    render();
  });
  el.platinumViewToggleButton?.addEventListener("click", () => {
    state.platinumViewMode = state.platinumViewMode === "grid" ? "list" : "grid";
    localStorage.setItem(PLATINUM_VIEW_MODE_KEY, state.platinumViewMode);
    renderPlatinumDialog();
  });
  el.preorderedFilter.addEventListener("change", (event) => {
    state.filters.preordered = event.target.checked;
    state.completedVisiblePages = 1;
    render();
  });
  el.lentFilter.addEventListener("change", (event) => {
    state.filters.lent = event.target.checked;
    state.completedVisiblePages = 1;
    render();
  });
  el.completedYearFilter?.addEventListener("change", handleCompletedYearChange);
  el.completedStreamToggleButton?.addEventListener("click", cycleCompletedStreamMode);
  el.completedStatsButton?.addEventListener("click", () => openFinishedStatsDialog(state.completedYearSelected ? state.completedYear : undefined, { streamMode: state.completedStreamMode }));
  document.querySelector("#statsSourceSlider").addEventListener("click", event => {
    const button = event.target.closest("[data-stats-source-tab]");
    if (!button) return;
    changeStatsSource(button.dataset.statsSourceTab);
  });
  el.finishedStatsYearSelect?.addEventListener("change", () => {
    renderFinishedStatsDialog(el.finishedStatsYearSelect.value || "all");
  });
  el.completedMoreButton?.addEventListener("click", () => {
    state.completedVisiblePages += 1;
    renderCompleted();
  });
  el.gotyYearSelect?.addEventListener("change", () => {
    state.gotyYear = el.gotyYearSelect.value || currentGameOfTheYear();
    renderGameOfTheYear();
  });
  el.gotyEditButton?.addEventListener("click", () => openGameOfTheYearDialog(currentGameOfTheYear(), { force: true }));
  el.gotySaveButton?.addEventListener("click", downloadGameOfTheYearImage);
  el.gotyResetButton?.addEventListener("click", resetGameOfTheYearFromForm);
  el.gotyPickerOrder?.addEventListener("change", () => {
    state.gotyPickerOrder = normalizeGameOfTheYearPickerOrder(el.gotyPickerOrder.value || gotyOrderForDefault(state.settings.defaultOrder));
    const year = el.gotyForm.dataset.gotyYear || currentGameOfTheYear();
    renderGameOfTheYearPicker(sortedGameOfTheYearChoices(gameOfTheYearCandidateGames(year)), currentGameOfTheYearDraftPicks());
  });
  el.gotyCloseButton?.addEventListener("click", () => el.gotyDialog.close());
  el.gotyDialog?.addEventListener("click", (event) => {
    if (event.target === el.gotyDialog) el.gotyDialog.close();
  });
  el.gotyDialog?.addEventListener("close", () => {
    el.mobileDockGoty?.classList.remove("is-active");
    state.gotyDockDismissed = true;
    localStorage.setItem(GOTY_DOCK_DISMISSED_KEY, "true");
    syncMobileDockGoty();
    syncScrollLock();
  });
  el.gotyForm?.addEventListener("submit", saveGameOfTheYearFromForm);
  el.gotyStatsPreviewDialog?.addEventListener("click", (event) => {
    if (event.target === el.gotyStatsPreviewDialog) el.gotyStatsPreviewDialog.close();
  });
  el.gotyStatsPreviewDialog?.addEventListener("close", () => {
    document.querySelector(".finished-stats-hover-float")?.remove();
    el.gotyStatsPreviewDialog.classList.remove("has-mini-overlay");
    el.gotyStatsPreviewDialog.querySelector(".finished-stats-mini-overlay")?.remove();
    el.gotyStatsPreviewBody?.querySelector(".finished-stats-floating-source")?.classList.remove("finished-stats-floating-source");
    syncScrollLock();
  });
  el.gotyStatsPreviewContinueButton?.addEventListener("click", () => {
    const year = el.gotyStatsPreviewDialog?.dataset.gotyYear || currentGameOfTheYear();
    el.gotyStatsPreviewDialog?.close();
    openGameOfTheYearDialog(year, { force: true, autoPick: true, skipStatsPreview: true });
  });
  el.footerDataUpdate?.addEventListener("click", clearSiteCachesAndReload);
  el.footerVersion?.addEventListener("click", clearSiteCachesAndReload);
  el.brandVersion?.addEventListener("click", clearSiteCachesAndReload);
  el.scrollTopButton.addEventListener("click", () => {
    if (document.body.classList.contains("dialog-open")) return;
    scrollWithSound(0);
  });
  el.mobileDockUp?.addEventListener("click", () => el.scrollTopButton.click());
  el.detailCloseButton.addEventListener("click", () => el.detailDialog.close());
  el.detailEditButton.addEventListener("click", () => {
    const id = state.detailGameId;
    if (!id) return;
    el.detailDialog.close();
    void openEditor(id);
  });
  el.detailDialog.addEventListener("click", (event) => {
    if (event.target === el.detailDialog) el.detailDialog.close();
  });
  el.detailDialog.addEventListener("close", handleDetailClose);
  el.detailTrophySort.addEventListener("change", (event) => {
    state.detailTrophySort = event.target.value;
    renderDetailTrophyList();
  });
  el.detailTrophyDirection.addEventListener("click", () => {
    state.detailTrophyDirection = state.detailTrophyDirection === "asc" ? "desc" : "asc";
    renderDetailTrophyList();
  });
  el.historyCloseButton.addEventListener("click", () => el.historyDialog.close());
  el.historyDialog.addEventListener("click", (event) => {
    if (event.target === el.historyDialog) el.historyDialog.close();
  });
  el.historyDialog.addEventListener("close", syncScrollLock);
  el.releaseCloseButton.addEventListener("click", () => el.releaseDialog.close());
  el.releaseDialog.addEventListener("click", (event) => {
    if (event.target === el.releaseDialog) el.releaseDialog.close();
  });
  el.releaseDialog.addEventListener("close", syncScrollLock);
  el.dialog.addEventListener("close", () => {
    state.finishSetupId = "";
    syncScrollLock();
  });
  el.dialog.addEventListener("click", (event) => {
    if (event.target === el.dialog) event.preventDefault();
  });
  el.settingsCloseButton?.addEventListener("click", () => requestSettingsExit("close"));
  el.settingsDialog?.addEventListener("click", (event) => {
    if (event.target === el.settingsDialog) {
      event.preventDefault();
      requestSettingsExit("close");
    }
  });
  el.settingsDialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    requestSettingsExit("close");
  });
  el.settingsDialog?.addEventListener("close", () => {
    syncScrollLock();
    if (el.mobileDockSettings) {
      el.mobileDockSettings.disabled = false;
      el.mobileDockSettings.classList.remove("is-active");
      el.mobileDockSettings.setAttribute("aria-pressed", "false");
    }
  });
  el.settingsForm?.addEventListener("input", () => { settingsDirty = true; });
  el.settingsForm?.addEventListener("change", () => { settingsDirty = true; });
  el.settingsForm?.addEventListener("click", (event) => {
    if (event.target.closest("[data-layout-move], [data-owner-add], [data-owner-remove]")) settingsDirty = true;
  });
  document.querySelector("#settingsUnsavedDialog")?.querySelector("[data-settings-unsaved-cancel]")?.addEventListener("click", () => {
    document.querySelector("#settingsUnsavedDialog").close();
    settingsExitDestination = "";
  });
  document.querySelector("#settingsUnsavedDialog")?.querySelector("[data-settings-unsaved-save]")?.addEventListener("click", async () => {
    const destination = settingsExitDestination;
    document.querySelector("#settingsUnsavedDialog").close();
    settingsExitDestination = "";
    await saveSettingsFromForm({ preventDefault() {} }, { close: destination === "close" });
  });
  document.querySelector("#settingsUnsavedDialog")?.querySelector("[data-settings-unsaved-discard]")?.addEventListener("click", () => {
    const destination = settingsExitDestination;
    document.querySelector("#settingsUnsavedDialog").close();
    settingsExitDestination = "";
    discardSettingsChanges(destination);
  });
  document.querySelector("#settingsUnsavedDialog")?.addEventListener("cancel", () => { settingsExitDestination = ""; });
  el.settingsIgdbOpen?.addEventListener("click", () => {
    el.settingsIgdbIntro.hidden = false;
    el.settingsIgdbSteps.hidden = false;
    el.settingsIgdbCredentialSetup.hidden = false;
    el.settingsIgdbClientId.focus();
  });
  el.settingsIgdbConnect?.addEventListener("click", finishIgdbConnection);
  el.settingsIgdbDisconnect?.addEventListener("click", disconnectIgdbAccount);
  el.settingsNintendoConnect?.addEventListener("click", beginNintendoConnection);
  el.settingsNintendoDisconnect?.addEventListener("click", disconnectNintendoAccount);
  el.settingsNintendoCallbackUrl?.addEventListener("paste", () => window.setTimeout(finishNintendoConnection, 0));
  el.settingsPsnConnect?.addEventListener("click", beginPsnConnection);
  el.settingsPsnTokenPage?.addEventListener("click", openPsnTokenPage);
  el.settingsPsnUser?.addEventListener("input", () => { el.settingsPsnConfirm.disabled = !el.settingsPsnUser.value.trim(); });
  el.settingsPsnDisconnect?.addEventListener("click", () => {
    if (psnConnectionNeedsReconnect()) beginPsnConnection();
    else disconnectPsnAccount();
  });
  el.settingsPsnNpsso?.addEventListener("paste", () => window.setTimeout(showPsnAccountIdEntry, 0));
  el.settingsPsnConfirm?.addEventListener("click", finishPsnConnection);
  [el.settingsPsnNpsso, el.settingsSteamApiKey, el.settingsXboxApiKey, el.settingsIgdbClientId, el.settingsIgdbClientSecret].forEach((input) => {
    input?.addEventListener("focus", () => input.removeAttribute("readonly"), { once: true });
  });
  el.settingsSteamConnect?.addEventListener("click", beginSteamConnection);
  el.settingsSteamDisconnect?.addEventListener("click", disconnectSteamAccount);
  el.settingsSteamApiKey?.addEventListener("paste", () => window.setTimeout(finishSteamApiKeyConnection, 0));
  el.settingsXboxDisconnect?.addEventListener("click", disconnectXboxAccount);
  el.settingsXboxApiOpen?.addEventListener("click", () => {
    el.settingsXboxApiEntry.hidden = false;
    el.settingsXboxApiKey.focus();
  });
  el.settingsXboxApiKey?.addEventListener("paste", () => window.setTimeout(finishXboxApiKeyConnection, 0));
  el.authDialog?.addEventListener("click", (event) => {
    if (event.target === el.authDialog) el.authDialog.close("cancel");
  });
  el.authDialog?.addEventListener("close", syncScrollLock);
  el.finishTimeCloseButton?.addEventListener("click", () => el.finishTimeDialog.close("cancel"));
  el.finishTimeRefreshButton?.addEventListener("click", () => refreshPlaytimeIntoInput(el.finishTimeRefreshButton, getGame(state.finishTimeGameId), el.finishTimeInput));
  el.editorPlaytimeRefreshButton?.addEventListener("click", () => {
    const game = getGame(state.editingId);
    if (!game) return;
    refreshPlaytimeIntoInput(el.editorPlaytimeRefreshButton, { ...game, title: el.fields.title.value, platform: el.fields.platform.value }, el.fields.finishHours);
  });
  el.finishTimeSkipButton?.addEventListener("click", () => el.finishTimeDialog.close("skip"));
  el.finishTimeDialog?.addEventListener("click", (event) => {
    if (event.target === el.finishTimeDialog) el.finishTimeDialog.close("cancel");
  });
  el.finishTimeDialog?.addEventListener("close", syncScrollLock);
  el.settingsForm?.addEventListener("submit", saveSettingsFromForm);
  el.mobileTabs.forEach((button) => button.addEventListener("click", () => {
    state.mobileSection = button.dataset.mobileSection;
    render();
  }));
  el.board.addEventListener("touchstart", handleBoardSwipeStart, { passive: true });
  el.board.addEventListener("touchend", handleBoardSwipeEnd, { passive: true });
  window.addEventListener("touchend", handleBoardSwipeEnd, { passive: true });
  el.fields.title.addEventListener("input", syncNewGameRequiredHighlights);
  el.gameAddTargetPicker.addEventListener("click", (event) => {
    const button = event.target.closest("[data-game-target]");
    if (!button) return;
    el.fields.section.value = button.dataset.gameTarget;
    gameEditorDirty = true;
    syncStyledSelect(el.fields.section, { activeValue: null });
    markNewGameListTouched();
    syncDialogPriceVisibility();
    syncGameAddTargetPicker();
  });
  el.gameAddDestinationPicker.addEventListener("click", (event) => {
    const button = event.target.closest("[data-game-destination]");
    if (!button || state.editingId) return;
    state.addDestination = button.dataset.gameDestination === "shelf" ? "shelf" : "gamelist";
    gameEditorDirty = true;
    syncGameAddDestination();
  });
  el.fields.section.addEventListener("change", () => {
    markNewGameListTouched();
    syncDialogPriceVisibility();
    syncGameDialogSaveButtons();
  });
  el.form.addEventListener("pointerdown", (event) => {
    if (event.target?.closest?.(".list-field")) markNewGameListTouched();
  });
  el.fields.platform.addEventListener("input", () => {
    syncDialogPriceVisibility();
    syncPlatformInputIcon();
    syncGamelistEntitlementEditor();
    syncNewGameRequiredHighlights();
  });
  el.fields.platform.addEventListener("change", () => { syncPlatformInputIcon(); syncGamelistEntitlementEditor(); syncNewGameRequiredHighlights(); });
  el.fields.releaseDate.addEventListener("input", () => {
    syncNewGameUpcomingSection();
    syncNewGameRequiredHighlights();
  });
  el.fields.releaseDate.addEventListener("change", () => {
    syncNewGameUpcomingSection();
    syncNewGameRequiredHighlights();
  });
  el.fields.preorderStore.addEventListener("input", () => {
    syncStoreInputIcon(el.fields.preorderStore, el.preorderStoreFieldIcon);
    syncNewGameUpcomingSection();
  });
  el.preorderCheck?.addEventListener("change", () => {
    el.preorderStoreField.hidden = !el.preorderCheck.checked;
    if (el.preorderCheck.checked) el.fields.section.value = "upcoming";
    else el.fields.preorderStore.value = "";
    syncNewGameUpcomingSection();
    syncDialogPriceVisibility();
    if (el.preorderCheck.checked) el.fields.preorderStore.focus({ preventScroll: true });
  });
  el.fields.section.addEventListener("change", () => {
    if (el.fields.section.value === "wanted" && (el.preorderCheck?.checked || el.fields.preorderStore.value.trim())) {
      el.fields.section.value = "upcoming";
      syncStyledSelect(el.fields.section, { activeValue: null });
    }
  });
  el.fields.preorderStore.addEventListener("change", () => {
    syncStoreInputIcon(el.fields.preorderStore, el.preorderStoreFieldIcon);
    syncNewGameUpcomingSection();
  });
  el.fields.preferredStore.addEventListener("input", () => syncStoreInputIcon(el.fields.preferredStore, el.preferredStoreFieldIcon));
  el.fields.preferredStore.addEventListener("change", () => syncStoreInputIcon(el.fields.preferredStore, el.preferredStoreFieldIcon));
  el.fields.digital.addEventListener("change", () => {
    if (!el.fields.digital.checked) {
      el.fields.dlc.checked = false;
      el.fields.psPlus.checked = false;
      el.fields.gamesWithGold.checked = false;
      if (el.fields.emulator) el.fields.emulator.checked = false;
    }
    syncDialogPriceVisibility();
    syncGamelistEntitlementEditor();
    syncGameAddDestination();
  });
  el.fields.emulator?.addEventListener("change", () => {
    if (el.fields.digital) el.fields.digital.checked = el.fields.emulator.checked;
    if (!el.fields.digital.checked) {
      el.fields.dlc.checked = false;
      el.fields.psPlus.checked = false;
      el.fields.gamesWithGold.checked = false;
    }
    syncDialogPriceVisibility();
    syncGamelistEntitlementEditor();
    syncGameAddDestination();
  });
  el.fields.dlc.addEventListener("change", syncDlcDigital);
  el.fields.coop?.addEventListener("change", () => {
    if (el.fields.multiplayer) el.fields.multiplayer.checked = el.fields.coop.checked;
  });
  el.fields.multiplayer?.addEventListener("change", () => {
    if (!el.fields.multiplayer.checked && el.fields.coop) el.fields.coop.checked = false;
  });
  el.finishCoopInput?.addEventListener("change", () => {
    if (el.finishCoopInput.checked && el.finishMultiplayerInput) el.finishMultiplayerInput.checked = true;
  });
  el.finishMultiplayerInput?.addEventListener("change", () => {
    if (!el.finishMultiplayerInput.checked && el.finishCoopInput) el.finishCoopInput.checked = false;
  });
  [el.finishTimeInput, el.fields.finishHours].forEach((input) => input?.addEventListener("input", () => {
    input.value = input.value.replace(/\D.*$/, "");
  }));
  el.fields.length?.addEventListener("change", () => {
    el.fields.length.value = approximatePlaytimeHours(el.fields.length.value) || "";
  });
  el.fields.replayCount.addEventListener("input", syncReplaySection);
  el.form.addEventListener("keydown", preventImplicitGameSubmit);
  el.form.addEventListener("submit", saveFromForm);
  el.deleteButton.addEventListener("click", deleteCurrentGame);
  el.closeDialogButton.addEventListener("click", requestGameEditorClose);
  el.form.addEventListener("input", () => { gameEditorDirty = true; });
  el.form.addEventListener("change", () => { gameEditorDirty = true; });
  el.dialog.addEventListener("cancel", (event) => {
    if (!shouldConfirmGameEditorClose()) return;
    event.preventDefault();
    showGameEditorUnsavedDialog();
  });
  el.dialog.addEventListener("click", (event) => {
    if (event.target !== el.dialog) return;
    if (shouldConfirmGameEditorClose()) {
      event.preventDefault();
      showGameEditorUnsavedDialog();
    } else {
      el.dialog.close();
    }
  });
  document.querySelector("#editorUnsavedDialog [data-editor-unsaved-cancel]")?.addEventListener("click", () => document.querySelector("#editorUnsavedDialog").close());
  document.querySelector("#editorUnsavedDialog [data-editor-unsaved-save]")?.addEventListener("click", () => {
    document.querySelector("#editorUnsavedDialog").close();
    el.form.requestSubmit(el.form.querySelector("button[type='submit']"));
  });
  document.querySelector("#editorUnsavedDialog [data-editor-unsaved-discard]")?.addEventListener("click", () => {
    gameEditorDirty = false;
    document.querySelector("#editorUnsavedDialog").close();
    el.dialog.close();
  });
  el.lookupButton.addEventListener("click", lookupGame);
  el.lookupInput.addEventListener("input", queueTitleLookup);
  el.lookupInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    lookupGame();
  });
  el.pricesButton?.addEventListener("click", refreshCurrentPrices);
  el.coverUpload?.addEventListener("change", handleCoverUpload);
  el.fields.cover.addEventListener("input", syncGameEditorCover);
  el.fields.cover.addEventListener("change", syncGameEditorCover);
  window.addEventListener("resize", () => {
    syncDisplayMode();
    syncSectionTabsStickyOffset();
    syncGameAddTargetPicker();
  }, { passive: true });
  window.matchMedia("(max-width: 689px)").addEventListener("change", renderStats);
  window.matchMedia("(display-mode: standalone)").addEventListener?.("change", syncDisplayMode);
}

function warmUiIcons() {
  UI_ICON_URLS.slice(0, 4).forEach((url) => {
    const image = new Image();
    image.decoding = "async";
    image.loading = "eager";
    image.src = url;
  });
}

function scheduleBackgroundRefreshes() {
  const run = () => {
    refreshUnreleasedGamesOnOpen();
    if (!state.canEdit) return;
    const marker = `gamelist:metadata-refresh:${new Date().toISOString().slice(0, 10)}`;
    if (localStorage.getItem(marker)) return;
    localStorage.setItem(marker, "running");
    refreshMissingDescriptionsOnOpen().then(() => localStorage.setItem(marker, "done"))
      .catch(() => localStorage.removeItem(marker));
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(run, { timeout: 1200 });
    return;
  }
  window.setTimeout(run, 240);
}

function syncDisplayMode() {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const mobile = window.matchMedia("(max-width: 689px)").matches;
  document.body.classList.toggle("mobile-app-mode", standalone && mobile);
  scheduleMobilePaintRefresh();
}

function scheduleMobilePaintRefresh() {
  if (!document.body.classList.contains("mobile-app-mode")) return;
  cancelAnimationFrame(state.paintRefreshFrame);
  state.paintRefreshFrame = requestAnimationFrame(() => {
    state.paintRefreshFrame = requestAnimationFrame(() => {
      document.body.classList.add("paint-refresh");
      void document.body.offsetHeight;
      window.setTimeout(() => document.body.classList.remove("paint-refresh"), 120);
    });
  });
}

function scheduleRenderSettle(reason = "") {
  cancelAnimationFrame(state.renderSettleFrame);
  window.clearTimeout(state.renderSettleTimer);
  state.renderSettleFrame = requestAnimationFrame(() => {
    state.renderSettleFrame = requestAnimationFrame(() => {
      state.renderSettleFrame = 0;
      refreshDynamicLayout(reason);
    });
  });
  state.renderSettleTimer = window.setTimeout(() => refreshDynamicLayout(`${reason}:late`), 360);
}

function refreshDynamicLayout() {
  updatePlayingSliderControls();
  updatePlayingFinishedEdges();
  updateAllRowTitleOverflow();
  equalizeMobilePlayingCards();
  syncMobileTabIndicator();
  scheduleMobilePaintRefresh();
}

function settleAfterImages(root = document) {
  root.querySelectorAll?.("img").forEach((image) => {
    if (image.dataset.renderSettleBound === "true") return;
    image.dataset.renderSettleBound = "true";
    image.addEventListener("load", () => scheduleRenderSettle("image"), { passive: true });
    image.addEventListener("error", () => scheduleRenderSettle("image-error"), { passive: true });
    if (image.complete) return;
    image.decode?.().catch(() => {}).then(() => scheduleRenderSettle("image-decode"));
  });
}

function initRenderSettling() {
  document.fonts?.ready.then(() => scheduleRenderSettle("fonts"));
  window.addEventListener("load", () => scheduleRenderSettle("load"), { once: true });
  window.addEventListener("resize", () => scheduleRenderSettle("resize"), { passive: true });
  window.addEventListener("orientationchange", () => window.setTimeout(() => scheduleRenderSettle("orientation"), 120), { passive: true });
  if (!("ResizeObserver" in window)) return;
  state.renderSettleObserver = new ResizeObserver(() => scheduleRenderSettle("resize-observer"));
  [el.board, el.releaseCalendar, el.releaseDialogList].filter(Boolean).forEach((node) => state.renderSettleObserver.observe(node));
}

async function loadData() {
  state.settings = loadLocalSettings();
  state.completedStreamMode = streamFilterPriorityForSettings(state.settings);
  state.games = normalizeGameRecords(await readLocalGames(STORAGE_KEY, LEGACY_STORAGE_KEY));
  persistLocal(false);
}

async function pullCloudData() {
  try {
    const data = await fetchCollectionJson("/api/sync");
    cloudSnapshot = structuredClone({ games: data.games || [], settings: data.settings || {} });
    let changed = false;
    if (data.settings && typeof data.settings === "object") {
      const nextSettings = normalizeSettings(data.settings);
      if (JSON.stringify(nextSettings) !== JSON.stringify(state.settings)) {
        state.settings = nextSettings;
        state.completedStreamMode = streamFilterPriorityForSettings(nextSettings);
        if (!state.sortTouched) applyDefaultOrder(nextSettings.defaultOrder);
        persistLocalSettings();
        changed = true;
      }
    }
    if (Array.isArray(data.games) && (data.games.length || data.updatedAt)) {
      const nextGames = normalizeGameRecords(data.games);
      if (JSON.stringify(nextGames) !== JSON.stringify(state.games)) {
        state.games = nextGames;
        persistLocal(false);
        changed = true;
      }
    }
    return changed;
  } catch {
    // Static local preview has no Cloudflare function. Local data stays authoritative.
  }
  return false;
}

function persistLocal(shouldRender = true) {
  state.games = normalizeGameRecords(state.games);
  void saveLocalGames(STORAGE_KEY, state.games);
  persistLocalSettings();
  if (shouldRender) render();
}

function loadLocalSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return normalizeSettings({});
  }
}

function persistLocalSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function mainSortForDefault(value) {
  if (value === "name") return "title";
  return ["custom", "time", "added", "title", "platform", "region", "value", "playtime", "rating"].includes(value) ? value : "custom";
}

function listSortForDefault(value) {
  return value === "name" ? "name" : "time";
}

function gotyOrderForDefault(value) {
  if (value === "name") return "name";
  if (value === "platform") return "platform";
  return "time";
}

function applyDefaultOrder(value) {
  state.filters.sort = mainSortForDefault(value);
  state.filters.direction = ["added", "value", "rating"].includes(state.filters.sort) ? "desc" : "asc";
  state.platinumSort = listSortForDefault(value);
  state.gotyPickerOrder = gotyOrderForDefault(value);
}

function normalizeSettings(settings = {}) {
  const migratedOrder = Array.isArray(settings.pageOrder)
    ? settings.pageOrder.flatMap((item) => item === "dashboard" ? ["calendar", "highlights"] : [item])
    : [];
  const pageOrder = migratedOrder.length
    ? migratedOrder.filter((item) => DEFAULT_PAGE_ORDER.includes(item))
    : [];
  const migratedHidden = Array.isArray(settings.hiddenSections)
    ? settings.hiddenSections.flatMap((item) => item === "dashboard" ? ["calendar", "highlights"] : [item])
    : [];
  const selectedStores = Array.isArray(settings.stores)
    ? settings.stores.filter((store) => STORE_OPTIONS.includes(store))
    : DEFAULT_SETTINGS.stores;
  const stores = selectedStores;
  const hiddenSections = migratedHidden.filter((item) => LAYOUT_SECTION_KEYS.includes(item));
  const gameOfTheYear = normalizeGameOfTheYear(settings.gameOfTheYear);
  return {
    ...DEFAULT_SETTINGS,
    ...settings,
    pageOrder: [...(!pageOrder.includes("showcase") ? ["showcase"] : []), ...pageOrder, ...DEFAULT_PAGE_ORDER.filter((item) => item !== "showcase" && !pageOrder.includes(item))],
    hiddenSections,
    theme: THEMES[settings.theme] || settings.theme === "custom" ? settings.theme : DEFAULT_SETTINGS.theme,
    customTheme: normalizeThemeSettings(settings),
    defaultOrder: ["custom", "time", "name", "title", "added", "platform", "region", "value", "playtime", "rating"].includes(settings.defaultOrder) ? settings.defaultOrder : DEFAULT_SETTINGS.defaultOrder,
    psnUser: cleanPsnUser(settings.psnUser),
    microsoftUser: cleanMicrosoftUser(settings.microsoftUser),
    steamUser: cleanSteamUser(settings.steamUser),
    twitchUser: cleanTwitchUser(settings.twitchUser),
    currency: CURRENCY_OPTIONS.includes(settings.currency) ? settings.currency : "EUR",
    region: REGION_OPTIONS.includes(settings.region) ? settings.region : DEFAULT_SETTINGS.region,
    language: normalizeLanguage(settings.language),
    stores: stores.slice(0, MAX_PRICE_STORES),
    storeSettingsVersion: 2,
    defaultOwner: cleanOwnerLabel(settings.defaultOwner) || DEFAULT_SETTINGS.defaultOwner,
    shelfSync: true,
    shelfSyncWishlist: settings.shelfSyncWishlist !== false,

    defaultList: settings.defaultList === "drive" ? "shelf" : ["backlog", "shelf", "upcoming", "wanted", "new"].includes(settings.defaultList) ? settings.defaultList : "backlog",
    streamFilterPriority: streamFilterPriorityForSettings(settings),
    prioritizeFinishedStream: streamFilterPriorityForSettings(settings) === "stream",
    hideNonStreamPlaying: settings.hideNonStreamPlaying === true,
    disableLoginAnimation: settings.disableLoginAnimation === true,
    disableSounds: settings.disableSounds === true,
    hideShelf: settings.hideShelf === true,
    forceCacheOnLoad: settings.forceCacheOnLoad === true,
    syncPreorders: settings.syncPreorders === true,
    gotyAlwaysShow: settings.gotyAlwaysShow === true,
    gameOfTheYear,
    weekStart: normalizeWeekStart(settings.weekStart),
  };
}

function normalizeWeekStart(value) {
  return WEEK_START_OPTIONS.some(([key]) => key === value) ? value : "monday";
}

function normalizeGameOfTheYear(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).map(([year, entry]) => {
    const cleanYear = String(year || "").match(/\b(19|20)\d{2}\b/)?.[0];
    if (!cleanYear || !entry || typeof entry !== "object") return null;
    const picks = entry.picks && typeof entry.picks === "object" ? entry.picks : entry;
    const cleanPicks = Object.fromEntries(GAME_OF_YEAR_CATEGORIES.map(([key]) => [key, String(picks[key] || "")]));
    return [cleanYear, {
      picks: cleanPicks,
      published: gameOfTheYearComplete(cleanPicks),
      updatedAt: String(entry.updatedAt || ""),
    }];
  }).filter(Boolean));
}

function gameOfTheYearComplete(picks = {}) {
  return gameOfTheYearCategoriesComplete(picks, GAME_OF_YEAR_CATEGORIES);
}

function gameOfTheYearCategoryOptional(key) {
  return key === "disappointment";
}

function gameOfTheYearCategoriesComplete(picks = {}, categories = GAME_OF_YEAR_CATEGORIES) {
  return categories.every(([key]) => gameOfTheYearCategoryOptional(key) || Boolean(picks[key]));
}

function gameOfTheYearCategoriesValid(picks = {}, categories = GAME_OF_YEAR_CATEGORIES, games = []) {
  const gameMap = new Map((Array.isArray(games) ? games : []).map((game) => [game.id, game]));
  return categories.every(([key]) => {
    if (gameOfTheYearCategoryOptional(key) && !picks[key]) return true;
    const game = gameMap.get(picks[key]);
    return Boolean(game) && gameOfTheYearGameAllowedForCategory(game, key);
  });
}

function gameOfTheYearIsSetUp(year = currentGameOfTheYear()) {
  const candidates = gameOfTheYearCandidateGames(year);
  const picks = state.settings.gameOfTheYear?.[year]?.picks || {};
  return candidates.length > 0
    && gameOfTheYearCategoriesValid(picks, gameOfTheYearCategoriesForYear(year, candidates), candidates);
}

function shouldUseGotyStatsShortcut() {
  return state.canEdit
    && gameOfTheYearVisible()
    && state.gotyDockDismissed
    && gameOfTheYearCandidateGames(currentGameOfTheYear()).length > 0
    && !gameOfTheYearIsSetUp();
}

function openStatsOrGameOfTheYear({ year = state.completedYearSelected ? state.completedYear : undefined, streamMode = "all", yearPicker = true } = {}) {
  if (shouldUseGotyStatsShortcut()) {
    void openGameOfTheYearDialogWithAutofillLoading(currentGameOfTheYear(), { force: true, autoPick: true });
    return;
  }
  openFinishedStatsDialog(year, { yearPicker, streamMode });
}

function syncStatsShortcut() {
  const useGoty = shouldUseGotyStatsShortcut();
  const icon = useGoty ? trophyIcon() : graphIcon();
  const title = tt(useGoty ? "Games of the year" : "Stats");
  const label = tt(useGoty ? "Set up Games of the year" : "Finished games stats");
  if (el.completedStatsButton) {
    el.completedStatsButton.hidden = false;
    el.completedStatsButton.innerHTML = graphIcon();
    el.completedStatsButton.classList.remove("is-goty-shortcut");
    el.completedStatsButton.title = tt("Stats");
    el.completedStatsButton.setAttribute("aria-label", tt("Finished games stats"));
  }
  const floating = document.querySelector("#floatingStatsButton");
  if (floating) {
    floating.innerHTML = icon;
    floating.classList.toggle("is-goty-shortcut", useGoty);
    floating.title = title;
    floating.setAttribute("aria-label", label);
  }
  if (el.mobileDockStats) {
    el.mobileDockStats.hidden = false;
    el.mobileDockStats.innerHTML = `${icon}<span>${escapeHtml(tt(useGoty ? "Check my GOTYs" : "Check statistics"))}</span>`;
    el.mobileDockStats.classList.toggle("is-goty-shortcut", useGoty);
    el.mobileDockStats.dataset.i18nTitle = useGoty ? "Games of the year" : "Stats";
    el.mobileDockStats.dataset.i18nAriaLabel = useGoty ? "Set up Games of the year" : "Finished games stats";
    el.mobileDockStats.title = title;
    el.mobileDockStats.setAttribute("aria-label", label);
  }
}

function syncMobileDockGoty() {
  const button = el.mobileDockGoty;
  const year = currentGameOfTheYear();
  const candidates = gameOfTheYearCandidateGames(year);
  const isSetUp = gameOfTheYearIsSetUp(year);
  if (isSetUp) {
    state.gotyDockDismissed = false;
    localStorage.removeItem(GOTY_DOCK_DISMISSED_KEY);
  }
  if (button) {
    button.hidden = !state.canEdit
      || !gameOfTheYearVisible()
      || !state.gotyDockDismissed
      || !candidates.length
      || isSetUp
      || shouldUseGotyStatsShortcut()
      || Boolean(el.gotyDialog?.open);
    button.innerHTML = `${trophyIcon()}<span>${escapeHtml(tt("Check my GOTYs"))}</span>`;
    button.title = tt("Check my GOTYs");
    button.setAttribute("aria-label", tt("Check my GOTYs"));
  }
  syncStatsShortcut();
}

let cloudSnapshot = null;
let cloudSaveQueue = Promise.resolve();
function persistCloud() {
  const task = cloudSaveQueue.then(persistCloudNow);
  cloudSaveQueue = task.catch(() => false);
  return task;
}
async function persistCloudNow() {
  const password = sessionStorage.getItem(`${SESSION_KEY}:password`) || "";
  try {
    const payload = { games: state.games, settings: state.settings };
    // UI defaults must not turn a one-game edit into a migration of every record.
    const comparison = cloudSnapshot ? { games: normalizeGameRecords(structuredClone(cloudSnapshot.games)), settings: normalizeSettings(structuredClone(cloudSnapshot.settings)) } : null;
    const patch = cloudSnapshot ? createDataPatch(cloudSnapshot, payload, gamelistShape, comparison) : null;
    if (patch && !hasDataPatch(patch)) return true;
    const response = await fetch("/api/sync", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-edit-password": password,
      },
      body: JSON.stringify(patch ? { patch } : payload),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || "Could not save changes.");
    }
    cloudSnapshot = patch ? applyDataPatch(cloudSnapshot, patch, gamelistShape) : structuredClone(payload);
    void invalidateCollectionCache("/api/sync");
    return true;
  } catch (error) {
    showToast(error.message || "Could not save changes.", "error");
    return false;
  }
}

let searchRenderTimer;
function scheduleSearchRender() {
  window.clearTimeout(searchRenderTimer);
  searchRenderTimer = window.setTimeout(renderFilteredWorkspace, 100);
}

function renderFilteredWorkspace() {
  window.clearTimeout(searchRenderTimer);
  // Shelf has its own counts and renderer; unrelated modules keep their nodes.
  if (state.mobileSection === "shelf" && collectionUI) {
    syncMobileSectionToResults();
    if (state.mobileSection !== "shelf") { render(); return; }
    syncCollectionWorkspace();
    renderMobileTabs();
    el.platformFilter.classList.toggle("is-active", state.filters.platform !== "all");
    el.tagFilter.classList.toggle("is-active", state.filters.tag !== "all");
    scheduleRenderSettle("filters");
    return;
  }
  render();
}

function render() {
  window.clearTimeout(searchRenderTimer);
  const libraryScrollAnchor = captureMobileLibraryScrollAnchor();
  applyTheme();
  applyLanguage();
  document.body.classList.toggle("can-edit", state.canEdit);
  const shabiiMainOwner = isShabiiMainOwner();
  document.body.classList.toggle("shabii-main-owner", shabiiMainOwner);
  document.body.classList.toggle("list-view-mode", state.viewMode === "list");
  el.loginButton.innerHTML = state.canEdit ? `<span class="button-icon" aria-hidden="true">${exitIcon()}</span>` : pencilIcon();
  el.loginButton.title = state.canEdit ? tt("Stop Editing") : tt("Log in to edit");
  el.loginButton.setAttribute("aria-label", el.loginButton.title);
  el.loginButton.hidden = state.canEdit;
  el.floatingAddButton.innerHTML = plusIcon();
  el.floatingAddButton.title = tt("Add Game");
  el.floatingAddButton.setAttribute("aria-label", tt("Add Game"));
  if (el.mobileDockEdit) {
    el.mobileDockEdit.hidden = state.canEdit;
    el.mobileDockEdit.innerHTML = `${plusIcon()}<span>${escapeHtml(tt("Add Game"))}</span>`;
    el.mobileDockEdit.title = tt("Add Game");
    el.mobileDockEdit.setAttribute("aria-label", tt("Add Game"));
  }
  el.addButton.hidden = false;
  if (el.mobileDockAdd) el.mobileDockAdd.hidden = !state.canEdit;
  el.syncButton.hidden = !state.canEdit;
  if (el.settingsButton) el.settingsButton.hidden = !state.canEdit;
  if (el.mobileDockSettings) el.mobileDockSettings.hidden = !state.canEdit;
  setSettingsAuthLoading(false);

  if (el.fetchDataButton) el.fetchDataButton.hidden = true;
  el.fetchPricesButton.hidden = !state.canEdit;
  if (state.canEdit && !el.fetchPricesButton.disabled) el.fetchPricesButton.innerHTML = `${currencyIcon()}<span class="button-label">${escapeHtml(tt("Fetch New Prices"))}</span>`;
  el.sortFilter.value = state.filters.sort;
  renderFilters();
  renderPlayingSection();
  renderGameOfTheYear();
  renderStats();
  renderReleaseCalendar();
  syncMobileSectionToResults();
  renderMobileTabs();
  renderSection("new");
  renderSection("backlog");
  renderSection("upcoming");
  renderSection("wanted");
  renderCompleted();
  renderFooter();
  renderBrandVersionChip();
  renderLocalSoundToggle();
  scheduleMobilePaintRefresh();
  el.sortDirectionButton.innerHTML = sortArrowIcon(state.filters.direction === "desc");
  el.sortDirectionButton.title = state.filters.direction === "asc" ? tt("Sort ascending") : tt("Sort descending");
  el.sortDirectionButton.setAttribute("aria-label", el.sortDirectionButton.title);
  el.sortDirectionButton.classList.toggle("desc", state.filters.direction === "desc");
  el.sortDirectionButton.disabled = state.filters.sort === "custom";
  renderViewToggle();
  applyPageOrder();
  el.preorderedFilter.checked = state.filters.preordered;
  el.lentFilter.checked = state.filters.lent;
  el.platformFilter.classList.toggle("is-active", state.filters.platform !== "all");
  el.tagFilter.classList.toggle("is-active", state.filters.tag !== "all");
  updateScrollTopButton();
  maybePromptGameOfTheYear();
  syncCollectionWorkspace();
  restoreMobileLibraryScrollAnchor(libraryScrollAnchor);
  scheduleRenderSettle("render");
}

function currentLanguage() {
  return normalizeLanguage(state.settings?.language);
}

function renderLocalSoundToggle() {
  const button = document.querySelector("#localSoundToggle");
  if (!button) return;
  const topActions = document.querySelector(".topbar > .top-actions");
  const settingsButton = topActions?.querySelector("#settingsButton");
  if (topActions && button.parentElement !== topActions) {
    if (settingsButton) settingsButton.after(button);
    else topActions.prepend(button);
  }
  button.hidden = state.settings.disableSounds;
  const muted = getSoundStatus().disabled;
  button.setAttribute("aria-pressed", String(!muted));
  button.title = tt(muted ? "Enable sound for this session" : "Mute sound for this session");
  button.setAttribute("aria-label", button.title);
  button.innerHTML = muted
    ? `${svgAsset("icons/actions/sound")}`
    : `${svgAsset("icons/actions/sound-2")}`;
}

function tt(key, values) {
  return t(currentLanguage(), key, values);
}

function applyLanguage() {
  applyDocumentTranslations(currentLanguage());
  syncStyledSelect(el.detailTrophySort);
  if (el.playingTitle) el.playingTitle.textContent = tt("Currently playing");
  const latestFinishedTitle = el.playingFinished?.querySelector(".achievement-subtitle");
  if (latestFinishedTitle) latestFinishedTitle.textContent = tt("Last finished games");
  if (el.detailRatingTitle) el.detailRatingTitle.innerHTML = ownerRatingTitle();
}

let appliedThemeKey;
function applyTheme() {
  const settings = normalizeSettings(state.settings);
  setSoundsDisabled(settings.disableSounds);
  loginAnimation.setDisabled(settings.disableLoginAnimation);
  const key = JSON.stringify(settings);
  if (key === appliedThemeKey) return;
  appliedThemeKey = key;
  const theme = applySiteTheme(settings, { page: "gamelist" });
  const twitchUrl = twitchChannelUrl(settings.twitchUser);
  el.brandLink?.setAttribute("aria-label", theme.title);
  el.brandLink?.setAttribute("href", twitchUrl || "#backlog");
  el.brandLink?.toggleAttribute("target", Boolean(twitchUrl));
  if (twitchUrl) {
    el.brandLink?.setAttribute("rel", "noreferrer");
  } else {
    el.brandLink?.removeAttribute("rel");
  }
}

function renderViewToggle() {
  renderModeToggle(el.viewToggleButton, state.viewMode);
}

function applyPageOrder() {
  const settings = normalizeSettings(state.settings);
  const order = settings.pageOrder;
  const hidden = new Set(settings.hiddenSections);
  const orderMap = new Map(order.map((key, index) => [key, index + 1]));
  const hasPlayingGames = visiblePlayingGames().length > 0;
  const hasFinishedGames = finishedGamesForCurrentView().length > 0;
  el.playingSection.style.order = "1";
  if (el.gotySection) el.gotySection.style.order = "0";
  el.achievementSection.style.order = String(orderMap.get("trophies") || 1);
  el.calendarSection.style.order = String(orderMap.get("calendar") || 2);
  el.highlightsSection.style.order = String(orderMap.get("highlights") || 3);
  document.querySelector(".toolbar").style.order = String(orderMap.get("search") || 4);
  document.querySelector(".mobile-section-tabs").style.order = String(orderMap.get("gamelist") || 5);
  document.querySelector(".mobile-section-tabs-anchor")?.style.setProperty("order", String(orderMap.get("gamelist") || 5));
  el.board.style.order = String(orderMap.get("gamelist") || 5);
  document.querySelector("#completed").style.order = String(orderMap.get("finished") || 6);
  el.playingCurrent.hidden = hidden.has("playing") || !hasPlayingGames;
  el.achievementSection.hidden = hidden.has("trophies");
  el.calendarSection.hidden = hidden.has("calendar");
  el.highlightsSection.hidden = hidden.has("highlights");
  document.querySelector(".toolbar").hidden = hidden.has("search");
  document.querySelector(".mobile-section-tabs").hidden = hidden.has("gamelist");
  const tabsAnchor = document.querySelector(".mobile-section-tabs-anchor");
  if (tabsAnchor) tabsAnchor.hidden = hidden.has("gamelist");
  el.board.hidden = hidden.has("gamelist");
  document.querySelector("#completed").hidden = hidden.has("finished");
  el.playingFinished.hidden = hidden.has("latestFinished") || !hasFinishedGames;
  el.playingSection.hidden = el.playingCurrent.hidden && el.playingFinished.hidden;
}

function openSettingsDialog() {
  if (!state.canEdit) return;
  el.settingsDialog.querySelectorAll("[data-settings-window]").forEach((section) => { section.hidden = true; });
  el.settingsDialog.classList.remove("settings-data-active");
  const settingsHome = document.querySelector("#settingsHome");
  if (settingsHome) settingsHome.hidden = false;
  el.settingsDialog.classList.remove("has-settings-window");
  document.querySelector("#settingsDialogEyebrow").textContent = tt("Site settings");
  document.querySelector("#settingsDialogTitle").textContent = tt("Settings");
  document.querySelector("#settingsDialogTitle").hidden = false;
  document.querySelector("#settingsDialogBackTitle").hidden = true;
  renderSettingsDialog();
  settingsDirty = false;
  settingsSnapshot = JSON.parse(JSON.stringify(state.settings));
  el.settingsDialog.showModal();
  if (el.mobileDockSettings) {
    el.mobileDockSettings.disabled = true;
    el.mobileDockSettings.classList.add("is-active");
    el.mobileDockSettings.setAttribute("aria-pressed", "true");
  }
  refreshIgdbConnectionStatus();
  refreshNintendoConnectionStatus();
  refreshPsnConnectionStatus();
  refreshSteamApiStatus();
  refreshXboxApiStatus();
  syncScrollLock();
}

function requestSettingsExit(destination) {
  if (!settingsDirty) {
    finishSettingsExit(destination);
    return;
  }
  settingsExitDestination = destination;
  const saveButton = document.querySelector("[data-settings-unsaved-save]");
  const discardButton = document.querySelector("[data-settings-unsaved-discard]");
  if (saveButton) saveButton.textContent = tt(destination === "back" ? "Go back and save" : "Close and save");
  if (discardButton) discardButton.textContent = tt(destination === "back" ? "Go back without saving" : "Close without saving");
  document.querySelector("#settingsUnsavedDialog")?.showModal();
}

function finishSettingsExit(destination) {
  if (destination === "close") {
    el.settingsDialog.close();
    return;
  }
  el.settingsDialog.querySelectorAll("[data-settings-window]").forEach((section) => { section.hidden = true; });
  el.settingsDialog.classList.remove("settings-data-active");
  const home = document.querySelector("#settingsHome");
  if (home) home.hidden = false;
  el.settingsDialog.classList.remove("has-settings-window");
  document.querySelector("#settingsDialogEyebrow").textContent = tt("Site settings");
  document.querySelector("#settingsDialogTitle").hidden = false;
  document.querySelector("#settingsDialogBackTitle").hidden = true;
  el.settingsDialog.querySelector(".settings-modal")?.scrollTo({ top: 0 });
}

function discardSettingsChanges(destination) {
  if (settingsSnapshot) state.settings = JSON.parse(JSON.stringify(settingsSnapshot));
  state.completedStreamMode = streamFilterPriorityForSettings(state.settings);
  settingsDirty = false;
  render();
  if (destination === "close") {
    el.settingsDialog.close();
    return;
  }
  renderSettingsDialog();
  finishSettingsExit("back");
}

function setIgdbConnectionState() {
  const configured = igdbApiAccount.configured;
  el.settingsIgdbStatus.textContent = configured
    ? (igdbApiAccount.source === "settings" ? "Connected" : "Connected with existing site credentials")
    : "";
  el.settingsIgdbStatus.hidden = !configured;
  el.settingsIgdbDisconnect.hidden = !configured;
  el.settingsIgdbOpen.hidden = configured;
  el.settingsIgdbIntro.hidden = configured;
  el.settingsIgdbSteps.hidden = configured;
  el.settingsIgdbOpen.textContent = "Open Twitch Developer Console";
}

async function refreshIgdbConnectionStatus() {
  try {
    const response = await fetch("/api/igdb-account?action=status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not check IGDB credentials.");
    igdbApiAccount.configured = Boolean(data.configured);
    igdbApiAccount.source = String(data.source || "");
    setIgdbConnectionState();
  } catch (error) {
    el.settingsIgdbApiStatus.textContent = error?.message || "Could not check IGDB credentials.";
    el.settingsIgdbApiStatus.hidden = false;
  }
}

async function finishIgdbConnection() {
  const clientId = el.settingsIgdbClientId.value.trim();
  const clientSecret = el.settingsIgdbClientSecret.value.trim();
  if (!clientId || !clientSecret) {
    el.settingsIgdbApiStatus.textContent = "Enter both the Twitch Client ID and Client Secret.";
    el.settingsIgdbApiStatus.hidden = false;
    return;
  }
  el.settingsIgdbClientId.disabled = true;
  el.settingsIgdbClientSecret.disabled = true;
  el.settingsIgdbConnect.disabled = true;
  el.settingsIgdbApiStatus.textContent = "Verifying Twitch app and IGDB access…";
  el.settingsIgdbApiStatus.hidden = false;
  try {
    const response = await fetch("/api/igdb-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect", clientId, clientSecret }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not connect IGDB.");
    el.settingsIgdbClientId.value = "";
    el.settingsIgdbClientSecret.value = "";
    el.settingsIgdbCredentialSetup.hidden = true;
    igdbApiAccount.configured = true;
    igdbApiAccount.source = "settings";
    state.integrationStatus = {
      ...(state.integrationStatus || {}),
      IGDB_CLIENT_ID: true,
      IGDB_CLIENT_SECRET: true,
      working: { ...(state.integrationStatus?.working || {}), IGDB: true },
    };
    setIgdbConnectionState();
  } catch (error) {
    el.settingsIgdbApiStatus.textContent = error?.message || "Could not connect IGDB.";
    el.settingsIgdbApiStatus.hidden = false;
  } finally {
    el.settingsIgdbClientId.disabled = false;
    el.settingsIgdbClientSecret.disabled = false;
    el.settingsIgdbConnect.disabled = false;
  }
}

async function disconnectIgdbAccount() {
  el.settingsIgdbDisconnect.disabled = true;
  try {
    const response = await fetch("/api/igdb-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disconnect" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not disconnect IGDB.");
    igdbApiAccount.configured = false;
    igdbApiAccount.source = "";
    state.integrationStatus = {
      ...(state.integrationStatus || {}),
      IGDB_CLIENT_ID: false,
      IGDB_CLIENT_SECRET: false,
      working: { ...(state.integrationStatus?.working || {}), IGDB: false },
    };
    el.settingsIgdbCredentialSetup.hidden = true;
    el.settingsIgdbApiStatus.textContent = "";
    el.settingsIgdbApiStatus.hidden = true;
    setIgdbConnectionState();
  } catch (error) {
    el.settingsIgdbApiStatus.textContent = error?.message || "Could not disconnect IGDB.";
    el.settingsIgdbApiStatus.hidden = false;
  } finally {
    el.settingsIgdbDisconnect.disabled = false;
  }
}

async function refreshNintendoConnectionStatus() {
  try {
    const response = await fetch("/api/nintendo-playtime?action=status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not check Nintendo connection.");
    setNintendoConnectionState(Boolean(data.connected), data.accountName);
  } catch (error) {
    el.settingsNintendoStatus.textContent = error.message;
    el.settingsNintendoStatus.hidden = false;
  }
}

function setNintendoConnectionState(connected, accountName = "") {
  if (connected) nintendoSetupStarted = false;
  el.settingsNintendoStatus.textContent = connected ? (accountName ? `Connected to ${accountName}` : "Connected") : "";
  el.settingsNintendoStatus.hidden = !connected;
  el.settingsNintendoConnect.hidden = connected;
  el.settingsNintendoDisconnect.hidden = !connected;
  el.settingsNintendoCallback.hidden = connected || !nintendoSetupStarted;
  el.settingsNintendoIntro.hidden = connected;
}

async function beginNintendoConnection() {
  nintendoSetupStarted = true;
  const loginTab = window.open("about:blank", "_blank");
  el.settingsNintendoStatus.textContent = "Preparing Nintendo sign-in…";
  el.settingsNintendoStatus.hidden = false;
  try {
    const response = await fetch("/api/nintendo-playtime", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "begin" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url) throw new Error(data.error || "Could not start Nintendo sign-in.");
    el.settingsNintendoStatus.textContent = "Sign in and select your Nintendo account, then paste the copied link below.";
    el.settingsNintendoIntro.hidden = false;
    el.settingsNintendoCallback.hidden = false;
    el.settingsNintendoCallbackUrl.focus();
    if (loginTab) loginTab.location.href = data.url;
    else window.open(data.url, "_blank");
  } catch (error) {
    nintendoSetupStarted = false;
    el.settingsNintendoCallback.hidden = true;
    loginTab?.close();
    el.settingsNintendoStatus.textContent = error.message;
  }
}

async function finishNintendoConnection() {
  const callbackUrl = el.settingsNintendoCallbackUrl.value.trim();
  if (!callbackUrl) {
    el.settingsNintendoStatus.textContent = "Paste the Nintendo redirect link first.";
    el.settingsNintendoStatus.hidden = false;
    return;
  }
  el.settingsNintendoStatus.textContent = "Connecting Nintendo Account…";
  el.settingsNintendoStatus.hidden = false;
  try {
    const response = await fetch("/api/nintendo-playtime", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "exchange", callbackUrl }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Nintendo sign-in failed.");
    el.settingsNintendoCallbackUrl.value = "";
    setNintendoConnectionState(true, data.accountName);
  } catch (error) {
    el.settingsNintendoStatus.textContent = error.message;
  }
}

async function disconnectNintendoAccount() {
  nintendoSetupStarted = false;
  el.settingsNintendoDisconnect.disabled = true;
  try {
    const response = await fetch("/api/nintendo-playtime", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "disconnect" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not disconnect Nintendo Account.");
    setNintendoConnectionState(false);
  } catch (error) {
    el.settingsNintendoStatus.textContent = error.message;
    el.settingsNintendoStatus.hidden = false;
  } finally {
    el.settingsNintendoDisconnect.disabled = false;
  }
}

async function refreshPsnConnectionStatus() {
  try {
    const response = await fetch("/api/psn-account?action=status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not check PlayStation connection.");
    psnTokenDaysLeft = Number.isFinite(data.tokenDaysLeft) ? Math.max(0, data.tokenDaysLeft) : null;
    setPsnConnectionState(Boolean(data.connected));
  } catch (error) {
    el.settingsPsnStatus.textContent = error.message;
    el.settingsPsnStatus.hidden = false;
  }
}

function psnConnectionNeedsReconnect() {
  return Number.isFinite(psnTokenDaysLeft) && psnTokenDaysLeft < 10;
}

function setPsnConnectionState(connected) {
  if (Number.isFinite(psnTokenDaysLeft)) psnTokenDaysLeft = Math.max(0, psnTokenDaysLeft);
  const accountId = String(state.settings.psnUser || "").trim();
  const daysLeft = Number.isFinite(psnTokenDaysLeft)
    ? ` · ${psnTokenDaysLeft === 0 ? "refresh needed today" : `${psnTokenDaysLeft} ${psnTokenDaysLeft === 1 ? "day" : "days"} until refresh is needed`}`
    : "";
  el.settingsPsnStatus.textContent = connected ? `${accountId ? `Connected to ${accountId}` : "Connected"}${daysLeft}` : "";
  el.settingsPsnStatus.hidden = !connected;
  el.settingsPsnConnect.hidden = connected;
  el.settingsPsnTokenPage.hidden = true;
  el.settingsPsnDisconnect.hidden = !connected;
  el.settingsPsnDisconnect.textContent = tt(psnConnectionNeedsReconnect() ? "Reconnect" : "Disconnect");
  el.settingsPsnIntro.hidden = connected;
  el.settingsPsnCallback.hidden = connected;
  el.settingsPsnPasteInfo.hidden = true;
  el.settingsPsnConfirmInfo.hidden = true;
  el.settingsPsnTokenLabel.hidden = true;
  el.settingsPsnNpsso.hidden = true;
  el.settingsPsnUser.hidden = true;
  el.settingsPsnUserLabel.hidden = true;
  el.settingsPsnConfirm.hidden = true;
}

function beginPsnConnection() {
  el.settingsPsnDisconnect.hidden = true;
  el.settingsPsnStatus.hidden = true;
  el.settingsPsnIntro.hidden = false;
  window.open("https://www.playstation.com/", "_blank", "noopener");
  el.settingsPsnConnect.hidden = true;
  el.settingsPsnCallback.hidden = false;
  el.settingsPsnTokenPage.hidden = false;
  el.settingsPsnNpsso.hidden = true;
  el.settingsPsnPasteInfo.hidden = true;
  el.settingsPsnConfirmInfo.hidden = true;
  el.settingsPsnTokenLabel.hidden = true;
  el.settingsPsnUser.hidden = true;
  el.settingsPsnUserLabel.hidden = true;
  el.settingsPsnConfirm.hidden = true;
}

function openPsnTokenPage() {
  window.open("https://ca.account.sony.com/api/v1/ssocookie", "_blank", "noopener");
  el.settingsPsnPasteInfo.hidden = false;
  el.settingsPsnTokenLabel.hidden = false;
  el.settingsPsnNpsso.hidden = false;
  el.settingsPsnNpsso.focus();
}

function showPsnAccountIdEntry() {
  if (!el.settingsPsnNpsso.value.trim()) return;
  el.settingsPsnIntro.hidden = true;
  el.settingsPsnStatus.textContent = "";
  el.settingsPsnStatus.hidden = true;
  el.settingsPsnTokenPage.hidden = true;
  el.settingsPsnPasteInfo.hidden = true;
  el.settingsPsnTokenLabel.hidden = true;
  el.settingsPsnNpsso.hidden = true;
  el.settingsPsnConfirmInfo.hidden = false;
  el.settingsPsnUser.hidden = false;
  el.settingsPsnUserLabel.hidden = false;
  el.settingsPsnConfirm.hidden = false;
  el.settingsPsnConfirm.disabled = !el.settingsPsnUser.value.trim();
  el.settingsPsnUser.focus();
}

async function finishPsnConnection() {
  const tokenResponse = el.settingsPsnNpsso.value.trim();
  if (!tokenResponse) {
    el.settingsPsnStatus.textContent = "Paste the full PlayStation token response first.";
    el.settingsPsnStatus.hidden = false;
    return;
  }
  const onlineId = el.settingsPsnUser.value.trim();
  if (!onlineId) {
    el.settingsPsnStatus.textContent = "Enter your PlayStation online ID to continue.";
    el.settingsPsnStatus.hidden = false;
    return;
  }
  el.settingsPsnConfirm.disabled = true;
  el.settingsPsnNpsso.disabled = true;
  el.settingsPsnStatus.textContent = "Verifying PlayStation sign-in…";
  el.settingsPsnStatus.hidden = false;
  try {
    const response = await fetch("/api/psn-account", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "connect", tokenResponse }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not connect PlayStation.");
    el.settingsPsnNpsso.value = "";
    state.settings.psnUser = onlineId;
    psnTokenDaysLeft = Number.isFinite(data.tokenDaysLeft) ? Math.max(0, data.tokenDaysLeft) : null;
    persistLocalSettings();
    await persistCloud();
    setPsnConnectionState(true);
  } catch (error) {
    el.settingsPsnStatus.textContent = error?.message || "Could not connect PlayStation.";
    el.settingsPsnStatus.hidden = false;
  } finally {
    el.settingsPsnNpsso.disabled = false;
    el.settingsPsnConfirm.disabled = !el.settingsPsnUser.value.trim();
  }
}

async function disconnectPsnAccount() {
  el.settingsPsnDisconnect.disabled = true;
  try {
    const response = await fetch("/api/psn-account", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "disconnect" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not disconnect PlayStation.");
    psnTokenDaysLeft = null;
    setPsnConnectionState(false);
  } catch (error) {
    el.settingsPsnStatus.textContent = error?.message || "Could not disconnect PlayStation.";
    el.settingsPsnStatus.hidden = false;
  } finally {
    el.settingsPsnDisconnect.disabled = false;
  }
}

async function beginSteamConnection() {
  const loginTab = window.open("about:blank", "_blank");
  if (!loginTab) {
    el.settingsSteamStatus.textContent = "Allow the sign-in popup, then try again.";
    el.settingsSteamStatus.hidden = false;
    return;
  }
  el.settingsSteamConnect.disabled = true;
  el.settingsSteamStatus.textContent = "Opening Steam sign-in…";
  el.settingsSteamStatus.hidden = false;
  try {
    const response = await fetch("/api/steam-login?action=start", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url || !data.state) throw new Error(data.error || "Could not start Steam sign-in.");
    const resultPromise = waitForProviderPopup(loginTab, "gamelist-steam-login", data.state);
    loginTab.location.href = data.url;
    const result = await resultPromise;
    if (result.error) throw new Error(result.error);
    el.settingsSteamUser.value = result.steamId;
    state.settings = normalizeSettings({ ...state.settings, steamUser: result.steamId });
    persistLocalSettings();
    await persistCloud();
    setSteamConnectionState();
    await refreshSteamApiStatus();
  } catch (error) {
    loginTab.close();
    el.settingsSteamStatus.textContent = error?.message || "Steam sign-in failed.";
    el.settingsSteamStatus.hidden = false;
  } finally {
    el.settingsSteamConnect.disabled = false;
  }
}

function setSteamConnectionState() {
  const accountId = String(state.settings.steamUser || "").trim();
  const hasSteamId = Boolean(accountId);
  const connected = hasSteamId && steamApiAccount.available;
  const identity = steamApiAccount.personaName || accountId;
  el.settingsSteamStatus.textContent = connected ? (identity ? `Connected to ${identity}` : "Connected") : "";
  el.settingsSteamStatus.hidden = !connected;
  el.settingsSteamUser.hidden = true;
  el.settingsSteamConnect.hidden = hasSteamId;
  el.settingsSteamDisconnect.hidden = !connected;
  el.settingsSteamApiStatus.textContent = "";
  el.settingsSteamApiStatus.hidden = true;
  el.settingsSteamApiIntro.hidden = connected;
  el.settingsSteamApiSetup.hidden = !hasSteamId || steamApiAccount.available;
}

async function refreshSteamApiStatus() {
  try {
    const steamId = encodeURIComponent(state.settings.steamUser || "");
    const response = await fetch(`/api/steam-account?action=status&steamId=${steamId}`, { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not check Steam API key.");
    steamApiAccount.available = Boolean(data.apiKeyAvailable);
    steamApiAccount.personaName = String(data.personaName || "");
    setSteamConnectionState();
  } catch (error) {
    steamApiAccount.available = false;
    steamApiAccount.personaName = "";
    setSteamConnectionState();
    if (state.settings.steamUser) {
      el.settingsSteamApiStatus.textContent = error?.message || "Could not check Steam API key.";
      el.settingsSteamApiStatus.hidden = false;
    }
  }
}

async function finishSteamApiKeyConnection() {
  const apiKey = el.settingsSteamApiKey.value.trim();
  if (!apiKey) {
    el.settingsSteamApiStatus.textContent = "No Steam API key detected.";
    el.settingsSteamApiStatus.hidden = false;
    return;
  }
  el.settingsSteamApiKey.disabled = true;
  el.settingsSteamApiStatus.textContent = "Checking Steam API key…";
  el.settingsSteamApiStatus.hidden = false;
  try {
    const response = await fetch("/api/steam-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect", apiKey, steamId: state.settings.steamUser }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not connect Steam API key.");
    steamApiAccount.available = true;
    el.settingsSteamApiKey.value = "";
    await refreshSteamApiStatus();
  } catch (error) {
    el.settingsSteamApiStatus.textContent = error?.message || "Could not connect Steam API key.";
    el.settingsSteamApiStatus.hidden = false;
  } finally {
    el.settingsSteamApiKey.disabled = false;
  }
}

async function disconnectSteamAccount() {
  el.settingsSteamDisconnect.disabled = true;
  try {
    const response = await fetch("/api/steam-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disconnect" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not disconnect Steam account.");
    steamApiAccount.available = Boolean(data.apiKeyAvailable);
  } catch (error) {
    el.settingsSteamApiStatus.textContent = error?.message || "Could not disconnect Steam account.";
    el.settingsSteamApiStatus.hidden = false;
    el.settingsSteamDisconnect.disabled = false;
    return;
  }
  state.settings = normalizeSettings({ ...state.settings, steamUser: "" });
  steamApiAccount.personaName = "";
  el.settingsSteamUser.value = "";
  persistLocalSettings();
  await persistCloud();
  setSteamConnectionState();
  el.settingsSteamDisconnect.disabled = false;
}

function setXboxConnectionState() {
  const connected = xboxApiAccount.available;
  el.settingsXboxStatus.textContent = connected ? `Connected to ${state.settings.microsoftUser || "Xbox account"}` : "";
  el.settingsXboxStatus.hidden = !connected;
  el.settingsXboxApiStatus.textContent = "";
  el.settingsXboxApiStatus.hidden = true;
  el.settingsXboxIntro.hidden = connected && xboxApiAccount.available;
  el.settingsMicrosoftUser.hidden = true;
  el.settingsXboxDisconnect.hidden = !connected;
  el.settingsXboxApiSetup.hidden = connected;
}

async function refreshXboxApiStatus() {
  try {
    const response = await fetch("/api/xbox-account?action=status", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not check Xbox API key.");
    xboxApiAccount.available = Boolean(data.apiKeyAvailable);
    setXboxConnectionState();
  } catch (error) {
    xboxApiAccount.available = false;
    setXboxConnectionState();
    if (state.settings.microsoftUser) {
      el.settingsXboxApiStatus.textContent = error?.message || "Could not check Xbox API key.";
      el.settingsXboxApiStatus.hidden = false;
    }
  }
}

async function finishXboxApiKeyConnection() {
  const apiKey = el.settingsXboxApiKey.value.trim();
  if (!apiKey) return;
  el.settingsXboxApiKey.disabled = true;
  el.settingsXboxApiStatus.textContent = "Checking OpenXBL API key…";
  el.settingsXboxApiStatus.hidden = false;
  try {
    const response = await fetch("/api/xbox-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect", apiKey }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not connect OpenXBL API key.");
    el.settingsXboxApiKey.value = "";
    xboxApiAccount.available = true;
    const microsoftUser = String(data.gamertag || data.xuid || "").trim();
    state.settings = normalizeSettings({ ...state.settings, microsoftUser });
    el.settingsMicrosoftUser.value = microsoftUser;
    persistLocalSettings();
    await persistCloud();
    state.integrationStatus = {
      ...(state.integrationStatus || {}),
      OPENXBL_API_KEY: true,
      working: { ...(state.integrationStatus?.working || {}), XBOX: true },
    };
    setXboxConnectionState();
    localStorage.removeItem(ACHIEVEMENT_CACHE_KEY);
    refreshAchievements();
  } catch (error) {
    el.settingsXboxApiStatus.textContent = error?.message || "Could not connect OpenXBL API key.";
    el.settingsXboxApiStatus.hidden = false;
  } finally {
    el.settingsXboxApiKey.disabled = false;
  }
}

async function disconnectXboxAccount() {
  el.settingsXboxDisconnect.disabled = true;
  try {
    const response = await fetch("/api/xbox-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disconnect" }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not disconnect Xbox account.");
    xboxApiAccount.available = false;
    state.integrationStatus = {
      ...(state.integrationStatus || {}),
      OPENXBL_API_KEY: false,
      working: { ...(state.integrationStatus?.working || {}), XBOX: false },
    };
    state.settings = normalizeSettings({ ...state.settings, microsoftUser: "" });
    el.settingsMicrosoftUser.value = "";
    el.settingsXboxApiKey.value = "";
    persistLocalSettings();
    await persistCloud();
    setXboxConnectionState(false);
    refreshAchievements();
  } catch (error) {
    el.settingsXboxApiStatus.textContent = error?.message || "Could not disconnect Xbox account.";
    el.settingsXboxApiStatus.hidden = false;
  } finally {
    el.settingsXboxDisconnect.disabled = false;
  }
}

function waitForProviderPopup(popup, type, state) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new Error("Sign-in timed out. Start again.")), 5 * 60 * 1000);
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== popup || event.data?.type !== type) return;
      if (event.data?.state !== state && !(event.data?.error && !event.data?.state)) return;
      finish(null, event.data);
    };
    const finish = (error, value) => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      if (error) reject(error);
      else resolve(value);
    };
    window.addEventListener("message", onMessage);
  });
}

function renderSettingsDialog() {
  state.settings = normalizeSettings(state.settings);
  el.settingsPsnUser.value = state.settings.psnUser;
  el.settingsMicrosoftUser.value = state.settings.microsoftUser;
  setXboxConnectionState();
  el.settingsSteamUser.value = state.settings.steamUser;
  setSteamConnectionState();
  el.settingsTwitchUser.value = state.settings.twitchUser;
  el.settingsCurrency.value = state.settings.currency;
  el.settingsRegion.value = state.settings.region;
  el.settingsLanguage.innerHTML = languageOptions(state.settings.language, escapeHtml);
  el.settingsLanguage.value = state.settings.language;
  el.settingsDefaultOwner.value = state.settings.defaultOwner;
  const pageIndex = new Map(state.settings.pageOrder.map((key, index) => [key, index]));
  el.settingsLayoutList.innerHTML = [
    settingsLayoutItem("playing", -1, { fixed: true }),
    settingsLayoutItem("latestFinished", -1, { fixed: true }),
    ...state.settings.pageOrder.map((key) => settingsLayoutItem(key, pageIndex.get(key) ?? 0)),
  ].join("");
  el.settingsPreferencesBeforeCurrency.innerHTML = [
    settingsDefaultOrderItem(),
    collectionSettingsMarkup(),
  ].join("");
  el.settingsPreferencesAfterLanguage.innerHTML = [
    settingsWeekStartItem(),
    settingsPrioritizeFinishedStreamItem(),
    settingsHideNonStreamPlayingItem(),
    settingsVisibilityToggle("disable-login-animation", "Disable login animation", state.settings.disableLoginAnimation),
    settingsVisibilityToggle("sounds", "Sounds", !state.settings.disableSounds),
  ].join("");
  el.settingsThemeEditor.innerHTML = themeSettingsContent(state.settings, tt);
  bindThemeSettingsContent(el.settingsThemeEditor, tt);
  document.querySelector("#settingsCsvData").innerHTML = settingsCsvDataItem();
  const isShabiiOwner = isShabiiMainOwner();
  if (el.settingsDevHome) el.settingsDevHome.hidden = !isShabiiOwner;
  const devCategory = el.settingsDialog.querySelector("[data-settings-panel='dev']");
  if (devCategory) devCategory.hidden = isShabiiOwner;
  const devMarkup = settingsDevFeaturesItem("gamelist");
  if (el.settingsDevFeatures) el.settingsDevFeatures.innerHTML = isShabiiOwner ? devMarkup : "";
  if (el.settingsDevPanelFeatures) el.settingsDevPanelFeatures.innerHTML = isShabiiOwner ? "" : devMarkup;
  el.settingsStores.innerHTML = STORE_OPTIONS.map((store) => `
    <label class="check-filter toggle-check settings-store-check">
      <input type="checkbox" value="${escapeHtml(store)}" ${state.settings.stores.includes(store) ? "checked" : ""}>
      <img class="settings-store-icon" src="${escapeHtml(storeIcon(store))}" alt="" aria-hidden="true" loading="lazy">
      <span>${escapeHtml(store)}</span>
    </label>
  `).join("");
  el.settingsStores.querySelectorAll("input[type='checkbox']").forEach((input) => {
    input.addEventListener("change", () => {
      const checked = [...el.settingsStores.querySelectorAll("input[type='checkbox']:checked")];
      if (checked.length <= MAX_PRICE_STORES) return;
      input.checked = false;
    });
  });
  el.settingsLayoutList.querySelectorAll("[data-layout-move]").forEach((button) => {
    button.addEventListener("click", () => moveSettingsLayoutItem(button.dataset.layoutKey, Number(button.dataset.layoutMove)));
  });
  el.settingsLayoutList.querySelectorAll("[data-layout-hidden]").forEach((input) => {
    input.addEventListener("change", () => {
      const hidden = new Set(state.settings.hiddenSections || []);
      if (input.checked) hidden.delete(input.value);
      else hidden.add(input.value);
      state.settings.hiddenSections = [...hidden].filter((key) => LAYOUT_SECTION_KEYS.includes(key));
      renderSettingsDialog();
    });
  });
  el.settingsDialog.querySelector("[data-default-order]")?.addEventListener("change", (event) => {
    state.settings.defaultOrder = event.target.value;
  });
  el.settingsDialog.querySelector("[data-week-start]")?.addEventListener("change", (event) => {
    state.settings.weekStart = normalizeWeekStart(event.target.value);
    renderReleaseCalendar();
  });
  document.querySelector("[data-export-csv='gamelist']")?.addEventListener("click", exportGamelistCsv);
  document.querySelector("[data-import-csv='gamelist']")?.addEventListener("click", importGamelistCsv);
  document.querySelector("[data-add-csv='gamelist']")?.addEventListener("click", addGamelistCsv);
  document.querySelector("[data-export-csv='shelf']")?.addEventListener("click", exportShelfPhysicalCsv);
  document.querySelector("[data-import-csv='shelf']")?.addEventListener("click", importShelfPhysicalCsv);
  document.querySelector("[data-add-csv='shelf']")?.addEventListener("click", addShelfGamesCsv);
  document.querySelector("[data-export-csv='goty']")?.addEventListener("click", exportGameOfTheYearCsv);
  document.querySelector("[data-import-csv='goty']")?.addEventListener("click", importGameOfTheYearCsv);
  applyLanguage();
  syncStyledSelects(el.settingsDialog, { activeValue: null });
}

function settingsLayoutItem(key, index, options = {}) {
  const title = {
    showcase: "Showcase",
    playing: "Currently playing",
    trophies: "Achievements",
    calendar: "Calendar",
    highlights: "Highlights",
    search: "Search",
    gamelist: "Gamelist",
    finished: "Finished games",
    latestFinished: "Last finished",
  }[key] || key;
  const fixed = Boolean(options.fixed);
  const visible = !(state.settings.hiddenSections || []).includes(key);
  return `
    <article class="settings-layout-card ${fixed ? "is-fixed" : ""} ${visible ? "" : "is-hidden-section"}" data-layout-key="${escapeHtml(key)}">
      <strong>${escapeHtml(title)}</strong>
      <div class="settings-layout-actions">
        ${fixed ? `<span class="settings-fixed-label">Fixed</span>` : `
          <button class="icon-button settings-layout-move" type="button" data-layout-key="${escapeHtml(key)}" data-layout-move="-1" ${index === 0 ? "disabled" : ""} title="Move up" aria-label="Move ${escapeHtml(title)} up">${svgAsset("icons/settings/settings-layout-item-2")}</button>
          <button class="icon-button settings-layout-move" type="button" data-layout-key="${escapeHtml(key)}" data-layout-move="1" ${index === state.settings.pageOrder.length - 1 ? "disabled" : ""} title="Move down" aria-label="Move ${escapeHtml(title)} down">${svgAsset("icons/settings/settings-layout-item")}</button>
        `}
        <label class="check-filter toggle-check settings-visible-check settings-layout-visibility" title="${visible ? "Hide" : "Show"} ${escapeHtml(title)}">
          <input type="checkbox" value="${escapeHtml(key)}" data-layout-hidden aria-label="${visible ? "Hide" : "Show"} ${escapeHtml(title)}" ${visible ? "checked" : ""}>
          ${svgAsset("icons/settings/settings-visibility", [visible ? "is-visible" : "is-hidden", visible ? svgAsset("icons/settings/settings-layout-item-4") : svgAsset("icons/settings/settings-layout-item-5")])}
          <span class="settings-visibility-sr-only">${visible ? "Hide" : "Show"} ${escapeHtml(title)}</span>
        </label>
      </div>
    </article>
  `;
}

function moveSettingsLayoutItem(key, delta) {
  const order = [...state.settings.pageOrder];
  const index = order.indexOf(key);
  const nextIndex = index + delta;
  if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return;
  [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
  state.settings.pageOrder = order;
  renderSettingsDialog();
  applyPageOrder();
}

function settingsDefaultOrderItem() {
  const orders = [["custom", "Custom"], ["time", "Time"], ["added", "Last added"], ["name", "Name"], ["platform", "Platform"], ["region", "Region"], ["value", "Value"], ["playtime", "Playtime"], ["rating", "Rating"]];
  return `<article class="settings-layout-card settings-order-card" data-layout-key="default-order"><label class="settings-theme-select"><span>${escapeHtml(tt("Default order"))}</span><select data-default-order aria-label="${escapeHtml(tt("Default list order"))}">${orders.map(([value, label]) => `<option value="${value}" ${state.settings.defaultOrder === value ? "selected" : ""}>${escapeHtml(tt(label))}</option>`).join("")}</select></label></article>`;
}

function settingsWeekStartItem() {
  return `
    <article class="settings-layout-card settings-order-card" data-layout-key="week-start">
      <div class="settings-wire wire-calendar" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
      <label class="settings-theme-select">
        <span>${escapeHtml(tt("Week starts"))}</span>
        <select data-week-start aria-label="${escapeHtml(tt("Calendar week starts on"))}">
          ${WEEK_START_OPTIONS.map(([value, label]) => `<option value="${value}" ${state.settings.weekStart === value ? "selected" : ""}>${escapeHtml(tt(label))}</option>`).join("")}
        </select>
      </label>
    </article>
  `;
}

function settingsPrioritizeFinishedStreamItem() {
  const priority = streamFilterPriorityForSettings(state.settings);
  return `
    <article class="settings-layout-card settings-sync-card" data-layout-key="prioritize-finished-stream">
      <div class="settings-wire wire-finished" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="settings-theme-select settings-stream-filter-priority">
        <span>${escapeHtml(tt("Stream Filter priority"))}</span>
        <div class="settings-check-field">
          <select class="settings-stream-priority-select" data-stream-filter-priority aria-label="${escapeHtml(tt("Stream Filter priority"))}">
            <option value="stream" ${priority === "stream" ? "selected" : ""}>${escapeHtml(tt("Stream games"))}</option>
            <option value="nonstream" ${priority === "nonstream" ? "selected" : ""}>${escapeHtml(tt("Non-stream games"))}</option>
            <option value="all" ${priority === "all" ? "selected" : ""}>${escapeHtml(tt("All games"))}</option>
          </select>
        </div>
      </div>
    </article>
  `;
}

function settingsVisibilityToggle(key, label, checked) {
  return `<article class="settings-layout-card settings-sync-card" data-layout-key="${key}">
    <div class="settings-wire wire-playing" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="settings-theme-select"><span>${escapeHtml(tt(label))}</span>
      <div class="settings-check-field"><label class="check-filter toggle-check settings-visible-check" title="${escapeHtml(tt(label))}">
        <input type="checkbox" data-${key} aria-label="${escapeHtml(tt(label))}" ${checked ? "checked" : ""}>
        <span>${escapeHtml(tt("Enable"))}</span>
      </label></div>
    </div>
  </article>`;
}

function settingsHideNonStreamPlayingItem() {
  return `
    <article class="settings-layout-card settings-sync-card" data-layout-key="hide-non-stream-playing">
      <div class="settings-wire wire-playing" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="settings-theme-select">
        <span>${escapeHtml(tt("Hide non stream playing"))}</span>
        <div class="settings-check-field">
          <label class="check-filter toggle-check settings-visible-check" title="${escapeHtml(tt("Hide non stream playing"))}">
            <input type="checkbox" data-hide-non-stream-playing ${state.settings.hideNonStreamPlaying ? "checked" : ""}>
            <span>${escapeHtml(tt("Enable"))}</span>
          </label>
        </div>
      </div>
    </article>
  `;
}

function settingsCsvDataItem() {
  const rows = [
    ["gamelist", "Gamelist games", "Backlog, Radar, Wishlist, Finished"],
    ["shelf", "Shelf Games"],
    ["goty", "GOTY"],
  ];
  return `
    <article class="settings-layout-card settings-data-card">
      <div class="settings-theme-select settings-csv-groups">
        <div class="settings-csv-row">
          <div class="settings-csv-label"><span>${escapeHtml(tt("Mass delete games"))}</span></div>
          <div class="settings-data-actions"><a class="ghost-button" href="/mass-delete-games.html" target="_blank" rel="noreferrer">${escapeHtml(tt("Manage"))}</a></div>
        </div>
        ${rows.map(([key, label, detail]) => `
          <div class="settings-csv-row">
            <div class="settings-csv-label">
              <span>${escapeHtml(tt(label))}</span>
              ${detail ? `<small class="settings-home-copy">${escapeHtml(tt(detail))}</small>` : ""}
            </div>
            <div class="settings-data-actions ${["gamelist", "shelf"].includes(key) ? "settings-data-actions-add" : ""}">
              <button class="ghost-button" type="button" data-export-csv="${escapeHtml(key)}">${downloadIcon()}${escapeHtml(tt("Export"))}</button>
              <button class="ghost-button" type="button" data-import-csv="${escapeHtml(key)}">${uploadIcon()}${escapeHtml(tt("Import"))}</button>
              ${["gamelist", "shelf"].includes(key) ? `<button class="ghost-button" type="button" data-add-csv="${escapeHtml(key)}">${escapeHtml(tt("Add"))}${plusIcon()}</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    </article>
  `;
}

function settingsDevFeaturesItem(kind) {
  const groups = [
    { label: "Gamelist", links: [
      { href: "/api/gamelist-metadata", label: "Fill metadata" },
      { href: "/api/gamelist-mass-add", label: "Mass Import New Additions" },
    ] },
    { label: "Shelf", links: [
      { href: "/api/shelf-metadata", label: "Fill metadata" },
      { href: "/api/shelf-price-audit", label: "Price audit" },
      { href: "/api/shelf-import-digital", label: "Import Digital from Platforms" },
      { href: "/api/shelf-covers", label: "Mass cover add" },
      { href: "/api/shelf-mass-add", label: "Mass Import New Additions" },
    ] },
    { label: "Diagnostics", links: [
      { href: "/api/secret-status", label: "Integration health" },
      { href: "/dev-sounds.html", label: "Sound lab" },
    ] },
  ];
  const linkMarkup = (link) => `
    <a class="ghost-button settings-dev-link" href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer" data-dev-feature="${escapeHtml(kind)}">
      ${escapeHtml(tt(link.label))}
    </a>
  `;
  return `
    <div class="settings-dev-groups">
      ${groups.map((group) => `
        <section class="settings-dev-group">
          <h4>${escapeHtml(tt(group.label))}</h4>
          <div class="settings-dev-group-links">${group.links.map(linkMarkup).join("")}</div>
        </section>
      `).join("")}
      <section class="settings-dev-group">
        <h4>${escapeHtml(tt("Preferences"))}</h4>
        <div class="settings-dev-group-links settings-dev-preferences">
          <label class="check-filter toggle-check settings-visible-check settings-dev-toggle" title="${escapeHtml(tt("Force cache on page load"))}">
            <input type="checkbox" id="settingsForceCacheOnLoad" ${state.settings.forceCacheOnLoad ? "checked" : ""}>
            <span>${escapeHtml(tt("Force cache on page load"))}</span>
          </label>
          <label class="check-filter toggle-check settings-visible-check settings-dev-toggle" title="${escapeHtml(tt("Always show Game of the year"))}">
            <input type="checkbox" id="settingsGotyAlwaysShow" ${state.settings.gotyAlwaysShow ? "checked" : ""}>
            <span>${escapeHtml(tt("Always show Game of the year"))}</span>
          </label>
        </div>
      </section>
    </div>
  `;
}

const CSV_NUMERIC_FIELDS = new Set(["order", "lengthHours", "finishHours", "replayCount", "numericPrice", "price", "estimatedValue", "purchasePrice"]);

function downloadCsv(records, filename) {
  const csv = recordsToCsv(records);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function recordsToCsv(records) {
  const rows = Array.isArray(records) ? records : [];
  const columns = [...rows.reduce((keys, record) => {
    Object.keys(record || {}).forEach((key) => keys.add(key));
    return keys;
  }, new Set(["id", "title", "platform"]))];
  return [
    columns.map(csvCell).join(","),
    ...rows.map((record) => columns.map((key) => csvCell(record?.[key])).join(",")),
  ].join("\n");
}

function csvCell(value) {
  if (value == null) return "";
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvToObjects(text) {
  const rows = parseCsvRows(text);
  if (!rows.length) return [];
  const headers = rows.shift().map((header) => String(header || "").trim()).filter(Boolean);
  if (!headers.length) return [];
  return rows
    .filter((row) => row.some((cell) => String(cell || "").trim()))
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, parseCsvValue(header, row[index] ?? "")])));
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = String(text || "").replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function parseCsvValue(key, value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if ((text.startsWith("[") && text.endsWith("]")) || (text.startsWith("{") && text.endsWith("}"))) {
    try { return JSON.parse(text); } catch {}
  }
  if (text === "true") return true;
  if (text === "false") return false;
  if (CSV_NUMERIC_FIELDS.has(key) && /^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  return value;
}

function pickCsvFile() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
    input.addEventListener("change", () => resolve(input.files?.[0] || null), { once: true });
    input.click();
  });
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

function csvImportedId(prefix, index) {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${prefix}-csv-${Date.now()}-${index + 1}`;
}

function exportGamelistCsv() {
  downloadCsv(state.games, `gamelist-games-${dateStamp()}.csv`);
  showToast(`Exported ${state.games.length} games.`);
}

async function importGamelistCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast("No games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Import ${rows.length} games from CSV? This replaces the current Gamelist games.`)) return;
    state.games = normalizeGameRecords(rows.map((row, index) => ({
      ...row,
      id: row.id || csvImportedId("gamelist", index),
      pendingCollection: false,
      updatedAt: row.updatedAt || new Date().toISOString(),
    })));
    persistLocal(false);
    await persistCloud();
    render();
    showToast(`Imported ${state.games.length} games.`);
  } catch (error) {
    showToast(error?.message || "CSV import failed.", "error");
  }
}

async function addGamelistCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast("No games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Add ${rows.length} games to the Gamelist? Existing games will be kept.`)) return;
    const usedIds = new Set(state.games.map((game) => String(game.id || "")));
    const now = new Date().toISOString();
    const additions = rows.map((row, index) => {
      let id = String(row.id || "").trim();
      if (!id || usedIds.has(id)) {
        const baseId = csvImportedId("gamelist", index);
        id = baseId;
        let suffix = 1;
        while (usedIds.has(id)) id = `${baseId}-${suffix++}`;
      }
      usedIds.add(id);
      return { ...row, id, updatedAt: row.updatedAt || now };
    });
    state.games = normalizeGameRecords([...state.games, ...additions]);
    persistLocal(false);
    await persistCloud();
    render();
    showToast(`Added ${additions.length} games to the Gamelist.`);
  } catch (error) {
    showToast(error?.message || "Gamelist CSV add failed.", "error");
  }
}

async function shelfPayloadForCsv() {
  return fetch("/api/shelf", { cache: "no-store" })
    .then((response) => response.ok ? response.json() : null)
    .then((data) => ({
      sourceGames: Array.isArray(data?.sourceGames) ? data.sourceGames : [],
      games: Array.isArray(data?.games) ? data.games : [],
      overrides: data?.overrides && typeof data.overrides === "object" ? data.overrides : {},
      layout: data?.layout || null,
      favoriteGameIds: Array.isArray(data?.favoriteGameIds) ? data.favoriteGameIds : [],
    }))
    .catch(() => ({ sourceGames: [], games: [], overrides: {}, layout: null, favoriteGameIds: [] }));
}

function shelfConditionValue(game, key) {
  if (typeof game?.[key] === "boolean") return game[key];
  const old = String(game?.ownership || "").toLowerCase();
  if (key === "game") return true;
  if (key === "box") return /cib|boxed|new/.test(old);
  if (key === "manual") return /cib/.test(old);
  if (key === "other") return /\+/.test(old);
  if (key === "sealed") return /new|sealed/.test(old);
  return false;
}

function shelfCsvRecord(game) {
  const next = { ...game };
  next.game = shelfConditionValue(next, "game");
  next.manual = shelfConditionValue(next, "manual");
  next.box = shelfConditionValue(next, "box");
  next.other = shelfConditionValue(next, "other");
  next.sealed = shelfConditionValue(next, "sealed");
  delete next.ownership;
  return next;
}

function normalizeShelfCsvGame(game) {
  const next = { ...game };
  const hasConditionColumns = ["game", "manual", "box", "other", "sealed"].some((key) => Object.prototype.hasOwnProperty.call(next, key));
  if (hasConditionColumns) {
    next.game = csvBoolean(next.game, true);
    next.manual = csvBoolean(next.manual, false);
    next.box = csvBoolean(next.box, false);
    next.other = csvBoolean(next.other, false);
    next.sealed = csvBoolean(next.sealed, false);
  } else {
    next.game = shelfConditionValue(next, "game");
    next.manual = shelfConditionValue(next, "manual");
    next.box = shelfConditionValue(next, "box");
    next.other = shelfConditionValue(next, "other");
    next.sealed = shelfConditionValue(next, "sealed");
  }
  delete next.ownership;
  delete next.sourceRecord;
  return next;
}

function csvBoolean(value, fallback = false) {
  if (typeof value === "boolean") return value;
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return fallback;
  if (["true", "1", "yes", "y", "on", "x", "checked"].includes(text)) return true;
  if (["false", "0", "no", "n", "off", "unchecked"].includes(text)) return false;
  return fallback;
}

async function exportShelfPhysicalCsv() {
  const data = await shelfPayloadForCsv();
  const records = [
    ...data.sourceGames.map((game) => ({ ...shelfCsvRecord(game), sourceRecord: true })),
    ...data.games.map((game) => ({ ...shelfCsvRecord(game), sourceRecord: false })),
  ];
  downloadCsv(records, `shelf-games-${dateStamp()}.csv`);
  showToast(`Exported ${records.length} Shelf games.`);
}

async function importShelfPhysicalCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast("No Shelf games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Import ${rows.length} Shelf games from CSV? This replaces the current physical and digital Shelf games.`)) return;
    const now = new Date().toISOString();
    const next = await shelfPayloadForCsv();
    next.sourceGames = [];
    next.games = [];
    next.overrides = {};
    rows.forEach((row, index) => {
      const game = normalizeShelfCsvGame({ ...row, id: row.id || csvImportedId("shelf", index), pendingCollection: false, updatedAt: row.updatedAt || now });
      if (row.sourceRecord === true) next.sourceGames.push(game);
      else next.games.push(game);
    });
    const password = sessionStorage.getItem(`${SESSION_KEY}:password`) || "";
    const response = await fetch("/api/shelf", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-edit-password": password },
      body: JSON.stringify(next),
    });
    if (!response.ok) throw new Error("Shelf games could not be imported.");
    showToast(`Imported ${rows.length} Shelf games.`);
  } catch (error) {
    showToast(error?.message || "Shelf games CSV import failed.", "error");
  }
}

async function addShelfGamesCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast("No Shelf games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Add ${rows.length} games to the Shelf? Existing Shelf games will be kept.`)) return;
    const next = await shelfPayloadForCsv();
    const usedIds = new Set([...next.sourceGames, ...next.games].map((game) => String(game.id || "")));
    const now = new Date().toISOString();
    rows.forEach((row, index) => {
      let id = String(row.id || "").trim();
      if (!id || usedIds.has(id)) {
        const baseId = csvImportedId("shelf", index);
        id = baseId;
        let suffix = 1;
        while (usedIds.has(id)) id = `${baseId}-${suffix++}`;
      }
      usedIds.add(id);
      next.games.push(normalizeShelfCsvGame({ ...row, id, updatedAt: row.updatedAt || now }));
    });
    const password = sessionStorage.getItem(`${SESSION_KEY}:password`) || "";
    const response = await fetch("/api/shelf", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-edit-password": password },
      body: JSON.stringify(next),
    });
    if (!response.ok) throw new Error("Shelf games could not be added.");
    showToast(`Added ${rows.length} games to the Shelf.`);
  } catch (error) {
    showToast(error?.message || "Shelf games CSV add failed.", "error");
  }
}

function yearlyStatsCsvRecords() {
  return state.games
    .filter((game) => !game.deletedAt && game.completedAt)
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)) || stringCompare(a.title, b.title))
    .map((game) => ({
      year: completionYear(game),
      id: game.id,
      title: game.title,
      platform: game.platform,
      owners: game.owners || [],
      tags: game.tags || [],
      startedAt: dateOnly(game.startedAt),
      completedAt: dateOnly(game.completedAt),
      lengthHours: game.lengthHours || "",
      finishHours: game.finishHours || "",
      dlc: Boolean(game.dlc),
      replayCount: game.replayCount || "",
      stream: Boolean(game.stream),
      coop: Boolean(game.coop),
      multiplayer: Boolean(game.multiplayer || game.coop),
      platinum: Boolean(game.platinum),
      digital: Boolean(game.digital),
      emulator: Boolean(game.emulator),
    }));
}

function exportYearlyStatsCsv() {
  const records = yearlyStatsCsvRecords();
  downloadCsv(records, `gamelist-finished-games-${dateStamp()}.csv`);
  showToast(`Exported ${records.length} finished game rows.`);
}

async function importYearlyStatsCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast("No finished games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Import ${rows.length} finished game rows? This updates matching games by id, or by title/platform.`)) return;
    const now = new Date().toISOString();
    let changed = 0;
    rows.forEach((row) => {
      const game = gameByCsvRow(row);
      if (!game) return;
      ["startedAt", "completedAt", "lengthHours", "finishHours", "dlc", "replayCount", "owners", "tags", "stream", "coop", "multiplayer", "platinum", "digital", "emulator"].forEach((key) => {
        if (row[key] !== undefined && row[key] !== "") game[key] = row[key];
      });
      markGameEdited(game, now);
      changed += 1;
    });
    if (!changed) {
      showToast("No matching games found for that Finished games CSV.", "error");
      return;
    }
    state.games = normalizeGameRecords(state.games);
    persistLocal(false);
    await persistCloud();
    render();
    showToast(`Imported finished data for ${changed} games.`);
  } catch (error) {
    showToast(error?.message || "Finished games CSV import failed.", "error");
  }
}

async function addFinishedGamesCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    const additions = rows.filter((row) => String(row.title || "").trim() && String(row.completedAt || "").trim());
    if (!additions.length) {
      showToast("No completed games found in that CSV.", "error");
      return;
    }
    if (!window.confirm(`Add ${additions.length} completed games to the Gamelist? Existing games will be kept.`)) return;
    const usedIds = new Set(state.games.map((game) => String(game.id || "")));
    const now = new Date().toISOString();
    const newGames = additions.map((row, index) => {
      const gameRow = { ...row };
      delete gameRow.year;
      let id = String(gameRow.id || "").trim();
      if (!id || usedIds.has(id)) {
        const baseId = csvImportedId("finished", index);
        id = baseId;
        let suffix = 1;
        while (usedIds.has(id)) id = `${baseId}-${suffix++}`;
      }
      usedIds.add(id);
      return { ...gameRow, id, section: "backlog", updatedAt: gameRow.updatedAt || now };
    });
    state.games = normalizeGameRecords([...state.games, ...newGames]);
    persistLocal(false);
    await persistCloud();
    render();
    const skipped = rows.length - additions.length;
    showToast(`Added ${newGames.length} completed games${skipped ? `; skipped ${skipped} incomplete rows` : ""}.`);
  } catch (error) {
    showToast(error?.message || "Finished games CSV add failed.", "error");
  }
}

function gameByCsvRow(row) {
  const id = String(row.id || "").trim();
  if (id) {
    const byId = state.games.find((game) => game.id === id && !game.deletedAt);
    if (byId) return byId;
  }
  const title = normalizeTag(row.title);
  const platform = normalizeTag(row.platform);
  if (!title) return null;
  return state.games.find((game) => !game.deletedAt && normalizeTag(game.title) === title && (!platform || normalizeTag(game.platform) === platform)) || null;
}

function gameOfTheYearCsvRecords() {
  return Object.entries(state.settings.gameOfTheYear || {})
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([year, entry]) => {
      const picks = entry?.picks || {};
      return gameOfTheYearCategoriesForYear(year).map(([category, label], index) => {
        const game = gameById(picks[category]);
        return {
          year,
          category,
          label: tt(label),
          order: index + 1,
          gameId: picks[category] || "",
          title: game?.title || "",
          platform: game?.platform || "",
          published: gameOfTheYearCategoriesValid(picks, gameOfTheYearCategoriesForYear(year), gameOfTheYearCandidateGames(year)),
          updatedAt: entry?.updatedAt || "",
        };
      });
    });
}

function exportGameOfTheYearCsv() {
  const records = gameOfTheYearCsvRecords();
  downloadCsv(records, `gamelist-goty-${dateStamp()}.csv`);
  showToast(tt("Exported {count} GOTY rows.", { count: records.length }));
}

async function importGameOfTheYearCsv() {
  const file = await pickCsvFile();
  if (!file) return;
  try {
    const rows = csvToObjects(await file.text());
    if (!rows.length) {
      showToast(tt("No GOTY picks found in that CSV."), "error");
      return;
    }
    if (!window.confirm(tt("Import GOTY picks from {count} CSV rows? This replaces all saved Games of the year picks.", { count: rows.length }))) return;
    const imported = {};
    rows.forEach((row) => {
      const year = String(row.year || "").match(/\b(19|20)\d{2}\b/)?.[0];
      const category = String(row.category || "").trim();
      if (!year || !GAME_OF_YEAR_CATEGORIES.some(([key]) => key === category)) return;
      const game = gameByCsvRow({ id: row.gameId, title: row.title, platform: row.platform });
      imported[year] ||= { picks: {}, updatedAt: String(row.updatedAt || "") };
      imported[year].picks[category] = game?.id || String(row.gameId || "");
    });
    const years = Object.keys(imported);
    if (!years.length) {
      showToast(tt("No valid GOTY rows found in that CSV."), "error");
      return;
    }
    const now = new Date().toISOString();
    const nextGameOfTheYear = {};
    years.forEach((year) => {
      const picks = Object.fromEntries(GAME_OF_YEAR_CATEGORIES.map(([key]) => [key, imported[year].picks[key] || ""]));
      const candidates = gameOfTheYearCandidateGames(year);
      const categories = gameOfTheYearCategoriesForYear(year, candidates);
      nextGameOfTheYear[year] = {
        picks,
        published: gameOfTheYearCategoriesValid(picks, categories, candidates),
        updatedAt: imported[year].updatedAt || now,
      };
    });
    state.settings = normalizeSettings({ ...state.settings, gameOfTheYear: nextGameOfTheYear });
    years.forEach((year) => {
      if (state.settings.gameOfTheYear?.[year]) {
        const candidates = gameOfTheYearCandidateGames(year);
        state.settings.gameOfTheYear[year].published = gameOfTheYearCategoriesValid(state.settings.gameOfTheYear[year].picks, gameOfTheYearCategoriesForYear(year, candidates), candidates);
      }
    });
    persistLocalSettings();
    await persistCloud();
    render();
    showToast(tt("Imported GOTY picks for {count} years.", { count: years.length }));
  } catch (error) {
    showToast(error?.message || tt("GOTY CSV import failed."), "error");
  }
}

async function saveSettingsFromForm(event, { close = true } = {}) {
  event.preventDefault();
  const previousCurrency = state.settings.currency;
  const previousDefaultOrder = state.settings.defaultOrder;
  const stores = [...el.settingsStores.querySelectorAll("input[type='checkbox']:checked")]
    .map((input) => input.value)
    .filter((store) => STORE_OPTIONS.includes(store))
    .slice(0, MAX_PRICE_STORES);
  const visibleSections = new Set([...el.settingsLayoutList.querySelectorAll("[data-layout-hidden]:checked")].map((input) => input.value));
  const customTheme = readThemeSettingsContent(el.settingsThemeEditor, state.settings);
  state.settings = normalizeSettings({
    ...state.settings,
    hiddenSections: LAYOUT_SECTION_KEYS.filter((key) => !visibleSections.has(key)),
    theme: "custom",
    customTheme,
    defaultOrder: el.settingsDialog.querySelector("[data-default-order]")?.value || state.settings.defaultOrder,
    psnUser: el.settingsPsnUser.value,
    microsoftUser: el.settingsMicrosoftUser.value,
    steamUser: el.settingsSteamUser.value,
    twitchUser: el.settingsTwitchUser.value,
    currency: el.settingsCurrency.value,
    region: el.settingsRegion.value,
    language: el.settingsLanguage.value,
    stores,
    defaultOwner: el.settingsDefaultOwner.value,
    shelfSync: true,

    defaultList: el.settingsDialog.querySelector("[data-default-list]")?.value || "backlog",
    shelfDigitalGames: el.settingsDialog.querySelector("[data-track-digital]")?.checked === true,
    shelfHidePrices: el.settingsDialog.querySelector("[data-collection-prices]")?.checked === false,
    shelfDefaultOrder: el.settingsDialog.querySelector("[data-default-order]")?.value || state.settings.defaultOrder,
    streamFilterPriority: normalizeStreamFilterMode(el.settingsDialog.querySelector("[data-stream-filter-priority]")?.value),
    prioritizeFinishedStream: normalizeStreamFilterMode(el.settingsDialog.querySelector("[data-stream-filter-priority]")?.value) === "stream",
    hideNonStreamPlaying: el.settingsDialog.querySelector("[data-hide-non-stream-playing]")?.checked === true,
    disableLoginAnimation: el.settingsDialog.querySelector("[data-disable-login-animation]")?.checked === true,
    disableSounds: el.settingsDialog.querySelector("[data-sounds]")?.checked === false,
    hideShelf: el.settingsDialog.querySelector("[data-shelf]")?.checked === false,
    weekStart: normalizeWeekStart(el.settingsDialog.querySelector("[data-week-start]")?.value || state.settings.weekStart),
    forceCacheOnLoad: document.querySelector("#settingsForceCacheOnLoad")?.checked === true,
    gotyAlwaysShow: document.querySelector("#settingsGotyAlwaysShow")?.checked === true,
  });
  setSoundsDisabled(state.settings.disableSounds);
  loginAnimation.setDisabled(state.settings.disableLoginAnimation);
  state.completedStreamMode = streamFilterPriorityForSettings(state.settings);
  persistLocalSettings();
  await persistCloud();
  settingsDirty = false;
  settingsSnapshot = JSON.parse(JSON.stringify(state.settings));
  if (close) el.settingsDialog.close();
  state.cardTrophies = {};
  if (previousDefaultOrder !== state.settings.defaultOrder) {
    applyDefaultOrder(state.settings.defaultOrder);
    state.sortTouched = false;
  }
  refreshAchievements();
  render();

  if (previousCurrency !== state.settings.currency) await refreshAllPrices();
  if (!close) finishSettingsExit("back");
}

function renderModeToggle(button, mode) {
  if (button) syncViewModeButton(button, mode, { gridIcon, linesIcon });
}

function syncScrollLock() {
  document.body.classList.toggle("dialog-open", el.dialog.open || el.detailDialog.open || el.historyDialog.open || el.releaseDialog.open || el.platinumDialog.open || Boolean(el.finishedStatsDialog?.open) || Boolean(el.gotyDialog?.open) || Boolean(el.gotyStatsPreviewDialog?.open) || Boolean(el.settingsDialog?.open) || Boolean(el.authDialog?.open) || Boolean(el.updatesDialog?.open) || Boolean(el.finishTimeDialog?.open));
  if (document.body.classList.contains("dialog-open")) pauseAllPlayingTrailers();
  else scheduleFocusedPlayingTrailerUpdate();
  updateScrollTopButton();
}

function handleDetailClose() {
  if (state.detailReturnToHistory) {
    state.detailReturnToHistory = false;
    renderHistoryDialog();
    el.historyDialog.showModal();
    syncScrollLock();
    return;
  }
  syncScrollLock();
}

function renderPlayingSection() {
  const games = visiblePlayingGames();
  games.sort(comparePlayingGames);
  el.playingTitle.textContent = currentlyPlayingTitle(games);
  updatePlayingCountText(games.length);
  renderCompletedStreamToggle();
  el.playingList.innerHTML = "";
  games.forEach((game) => el.playingList.appendChild(cardFor(game, { staticCard: true, imagePriority: "eager" })));
  const twitchCard = mountTwitchPreview(el.playingList, state.settings.twitchUser, games.some((game) => game.stream));
  el.playingSection.classList.toggle("playing-single", games.length + Number(Boolean(twitchCard)) === 1);
  preloadPausedActivityTrailers(el.playingList, escapeHtml);
  bindPlayingTrailerFocus();
  renderPlayingFinished();
  const hidden = new Set(normalizeSettings(state.settings).hiddenSections);
  el.playingCurrent.hidden = hidden.has("playing") || !games.length;
  el.playingSection.hidden = el.playingCurrent.hidden && el.playingFinished.hidden;
  settleAfterImages(el.playingList);
  schedulePlayingCardHeightSync();
  scheduleRenderSettle("playing");
  requestAnimationFrame(updatePlayingSliderControls);
  scheduleFocusedPlayingTrailerUpdate();
}

function currentlyPlayingTitle(games) {
  return tt(games.length && games.every((game) => game.stream) ? "Currently streaming" : "Currently playing");
}

function playingCountText(count) {
  return tt("Playing {count} {item}", { count, item: tt(count === 1 ? "game" : "games") });
}

function mobilePlayingCountText(count) {
  return tt("{count} {item}", { count, item: tt(count === 1 ? "game" : "games") });
}

function updatePlayingCountText(count = visiblePlayingGames().length) {
  if (!el.playingCount) return;
  el.playingCount.textContent = window.matchMedia("(max-width: 689px)").matches
    ? mobilePlayingCountText(count)
    : playingCountText(count);
}

function visiblePlayingGames() {
  let games = activeGames().filter((game) => game.playing);
  if (!state.canEdit && state.settings.hideNonStreamPlaying) games = games.filter((game) => game.stream);
  const filteredGames = games.filter((game) => streamFilterModeMatches(game, state.completedStreamMode));
  return filteredGames.length || normalizeStreamFilterMode(state.completedStreamMode) === "all" ? filteredGames : games;
}

function finishedStreamFilterMatches(game) {
  return streamFilterModeMatches(game, state.completedStreamMode);
}

function normalizeStreamFilterMode(value) {
  return STREAM_FILTER_MODES.includes(value) ? value : "all";
}

function streamFilterPriorityForSettings(settings = {}) {
  const explicit = normalizeStreamFilterMode(settings.streamFilterPriority);
  if (settings.streamFilterPriority != null) return explicit;
  return settings.prioritizeFinishedStream === true ? "stream" : explicit;
}

function streamFilterModeMatches(game, mode = "all") {
  const normalized = normalizeStreamFilterMode(mode);
  if (normalized === "stream") return Boolean(game?.stream);
  if (normalized === "nonstream") return !game?.stream;
  return true;
}

function cycleCompletedStreamMode() {
  const mode = normalizeStreamFilterMode(state.completedStreamMode);
  state.completedStreamMode = mode === "all" ? "stream" : mode === "stream" ? "nonstream" : "all";
  state.completedVisiblePages = 1;
  renderPlayingSection();
  renderCompleted();
  renderPlayingFinished();
}

function finishedGamesForCurrentView() {
  return state.games.filter((game) => !game.deletedAt && game.completedAt && finishedStreamFilterMatches(game));
}

function finishedStatsBaseGames() {
  return state.games.filter((game) => !game.deletedAt
    && game.completedAt
    && streamFilterModeMatches(game, state.finishedStatsStreamMode));
}

function renderCompletedStreamToggle() {
  renderStreamFilterToggle(el.playingStreamToggleButton, { hidden: !hasStreamGameInLog() });
  if (!el.completedStreamToggleButton) return;
  renderStreamFilterToggle(el.completedStreamToggleButton, { hidden: !hasStreamGameInLog(), tooltip: false });
}

function hasStreamGameInLog() {
  return state.games.some((game) => !game.deletedAt && game.stream);
}

function renderStreamFilterToggle(button, { hidden = false, tooltip = true } = {}) {
  if (!button) return;
  const mode = normalizeStreamFilterMode(state.completedStreamMode);
  button.hidden = hidden;
  button.classList.toggle("active", mode !== "all");
  button.classList.toggle("is-all-games", mode === "all");
  button.classList.toggle("is-non-stream", mode === "nonstream");
  button.innerHTML = mode === "all" ? allGamesIcon() : mode === "stream" ? streamPlayIcon() : streamPlayOffIcon();
  const tooltipText = tt("Filter between stream and non-stream games");
  if (!tooltip) {
    button.removeAttribute("title");
    button.removeAttribute("data-tooltip");
  } else if (window.matchMedia("(min-width: 690px)").matches) {
    button.removeAttribute("title");
    button.dataset.tooltip = tooltipText;
  } else {
    button.setAttribute("title", tooltipText);
    button.removeAttribute("data-tooltip");
  }
  button.setAttribute("aria-label", tooltipText);
  button.setAttribute("aria-pressed", mode === "all" ? "false" : "true");
}

function renderPlayingFinished() {
  const games = finishedGamesForCurrentView()
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)) || stringCompare(a.title, b.title))
    .slice(0, 15);
  el.playingFinished.hidden = (state.settings.hiddenSections || []).includes("latestFinished") || !games.length;
  el.playingFinishedList.innerHTML = games.map((game) => {
    const achievementProgress = achievementProgressForGame(game);
    const progress = achievementProgress ? achievementProgressPercent(achievementProgress) : 0;
    const badges = `${completedOwnerBadges(game)}${completedBadges(game, { includePsn: false })}`;
    return finishedGameMarkup({ id: game.id, title: game.title, cover: game.cover || platformLogo(game.platform || "PS5"), completedClass: game.platinum ? "completed-trophy-card" : "", itemClass: ownerCardClass(game), badges, dateText: finishedDateText(game), progress: achievementProgress ? progress : null, escape: escapeHtml });
  }).join("");
  el.playingFinishedList.querySelectorAll(".playing-finished-game").forEach((button) => {
    button.addEventListener("click", (event) => {
      if (event.target.closest("strong")) {
        scrollToFinishedSection();
        return;
      }
      openDetail(button.dataset.id);
    });
  });
  settleAfterImages(el.playingFinishedList);
  requestAnimationFrame(updatePlayingFinishedEdges);
}

function renderGameOfTheYear() {
  syncMobileDockGoty();
  if (!el.gotySection) return;
  const years = gameOfTheYearYears();
  if (!gameOfTheYearVisible() || !years.length) {
    el.gotySection.hidden = true;
    return;
  }
  if (!years.includes(state.gotyYear)) state.gotyYear = years.includes(currentGameOfTheYear()) ? currentGameOfTheYear() : years[0];
  const year = state.gotyYear;
  const entry = state.settings.gameOfTheYear?.[year] || {};
  const picks = entry.picks || {};
  const candidates = gameOfTheYearCandidateGames(year);
  const statsGames = gameOfTheYearFinishedStatsGames(year);
  const activeCategories = gameOfTheYearCategoriesForYear(year, candidates);
  const categories = GAME_OF_YEAR_CATEGORIES;
  const candidateIds = new Set(candidates.map((game) => game.id));
  el.gotySection.hidden = false;
  const mobileTitle = window.matchMedia("(max-width: 689px)").matches;
  const sectionTitle = mobileTitle
    ? `<span class="goty-title-label">${escapeHtml(tt("My GOTYs {year}", { year: "" }).trim())}</span><span class="goty-title-year">${escapeHtml(year)}</span>`
    : `<span>${escapeHtml(tt("My Games of the year {year}", { year }))}</span>`;
  el.gotyTitle.classList.toggle("goty-mobile-title", mobileTitle);
  el.gotyTitle.innerHTML = `${trophyIcon()}${sectionTitle}`;
  el.gotyYearSelect.innerHTML = years.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
  el.gotyYearSelect.value = year;
  syncStyledSelect(el.gotyYearSelect, { activeValue: null });
  if (el.gotyYearCount) {
    const count = statsGames.length;
    const playtime = formatPlaytimeTotal(totalPlaytimeHours(statsGames)).toLowerCase();
    el.gotyYearCount.textContent = [
      tt("{count} games played", { count }),
      playtime ? tt("{playtime} year playtime", { playtime }) : "",
    ].filter(Boolean).join(" · ");
  }
  const canEditCurrent = state.canEdit && year === currentGameOfTheYear();
  el.gotyEditButton.hidden = !canEditCurrent;
  el.gotyEditButton.innerHTML = pencilIcon();
  el.gotyEditButton.title = tt("Edit");
  el.gotyEditButton.setAttribute("aria-label", tt("Edit"));
  el.gotySaveButton.hidden = !gameOfTheYearCategoriesValid(picks, activeCategories, candidates);
  el.gotySaveButton.innerHTML = downloadIcon();
  el.gotySaveButton.title = tt("Download");
  el.gotySaveButton.setAttribute("aria-label", tt("Download"));
  const gotyCards = categories.map(([key, label]) => {
    const labelText = tt(label);
    const game = gameById(picks[key]);
    const isFilled = Boolean(game && candidateIds.has(game.id) && gameOfTheYearGameAllowedForCategory(game, key));
    return { key, labelText, game, isFilled };
  }).filter(({ isFilled }) => isFilled);
  const wrappedColumns = gotyCards.length > 2 ? Math.min(3, Math.ceil(gotyCards.length / 2)) : Math.max(1, gotyCards.length);
  el.gotyGrid.style.setProperty("--goty-card-count", String(Math.max(1, gotyCards.length)));
  el.gotyGrid.style.setProperty("--goty-wrapped-columns", String(wrappedColumns));
  el.gotyGrid.style.setProperty("--goty-bottom-start", String(wrappedColumns - gotyCards.length % wrappedColumns + 1));
  el.gotyGrid.hidden = !gotyCards.length;
  el.gotyGrid.innerHTML = gotyCards.map(({ labelText, game }, index) => {
    const edgeClass = index >= gotyCards.length - 2 ? "goty-card-edge-right" : index === 0 ? "goty-card-edge-left" : "";
    const bottomStartClass = index === gotyCards.length - gotyCards.length % wrappedColumns && gotyCards.length % wrappedColumns ? "goty-card-centered-row-start" : "";
    const cover = coverDisplayUrl(game.cover || "") || platformLogo(game.platform || "PS5");
    return `
      <button class="goty-card ${edgeClass} ${bottomStartClass}" type="button" data-id="${escapeHtml(game.id)}" aria-label="${escapeHtml(`${labelText}: ${game.title}`)}">
        <span class="goty-category">${escapeHtml(labelText)}</span>
        <span class="goty-cover"><img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async"></span>
        ${gameOfTheYearHoverInfo(game, "goty-hover-info")}
      </button>
    `;
  }).join("");
  el.gotyGrid.querySelectorAll(".goty-card[data-id]").forEach((button) => {
    button.addEventListener("click", () => openDetail(button.dataset.id));
  });
}

function maybePromptGameOfTheYear() {
  if (!state.canEdit || state.gotyPromptShown || !gameOfTheYearVisible()) return;
  const year = currentGameOfTheYear();
  const candidates = gameOfTheYearCandidateGames(year);
  if (!candidates.length) return;
  if (gameOfTheYearCategoriesValid(state.settings.gameOfTheYear?.[year]?.picks || {}, gameOfTheYearCategoriesForYear(year, candidates), candidates)) return;
  state.gotyPromptShown = true;
  window.setTimeout(() => showGameOfTheYearCallout(year), 300);
}

function openGameOfTheYearDialog(year = currentGameOfTheYear(), options = {}) {
  if (!options.force && (!state.canEdit || year !== currentGameOfTheYear())) return false;
  const games = sortedGameOfTheYearChoices(gameOfTheYearCandidateGames(year));
  if (!games.length) {
    showToast(tt("No finished or currently playing games found."), "error");
    return false;
  }
  state.gotyYear = String(year);
  el.gotyForm.dataset.gotyYear = String(year);
  const entry = state.settings.gameOfTheYear?.[year] || {};
  const shouldAutofillPicks = options.autoPick && gameOfTheYearAutofillUsesRatings(games);
  const picks = shouldAutofillPicks ? gameOfTheYearAutoPicks(year, games, entry.picks || {}) : { ...(entry.picks || {}) };
  const dialogTitle = window.matchMedia("(max-width: 520px)").matches ? tt("GOTYs {year}", { year }) : tt("Games of the year {year}", { year });
  el.gotyDialogTitle.innerHTML = `${trophyIcon()} <span>${escapeHtml(dialogTitle)}</span>`;
  const copy = el.gotyForm.querySelector(".goty-dialog-copy");
  if (copy) {
    copy.textContent = shouldAutofillPicks
      ? tt("We guessed your picks. Review each category and change anything you want.")
      : tt("Choose one finished game for every category.");
  }
  if (el.gotyPickerOrder) {
    state.gotyPickerOrder = normalizeGameOfTheYearPickerOrder(state.gotyPickerOrder || gotyOrderForDefault(state.settings.defaultOrder));
    el.gotyPickerOrder.value = state.gotyPickerOrder;
    syncStyledSelect(el.gotyPickerOrder, { activeValue: null });
  }
  if (el.gotyResetButton) el.gotyResetButton.innerHTML = trashIcon();
  renderGameOfTheYearPicker(games, picks);
  try {
    if (!el.gotyDialog.open) el.gotyDialog.showModal();
  } catch (error) {
    try {
      if (!el.gotyDialog.open) el.gotyDialog.show();
    } catch (fallbackError) {
      console.error("Unable to open Games of the year dialog", fallbackError || error);
      showToast(tt("Could not open Game of the year picks."), "error");
      return false;
    }
  }
  el.mobileDockGoty?.classList.add("is-active");
  syncScrollLock();
  return true;
}

async function openGameOfTheYearDialogWithAutofillLoading(year = currentGameOfTheYear(), options = {}) {
  const candidates = gameOfTheYearCandidateGames(year);
  if (options.autoPick) {
    await showGameOfTheYearAutofillLoading(candidates);
  }
  if (!options.skipStatsPreview && shouldShowGameOfTheYearStatsPreview(candidates)) {
    return openGameOfTheYearStatsPreview(year, options);
  }
  return openGameOfTheYearDialog(year, options);
}

function shouldShowGameOfTheYearStatsPreview(games = []) {
  return Array.isArray(games) && games.some((game) => !game?.dlc);
}

function gameOfTheYearPlaytimeGames(games = []) {
  return [...games]
    .filter((game) => statsPlaytimeHours(game) > 0)
    .sort((a, b) => statsPlaytimeHours(b) - statsPlaytimeHours(a) || stringCompare(a.title, b.title));
}

function openGameOfTheYearStatsPreview(year = currentGameOfTheYear(), options = {}) {
  const games = gameOfTheYearFinishedStatsGames(year);
  const playtimeGames = gameOfTheYearPlaytimeGames(games);
  state.gotyYear = String(year);
  el.gotyStatsPreviewDialog.dataset.gotyYear = String(year);
  el.gotyStatsPreviewBrow.textContent = tt("Before your picks");
  el.gotyStatsPreviewTitle.innerHTML = `${trophyIcon()} <span>${escapeHtml(tt("Your {year} games", { year }))}</span>`;
  el.gotyStatsPreviewBody.innerHTML = gameOfTheYearStatsPreviewMarkup(year, games, playtimeGames, state.topGamesCarouselMode);
  const willAutofillPicks = options.autoPick && gameOfTheYearAutofillUsesRatings(sortedGameOfTheYearChoices(gameOfTheYearCandidateGames(year)));
  el.gotyStatsPreviewContinueButton.textContent = tt(willAutofillPicks ? "See your games of the year" : "Choose your games of the year");
  bindGameOfTheYearStatsPreviewCarousel(year, options);
  bindFinishedStatsMobileOverlays(el.gotyStatsPreviewBody, el.gotyStatsPreviewDialog);
  bindFinishedStatsDesktopOverlays(el.gotyStatsPreviewDialog, el.gotyStatsPreviewBody);
  try {
    if (!el.gotyStatsPreviewDialog.open) el.gotyStatsPreviewDialog.showModal();
  } catch (error) {
    try {
      if (!el.gotyStatsPreviewDialog.open) el.gotyStatsPreviewDialog.show();
    } catch (fallbackError) {
      console.error("Unable to open Games of the year stats preview", fallbackError || error);
      return openGameOfTheYearDialog(year, options);
    }
  }
  syncScrollLock();
  return true;
}

function gameOfTheYearStatsPreviewMarkup(year, games = [], playtimeGames = gameOfTheYearPlaytimeGames(games), mode = "time") {
  const platforms = countBy(games, statsPlatformLabel);
  const tags = countTags(games);
  const totalPlaytime = totalPlaytimeHours(games);
  const completed = finishedStatsCompleted(String(year));
  const coopGames = games.filter((game) => game.coop);
  const normalizedMode = normalizeTopGamesCarouselMode(mode);
  const showTopGamesCarousel = playtimeGames.length >= 5;
  const topGames = showTopGamesCarousel ? finishedStatsTopGames(games, normalizedMode) : [];
  const kpis = [
    statsKpiCard(tt("Games played"), games.length, statsGameList(games), { tone: "finished" }),
    totalPlaytime ? statsKpiCard(tt("Year playtime"), formatPlaytimeTotal(totalPlaytime), statsPlaytimeGameList(playtimeGames), { tone: "playtime", valueHtml: playtimeKpiValue(totalPlaytime) }) : "",
    completed.length ? statsKpiCard(tt("Completed games"), completed.length, statsCompletedGameList(completed), { tone: "completed", icon: trophyIcon() }) : "",
    coopGames.length ? statsKpiCard(tt("CoOp games"), coopGames.length, statsGameList(coopGames), { tone: "coop", icon: coopIcon() }) : "",
  ].filter(Boolean);
  return `
    ${showTopGamesCarousel ? `
      <section class="goty-stats-preview-playtime">
        ${topGamesCarouselHeaderMarkup(normalizedMode, "goty")}
        <div class="goty-stats-preview-strip">
          <div class="goty-stats-preview-list">${topGames.map((game) => gameOfTheYearStatsPreviewCard(game, normalizedMode, year)).join("")}</div>
        </div>
      </section>
    ` : ""}
    <section class="finished-stats-kpis ${kpis.length === 3 ? "is-grid-3" : ""}">${kpis.join("")}</section>
    <section class="finished-stats-charts goty-stats-preview-charts">
      ${statsDonutCard(tt("Platform breakdown"), platforms, "platform", platforms.length, games)}
      ${statsDonutCard(tt("Categories"), tags, "category", Math.min(6, tags.length), games)}
    </section>
    <section class="finished-stats-months">
      <h3>${escapeHtml(tt("Graph by month"))}</h3>
      <div class="finished-stats-period-grid">${gameOfTheYearStatsPreviewMonthBars(games, year)}</div>
    </section>
  `;
}

function gameOfTheYearStatsPreviewCard(game, mode = "time", year = "") {
  const cover = coverDisplayUrl(game.cover || "") || platformLogo(game.platform || "PS5");
  const gameYear = releaseYear(game);
  const yearBadge = year && gameYear && gameYear !== String(year)
    ? `<span class="goty-choice-year">${escapeHtml(gameYear)}</span>`
    : "";
  const hours = statsPlaytimeHours(game);
  const normalizedMode = normalizeTopGamesCarouselMode(mode);
  const lowerPill = normalizedMode === "grade" ? ratingScoreBadge(game) : `<span class="goty-stats-preview-time" style="${escapeHtml(timePillStyle(hours))}">${clockIcon()}<span>${escapeHtml(formatPlaytimeTotal(hours))}</span></span>`;
  const playModeBadge = game.coop ? coopBadge() : (game.multiplayer ? multiplayerBadge() : "");
  return `
    <article class="goty-stats-preview-card">
      <span class="goty-choice-cover"><img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async">${yearBadge}</span>
      <span class="goty-choice-title">
        <strong data-full-title="${escapeHtml(game.title)}">${escapeHtml(game.title)}</strong>
        <span class="goty-stats-preview-badges">${platformBadge(game.platform)}</span>
        <span class="goty-stats-preview-time-row">${lowerPill}${playModeBadge}</span>
      </span>
    </article>
  `;
}

function gameOfTheYearStatsPreviewMonthBars(games = [], year = "") {
  const order = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const counts = new Map();
  games.forEach((game) => {
    const label = monthShortName(game.completedAt || game.startedAt || game.updatedAt || game.createdAt);
    if (!label || label === "Unknown") return;
    const bucket = counts.get(label) || [];
    bucket.push(game);
    counts.set(label, bucket);
  });
  const max = Math.max(1, ...order.map((label) => counts.get(label)?.length || 0));
  return order.map((label, index) => {
    const monthGames = counts.get(label) || [];
    const activeGames = statsGamesActiveInMonth(games, label, year);
    const edgeClass = index === 0 ? " is-start-edge" : (index === order.length - 1 ? " is-end-edge" : "");
    const displayGames = activeGames.length ? activeGames : monthGames;
    return `<div class="finished-stats-month${edgeClass}" title="${escapeHtml(`${fullMonthName(label)}: ${monthGames.length}`)}" ${displayGames.length ? `data-stats-overlay-title="${escapeHtml(fullMonthName(label))}"` : ""}><span>${escapeHtml(tt(label))}</span><em style="--month:${monthGames.length / max};--platform-bar:${statsPlatformBar(displayGames)}"></em><strong>${monthGames.length}</strong>${displayGames.length ? `<span class="finished-stats-breakdown">${statsGameList(displayGames)}</span>` : ""}</div>`;
  }).join("");
}

function bindGameOfTheYearStatsPreviewCarousel(year = currentGameOfTheYear(), options = {}) {
  const select = el.gotyStatsPreviewBody.querySelector("[data-top-games-mode]");
  select?.addEventListener("change", () => {
    state.topGamesCarouselMode = normalizeTopGamesCarouselMode(select.value);
    openGameOfTheYearStatsPreview(year, options);
  });
  syncStyledSelect(select);
  const list = el.gotyStatsPreviewBody.querySelector(".goty-stats-preview-list");
  const strip = el.gotyStatsPreviewBody.querySelector(".goty-stats-preview-strip");
  const update = () => {
    const maxScroll = Math.max(0, (list?.scrollWidth || 0) - (list?.clientWidth || 0) - 1);
    const hasOverflow = maxScroll > 2;
    strip?.classList.toggle("no-overflow", !hasOverflow);
    strip?.classList.toggle("at-start", !hasOverflow || list.scrollLeft <= 2);
    strip?.classList.toggle("at-end", !hasOverflow || list.scrollLeft >= maxScroll);
    el.gotyStatsPreviewBody.querySelectorAll(".goty-stats-preview-nav").forEach((button) => {
      const direction = Number(button.dataset.gotyPreviewScroll || 1);
      button.disabled = !hasOverflow || (direction < 0 ? list.scrollLeft <= 2 : list.scrollLeft >= maxScroll);
    });
  };
  el.gotyStatsPreviewBody.querySelectorAll(".goty-stats-preview-nav").forEach((button) => {
    button.addEventListener("click", () => {
      if (!list) return;
      const card = list.querySelector(".goty-stats-preview-card");
      const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
      const step = card ? card.getBoundingClientRect().width + gap : list.clientWidth;
      list.scrollBy({ left: Number(button.dataset.gotyPreviewScroll || 1) * step, behavior: "smooth" });
      window.setTimeout(update, 220);
    });
  });
  list?.addEventListener("scroll", update, { passive: true });
  update();
}

function gameOfTheYearAutofillUsesRatings(games = []) {
  return games.some((game) => ratingScoreValue(game) != null || normalizeGameRatings(game?.ratings).soundtrack > 0);
}

function showGameOfTheYearAutofillLoading(games = []) {
  document.querySelector(".goty-loading-overlay")?.remove();
  document.body.classList.remove("goty-loading-active");
  const overlay = document.createElement("div");
  overlay.className = "goty-loading-overlay";
  document.body.classList.add("goty-loading-active");
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  const messages = [
    tt("Calculating your Games of the year..."),
    tt("Comparing your ratings..."),
    tt("Finding the strongest contenders..."),
    tt("Gotta go fast!"),
    tt("Checking category fit..."),
    tt("Let's go!"),
    tt("Preparing your picks..."),
  ];
  const flightGames = sortedGameOfTheYearChoices(games).slice(0, 24);
  const flightMarkup = flightGames.map((game, index) => {
    const angle = (index / Math.max(1, flightGames.length)) * Math.PI * 2 - Math.PI / 2;
    const radiusX = 180 + (index % 3) * 24;
    const radiusY = 88 + (index % 4) * 8;
    const ringX = Math.cos(angle) * (58 + (index % 2) * 8);
    const ringY = Math.sin(angle) * (30 + (index % 3) * 5);
    const fromX = Math.cos(angle) * radiusX;
    const fromY = Math.min(Math.sin(angle) * radiusY, 44);
    const cover = coverDisplayUrl(game.cover || "") || platformLogo(game.platform || "PS5");
    return `<span class="goty-loading-game" style="--from-x:${fromX.toFixed(1)}px;--from-y:${fromY.toFixed(1)}px;--ring-x:${ringX.toFixed(1)}px;--ring-y:${ringY.toFixed(1)}px;--delay:${(index * 90).toFixed(0)}ms"><img src="${escapeHtml(cover)}" alt=""></span>`;
  }).join("");
  overlay.innerHTML = `
    <div class="goty-loading-window" aria-label="${escapeHtml(messages[0])}">
      <span class="goty-loading-flight" aria-hidden="true">${flightMarkup}</span>
      <span class="goty-loading-icon" aria-hidden="true">${trophyIcon()}</span>
      <strong>${escapeHtml(messages[0])}</strong>
      <em class="goty-loading-bar" aria-hidden="true"></em>
    </div>
  `;
  document.body.appendChild(overlay);
  const text = overlay.querySelector("strong");
  const windowNode = overlay.querySelector(".goty-loading-window");
  let index = 0;
  const timer = window.setInterval(() => {
    index = (index + 1) % messages.length;
    if (text) text.textContent = messages[index];
    if (windowNode) windowNode.setAttribute("aria-label", messages[index]);
  }, 820);
  requestAnimationFrame(() => overlay.classList.add("visible"));
  return new Promise((resolve) => {
    window.setTimeout(() => {
      window.clearInterval(timer);
      if (overlay.isConnected) playUiSound("congrats");
      overlay.classList.remove("visible");
      window.setTimeout(() => {
        overlay.remove();
        document.body.classList.remove("goty-loading-active");
        resolve();
      }, 240);
    }, 3800);
  });
}

function renderGameOfTheYearPicker(games, picks) {
  hideGameOfTheYearTitleOverlay();
  const year = el.gotyForm.dataset.gotyYear || currentGameOfTheYear();
  const categories = gameOfTheYearCategoriesForYear(year, games);
  const allowRepeats = games.length < 6;
  const activeKeys = new Set(categories.map(([key]) => key));
  const pickedIds = new Set(categories.map(([key]) => {
    const game = games.find((item) => item.id === picks[key]);
    return game && gameOfTheYearGameAllowedForCategory(game, key) ? game.id : "";
  }).filter(Boolean));
  el.gotyPickerGrid.innerHTML = categories.map(([key, label]) => {
    const labelText = tt(label);
    const selectedId = picks[key] || "";
    const pickedElsewhere = allowRepeats ? new Set() : new Set([...pickedIds].filter((id) => id !== selectedId));
    const categoryGames = gameOfTheYearChoicesForCategory(key, games);
    const selectedGame = categoryGames.find((game) => game.id === selectedId);
    const choices = categoryGames.filter((game) => game.id !== selectedId);
    return `
    <section class="goty-picker-field" data-goty-category="${escapeHtml(key)}">
      <div class="goty-picker-head">
        <span class="goty-picker-category">${escapeHtml(labelText)}${gameOfTheYearCategoryOptional(key) ? ` <small class="goty-picker-optional">(${escapeHtml(tt("Optional"))})</small>` : ""}</span>
        <strong>${selectedGame ? escapeHtml(selectedGame.title) : ""}</strong>
        <div class="goty-picker-navs">
          <button class="icon-button playing-slider-button goty-choice-nav" type="button" data-goty-scroll="-1" title="${escapeHtml(tt("Previous games"))}" aria-label="${escapeHtml(tt("Previous games"))}">${gotyPickerArrowIcon("left")}</button>
          <button class="icon-button playing-slider-button goty-choice-nav" type="button" data-goty-scroll="1" title="${escapeHtml(tt("Next games"))}" aria-label="${escapeHtml(tt("Next games"))}">${gotyPickerArrowIcon("right")}</button>
        </div>
      </div>
      <div class="goty-choice-strip">
        ${selectedGame ? `<div class="goty-choice-selected">${gameOfTheYearChoiceCard(selectedGame, true, false, year)}</div>` : ""}
        <div class="goty-choice-list">
          ${choices.map((game) => gameOfTheYearChoiceCard(game, false, pickedElsewhere.has(game.id), year)).join("")}
        </div>
      </div>
    </section>
  `;
  }).join("");
  el.gotyPickerGrid.querySelectorAll(".goty-choice-card").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled || button.classList.contains("is-unavailable")) return;
      const field = button.closest(".goty-picker-field");
      const category = field.dataset.gotyCategory;
      if (!activeKeys.has(category)) return;
      const gameId = button.dataset.gameId || "";
      picks[category] = picks[category] === gameId ? "" : gameId;
      renderGameOfTheYearPicker(games, picks);
    });
  });
  el.gotyPickerGrid.querySelectorAll(".goty-choice-title strong").forEach((title) => {
    title.classList.toggle("is-overflowing", title.scrollWidth > title.clientWidth + 1);
    title.addEventListener("pointerenter", () => showGameOfTheYearTitleOverlay(title));
    title.addEventListener("focus", () => showGameOfTheYearTitleOverlay(title));
    title.addEventListener("pointerleave", hideGameOfTheYearTitleOverlay);
    title.addEventListener("blur", hideGameOfTheYearTitleOverlay);
  });
  el.gotyPickerGrid.querySelectorAll(".goty-choice-nav").forEach((button) => {
    button.addEventListener("click", () => {
      const field = button.closest(".goty-picker-field");
      const list = field?.querySelector(".goty-choice-list");
      const card = list?.querySelector(".goty-choice-card");
      if (!list) return;
      const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
      const step = card ? card.getBoundingClientRect().width + gap : list.clientWidth;
      list.scrollBy({ left: Number(button.dataset.gotyScroll || 1) * step, behavior: "smooth" });
      window.setTimeout(() => updateGameOfTheYearPickerNav(field), 220);
    });
  });
  el.gotyPickerGrid.querySelectorAll(".goty-picker-field").forEach((field) => {
    const list = field.querySelector(".goty-choice-list");
    list?.addEventListener("scroll", () => updateGameOfTheYearPickerNav(field), { passive: true });
    updateGameOfTheYearPickerNav(field);
  });
}

function sortedGameOfTheYearChoices(games) {
  const order = normalizeGameOfTheYearPickerOrder(state.gotyPickerOrder || gotyOrderForDefault(state.settings.defaultOrder));
  return [...games].sort((a, b) => {
    if (order === "name") return stringCompare(a.title, b.title) || gameOfTheYearTimeValue(b) - gameOfTheYearTimeValue(a);
    if (order === "platform") return stringCompare(canonicalPlatform(a.platform), canonicalPlatform(b.platform)) || stringCompare(a.title, b.title);
    if (order === "rating") return (ratingScoreValue(b) || 0) - (ratingScoreValue(a) || 0) || gameOfTheYearTimeValue(b) - gameOfTheYearTimeValue(a) || stringCompare(a.title, b.title);
    return gameOfTheYearTimeValue(b) - gameOfTheYearTimeValue(a) || stringCompare(a.title, b.title);
  });
}

function normalizeGameOfTheYearPickerOrder(order = "time") {
  return ["time", "rating", "name", "platform"].includes(order) ? order : "time";
}

function currentGameOfTheYearDraftPicks() {
  return Object.fromEntries([...el.gotyPickerGrid.querySelectorAll(".goty-picker-field")]
    .map((field) => [field.dataset.gotyCategory, field.querySelector(".goty-choice-card.is-selected")?.dataset.gameId || ""]));
}

function updateGameOfTheYearPickerNav(field) {
  if (!field) return;
  const list = field.querySelector(".goty-choice-list");
  const prev = field.querySelector("[data-goty-scroll='-1']");
  const next = field.querySelector("[data-goty-scroll='1']");
  if (!list || !prev || !next) return;
  const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth - 1);
  const hasOverflow = maxScroll > 2;
  field.querySelector(".goty-choice-strip")?.classList.toggle("no-overflow", !hasOverflow);
  field.querySelector(".goty-choice-strip")?.classList.toggle("has-selected", Boolean(field.querySelector(".goty-choice-selected")));
  field.querySelector(".goty-choice-strip")?.classList.toggle("at-start", !hasOverflow || list.scrollLeft <= 2);
  field.querySelector(".goty-choice-strip")?.classList.toggle("at-end", !hasOverflow || list.scrollLeft >= maxScroll);
  prev.disabled = !hasOverflow || list.scrollLeft <= 2;
  next.disabled = !hasOverflow || list.scrollLeft >= maxScroll;
}

async function saveGameOfTheYearFromForm(event) {
  event.preventDefault();
  const year = el.gotyForm.dataset.gotyYear || currentGameOfTheYear();
  const picks = currentGameOfTheYearDraftPicks();
  const candidates = gameOfTheYearCandidateGames(year);
  const categories = gameOfTheYearCategoriesForYear(year, candidates);
  if (!gameOfTheYearCategoriesValid(picks, categories, candidates)) {
    showToast(tt("Choose a game for every required category."), "error");
    return;
  }
  state.settings = normalizeSettings({
    ...state.settings,
    gameOfTheYear: {
      ...(state.settings.gameOfTheYear || {}),
      [year]: { picks, published: true, updatedAt: new Date().toISOString() },
    },
  });
  if (state.settings.gameOfTheYear?.[year]) {
    state.settings.gameOfTheYear[year].published = true;
  }
  state.gotyYear = year;
  persistLocalSettings();
  await persistCloud();
  document.querySelector(".goty-callout")?.classList.remove("visible");
  el.gotyDialog.close();
  render();
  showToast(tt("Saved Games of the year {year}.", { year }));
}

function resetGameOfTheYearFromForm(event) {
  event?.preventDefault();
  event?.stopPropagation();
  const year = el.gotyForm.dataset.gotyYear || currentGameOfTheYear();
  const gameOfTheYear = { ...(state.settings.gameOfTheYear || {}) };
  delete gameOfTheYear[year];
  state.settings = normalizeSettings({ ...state.settings, gameOfTheYear });
  state.gotyYear = year;
  state.gotyPromptShown = false;
  persistLocalSettings();
  el.gotyDialog.close();
  document.querySelector(".goty-callout")?.remove();
  render();
  state.gotyPromptShown = false;
  window.setTimeout(() => showGameOfTheYearCallout(year), 120);
  showToast(tt("Reset Games of the year {year}.", { year }));
  persistCloud().catch(() => showToast(tt("Could not sync the reset yet."), "error"));
}

function showGameOfTheYearCallout(year) {
  if (!state.canEdit || el.gotyDialog?.open) return;
  state.gotyDockDismissed = false;
  localStorage.removeItem(GOTY_DOCK_DISMISSED_KEY);
  syncMobileDockGoty();
  let callout = document.querySelector(".goty-callout");
  if (!callout) {
    callout = document.createElement("div");
    callout.className = "goty-callout";
    callout.setAttribute("role", "status");
    callout.setAttribute("aria-live", "polite");
    document.body.appendChild(callout);
  }
  callout.innerHTML = `
    <span class="goty-callout-title">${trophyIcon()}<span>${escapeHtml(tt("Choose your games of this year."))}</span></span>
    <button class="primary-button" type="button" data-goty-callout-action="choose">${escapeHtml(tt("Choose now"))}</button>
    <button class="icon-button" type="button" data-goty-callout-action="dismiss" title="${escapeHtml(tt("Dismiss"))}" aria-label="${escapeHtml(tt("Dismiss"))}">×</button>
  `;
  callout.querySelector("[data-goty-callout-action='choose']")?.addEventListener("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const opened = await openGameOfTheYearDialogWithAutofillLoading(year, { force: true, autoPick: true });
      if (opened) callout.classList.remove("visible");
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
  callout.querySelector("[data-goty-callout-action='dismiss']")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    callout.classList.remove("visible");
    state.gotyDockDismissed = true;
    localStorage.setItem(GOTY_DOCK_DISMISSED_KEY, "true");
    syncMobileDockGoty();
  });
  requestAnimationFrame(() => callout.classList.add("visible"));
}

function gameOfTheYearChoiceCard(game, selected, unavailable = false, year = currentGameOfTheYear()) {
  const cover = coverDisplayUrl(game.cover || "") || platformLogo(game.platform || "PS5");
  const gameYear = releaseYear(game);
  const yearBadge = gameYear && gameYear !== String(year)
    ? `<span class="goty-choice-year">${escapeHtml(gameYear)}</span>`
    : "";
  return `
    <button class="goty-choice-card ${selected ? "is-selected" : ""} ${unavailable ? "is-unavailable" : ""}" type="button" data-game-id="${escapeHtml(game.id)}" data-title="${escapeHtml(game.title)}" ${unavailable ? "disabled aria-disabled=\"true\"" : ""}>
      <span class="goty-choice-cover"><img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async">${yearBadge}</span>
      <span class="goty-choice-title"><strong data-full-title="${escapeHtml(game.title)}">${escapeHtml(game.title)}</strong>${platformBadge(game.platform)}</span>
    </button>
  `;
}

function showGameOfTheYearTitleOverlay(target) {
  hideGameOfTheYearTitleOverlay();
  if (!target?.classList?.contains("is-overflowing") && target.scrollWidth <= target.clientWidth + 1) return;
  const text = target?.dataset.fullTitle || target?.textContent || "";
  if (!text) return;
  const overlay = document.createElement("div");
  overlay.className = "goty-title-overlay";
  overlay.textContent = text;
  (el.gotyDialog?.open ? el.gotyDialog : document.body).appendChild(overlay);
  const rect = target.getBoundingClientRect();
  const maxWidth = Math.min(520, window.innerWidth - 32);
  overlay.style.maxWidth = `${maxWidth}px`;
  const overlayRect = overlay.getBoundingClientRect();
  const left = Math.min(Math.max(16, rect.left + rect.width / 2 - overlayRect.width / 2), window.innerWidth - overlayRect.width - 16);
  const top = Math.max(16, rect.top - overlayRect.height - 10);
  overlay.style.left = `${left}px`;
  overlay.style.top = `${top}px`;
  requestAnimationFrame(() => overlay.classList.add("visible"));
}

function hideGameOfTheYearTitleOverlay() {
  document.querySelector(".goty-title-overlay")?.remove();
}

function gotyPickerArrowIcon(direction) {
  const path = direction === "left" ? "M15 18l-6-6 6-6" : "M9 6l6 6-6 6";
  return `${svgAsset("icons/navigation/sort-arrow", [path])}`;
}

function gameOfTheYearHoverInfo(game, className) {
  const progress = achievementProgressForGame(game);
  const details = [
    game.developer || "",
    game.publisher || "",
  ].filter(Boolean);
  const tags = [
    ...String(game.genres || "").split(","),
    ...(Array.isArray(game.tags) ? game.tags : []),
  ].map((tag) => tag.trim()).filter(Boolean).slice(0, 4);
  const playModeBadge = game.coop ? coopBadge() : (game.multiplayer ? multiplayerBadge() : "");
  return `
    <span class="${className}">
      <strong>${escapeHtml(game.title)}</strong>
      ${details.length ? `<small>${escapeHtml(details.join(" · "))}</small>` : ""}
      <span class="goty-meta">
        <span class="goty-main-pills">${platformBadge(game.platform)}${progress ? psnProgressBadge(progress, { className: "goty-progress-pill" }) : ""}${ratingScoreBadge(game)}${playModeBadge}</span>
        ${tags.map((tag) => `<span class="chip genre">${escapeHtml(tag)}</span>`).join("")}
      </span>
    </span>
  `;
}

function gameOfTheYearVisible() {
  return state.settings.gotyAlwaysShow || isGameOfTheYearSeason();
}

function gotyAvailabilityStatus(date = new Date()) {
  const year = currentGameOfTheYear(date);
  const candidates = gameOfTheYearCandidateGames(year);
  const picked = gameOfTheYearCategoriesValid(state.settings.gameOfTheYear?.[year]?.picks || {}, gameOfTheYearCategoriesForYear(year, candidates), candidates) ? "picked" : "not picked";
  if (state.settings.gotyAlwaysShow) return `forced (${picked})`;
  if (isGameOfTheYearSeason(date)) return `available (${picked})`;
  const start = new Date(date.getFullYear(), 11, 1);
  if (date > start) start.setFullYear(start.getFullYear() + 1);
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.max(1, Math.ceil((start - today) / 86400000));
  return `available in ${days} ${days === 1 ? "day" : "days"}`;
}

function isGameOfTheYearSeason(date = new Date()) {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 14);
}

function currentGameOfTheYear(date = new Date()) {
  const year = date.getFullYear();
  return String(date.getMonth() === 0 && date.getDate() <= 14 ? year - 1 : year);
}

function gameOfTheYearYears() {
  return Object.entries(state.settings.gameOfTheYear || {})
    .filter(([year, entry]) => {
      const candidates = gameOfTheYearCandidateGames(year);
      return gameOfTheYearCategoriesValid(entry?.picks || {}, gameOfTheYearCategoriesForYear(year, candidates), candidates);
    })
    .map(([year]) => year)
    .sort((a, b) => b.localeCompare(a));
}

function gameById(id) {
  return state.games.find((game) => game.id === id && !game.deletedAt) || null;
}

function gameOfTheYearCategoriesForYear(year, games = gameOfTheYearCandidateGames(year)) {
  const playedGames = Array.isArray(games) ? games : [];
  const hasSingleplayer = playedGames.some((game) => gameOfTheYearGameAllowedForCategory(game, "singleplayer"));
  const hasMultiplayer = playedGames.some((game) => gameOfTheYearGameAllowedForCategory(game, "multiplayer"));
  const hasIndie = playedGames.some(gameHasIndieTag);
  const hasDisappointment = playedGames.length > 5;
  return GAME_OF_YEAR_CATEGORIES.filter(([key]) => {
    if (key === "singleplayer") return hasSingleplayer;
    if (key === "multiplayer") return hasMultiplayer;
    if (key === "indie") return hasIndie;
    if (key === "disappointment") return hasDisappointment;
    return true;
  });
}

function gameOfTheYearChoicesForCategory(category, games = []) {
  return games.filter((game) => gameOfTheYearGameAllowedForCategory(game, category));
}

function gameOfTheYearGameAllowedForCategory(game, category) {
  if (category === "singleplayer") return !game?.multiplayer && !game?.coop;
  if (category === "multiplayer") return Boolean(game?.multiplayer || game?.coop);
  if (category === "indie") return gameHasIndieTag(game);
  return true;
}

function gameHasIndieTag(game) {
  return [...(game?.genres || []), ...(game?.tags || []), ...(game?.statuses || [])]
    .some((label) => normalizeTag(label) === "indie");
}

function gameOfTheYearAutoPicks(year, games = gameOfTheYearCandidateGames(year), previousPicks = {}) {
  const categories = gameOfTheYearCategoriesForYear(year, games);
  const allowRepeats = games.length < 6;
  const picks = { ...previousPicks };
  const usedIds = new Set();
  categories.forEach(([key]) => {
    const current = games.find((game) => game.id === picks[key]);
    if (current && gameOfTheYearGameAllowedForCategory(current, key) && (allowRepeats || !usedIds.has(current.id))) {
      usedIds.add(current.id);
      return;
    }
    picks[key] = "";
  });
  categories.forEach(([key]) => {
    if (picks[key]) return;
    const choice = gameOfTheYearBestRatedChoice(key, games, allowRepeats ? new Set() : usedIds);
    if (!choice) return;
    picks[key] = choice.id;
    usedIds.add(choice.id);
  });
  return picks;
}

function gameOfTheYearBestRatedChoice(category, games = [], usedIds = new Set()) {
  const choices = gameOfTheYearChoicesForCategory(category, games)
    .filter((game) => !usedIds.has(game.id));
  const sorted = choices.sort((a, b) => {
    const scoreA = gameOfTheYearCategoryRatingValue(a, category);
    const scoreB = gameOfTheYearCategoryRatingValue(b, category);
    return scoreB - scoreA
      || gameOfTheYearTimeValue(b) - gameOfTheYearTimeValue(a)
      || stringCompare(a.title, b.title);
  });
  return sorted[0] || null;
}

function gameOfTheYearCategoryRatingValue(game, category) {
  const ratings = normalizeGameRatings(game?.ratings);
  if (category === "soundtrack") return ratings.soundtrack ? ratings.soundtrack * 2 : ratingScoreValue(game) || 0;
  if (category === "disappointment") return -(ratingScoreValue(game) ?? 10);
  return ratingScoreValue(game) || 0;
}

async function downloadGameOfTheYearImage() {
  const year = state.gotyYear;
  const html = await gameOfTheYearExportHtml(year);
  if (!html) return;
  try {
    await downloadHtmlPosterPng(html, `games-of-the-year-${year}.png`);
  } catch (error) {
    console.error("Unable to export GOTY poster", error);
    showToast("PNG export failed.", "error");
  }
}

async function maybeRenderGameOfTheYearExportPreview() {
  const params = new URLSearchParams(location.search);
  const isExportPath = location.pathname.replace(/\/+$/, "") === "/goty-export";
  const requested = isExportPath || params.has("gotyExport") || params.has("goty-export");
  if (!requested) return false;
  const year = params.get("year") || params.get("gotyExport") || params.get("goty-export") || state.gotyYear || currentGameOfTheYear();
  const html = await gameOfTheYearExportHtml(year);
  applyTheme();
  document.documentElement.classList.remove("theme-booting");
  document.title = html ? tt("GOTY Export {year}", { year }) : tt("GOTY Export");
  document.body.className = "goty-export-preview-page";
  document.body.innerHTML = html || `<main class="goty-export-preview-empty"><h1>${escapeHtml(tt("No Game of the year picks for {year}", { year }))}</h1></main>`;
  return true;
}

async function gameOfTheYearExportHtml(year = state.gotyYear) {
  const picks = state.settings.gameOfTheYear?.[year]?.picks || {};
  const candidates = gameOfTheYearCandidateGames(year);
  const statsGames = gameOfTheYearFinishedStatsGames(year);
  const categories = gameOfTheYearCategoriesForYear(year, candidates);
  if (!gameOfTheYearCategoriesValid(picks, categories, candidates)) return "";
  const owner = cleanOwnerLabel(state.settings.defaultOwner) || DEFAULT_SETTINGS.defaultOwner;
  const rows = categories.map(([key, label]) => ({ label: tt(label), game: gameById(picks[key]), key })).filter((item) => item.game && gameOfTheYearGameAllowedForCategory(item.game, item.key));
  const theme = normalizeThemeSettings(state.settings);
  const assetRows = await Promise.all(rows.map(async (row) => ({
    ...row,
    coverSrc: await exportImageDataUrl(coverDisplayUrl(row.game.cover || ""), platformLogo(row.game.platform || "PS5")),
  })));
  const logo = await gameOfTheYearExportLogoDataUrl(theme);
  const background = await exportImageDataUrl(theme.backgroundImage || "", theme.mode === "light" ? "assets/backgrounds/backdrop_light.png" : "assets/backgrounds/backdrop.png");
  const twitchUrl = twitchChannelUrl(state.settings.twitchUser);
  return gameOfTheYearExportMarkup({ owner, year, rows: assetRows, statsGames, theme, logo, background, twitchUrl });
}

async function gameOfTheYearExportLogoDataUrl(theme) {
  const defaultLogo = THEMES.shabii.icon;
  if (theme.gamelistIcon) return await exportImageDataUrl(theme.gamelistIcon, defaultLogo);
  if (theme.mainColorReset === false) {
    return await tintExportImageDataUrl(defaultLogo, theme.gradientColor || theme.mainColor || THEMES.shabii.themeColor)
      || await exportImageDataUrl(defaultLogo, defaultLogo);
  }
  return await exportImageDataUrl(defaultLogo, defaultLogo);
}

function gameOfTheYearExportMarkup({ owner, year, rows, statsGames, theme, logo, background, twitchUrl = "" }) {
  const main = theme.mainColorReset ? DEFAULT_SETTINGS.theme === "kash" ? THEMES.kash.themeColor : THEMES.shabii.themeColor : theme.mainColor;
  const accent = theme.accentColor || "#79f2ce";
  const gradient = theme.gradient ? theme.gradientColor : main;
  const bg = background || theme.backgroundImage || (theme.mode === "light" ? "assets/backgrounds/backdrop_light.png" : "assets/backgrounds/backdrop.png");
  const glowPrimary = canvasThemeColorBySource(theme, theme.glowPrimary || "main", main, accent);
  const glowSecondary = canvasThemeColorBySource(theme, theme.glowSecondary || "accent", main, accent);
  const siteUrl = cleanCanvasSiteUrl(window.location.origin && window.location.origin !== "null" ? window.location.origin : window.location.hostname || "Gamelist");
  const logoSrc = logo || document.querySelector(".brand-mark")?.src || THEMES.shabii.icon;
  const footerLines = gameOfTheYearExportFooterLines(twitchUrl, siteUrl);
  return `
  <div xmlns="http://www.w3.org/1999/xhtml" class="goty-export-poster">
    <style>${gameOfTheYearExportCss({ theme, main, accent, gradient, bg, glowPrimary, glowSecondary })}</style>
    <img class="goty-export-logo" src="${escapeHtml(logoSrc)}" alt="" />
    <header class="goty-export-head">
      <h1><span>${escapeHtml(tt("{owner}'s Games of", { owner }))}</span><br><span>${escapeHtml(tt("the Year {year}", { year }))}</span></h1>
    </header>
    ${gameOfTheYearExportTopStatsMarkup(year, statsGames)}
    <main class="goty-export-grid">
      ${gameOfTheYearExportGridItems(rows, statsGames, year)}
    </main>
    ${gameOfTheYearExportBottomStatsMarkup(statsGames, year)}
    <footer>${footerLines.map((line) => `<span>${escapeHtml(line)}</span>`).join("")}</footer>
  </div>`;
}

function gameOfTheYearExportGridItems(rows = [], statsGames = [], year = currentGameOfTheYear()) {
  const full = rows.length >= GAME_OF_YEAR_CATEGORIES.length;
  const centeredPlatforms = rows.length === 6;
  const columns = full ? 4 : 3;
  const startColumn = full || centeredPlatforms ? 1 : 2;
  const cards = rows.map((row, index) => gameOfTheYearExportCard({
    ...row, year, index,
    gridColumn: startColumn + index % columns,
    gridRow: Math.floor(index / columns) + 1,
  })).join("");
  const platformColumn = centeredPlatforms ? 4 : startColumn + Math.max(0, rows.length - columns);
  const platformPosition = centeredPlatforms
    ? "grid-column:4;grid-row:1 / span 2;align-self:center;grid-template-rows:0 304px;height:304px;gap:0"
    : `grid-column:${platformColumn};grid-row:2`;
  return `${cards}${gameOfTheYearExportPlatformListMarkup(statsGames, platformPosition)}`;
}

function gameOfTheYearExportFooterLines(twitchUrl, siteUrl) {
  return [cleanCanvasSiteUrl(twitchUrl), siteUrl].filter(Boolean);
}

function gameOfTheYearExportTopStatsMarkup(year, games = []) {
  const yearGames = games.filter((game) => releaseYear(game) === String(year));
  const otherYearGames = games.filter((game) => releaseYear(game) !== String(year));
  const coopGames = games.filter((game) => game.coop);
  const completed = finishedStatsCompleted(String(year));
  const playtimeHours = totalPlaytimeHours(games);
  const playtime = playtimeKpiValue(playtimeHours) || `${clockIcon()}<span class="playtime-kpi-value">0</span><span class="playtime-kpi-unit">HRS</span>`;
  return `
    <section class="goty-export-top-kpis has-playtime ${completed.length ? "has-completed" : ""} ${coopGames.length ? "has-coop" : ""}">
      <article class="goty-export-small-kpi goty-export-playtime-kpi"><strong>${playtime}</strong><span>${escapeHtml(tt("Year playtime"))}</span></article>
      <article class="goty-export-small-kpi goty-export-total-kpi"><strong>${games.length}</strong><span>${escapeHtml(tt("Games played"))}</span></article>
      ${completed.length ? `<article class="goty-export-small-kpi goty-export-completed-kpi"><strong>${trophyIcon()}${completed.length}</strong><span>${escapeHtml(tt("Completed games"))}</span></article>` : ""}
      <span class="goty-export-kpi-separator" aria-hidden="true"></span>
      <article class="goty-export-small-kpi goty-export-new-kpi"><strong>${yearGames.length}</strong><span>${escapeHtml(tt("New releases"))}</span></article>
      <article class="goty-export-small-kpi goty-export-older-kpi"><strong>${otherYearGames.length}</strong><span>${escapeHtml(tt("Older games"))}</span></article>
      ${coopGames.length ? `<article class="goty-export-small-kpi goty-export-coop-kpi"><strong>${coopIcon()}${coopGames.length}</strong><span>${escapeHtml(tt("Coop games"))}</span></article>` : ""}
    </section>
  `;
}

function gameOfTheYearExportPlatformListMarkup(games = [], positionStyle = "") {
  const platforms = countBy(games, statsPlatformLabel);
  if (!platforms.length) return "";
  const groupedPlatforms = new Map();
  platforms.forEach((item) => {
    const family = ["Switch", "Switch 2"].includes(item.label) ? "switch"
      : ["PS4", "PS5"].includes(item.label) ? "playstation" : item.label;
    if (!groupedPlatforms.has(family)) groupedPlatforms.set(family, []);
    groupedPlatforms.get(family).push(item);
  });
  const groups = [...groupedPlatforms.values()].sort((a, b) =>
    b.reduce((sum, item) => sum + item.count, 0) - a.reduce((sum, item) => sum + item.count, 0));
  const hoursByPlatform = new Map();
  const completedByPlatform = new Map();
  games.forEach((game) => {
    const platform = statsPlatformLabel(game);
    hoursByPlatform.set(platform, (hoursByPlatform.get(platform) || 0) + totalPlaytimeHours([game]));
    if (game.platinum) completedByPlatform.set(platform, (completedByPlatform.get(platform) || 0) + 1);
  });
  return `
    <div class="goty-export-item goty-export-platform-item"${positionStyle ? ` style="${escapeHtml(positionStyle)}"` : ""}>
      <article class="goty-export-platform-card ${completedByPlatform.size ? "has-completed" : ""}">
        <div class="goty-export-platform-head"><span>${escapeHtml(tt("Platform"))}</span>${completedByPlatform.size ? `<span aria-hidden="true"></span>` : ""}<span>${escapeHtml(tt("Played"))}</span><span>${escapeHtml(tt("Playtime"))}</span></div>
        <div class="goty-export-platform-list" style="--platform-count:${platforms.length}">
          ${groups.map((group) => `<div class="goty-export-platform-group ${group.length > 1 ? "is-paired" : ""}" style="--group-count:${group.length};grid-row:span ${group.length}">
          ${group.map((item, index) => `
            <div class="goty-export-platform-row">
              <div class="goty-export-platform-name">${platformBadge(item.label)}${index === 0 ? `<span class="goty-export-platform-share">${Math.round(group.reduce((sum, platform) => sum + platform.count, 0) / games.length * 1000) / 10}%</span>` : ""}</div>
              ${completedByPlatform.size ? `<strong class="goty-export-platform-completed">${completedByPlatform.has(item.label) ? `${trophyIcon()}${completedByPlatform.get(item.label)}` : ""}</strong>` : ""}
              <strong>${item.count}</strong>
              <span>${escapeHtml(formatPlaytimeTotal(hoursByPlatform.get(item.label)) || "0 HRS")}</span>
            </div>
          `).join("")}</div>`).join("")}
        </div>
      </article>
    </div>
  `;
}

function gameOfTheYearExportBottomStatsMarkup(games = [], year = "") {
  const months = gameOfTheYearExportMonthCounts(games, year);
  const maxMonth = Math.max(1, ...months.map((item) => item.count));
  return `
    <section class="goty-export-bottom-stats">
      <article class="goty-export-stat goty-export-stat-months">
        <div>${months.map((item) => `<b style="--month:${(item.count / maxMonth).toFixed(3)};--month-platforms:${statsPlatformBar(item.activeGames)}"><span>${escapeHtml(tt(item.label))}</span><i></i><em>${item.count}</em></b>`).join("")}</div>
      </article>
    </section>
  `;
}

function gameOfTheYearExportMonthCounts(games, year = "") {
  const order = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const counts = new Map();
  games.forEach((game) => {
    const label = monthShortName(game.completedAt || game.startedAt || game.updatedAt || game.createdAt);
    if (!label || label === "Unknown") return;
    const bucket = counts.get(label) || [];
    bucket.push(game);
    counts.set(label, bucket);
  });
  return order.map((label) => {
    const monthGames = counts.get(label) || [];
    return { label, count: monthGames.length, games: monthGames, activeGames: statsGamesActiveInMonth(games, label, year) };
  });
}

function gameOfTheYearExportCard({ label, game, coverSrc, index, year = currentGameOfTheYear(), gridColumn = "", gridRow = "" }) {
  const cover = coverSrc || "";
  const progress = achievementProgressForGame(game);
  const progressCount = progress && progress.provider !== "steam" ? canvasProgressCount(progress.label) : "";
  const playtime = gameOfTheYearPlaytime(game);
  const gameYear = releaseYear(game);
  const olderYear = gameYear && Number(gameYear) < Number(year) ? gameYear : "";
  const developer = game.developer || "";
  const publisher = game.publisher || "";
  const studioLine = [developer, publisher && publisher !== developer ? publisher : ""].filter(Boolean).join(" / ") || tt("Finished game");
  const tags = [
    ...String(game.genres || "").split(","),
    ...(Array.isArray(game.tags) ? game.tags : []),
  ].map((tag) => tag.trim()).filter(Boolean).slice(0, 2);
  const positionStyle = [gridColumn ? `grid-column:${gridColumn}` : "", gridRow ? `grid-row:${gridRow}` : ""].filter(Boolean).join(";");
  return `
    <div class="goty-export-item ${index >= 4 ? "is-bottom" : ""} ${index === 4 ? "is-bottom-start" : ""}"${positionStyle ? ` style="${escapeHtml(positionStyle)}"` : ""}>
      <strong class="goty-export-category">${escapeHtml(label)}</strong>
      <article class="goty-export-card ${game.platinum ? "is-completed" : ""}">
        ${cover ? `<img class="goty-export-card-bg" src="${escapeHtml(cover)}" alt="" />` : ""}
        <div class="goty-export-cover-wrap">${cover ? `<img class="goty-export-cover" src="${escapeHtml(cover)}" alt="" />` : `<span class="goty-export-cover goty-export-cover-fallback"></span>`}</div>
        <div class="goty-export-info">
          <h2>${escapeHtml(game.title || "")}</h2>
          <p>${escapeHtml(studioLine)}</p>
          <div class="goty-export-pills goty-export-main-pills">
            ${game.platform ? platformBadge(game.platform, null, { title: game.title }) : ""}
            ${mediaFormatBadge(game)}
            ${progress ? psnProgressBadge(progress, { className: "goty-export-progress", label: progressCount, separator: Boolean(progressCount) }) : ""}
            ${game.coop ? coopBadge() : game.multiplayer ? multiplayerBadge() : ""}
            ${game.stream ? `<span class="goty-export-pill goty-export-stream">${escapeHtml(tt("Stream"))}</span>` : ""}
          </div>
          <div class="goty-export-pills goty-export-tag-pills">
            ${tags.map((tag) => `<span class="goty-export-pill goty-export-tag">${escapeHtml(tt(tag))}</span>`).join("")}
          </div>
        </div>
        ${playtime || olderYear ? `<div class="goty-export-card-meta">
          ${olderYear ? `<span class="goty-export-release-year">${escapeHtml(olderYear)}</span>` : ""}
          ${playtime ? `<span class="goty-export-playtime" style="${escapeHtml(timePillStyle(playtime.hours))}"><small>${escapeHtml(tt("Play Time"))}</small><strong>${escapeHtml(playtime.text)}</strong></span>` : ""}
        </div>` : ""}
      </article>
    </div>`;
}

function gameOfTheYearPlaytime(game) {
  const finishedHours = finishHoursValue(game?.finishHours);
  if (finishedHours) return { text: `${finishedHours} ${finishedHours === 1 ? "hr" : "hrs"}`, hours: finishedHours };
  const estimatedHours = Number(game?.lengthHours);
  if (!Number.isFinite(estimatedHours) || estimatedHours <= 0) return null;
  const value = Number.isInteger(estimatedHours) ? String(estimatedHours) : estimatedHours.toFixed(1).replace(/\.0$/, "");
  return { text: `${value} ${Number(value) === 1 ? "hr" : "hrs"}`, hours: estimatedHours };
}

function gameOfTheYearExportCss({ theme, main, accent, gradient, bg, glowPrimary, glowSecondary }) {
  const text = theme.mode === "light" ? "#151925" : "#f6f7fb";
  const muted = theme.mode === "light" ? "rgba(22,28,42,.68)" : "rgba(246,247,251,.68)";
  const panel = theme.mode === "light" ? "rgba(255,255,255,.62)" : "rgba(255,255,255,.075)";
  const line = theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(255,255,255,.14)";
  const sweep = theme.mode === "light" ? "rgba(255,255,255,.58)" : "rgba(255,255,255,.055)";
  const titleFont = canvasTitleFont(theme);
  const titleSize = gameOfTheYearExportTitleSize(theme);
  const titleTop = gameOfTheYearExportTitleTop(theme);
  const titleLineHeight = gameOfTheYearExportTitleLineHeight(theme);
  const titleLetterSpacing = gameOfTheYearExportTitleLetterSpacing(theme);
  const categoryTitleSize = gameOfTheYearExportCategoryTitleSize(theme);
  const logoSize = theme.bigLogo ? 104 : 82;
  const logoTop = theme.bigLogo ? 42 : 52;
  const bodyFont = canvasBodyFont();
  return `
    .goty-export-poster {
      --coop-accent: ${COOP_ACCENT};
      position: relative;
      box-sizing: border-box;
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      padding: 68px 62px 52px;
      color: ${text};
      font-family: ${bodyFont};
      background:
        radial-gradient(circle at 78% 9%, ${canvasRgba(glowPrimary, theme.disableGlow ? 0 : 0.24)}, transparent 30%),
        radial-gradient(circle at 11% 84%, ${canvasRgba(glowSecondary, theme.disableGlow ? 0 : 0.16)}, transparent 34%),
        linear-gradient(120deg, ${sweep}, transparent 38%),
        url("${cssUrl(bg)}") top left / cover repeat,
        ${theme.mode === "light" ? "#e8edf5" : "#161619"};
    }
    .goty-export-logo {
      position: absolute;
      left: 62px;
      top: ${logoTop}px;
      width: ${logoSize}px;
      height: ${logoSize}px;
      object-fit: cover;
      filter:
        drop-shadow(0 0 18px ${canvasRgba(glowPrimary, theme.disableGlow ? 0 : 0.52)})
        drop-shadow(0 10px 18px ${theme.mode === "light" ? "rgba(18,24,36,.18)" : "rgba(0,0,0,.42)"});
    }
    .goty-export-head {
      min-height: 142px;
    }
    .goty-export-head h1 {
      position: absolute;
      top: ${titleTop}px;
      left: 178px;
      width: 951px;
      margin: 0;
      overflow: hidden;
      color: transparent;
      font-family: ${titleFont};
      font-size: ${titleSize}px;
      font-weight: 900;
      line-height: ${titleLineHeight};
      letter-spacing: ${titleLetterSpacing};
      text-overflow: ellipsis;
      white-space: nowrap;
      background: linear-gradient(135deg, ${gradient}, ${main});
      -webkit-background-clip: text;
      background-clip: text;
    }
    .goty-export-head h1 span {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .goty-export-top-kpis {
      position: absolute;
      top: 50px;
      right: 78px;
      display: grid;
      grid-template-columns: 168px 142px 24px repeat(2, 120px);
      gap: 10px;
      width: 614px;
    }
    .goty-export-top-kpis.has-coop:not(.has-completed) {
      grid-template-columns: 168px 142px 24px repeat(3, 120px);
      width: 744px;
    }
    .goty-export-top-kpis.has-completed {
      grid-template-columns: 168px 142px 168px 24px repeat(2, 120px);
      width: 792px;
    }
    .goty-export-top-kpis.has-completed.has-coop {
      grid-template-columns: 168px 142px 168px 24px repeat(3, 120px);
      width: 922px;
    }
    .goty-export-small-kpi,
    .goty-export-stat {
      background: ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.065)"};
      border: 1px solid ${line};
      border-radius: 12px;
      box-sizing: border-box;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }
    .goty-export-small-kpi > span,
    .goty-export-stat > span {
      display: block;
      color: ${muted};
      font: 900 12px/1 ${bodyFont};
      letter-spacing: 0;
      text-transform: uppercase;
    }
    .goty-export-small-kpi {
      position: relative;
      height: 96px;
      min-width: 0;
      padding: 13px 12px 10px;
    }
    .goty-export-kpi-separator {
      align-self: stretch;
      justify-self: center;
      width: 2px;
      margin: 13px 0;
      background: rgba(255,255,255,.38);
      border-radius: 999px;
    }
    .goty-export-small-kpi strong {
      display: flex;
      align-items: center;
      gap: 5px;
      color: ${text};
      font: 900 40px/1 ${bodyFont};
    }
    .goty-export-total-kpi strong {
      color: ${main};
    }
    .goty-export-completed-kpi strong,
    .goty-export-completed-kpi .trophy-icon {
      color: #ffe985;
    }
    .goty-export-playtime-kpi strong {
      min-width: 0;
      margin-top: 5px;
      overflow: hidden;
      color: ${accent};
      gap: 3px;
      white-space: nowrap;
    }
    .goty-export-playtime-kpi .clock-icon {
      width: 24px;
      height: 24px;
      flex: 0 0 24px;
      margin-right: 2px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-playtime-kpi .playtime-kpi-value {
      display: inline;
      flex: 0 1 auto;
      min-width: 0;
      color: ${accent};
      font: 900 34px/1 ${bodyFont};
    }
    .goty-export-playtime-kpi .playtime-kpi-unit {
      align-self: flex-end;
      flex: 0 0 auto;
      margin-bottom: 3px;
      display: inline;
      color: ${accent};
      font-size: 22px;
      font-weight: 900;
      line-height: 1;
    }
    .goty-export-new-kpi strong,
    .goty-export-older-kpi strong {
      color: ${muted};
    }
    .goty-export-coop-kpi strong {
      color: var(--coop-accent);
    }
    .goty-export-coop-kpi .coop-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-completed-kpi .trophy-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-small-kpi > span {
      margin-top: 9px;
      line-height: 1.05;
    }
    .goty-export-bottom-stats {
      position: absolute;
      left: auto;
      right: 70px;
      bottom: 20px;
      display: block;
      width: 1337px;
    }
    .goty-export-stat {
      min-width: 0;
      height: 125px;
      padding: 9px 11px;
      overflow: hidden;
      box-sizing: border-box;
    }
    .goty-export-stat > span {
      display: block;
      margin: 0 0 6px;
      color: ${accent};
    }
    .goty-export-stat > div {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      min-width: 0;
    }
    .goty-export-stat b {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 25px;
      box-sizing: border-box;
      padding: 5px 8px;
      color: ${text};
      font: 900 13px/1 ${bodyFont};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.64)" : "rgba(255,255,255,.09)"};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-stat b em {
      color: ${muted};
      font-style: normal;
      font-weight: 800;
    }
    .goty-export-stat-months {
      padding-bottom: 7px;
      background: unset;
      border: unset;
      background-size: 26px 26px, 26px 26px, auto;
    }
    .goty-export-stat-months > div {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: stretch;
      gap: 5px;
    }
    .goty-export-stat-months b {
      position: relative;
      display: grid;
      grid-template-rows: 13px 1fr 11px;
      align-items: stretch;
      justify-items: center;
      height: 100%;
      min-height: 0;
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 0;
    }
    .goty-export-stat-months b i {
      display: block;
      width: 100%;
      height: calc(5px + (58px * var(--month)));
      align-self: end;
      background: var(--month-platforms);
      border: 1px solid rgba(255,255,255,.24);
      border-radius: 5px 5px 2px 2px;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.18),
        0 6px 14px rgba(0,0,0,.18);
      background-clip: padding-box;
    }
    .goty-export-stat-months b span {
      color: ${muted};
      font: 900 11px/1 ${bodyFont};
      white-space: nowrap;
    }
    .goty-export-stat-months b em {
      color: ${text};
      font: 900 10px/1 ${bodyFont};
      font-style: normal;
    }
    .goty-export-grid {
      display: grid;
      grid-template-columns: repeat(4, 425px);
      grid-template-rows: repeat(2, 338px);
      gap: 18px 26px;
      margin-top: -20px;
      margin-bottom: 0;
    }
    .goty-export-item {
      display: grid;
      grid-template-rows: 34px 304px;
      gap: 8px;
      width: 425px;
      height: 338px;
    }
    .goty-export-category {
      align-self: end;
      min-width: 0;
      margin-left: 5px;
      overflow: hidden;
      color: ${accent};
      font: 900 ${categoryTitleSize}px/1.05 ${titleFont};
      text-overflow: ellipsis;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .goty-export-card {
      position: relative;
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 210px minmax(0, 1fr);
      gap: 12px;
      width: 435px;
      padding: 12px 20px 12px 12px;
      overflow: hidden;
      background:
        linear-gradient(135deg, ${theme.mode === "light" ? "rgba(255,255,255,.36)" : "rgba(255,255,255,.035)"}, transparent 58%),
        ${panel};
      border: 1px solid ${line};
      border-radius: 12px;
      box-shadow: inset 0 1px 0 ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.08)"};
    }
    .goty-export-card.is-completed {
      border-color: #ffe985;
      box-shadow: inset 0 0 0 1px rgba(255,233,133,.22);
    }
    .goty-export-card.is-completed .goty-export-info h2 {
      color: #ffe985;
    }
    .goty-export-item.is-bottom-start {
      grid-column: 2;
    }
    .goty-export-platform-item {
      grid-column: 1;
      grid-row: 2;
      overflow: visible;
    }
    .goty-export-platform-card {
      grid-row: 2;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 435px;
      height: 304px;
      padding: 16px 20px;
      background: none;
      border: 0;
    }
    .goty-export-platform-head,
    .goty-export-platform-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 52px 84px;
      align-items: center;
      gap: 8px;
    }
    .goty-export-platform-head {
      padding-left: 10px;
      color: ${muted};
      font: 900 11px/1.2 ${bodyFont};
      text-transform: uppercase;
    }
    .goty-export-platform-card.has-completed .goty-export-platform-head,
    .goty-export-platform-card.has-completed .goty-export-platform-row {
      grid-template-columns: minmax(0, 1fr) 44px 24px 84px;
    }
    .goty-export-platform-card.has-completed .goty-export-platform-head {
      font-size: 10px;
    }
    .goty-export-platform-head > :nth-last-child(2) {
      justify-self: end;
      width: max-content;
      white-space: nowrap;
    }
    .goty-export-platform-head > :not(:first-child),
    .goty-export-platform-row > :not(:first-child) {
      text-align: right;
    }
    .goty-export-platform-list {
      display: grid;
      grid-template-rows: repeat(var(--platform-count), minmax(0, 1fr));
      flex: 1;
      min-height: 0;
    }
    .goty-export-platform-row {
      min-height: 0;
      border-top: 1px solid ${line};
      color: ${text};
      font: 800 16px/1 ${bodyFont};
    }
    .goty-export-platform-group {
      position: relative;
      display: grid;
      grid-template-rows: repeat(var(--group-count), minmax(0, 1fr));
      min-height: 0;
      padding-left: 8px;
      border-left: 2px solid transparent;
    }
    .goty-export-platform-group.is-paired::before {
      content: "";
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: -2px;
      width: 2px;
      background: ${line};
    }
    .goty-export-platform-group.is-paired .goty-export-platform-name {
      padding-left: 6px;
    }
    .goty-export-platform-name {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .goty-export-platform-share {
      color: ${muted};
      font: 800 11px/1 ${bodyFont};
      white-space: nowrap;
    }
    .goty-export-platform-row > span {
      color: ${accent};
      white-space: nowrap;
    }
    .goty-export-platform-completed {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 5px;
      color: #ffe985;
    }
    .goty-export-platform-completed .trophy-icon {
      width: 15px;
      height: 15px;
      flex: 0 0 15px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
    .goty-export-card-bg {
      position: absolute;
      inset: -32px;
      width: calc(100% + 64px);
      height: calc(100% + 64px);
      object-fit: cover;
      opacity: ${theme.mode === "light" ? ".22" : ".30"};
      filter: blur(4px) saturate(1.08);
      transform: scale(1.04);
    }
    .goty-export-card::after {
      content: "";
      position: absolute;
      inset: 0;
      background:
        linear-gradient(90deg, ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(9,10,13,.72)"}, ${theme.mode === "light" ? "rgba(255,255,255,.52)" : "rgba(9,10,13,.44)"}),
        linear-gradient(135deg, ${canvasRgba(main, 0.12)}, transparent 62%);
    }
    .goty-export-cover-wrap {
      position: relative;
      z-index: 1;
      align-self: start;
      width: 210px;
      height: 278px;
      filter: drop-shadow(0 12px 16px ${theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(0,0,0,.34)"});
    }
    .goty-export-cover {
      width: 210px;
      height: 278px;
      object-fit: cover;
      border-radius: 12px;
    }
    .goty-export-cover-fallback {
      display: block;
      background:
        linear-gradient(135deg, ${canvasRgba(main, 0.22)}, transparent),
        ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.12)"};
    }
    .goty-export-info {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      padding-top: 8px;
      padding-bottom: 30px;
      text-align: left;
    }
    .goty-export-info h2 {
      margin: 2px 0 0;
      color: ${text};
      font: 900 24px/1.08 ${bodyFont};
    }
    .goty-export-info p {
      margin: 8px 0 0;
      color: ${muted};
      font: 740 13px/1.22 ${bodyFont};
      display: -webkit-box;
      max-width: 100%;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .goty-export-pills {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-start;
      gap: 5px;
      margin-top: 12px;
    }
    .goty-export-main-pills {
      gap: 3px;
    }
    .goty-export-tag-pills {
      margin-top: 6px;
    }
    .goty-export-pill,
    .goty-export-progress {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      overflow: hidden;
      min-height: 26px;
      box-sizing: border-box;
      padding: 5px 9px;
      color: ${text};
      font: 800 13px/1 ${bodyFont};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)"};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-tag {
      color: rgba(246, 247, 251, 0.56);
      background: rgba(14, 16, 22, 0.3);
      border-color: rgba(255, 255, 255, 0.07);
    }
    .goty-export-pills .coop-pill,
    .goty-export-pills .multiplayer-pill,
    .goty-export-pills .media-format-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      min-width: 28px;
      height: 28px;
      min-height: 28px;
      box-sizing: border-box;
      padding: 3px;
      color: var(--coop-accent);
      border: 1px solid color-mix(in srgb, var(--coop-accent) 38%, transparent);
      border-radius: 7px;
      background: color-mix(in srgb, var(--coop-accent) 10%, transparent);
    }
    .goty-export-pills .media-format-pill {
      display: inline-grid;
      place-items: center;
      justify-content: center;
      padding: 0;
      color: ${text};
      border-color: ${line};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)"};
    }
    .goty-export-pills .coop-icon,
    .goty-export-pills .online-globe-icon {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-pills .media-format-pill img,
    .goty-export-pills .media-format-pill .download-badge-icon {
      display: block;
      width: 100%;
      height: 100%;
      flex: 0 0 auto;
      margin: auto;
      object-fit: contain;
      object-position: center;
      transform: scale(0.76);
      transform-origin: center;
    }
    .goty-export-stream {
      color: #bf94ff;
      border-color: rgba(145,70,255,.42);
      background: rgba(145,70,255,.13);
    }
    .goty-export-card-meta {
      position: absolute;
      right: 14px;
      bottom: 13px;
      z-index: 2;
      display: flex;
      align-items: stretch;
      gap: 6px;
    }
    .goty-export-release-year {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      height: 31px;
      padding: 0 8px;
      color: ${text};
      background: rgba(255,255,255,.08);
      border: 1px solid ${line};
      border-radius: 7px;
      font: 820 12px/1 ${bodyFont};
    }
    .goty-export-playtime {
      position: relative;
      height: 31px;
      box-sizing: border-box;
      display: grid;
      gap: 1px;
      min-width: 66px;
      min-height: 31px;
      padding: 4px 8px 4px 13px;
      overflow: hidden;
      color: ${text};
      line-height: 1.05;
      background:
        linear-gradient(
          135deg,
          color-mix(in srgb, var(--time-color) 22%, rgba(255,255,255,.08)),
          rgba(255,255,255,.07)
        ),
        rgba(255,255,255,.055);
      border: 1px solid color-mix(in srgb, var(--time-color) 46%, rgba(255,255,255,.16));
      border-radius: 7px;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.12),
        0 0 16px color-mix(in srgb, var(--time-glow) 62%, transparent);
    }
    .goty-export-playtime::before {
      content: "";
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 4px;
      width: 5px;
      min-height: 18px;
      border-radius: 999px;
      background: linear-gradient(180deg, var(--time-light), var(--time-dark));
      box-shadow: 0 0 12px var(--time-glow);
    }
    .goty-export-playtime small,
    .goty-export-playtime strong {
      display: block;
      position: relative;
      z-index: 1;
      color: var(--time-color);
      line-height: 1;
      white-space: nowrap;
    }
    .goty-export-playtime small {
      font: 820 9px/1 ${bodyFont};
      text-transform: uppercase;
    }
    .goty-export-playtime strong {
      font: 820 11px/1 ${bodyFont};
    }
    .goty-export-poster .platform-badge {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      overflow: hidden;
      min-height: 26px;
      box-sizing: border-box;
      width: auto;
      max-width: none;
      min-width: max-content;
      flex: 0 0 auto;
      padding: 4px 8px 4px 4px;
      color: ${text};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-poster .platform-nintendo { background: rgba(255,0,1,.18); border-color: rgba(255,0,1,.38); }
    .goty-export-poster .platform-playstation { background: rgb(111 120 255 / 22%); border-color: rgb(75 73 225 / 86%); }
    .goty-export-poster .platform-playstation.platform-ps4 { background: rgba(0,67,255,.18); border-color: rgba(0,67,255,.52); }
    .goty-export-poster .platform-playstation.platform-ps5 { background: #ffffff; border-color: rgba(180,186,198,.72); }
    .goty-export-poster .platform-playstation.platform-ps5 .platform-label { color: #05070b; }
    .goty-export-poster .platform-playstation.platform-ps3,
    .goty-export-poster .platform-playstation.platform-psp,
    .goty-export-poster .platform-xbox.platform-xbox-retro { background: rgba(5,7,11,.86); border-color: rgba(255,255,255,.3); }
    .goty-export-poster .platform-pc { background: rgba(8,17,31,.92); border-color: rgba(72,78,88,.72); }
    .goty-export-poster .platform-xbox { background: rgba(98,212,112,.2); border-color: rgba(98,212,112,.44); }
    .goty-export-poster .platform-wii,
    .goty-export-poster .platform-nes,
    .goty-export-poster .platform-gb,
    .goty-export-poster .platform-ds { background: rgba(217,221,230,.14); border-color: rgba(217,221,230,.3); }
    .goty-export-poster .platform-wiiu { background: rgba(155,215,255,.18); border-color: rgba(155,215,255,.38); }
    .goty-export-poster .platform-3ds,
    .goty-export-poster .platform-gbc { background: rgba(255,90,102,.18); border-color: rgba(255,90,102,.38); }
    .goty-export-poster .platform-n64 { background: rgba(52,154,76,.32); border-color: rgba(80,190,102,.5); }
    .goty-export-poster .platform-gamecube,
    .goty-export-poster .platform-snes,
    .goty-export-poster .platform-gba { background: rgba(150,112,255,.2); border-color: rgba(190,160,255,.4); }
    .goty-export-poster .platform-sega,
    .goty-export-poster .platform-gamegear { background: rgba(42,112,224,.22); border-color: rgba(90,167,255,.42); }
    .goty-export-poster .platform-dreamcast { background: rgba(255,132,45,.2); border-color: rgba(255,173,95,.4); }
    .goty-export-poster .platform-nintendo .platform-label { color: #ff0001; }
    .goty-export-poster .platform-playstation .platform-label { color: #7d8cff; }
    .goty-export-poster .platform-playstation.platform-ps4 .platform-label { color: #0043ff; }
    .goty-export-poster .platform-playstation.platform-ps3 .platform-label,
    .goty-export-poster .platform-playstation.platform-psp .platform-label,
    .goty-export-poster .platform-pc .platform-label,
    .goty-export-poster .platform-xbox.platform-xbox-retro .platform-label { color: #ffffff; }
    .goty-export-poster .platform-xbox .platform-label { color: #7ed732; }
    .goty-export-poster .platform-wii .platform-label,
    .goty-export-poster .platform-nes .platform-label,
    .goty-export-poster .platform-ds .platform-label,
    .goty-export-poster .platform-gb .platform-label { color: #d9dde6; }
    .goty-export-poster .platform-wiiu .platform-label { color: #9bd7ff; }
    .goty-export-poster .platform-3ds .platform-label,
    .goty-export-poster .platform-gbc .platform-label { color: #ff5a66; }
    .goty-export-poster .platform-gamecube .platform-label,
    .goty-export-poster .platform-snes .platform-label,
    .goty-export-poster .platform-gba .platform-label { color: #c9a7ff; }
    .goty-export-poster .platform-n64 .platform-label { color: #ff4f5d; }
    .goty-export-poster .platform-sega .platform-label,
    .goty-export-poster .platform-gamegear .platform-label { color: #5aa7ff; }
    .goty-export-poster .platform-dreamcast .platform-label { color: #ffad5f; }
    .goty-export-poster .platform-icon {
      display: inline-grid;
      place-items: center;
      width: 18px;
      height: 18px;
      min-width: 18px;
      padding: 0;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    .goty-export-poster .platform-icon img,
    .goty-export-progress .trophy-icon {
      width: 16px;
      height: 16px;
    }
    .goty-export-poster .platform-label {
      overflow: visible;
      flex: 0 0 auto;
      max-width: none;
      font: 800 13px/1 ${bodyFont};
      text-overflow: clip;
      white-space: nowrap;
    }
    .goty-export-poster .platform-count {
      display: inline-grid;
      place-items: center;
      min-width: 18px;
      height: 18px;
      color: currentColor;
      font: 900 11px/1 ${bodyFont};
      background: rgba(255,255,255,.14);
      border: 1px solid rgba(255,255,255,.16);
      border-radius: 5px;
    }
    .goty-export-progress {
      min-width: 0;
      color: #ffe985;
      border-color: rgba(255,225,101,.38);
      background: rgba(255,225,101,.1);
    }
    .goty-export-progress em {
      display: block;
      width: 34px;
      height: 5px;
      overflow: hidden;
      background: rgba(255,255,255,.12);
      border-radius: 999px;
    }
    .goty-export-progress em::before {
      content: "";
      display: block;
      width: var(--progress);
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #b98419, #ffe985);
    }
    .goty-export-progress .trophy-icon,
    .goty-export-progress strong,
    .goty-export-progress > span {
      position: relative;
      z-index: 1;
      color: #ffe985;
      font: 900 12px/1 ${bodyFont};
    }
    .goty-export-progress > span b {
      padding: 0 3px;
    }
    footer {
      position: absolute;
      left: 62px;
      bottom: 43px;
      display: grid;
      gap: 6px;
      justify-items: start;
      color: ${muted};
      font: 800 16px/1 ${bodyFont};
    }
    footer span {
      display: block;
    }
  `;
}

function gameOfTheYearExportTitleLineHeight(theme) {
  if (theme.accentFont === "pokemon") return 0.82;
  if (theme.accentFont === "michroma") return "95%";
  if (theme.accentFont === "mata") return 0.82;
  return "95%";
}

function gameOfTheYearExportTitleSize(theme) {
  if (theme.accentFont === "pokemon") return 66;
  if (theme.accentFont === "mata") return 30;
  return 53;
}

function gameOfTheYearExportTitleTop(theme) {
  if (theme.accentFont === "mata") return 56;
  return 42;
}

function gameOfTheYearExportCategoryTitleSize(theme) {
  if (theme.accentFont === "pokemon") return 26;
  if (theme.accentFont === "michroma") return 18;
  if (theme.accentFont === "mata") return 14;
  return 22;
}

function gameOfTheYearExportTitleLetterSpacing(theme) {
  return theme.accentFont === "mata" ? "-0.35em" : "0";
}

function gameOfTheYearCanvasTitleLineGap(theme, titleSize) {
  if (theme.accentFont === "pokemon") return 56;
  if (theme.accentFont === "mata") return Math.round(titleSize * 0.82);
  return Math.round(titleSize * 0.95);
}

async function downloadHtmlPosterPng(html, filename) {
  const htmlToImage = await loadHtmlToImage();
  const host = document.createElement("div");
  host.className = "goty-export-host";
  host.innerHTML = html;
  Object.assign(host.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: "1920px",
    height: "1080px",
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "-1",
  });
  document.body.appendChild(host);
  const node = host.querySelector(".goty-export-poster") || host.firstElementChild;
  try {
    await waitForPosterAssets(node);
    const dataUrl = await htmlToImage.toPng(node, {
      width: 1920,
      height: 1080,
      pixelRatio: 1,
      cacheBust: true,
      backgroundColor: "transparent",
    });
    downloadDataUrl(dataUrl, filename);
  } finally {
    host.remove();
  }
}

function loadHtmlToImage() {
  if (window.htmlToImage?.toPng) return Promise.resolve(window.htmlToImage);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector("script[data-html-to-image]");
    if (existing) {
      existing.addEventListener("load", () => window.htmlToImage?.toPng ? resolve(window.htmlToImage) : reject(new Error("HTML to PNG renderer unavailable")), { once: true });
      existing.addEventListener("error", () => reject(new Error("HTML to PNG renderer failed to load")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.min.js";
    script.async = true;
    script.dataset.htmlToImage = "true";
    script.onload = () => window.htmlToImage?.toPng ? resolve(window.htmlToImage) : reject(new Error("HTML to PNG renderer unavailable"));
    script.onerror = () => reject(new Error("HTML to PNG renderer failed to load"));
    document.head.appendChild(script);
  });
}

async function waitForPosterAssets(node) {
  if (!node) throw new Error("Poster markup unavailable");
  if (document.fonts?.ready) await document.fonts.ready.catch(() => {});
  const images = [...node.querySelectorAll("img")];
  await Promise.all(images.map((image) => {
    if (image.complete && image.naturalWidth) return Promise.resolve();
    return new Promise((resolve) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", resolve, { once: true });
    });
  }));
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function exportImageDataUrl(src, fallback = "") {
  const inline = await imageToDataUrl(src);
  if (inline) return inline;
  return fallback && fallback !== src ? await imageToDataUrl(fallback) : "";
}

async function imageToDataUrl(src) {
  if (!src) return "";
  if (String(src).startsWith("data:")) return src;
  try {
    const url = new URL(src, window.location.href);
    const fetchUrl = url.origin === window.location.origin
      ? url.href
      : (url.protocol === "https:" ? `/api/cover?src=${encodeURIComponent(url.href)}` : "");
    if (!fetchUrl) return "";
    const response = await fetch(fetchUrl, { cache: "no-store" });
    if (!response.ok || response.type === "opaque") return "";
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}

async function tintExportImageDataUrl(src, color) {
  const fill = normalizeHexColor(color);
  if (!fill) return "";
  const dataUrl = await exportImageDataUrl(src, src);
  if (!dataUrl) return "";
  return await new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || image.width;
        canvas.height = image.naturalHeight || image.height;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        context.globalCompositeOperation = "source-in";
        context.fillStyle = fill;
        context.fillRect(0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve("");
      }
    };
    image.onerror = () => resolve("");
    image.src = dataUrl;
  });
}

function normalizeHexColor(value) {
  const raw = String(value || "").trim();
  const match = raw.match(/^#?([0-9a-fA-F]{6})$/);
  return match ? `#${match[1]}` : "";
}

async function drawGameOfTheYearImage(ctx, { owner, year, rows, logo, theme, background, withCovers }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const main = theme.mainColorReset ? DEFAULT_SETTINGS.theme === "kash" ? THEMES.kash.themeColor : THEMES.shabii.themeColor : theme.mainColor;
  const accent = theme.accentColor || "#79f2ce";
  const titleGradient = theme.gradient ? theme.gradientColor : main;
  const titleFont = canvasTitleFont(theme);
  const bodyFont = canvasBodyFont();
  ctx.fillStyle = theme.mode === "light" ? "#e8edf5" : "#08090d";
  ctx.fillRect(0, 0, width, height);
  if (background) {
    ctx.globalAlpha = theme.mode === "light" ? 0.62 : 0.9;
    drawCanvasImageCover(ctx, background, 0, 0, width, height);
    ctx.globalAlpha = 1;
  }
  drawCanvasGlow(ctx, width * 0.78, height * 0.09, 580, canvasThemeColorBySource(theme, theme.glowPrimary || "main", main, accent), theme.disableGlow ? 0 : 0.24);
  drawCanvasGlow(ctx, width * 0.11, height * 0.84, 650, canvasThemeColorBySource(theme, theme.glowSecondary || "accent", main, accent), theme.disableGlow ? 0 : 0.16);
  const sweep = ctx.createLinearGradient(0, 0, width, height * 0.72);
  sweep.addColorStop(0, theme.mode === "light" ? "rgba(255,255,255,.58)" : "rgba(255,255,255,.055)");
  sweep.addColorStop(0.38, "rgba(255,255,255,0)");
  sweep.addColorStop(1, theme.mode === "light" ? "rgba(232,237,245,.32)" : "rgba(8,9,13,.36)");
  ctx.fillStyle = sweep;
  ctx.fillRect(0, 0, width, height);
  if (logo) {
    const logoSize = theme.bigLogo ? 138 : 112;
    drawCanvasImageCover(ctx, logo, 84, theme.bigLogo ? 54 : 68, logoSize, logoSize, theme.bigLogo ? 28 : 22);
  }
  const titleFill = ctx.createLinearGradient(220, 78, 980, 154);
  titleFill.addColorStop(0, titleGradient);
  titleFill.addColorStop(1, main);
  ctx.fillStyle = titleFill;
  const titleSize = theme.accentFont === "pokemon" ? 80 : theme.accentFont === "mata" ? 50 : 64;
  const titleLineGap = gameOfTheYearCanvasTitleLineGap(theme, titleSize);
  ctx.font = `900 ${titleSize}px ${titleFont}`;
  ctx.letterSpacing = gameOfTheYearExportTitleLetterSpacing(theme);
  ctx.textAlign = "left";
  const titleY = theme.accentFont === "mata" ? 124 : 116;
  ctx.fillText(tt("{owner}'s Games of", { owner }), 220, titleY);
  ctx.fillText(tt("the Year {year}", { year }), 220, titleY + titleLineGap);
  ctx.letterSpacing = "0";
  const siteUrl = cleanCanvasSiteUrl(window.location.origin && window.location.origin !== "null" ? window.location.origin : window.location.hostname || "Gamelist");
  ctx.font = `800 24px ${bodyFont}`;
  ctx.textAlign = "right";
  ctx.fillStyle = theme.mode === "light" ? "rgba(22,28,42,.72)" : "rgba(246,247,251,.74)";
  gameOfTheYearExportFooterLines(twitchChannelUrl(state.settings.twitchUser), siteUrl).forEach((line, index, lines) => {
    ctx.fillText(line, width - 82, height - 52 - (lines.length - index - 1) * 30);
  });
  ctx.textAlign = "left";
  const cardW = 425;
  const cardH = 342;
  const gap = 26;
  const topX = 62;
  const topY = 252;
  const bottomY = 630;
  const bottomX = Math.round((width - (3 * cardW + 2 * gap)) / 2);
  for (let index = 0; index < rows.length; index += 1) {
    const topRow = index < 4;
    const col = topRow ? index : index - 4;
    const x = (topRow ? topX : bottomX) + col * (cardW + gap);
    const y = topRow ? topY : bottomY;
    const game = rows[index].game;
    const progress = achievementProgressForGame(game);
    const progressValueNumber = progress ? achievementProgressPercent(progress) : 0;
    const progressCount = progress ? canvasProgressCount(progress.label) : "";
    const details = [game.platform || "", game.developer || game.publisher || ""].filter(Boolean).join(" · ");
    const tags = [
      ...String(game.genres || "").split(","),
      ...(Array.isArray(game.tags) ? game.tags : []),
    ].map((tag) => tag.trim()).filter(Boolean).slice(0, 2).map((tag) => tt(tag)).join(" · ");
    drawCanvasGlow(ctx, x + 88, y + 182, 170, main, 0.18);
    drawRoundedRect(ctx, x, y, cardW, cardH, 18, theme.mode === "light" ? "rgba(255,255,255,.62)" : "rgba(255,255,255,.075)");
    drawRoundedStroke(ctx, x, y, cardW, cardH, 18, theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(255,255,255,.14)");
    const cover = withCovers ? await loadCanvasImage(coverDisplayUrl(rows[index].game.cover || "")) : null;
    if (cover) drawCanvasImageContain(ctx, cover, x + 22, y + 78, 154, 216, 12);
    else drawRoundedRect(ctx, x + 22, y + 78, 154, 216, 12, "rgba(255,255,255,.12)");
    ctx.fillStyle = accent;
    ctx.textAlign = "right";
    ctx.font = `900 20px ${titleFont}`;
    wrapCanvasText(ctx, rows[index].label, x + cardW - 18, y + 34, cardW - 36, 24);
    ctx.fillStyle = theme.mode === "light" ? "#151925" : "#f6f7fb";
    ctx.font = `900 31px ${bodyFont}`;
    wrapCanvasText(ctx, game.title || "", x + cardW - 22, y + 92, cardW - 214, 35, 3);
    ctx.fillStyle = theme.mode === "light" ? "rgba(22,28,42,.72)" : "#a6adbd";
    ctx.font = `700 19px ${bodyFont}`;
    wrapCanvasText(ctx, details || tt("Finished game"), x + cardW - 22, y + 212, cardW - 214, 24, 2);
    ctx.fillStyle = theme.mode === "light" ? "rgba(22,28,42,.62)" : "rgba(246,247,251,.68)";
    ctx.font = `700 17px ${bodyFont}`;
    wrapCanvasText(ctx, tags, x + cardW - 22, y + 264, cardW - 214, 22, 1);
    let pillRight = x + cardW - 22;
    if (progress) {
      pillRight -= drawCanvasProgressPill(ctx, pillRight, y + 288, progressValueNumber, progressCount, { theme, bodyFont, main }) + 8;
    }
    drawCanvasPill(ctx, pillRight, y + 288, platformDisplayName(game.platform || "Game"), { theme, bodyFont, align: "right" });
    ctx.textAlign = "left";
  }
}

function drawCanvasGlow(ctx, x, y, radius, color, alpha) {
  if (!alpha) return;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, canvasRgba(color, alpha));
  glow.addColorStop(1, canvasRgba(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawCanvasPill(ctx, right, y, text, { theme, bodyFont, align = "right" }) {
  const label = String(text || "").trim();
  if (!label) return 0;
  ctx.save();
  ctx.font = `800 15px ${bodyFont}`;
  const width = Math.ceil(ctx.measureText(label).width) + 26;
  const height = 28;
  const x = align === "right" ? right - width : right;
  drawRoundedRect(ctx, x, y, width, height, 10, theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)");
  drawRoundedStroke(ctx, x, y, width, height, 10, theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(255,255,255,.15)");
  ctx.fillStyle = theme.mode === "light" ? "#151925" : "#f6f7fb";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + width / 2, y + height / 2 + 1);
  ctx.restore();
  return width;
}

function drawCanvasProgressPill(ctx, right, y, progress, count, { theme, bodyFont, main }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const label = [`${pct}%`, count || ""].filter(Boolean).join(" · ");
  ctx.save();
  ctx.font = `900 15px ${bodyFont}`;
  const width = Math.max(118, Math.ceil(ctx.measureText(label).width) + 34);
  const height = 28;
  const x = right - width;
  drawRoundedRect(ctx, x, y, width, height, 10, theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)");
  drawRoundedRect(ctx, x + 4, y + 4, Math.max(10, (width - 8) * pct / 100), height - 8, 8, canvasRgba(main, theme.mode === "light" ? 0.32 : 0.42));
  drawRoundedStroke(ctx, x, y, width, height, 10, theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(255,255,255,.15)");
  ctx.fillStyle = theme.mode === "light" ? "#151925" : "#f6f7fb";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + width / 2, y + height / 2 + 1);
  ctx.restore();
  return width;
}

function canvasProgressCount(label = "") {
  const match = String(label).match(/(\d+\s*\/\s*\d+)/);
  return match ? match[1].replace(/\s+/g, "") : "";
}

function cleanCanvasSiteUrl(value) {
  return String(value || "")
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

function canvasTitleFont(theme) {
  return canvasFontFamily(theme?.accentFont, true);
}

function canvasBodyFont() {
  return "\"Cascadia Code\", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
}

function canvasFontFamily(value, fallbackToBody = false) {
  const fonts = {
    antique: "\"Antique Olive Nord\"",
    georgia: "\"Georgia Bold\"",
    pokemon: "\"Pokemon GBA\"",
    pixel: "\"04B 30\"",
    michroma: "\"Michroma\"",
    minecraft: "\"Minecraft\"",
    mata: "\"Mata Regular\"",
  };
  return fonts[value] || (fallbackToBody ? canvasBodyFont() : "\"Cascadia Code\"");
}

function canvasThemeColorBySource(theme, source, main, accent) {
  if (source === "accent") return accent;
  if (source === "gradient") return theme.gradientColor || main;
  if (source === "extra") return theme.extraColor || accent;
  return main;
}

function drawRoundedRect(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, width, height, radius);
  else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawRoundedStroke(ctx, x, y, width, height, radius, stroke) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, width, height, radius);
  else {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCanvasImageContain(ctx, image, x, y, width, height, radius = 0) {
  ctx.save();
  if (radius) {
    drawRoundedPath(ctx, x, y, width, height, radius);
    ctx.clip();
  }
  const scale = Math.min(width / image.width, height / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  ctx.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
  ctx.restore();
}

function drawCanvasImageCover(ctx, image, x, y, width, height, radius = 0) {
  ctx.save();
  if (radius) {
    drawRoundedPath(ctx, x, y, width, height, radius);
    ctx.clip();
  }
  const scale = Math.max(width / image.width, height / image.height);
  const drawW = image.width * scale;
  const drawH = image.height * scale;
  ctx.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
  ctx.restore();
}

function drawRoundedPath(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
}

function canvasRgba(hex, alpha) {
  const value = String(hex || "").replace("#", "");
  const number = /^[0-9a-fA-F]{6}$/.test(value) ? Number.parseInt(value, 16) : 0xff0039;
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      line = word;
      lines += 1;
      if (lines >= maxLines) return;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

function loadCanvasImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (!blob) return reject(new Error("Canvas export failed"));
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        resolve();
      }, "image/png");
    } catch (error) {
      reject(error);
    }
  });
}

function scrollToSearchArea() {
  scrollWithSound(document.querySelector(".toolbar"));
  window.requestAnimationFrame(() => el.searchInput?.focus({ preventScroll: true }));
}

function scrollToGameList() {
  scrollWithSound(document.querySelector("#backlog"));
}

function scrollToFinishedSection() {
  scrollWithSound(document.querySelector("#completed"));
}

function bindLatestFinishedHeading() {
  const heading = el.playingFinished?.querySelector(".achievement-subtitle");
  if (!heading) return;
  heading.setAttribute("role", "button");
  heading.tabIndex = 0;
  heading.title = "Go to Finished games";
  heading.addEventListener("click", scrollToFinishedSection);
  heading.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    scrollToFinishedSection();
  });
}

function updatePlayingFinishedEdges() {
  const list = el.playingFinishedList;
  const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth - 1);
  const hasOverflow = maxScroll > 2;
  el.playingFinished.classList.toggle("finished-at-start", !hasOverflow || list.scrollLeft <= 2);
  el.playingFinished.classList.toggle("finished-at-end", !hasOverflow || list.scrollLeft >= maxScroll);
  el.playingFinished.classList.toggle("finished-has-overflow", hasOverflow);
}

function slidePlaying(direction) {
  slideHorizontalCarousel(el.playingList, direction);
}

function updatePlayingSliderControls() {
  const carousel = horizontalCarouselState(el.playingList);
  const keepFilteredControls = !carousel.overflow && normalizeStreamFilterMode(state.completedStreamMode) !== "all" && el.playingList.children.length > 0;
  el.playingPrevButton.hidden = !carousel.overflow && !keepFilteredControls;
  el.playingNextButton.hidden = !carousel.overflow && !keepFilteredControls;
  el.playingPrevButton.disabled = carousel.atStart;
  el.playingNextButton.disabled = carousel.atEnd;
  el.playingSection.classList.toggle("playing-at-start", carousel.atStart);
  el.playingSection.classList.toggle("playing-at-end", carousel.atEnd);
}

function schedulePlayingCardHeightSync() {
  cancelAnimationFrame(state.playingHeightFrame);
  state.playingHeightFrame = requestAnimationFrame(() => {
    state.playingHeightFrame = requestAnimationFrame(equalizeMobilePlayingCards);
  });
}

function equalizeMobilePlayingCards() {
  state.playingHeightFrame = 0;
  el.playingList.style.removeProperty("--mobile-playing-card-height");
}

async function refreshAchievements() {
  if (achievementRefreshPromise) return achievementRefreshPromise;
  achievementRefreshPromise = refreshAchievementsFromProviders();
  try {
    await achievementRefreshPromise;
  } finally {
    achievementRefreshPromise = null;
  }
}

async function refreshAchievementsFromProviders() {
  const psnUser = state.settings.psnUser || "";
  const cacheKey = achievementSettingsKey(state.settings);
  const forceRefresh = state.settings.forceCacheOnLoad === true;
  const cached = forceRefresh ? null : readAchievementCache(cacheKey);
  if (cached) {
    renderAchievements(cached.psn || {}, cached.steam || emptySteamActivity(), cached.xbox || emptyXboxActivity());
    render();
    if (!achievementCacheNeedsRefresh(cacheKey)) return;
  }
  const psnRequest = psnUser
    ? (async () => {
        const params = achievementParams({ user: psnUser, schema: "3" }, forceRefresh);
        const response = await fetch(`/api/achievements?${params}`);
        return response.json();
      })()
    : Promise.resolve({ user: "", achievements: [], games: [], platinums: [], sourceUrl: "https://www.playstation.com/", source: "psn" });
  const [psnResult, steamResult, xboxResult] = await Promise.allSettled([psnRequest, fetchSteamActivity(forceRefresh), fetchXboxActivity(forceRefresh)]);
  const psnData = psnResult.status === "fulfilled"
    ? psnResult.value
    : { user: psnUser, achievements: [], sourceUrl: "https://www.playstation.com/", source: "psn", authError: true };
  const steamData = steamResult.status === "fulfilled" ? steamResult.value : emptySteamActivity();
  const xboxData = xboxResult.status === "fulfilled" ? xboxResult.value : emptyXboxActivity();
  const nextData = {
    psn: keepLastGoodAchievementProvider(cached?.psn, psnData),
    steam: keepLastGoodAchievementProvider(cached?.steam, steamData),
    xbox: keepLastGoodAchievementProvider(cached?.xbox, xboxData),
  };
  notifyAchievementProviderIssues(nextData.psn, nextData.steam, nextData.xbox);
  writeAchievementCache(cacheKey, nextData);
  renderAchievements(
    nextData.psn,
    nextData.steam,
    nextData.xbox
  );
  render();
}

function achievementCacheNeedsRefresh(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(ACHIEVEMENT_CACHE_KEY) || "{}");
    const updatedAt = Number(cached?.updatedAt || 0);
    return cached?.key === key && updatedAt > 0 && Date.now() - updatedAt >= ACHIEVEMENT_CACHE_REFRESH_MS;
  } catch {
    return false;
  }
}

function keepLastGoodAchievementProvider(previous = {}, next = {}) {
  if (!previous || !achievementProviderHasData(previous)) return next;
  if (next.authError || next.needsSetup || next.error || !achievementProviderHasData(next)) return previous;
  const previousHasLists = Boolean(previous.achievements?.length || previous.games?.length || previous.platinums?.length || previous.completed?.length || previous.cardGames?.length);
  const nextHasLists = Boolean(next.achievements?.length || next.games?.length || next.platinums?.length || next.completed?.length || next.cardGames?.length);
  if (previousHasLists && !nextHasLists) return previous;
  return next;
}

function achievementProviderHasData(data = {}) {
  return Boolean(
    data.summary
    || data.totalEarned
    || data.achievements?.length
    || data.games?.length
    || data.platinums?.length
    || data.completed?.length
    || data.cardGames?.length
  );
}

function notifyAchievementProviderIssues(psnData = {}, steamData = {}, xboxData = {}) {
  if (!state.canEdit) return;
  const status = state.integrationStatus || {};
  const issues = [
    achievementProviderIssue(psnData, state.settings.psnUser, status.PSN_NPSSO, "PSN token needs refreshing.", "PSN needs setup."),
    achievementProviderIssue(steamData, state.settings.steamUser, status.STEAM_API_KEY, "Steam achievements need attention.", "Steam achievements need setup."),
    achievementProviderIssue(xboxData, state.settings.microsoftUser, status.OPENXBL_API_KEY, "Xbox achievements need attention.", "Xbox achievements need setup."),
  ].filter(Boolean);
  const key = issues.join("|");
  if (!key || state.achievementNoticeKey === key) return;
  state.achievementNoticeKey = key;
  showToast(issues.join(" "), "error");
}

function achievementProviderIssue(data = {}, username = "", apiSet, authMessage, setupMessage) {
  if (achievementProviderNeedsPairing(data, username, apiSet)) return setupMessage;
  const hasUser = Boolean(String(username || "").trim());
  const apiKnown = apiSet === true || apiSet === false;
  const hasApi = apiSet === true;
  if (data.authError && hasUser && (!apiKnown || hasApi)) return authMessage;
  return "";
}

function achievementProviderNeedsPairing(data = {}, username = "", apiSet) {
  const hasUser = Boolean(String(username || "").trim());
  const apiKnown = apiSet === true || apiSet === false;
  const hasApi = apiSet === true;
  return apiKnown ? hasUser !== hasApi : hasUser && data.needsSetup;
}

function achievementSetupNotices(psnData = {}, steamData = {}, xboxData = {}) {
  const status = state.integrationStatus || {};
  return [
    achievementPanelNotice(psnData, state.settings.psnUser, status.PSN_NPSSO, "Set up PSN", "Refresh PSN token", "https://ca.account.sony.com/api/v1/ssocookie"),
    achievementPanelNotice(xboxData, state.settings.microsoftUser, status.OPENXBL_API_KEY, "Set up Xbox", "Check Xbox setup", "https://xbl.io/"),
    achievementPanelNotice(steamData, state.settings.steamUser, status.STEAM_API_KEY, "Set up Steam", "Check Steam setup", steamData.sourceUrl || "https://steamcommunity.com/"),
  ].filter(Boolean);
}

function achievementPanelNotice(data = {}, username = "", apiSet, setupLabel, authLabel, url) {
  const hasUser = Boolean(String(username || "").trim());
  if (!hasUser && apiSet === false) return null;
  if (achievementProviderNeedsPairing(data, username, apiSet)) return [setupLabel, url];
  if (data.authError && hasUser && apiSet !== false) return [authLabel, url];
  return null;
}

function achievementPanelNeedsSetup(data = {}, username = "", apiSet) {
  return Boolean(String(username || "").trim()) && achievementProviderNeedsPairing(data, username, apiSet);
}

async function fetchXboxActivity(forceRefresh = state.settings.forceCacheOnLoad === true) {
  const params = achievementParams({ schema: "2" }, forceRefresh);
  if (state.settings.microsoftUser) params.set("user", state.settings.microsoftUser);
  const response = await fetch(`/api/xbox-achievements?${params}`, { cache: "no-store" });
  const data = await response.json().catch(() => emptyXboxActivity());
  if (data.needsSetup) return { ...emptyXboxActivity(), source: "xbox", sourceUrl: data.sourceUrl || "https://xbl.io/", needsSetup: true, error: data.error || "" };
  if (!response.ok || data.authError || data.error) {
    if (!data.needsSetup) console.warn("[trophies] Xbox activity unavailable", data.error || response.status);
    return { ...emptyXboxActivity(), source: "xbox", sourceUrl: data.sourceUrl || "https://xbl.io/", authError: Boolean(data.authError || data.error || !response.ok), error: data.error || "" };
  }
  return data;
}

function emptyXboxActivity() {
  return { achievements: [], games: [], completed: [], totalEarned: 0, sourceUrl: "" };
}

async function fetchSteamActivity(forceRefresh = state.settings.forceCacheOnLoad === true) {
  const steamUser = state.settings.steamUser || "";
  if (!steamUser) return emptySteamActivity();
  const steamGames = await fetchSteamAccountActivity(steamUser, forceRefresh);
  if (steamGames?.needsSetup || steamGames?.authError) {
    return {
      ...emptySteamActivity(),
      source: "steam",
      sourceUrl: steamProfileUrl(steamUser) || "https://steamcommunity.com/",
      needsSetup: Boolean(steamGames.needsSetup),
      authError: Boolean(steamGames.authError),
      error: steamGames.error || "",
    };
  }
  state.steamOwnedAppIds = new Set(steamGames.map((game) => game.appId));
  const results = steamGames.map((steamGame) => {
    const game = steamActivityGame(steamGame);
    const achievements = Array.isArray(steamGame.achievements) ? steamGame.achievements : [];
    const earned = achievements.filter((achievement) => achievement.earned).length;
    const total = achievements.length;
    state.cardTrophies[`steam:${steamGame.appId}`] = { loading: false, achievements, trophies: achievements, earned, total };
    return { game, achievements, earned, total };
  }).filter((result) => result.total > 0);
  const achievements = results.flatMap(({ game, achievements }) => achievements
    .filter((achievement) => achievement.earned && achievement.earnedAt)
    .map((achievement) => ({
      title: achievement.title || "Achievement unlocked",
      game: game.title,
      earnedAt: achievement.earnedAt,
      rawEarnedAt: achievement.rawEarnedAt || achievement.earnedAt,
      rarity: "Steam",
      type: "achievement",
      icon: achievement.icon || platformLogo("Steam"),
      url: game.storeLinks?.steam || hltbUrlFor(game) || "",
      source: "steam",
      platform: "Steam",
    })));
  achievements.sort(compareEarnedTrophies);
  const completed = results
    .filter(({ earned, total }) => total > 0 && earned >= total)
    .map(({ game, achievements, earned, total }) => {
      const latest = achievements.filter((achievement) => achievement.earned).sort(compareEarnedTrophies)[0];
      return {
        title: game.title,
        cover: game.cover ? coverDisplayUrl(game.cover, "card") : steamLibraryCoverUrl(game.steamAppId),
        trophyName: "100% Achievements",
        trophyIcon: game.steamIcon || platformLogo("Steam"),
        earnedAt: latest?.earnedAt || formatLongDate(game.completedAt),
        rawEarnedAt: latest?.rawEarnedAt || game.completedAt || "",
        platform: "Steam",
        url: game.storeLinks?.steam || hltbUrlFor(game) || "",
        gameId: game.localGameId || "",
        source: "steam",
        earned,
        total,
      };
    });
  const totalEarned = results.reduce((sum, result) => sum + result.earned, 0);
  return {
    achievements,
    games: results.map(({ game, earned, total }) => ({ title: game.title, game: `${total ? Math.round((earned / total) * 100) : 0}% · ${earned}/${total} achievements` })),
    ownedAppIds: steamGames.map((game) => cleanSteamAppId(game.appId)).filter(Boolean),
    cardGames: results
      .filter(({ game }) => Boolean(game.playing))
      .map(({ game, achievements, earned, total }) => ({ appId: game.steamAppId, achievements, earned, total })),
    completed,
    totalEarned,
    sourceUrl: steamProfileUrl(steamUser),
  };
}

async function fetchSteamAccountActivity(steamUser = state.settings.steamUser || "", forceRefresh = state.settings.forceCacheOnLoad === true) {
  const games = [];
  let cursor = 0;
  for (let page = 0; page < 20 && cursor !== null; page += 1) {
    const params = achievementParams({ activity: "1", cursor: String(cursor), limit: "20", debug: "1" }, forceRefresh);
    if (steamUser) params.set("user", steamUser);
    const response = await fetch(`/api/steam-achievements?${params}`);
    const data = await response.json().catch(() => ({ games: [], error: "Invalid Steam activity response" }));
    if (!response.ok || data.needsSetup || data.authError || data.error) {
      console.warn("[trophies] Steam account activity unavailable", {
        status: response.status,
        error: data.error || "",
        debug: data.debug || "",
        needsSetup: Boolean(data.needsSetup),
        authError: Boolean(data.authError),
      });
      if (!games.length) return { needsSetup: Boolean(data.needsSetup), authError: Boolean(data.authError || data.error || !response.ok), error: data.error || "" };
      break;
    }
    games.push(...(Array.isArray(data.games) ? data.games : []));
    cursor = data.nextCursor !== null && Number.isFinite(Number(data.nextCursor)) ? Number(data.nextCursor) : null;
  }
  return games;
}

function achievementParams(values = {}, forceRefresh = state.settings.forceCacheOnLoad === true) {
  const params = new URLSearchParams(values);
  params.set("lang", currentLanguage());
  if (forceRefresh) params.set("fresh", String(Date.now()));
  return params;
}

function achievementSettingsKey(settings = state.settings) {
  return [
    cleanPsnUser(settings.psnUser),
    cleanSteamUser(settings.steamUser),
    cleanMicrosoftUser(settings.microsoftUser),
  ].join("|");
}

function readAchievementCache(key) {
  try {
    const cached = JSON.parse(localStorage.getItem(ACHIEVEMENT_CACHE_KEY) || "{}");
    if (!cached?.updatedAt) return null;
    if (cached?.key === key && hasAchievementProviderIssue(cached.data)) {
      localStorage.removeItem(ACHIEVEMENT_CACHE_KEY);
      return null;
    }
    return cached?.key === key && cached.data ? cached.data : null;
  } catch {
    return null;
  }
}

function writeAchievementCache(key, data) {
  try {
    if (hasAchievementProviderIssue(data)) return;
    localStorage.setItem(ACHIEVEMENT_CACHE_KEY, JSON.stringify({ key, data, updatedAt: Date.now() }));
  } catch {
    // Achievement cache is only a load-time shortcut.
  }
}

function hasAchievementProviderIssue(data = {}) {
  return Boolean(data?.psn?.authError || data?.psn?.needsSetup || data?.steam?.authError || data?.steam?.needsSetup || data?.xbox?.authError || data?.xbox?.needsSetup);
}

function steamActivityGame(steamGame) {
  const appId = cleanSteamAppId(steamGame.appId);
  const localGame = state.games.find((game) => !game.deletedAt && isPcGame(game) && steamAppIdFor(game) === appId);
  const storeUrl = `https://store.steampowered.com/app/${encodeURIComponent(appId)}`;
  return {
    ...(localGame || {}),
    id: localGame?.id || `steam-${appId}`,
    localGameId: localGame?.completedAt ? localGame.id : "",
    title: localGame?.title || steamGame.name || `Steam game ${appId}`,
    platform: "Steam",
    steamAppId: appId,
    steamIcon: steamGameIconUrl(steamGame),
    cover: localGame?.cover || steamLibraryCoverUrl(appId),
    storeLinks: { ...(localGame?.storeLinks || {}), steam: localGame?.storeLinks?.steam || storeUrl },
  };
}

function steamGameIconUrl(game) {
  const appId = cleanSteamAppId(game?.appId);
  const hash = String(game?.imgIconUrl || "").trim();
  return appId && hash ? `https://media.steampowered.com/steamcommunity/public/images/apps/${appId}/${hash}.jpg` : platformLogo("Steam");
}

function steamLibraryCoverUrl(appId) {
  const id = cleanSteamAppId(appId);
  return id ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg` : "";
}

function steamProfileUrl(user) {
  const value = String(user || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^\d{17}$/.test(value)) return `https://steamcommunity.com/profiles/${encodeURIComponent(value)}/games/?tab=all`;
  return `https://steamcommunity.com/id/${encodeURIComponent(value)}/games/?tab=all`;
}

function emptySteamActivity() {
  return { achievements: [], games: [], cardGames: [], ownedAppIds: [], completed: [], totalEarned: 0, sourceUrl: "" };
}

function steamAchievementParams(appId, steamUser = state.settings.steamUser || "") {
  const params = achievementParams({ appId, debug: "1" });
  if (steamUser) params.set("user", steamUser);
  return params;
}

function renderAchievements(data = {}, steamData = state.steamActivity || emptySteamActivity(), xboxData = state.xboxActivity || emptyXboxActivity()) {
  const sourceUrl = data.sourceUrl || "https://www.playstation.com/";
  const platinums = Array.isArray(data.platinums) ? data.platinums : [];
  cachePlatinumMetadata(platinums);
  state.psnActivity = {
    achievements: Array.isArray(data.achievements) ? data.achievements : [],
    games: Array.isArray(data.games) ? data.games : [],
    platinums,
    summary: data.summary || null,
    sourceUrl,
  };
  state.steamActivity = {
    achievements: Array.isArray(steamData.achievements) ? steamData.achievements : [],
    games: Array.isArray(steamData.games) ? steamData.games : [],
    completed: Array.isArray(steamData.completed) ? steamData.completed : [],
    totalEarned: Number(steamData.totalEarned || 0),
    sourceUrl: steamData.sourceUrl || "",
  };
  state.steamOwnedAppIds = new Set((steamData.ownedAppIds || []).map(cleanSteamAppId).filter(Boolean));
  (steamData.cardGames || []).forEach((entry) => {
    const appId = cleanSteamAppId(entry.appId);
    if (!appId) return;
    const achievements = Array.isArray(entry.achievements) ? entry.achievements : [];
    state.cardTrophies[`steam:${appId}`] = {
      loading: false,
      achievements,
      trophies: achievements,
      earned: Number(entry.earned ?? achievements.filter((achievement) => achievement.earned).length),
      total: Number(entry.total ?? achievements.length),
    };
  });
  state.xboxActivity = {
    achievements: Array.isArray(xboxData.achievements) ? xboxData.achievements : [],
    games: Array.isArray(xboxData.games) ? xboxData.games : [],
    completed: Array.isArray(xboxData.completed) ? xboxData.completed : [],
    totalEarned: Number(xboxData.totalEarned || 0),
    sourceUrl: xboxData.sourceUrl || "",
  };
  renderPlayingSection();
  const panel = achievementPanelMarkup({
    psn: { ...data, ...state.psnActivity },
    steam: { ...steamData, ...state.steamActivity },
    xbox: { ...xboxData, ...state.xboxActivity },
    setupNotices: achievementSetupNotices(data, steamData, xboxData),
    trophyIconHtml: trophyIcon(),
    platformBadge,
    platformLogo,
    trophyTone,
    escape: escapeHtml,
    translate: tt,
  });
  el.achievementPanel.innerHTML = panel.html;
  el.achievementPanel.querySelector("[data-action='platinums']")?.addEventListener("click", () => openPlatinumDialog());
  scheduleMobilePaintRefresh();
}

function openPlatinumDialog(year = null) {
  const platinums = platinumItems();
  const requestedYear = typeof year === "string" || typeof year === "number" ? String(year) : "";
  const years = requestedYear && requestedYear !== "all"
    ? unique([requestedYear, ...platinumYears(platinums)]).sort((a, b) => b.localeCompare(a))
    : platinumYears(platinums);
  if (requestedYear) state.platinumYear = requestedYear;
  if (state.platinumYear !== "all" && !years.includes(state.platinumYear)) state.platinumYear = "all";
  renderPlatinumDialog(platinums, years);
  if (!el.platinumDialog.open) el.platinumDialog.showModal();
  syncScrollLock();
  hydratePlatinumCovers(platinums);
}

function renderPlatinumDialog(platinums = platinumItems(), years = platinumYears(platinums)) {
  const selected = state.platinumYear;
  const platforms = platinumPlatforms(platinums);
  if (state.platinumPlatform !== "all" && !platforms.includes(state.platinumPlatform)) state.platinumPlatform = "all";
  const visible = sortedPlatinums(platinums.filter((item) => (
    (selected === "all" || platinumYearFor(item) === selected)
    && (state.platinumPlatform === "all" || platinumPlatformFor(item) === state.platinumPlatform)
  )));
  el.platinumTitle.innerHTML = `${trophyIcon()} <span>${escapeHtml(tt("COMPLETED"))}</span>`;
  el.platinumCount.textContent = tt("{count} completed", { count: visible.length });
  el.platinumList.classList.toggle("list-view", state.platinumViewMode === "list");
  renderModeToggle(el.platinumViewToggleButton, state.platinumViewMode);
  el.platinumViewToggleButton.title = tt(state.platinumViewMode === "grid" ? "Grid view" : "List view");
  el.platinumViewToggleButton.setAttribute("aria-label", el.platinumViewToggleButton.title);
  el.platinumSortSelect.value = state.platinumSort;
  el.platinumSortDirection.innerHTML = sortArrowIcon(state.platinumDirection === "desc");
  el.platinumSortDirection.title = tt(state.platinumDirection === "asc" ? "Sort ascending" : "Sort descending");
  el.platinumSortDirection.setAttribute("aria-label", el.platinumSortDirection.title);
  el.platinumSortDirection.classList.toggle("desc", state.platinumDirection === "desc");
  el.platinumSortSelect.onchange = () => {
    state.platinumSort = el.platinumSortSelect.value || "time";
    renderPlatinumDialog(platinums, years);
  };
  el.platinumSortDirection.onclick = () => {
    state.platinumDirection = state.platinumDirection === "asc" ? "desc" : "asc";
    renderPlatinumDialog(platinums, years);
  };
  el.platinumYearSelect.innerHTML = platinums.length ? [
    `<option value="all">${escapeHtml(tt("All"))}</option>`,
    ...years.map((year) => `<option value="${escapeHtml(year)}">${escapeHtml(year)}</option>`),
  ].join("") : `<option value="all">${escapeHtml(tt("No completed"))}</option>`;
  el.platinumYearSelect.value = selected;
  el.platinumYearSelect.onchange = () => {
    state.platinumYear = el.platinumYearSelect.value || "all";
    renderPlatinumDialog(platinums, years);
  };
  el.platinumPlatformSelect.innerHTML = [
    `<option value="all">${escapeHtml(tt("All"))}</option>`,
    ...platforms.map((platform) => `<option value="${escapeHtml(platform)}">${escapeHtml(platinumPlatformLabel(platform))}</option>`),
  ].join("");
  el.platinumPlatformSelect.value = state.platinumPlatform;
  el.platinumPlatformSelect.onchange = () => {
    state.platinumPlatform = el.platinumPlatformSelect.value || "all";
    renderPlatinumDialog(platinums, years);
  };
  syncStyledSelect(el.platinumYearSelect);
  syncStyledSelect(el.platinumPlatformSelect, { logos: true });
  syncStyledSelect(el.platinumSortSelect);
  el.platinumList.innerHTML = visible.length ? visible.map(platinumCard).join("") : `<div class="empty">No completed games tracked yet.</div>`;
  el.platinumList.querySelectorAll("[data-game-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const gameId = button.dataset.gameId;
      el.platinumDialog.close();
      openDetail(gameId);
    });
  });
}

function sortedPlatinums(platinums) {
  const direction = state.platinumDirection === "asc" ? 1 : -1;
  return [...platinums].sort((a, b) => {
    if (state.platinumSort === "name") {
      return direction * (stringCompare(a.trophyName || "Platinum", b.trophyName || "Platinum") || stringCompare(a.title, b.title));
    }
    return direction * (platinumTimeValue(a) - platinumTimeValue(b) || stringCompare(a.title, b.title));
  });
}

function platinumTimeValue(item) {
  const raw = item.rawEarnedAt || item.earnedAt || "";
  const time = new Date(raw).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function platinumItems() {
  const psnPlatinums = (state.psnActivity.platinums || []).map((item) => {
    const localGame = localGameForTitle(item.title);
    const cachedMeta = cachedPlatinumMetadata(item.title);
    const manualMeta = manualPlatinumMetaForItem(item);
    return {
      title: item.title || "Platinum game",
      cover: platinumCoverFor(item),
      trophyName: manualMeta?.trophyName || (item.trophyName && item.trophyName !== "Platinum" ? item.trophyName : (cachedMeta?.trophyName || item.trophyName || "Platinum")),
      trophyIcon: manualMeta?.icon || item.icon || cachedMeta?.icon || platformLogo("PS5"),
      earnedAt: item.earnedAt || "",
      rawEarnedAt: item.rawEarnedAt || "",
      platform: item.platform || localGame?.platform || "",
      url: item.url || state.psnActivity.sourceUrl || "",
      gameId: localGame?.completedAt ? localGame.id : "",
    };
  });
  const steamCompleted = (state.steamActivity.completed || []).map((item) => ({
    ...item,
    cover: activityCoverOverride(item) || item.cover || localCoverForTitle(item.title, "card"),
    trophyIcon: item.trophyIcon || platformLogo("Steam"),
    trophyName: item.trophyName || "100% Achievements",
    platform: item.platform || "Steam",
  }));
  const xboxCompleted = (state.xboxActivity.completed || []).map((item) => {
    const localGame = localXboxGameForTitle(item.title);
    const cover = item.cover || (localGame?.cover ? coverDisplayUrl(localGame.cover, "card") : "") || platinumCoverFor(item);
    return {
      ...item,
      cover,
      trophyIcon: cover || item.trophyIcon || platformLogo("Xbox"),
      trophyName: item.trophyName || "100% Achievements",
      platform: item.platform || "Xbox",
      gameId: localGame?.completedAt ? localGame.id : "",
    };
  });
  if (psnPlatinums.length || steamCompleted.length || xboxCompleted.length) return [...psnPlatinums, ...steamCompleted, ...xboxCompleted];
  return state.games
    .filter((game) => !game.deletedAt && game.platinum)
    .sort((a, b) => String(b.completedAt || "").localeCompare(String(a.completedAt || "")) || stringCompare(a.title, b.title))
    .map((game) => ({
      title: game.title,
      cover: game.cover ? coverDisplayUrl(game.cover, "card") : "",
      trophyName: "Platinum",
      trophyIcon: platformLogo("PS5"),
      earnedAt: formatLongDate(game.completedAt),
      rawEarnedAt: game.completedAt || "",
      platform: game.platform || "",
      url: matchedPsnGame(game)?.url || "",
      gameId: game.id,
    }));
}

function localGameForTitle(title) {
  const normalized = normalizeTitleForMatch(title);
  if (!normalized) return null;
  const candidates = state.games
    .flatMap((game) => unique([game.trophyName, game.title])
      .map((value) => ({ game, gameTitle: normalizeTitleForMatch(value) })))
    .filter((entry) => entry.gameTitle && compatibleTitleNumbers(normalized, entry.gameTitle) && (
      entry.gameTitle === normalized
      || entry.gameTitle.includes(normalized)
      || normalized.includes(entry.gameTitle)
    ));
  return candidates
    .sort((a, b) => {
      if (a.gameTitle === normalized && b.gameTitle !== normalized) return -1;
      if (b.gameTitle === normalized && a.gameTitle !== normalized) return 1;
      return b.gameTitle.length - a.gameTitle.length;
    })[0]?.game || null;
}

function localXboxGameForTitle(title) {
  return state.games
    .filter((game) => !game.deletedAt && isMicrosoftAchievementGame(game))
    .map((game) => ({ game, score: Math.max(psnTitleMatchScore(game.trophyName, title), psnTitleMatchScore(game.title, title)) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || stringCompare(a.game.title, b.game.title))[0]?.game || null;
}

function compatibleTitleNumbers(a, b) {
  const numbersA = titleNumberTokens(a);
  const numbersB = titleNumberTokens(b);
  if (!numbersA.size && !numbersB.size) return true;
  if (numbersA.size !== numbersB.size) return false;
  return [...numbersA].every((number) => numbersB.has(number));
}

function titleNumberTokens(value) {
  return new Set(String(value || "").match(/\d+/g) || []);
}

function localCoverForTitle(title, size = "card") {
  const match = localGameForTitle(title);
  return match?.cover ? coverDisplayUrl(match.cover, size) : "";
}

function platinumCoverFor(input) {
  const title = platinumInputTitle(input);
  const normalized = normalizeTitleForMatch(title);
  if (!normalized) return "";
  const cached = state.platinumCoverCache[normalized];
  return manualPlatinumCoverForItem(input) || localCoverForTitle(title, "card") || (cached === "__missing" ? "" : cached || "");
}

function manualPlatinumCoverForItem(input) {
  const title = platinumInputTitle(input);
  const normalized = normalizeTitleForMatch(title);
  if (!normalized) return "";
  return activityCoverOverride(input) || MANUAL_PLATINUM_COVER_OVERRIDES.find((entry) => manualPlatinumEntryMatches(entry, normalized, input))?.cover || "";
}

function manualPlatinumMetaForItem(input) {
  const title = platinumInputTitle(input);
  const normalized = normalizeTitleForMatch(title);
  if (!normalized) return null;
  return MANUAL_PLATINUM_META_OVERRIDES.find((entry) => manualPlatinumEntryMatches(entry, normalized, input)) || null;
}

function platinumInputTitle(input) {
  return typeof input === "string" ? input : input?.title || "";
}

function manualPlatinumEntryMatches(entry, normalized, input = {}) {
  const haystack = normalizeTitleForMatch([
    typeof input === "string" ? input : "",
    input?.title,
    input?.icon,
    input?.trophyIcon,
    input?.npCommunicationId,
    input?.npServiceName,
    input?.url,
  ].filter(Boolean).join(" "));
  const idMatch = (entry.ids || []).some((id) => haystack.includes(normalizeTitleForMatch(id)));
  if (idMatch) return true;
  const exactMatch = (entry.exact || []).some((title) => normalized === normalizeTitleForMatch(title));
  if ((entry.exact || []).length) return exactMatch;
  const includesTerm = (term) => {
    const normalizedTerm = normalizeTitleForMatch(term);
    return Boolean(normalizedTerm && normalized.includes(normalizedTerm));
  };
  const hasMatches = entry.match.every(includesTerm);
  const hasExcluded = (entry.exclude || []).some(includesTerm);
  return hasMatches && !hasExcluded;
}

function loadPlatinumMetaCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PLATINUM_META_CACHE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function cachePlatinumMetadata(platinums = []) {
  let changed = false;
  platinums.forEach((item) => {
    const key = normalizeTitleForMatch(item.title);
    const icon = String(item.icon || "").trim();
    const trophyName = String(item.trophyName || "").trim();
    if (!key || !icon) return;
    const current = platinumMetaCache[key] || {};
    const next = {
      trophyName: trophyName && trophyName !== "Platinum" ? trophyName : current.trophyName || trophyName,
      icon,
    };
    if (next.trophyName !== current.trophyName || next.icon !== current.icon) {
      platinumMetaCache[key] = next;
      changed = true;
    }
  });
  if (changed) {
    try {
      localStorage.setItem(PLATINUM_META_CACHE_KEY, JSON.stringify(platinumMetaCache));
    } catch {
      // Platinum metadata cache is optional.
    }
  }
}

function cachedPlatinumMetadata(title) {
  const key = normalizeTitleForMatch(title);
  return key ? platinumMetaCache[key] || null : null;
}

function loadPlatinumCoverCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PLATINUM_COVER_CACHE_KEY) || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => key && typeof value === "string" && value && value !== "__missing"));
  } catch {
    return {};
  }
}

function savePlatinumCoverCache() {
  try {
    const covers = Object.fromEntries(Object.entries(state.platinumCoverCache).filter(([, value]) => value && value !== "__missing"));
    localStorage.setItem(PLATINUM_COVER_CACHE_KEY, JSON.stringify(covers));
  } catch {
    // Cover caching is an optional enhancement.
  }
}

async function hydratePlatinumCovers(platinums) {
  const missing = platinums
    .filter((item) => !localCoverForTitle(item.title) && !state.platinumCoverCache[normalizeTitleForMatch(item.title)])
    .slice(0, 64);
  if (!missing.length) return;
  await Promise.all(missing.map(async (item) => {
    const key = normalizeTitleForMatch(item.title);
    if (!key) return;
    try {
      const result = await lookupFirstResult(item.title);
      state.platinumCoverCache[key] = result?.cover ? coverDisplayUrl(result.cover, "card") : "__missing";
    } catch {
      state.platinumCoverCache[key] = "__missing";
    }
  }));
  savePlatinumCoverCache();
  if (el.platinumDialog.open) renderPlatinumDialog(platinumItems(), platinumYears(platinumItems()));
}

function platinumYears(platinums) {
  return [...new Set(platinums.map(platinumYearFor).filter(Boolean))].sort((a, b) => b.localeCompare(a));
}

function platinumPlatforms(platinums) {
  return [...new Set(platinums.map(platinumPlatformFor).filter(Boolean))].sort((a, b) => stringCompare(platinumPlatformLabel(a), platinumPlatformLabel(b)));
}

function platinumPlatformFor(item) {
  const raw = String(item.platform || "").trim();
  const platform = canonicalPlatform(raw);
  if (isPlayStationPlatform(platform) || /(playstation|ps[1-5]|psp|psvita|pspc)/.test(normalizeTag(raw))) return "PlayStation";
  if (["Xbox PC", "Xbox Series", "Xbox", "X360", "XOne"].includes(platform)) return "Xbox";
  return platform || raw;
}

function platinumPlatformLabel(platform) {
  return platform === "PlayStation" ? "PlayStation" : platformDisplayName(platform);
}

function platinumYearFor(item) {
  const raw = item.rawEarnedAt || item.earnedAt || "";
  const date = new Date(raw);
  if (!Number.isNaN(date.getTime())) return String(date.getFullYear());
  const match = String(raw).match(/\b(20\d{2}|19\d{2})\b/);
  return match ? match[1] : "";
}

function platinumCard(item) {
  const cover = activityCoverOverride(item) || item.cover || "";
  const artStyle = cover ? ` style="--platinum-art: url(&quot;${escapeHtml(cssUrl(cover))}&quot;)"` : "";
  const artClass = cover ? " has-platinum-art" : "";
  const coverPreview = cover
    ? `<img class="platinum-cover-preview" src="${escapeHtml(cover)}" alt="">`
    : "";
  const content = `
    ${cover ? `<span class="platinum-art-layer" aria-hidden="true"></span>` : ""}
    <span class="platinum-icon-wrap">
      <img class="platinum-icon" src="${escapeHtml(item.trophyIcon)}" alt="${escapeHtml(item.trophyName || "Platinum")}">
      ${coverPreview}
    </span>
    <div class="platinum-main">
      <strong>${escapeHtml(item.trophyName || "Platinum")}</strong>
      <span class="platinum-game">${escapeHtml(item.title)}</span>
      <span class="platinum-earned">${escapeHtml([item.platform, item.earnedAt].filter(Boolean).join(" · "))}</span>
    </div>
  `;
  if (item.gameId) {
    return completedCardMarkup({ title: item.title, cover, trophyIcon: item.trophyIcon, trophyName: item.trophyName || "Platinum", platform: item.platform, earnedAt: item.earnedAt, actionAttribute: `data-game-id="${escapeHtml(item.gameId)}"`, escape: escapeHtml, cssEscape: cssUrl });
  }
  if (item.url) {
    return `<a class="platinum-card${artClass}" href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer"${artStyle}>${content}</a>`;
  }
  return `<article class="platinum-card${artClass}"${artStyle}>${content}</article>`;
}

function achievementGameCard(game, sourceUrl) {
  const progress = achievementProgressPercent(game);
  return `
    <a class="achievement-game" href="${escapeHtml(game.url || sourceUrl)}" target="_blank" rel="noreferrer">
      <img src="${escapeHtml(game.icon || platformLogo("PS5"))}" alt="">
      <div>
        <strong>${escapeHtml(game.title || "Recent game")}</strong>
        <span>${escapeHtml([game.game, game.earnedAt].filter(Boolean).join(" · "))}</span>
        <em style="--progress:${progress}%"></em>
      </div>
    </a>
  `;
}

function progressValue(text) {
  const match = String(text || "").match(/(\d+(?:\.\d+)?)%/);
  if (!match) return 0;
  return Math.max(0, Math.min(100, Number(match[1])));
}

function achievementProgressPercent(value) {
  const explicitProgress = Number(value?.progress);
  if (Number.isFinite(explicitProgress)) return Math.max(0, Math.min(100, Math.round(explicitProgress)));
  return Math.round(progressValue(value?.game));
}

function trophyTone(value) {
  const text = String(value || "").toLowerCase();
  if (text.includes("platinum")) return "platinum";
  if (text.includes("gold")) return "gold";
  if (text.includes("silver")) return "silver";
  if (text.includes("bronze")) return "bronze";
  return "generic";
}

function renderStats() {
  const activeWithExpansions = filteredGames({ applyPreorder: false }).filter((game) => !game.completedAt);
  const active = activeWithExpansions.filter((game) => !game.dlc);
  const total = active.length;
  const currentYear = String(new Date().getFullYear());
  const listedCompleted = state.games.filter((game) => !game.deletedAt && Boolean(game.completedAt));
  const finishedGames = listedCompleted.filter((game) => !game.dlc);
  const finishedExpansions = listedCompleted.filter((game) => game.dlc);
  const finishedGamesThisYear = finishedGames.filter((game) => completionYear(game) === currentYear).length;
  const finishedExpansionsThisYear = finishedExpansions.filter((game) => completionYear(game) === currentYear).length;
  const markedCompleted = finishedGames.filter((game) => game.platinum);
  const markedCompletedThisYear = markedCompleted.filter((game) => completionYear(game) === currentYear).length;
  const counts = {
    new: active.filter((game) => game.section === "new").length,
    wanted: active.filter((game) => game.section === "wanted").length,
    upcoming: active.filter((game) => game.section === "upcoming").length,
    backlog: active.filter((game) => game.section === "backlog").length,
    completed: finishedGames.length,
  };
  el.stats.innerHTML = [
    stat(tt("Finished {year}", { year: currentYear }), finishedGamesThisYear, "done", {
      action: "completed",
      detail: completedStatDetail(currentYear, finishedGamesThisYear, counts.completed, markedCompletedThisYear, finishedExpansionsThisYear),
    }),
    stat(tt("Backlog"), counts.backlog, "backlog", { detail: sectionStatDetail("backlog", active, total) }),
    stat(tt("Upcoming"), counts.upcoming, "release", { detail: sectionStatDetail("upcoming", active, total) }),
    stat(tt("Available"), counts.wanted, "available", { detail: sectionStatDetail("wanted", active, total) }),
  ].join("");
  const completedStat = el.stats.querySelector("[data-stat-action='completed']");
  completedStat?.addEventListener("click", scrollToCompletedSection);
  completedStat?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      scrollToCompletedSection();
    }
  });
  el.stats.querySelectorAll("[data-stat-detail]:not([data-stat-action])").forEach((node) => {
    node.addEventListener("click", () => {
      node.classList.toggle("detail-open");
    });
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      node.classList.toggle("detail-open");
    });
  });
  for (const [section, count] of Object.entries(counts)) {
    const node = document.querySelector(`#${section}Count`);
    if (node) node.innerHTML = sectionCountLabel(section, activeWithExpansions, count);
  }
}

function stat(label, value, tone = "", options = {}) {
  const attrs = [
    options.action ? `data-stat-action="${escapeHtml(options.action)}"` : "",
    options.detail ? "data-stat-detail" : "",
    options.action || options.detail ? 'role="button" tabindex="0"' : "",
  ].filter(Boolean).join(" ");
  return `<div class="stat ${tone ? `stat-${tone}` : ""} ${options.action ? "stat-action" : ""}"${attrs ? ` ${attrs}` : ""}><strong>${value}</strong><span>${label}</span>${options.detail || ""}</div>`;
}

function sectionStatDetail(section, games, total) {
  const sectionGames = games.filter((game) => game.section === section);
  const preorderSummary = preorderStoreSummary(sectionGames);
  const preordered = preorderSummary.reduce((sum, [, count]) => sum + count, 0);
  return `
    <div class="stat-detail">
      <span>${gameCountText(sectionGames.length)}</span>
      ${preordered ? preorderCountPill(preordered, preorderSummary) : ""}
      <b>${escapeHtml(tt("Total {count}", { count: total }))}</b>
    </div>
  `;
}

function completedStatDetail(year, yearCount, total, completedYearCount, expansionsYearCount = 0) {
  const expansionText = expansionsYearCount ? tt(" (and {count} {item})", { count: expansionsYearCount, item: expansionsYearCount === 1 ? tt("expansion") : tt("expansions") }) : "";
  return `
    <div class="stat-detail">
      <span>${escapeHtml(tt("{count} {item} in {year}", { count: yearCount, item: yearCount === 1 ? tt("game") : tt("games"), year }))}${escapeHtml(expansionText)}</span>
      ${completedYearCount ? `<span class="completed-year-count-pill">${trophyIcon()}${escapeHtml(tt("{completed} completed of {total} this year", { completed: completedYearCount, total: yearCount }))}</span>` : ""}
      <b>${escapeHtml(tt("Total {count} finished {item}", { count: total, item: total === 1 ? tt("game") : tt("games") }))}</b>
    </div>
  `;
}

function scrollToCompletedSection() {
  scrollWithSound(document.querySelector("#completed"));
}

function sectionCountLabel(section, games, count) {
  const sectionGames = games.filter((game) => game.section === section);
  const preorderSummary = preorderStoreSummary(sectionGames);
  const preordered = preorderSummary.reduce((sum, [, storeCount]) => sum + storeCount, 0);
  const expansions = ["backlog", "upcoming", "wanted"].includes(section)
    ? sectionGames.filter((game) => game.dlc).length
    : 0;
  const mobile = window.matchMedia("(max-width: 689px)").matches;
  const expansionText = expansions && !mobile
    ? ` · ${escapeHtml(tt("{count} {item}", { count: expansions, item: tt(expansions === 1 ? "expansion" : "expansions") }))}`
    : "";
  return [
    preordered ? preorderCountPill(preordered, preorderSummary) : "",
    gameCountText(count + (mobile ? expansions : 0)) + expansionText,
  ].filter(Boolean).join("");
}

function gameCountText(count) {
  return escapeHtml(tt("{count} {item}", { count, item: count === 1 ? tt("game") : tt("games") }));
}

function preorderStoreSummary(games) {
  return topCounts(games.filter((game) => game.preorderStore), (game) => game.preorderStore);
}

function preorderCountPill(count, summary) {
  const rows = summary.map(([store, storeCount]) => `<span><strong>${escapeHtml(store)}</strong><em>${storeCount}</em></span>`).join("");
  const title = summary.map(([store, storeCount]) => `${store}: ${storeCount}`).join("\n");
  return `
    <span class="preorder-count-pill preorder-count-tooltip" tabindex="0" title="${escapeHtml(title)}">
      ${shoppingBagIcon()}${count} ${escapeHtml(tt(count === 1 ? "Preorder" : "Preorders"))}
      <span class="preorder-store-list" role="tooltip">${rows}</span>
    </span>
  `;
}

function renderReleaseCalendar() {
  mountReleaseCalendar(el.releaseCalendar, {
    games: state.games,
    offset: state.releaseCalendarOffset,
    weekStart: state.settings.weekStart,
    locale: currentLanguage(),
    translate: tt,
    onShift: (value) => {
      playUiSound("swipe", { direction: value });
      state.releaseCalendarOffset += value;
      renderReleaseCalendar();
    },
    onToday: () => {
      state.releaseCalendarOffset = 0;
      renderReleaseCalendar();
    },
    onOpen: openReleaseDialog,
  });
}

function openReleaseDialog(date, games = []) {
  if (!games.length) return;
  el.releaseDialogTitle.innerHTML = `${calendarMiniIcon()}<span>${escapeHtml(formatLongDate(date))}</span>`;
  el.releaseDialogList.innerHTML = "";
  games.forEach((game) => el.releaseDialogList.appendChild(cardFor(game, { staticCard: true, includePastRelease: true, releaseDialog: true })));
  settleAfterImages(el.releaseDialogList);
  el.releaseDialog.showModal();
  syncScrollLock();
  scheduleRenderSettle("release-dialog");
}

function validReleaseDate(value) {
  const date = dateOnly(value);
  if (!date) return false;
  const year = Number(date.slice(0, 4));
  return year >= 1990;
}

function topCounts(games, mapper, limit = 0) {
  const counts = new Map();
  games.forEach((game) => {
    const values = [mapper(game)].flat().filter(Boolean);
    values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  });
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || stringCompare(a[0], b[0]));
  return limit ? sorted.slice(0, limit) : sorted;
}

function platformCounts(games) {
  return topCounts(games, (game) => canonicalPlatform(game.platform));
}

function renderMobileTabs() {
  if (state.mobileSection === "drive") state.mobileSection = "shelf";
  if (!defaultCollectionListApplied) {
    const requestedList = new URLSearchParams(location.search).get("list");
    state.mobileSection = ["backlog", "shelf", "upcoming", "wanted"].includes(requestedList) ? requestedList : state.settings.defaultList || "backlog";
  }
  const sections = mobileSections();
  if (state.settings.hideShelf && state.mobileSection === "shelf") state.mobileSection = "backlog";
  const counts = mobileSectionCounts();
  if (!sections.includes(state.mobileSection)) state.mobileSection = sections[0] || "backlog";
  el.mobileTabs.forEach((button) => {
    const visible = sections.includes(button.dataset.mobileSection);
    button.hidden = !visible;
    const active = visible && button.dataset.mobileSection === state.mobileSection;
    button.classList.toggle("active", active);
    const label = mobileSectionLabel(button.dataset.mobileSection);
    const count = button.dataset.mobileSection === "new" ? (counts.new || 0) + (collectionUI?.pending().length || 0) : counts[button.dataset.mobileSection] || 0;
    button.innerHTML = `<span class="label">${escapeHtml(label)}</span>${button.dataset.mobileSection === "new" ? `<span class="count">${count}</span>` : ""}`;
  });
  const index = Math.max(0, sections.indexOf(state.mobileSection));
  const mobileTabs = document.querySelector(".mobile-section-tabs");
  mobileTabs?.style.setProperty("--mobile-tab-count", String(sections.length));
  mobileTabs?.style.setProperty("--mobile-tab-index", String(index));
  if (mobileTabs) {
    mobileTabs.style.gridTemplateColumns = sections.includes("new") && window.matchMedia("(max-width: 689px)").matches ? `minmax(34px, 42px) repeat(${Math.max(1, sections.length - 1)}, minmax(0, 1fr))` : "";
    requestAnimationFrame(syncMobileTabIndicator);
  }
  el.board.style.setProperty("--mobile-section-count", String(sections.length));
  el.board.style.setProperty("--mobile-section-index", String(index));
  el.board.querySelectorAll(".column").forEach((column) => {
    const columnIndex = sections.indexOf(column.id);
    column.classList.toggle("is-mobile-active", column.id === state.mobileSection);
    column.classList.toggle("is-mobile-pane", columnIndex >= 0);
    column.style.setProperty("--mobile-column-index", String(Math.max(0, columnIndex)));
    column.setAttribute("aria-hidden", String(columnIndex < 0 || column.id !== state.mobileSection));
  });
  document.body.dataset.mobileSection = state.mobileSection;
  if (window.innerWidth <= 760 && mobileTabs) {
    const active = mobileTabs.querySelector("button.active:not([hidden])");
    if (active) {
      const tabsRect = mobileTabs.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      if (activeRect.left < tabsRect.left) mobileTabs.scrollLeft += activeRect.left - tabsRect.left;
      else if (activeRect.right > tabsRect.right) mobileTabs.scrollLeft += activeRect.right - tabsRect.right;
    }
  }
  requestAnimationFrame(syncSectionTabsVisibility);
}

function captureMobileLibraryScrollAnchor() {
  if (!window.matchMedia("(max-width: 800px)").matches || document.body.classList.contains("dialog-open")) return null;
  const previous = document.body.dataset.mobileSection;
  if (!previous || previous === state.mobileSection) return null;
  const toolbar = document.querySelector(".toolbar");
  if (!toolbar || toolbar.hidden) return null;
  return { top: el.board.getBoundingClientRect().top };
}

function restoreMobileLibraryScrollAnchor(anchor) {
  if (!anchor) return;
  const delta = el.board.getBoundingClientRect().top - anchor.top;
  // Keep the list at its previous screen position as the filter rows grow or shrink.
  if (Math.abs(delta) > 1) window.scrollBy({ top: delta, left: 0, behavior: "instant" });
}

function initMobileSectionNavigation() {
  const tabs = document.querySelector(".mobile-section-tabs");
  if (!tabs) return;
  const anchor = document.createElement("div");
  anchor.className = "mobile-section-tabs-anchor";
  tabs.before(anchor);
  anchor.append(tabs);
  let scheduled = false;
  const update = () => {
    scheduled = false;
    if (!window.matchMedia("(max-width: 689px)").matches || tabs.hidden) {
      tabs.classList.remove("is-mobile-pinned");
      anchor.style.removeProperty("height");
      return;
    }
    const bounds = anchor.getBoundingClientRect();
    const viewportOffset = window.visualViewport?.offsetTop || 0;
    const top = (Number.parseFloat(getComputedStyle(anchor).scrollMarginTop) || 10) + viewportOffset;
    const pinned = bounds.top <= top;
    // Keep a place in the grid so GOTY and other sections cannot collapse the
    // navigation's original row when it becomes fixed to the viewport.
    anchor.style.height = `${tabs.getBoundingClientRect().height}px`;
    tabs.style.setProperty("--mobile-nav-left", `${bounds.left}px`);
    tabs.style.setProperty("--mobile-nav-width", `${bounds.width}px`);
    tabs.style.setProperty("--mobile-nav-viewport-offset", `${viewportOffset}px`);
    tabs.classList.toggle("is-mobile-pinned", pinned);
    syncSectionTabsVisibility();
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  window.visualViewport?.addEventListener("resize", schedule, { passive: true });
  window.visualViewport?.addEventListener("scroll", schedule, { passive: true });
  new ResizeObserver(schedule).observe(document.querySelector(".shell"));
  new ResizeObserver(schedule).observe(tabs);
  schedule();
}

function syncSectionTabsVisibility() {
  const tabs = document.querySelector(".mobile-section-tabs");
  if (!tabs || !el.board) return;
  const pastSection = !tabs.hidden && !el.board.hidden
    && el.board.getBoundingClientRect().bottom <= tabs.getBoundingClientRect().bottom;
  tabs.classList.toggle("is-past-section", pastSection);
  tabs.inert = pastSection;
}

function syncMobileTabIndicator() {
  const tabs = document.querySelector(".mobile-section-tabs");
  const active = tabs?.querySelector("button.active:not([hidden])");
  if (!tabs || !active) return;
  const tabsRect = tabs.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  tabs.style.setProperty("--mobile-tab-left", `${Math.max(6, activeRect.left - tabsRect.left)}px`);
  tabs.style.setProperty("--mobile-tab-width", `${activeRect.width}px`);
}

function mobileSections() {
  return [hasNewAdditions() || collectionUI?.pending().length ? "new" : "", "backlog", state.settings.hideShelf ? "" : "shelf", "upcoming", "wanted"].filter(Boolean);
}

function mobileSectionCounts() {
  const games = filteredGames().filter((game) => !game.completedAt && !game.playing);
  return Object.fromEntries(mobileSections().map((section) => [section, games.filter((game) => gameMatchesMobileSection(game, section)).length]));
}

function gameMatchesMobileSection(game, section) {
  return section === "new" ? isNewAdditionGame(game) : game?.section === section;
}

function mobileSectionLabel(section) {
  const label = {
    new: "New additions",
    backlog: "Backlog",
    shelf: "Shelf",
    upcoming: "Radar",
    wanted: "Wishlist",
  }[section] || section;
  return tt(label);
}

function hasNewAdditions() {
  return canSeeNewAdditions() && state.games.some((game) => !game.deletedAt && !game.completedAt && !game.playing && isNewAdditionGame(game));
}

function isNewAdditionGame(game) {
  return game?.section === "new" || game?.preorderNewAddition === true;
}

function canSeeNewAdditions() {
  return Boolean(state.canEdit);
}

function handleBoardSwipeStart(event) {
  if (!window.matchMedia("(max-width: 689px)").matches) return;
  const touch = event.changedTouches?.[0];
  if (!touch) return;
  state.mobileSwipeStart = { x: touch.clientX, y: touch.clientY };
}

function handleBoardSwipeEnd(event) {
  const start = state.mobileSwipeStart;
  state.mobileSwipeStart = null;
  if (!start || !window.matchMedia("(max-width: 689px)").matches) return;
  const touch = event.changedTouches?.[0];
  if (!touch) return;
  const dx = touch.clientX - start.x;
  const dy = touch.clientY - start.y;
  if (Math.abs(dx) < 34 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
  const sections = mobileSections();
  const index = sections.indexOf(state.mobileSection);
  const next = dx < 0 ? sections[index + 1] : sections[index - 1];
  if (!next) return;
  playUiSound("swipe", { direction: dx < 0 ? 1 : -1 });
  state.mobileSection = next;
  render();
}

function syncMobileSectionToResults() {
  const hasActiveFilter = Boolean(state.filters.query)
    || state.filters.platform !== "all"
    || state.filters.tag !== "all"
    || state.filters.preordered
    || state.filters.lent
    || collectionMedia !== "all";
  if (!hasActiveFilter || ["shelf", "new"].includes(state.mobileSection)) return;
  const sections = state.filters.preordered ? mobileSections().filter((section) => section !== "new").sort((a, b) => ["upcoming", "backlog", "wanted"].indexOf(a) - ["upcoming", "backlog", "wanted"].indexOf(b)) : mobileSections();
  const hasCurrent = filteredGames().some((game) => (
    gameMatchesMobileSection(game, state.mobileSection)
    && !game.completedAt
    && !game.playing
  ));
  if (hasCurrent) return;
  const next = sections.find((section) => filteredGames().some((game) => (
    gameMatchesMobileSection(game, section)
    && !game.completedAt
    && !game.playing
  )));
  if (next) state.mobileSection = next;
  else if (!state.settings.hideShelf && collectionUI?.matches(state.filters, collectionMedia)) state.mobileSection = "shelf";
}

function renderFilters() {
  const active = [...state.games, ...collectionRecords()].filter((game) => !game.deletedAt);
  if (state.filters.platform !== "all") state.filters.platform = canonicalPlatform(state.filters.platform);
  const platforms = orderedPlatforms(unique(active.map((game) => platformFilterGroup(game.platform)).filter(Boolean)));
  const genres = unique(active.flatMap(game => [...(game.genres || []), ...String(game.genre || "").split(",").map(value => value.trim()).filter(Boolean)]));
  fillSelect(el.platformFilter, ["all", ...platforms], state.filters.platform, tt("All platforms"));
  fillSelect(el.tagFilter, ["all", ...genres], state.filters.tag, tt("All categories"));
  syncStyledSelect(el.platformFilter, { logos: true, activeValue: "all" });
  syncStyledSelect(el.tagFilter, { activeValue: "all" });
  const region = document.querySelector("#collectionRegionFilter");
  fillSelect(region, ["all", ...unique(collectionRecords().map(game => game.country).filter(Boolean))], state.filters.region, tt("All regions"));
  const condition = document.querySelector("#collectionConditionFilter");
  condition.value = state.filters.condition;
  syncStyledSelect(region, { flags: true, activeValue: "all" });
  syncStyledSelect(condition, { activeValue: "all" });
  syncStyledSelect(el.sortFilter, { activeValue: null });
}

function fillSelect(select, values, selected, allLabel) {
  const current = [...select.options].map((option) => option.value).join("|");
  const next = values.join("|");
  if (current === next) {
    [...select.options].forEach(option => {
      option.textContent = option.value === "all" ? allLabel : (select === el.platformFilter ? platformFilterDisplayName(option.value) : localizedTagLabel(option.value));
    });
    select.value = values.includes(selected) ? selected : "all";
    updateSelectOverflowTitle(select);
    return;
  }
  select.innerHTML = values.map((value) => {
    const label = value === "all" ? allLabel : (select === el.platformFilter ? platformFilterDisplayName(value) : localizedTagLabel(value));
    return `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
  }).join("");
  select.value = values.includes(selected) ? selected : "all";
  updateSelectOverflowTitle(select);
}

function syncStyledSelect(select, options = {}) {
  if (!select) return;
  const signature = JSON.stringify([[...select.options].map(option => [option.value, option.textContent, option.hidden, option.disabled, option.dataset.flag]), select.value, options]);
  if (select.dataset.controlSignature === signature && select.nextElementSibling?.classList.contains("platform-logo-select")) return;
  select.dataset.controlSignature = signature;
  const useLogos = Boolean(options.logos);
  select.classList.add(useLogos ? "native-platform-filter" : "native-styled-select");
  let control = select.nextElementSibling;
  if (!control?.classList?.contains("platform-logo-select")) {
    control = document.createElement("div");
    control.className = "platform-logo-select";
    select.insertAdjacentElement("afterend", control);
  }
  const selectOptions = [...select.options].map((option) => ({
    value: option.value,
    label: option.textContent.trim(),
    flag: option.dataset.flag || (options.flags && option.value && option.value !== "all"
      ? `assets/flags/${SHELF_COUNTRIES.find(([country]) => country === option.value)?.[2] || "world"}.svg`
      : ""),
    selected: option.selected,
    disabled: option.disabled || option.hidden,
    fontFamily: option.style.fontFamily || "",
  }));
  const visibleOptions = selectOptions.filter((option) => !option.disabled);
  const selected = selectOptions.find((option) => option.selected) || visibleOptions[0] || { value: "all", label: "All platforms" };
  control.classList.toggle("is-active", options.activeValue != null && selected.value !== options.activeValue);
  control.innerHTML = `
    <button class="platform-logo-button" type="button" aria-haspopup="listbox" aria-expanded="false" data-full-label="${escapeHtml(selected.label)}" aria-label="${escapeHtml(selected.label)}">
      ${platformLogoChoiceMarkup(selected.value, selected.label, { logos: useLogos, fontFamily: selected.fontFamily, flag: selected.flag })}
    </button>
    <div class="platform-logo-menu" role="listbox">
      ${visibleOptions.map((option) => `
        <button class="platform-logo-option ${option.selected ? "is-selected" : ""}" type="button" role="option" aria-selected="${option.selected ? "true" : "false"}" data-value="${escapeHtml(option.value)}" data-full-label="${escapeHtml(option.label)}">
          ${platformLogoChoiceMarkup(option.value, option.label, { logos: useLogos, fontFamily: option.fontFamily, flag: option.flag })}
        </button>
      `).join("")}
    </div>
  `;
  const button = control.querySelector(".platform-logo-button");
  const buttonLabel = button?.querySelector(".platform-logo-choice-label");
  button?.classList.toggle("is-ellipsed", Boolean(buttonLabel && buttonLabel.scrollWidth > buttonLabel.clientWidth));
  button?.addEventListener("pointerenter", () => showPlatformLogoOverlay(button));
  button?.addEventListener("focus", () => showPlatformLogoOverlay(button));
  button?.addEventListener("pointerleave", hidePlatformLogoOverlay);
  button?.addEventListener("blur", hidePlatformLogoOverlay);
  button?.addEventListener("click", (event) => {
    event.stopPropagation();
    const shouldOpen = !control.classList.contains("is-open");
    closePlatformLogoSelects({ target: control });
    control.classList.toggle("is-open", shouldOpen);
    const open = control.classList.contains("is-open");
    button.setAttribute("aria-expanded", open ? "true" : "false");
  });
  control.querySelectorAll(".platform-logo-option").forEach((option) => {
    const label = option.querySelector(".platform-logo-choice-label");
    option.classList.toggle("is-ellipsed", Boolean(label && label.scrollWidth > label.clientWidth));
    option.addEventListener("pointerenter", () => showPlatformLogoOverlay(option));
    option.addEventListener("focus", () => showPlatformLogoOverlay(option));
    option.addEventListener("pointerleave", hidePlatformLogoOverlay);
    option.addEventListener("blur", hidePlatformLogoOverlay);
    option.addEventListener("click", (event) => {
      event.stopPropagation();
      select.value = option.dataset.value || "all";
      control.classList.remove("is-open");
      button?.setAttribute("aria-expanded", "false");
      select.dispatchEvent(new Event("change", { bubbles: true }));
      requestAnimationFrame(() => {
        if (select.isConnected) syncStyledSelect(select, options);
      });
    });
  });
  requestAnimationFrame(() => {
    const buttonLabel = button?.querySelector(".platform-logo-choice-label");
    button?.classList.toggle("is-ellipsed", Boolean(buttonLabel && buttonLabel.scrollWidth > buttonLabel.clientWidth));
    control.querySelectorAll(".platform-logo-option").forEach((option) => {
      const label = option.querySelector(".platform-logo-choice-label");
      option.classList.toggle("is-ellipsed", Boolean(label && label.scrollWidth > label.clientWidth));
    });
  });
  control.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !control.classList.contains("is-open")) return;
    event.preventDefault();
    event.stopPropagation();
    control.classList.remove("is-open");
    button?.setAttribute("aria-expanded", "false");
    button?.focus();
  });
}

function syncStyledSelects(root = document, options = {}) {
  root?.querySelectorAll?.("select").forEach((select) => syncStyledSelect(select, options));
}

function closePlatformLogoSelects(event) {
  hidePlatformLogoOverlay();
  document.querySelectorAll(".platform-logo-select.is-open").forEach((control) => {
    if (event?.target && control.contains(event.target)) return;
    control.classList.remove("is-open");
    control.querySelector(".platform-logo-button")?.setAttribute("aria-expanded", "false");
  });
}

function showPlatformLogoOverlay(option) {
  const label = option.querySelector(".platform-logo-choice-label");
  const isOverflowing = Boolean(label && label.scrollWidth > label.clientWidth + 1);
  if (!option.classList.contains("is-ellipsed") && !isOverflowing) return;
  if (!platformLogoOverlay) {
    platformLogoOverlay = document.createElement("div");
    platformLogoOverlay.className = "platform-logo-hover-overlay";
    document.body.appendChild(platformLogoOverlay);
  }
  platformLogoOverlay.textContent = option.dataset.fullLabel || "";
  const rect = option.getBoundingClientRect();
  platformLogoOverlay.style.left = `${Math.min(rect.right + 8, window.innerWidth - 24)}px`;
  platformLogoOverlay.style.top = `${rect.top + rect.height / 2}px`;
  platformLogoOverlay.classList.add("visible");
}

function hidePlatformLogoOverlay() {
  platformLogoOverlay?.classList.remove("visible");
}

function platformLogoChoiceMarkup(value, label, options = {}) {
  const showLogo = options.logos && value && value !== "all";
  const cls = showLogo ? platformClass(value) : "platform-generic";
  const fontStyle = options.fontFamily ? ` style="font-family:${escapeHtml(options.fontFamily)}"` : "";
  return `
    <span class="platform-logo-choice ${escapeHtml(cls)}">
      ${options.flag ? `<span class="platform-logo-choice-icon settings-region-flag-icon"><img src="${escapeHtml(options.flag)}" alt="" width="22" height="16" decoding="async"></span>` : ""}
      ${showLogo ? `<span class="platform-logo-choice-icon"><img src="${escapeHtml(platformLogo(value))}" alt="" width="18" height="18" decoding="async"></span>` : ""}
      <span class="platform-logo-choice-label"${fontStyle}>${escapeHtml(label)}</span>
    </span>
  `;
}

function platformFilterDisplayName(value) {
  return platformDisplayName(value);
}

function handleSelectOverflowTitle(event) {
  const select = event.target.closest?.("select");
  if (!select) return;
  const isClipped = updateSelectOverflowTitle(select);
  if (isClipped) showSelectOverflowPopover(select);
}

function handleSelectOverflowLeave(event) {
  const select = event.target.closest?.("select");
  if (!select) return;
  hideSelectOverflowPopover();
}

function updateSelectOverflowTitle(select) {
  const text = select.selectedOptions?.[0]?.textContent?.trim() || "";
  if (!text) {
    select.classList.remove("is-clipped");
    if (selectOverflowPopover?.dataset.owner === select.id) hideSelectOverflowPopover();
    return false;
  }
  if (!selectMeasureContext) {
    selectMeasureContext = document.createElement("canvas").getContext("2d");
  }
  const style = getComputedStyle(select);
  selectMeasureContext.font = [
    style.fontStyle,
    style.fontVariant,
    style.fontWeight,
    style.fontSize,
    style.fontFamily,
  ].join(" ");
  const paddingLeft = parseFloat(style.paddingLeft) || 0;
  const paddingRight = parseFloat(style.paddingRight) || 0;
  const availableWidth = select.clientWidth - paddingLeft - paddingRight - 4;
  const isClipped = selectMeasureContext.measureText(text).width > availableWidth;
  select.classList.toggle("is-clipped", isClipped);
  if (!isClipped && selectOverflowPopover?.dataset.owner === select.id) hideSelectOverflowPopover();
  return isClipped;
}

function showSelectOverflowPopover(select) {
  if (!selectOverflowPopover) {
    selectOverflowPopover = document.createElement("div");
    selectOverflowPopover.className = "select-overflow-popover";
    document.body.appendChild(selectOverflowPopover);
  }
  const text = select.selectedOptions?.[0]?.textContent?.trim() || "";
  if (!text) return;
  selectOverflowPopover.textContent = text;
  selectOverflowPopover.dataset.owner = select.id || "";
  const rect = select.getBoundingClientRect();
  const popoverRect = selectOverflowPopover.getBoundingClientRect();
  const left = Math.min(Math.max(rect.left, 12), window.innerWidth - popoverRect.width - 12);
  const top = rect.bottom + 6 > window.innerHeight - popoverRect.height - 12
    ? rect.top - popoverRect.height - 6
    : rect.bottom + 6;
  selectOverflowPopover.style.left = `${left}px`;
  selectOverflowPopover.style.top = `${Math.max(12, top)}px`;
  selectOverflowPopover.classList.add("visible");
}

function hideSelectOverflowPopover() {
  if (!selectOverflowPopover) return;
  selectOverflowPopover.classList.remove("visible");
  selectOverflowPopover.dataset.owner = "";
}

function showToast(message, tone = "info") {
  if (!message) return;
  const host = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
  let toast = document.querySelector(".toast-notification");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast-notification";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
  }
  if (toast.parentElement !== host) host.appendChild(toast);
  window.clearTimeout(showToast.timer);
  toast.textContent = message;
  toast.classList.toggle("is-error", tone === "error");
  toast.classList.remove("visible");
  requestAnimationFrame(() => toast.classList.add("visible"));
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), tone === "error" ? 4200 : 2800);
}

function renderSection(section) {
  const list = document.querySelector(`.card-list[data-section="${section}"]`);
  const column = document.querySelector(`#${CSS.escape(section)}`);
  if (!list) return;
  const games = filteredGames().filter((game) => (section === "new" ? isNewAdditionGame(game) : game.section === section) && !game.completedAt && !game.playing);
  if (column && section === "new") column.hidden = !canSeeNewAdditions() || !games.length;
  // Inactive panes are rendered when selected, keeping list changes small.
  if (section !== state.mobileSection) return;
  games.sort((a, b) => compareGames(a, b, section));
  const signature = JSON.stringify([games, state.viewMode, state.canEdit, state.settings, manualDragEnabled(), state.filters.query, todayDate()]);
  const previous = list.renderInputs;
  if (previous?.signature === signature && previous.collection === collectionData
      && previous.psn === state.psnActivity && previous.steam === state.steamActivity
      && previous.xbox === state.xboxActivity) return;
  list.renderInputs = { signature, collection: collectionData, psn: state.psnActivity, steam: state.steamActivity, xbox: state.xboxActivity };
  list.classList.toggle("list-view", state.viewMode === "list");
  if (!games.length) {
    stopBatchedList(list);
    const query = el.searchInput.value.trim();
    list.innerHTML = emptyGamesMarkup(query);
    list.querySelector("[data-add-search]")?.addEventListener("click", () => addGameFromSearch(query, section));
    return;
  }
  renderBatchedList(list, games, {
    batchSize: 100,
    itemVersion: game => JSON.stringify([game, collectionRecordFor(game)]),
    contextKey: JSON.stringify([state.viewMode, state.canEdit, state.settings, manualDragEnabled(), todayDate(), state.psnActivity, state.steamActivity, state.xboxActivity]),
    resetKey: JSON.stringify([section, state.viewMode, state.filters, collectionMedia]),
    loadMoreLabel: tt("Show more"),
    createItem: (game, index) => state.viewMode === "list"
      ? rowFor(game, section, { imagePriority: index < 10 ? "eager" : "lazy" })
      : cardFor(game, { imagePriority: index < 6 ? "eager" : "lazy", displaySection: section }),
    canLoad: () => !state.draggingId && section === state.mobileSection,
    beforeAppend: settleAfterImages,
    afterAppend: (nodes) => {
      if (manualDragEnabled()) setupDrag(list, nodes);
      scheduleRenderSettle(`section:${section}`);
    },
  });
}

function manualDragEnabled() {
  return state.canEdit
    && state.filters.sort === "custom"
    && !state.filters.query
    && state.filters.platform === "all"
    && state.filters.tag === "all"
    && !state.filters.preordered && !state.filters.lent;
}

function emptyGamesMarkup(query) {
  if (!query) return `<div class="empty">No games here.</div>`;
  return `
    <div class="empty empty-with-action">
      <span>No games found for "${escapeHtml(query)}".</span>
      <button class="primary-button" type="button" data-add-search>
        <span class="button-label">Add Game</span>
        <span class="button-icon" aria-hidden="true">${plusIcon()}</span>
      </button>
    </div>
  `;
}

function updateRowTitleOverflow(list) {
  list.querySelectorAll(".game-row-identity strong").forEach((title) => {
    title.classList.toggle("is-overflowing", title.scrollWidth > title.clientWidth + 1);
  });
}

function updateCompletedTitleOverflow(list) {
  list.querySelectorAll(".completed-identity strong").forEach((title) => {
    title.classList.toggle("is-overflowing", title.scrollWidth > title.clientWidth + 1);
  });
}

function updateAllRowTitleOverflow() {
  document.querySelectorAll(".card-list.list-view").forEach(updateRowTitleOverflow);
  document.querySelectorAll(".completed-list.list-view").forEach(updateCompletedTitleOverflow);
}

function rowFor(game, section, options = {}) {
  const row = document.createElement("article");
  const statuses = gameStatuses(game);
  const owners = ownerTags(game);
  const showRowPrices = !["backlog", "new"].includes(section) && priceProvidersForGame(game).length;
  row.className = "game-row";
  row.classList.toggle("new-addition-row", section === "new");
  row.dataset.id = game.id;
  row.dataset.owner = statuses.join(" ");
  row.draggable = manualDragEnabled();
  row.setAttribute("role", "button");
  row.tabIndex = 0;
  row.setAttribute("aria-label", `Open ${game.title}`);
  applyOwnerCardClasses(row, owners);
  applyBacklogLendingStyle(row, game);
  row.classList.toggle("digital-card", Boolean(game.digital));
  row.classList.toggle("stream-card", Boolean(game.stream));
  row.innerHTML = `
    <span class="game-row-cover-wrap" ${game.cover ? "" : "hidden"}>
      <img class="game-row-cover" src="${escapeHtml(game.cover ? coverDisplayUrl(game.cover, "card") : "")}" alt="" loading="${escapeHtml(options.imagePriority || "lazy")}" decoding="async">
      <img class="game-row-cover-preview" src="${escapeHtml(game.cover ? coverDisplayUrl(game.cover, "card") : "")}" alt="" loading="lazy" decoding="async" aria-hidden="true">
    </span>
    <div class="game-row-identity">
      <strong class="${game.platinum ? "completed-achievements-title" : ""} ${ownerTitleClasses(owners)}" tabindex="0">${escapeHtml(game.title)}</strong>
      <span class="game-row-studio-line">${backlogLentBadge(game)}${visibleOwnerTags(game).map(ownerBadge).join("")}${studioText(game) ? `<span class="game-row-studio-text">${escapeHtml(studioText(game))}</span>` : ""}</span>
    </div>
    <div class="game-row-core">${rowCoreStats(game)}</div>
    <div class="game-row-tags">${rowTags(game).join("")}</div>
    ${showRowPrices ? `<div class="game-row-prices">${rowPrices(game)}</div>` : ""}
    <div class="game-row-actions">
      <div class="game-row-actions-top">
        <button class="icon-button row-edit-action" type="button" title="Edit" aria-label="Edit">${pencilIcon()}</button>
        <button class="danger-button icon-only-button row-delete-action" type="button" title="Delete" aria-label="Delete">${trashIcon()}</button>
      </div>
      <div class="game-row-actions-bottom">
      ${rowPrimaryAction(game, section)}
      </div>
    </div>
  `;
  row.addEventListener("click", (event) => {
    if (event.target.closest("button, input, a")) return;
    openDetail(game.id);
  });
  row.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.target.closest("button, input, a")) return;
    event.preventDefault();
    openDetail(game.id);
  });
  row.querySelector(".row-edit-action")?.addEventListener("click", () => openEditor(game.id));
  row.querySelector(".row-primary-action")?.addEventListener("click", () => {
    if (section === "backlog" || section === "new") startPlaying(game.id);
    else moveToBacklog(game.id);
  });
  row.querySelector(".row-setup-action")?.addEventListener("click", () => finishSetupGame(game.id));
  row.querySelector(".stream-start-action")?.addEventListener("click", () => startPlaying(game.id, { stream: true }));
  row.querySelector(".row-delete-action")?.addEventListener("click", () => deleteGame(game.id));
  return row;
}

function rowPrimaryAction(game, section) {
  if (section === "backlog" && lentCollectionRecordFor(game)) return `<button class="ghost-button row-primary-action shelf-return-action" type="button" title="${escapeHtml(tt("Get back"))}" aria-label="${escapeHtml(tt("Get back"))}">${collectionAddIcon()}<span>${escapeHtml(tt("Get back"))}</span></button>`;
  if (section === "backlog") return `<button class="primary-button row-primary-action" type="button" title="${escapeHtml(tt("Play"))}" aria-label="${escapeHtml(tt("Play"))}">${playIcon()}<span>${escapeHtml(tt("Play"))}</span></button>${backlogStreamAction(game)}`;
  if (section === "new") {
    return `<button class="primary-button row-primary-action" type="button" title="${escapeHtml(tt("Play"))}" aria-label="${escapeHtml(tt("Play"))}">${playIcon()}<span>${escapeHtml(tt("Play"))}</span></button><button class="primary-button row-setup-action" type="button" title="${escapeHtml(tt("Setup"))}" aria-label="${escapeHtml(tt("Setup"))}">${forwardIcon()}<span>${escapeHtml(tt("Setup"))}</span></button>`;
  }
  const collection = !(game.digital || game.dlc) || state.settings.shelfDigitalGames === true;
  const label = collection ? "Collection" : "Backlog";
  return `<button class="ghost-button row-primary-action row-backlog-action" type="button" title="${escapeHtml(tt(collection ? "Add to Collection" : "Add to Backlog"))}" aria-label="${escapeHtml(tt(collection ? "Add to Collection" : "Add to Backlog"))}">${collection ? collectionAddIcon() : forwardIcon()}<span>${escapeHtml(tt(label))}</span></button>`;
}

function backlogStreamAction(game) {
  if (lentCollectionRecordFor(game)) return "";
  if (!state.canEdit || !cleanTwitchUser(state.settings.twitchUser) || game.playing || game.completedAt) return "";
  return `<button class="primary-button stream-start-action" type="button" title="${escapeHtml(tt("Stream"))}" aria-label="${escapeHtml(tt("Stream"))}">${playIcon()}<span>${escapeHtml(tt("Stream"))}</span></button>`;
}

function rowCoreStats(game) {
  const progress = achievementProgressForGame(game);
  const release = releaseStatus(game);
  return [
    game.platform ? platformBadge(game.platform, null, { title: game.title }) : "",
    mediaFormatBadge(game),
    game.dlc ? dlcBadge(game) : "",
    entitlementBadge(game),
    (!game.playing && game.section !== "backlog") ? gamelistAddedBadge(game) : "",
    game.coop ? coopBadge() : "",
    game.multiplayer && !game.coop ? multiplayerBadge() : "",
    game.emulator ? `<span class="emulator-pill">${escapeHtml(tt("Emulator"))}</span>` : "",
    game.lengthHours ? timeBadge(game.lengthHours, hltbUrlFor(game)) : "",
    game.stream ? streamBadge() : "",
    release ? releaseStatusPill(release) : "",
    game.preorderStore ? preorderChip(game.preorderStore) : (game.preferredStore ? preferredPreorderChip(game.preferredStore) : ""),
    ...gameStatuses(game).map(statusBadge),
    game.replayCount ? replayBadge(game.replayCount) : "",
    progress ? psnProgressBadge(progress) : "",
  ].filter(Boolean).join("");
}

function rowTags(game) {
  const chips = [];
  (game.genres || []).slice(0, 4).forEach((genre) => chips.push(chip(genre, "genre")));
  return chips;
}

function rowPrices(game) {
  return normalizedPrices(game).map((price) => {
    const hasPrice = Boolean(price.price);
    return `
      <a class="row-price-link ${hasPrice ? "has-price" : "missing-price"}" href="${escapeHtml(price.url)}" target="_blank" rel="noreferrer" title="${escapeHtml(price.store)}">
        <img class="store-icon" src="${escapeHtml(storeIcon(price.store))}" alt="" width="14" height="14" decoding="async">
        <strong>${escapeHtml(hasPrice ? price.price : price.store.replace(/ España|\.es/g, ""))}</strong>
      </a>
    `;
  }).join("");
}

function renderCompleted() {
  activeCompletedCoverPreview?.cleanup();
  activeCompletedCoverPreview = null;
  const list = document.querySelector(".completed-list");
  if (!list) return;
  list.classList.toggle("list-view", state.viewMode === "list");
  const years = completedYears(finishedGamesForCurrentView());
  const selectedYear = el.completedYearFilter?.value || state.completedYear || "all";
  state.completedYear = selectedYear;
  if (state.completedYear !== "all" && !years.includes(state.completedYear)) state.completedYear = "all";
  renderCompletedYearFilter(years);
  syncStatsShortcut();
  renderCompletedStreamToggle();
  const filteredFinishedGames = filteredGames({ applyPreorder: false }).filter((game) => game.completedAt && finishedStreamFilterMatches(game));
  const visibleFinishedGames = filteredFinishedGames.filter((game) => state.completedYear === "all" || completionYear(game) === state.completedYear);
  const games = sortedCompletedGames(visibleFinishedGames);
  const pageSize = completedPageSize();
  const shownGames = games.slice(0, pageSize * state.completedVisiblePages);
  const hasMore = games.length > shownGames.length;
  list.classList.toggle("is-collapsed", hasMore);
  updateCompletedCount(completedCountForSelectedYear());
  list.innerHTML = shownGames.length ? shownGames.map((game) => {
    const ratingBreakdown = state.viewMode === "list" ? "" : completedRatingBreakdownMarkup(game);
    return `
      <div class="completed-item">
        <div class="completed-row ${game.stream ? "stream-card" : ""} ${game.platinum ? "completed-trophy-card" : ""} ${ownerCardClass(game)}" data-id="${escapeHtml(game.id)}" role="button" tabindex="0" aria-label="${escapeHtml(`Open ${game.title}`)}">
          <span class="completed-cover-wrap" ${game.cover ? "" : "hidden"}>
            <img class="completed-cover" src="${escapeHtml(game.cover || "")}" alt="" loading="lazy" decoding="async">
          </span>
          <div class="completed-main">
            <div class="completed-identity">
              <strong class="${game.platinum ? "completed-achievements-title" : ""}" tabindex="0">${escapeHtml(game.title)}</strong>
              ${completedDurationLine(game, " completed-duration-list")}
            </div>
            <div class="completed-meta">
              <span class="completed-platform">${completedOwnerBadges(game)}${completedBadges(game, { includeRating: true })}</span>
              ${completedDurationLine(game)}
              ${completedDateLine(game)}
            </div>
            ${ratingBreakdown}
            ${state.viewMode === "list" ? "" : `<button class="ghost-button restore-action" type="button">${backIcon()}<span>${escapeHtml(tt("Backlog"))}</span></button>`}
          </div>
          <div class="completed-actions">
            <button class="icon-button completed-edit-action" type="button" title="Edit" aria-label="Edit">${pencilIcon()}</button>
            ${state.viewMode === "list" ? `<button class="ghost-button restore-action" type="button">${backIcon()}<span>${escapeHtml(tt("Backlog"))}</span></button>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("") : `<div class="empty">Finished games will stay saved here.</div>`;
  bindCompletedCoverPreviews(list);
  if (el.completedMoreButton) {
    el.completedMoreButton.hidden = !hasMore;
    el.completedMoreButton.textContent = tt("See more");
  }
  list.querySelectorAll(".completed-edit-action").forEach((button) => {
    button.addEventListener("click", () => openEditor(button.closest(".completed-row").dataset.id));
  });
  list.querySelectorAll(".restore-action").forEach((button) => {
    button.addEventListener("click", () => restoreCompletedToBacklog(button.closest(".completed-row").dataset.id));
  });
  list.querySelectorAll(".completed-row").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest("button, input, a")) return;
      openDetail(row.dataset.id);
    });
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest("button, input, a")) return;
      event.preventDefault();
      openDetail(row.dataset.id);
    });
  });
  if (state.viewMode === "list") requestAnimationFrame(() => updateCompletedTitleOverflow(list));
}

function bindCompletedCoverPreviews(list) {
  if (state.viewMode !== "list" || !window.matchMedia("(min-width: 690px) and (hover: hover) and (pointer: fine)").matches) return;
  list.querySelectorAll(".completed-cover-wrap:not([hidden])").forEach((wrap) => {
    const source = wrap.querySelector(".completed-cover");
    if (!source?.src) return;
    let floating = null;
    let cleanup = () => {};

    const show = () => {
      if (floating || !source.complete && !source.currentSrc) return;
      activeCompletedCoverPreview?.cleanup();
      floating = source.cloneNode(true);
      floating.className = "completed-cover-preview-floating";
      floating.removeAttribute("loading");
      floating.removeAttribute("decoding");
      const position = () => {
        if (!floating || !wrap.isConnected) return;
        const rect = wrap.getBoundingClientRect();
        const width = 116;
        const height = 158;
        let left = rect.left;
        if (left + width > window.innerWidth - 8) left = Math.max(8, rect.right - width);
        const top = Math.max(8, Math.min(rect.top + rect.height / 2 - height / 2, window.innerHeight - height - 8));
        floating.style.left = `${left}px`;
        floating.style.top = `${top}px`;
      };
      const onScroll = () => position();
      document.body.append(floating);
      position();
      requestAnimationFrame(() => floating?.classList.add("is-visible"));
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll);
      cleanup = () => {
        window.removeEventListener("scroll", onScroll, true);
        window.removeEventListener("resize", onScroll);
        floating?.remove();
        floating = null;
      };
      activeCompletedCoverPreview = { cleanup };
    };
    const hide = () => {
      if (!floating) return;
      cleanup();
      if (activeCompletedCoverPreview?.cleanup === cleanup) activeCompletedCoverPreview = null;
    };

    wrap.addEventListener("pointerenter", show);
    wrap.addEventListener("pointerleave", hide);
  });
}

function renderCompletedYearFilter(years) {
  if (!el.completedYearControl || !el.completedYearFilter) return;
  const showFilter = years.length > 1;
  el.completedYearControl.hidden = !showFilter;
  if (!showFilter) return;
  el.completedYearFilter.innerHTML = [
    `<option value="all">${escapeHtml(tt("All"))}</option>`,
    ...years.map((year) => `<option value="${escapeHtml(year)}">${escapeHtml(year)}</option>`),
  ].join("");
  el.completedYearFilter.value = state.completedYear;
  syncStyledSelect(el.completedYearFilter, { activeValue: null });
}

function completedPageSize() {
  if (state.viewMode === "list" || window.matchMedia("(max-width: 1120px)").matches) return 10;
  return 30;
}

function renderFooter() {
  if (el.footerDataUpdate) {
    const latest = latestGameUpdateDate();
    el.footerDataUpdate.textContent = latest ? `${tt("Last edit")} ${formatFooterDate(latest)}` : tt("Last edit -");
  }
  document.querySelector(".footer-credit > span:first-child")?.replaceChildren(tt("Gamelist by Shabii"));
  if (el.footerVersion) {
    el.footerVersion.textContent = siteVersion.version
      ? `${siteVersion.version}.${formatFooterShortDate(siteVersion.updatedAt) || "--.--"}`
      : "Version -";
  }
}

function renderBrandVersionChip() {
  if (!el.brandVersion) return;
  const isShabiiOwner = normalizeTag(state.settings.defaultOwner) === "shabii";
  const shouldShow = state.canEdit && isShabiiOwner && Boolean(siteVersion.version);
  el.brandVersion.hidden = !shouldShow;
  el.brandVersion.textContent = shouldShow
    ? `${siteVersion.version.toLowerCase()}.${formatFooterShortDate(siteVersion.updatedAt) || "--.--"}`
    : "Version -";
}

function latestGameUpdateDate() {
  const times = state.games
    .flatMap((game) => [game.editedAt, game.createdAt].filter(Boolean))
    .map((value) => Date.parse(value))
    .filter((time) => Number.isFinite(time));
  if (!times.length) return "";
  return new Date(Math.max(...times)).toISOString();
}

function handleCompletedYearChange(event) {
  state.completedYearSelected = true;
  state.completedYear = event.target.value || "all";
  state.completedVisiblePages = 1;
  renderCompleted();
}

function updateCompletedCount(count) {
  if (!el.completedCount) return;
  const games = typeof count === "object" ? Number(count.games || 0) : Number(count || 0);
  const expansions = typeof count === "object" ? Number(count.expansions || 0) : 0;
  const gameText = tt("{count} {item}", { count: games, item: games === 1 ? tt("game") : tt("games") });
  const expansionText = expansions ? tt("{count} {item}", { count: expansions, item: expansions === 1 ? tt("expansion") : tt("expansions") }) : "";
  el.completedCount.innerHTML = expansionText
    ? `<span>${escapeHtml(gameText)}</span><span class="completed-count-separator" aria-hidden="true">&middot;</span><span class="completed-count-expansions">${escapeHtml(expansionText)}</span>`
    : `<span>${escapeHtml(gameText)}</span>`;
}

function completedCountForSelectedYear() {
  const finished = state.games.filter((game) => !game.deletedAt
    && game.completedAt
    && finishedStreamFilterMatches(game)
    && (state.completedYear === "all" || completionYear(game) === state.completedYear));
  return {
    games: finished.filter((game) => !game.dlc).length,
    expansions: finished.filter((game) => game.dlc).length,
  };
}

const finishedStatsDetailBuilders = new Map();
let deferFinishedStatsDetails = false;

function deferredFinishedStatsDetail(build) {
  const id = String(finishedStatsDetailBuilders.size);
  finishedStatsDetailBuilders.set(id, build);
  return `<span data-stats-deferred-detail="${id}"></span>`;
}

function materializeFinishedStatsDetails(node) {
  node?.querySelectorAll("[data-stats-deferred-detail]").forEach(placeholder => {
    const build = finishedStatsDetailBuilders.get(placeholder.dataset.statsDeferredDetail);
    if (build) placeholder.outerHTML = build();
  });
}

function openFinishedStatsDialog(year = String(new Date().getFullYear()), { yearPicker = false, streamMode = "all" } = {}) {
  state.finishedStatsStreamMode = normalizeStreamFilterMode(streamMode);
  const years = finishedStatsYears();
  const selectedYear = String(year || new Date().getFullYear());
  const showYearPicker = true;
  el.finishedStatsDialog.classList.toggle("from-achievements", yearPicker);
  el.finishedStatsYearPicker.hidden = !showYearPicker;
  if (showYearPicker) {
    el.finishedStatsYearSelect.innerHTML = ["all", ...years]
      .map((value) => `<option value="${escapeHtml(value)}">${value === "all" ? escapeHtml(tt("All")) : escapeHtml(value)}</option>`)
      .join("");
    el.finishedStatsYearSelect.value = selectedYear;
  }
  renderFinishedStatsDialog(selectedYear, { preserveAll: showYearPicker });
  el.finishedStatsDialog.showModal();
  if (!collectionUI) void ensureCollectionWorkspace().then(() => { if (el.finishedStatsDialog.open) openUnifiedStatsYear(selectedYear); });
  syncScrollLock();
}

function openUnifiedStatsYear(year) {
  el.finishedStatsYearSelect.innerHTML = ["all", ...finishedStatsYears()].map(value => `<option value="${escapeHtml(value)}">${value === "all" ? escapeHtml(tt("All")) : escapeHtml(value)}</option>`).join("");
  el.finishedStatsYearSelect.value = year;
  renderFinishedStatsDialog(year);
}

function finishedStatsYears() {
  const years = state.statsSource === "collection" ? collectionUI?.years() || [] : completedYears(finishedStatsBaseGames());
  return [...new Set([String(new Date().getFullYear()), ...years])].sort((a, b) => Number(b) - Number(a));
}

function renderFinishedStatsDialog(year = "all", { preserveAll = true } = {}) {
  const scope = String(year || "all");
  syncStyledSelect(el.finishedStatsYearSelect, { activeValue: null });
  const games = finishedStatsGames(scope);
  const completed = finishedStatsCompleted(scope);
  el.finishedStatsBrow.textContent = scope === "all" ? tt("All-time statistics") : tt("YEARLY STATISTICS");
  const statsMode = normalizeStreamFilterMode(state.finishedStatsStreamMode);
  el.finishedStatsTitle.textContent = statsMode === "stream"
    ? (scope === "all" ? tt("Streamed games") : tt("Streamed games {year}", { year: scope }))
    : statsMode === "nonstream"
      ? (scope === "all" ? tt("Non-stream games") : tt("Non-stream games {year}", { year: scope }))
      : (scope === "all" ? tt("Finished games") : tt("Finished {year}", { year: scope }));
  finishedStatsDetailBuilders.clear();
  deferFinishedStatsDetails = true;
  try {
    el.finishedStatsBody.innerHTML = state.statsSource !== "collection" && (games.length || completed.length) ? finishedStatsMarkup(scope, games, completed) : "";
  } finally {
    deferFinishedStatsDetails = false;
  }
  if (state.statsSource === "collection") {
    el.finishedStatsBody.innerHTML = "";
    mergeCollectionStats(scope);
  }
  if (!el.finishedStatsBody.children.length) el.finishedStatsBody.innerHTML = `<div class="empty">${escapeHtml(tt("No statistics for this year."))}</div>`;
  if (state.statsSource === "collection") el.finishedStatsTitle.textContent = scope === "all" ? tt("All your game collection") : tt("Games added on {year}", { year: scope });
  syncStatsSourceSlider();
  el.finishedStatsBody.querySelector("[data-stats-action='completed']")?.addEventListener("click", () => {
    openPlatinumDialog(scope);
  });
  bindFinishedStatsTopGamesCarousel(scope);
  bindFinishedStatsDesktopOverlays();
  bindFinishedStatsMobileOverlays();
}

function finishedStatsScope(year = "all") {
  const value = String(year || "all");
  const years = completedYears();
  return value === "all" && years.length === 1 ? years[0] : value;
}

function finishedStatsGames(year = "all") {
  return finishedStatsBaseGames()
    .filter((game) => year === "all" || completionYear(game) === String(year));
}

function finishedStatsCompleted(year = "all") {
  return platinumItems()
    .filter((item) => {
      if (year !== "all" && completedStatsYearFor(item) !== String(year)) return false;
      if (normalizeStreamFilterMode(state.finishedStatsStreamMode) === "all") return true;
      const localGame = item.gameId ? state.games.find((game) => game.id === item.gameId && !game.deletedAt) : null;
      return streamFilterModeMatches(localGame, state.finishedStatsStreamMode);
    });
}

function completedStatsYearFor(item) {
  const localGame = item.gameId ? state.games.find((game) => game.id === item.gameId && !game.deletedAt) : null;
  return localGame?.completedAt ? completionYear(localGame) : platinumYearFor(item);
}

function finishedStatsMarkup(year, games, completed) {
  const finishedGames = games.filter((game) => !game.dlc);
  const expansions = games.filter((game) => game.dlc);
  const platforms = countBy(finishedGames, statsPlatformLabel);
  const tags = countTags(finishedGames);
  const timeBuckets = countApproximatePlaytimeBuckets(finishedGames);
  const mediaBuckets = countPhysicalDigitalGames(finishedGames);
  const months = countBy(finishedGames, (game) => monthShortName(game.completedAt));
  const streamed = finishedGames.filter((game) => game.stream);
  const coopGames = finishedGames.filter((game) => game.coop);
  const otherOwnerGames = finishedGames.filter((game) => visibleOwnerTags(game).length);
  const otherOwnerSummary = statsOtherOwnerSummary(otherOwnerGames);
  const allYears = year === "all";
  const releaseInsights = statsReleaseYearInsights(year, games);
  const showYearlyDetail = !allYears;
  const playtimeGames = finishedGames.filter((game) => statsPlaytimeHours(game) > 0);
  const playtimeHours = totalPlaytimeHours(finishedGames);
  const playtimeTotal = formatPlaytimeTotal(playtimeHours);
  const showPlaytimeKpi = shouldShowFinishedStatsPlaytimeKpi(year) && playtimeTotal;
  const kpiCards = [
    statsKpiCard(tt("Finished games"), finishedGames.length, showYearlyDetail ? statsGameList(finishedGames) : "", { tone: "finished" }),
    expansions.length ? statsKpiCard(tt("Expansions finished"), expansions.length, statsGameList(expansions), { tone: "finished" }) : "",
    showPlaytimeKpi ? statsKpiCard(tt("Year playtime"), playtimeTotal, statsPlaytimeGameList(playtimeGames), { tone: "playtime", valueHtml: playtimeKpiValue(playtimeHours) }) : "",
    statsKpiCard(tt("Completed games"), completed.length, showYearlyDetail ? statsCompletedGameList(completed) : "", { action: "completed", tone: "completed", icon: trophyIcon() }),
    streamed.length ? statsKpiCard(tt("Streamed games"), streamed.length, showYearlyDetail ? statsGameList(streamed) : "", { tone: "streamed" }) : "",
    coopGames.length ? statsKpiCard(tt("CoOp games"), coopGames.length, statsGameList(coopGames), { tone: "coop", icon: coopIcon() }) : "",
    otherOwnerGames.length ? statsKpiCard(otherOwnerSummary.label, otherOwnerGames.length, statsOwnerBreakdown(otherOwnerGames), { tone: "owners", valueClass: otherOwnerSummary.valueClass }) : "",
  ].filter(Boolean);
  const cards = kpiCards.join("");
  const kpiLayoutClass = kpiCards.length > 5 ? " is-grid-3" : "";
  return `
    <div class="finished-stats-kpis${kpiLayoutClass}">${cards}</div>
    ${showPlaytimeKpi ? finishedStatsTopGamesCarouselMarkup(finishedGames, state.topGamesCarouselMode) : ""}
    <div class="finished-stats-charts ${allYears ? "is-all" : ""}">
      ${statsDonutCard(tt("Platforms"), platforms, "platform", 5, finishedGames)}
      ${statsDonutCard(tt("Categories"), tags, "category", 5, finishedGames)}
      ${statsDonutCard(tt("Aproximate playtime"), timeBuckets, "time", 5, finishedGames)}
      ${statsDonutCard(tt("Physical / digital / emulator"), mediaBuckets, "media", 3, finishedGames)}
    </div>
    ${allYears ? "" : statsReleaseKpisCard(releaseInsights)}
    <section class="finished-stats-months">
      <h3>${escapeHtml(allYears ? tt("By year") : tt("By month"))}</h3>
      <div class="finished-stats-period-grid ${allYears ? "is-yearly" : ""}">${allYears ? statsYearBars(finishedGames) : statsMonthBars(finishedGames, months, year)}</div>
    </section>
    ${games.length ? "" : `<div class="empty">${escapeHtml(tt("No finished games{year}.", { year: year === "all" ? "" : ` ${tt("in {year}", { year })}` }))}</div>`}
  `;
}

function finishedStatsTopGamesCarouselMarkup(games = [], mode = "time") {
  const normalizedMode = normalizeTopGamesCarouselMode(mode);
  const topGames = finishedStatsTopGames(games, normalizedMode).slice(0, 10);
  if (!topGames.length) return "";
  return `
    <section class="goty-stats-preview-playtime finished-stats-top-games" data-stats-top-games>
      ${topGamesCarouselHeaderMarkup(normalizedMode, "finished")}
      <div class="goty-stats-preview-strip finished-stats-playtime-strip">
        <div class="goty-stats-preview-list finished-stats-playtime-list">${topGames.map((game) => gameOfTheYearStatsPreviewCard(game, normalizedMode)).join("")}</div>
      </div>
    </section>
  `;
}

function topGamesCarouselHeaderMarkup(mode = "time", context = "goty") {
  const normalizedMode = normalizeTopGamesCarouselMode(mode);
  const navClass = context === "finished" ? "finished-stats-playtime-nav" : "goty-stats-preview-nav";
  const scrollAttribute = context === "finished" ? "data-finished-playtime-scroll" : "data-goty-preview-scroll";
  return `
    <div class="goty-stats-preview-section-head finished-stats-top-games-head">
      <h3>${escapeHtml(tt("Top games of the year"))}</h3>
      <div class="finished-stats-top-controls">
        <label class="finished-stats-top-select">
          <select data-top-games-mode aria-label="${escapeHtml(tt("Top games order"))}">
            <option value="time" ${normalizedMode === "time" ? "selected" : ""}>${escapeHtml(tt("Time"))}</option>
            <option value="grade" ${normalizedMode === "grade" ? "selected" : ""}>${escapeHtml(tt("Rating"))}</option>
          </select>
        </label>
        <div class="goty-stats-preview-navs">
          <button class="icon-button playing-slider-button ${navClass}" type="button" ${scrollAttribute}="-1" title="${escapeHtml(tt("Previous games"))}" aria-label="${escapeHtml(tt("Previous games"))}">${gotyPickerArrowIcon("left")}</button>
          <button class="icon-button playing-slider-button ${navClass}" type="button" ${scrollAttribute}="1" title="${escapeHtml(tt("Next games"))}" aria-label="${escapeHtml(tt("Next games"))}">${gotyPickerArrowIcon("right")}</button>
        </div>
      </div>
    </div>
  `;
}

function normalizeTopGamesCarouselMode(mode = "time") {
  return mode === "grade" ? "grade" : "time";
}

function finishedStatsTopGames(games = [], mode = "time") {
  if (normalizeTopGamesCarouselMode(mode) === "grade") {
    return [...games]
      .filter((game) => ratingScoreValue(game) != null)
      .sort((a, b) => (ratingScoreValue(b) || 0) - (ratingScoreValue(a) || 0) || statsPlaytimeHours(b) - statsPlaytimeHours(a) || stringCompare(a.title, b.title));
  }
  return gameOfTheYearPlaytimeGames(games);
}

function shouldShowFinishedStatsPlaytimeKpi(year) {
  const value = String(year || "all");
  if (value === "all") return false;
  const selectedYear = Number.parseInt(value, 10);
  const currentYear = new Date().getFullYear();
  if (Number.isFinite(selectedYear) && selectedYear < currentYear) return true;
  return state.settings.gotyAlwaysShow || isGameOfTheYearSeason();
}

function statsKpiCard(label, value, detail = "", options = {}) {
  return `
    <button class="finished-stats-kpi ${options.action ? "is-clickable" : ""} ${options.tone ? `is-${escapeHtml(options.tone)}` : ""}" type="button" ${options.action ? `data-stats-action="${escapeHtml(options.action)}"` : ""} ${detail && !options.action ? `data-stats-overlay-title="${escapeHtml(label)}"` : ""}>
      <strong class="${options.valueClass ? escapeHtml(options.valueClass) : ""}">${options.valueHtml || `${options.icon || ""}${escapeHtml(String(value))}`}</strong>
      <span>${escapeHtml(label)}</span>
      ${detail ? `<span class="finished-stats-breakdown">${detail}</span>` : ""}
    </button>
  `;
}

function statsDonutCard(title, counts, tone, visibleLimit = counts.length, games = []) {
  const visibleCounts = counts.slice(0, visibleLimit);
  const hasMore = counts.length > visibleCounts.length;
  return `
    <article class="finished-stats-chart">
      <h3>${escapeHtml(title)}</h3>
      ${tone === "time"
        ? `<div class="finished-stats-bell">${statsBellMarkup(counts, tone, games)}</div>`
        : `<div class="finished-stats-donut ${tone === "category" ? "is-category" : "is-platform"}">${statsPieMarkup(counts, tone, games)}</div>`}
      <div class="finished-stats-chart-copy">
        <div class="finished-stats-chart-list" data-stats-overlay-title="${escapeHtml(title)}">${statsBreakdownList(visibleCounts, tone)}${hasMore ? `<span class="finished-stats-more-row" aria-hidden="true">...</span>` : ""}<div class="finished-stats-breakdown">${statsBreakdownList(counts, tone, games)}</div></div>
      </div>
    </article>
  `;
}

function statsReleaseKpisCard(insights) {
  const currentYear = String(new Date().getFullYear());
  const outsideYearLabel = String(insights.scopeYear || "") === currentYear
    ? tt("Played games not from this year")
    : tt("Played games not from that year");
  return `
    <section class="finished-stats-release-strip">
      <div class="finished-stats-release-kpis">
        ${statsReleaseMiniKpi({
          value: insights.interested.length,
          label: tt("Games interested in"),
        })}
        ${statsReleaseMiniKpi({
          value: insights.playedFromYear.length,
          label: tt("Played new games"),
          subline: releaseExpansionLine(insights.newExpansions, "new expansion", "new expansions"),
          detail: insights.hoverable ? statsGameList(insights.playedFromYearDisplay) : "",
          tone: "finished",
        })}
        ${statsReleaseMiniKpi({
          value: insights.playedOutsideYear.length,
          label: outsideYearLabel,
          subline: releaseExpansionLine(insights.playedOutsideYearExpansions, "played expansion not from that year", "played expansions not from that year"),
          detail: insights.hoverable ? statsGameList(insights.playedOutsideYearDisplay) : "",
          tone: "finished",
        })}
      </div>
    </section>
  `;
}

function statsReleaseMiniKpi({ value, label, subline = "", detail = "", tone = "" }) {
  return `
    <button class="finished-stats-release-kpi ${tone ? `is-${escapeHtml(tone)}` : ""}" type="button" ${detail ? `data-stats-overlay-title="${escapeHtml(label)}"` : ""}>
      <strong>${escapeHtml(String(value))}</strong>
      <span>${escapeHtml(label)}</span>
      ${subline}
      ${detail ? `<span class="finished-stats-breakdown">${detail}</span>` : ""}
    </button>
  `;
}

function releaseExpansionLine(games, singular, plural) {
  const count = Array.isArray(games) ? games.length : 0;
  if (!count) return "";
  return dlcBadge(games[0], tt("{count} {item}", { count, item: tt(count === 1 ? singular : plural) }), { className: "finished-stats-release-subline", tone: "accent" });
}

function statsReleaseYearInsights(year, games) {
  const finishedGames = games.filter((game) => !game.dlc);
  const expansions = games.filter((game) => game.dlc);
  const completionYears = unique(finishedGames.map(completionYear).filter(Boolean));
  const scopeYear = year !== "all" ? String(year) : (completionYears.length === 1 ? completionYears[0] : "");
  const libraryGames = state.games
    .filter((game) => !game.deletedAt && !game.dlc && game.releaseDate)
    .sort((a, b) => String(a.releaseDate || "").localeCompare(String(b.releaseDate || "")) || stringCompare(a.title, b.title));
  const interested = scopeYear
    ? libraryGames.filter((game) => releaseYear(game) === scopeYear)
    : libraryGames.filter((game) => completionYears.includes(releaseYear(game)));
  const playedFromYear = scopeYear
    ? finishedGames.filter((game) => releaseYear(game) === scopeYear)
    : finishedGames.filter((game) => releaseYear(game) && releaseYear(game) === completionYear(game));
  const playedOutsideYear = scopeYear
    ? finishedGames.filter((game) => releaseYear(game) !== scopeYear)
    : finishedGames.filter((game) => releaseYear(game) && releaseYear(game) !== completionYear(game));
  const playingGames = scopeYear
    ? state.games
      .filter((game) => {
        if (game.deletedAt || game.dlc || !game.playing || game.completedAt || !game.startedAt) return false;
        if (!streamFilterModeMatches(game, state.finishedStatsStreamMode)) return false;
        const startYear = statsYearMonth(game.startedAt)?.year;
        return startYear && startYear <= Number(scopeYear) && Number(scopeYear) <= new Date().getFullYear();
      })
      .map((game) => ({ ...game, statsMonthCarry: true }))
    : [];
  const playingFromYear = playingGames.filter((game) => releaseYear(game) === scopeYear);
  const playingOutsideYear = playingGames.filter((game) => releaseYear(game) !== scopeYear);
  const newExpansions = scopeYear
    ? expansions.filter((game) => releaseYear(game) === scopeYear)
    : expansions.filter((game) => releaseYear(game) && releaseYear(game) === completionYear(game));
  const playedOutsideYearExpansions = scopeYear
    ? expansions.filter((game) => releaseYear(game) !== scopeYear)
    : expansions.filter((game) => releaseYear(game) && releaseYear(game) !== completionYear(game));
  return {
    scopeYear,
    interested,
    playedFromYear,
    playedOutsideYear,
    playedFromYearDisplay: [...playedFromYear, ...playingFromYear],
    playedOutsideYearDisplay: [...playedOutsideYear, ...playingOutsideYear],
    newExpansions,
    playedOutsideYearExpansions,
    hoverable: Boolean(scopeYear),
  };
}

function statsPieMarkup(counts, tone, games = []) {
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  if (!total) return `${svgAsset("charts/stats-pie-markup")}`;
  let cursor = 0;
  const segments = counts.map((item, index) => {
    const start = cursor;
    cursor += (item.count / total) * 360;
    const color = statsSegmentColor(item.label, tone, index);
    return statsPieSegmentData(item, start, cursor, color, total, index, tone, games);
  });
  const tipCss = segments.map((_, index) => `
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:hover) .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:focus-visible) .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:hover) .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:focus-within) .finished-stats-pie-shape {
      filter: saturate(0.42) brightness(0.72);
      opacity: 0.5;
    }
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:hover) .finished-stats-pie-segment-${index} .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:focus-visible) .finished-stats-pie-segment-${index} .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:hover) .finished-stats-pie-segment-${index} .finished-stats-pie-shape,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:focus-within) .finished-stats-pie-segment-${index} .finished-stats-pie-shape {
      filter: brightness(1.18) saturate(1.12);
      opacity: 0.98;
      transform: scale(1.025);
    }
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:hover) .finished-stats-segment-tip-${index},
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:focus-visible) .finished-stats-segment-tip-${index},
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:hover) .finished-stats-segment-tip-${index},
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:focus-within) .finished-stats-segment-tip-${index} {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
      pointer-events: auto;
    }
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:hover) .finished-stats-segment-tip-${index} .finished-stats-segment-games,
    .finished-stats-donut:has(.finished-stats-pie-segment-${index}:focus-visible) .finished-stats-segment-tip-${index} .finished-stats-segment-games,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:hover) .finished-stats-segment-tip-${index} .finished-stats-segment-games,
    .finished-stats-donut:has(.finished-stats-segment-tip-${index}:focus-within) .finished-stats-segment-tip-${index} .finished-stats-segment-games {
      opacity: 1;
      transform: translate(-50%, 0);
      pointer-events: auto;
    }
  `).join("");
  return `${svgAsset("charts/stats-pie-markup-2", [segments.map((segment) => segment.shape).join("")])}<div class="finished-stats-pie-tips">${segments.map((segment) => segment.tip).join("")}</div><style>${tipCss}</style>`;
}

function statsBellMarkup(counts, tone, games = []) {
  const max = Math.max(1, ...counts.map((item) => item.count));
  const slots = Math.max(5, counts.length || 5);
  const points = counts.length
    ? counts.map((item, index) => {
      const x = slots === 1 ? 50 : 8 + (index * 84 / Math.max(1, slots - 1));
      const height = 10 + (Number(item.count || 0) / max) * 70;
      return { x, y: 88 - height, item, index };
    })
    : [];
  if (!points.length) {
    return `${svgAsset("charts/finished-stats-bell-area")}`;
  }
  const line = smoothStatsPath(points);
  const area = `M ${points[0].x.toFixed(2)} 88 L ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} ${line.replace(/^M\s+[0-9.]+\s+[0-9.]+/, "")} L ${points[points.length - 1].x.toFixed(2)} 88 Z`;
  const dots = points.map((point) => {
    const color = statsSegmentColor(point.item.label, tone, point.index);
    const bucketGames = games
      .filter((game) => playtimeBucketLabel(game) === point.item.label)
      .sort(statsGameListSort);
    const bucketList = bucketGames.length
      ? `<span class="finished-stats-breakdown"><span class="finished-stats-breakdown-title">${escapeHtml(point.item.label)}</span>${statsGameList(bucketGames)}</span>`
      : "";
    return `<span class="finished-stats-bell-dot" style="--dot-x:${point.x.toFixed(2)}%;--dot-y:${point.y.toFixed(2)}%;--dot-color:${escapeHtml(color)}" title="${escapeHtml(`${point.item.label}: ${point.item.count}`)}"><b>${escapeHtml(String(point.item.count))}</b>${bucketList}</span>`;
  }).join("");
  return `
    ${svgAsset("charts/finished-stats-bell-area-2", [escapeHtml(area), escapeHtml(line)])}
    ${dots}
  `;
}

function smoothStatsPath(points) {
  if (points.length < 2) return points[0] ? `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}` : "";
  return points.reduce((path, point, index) => {
    if (!index) return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    const previous = points[index - 1];
    const midX = (previous.x + point.x) / 2;
    return `${path} Q ${previous.x.toFixed(2)} ${previous.y.toFixed(2)} ${midX.toFixed(2)} ${((previous.y + point.y) / 2).toFixed(2)}`;
  }, "") + ` T ${points[points.length - 1].x.toFixed(2)} ${points[points.length - 1].y.toFixed(2)}`;
}

function statsPieSegmentData(item, startDeg, endDeg, color, total, index, tone, games = []) {
  const sweep = Math.max(0.01, endDeg - startDeg);
  const start = polarPoint(50, 50, 46, startDeg - 90);
  const end = polarPoint(50, 50, 46, endDeg - 90);
  const mid = polarPoint(50, 50, 34, startDeg + sweep / 2 - 90);
  const percent = total ? Math.round((item.count / total) * 100) : 0;
  const left = clampNumber(mid.x, 16, 84);
  const top = clampNumber(mid.y, 14, 86);
  const shape = sweep >= 359.99
    ? `${svgAsset("charts/finished-stats-pie-shape", [escapeHtml(color)])}`
    : `${svgAsset("charts/finished-stats-pie-shape-2", [start.x.toFixed(3), start.y.toFixed(3), sweep > 180 ? 1 : 0, end.x.toFixed(3), end.y.toFixed(3), escapeHtml(color)])}`;
  const label = statsPieSegmentLabel(item, tone);
  const segmentGames = statsSegmentGames(item.label, tone, games);
  return {
    shape: `${svgAsset("charts/finished-stats-pie-segment", [index, index % 2 ? 0.78 : 0.96, shape])}`,
    tip: `<div class="finished-stats-segment-tip finished-stats-segment-tip-${index}" style="--tip-x:${left.toFixed(2)}%;--tip-y:${top.toFixed(2)}%"><span class="finished-stats-segment-percent">${percent}%</span>${label}${segmentGames.length ? `<div class="finished-stats-segment-games">${statsGameList(segmentGames)}</div>` : ""}</div>`,
  };
}

function statsPieSegmentLabel(item, tone) {
  if (tone === "platform") return platformBadge(item.label, item.count);
  if (tone === "category") {
    return `
      <span class="finished-stats-category-pill">
        <b>${escapeHtml(item.label)}</b>
        <span>${escapeHtml(String(item.count))}</span>
      </span>
    `;
  }
  return `<b>${escapeHtml(item.label)}</b><span class="finished-stats-segment-count">${escapeHtml(String(item.count))}</span>`;
}

function statsSegmentGames(label, tone, games = []) {
  if (!games.length) return [];
  if (tone === "platform") {
    return games.filter((game) => statsPlatformLabel(game) === label).sort(statsGameListSort);
  }
  if (tone === "category") {
    return games.filter((game) => gameStatsTags(game).includes(label)).sort(statsGameListSort);
  }
  if (tone === "media") {
    return games.filter((game) => physicalDigitalLabel(game) === label).sort(statsGameListSort);
  }
  return [];
}

function polarPoint(cx, cy, radius, angleDeg) {
  const radians = angleDeg * Math.PI / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function statsMonthBars(games, counts, scopeYear = "") {
  const order = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const byLabel = new Map(counts.map((item) => [item.label, item.count]));
  const max = Math.max(1, ...counts.map((item) => item.count));
  const datedGames = state.games.filter((game) => !game.deletedAt && !game.dlc && game.startedAt);
  const activityGames = [...new Map([...games, ...datedGames]
    .map((game) => [game.id || `${game.title}|${game.platform}`, game])).values()];
  return order.map((label, index) => {
    const count = byLabel.get(label) || 0;
    const overlayTitle = fullMonthName(label);
    const activeGames = statsGamesActiveInMonth(activityGames, label, scopeYear);
    const displayGames = activeGames.map((game) => ({ ...game, statsMonthCarry: monthShortName(game.completedAt) !== label }));
    const edgeClass = index === 0 ? " is-start-edge" : (index === order.length - 1 ? " is-end-edge" : "");
    return `<div class="finished-stats-month${edgeClass}" title="${escapeHtml(`${overlayTitle}: ${count}`)}" ${displayGames.length ? `data-stats-overlay-title="${escapeHtml(overlayTitle)}"` : ""}><span>${escapeHtml(tt(label))}</span><em style="--month:${count / max};--platform-bar:${statsPlatformBar(activeGames)}"></em><strong>${count}</strong>${displayGames.length ? `<span class="finished-stats-breakdown">${statsGameList(displayGames)}</span>` : ""}</div>`;
  }).join("");
}

function statsGamesActiveInMonth(games, label, scopeYear = "") {
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].indexOf(label);
  if (month < 0) return [];
  return games.filter((game) => {
    const end = statsYearMonth(game.completedAt) || statsYearMonth(new Date().toISOString());
    const start = statsYearMonth(game.startedAt) || end;
    if (!start || !end) return false;
    const targetYear = Number(scopeYear) || statsYearMonth(game.completedAt)?.year || end.year;
    const target = targetYear * 12 + month;
    return start.key <= target && target <= end.key;
  }).sort((a, b) => String(a.startedAt || a.completedAt || "").localeCompare(String(b.startedAt || b.completedAt || "")) || stringCompare(a.title, b.title));
}

function statsYearMonth(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  return Number.isInteger(year) && month >= 0 && month < 12 ? { year, month, key: year * 12 + month } : null;
}

function statsYearBars(games) {
  const counts = countBy(games, completionYear);
  const countByYear = new Map(counts.map((item) => [item.label, item.count]));
  const datedGames = state.games.filter((game) => !game.deletedAt && !game.dlc && game.startedAt);
  const activityGames = [...new Map([...games, ...datedGames]
    .map((game) => [game.id || `${game.title}|${game.platform}`, game])).values()];
  const currentYear = new Date().getFullYear();
  const years = new Set(counts.map((item) => item.label));
  activityGames.forEach((game) => {
    const startYear = statsYearMonth(game.startedAt)?.year;
    const endYear = statsYearMonth(game.completedAt)?.year || currentYear;
    if (!startYear || endYear < startYear || endYear - startYear > 100) return;
    for (let year = startYear; year <= endYear; year += 1) years.add(String(year));
  });
  const max = Math.max(1, ...counts.map((item) => item.count));
  return [...years]
    .sort((a, b) => a.localeCompare(b))
    .map((label, index, items) => {
      const count = countByYear.get(label) || 0;
      const yearGames = activityGames
        .filter((game) => {
          const startYear = statsYearMonth(game.startedAt)?.year || statsYearMonth(game.completedAt)?.year;
          const endYear = statsYearMonth(game.completedAt)?.year || currentYear;
          return startYear && startYear <= Number(label) && Number(label) <= endYear;
        })
        .map((game) => ({ ...game, statsMonthCarry: completionYear(game) !== label }))
        .sort((a, b) => String(a.completedAt || "").localeCompare(String(b.completedAt || "")) || stringCompare(a.title, b.title));
      const edgeClass = index % 12 === 0 ? " is-start-edge" : (index % 12 === 11 || index === items.length - 1 ? " is-end-edge" : "");
      return `<div class="finished-stats-month finished-stats-year${edgeClass}" title="${escapeHtml(`${label}: ${count}`)}" ${yearGames.length ? `data-stats-overlay-title="${escapeHtml(label)}"` : ""}><span>${escapeHtml(label)}</span><em style="--month:${count / max};--platform-bar:${statsPlatformBar(yearGames)}"></em><strong>${count}</strong>${yearGames.length ? `<span class="finished-stats-breakdown">${statsGameList(yearGames)}</span>` : ""}</div>`;
    })
    .join("");
}

function statsBreakdownList(counts, tone = "", games = []) {
  return counts.length
    ? counts.map((item, index) => statsBreakdownRow(item, tone, index, games)).join("")
    : `<span><b>${escapeHtml(tt("None"))}</b><em>0</em></span>`;
}

function statsBreakdownRow(item, tone, index, games = []) {
  if (games.length && tone === "platform") {
    const platformGames = games
      .filter((game) => statsPlatformLabel(game) === item.label)
      .sort(statsGameListSort);
    return statsGroupedBreakdown(platformBadge(item.label), item.count, platformGames);
  }
  if (games.length && tone === "time") {
    const bucketGames = games
      .filter((game) => playtimeBucketLabel(game) === item.label)
      .sort(statsGameListSort);
    const color = statsSegmentColor(item.label, tone, index);
    return statsGroupedBreakdown(`<span class="finished-stats-category-row" style="--category-stat-color:${escapeHtml(color)}"><b><i></i>${escapeHtml(tt(item.label))}</b></span>`, item.count, bucketGames);
  }
  if (games.length && tone === "media") {
    const mediaGames = games
      .filter((game) => physicalDigitalLabel(game) === item.label)
      .sort(statsGameListSort);
    const color = statsSegmentColor(item.label, tone, index);
    return statsGroupedBreakdown(`<span class="finished-stats-category-row" style="--category-stat-color:${escapeHtml(color)}"><b>${statsMediaLabel(item.label)}</b></span>`, item.count, mediaGames);
  }
  if (tone === "platform") {
    return `<span class="finished-stats-platform-row"><b>${platformBadge(item.label)}</b><em>${item.count}</em></span>`;
  }
  if (tone === "category" || tone === "time" || tone === "media") {
    const color = statsSegmentColor(item.label, tone, index);
    const label = tone === "media" ? statsMediaLabel(item.label) : `<i></i>${escapeHtml(tt(item.label))}`;
    return `<span class="finished-stats-category-row" style="--category-stat-color:${escapeHtml(color)}"><b>${label}</b><em>${item.count}</em></span>`;
  }
  if (tone === "owner") {
    return `<span class="finished-stats-owner-row"><b>${ownerBadge(item.label)}</b><em>${item.count}</em></span>`;
  }
  return `<span><b>${escapeHtml(item.label)}</b><em>${item.count}</em></span>`;
}

function statsMediaLabel(label) {
  const normalized = normalizeTag(label);
  const icon = normalized === "digital"
    ? downloadBadgeIcon()
    : normalized === "physical"
      ? physicalDiskIcon()
      : "<i></i>";
  return `<span class="finished-stats-media-label"><span class="finished-stats-media-icon" aria-hidden="true">${icon}</span>${escapeHtml(tt(label))}</span>`;
}

function statsGroupedBreakdown(heading, count, games) {
  return `
    <div class="finished-stats-owner-group finished-stats-breakdown-group">
      <div class="finished-stats-owner-heading"><b>${heading}</b><em>${count}</em></div>
      <div class="finished-stats-owner-games">${games.length ? statsGameList(games) : `<span><b>${escapeHtml(tt("None"))}</b><em>0</em></span>`}</div>
    </div>
  `;
}

function statsGameListSort(a, b) {
  return String(b.completedAt || "").localeCompare(String(a.completedAt || "")) || stringCompare(a.title, b.title);
}

function statsGameList(games) {
  if (deferFinishedStatsDetails && games.length) return deferredFinishedStatsDetail(() => statsGameList(games));
  const orderedGames = [...games].sort((a, b) => Number(Boolean(a.statsMonthCarry)) - Number(Boolean(b.statsMonthCarry)) || statsGameListSort(a, b));
  const firstCarryIndex = orderedGames.findIndex((game) => game.statsMonthCarry);
  return orderedGames.map((game, index) => {
    const progress = achievementProgressForGame(game);
    const progressNumber = progress ? achievementProgressPercent(progress) : 0;
    const forceCompleted = game.statsCompleted === true;
    const completed = forceCompleted || game.platinum || progressNumber >= 100;
    const ownerTitleClass = ownerTitleClasses(visibleOwnerTags(game));
    const progressPill = forceCompleted
      ? psnProgressBadge({ title: game.title, progress: 100 }, { className: "finished-stats-progress-pill" })
      : progress
      ? psnProgressBadge(progress, { className: "finished-stats-progress-pill" })
      : (completed ? psnProgressBadge({ title: game.title, progress: 100 }, { className: "finished-stats-progress-pill" }) : "");
    const separator = firstCarryIndex > 0 && index === firstCarryIndex
      ? `<span class="finished-stats-carry-separator" aria-hidden="true"></span>`
      : "";
    return `${separator}<span class="finished-stats-game-row ${completed ? "is-complete" : ""}"><b class="${escapeHtml(ownerTitleClass)}">${escapeHtml(game.title)}</b>${game.platform ? platformBadge(game.platform) : ""}${game.dlc ? dlcBadge(game) : ""}${entitlementBadge(game)}${progressPill}${game.statsMonthCarry ? `<span class="finished-stats-month-carry" title="Played during this month without being counted">…</span>` : ""}</span>`;
  }).join("");
}

function statsPlaytimeGameList(games, limit = Infinity) {
  if (deferFinishedStatsDetails && games.length) return deferredFinishedStatsDetail(() => statsPlaytimeGameList(games, limit));
  return [...games]
    .filter((game) => statsPlaytimeHours(game) > 0)
    .sort((a, b) => statsPlaytimeHours(b) - statsPlaytimeHours(a) || stringCompare(a.title, b.title))
    .slice(0, Number.isFinite(limit) ? limit : undefined)
    .map((game) => {
      const ownerTitleClass = ownerTitleClasses(visibleOwnerTags(game));
      return `<span class="finished-stats-game-row finished-stats-playtime-row"><b class="${escapeHtml(ownerTitleClass)}">${escapeHtml(game.title)}</b>${game.platform ? platformBadge(game.platform) : ""}<em>${escapeHtml(formatPlaytimeTotal(statsPlaytimeHours(game)))}</em></span>`;
    })
    .join("");
}

function statsPlatformBar(games) {
  if (!games.length) return "color-mix(in srgb, var(--accent) 58%, rgba(255, 255, 255, 0.26))";
  const counts = countBy(games, (game) => canonicalPlatform(game.platform) || game.platform || "Unknown");
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  let cursor = 0;
  let previousColor = "";
  return `linear-gradient(to top, ${counts.map((item, index) => {
    const start = cursor;
    cursor += (item.count / total) * 100;
    const color = platformStatsBarColor(item.label, index, previousColor);
    previousColor = platformStatsColor(item.label, index);
    return `${color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`;
  }).join(", ")})`;
}

function platformStatsBarColor(platform, index, previousColor) {
  const color = platformStatsColor(platform, index);
  if (!previousColor || !statsColorsAreSimilar(color, previousColor)) return color;
  return `color-mix(in srgb, ${color} ${index % 2 ? 78 : 88}%, #ffffff)`;
}

function statsColorsAreSimilar(a, b) {
  const first = hexColorParts(a);
  const second = hexColorParts(b);
  if (!first || !second) return a === b;
  const distance = Math.hypot(first.r - second.r, first.g - second.g, first.b - second.b);
  return distance < 82;
}

function hexColorParts(color) {
  const match = String(color || "").trim().match(/^#([0-9a-f]{6})$/i);
  if (!match) return null;
  const value = Number.parseInt(match[1], 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function statsPlatformLabel(game) {
  return canonicalPlatform(game.platform) || game.platform || "Unknown";
}

function bindFinishedStatsTopGamesCarousel(scope = "all") {
  const select = el.finishedStatsBody.querySelector("[data-top-games-mode]");
  select?.addEventListener("change", () => {
    state.topGamesCarouselMode = normalizeTopGamesCarouselMode(select.value);
    renderFinishedStatsDialog(scope);
  });
  syncStyledSelect(select);
  const list = el.finishedStatsBody.querySelector(".finished-stats-playtime-list");
  const strip = el.finishedStatsBody.querySelector(".finished-stats-playtime-strip");
  if (!list || !strip) return;
  const update = () => {
    const maxScroll = Math.max(0, list.scrollWidth - list.clientWidth - 1);
    const hasOverflow = maxScroll > 2;
    strip.classList.toggle("no-overflow", !hasOverflow);
    strip.classList.toggle("at-start", !hasOverflow || list.scrollLeft <= 2);
    strip.classList.toggle("at-end", !hasOverflow || list.scrollLeft >= maxScroll);
    el.finishedStatsBody.querySelectorAll(".finished-stats-playtime-nav").forEach((button) => {
      const direction = Number(button.dataset.finishedPlaytimeScroll || 1);
      button.disabled = !hasOverflow || (direction < 0 ? list.scrollLeft <= 2 : list.scrollLeft >= maxScroll);
    });
  };
  el.finishedStatsBody.querySelectorAll(".finished-stats-playtime-nav").forEach((button) => {
    button.addEventListener("click", () => {
      const card = list.querySelector(".goty-stats-preview-card");
      const gap = Number.parseFloat(getComputedStyle(list).columnGap) || 0;
      const step = card ? card.getBoundingClientRect().width + gap : list.clientWidth;
      list.scrollBy({ left: Number(button.dataset.finishedPlaytimeScroll || 1) * step, behavior: "smooth" });
      window.setTimeout(update, 220);
    });
  });
  list.addEventListener("scroll", update, { passive: true });
  update();
}

function bindFinishedStatsMobileOverlays(body = el.finishedStatsBody, dialog = el.finishedStatsDialog) {
  body?.querySelectorAll("[data-stats-overlay-title]").forEach((node) => {
    if (node.closest("[data-stats-source=collection]")) return;
    node.addEventListener("click", (event) => {
      if (!window.matchMedia("(max-width: 689px)").matches) return;
      if (event.target.closest(".finished-stats-breakdown")) return;
      const breakdown = node.querySelector(".finished-stats-breakdown");
      materializeFinishedStatsDetails(breakdown);
      if (!breakdown?.innerHTML.trim()) return;
      event.preventDefault();
      event.stopPropagation();
      openFinishedStatsMiniOverlay(finishedStatsMiniTitle(node.dataset.statsOverlayTitle || "Stats"), breakdown.innerHTML, dialog);
    });
  });
}

function bindFinishedStatsDesktopOverlays(dialog = el.finishedStatsDialog, body = el.finishedStatsBody) {
  let closeTimer = null;
  const closeFloatingOverlay = () => {
    closeTimer = null;
    document.querySelector(".finished-stats-hover-float")?.remove();
    body.querySelectorAll(".finished-stats-floating-source").forEach((node) => {
      node.classList.remove("finished-stats-floating-source");
    });
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(closeFloatingOverlay, 90);
  };
  const openFloatingContent = (sourceNode, content, className = "") => {
    if (window.matchMedia("(max-width: 689px)").matches || !content.trim()) return;
    clearTimeout(closeTimer);
    document.querySelector(".finished-stats-hover-float")?.remove();
    body.querySelectorAll(".finished-stats-floating-source").forEach((node) => {
      node.classList.remove("finished-stats-floating-source");
    });
    sourceNode.classList.add("finished-stats-floating-source");

    const floating = document.createElement("div");
    floating.className = `finished-stats-breakdown finished-stats-hover-float ${className}`.trim();
    floating.innerHTML = content;
    dialog.appendChild(floating);

    const sourceRect = sourceNode.getBoundingClientRect();
    const width = Math.min(340, Math.max(220, window.innerWidth - 32));
    floating.style.width = `${width}px`;
    floating.style.maxWidth = `${Math.max(180, window.innerWidth - 32)}px`;
    floating.style.maxHeight = `${Math.max(140, Math.min(300, window.innerHeight - 32))}px`;

    const floatRect = floating.getBoundingClientRect();
    const dialogRect = dialog.getBoundingClientRect();
    const gap = 8;
    const minLeft = 12;
    const maxLeft = Math.max(minLeft, dialogRect.width - floatRect.width - 12);
    const preferredLeft = sourceRect.left - dialogRect.left;
    const left = clampNumber(preferredLeft, minLeft, maxLeft);
    const minTop = 12;
    const maxTop = Math.max(minTop, dialogRect.height - floatRect.height - 12);
    const belowTop = sourceRect.bottom - dialogRect.top + gap;
    const aboveTop = sourceRect.top - dialogRect.top - floatRect.height - gap;
    const canFitBelow = belowTop + floatRect.height <= dialogRect.height - 12;
    const top = clampNumber(canFitBelow ? belowTop : aboveTop, minTop, maxTop);
    floating.style.left = `${left}px`;
    floating.style.top = `${top}px`;

    floating.addEventListener("mouseenter", () => clearTimeout(closeTimer));
    floating.addEventListener("mouseleave", scheduleClose);
  };
  const openFloatingOverlay = (node) => {
    const breakdown = node.querySelector(".finished-stats-breakdown");
    materializeFinishedStatsDetails(breakdown);
    if (!breakdown?.innerHTML.trim()) return;
    openFloatingContent(node, breakdown.innerHTML);
  };

  body.querySelectorAll("[data-stats-overlay-title]").forEach((node) => {
    if (node.closest("[data-stats-source=collection]")) return;
    node.addEventListener("mouseenter", () => openFloatingOverlay(node));
    node.addEventListener("mouseleave", scheduleClose);
    node.addEventListener("focusin", () => openFloatingOverlay(node));
    node.addEventListener("focusout", scheduleClose);
  });
  body.querySelectorAll(".finished-stats-donut").forEach((donut) => {
    if (donut.closest("[data-stats-source=collection]")) return;
    donut.querySelectorAll(".finished-stats-pie-segment").forEach((segment) => {
      const indexClass = [...segment.classList].find((name) => name.startsWith("finished-stats-pie-segment-"));
      const index = indexClass?.replace("finished-stats-pie-segment-", "");
      const tip = index ? donut.querySelector(`.finished-stats-segment-tip-${index}`) : null;
      const games = tip?.querySelector(".finished-stats-segment-games");
      if (!tip || !games?.innerHTML.trim()) return;
      const openSegmentOverlay = () => {
        materializeFinishedStatsDetails(games);
        openFloatingContent(tip, games.innerHTML, "is-segment-float");
      };
      segment.addEventListener("mouseenter", openSegmentOverlay);
      segment.addEventListener("mouseleave", scheduleClose);
      segment.addEventListener("focusin", openSegmentOverlay);
      segment.addEventListener("focusout", scheduleClose);
      tip.addEventListener("mouseenter", openSegmentOverlay);
      tip.addEventListener("mouseleave", scheduleClose);
    });
  });
  body?.addEventListener("scroll", closeFloatingOverlay, { passive: true });
}

function openFinishedStatsMiniOverlay(title, content, dialog = el.finishedStatsDialog) {
  let overlay = dialog.querySelector(".finished-stats-mini-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "finished-stats-mini-overlay";
    dialog.appendChild(overlay);
  }
  const closeMiniOverlay = () => {
    overlay.hidden = true;
    dialog.classList.remove("has-mini-overlay");
  };
  overlay.innerHTML = `
    <div class="finished-stats-mini-panel">
      <div class="finished-stats-mini-head">
        <strong>${escapeHtml(title)}</strong>
        <button class="icon-button" type="button" data-stats-mini-close title="Close" aria-label="Close">×</button>
      </div>
      <div class="finished-stats-mini-list">${content}</div>
    </div>
  `;
  overlay.hidden = false;
  dialog.classList.add("has-mini-overlay");
  overlay.querySelector("[data-stats-mini-close]")?.addEventListener("click", closeMiniOverlay);
  overlay.onclick = (event) => {
    if (event.target === overlay) closeMiniOverlay();
  };
}

function finishedStatsMiniTitle(value) {
  const title = String(value || "Stats").trim();
  return fullMonthName(title);
}

function statsCompletedGameList(items) {
  if (deferFinishedStatsDetails && items.length) return deferredFinishedStatsDetail(() => statsCompletedGameList(items));
  return statsGameList(items.map((item) => ({
    id: item.gameId || item.id || item.title,
    title: item.title,
    platform: item.platform || platinumPlatformFor(item),
    platinum: true,
    statsCompleted: true,
    completedAt: dateOnly(item.rawEarnedAt || item.earnedAt),
  })));
}

function statsOwnerBreakdown(games) {
  const owners = countBy(games.flatMap((game) => visibleOwnerTags(game).map((owner) => ({ owner }))), (item) => item.owner);
  return owners.map(({ label, count }) => {
    const ownerGames = games
      .filter((game) => visibleOwnerTags(game).includes(label));
    return `
      <div class="finished-stats-owner-group">
        <div class="finished-stats-owner-heading"><b>${ownerBadge(label)}</b><em>${count}</em></div>
        <div class="finished-stats-owner-games">${statsGameList(ownerGames)}</div>
      </div>
    `;
  }).join("");
}

function statsOtherOwnerSummary(games) {
  const owners = countBy(games.flatMap((game) => visibleOwnerTags(game).map((owner) => ({ owner }))), (item) => item.owner);
  if (owners.length !== 1) return { label: tt("Other owners"), valueClass: "" };
  const owner = owners[0].label;
  return { label: tt("games from {owner}", { owner }), valueClass: ownerColorClass(owner) };
}

function countBy(items, getter) {
  const map = new Map();
  items.forEach((item) => {
    const label = String(getter(item) || "Unknown").trim() || "Unknown";
    map.set(label, (map.get(label) || 0) + 1);
  });
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || stringCompare(a.label, b.label));
}

function countTags(games) {
  const items = games.flatMap((game) => gameStatsTags(game).map((label) => ({ label })));
  return countBy(items, (item) => item.label);
}

function countApproximatePlaytimeBuckets(games) {
  const bucketMap = new Map();
  games.forEach((game) => {
    const label = playtimeBucketLabel(game);
    if (!label) return;
    bucketMap.set(label, (bucketMap.get(label) || 0) + 1);
  });
  const buckets = [...bucketMap.entries()]
    .map(([label, count]) => ({ label, count, order: playtimeBucketOrder(label) }))
    .sort((a, b) => a.order - b.order)
    .map(({ label, count }) => ({ label, count }));
  return buckets;
}

function countPhysicalDigitalGames(games) {
  return countBy(games, physicalDigitalLabel);
}

function physicalDigitalLabel(game) {
  if (game?.emulator) return "Emulator";
  return game?.digital ? "Digital" : "Physical";
}

function playtimeBucketLabel(game) {
  const hours = statsPlaytimeHours(game);
  if (!Number.isFinite(hours) || hours <= 0) return "";
  if (hours >= 100) return `${Math.floor(hours / 100) * 100}+`;
  const start = Math.floor(hours / 10) * 10;
  return start === 0 ? "<10" : `${start}-${start + 10}`;
}

function playtimeBucketOrder(label) {
  if (label === "<10") return 0;
  if (label.endsWith("+")) return Number(label.slice(0, -1)) || 100;
  return Number(label.split("-")[0]) || 0;
}

function statsPlaytimeHours(game) {
  const finishHours = finishHoursValue(game?.finishHours);
  return finishHours || Number(game?.lengthHours);
}

function totalPlaytimeHours(games = []) {
  return games.reduce((total, game) => {
    const hours = statsPlaytimeHours(game);
    return total + (Number.isFinite(hours) && hours > 0 ? hours : 0);
  }, 0);
}

function formatPlaytimeTotal(hours) {
  if (!Number.isFinite(hours) || hours <= 0) return "";
  const rounded = Math.round(hours * 10) / 10;
  const display = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${display} ${rounded === 1 ? "HR" : "HRS"}`;
}

function playtimeKpiValue(hours) {
  if (!Number.isFinite(hours) || hours <= 0) return "";
  const rounded = Math.round(hours * 10) / 10;
  const display = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${clockIcon()}<span class="playtime-kpi-value">${escapeHtml(display)}</span><span class="playtime-kpi-unit">${escapeHtml(rounded === 1 ? "HR" : "HRS")}</span>`;
}

function gameStatsTags(game) {
  const tags = [...(game.genres || []), ...(game.tags || [])]
    .map((value) => String(value || "").trim())
    .filter((value) => value && normalizeTag(value) !== "game");
  return unique(tags).length ? unique(tags).map(localizedTagLabel) : [tt("Uncategorized")];
}

const statsMonthFormatter = new Intl.DateTimeFormat("en-US", { month: "short" });

function monthShortName(value) {
  const date = new Date(`${dateOnly(value)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "Unknown" : statsMonthFormatter.format(date);
}

function fullMonthName(value) {
  const months = {
    Jan: "January",
    Feb: "February",
    Mar: "March",
    Apr: "April",
    May: "May",
    Jun: "June",
    Jul: "July",
    Aug: "August",
    Sep: "September",
    Oct: "October",
    Nov: "November",
    Dec: "December",
  };
  return tt(months[value] || value || "Unknown");
}

function categoryStatsColor(index) {
  const shade = Math.max(76, 202 - index * 22);
  return `rgb(${shade} ${shade} ${shade})`;
}

function timeStatsColor(index) {
  return ["#79f2ce", "#7cc7ff", "#aa8bff", "#f2d06b", "#ff9ed2", "#ff7a8a", "#9ba6bd"][index % 7];
}

function statsSegmentColor(label, tone, index = 0) {
  if (tone === "platform") return platformStatsColor(label, index);
  if (tone === "time") return timeStatsColor(index);
  if (tone === "media") {
    const value = normalizeTag(label);
    if (value === "digital") return "#d8dde6";
    if (value === "emulator") return "#8e94a0";
    return "#2f343d";
  }
  return categoryStatsColor(index);
}

function platformStatsColor(platform, index = 0) {
  const value = normalizeSearchText(platform);
  if (value.includes("switch") || value.includes("nintendo")) return "#ff3b45";
  if (value === "ps5") return "#ffffff";
  if (value === "ps1") return "#8e94a0";
  if (value === "ps3" || value === "psp") return "#05070b";
  if (value.includes("playstation") || /\bps/.test(value)) return "#6f78ff";
  if (value.includes("xbox 360") || value === "x360") return "#62d470";
  if (value === "xbox") return "#05070b";
  if (value.includes("xbox") || value.includes("microsoft") || value === "xone") return "#62d470";
  if (value.includes("steam") || value.includes("pc")) return "#08111f";
  if (value.includes("wiiu")) return "#9bd7ff";
  if (value.includes("3ds") || value.includes("gbc")) return "#ff5a66";
  if (value.includes("n64")) return "#349a4c";
  if (value.includes("gamecube") || value.includes("snes") || value.includes("gba")) return "#9670ff";
  if (value.includes("sega") || value.includes("game gear")) return "#2a70e0";
  if (value.includes("dreamcast")) return "#ff842d";
  if (value.includes("wii") || value.includes("nes") || value.includes("gb")) return "#d9dde6";
  return ["#8b93a6", "#aa8bff", "#f2d06b", "#ff9ed2"][index % 4];
}

function sortedCompletedGames(games) {
  const direction = state.filters.direction === "asc" ? 1 : -1;
  return [...games].sort((a, b) => {
    if (state.filters.sort === "title") {
      return direction * (stringCompare(a.title, b.title) || String(b.completedAt).localeCompare(String(a.completedAt)));
    }
    if (state.filters.sort === "platform") {
      return direction * (stringCompare(canonicalPlatform(a.platform), canonicalPlatform(b.platform)) || stringCompare(a.title, b.title));
    }
    if (state.filters.sort === "region") return direction * (stringCompare(collectionRecordFor(a)?.country || "", collectionRecordFor(b)?.country || "") || stringCompare(a.title, b.title));
    if (state.filters.sort === "value") return direction * (collectionRecordValue(a) - collectionRecordValue(b) || stringCompare(a.title, b.title));
    if (state.filters.sort === "added") {
      return direction * (addedTimeValue(a) - addedTimeValue(b) || stringCompare(a.title, b.title));
    }
    if (state.filters.sort === "playtime") {
      return direction * (completedPlaytimeValue(a) - completedPlaytimeValue(b) || String(b.completedAt).localeCompare(String(a.completedAt)) || stringCompare(a.title, b.title));
    }
    if (state.filters.sort === "rating") {
      return compareRatingSort(a, b, direction)
        || direction * (completionTimeValue(b) - completionTimeValue(a) || stringCompare(a.title, b.title));
    }
    return direction * (completionTimeValue(b) - completionTimeValue(a) || stringCompare(a.title, b.title));
  });
}

function openHistoryDialog() {
  state.historyYear = completedYears()[0] || String(new Date().getFullYear());
  renderHistoryDialog();
  el.historyDialog.showModal();
  syncScrollLock();
}

function renderHistoryDialog() {
  const years = completedYears();
  if (!years.includes(state.historyYear)) state.historyYear = years[0] || String(new Date().getFullYear());
  el.historyYearTabs.innerHTML = years.length ? years.map((year) => `
    <button class="year-tab ${year === state.historyYear ? "active" : ""}" type="button" data-year="${escapeHtml(year)}">
      ${escapeHtml(year)}
      <span>${completedGamesForYear(year).length}</span>
    </button>
  `).join("") : `<span class="empty-inline">No finished games yet.</span>`;
  el.historyYearTabs.querySelectorAll(".year-tab").forEach((button) => {
    button.addEventListener("click", () => {
      state.historyYear = button.dataset.year;
      renderHistoryDialog();
    });
  });

  const games = completedGamesForYear(state.historyYear);
  el.historyList.innerHTML = games.length ? games.map((game) => `
    <div class="history-row ${game.platinum ? "completed-trophy-card" : ""}" data-id="${escapeHtml(game.id)}" role="button" tabindex="0" aria-label="${escapeHtml(`Open ${game.title}`)}">
      <img class="completed-cover" src="${escapeHtml(game.cover || "")}" alt="" loading="lazy" decoding="async" ${game.cover ? "" : "hidden"}>
      <div>
        <strong class="${game.platinum ? "completed-achievements-title" : ""}">${escapeHtml(game.title)}</strong>
        <span class="completed-platform">${completedBadges(game)}</span>
        ${completedDurationLine(game)}
        ${completedDateLine(game)}
      </div>
      <button class="icon-button history-edit-action" type="button" title="Edit" aria-label="Edit">${pencilIcon()}</button>
    </div>
  `).join("") : `<div class="empty">No games finished in ${escapeHtml(state.historyYear)}.</div>`;
  el.historyList.querySelectorAll(".history-edit-action").forEach((button) => {
    button.addEventListener("click", () => {
      el.historyDialog.close();
      openEditor(button.closest(".history-row").dataset.id);
    });
  });
  el.historyList.querySelectorAll(".history-row").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest("button, input, a")) return;
      el.historyDialog.close();
      openDetail(row.dataset.id, { returnToHistory: true });
    });
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest("button, input, a")) return;
      event.preventDefault();
      el.historyDialog.close();
      openDetail(row.dataset.id, { returnToHistory: true });
    });
  });
}

function completedYears(games = state.games) {
  return unique(games
    .filter((game) => game.completedAt && !game.deletedAt)
    .map((game) => completionYear(game))
    .filter(Boolean))
    .sort((a, b) => Number(b) - Number(a));
}

function completedGamesForYear(year) {
  return state.games
    .filter((game) => !game.deletedAt && game.completedAt && completionYear(game) === String(year))
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)) || stringCompare(a.title, b.title));
}

function gameOfTheYearCandidateGames(year) {
  const games = new Map();
  completedGamesForYear(year)
    .filter((game) => !game.dlc)
    .forEach((game) => games.set(game.id, game));
  activeGames()
    .filter((game) => game.playing && !game.dlc)
    .forEach((game) => games.set(game.id, game));
  return [...games.values()];
}

function gameOfTheYearFinishedStatsGames(year) {
  return completedGamesForYear(year).filter((game) => !game.dlc);
}

function gameOfTheYearTimeValue(game) {
  const time = Date.parse(dateOnly(game.completedAt) || dateOnly(game.startedAt) || game.updatedAt || game.createdAt || "");
  return Number.isNaN(time) ? 0 : time;
}

function completionTimeValue(game) {
  const time = Date.parse(game.completedAt || "");
  return Number.isNaN(time) ? 0 : time;
}

function addedTimeValue(game) {
  const time = Date.parse(game.backlogAddedAt || game.createdAt || game.updatedAt || "");
  return Number.isNaN(time) ? 0 : time;
}

function completedPlaytimeValue(game) {
  const finishHours = finishHoursValue(game?.finishHours);
  if (finishHours) return finishHours * 60 * 60 * 1000;
  const start = Date.parse(dateOnly(game.startedAt));
  const done = Date.parse(dateOnly(game.completedAt));
  if (Number.isNaN(start) || Number.isNaN(done)) return 0;
  return Math.max(0, done - start);
}

function completionYear(game) {
  const date = dateOnly(game.completedAt);
  return date ? date.slice(0, 4) : "";
}

function releaseYear(game) {
  const date = dateOnly(game.releaseDate);
  return date ? date.slice(0, 4) : "";
}

function historyRangeText(game) {
  const start = formatLongDate(game.startedAt);
  const done = formatLongDate(game.completedAt);
  if (start && done) return start === done ? done : `${start} -> ${done}`;
  if (done) return tt("Finished {date}", { date: done });
  if (start) return tt("Started {date}", { date: start });
  return tt("No dates");
}

function completedDateLine(game) {
  return `<span class="completed-dates">${calendarMiniIcon()}<span>${escapeHtml(historyRangeText(game))}</span></span>`;
}

function finishedDateText(game) {
  return [finishHoursText(game), formatLongDate(game.completedAt)].filter(Boolean).join(" · ");
}

function completedDurationLine(game, extraClass = "") {
  const duration = finishHoursText(game);
  if (!duration) return "";
  const className = `completed-duration${game?.platinum ? " completed-duration-gold" : ""}${extraClass}`;
  return `<span class="${className}">${clockIcon()}<span>${escapeHtml(duration)}</span></span>`;
}

function finishHoursValue(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const count = Number(raw);
  return Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
}

function approximatePlaytimeHours(value) {
  const hours = Number(value);
  return Number.isFinite(hours) && hours > 0 ? Math.ceil(hours) : 0;
}

function finishHoursText(game) {
  const hours = finishHoursValue(game?.finishHours);
  if (!hours) return "";
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
}

function nextReplayCountForTitle(title, currentId = "") {
  const normalizedTitle = normalizeReplayTitle(title);
  if (!normalizedTitle) return 0;
  const matches = state.games.filter((game) => (
    !game.deletedAt
    && game.completedAt
    && game.id !== currentId
    && normalizeReplayTitle(game.title) === normalizedTitle
  ));
  if (!matches.length) return 0;
  return Math.max(0, ...matches.map((game) => replayCountValue(game.replayCount))) + 1;
}

function normalizeReplayTitle(value) {
  return normalizeTag(retailTitle(value));
}

function replayCountValue(value) {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
}

function updateCompletedDate(id, key, value) {
  if (!state.canEdit) return;
  const game = getGame(id);
  if (!game) return;
  game[key] = value;
  if (key === "completedAt" && !value) {
    game.section = "backlog";
    game.platinum = false;
  }
  markGameEdited(game);
  upsertGame(game);
}

function activeGames() {
  return state.games.filter((game) => !game.completedAt && !game.deletedAt);
}

const mainSearchText = createSearchCache(normalizeSearchText);
function filteredGames(options = {}) {
  const { applyPreorder = true } = options;
  return state.games.filter((game) => {
    if (game.deletedAt) return false;
    if (state.filters.lent && !lentCollectionRecordFor(game)) return false;
    if (collectionMedia !== "all" && (collectionMedia === "digital") !== Boolean(game.digital || game.dlc)) return false;
    if (game.section === "new" && !canSeeNewAdditions()) return false;
    const haystack = state.filters.query ? [
      game.title,
      game.platform,
      game.description,
      game.notes,
      game.preorderStore,
      game.preferredStore,
      game.developer,
      game.publisher,
      game.dlc ? "dlc expansion expansions downloadable content" : "",
      game.digital ? "digital" : "",
      game.emulator ? "emulator" : "",
      game.stream ? "twitch stream" : "",
      game.coop ? "coop" : "",
      game.platinum ? "completed trophy platinum" : "",
      game.replayCount ? `replay replayed ${game.replayCount}` : "",
      game.playing ? "playing" : "",
      game.startedAt,
      game.completedAt,
      ...(game.genres || []),
      ...(game.statuses || []),
      ...(game.tags || []),
      ...(game.owners || []),
    ].join(" ") : "";
    const tagText = state.filters.tag === "all" ? [] : [...(game.genres || []), ...gameStatuses(game), canonicalStatus(game.preorderStore), canonicalStatus(game.preferredStore)].filter(Boolean);
    return (!state.filters.query || mainSearchText(game, haystack).includes(state.filters.query))
      && (state.filters.platform === "all" || platformFilterGroup(game.platform) === state.filters.platform)
      && (state.filters.tag === "all" || tagText.includes(state.filters.tag))
      && (!applyPreorder || !state.filters.preordered || Boolean(game.preorderStore));
  });
}

function cardFor(game, options = {}) {
  if (game.calendarMilestone) return calendarMilestoneCard(game);
  const releaseDialog = Boolean(options.releaseDialog);
  const displaySection = options.displaySection || game.section;
  const neutralReleaseCard = releaseDialog && Boolean(game.playing);
  const card = createGameCardShell(document);
  if (game.playing && !neutralReleaseCard) {
    card.querySelector(".game-main")?.append(card.querySelector(".card-actions"));
  }
  const statuses = gameStatuses(game);
  const owners = ownerTags(game);
  card.dataset.id = game.id;
  card.dataset.owner = statuses.join(" ");
  card.draggable = !options.staticCard && manualDragEnabled() && ["backlog", "upcoming", "wanted"].includes(displaySection);
  applyOwnerCardClasses(card, owners);
  applyBacklogLendingStyle(card, game);
  card.classList.toggle("digital-card", Boolean(game.digital));
  card.classList.toggle("playing-card", Boolean(game.playing) && !neutralReleaseCard);
  card.classList.toggle("stream-card", Boolean(game.stream));
  card.classList.toggle("completed-trophy-card", Boolean(game.platinum));
  card.classList.toggle("has-rating", ratingScoreValue(game) != null);
  card.classList.toggle("has-price-footer", !releaseDialog && ["upcoming", "wanted"].includes(displaySection) && priceProvidersForGame(game).length > 0);
  card.classList.toggle("calendar-completed-card", releaseDialog && Boolean(game.platinum));
  const trailer = card.querySelector(".card-trailer");
  const trailerUrl = !neutralReleaseCard && shouldShowCardTrailer(game) ? trailerEmbedUrl(game.trailerUrl) : "";
  if (trailerUrl) {
    card.classList.add("has-trailer");
    trailer.dataset.src = trailerUrl;
    trailer.innerHTML = "";
  } else {
    trailer.remove();
  }
  const img = card.querySelector("img");
  img.hidden = !game.cover;
  img.src = game.cover ? coverDisplayUrl(game.cover) : "";
  img.alt = game.cover ? `${game.title} cover` : "";
  img.loading = options.imagePriority || "lazy";
  img.fetchPriority = options.imagePriority === "eager" ? "high" : "low";
  img.decoding = "async";
  if (game.playing && !neutralReleaseCard && game.cover) upgradeCoverIfFast(img, game.cover, "playing");
  if (game.playing && !neutralReleaseCard && game.cover) img.addEventListener("load", schedulePlayingCardHeightSync, { once: true });
  const cardArt = game.playing ? game.keyArt : game.cover;
  card.classList.toggle("has-art", Boolean(cardArt));
  card.classList.toggle("has-key-art", Boolean(game.playing && game.keyArt));
  if (cardArt) {
    card.style.setProperty("--card-art", `url("${cssUrl(game.playing ? cardArt : backgroundCoverUrl(cardArt))}")`);
    bindActivityCardParallax(card);
  }
  card.querySelector("h3").textContent = game.title;
  card.querySelector("h3").className = `${card.querySelector("h3").className.replace(/\bowner-[\w-]+/g, "").trim()} ${ownerTitleClasses(owners)}`.trim();
  card.querySelector("h3").classList.toggle("completed-achievements-title", Boolean(game.platinum));
  const titleOwners = card.querySelector(".title-owners");
  titleOwners.innerHTML = "";
  titleOwners.hidden = true;
  const studioLine = card.querySelector(".studio-line");
  studioLine.innerHTML = `${backlogLentBadge(game)}${visibleOwnerTags(game).map(ownerBadge).join("")}${studioText(game) ? `<span>${escapeHtml(studioText(game))}</span>` : ""}`;
  studioLine.hidden = !studioLine.innerHTML;
  card.querySelector(".meta").innerHTML = metaFor(game, {
    includePsn: neutralReleaseCard || !game.playing,
    includeCalendarState: releaseDialog,
  }).join("") + ratingScoreBadge(game);
  const playDates = card.querySelector(".play-dates");
  playDates.innerHTML = playDatesFor(game, { includePastRelease: Boolean(options.includePastRelease), includeRelease: !releaseDialog, includePreorder: true, includeCalendarState: releaseDialog }).join("");
  playDates.hidden = !playDates.innerHTML;
  if (game.playing && !releaseDialog) syncPlayingCardDatePills(card);
  card.querySelector(".chips").innerHTML = cardChipsFor(game).join("");
  const trophyStrip = card.querySelector(".card-trophies");
  trophyStrip.innerHTML = game.playing && !releaseDialog ? cardTrophiesFor(game) : "";
  trophyStrip.hidden = !trophyStrip.innerHTML;
  if (game.playing && !releaseDialog) syncPlayingCardTrophyLayout(card, trophyStrip, game);
  trophyStrip.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    openDetail(game.id);
  }, true);
  const description = card.querySelector(".notes");
  description.textContent = shortDescription(game.description || "");
  description.hidden = !description.textContent;
  const prices = card.querySelector(".prices");
  const priceRefreshAction = card.querySelector(".price-refresh-action");
  const boughtAction = card.querySelector(".bought-action");
  const backlogAction = card.querySelector(".backlog-action");
  const completeAction = card.querySelector(".complete-action");
  const trophyAction = card.querySelector(".trophy-action");
  const editAction = card.querySelector(".edit-action");
  const deleteAction = card.querySelector(".delete-action");
  if (priceRefreshAction) {
    priceRefreshAction.innerHTML = currencyIcon();
    priceRefreshAction.title = tt("Refresh Prices");
    priceRefreshAction.setAttribute("aria-label", tt("Refresh Prices"));
  }
  if (boughtAction) boughtAction.textContent = tt("Backlog");
  if (completeAction) completeAction.textContent = tt("Finished");
  if (backlogAction) {
    backlogAction.title = tt("Backlog");
    backlogAction.setAttribute("aria-label", tt("Move back to backlog"));
    const actionLabel = backlogAction.querySelector(".action-label");
    if (actionLabel) actionLabel.textContent = tt("Backlog");
  }
  if (editAction) {
    editAction.title = tt("Edit");
    editAction.setAttribute("aria-label", tt("Edit"));
  }
  if (trophyAction) {
    trophyAction.title = tt("Completed");
    trophyAction.setAttribute("aria-label", tt("Completed"));
  }
  if (deleteAction) {
    deleteAction.title = tt("Delete");
    deleteAction.setAttribute("aria-label", tt("Delete"));
  }
  if (neutralReleaseCard) {
    card.querySelector(".edit-action")?.remove();
    card.querySelector(".card-actions")?.remove();
    card.querySelector(".card-footer")?.remove();
    prices.remove();
  } else if (displaySection === "new") {
    card.querySelector(".edit-action")?.remove();
    prices.remove();
    priceRefreshAction?.remove();
    backlogAction?.remove();
    trophyAction?.remove();
    if (boughtAction) {
      boughtAction.innerHTML = `${forwardIcon()}<span class="action-label">${escapeHtml(tt("Setup"))}</span>`;
      boughtAction.classList.remove("ghost-button");
      boughtAction.classList.add("primary-button");
      boughtAction.addEventListener("click", () => finishSetupGame(game.id));
    }
    if (completeAction) {
      completeAction.innerHTML = `${playIcon()}<span class="action-label">${escapeHtml(tt("Play"))}</span>`;
      completeAction.addEventListener("click", () => startPlaying(game.id));
    }
  } else if (displaySection === "backlog" || game.completedAt) {
    prices.remove();
    priceRefreshAction?.remove();
    boughtAction?.remove();
    if (game.playing) {
      backlogAction?.addEventListener("click", () => returnPlayingToBacklog(game.id));
      deleteAction?.remove();
    } else backlogAction?.remove();
    if (completeAction) {
      const lent = lentCollectionRecordFor(game);
      completeAction.innerHTML = lent
        ? `${collectionAddIcon()}<span class="action-label">${escapeHtml(tt("Get back"))}</span>`
        : game.playing
          ? `${checkIcon()}<span class="action-label">${escapeHtml(tt("Finished"))}</span>`
          : `${playIcon()}<span class="action-label">${escapeHtml(tt("Play"))}</span>`;
      completeAction.classList.toggle("shelf-return-action", Boolean(lent));
      completeAction.addEventListener("click", () => {
        if (lentCollectionRecordFor(game)) void returnLentBacklogGame(game);
        else if (game.playing) completeGame(game.id);
        else startPlaying(game.id);
      });
      if (displaySection === "backlog") {
        completeAction.insertAdjacentHTML("afterend", backlogStreamAction(game));
        card.querySelector(".stream-start-action")?.addEventListener("click", () => startPlaying(game.id, { stream: true }));
      }
    }
    if (trophyAction) {
      trophyAction.hidden = !game.playing;
      trophyAction.classList.toggle("active", Boolean(game.platinum));
    }
    if (game.playing) {
      trophyAction?.classList.add("playing-completed-action");
      if (trophyAction) trophyAction.innerHTML = `${trophyIcon()}<span class="action-label">${escapeHtml(tt("Completed"))}</span>`;
      card.querySelector(".card-actions")?.append(...[completeAction, trophyAction, backlogAction].filter(Boolean));
    }
    trophyAction?.addEventListener("click", () => completeGameWithTrophy(game.id));
  } else {
    backlogAction?.remove();
    completeAction?.remove();
    trophyAction?.remove();
    const providers = priceProvidersForGame(game);
    if (providers.length) {
      prices.style.setProperty("--price-columns", providers.length);
      prices.innerHTML = pricesFor(game);
      priceRefreshAction?.addEventListener("click", () => refreshPricesForGame(game.id));
    } else {
      prices.remove();
      priceRefreshAction?.remove();
    }
    if (boughtAction) {
      const collection = !(game.digital || game.dlc) || state.settings.shelfDigitalGames === true;
      boughtAction.innerHTML = `${collection ? collectionAddIcon() : forwardIcon()}<span class="action-label">${escapeHtml(tt(collection ? "Collection" : "Backlog"))}</span>`;
      boughtAction.title = tt(collection ? "Add to Collection" : "Add to Backlog");
      boughtAction.setAttribute("aria-label", boughtAction.title);
      boughtAction.addEventListener("click", () => moveToBacklog(game.id));
    }
  }
  card.querySelector(".edit-action")?.addEventListener("click", () => openEditor(game.id));
  const trailerToggle = card.querySelector(".trailer-toggle");
  if (trailerUrl) {
    trailerToggle.hidden = false;
    trailerToggle.innerHTML = pauseIcon();
    trailerToggle.title = tt("Pause trailer");
    trailerToggle.setAttribute("aria-label", tt("Pause trailer"));
    trailerToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleCardTrailer(card);
    });
  } else {
    trailerToggle.remove();
  }
  card.querySelector(".cover-button").addEventListener("click", () => openDetail(game.id));
  card.querySelector(".delete-action")?.addEventListener("click", () => deleteGame(game.id));
  card.querySelectorAll(".psn-progress-pill").forEach((node) => {
    node.addEventListener("click", (event) => {
      event.stopPropagation();
      openDetail(game.id);
    });
  });
  card.addEventListener("click", (event) => {
    if (event.target.closest("button, a")) return;
    openDetail(game.id);
  });
  if (game.playing && !neutralReleaseCard) card.querySelector(".card-footer")?.remove();
  return card;
}

function calendarMilestoneCard(game) {
  const card = createGameCardShell(document);
  card.dataset.id = game.id || "";
  card.classList.add("calendar-milestone-card");
  card.draggable = false;
  card.querySelector(".card-trailer")?.remove();
  card.querySelector(".trailer-toggle")?.remove();
  const cover = game.cover || "assets/branding/Icon.png";
  const image = card.querySelector(".cover-button img");
  image.hidden = false;
  image.src = coverDisplayUrl(cover);
  image.alt = `${game.title} cover`;
  image.loading = "lazy";
  image.decoding = "async";
  card.querySelector(".cover-button").disabled = true;
  card.querySelector("h3").textContent = game.title || "";
  card.querySelector(".title-owners").hidden = true;
  card.querySelector(".studio-line").hidden = true;
  card.querySelector(".meta").innerHTML = "";
  const playDates = card.querySelector(".play-dates");
  playDates.innerHTML = game.releaseDate ? `<span class="history-pill history-date-pill"><small>${escapeHtml(tt("Created"))}</small><strong>${escapeHtml(formatShortDate(game.releaseDate) || game.releaseDate)}</strong></span>` : "";
  playDates.hidden = !playDates.innerHTML;
  card.querySelector(".chips").innerHTML = "";
  card.querySelector(".card-trophies").remove();
  const description = card.querySelector(".notes");
  description.textContent = game.description || "";
  description.hidden = !description.textContent;
  card.querySelector(".prices").remove();
  card.querySelector(".card-actions").remove();
  card.querySelector(".edit-action")?.remove();
  return card;
}

function trailerFrame(url) {
  return activityTrailerFrameMarkup(url, escapeHtml);
}

function toggleCardTrailer(card) {
  const trailer = card.querySelector(".card-trailer");
  const button = card.querySelector(".trailer-toggle");
  if (!trailer || !button) return;
  const isPaused = card.classList.toggle("trailer-user-paused");
  if (isPaused) pauseCardTrailer(card);
  else updateFocusedPlayingTrailer();
  button.innerHTML = isPaused ? playIcon() : pauseIcon();
  button.title = isPaused ? tt("Play trailer") : tt("Pause trailer");
  button.setAttribute("aria-label", button.title);
}

function bindPlayingTrailerFocus() {
  state.playingTrailerObserver?.disconnect();
  state.playingTrailerObserver = null;
  state.playingTrailerVisibility.clear();
  state.activeTrailerCard = null;
  const cards = [...el.playingList.querySelectorAll(".game-card.has-trailer")];
  if (!cards.length) return;
  if (!("IntersectionObserver" in window)) {
    cards.forEach((card) => state.playingTrailerVisibility.set(card, visibleRatio(card, el.playingList)));
    updateFocusedPlayingTrailer();
    return;
  }
  state.playingTrailerObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => state.playingTrailerVisibility.set(entry.target, entry.intersectionRatio));
    updateFocusedPlayingTrailer();
  }, {
    root: el.playingList,
    threshold: [0, 0.25, 0.5, 0.7, 0.9, 1],
  });
  cards.forEach((card) => {
    state.playingTrailerVisibility.set(card, 0);
    state.playingTrailerObserver.observe(card);
  });
}

function scheduleFocusedPlayingTrailerUpdate() {
  if (playingTrailerFrame) return;
  playingTrailerFrame = requestAnimationFrame(() => {
    playingTrailerFrame = 0;
    updateFocusedPlayingTrailer();
  });
}

function updateFocusedPlayingTrailer() {
  if (document.hidden || document.body.classList.contains("dialog-open") || !isPlayingCarouselInView()) {
    pauseAllPlayingTrailers();
    return;
  }
  const cards = [...el.playingList.querySelectorAll(".game-card.has-trailer")];
  if (!cards.length) return;
  if (!state.playingTrailerObserver) {
    cards.forEach((card) => state.playingTrailerVisibility.set(card, visibleRatio(card, el.playingList)));
  }
  const focused = cards
    .map((card) => ({ card, ratio: state.playingTrailerVisibility.get(card) || visibleRatio(card, el.playingList) }))
    .filter((entry) => entry.ratio >= 0.58)
    .sort((a, b) => b.ratio - a.ratio)[0]?.card || null;
  cards.forEach((card) => {
    if (card === focused && !card.classList.contains("trailer-user-paused")) playCardTrailer(card);
    else pauseCardTrailer(card);
  });
  state.activeTrailerCard = focused;
}

function isPlayingCarouselInView() {
  if (el.playingSection.hidden) return false;
  const rect = el.playingSection.getBoundingClientRect();
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const visibleHeight = Math.max(0, Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0));
  return visibleHeight >= Math.min(90, rect.height * 0.18);
}

function visibleRatio(card, root) {
  const cardRect = card.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const visibleWidth = Math.max(0, Math.min(cardRect.right, rootRect.right) - Math.max(cardRect.left, rootRect.left));
  return cardRect.width ? Math.min(1, visibleWidth / cardRect.width) : 0;
}

function playCardTrailer(card) {
  const trailer = card.querySelector(".card-trailer");
  if (!trailer?.dataset.src) return;
  card.classList.remove("trailer-paused");
  const iframe = trailer.querySelector("iframe");
  if (iframe) return;
  const video = trailer.querySelector("video");
  if (video) {
    video.play().catch(() => {});
    return;
  }
  trailer.innerHTML = trailerFrame(trailer.dataset.src);
  trailer.querySelector("video")?.play().catch(() => {});
}

function pauseCardTrailer(card) {
  const trailer = card.querySelector(".card-trailer");
  if (!trailer) return;
  card.classList.add("trailer-paused");
  trailer.querySelector("iframe")?.remove();
  const video = trailer.querySelector("video");
  if (video) video.pause();
}

function pauseAllPlayingTrailers() {
  el.playingList.querySelectorAll(".game-card.has-trailer").forEach(pauseCardTrailer);
  state.activeTrailerCard = null;
}

function shouldShowCardTrailer(game) {
  return Boolean(game.playing && game.trailerUrl && window.matchMedia("(min-width: 900px)").matches);
}

const keyArtRequests = new Map();
async function refreshPlayingKeyArt() {
  const games = state.games.filter(game => game.playing && !game.deletedAt && !game.keyArt);
  await Promise.allSettled(games.map(async game => {
    let request = keyArtRequests.get(game.id);
    if (!request) {
      request = lookupFirstResult(game.igdbUrl || game.title);
      keyArtRequests.set(game.id, request);
    }
    const result = await request;
    const live = getGame(game.id);
    if (!result?.keyArt || !live || live.keyArt) return;
    live.keyArt = result.keyArt;
    document.querySelectorAll(`.playing-card[data-id="${CSS.escape(game.id)}"]`).forEach(card => {
      card.classList.add("has-art", "has-key-art");
      card.style.setProperty("--card-art", `url("${cssUrl(result.keyArt)}")`);
    });
    void saveLocalGames(STORAGE_KEY, state.games);
  }));
}

function trailerEmbedUrl(value) {
  return activityTrailerUrl(value);
}

function openDetail(id, options = {}) {
  const game = getGame(id);
  if (!game) return;
  state.detailGameId = game.id;
  pauseAllPlayingTrailers();
  state.detailReturnToHistory = Boolean(options.returnToHistory);
  const owners = ownerTags(game);
  el.detailTitle.textContent = game.title;
  el.detailTitle.className = `${el.detailTitle.className.replace(/\bowner-[\w-]+/g, "").trim()} ${ownerTitleClasses(owners)}`.trim();
  el.detailStudio.innerHTML = `${backlogLentBadge(game)}${visibleOwnerTags(game).map(ownerBadge).join("")}${studioText(game) ? `<span>${escapeHtml(studioText(game))}</span>` : ""}`;
  el.detailStudio.hidden = !el.detailStudio.innerHTML;
  el.detailMeta.innerHTML = metaFor(game, { includePsn: false, includeOwners: false, includeAdded: false }).join("");

  const detailDates = playDatesFor(game, { includePastRelease: true, includePreorder: true, includeAdded: true });
  if (game.playing) detailDates.push(calendarStateForGame(game));
  el.detailDates.innerHTML = detailDates.join("");
  el.detailDates.hidden = !el.detailDates.innerHTML;
  el.detailChips.innerHTML = chipsFor(game).join("");
  el.detailStoreLinks.innerHTML = storeLinksFor(game);
  el.detailDescription.textContent = game.description || "No description yet.";
  renderDetailGuides(game);
  renderDetailRatings(game);
  const priceProviders = priceProvidersForGame(game);
  if (game.section === "backlog" || game.completedAt || game.platinum || !priceProviders.length) {
    el.detailPrices.hidden = true;
    el.detailPrices.innerHTML = "";
  } else {
    el.detailPrices.hidden = false;
    el.detailPrices.style.setProperty("--price-columns", priceProviders.length);
    el.detailPrices.innerHTML = pricesFor(game);
  }
  el.detailCover.hidden = !game.cover;
  el.detailCover.src = game.cover ? coverDisplayUrl(game.cover) : "";
  el.detailCover.alt = game.cover ? `${game.title} cover` : "";
  if (game.cover) upgradeCoverIfFast(el.detailCover, game.cover, "detail");
  renderDetailTrophies(game);
  el.detailDialog.showModal();
  syncScrollLock();
}

async function renderDetailTrophies(game) {
  if (isPcGame(game)) {
    await renderDetailSteamAchievements(game);
    return;
  }
  if (isMicrosoftAchievementGame(game)) {
    await renderDetailXboxAchievements(game);
    return;
  }
  const psn = matchedPsnGame(game);
  const trophyId = psn?.npCommunicationId;
  if (!trophyId) {
    const fallback = latestTrophiesForGame(game, 20);
    if (fallback.length) {
      state.detailGameId = game.id;
      state.detailTrophyProvider = "psn";
      state.detailTrophyRequest = "";
      state.detailTrophiesData = fallback;
      el.detailTrophies.hidden = false;
      if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("TROPHIES");
      renderDetailTrophyList();
      return;
    }
    console.warn("[trophies] no PSN trophy id for game overlay", {
      game: game?.title || "",
      platform: game?.platform || "",
      matchedPsnGame: psn || null,
    });
    state.detailTrophyRequest = "";
    state.detailTrophiesData = [];
    state.detailTrophyProvider = "psn";
    if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("TROPHIES");
    el.detailTrophies.hidden = true;
    el.detailTrophyCount.textContent = "";
    el.detailTrophyPercent.innerHTML = "";
    el.detailTrophyList.innerHTML = "";
    updateDetailTrophyEdges();
    return;
  }

  const cached = state.cardTrophies[trophyId];
  const cachedTrophies = Array.isArray(cached?.allTrophies) && cached.allTrophies.length
    ? cached.allTrophies
    : Array.isArray(cached?.trophies) ? cached.trophies : [];
  if (cached && !cached.loading && cachedTrophies.length) {
    state.detailGameId = game.id;
    state.detailTrophyProvider = "psn";
    state.detailTrophyRequest = "";
    state.detailTrophiesData = cachedTrophies;
    el.detailTrophies.hidden = false;
    if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("TROPHIES");
    renderDetailTrophyList();
    refreshDetailPsnTrophiesInBackground(game, psn, trophyId);
    return;
  }
  const activityTrophies = (state.psnActivity.achievements || [])
    .filter((achievement) => achievement.npCommunicationId === trophyId)
    .sort(compareEarnedTrophies);
  if (activityTrophies.length) {
    state.detailGameId = game.id;
    state.detailTrophyProvider = "psn";
    state.detailTrophyRequest = "";
    state.detailTrophiesData = activityTrophies;
    el.detailTrophies.hidden = false;
    if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("TROPHIES");
    renderDetailTrophyList();
    refreshDetailPsnTrophiesInBackground(game, psn, trophyId);
    return;
  }

  const requestKey = `${game.id}:${trophyId}:${Date.now()}`;
  state.detailGameId = game.id;
  state.detailTrophyProvider = "psn";
  state.detailTrophyRequest = requestKey;
  el.detailTrophies.hidden = false;
  if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("TROPHIES");
  el.detailTrophyCount.textContent = "";
  el.detailTrophyPercent.innerHTML = psnProgressBadge(psn, { includeIcon: false });
  el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">${escapeHtml(tt("Loading earned trophies..."))}</div>`;

  try {
    const params = achievementParams({
      id: trophyId,
      service: psn.npServiceName || "trophy",
      user: state.settings.psnUser || "",
      debug: "1",
      schema: "3",
    });
    const response = await fetch(`/api/trophies?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid trophy API JSON response" }));
    if (state.detailTrophyRequest !== requestKey) return;
    logTrophyLoadIssue("detail", game, psn, response, data);
    state.detailTrophiesData = Array.isArray(data.trophies) ? data.trophies : [];
    state.cardTrophies[trophyId] = {
      loading: false,
      allTrophies: state.detailTrophiesData,
      trophies: state.detailTrophiesData.filter((trophy) => trophy.earned && trophy.earnedAt).sort(compareEarnedTrophies).slice(0, 3),
      earned: state.detailTrophiesData.filter((trophy) => trophy.earned).length,
      total: state.detailTrophiesData.length,
    };
    updateCardTrophyStrips(game.id);
    renderDetailTrophyList();
  } catch (error) {
    if (state.detailTrophyRequest !== requestKey) return;
    logTrophyLoadIssue("detail", game, psn, null, null, error);
    state.detailTrophiesData = [];
    el.detailTrophyCount.textContent = "";
    el.detailTrophyPercent.innerHTML = "";
    el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">Could not load trophies right now.</div>`;
    updateDetailTrophyEdges();
  }
}

async function renderDetailSteamAchievements(game) {
  const appId = steamAppIdFor(game);
  const steamUser = state.settings.steamUser || "";
  if (!appId || (state.steamOwnedAppIds && !state.steamOwnedAppIds.has(appId))) {
    state.detailTrophyRequest = "";
    state.detailTrophiesData = [];
    state.detailTrophyProvider = "steam";
    if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("ACHIEVEMENTS");
    el.detailTrophies.hidden = true;
    el.detailTrophyCount.textContent = "";
    el.detailTrophyPercent.innerHTML = "";
    el.detailTrophyList.innerHTML = "";
    updateDetailTrophyEdges();
    return;
  }

  const requestKey = `${game.id}:steam:${appId}:${Date.now()}`;
  state.detailGameId = game.id;
  state.detailTrophyProvider = "steam";
  const cached = steamAchievementsForGame(game);
  if (cached && !cached.loading && Array.isArray(cached.achievements) && cached.achievements.length) {
    state.detailTrophyRequest = "";
    state.detailTrophiesData = cached.achievements;
    el.detailTrophies.hidden = false;
    if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("ACHIEVEMENTS");
    renderDetailTrophyList();
    refreshDetailSteamAchievementsInBackground(game, appId, steamUser);
    return;
  }
  state.detailTrophyRequest = requestKey;
  el.detailTrophies.hidden = false;
  if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("ACHIEVEMENTS");
  el.detailTrophyCount.textContent = "";
  el.detailTrophyPercent.innerHTML = "";
  el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">${escapeHtml(tt("Loading earned achievements..."))}</div>`;

  try {
    const params = steamAchievementParams(appId, steamUser);
    const response = await fetch(`/api/steam-achievements?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid Steam achievements API JSON response" }));
    if (state.detailTrophyRequest !== requestKey) return;
    logTrophyLoadIssue("steam-detail", game, { npCommunicationId: appId, npServiceName: "steam" }, response, { trophies: data.achievements, ...data });
    state.detailTrophiesData = Array.isArray(data.achievements) ? data.achievements : [];
    state.cardTrophies[steamAchievementCacheKey(game)] = xboxAchievementCache(data, state.detailTrophiesData);
    updateCardAchievementUi(game.id);
    renderDetailTrophyList();
  } catch (error) {
    if (state.detailTrophyRequest !== requestKey) return;
    logTrophyLoadIssue("steam-detail", game, { npCommunicationId: appId, npServiceName: "steam" }, null, null, error);
    state.detailTrophiesData = [];
    el.detailTrophyCount.textContent = "";
    el.detailTrophyPercent.innerHTML = "";
    el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">Could not load achievements right now.</div>`;
    updateDetailTrophyEdges();
  }
}

async function refreshDetailPsnTrophiesInBackground(game, psn, trophyId) {
  try {
    const params = achievementParams({
      id: trophyId,
      service: psn.npServiceName || "trophy",
      user: state.settings.psnUser || "",
      debug: "1",
      schema: "3",
    });
    const response = await fetch(`/api/trophies?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid trophy API JSON response" }));
    logTrophyLoadIssue("detail-background", game, psn, response, data);
    if (!response.ok) return;
    const trophies = Array.isArray(data.trophies) ? data.trophies : [];
    if (!trophies.length) return;
    state.cardTrophies[trophyId] = {
      loading: false,
      allTrophies: trophies,
      trophies: trophies.filter((trophy) => trophy.earned && trophy.earnedAt).sort(compareEarnedTrophies).slice(0, 3),
      earned: trophies.filter((trophy) => trophy.earned).length,
      total: trophies.length,
    };
    updateCardTrophyStrips(game.id);
    if (state.detailGameId === game.id && state.detailTrophyProvider === "psn" && el.detailDialog.open) {
      state.detailTrophiesData = trophies;
      renderDetailTrophyList();
    }
  } catch (error) {
    logTrophyLoadIssue("detail-background", game, psn, null, null, error);
  }
}

async function refreshDetailSteamAchievementsInBackground(game, appId, steamUser) {
  try {
    const params = steamAchievementParams(appId, steamUser);
    const response = await fetch(`/api/steam-achievements?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid Steam achievements API JSON response" }));
    logTrophyLoadIssue("steam-detail-background", game, { npCommunicationId: appId, npServiceName: "steam" }, response, { trophies: data.achievements, ...data });
    if (!response.ok) return;
    const achievements = Array.isArray(data.achievements) ? data.achievements : [];
    if (!achievements.length) return;
    state.cardTrophies[steamAchievementCacheKey(game)] = xboxAchievementCache(data, achievements);
    updateCardAchievementUi(game.id);
    if (state.detailGameId === game.id && state.detailTrophyProvider === "steam" && el.detailDialog.open) {
      state.detailTrophiesData = achievements;
      renderDetailTrophyList();
    }
  } catch (error) {
    logTrophyLoadIssue("steam-detail-background", game, { npCommunicationId: appId, npServiceName: "steam" }, null, null, error);
  }
}

async function renderDetailXboxAchievements(game) {
  const xboxGame = matchedXboxGame(game);
  state.detailGameId = game.id;
  state.detailTrophyProvider = "xbox";
  if (el.detailTrophyTitle) el.detailTrophyTitle.textContent = tt("ACHIEVEMENTS");
  el.detailTrophies.hidden = !xboxGame;
  el.detailTrophyCount.textContent = "";
  el.detailTrophyPercent.innerHTML = "";
  if (!xboxGame?.titleId) {
    state.detailTrophyRequest = "";
    state.detailTrophiesData = [];
    el.detailTrophyList.innerHTML = "";
    updateDetailTrophyEdges();
    return;
  }
  const cacheKey = xboxAchievementCacheKey(xboxGame);
  const cached = state.cardTrophies[cacheKey];
  if (cached && !cached.loading) {
    state.detailTrophyRequest = "";
    state.detailTrophiesData = cached.achievements || [];
    renderDetailTrophyList();
    return;
  }
  const requestKey = `${game.id}:xbox:${xboxGame.titleId}:${Date.now()}`;
  state.detailTrophyRequest = requestKey;
  state.detailTrophiesData = [];
  el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">${escapeHtml(tt("Loading earned achievements..."))}</div>`;
  try {
    const data = await fetchXboxTitleAchievements(xboxGame);
    if (state.detailTrophyRequest !== requestKey) return;
    const achievements = Array.isArray(data.achievements) ? data.achievements : [];
    state.cardTrophies[cacheKey] = xboxAchievementCache(data, achievements, xboxGame);
    state.detailTrophiesData = achievements;
    renderDetailTrophyList();
  } catch (error) {
    if (state.detailTrophyRequest !== requestKey) return;
    console.warn("[trophies] Xbox detail achievements unavailable", { game: game.title, titleId: xboxGame.titleId, error: error.message });
    state.detailTrophiesData = [];
    el.detailTrophyList.innerHTML = `<div class="detail-trophy-empty">Could not load achievements right now.</div>`;
    updateDetailTrophyEdges();
  }
}

function renderDetailTrophyList() {
  el.detailTrophySort.value = state.detailTrophySort;
  el.detailTrophyDirection.innerHTML = sortArrowIcon(state.detailTrophyDirection === "desc");
  el.detailTrophyDirection.title = state.detailTrophyDirection === "asc" ? "Sort ascending" : "Sort descending";
  el.detailTrophyDirection.setAttribute("aria-label", el.detailTrophyDirection.title);
  el.detailTrophyDirection.classList.toggle("desc", state.detailTrophyDirection === "desc");
  const trophies = sortedDetailTrophies();
  const earnedCount = trophies.filter((trophy) => trophy.earned).length;
  const game = getGame(state.detailGameId);
  const psn = game ? matchedPsnGame(game) : null;
  el.detailTrophyCount.textContent = "";
  const progressSource = state.detailTrophyProvider === "steam" || state.detailTrophyProvider === "xbox"
    ? { progress: trophies.length ? Math.round((earnedCount / trophies.length) * 100) : 0, game: "" }
    : psn;
  el.detailTrophyPercent.innerHTML = trophies.length && progressSource
    ? psnProgressBadge(progressSource, { includeIcon: false, label: tt("{earned}/{total} earned", { earned: earnedCount, total: trophies.length }), separator: true })
    : "";
  el.detailTrophyList.innerHTML = trophies.length
    ? trophies.map(detailTrophyCard).join("")
    : `<div class="detail-trophy-empty">No ${state.detailTrophyProvider === "psn" ? "trophies" : "achievements"} found for this game yet.</div>`;
  requestAnimationFrame(updateDetailTrophyEdges);
}

function updateDetailTrophyEdges() {
  const list = el.detailTrophyList;
  const scroller = el.detailTrophyScroller;
  if (!list || !scroller) return;
  const maxScroll = Math.max(0, list.scrollHeight - list.clientHeight - 1);
  const hasOverflow = maxScroll > 2;
  scroller.classList.toggle("detail-trophy-at-start", !hasOverflow || list.scrollTop <= 2);
  scroller.classList.toggle("detail-trophy-at-end", !hasOverflow || list.scrollTop >= maxScroll);
  scroller.classList.toggle("detail-trophy-has-overflow", hasOverflow);
}

function initMobileBrandOverlay() {
  const header = document.querySelector("body > .topbar");
  const dock = el.mobileActionDock;
  if (!header || !dock) return;
  const mobile = window.matchMedia("(max-width: 689px)");
  let lastScroll = Math.max(0, window.scrollY);
  let scheduled = false;
  const setHidden = hidden => {
    header.classList.toggle("is-scroll-hidden", hidden);
    header.inert = hidden;
  };
  const measureDock = () => {
    if (mobile.matches) document.documentElement.style.setProperty("--mobile-control-height", `${dock.getBoundingClientRect().height}px`);
  };
  const update = () => {
    scheduled = false;
    const current = Math.max(0, window.scrollY);
    const delta = current - lastScroll;
    lastScroll = current;
    if (!mobile.matches || current <= 2) {
      setHidden(false);
      return;
    }
    if (document.body.classList.contains("dialog-open") || Math.abs(delta) < 1) return;
    if (current >= 120 && !header.contains(document.activeElement)) setHidden(true);
  };
  window.addEventListener("scroll", () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }, { passive: true });
  mobile.addEventListener("change", () => { lastScroll = Math.max(0, window.scrollY); setHidden(false); measureDock(); });
  new ResizeObserver(measureDock).observe(dock);
  measureDock();
}

function updateScrollTopButton() {
  const dialogOpen = document.body.classList.contains("dialog-open");
  const visible = window.scrollY > 180 && !dialogOpen;
  const showLoggedOutAddAction = !state.canEdit && window.innerWidth > 800 && !dialogOpen;
  const dockVisible = window.innerWidth >= 761 || window.scrollY > 180;
  el.scrollTopButton?.classList.toggle("visible", visible);
  el.floatingEditActions?.classList.toggle("visible", visible || showLoggedOutAddAction);
  el.mobileActionDock?.classList.toggle("visible", dockVisible);
  el.mobileDockUp?.classList.toggle("is-visible", visible);
}

function sortedDetailTrophies() {
  const direction = state.detailTrophyDirection === "asc" ? 1 : -1;
  return [...state.detailTrophiesData].sort((a, b) => {
    if (state.detailTrophySort === "name") {
      return direction * (stringCompare(a.title, b.title) || trophyOrderCompare(a, b));
    }
    if (state.detailTrophySort === "completed") {
      return direction * ((Number(b.earned) - Number(a.earned))
        || String(b.rawEarnedAt || "").localeCompare(String(a.rawEarnedAt || ""))
        || trophyOrderCompare(a, b));
    }
    return direction * trophyOrderCompare(a, b);
  });
}

function trophyOrderCompare(a, b) {
  return Number(a.order ?? a.trophyId ?? 0) - Number(b.order ?? b.trophyId ?? 0);
}

function detailTrophyCard(trophy) {
  const fallbackIcon = trophy.source === "steam"
    ? platformLogo("Steam")
    : trophy.source === "xbox" ? platformLogo("Xbox") : platformLogo("PS5");
  return `
    <article class="detail-trophy-card trophy-${escapeHtml(state.detailTrophyProvider === "steam" ? "steam" : trophyTone(trophy.type))} ${trophy.earned ? "earned" : "missing"}">
      <img src="${escapeHtml(trophy.icon || fallbackIcon)}" alt="">
      <div>
        <strong>${escapeHtml(trophy.title || "Trophy")}</strong>
        <span>${escapeHtml([trophy.earned ? trophy.earnedAt || tt("Earned") : tt("Missing"), tt(trophy.rarity || "")].filter(Boolean).join(" · "))}</span>
        ${trophy.description ? `<p>${escapeHtml(trophy.description)}</p>` : ""}
      </div>
    </article>
  `;
}

function sectionRank(section) {
  return { backlog: 0, upcoming: 1, wanted: 2 }[section] ?? 3;
}

function metaFor(game, options = {}) {
  const values = [];
  if (game.platform) values.push(platformBadge(game.platform, null, { title: game.title }));
  values.push(mediaFormatBadge(game));
  if (game.dlc) values.push(dlcBadge(game));
  values.push(entitlementBadge(game));
  if (options.includeAdded !== false && !game.playing && game.section !== "backlog") values.push(gamelistAddedBadge(game));
  if (game.emulator) values.push(`<span class="emulator-pill">Emulator</span>`);
  if (game.coop) values.push(coopBadge());
  if (game.multiplayer && !game.coop) values.push(multiplayerBadge());
  if (game.lengthHours && !game.playing && !game.completedAt) values.push(timeBadge(game.lengthHours, hltbUrlFor(game)));
  if (game.stream) values.push(streamBadge());
  gameStatuses(game).forEach((status) => values.push(statusBadge(status)));
  const progress = achievementProgressForGame(game);
  if (options.includePsn !== false && progress) values.push(psnProgressBadge(progress));
  if (game.replayCount) values.push(replayBadge(game.replayCount));
  return values;
}

function releaseStatusPill(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(Released|Releases)\s+(.+)$/i);
  if (!match) return `<span class="release-pill">${escapeHtml(text)}</span>`;
  const label = match[1].toLowerCase() === "released" ? tt("Released") : tt("Releases");
  const date = formatShortDate(match[2]) || match[2];
  return `<span class="release-pill history-date-pill"><small class="release-date-label"><span>${label}</span>${calendarMiniIcon()}</small><strong>${escapeHtml(date)}</strong></span>`;
}

function trophySearchTitle(game) {
  return String(game?.trophyName || game?.title || "").trim();
}

function matchedPsnGame(game) {
  if (!isPlayStationGame(game)) return null;
  const manual = manualPsnTitleForGame(game);
  if (manual) return manual;
  const matchTitle = trophySearchTitle(game);
  let bestMatch = null;
  let bestScore = 0;
  (state.psnActivity.games || []).forEach((psnGame) => {
    const titleScore = psnTitleMatchScore(matchTitle, psnGame.title);
    if (!titleScore) return;
    const platformScore = psnPlatformMatchScore(game.platform, psnGame.rarity || psnGame.platform || "");
    if (platformScore === null) return;
    const score = titleScore + platformScore;
    if (score > bestScore) {
      bestMatch = psnGame;
      bestScore = score;
    }
  });
  return bestScore >= 75 ? bestMatch : null;
}

function manualPsnTitleForGame(game) {
  const local = titleMatchParts(trophySearchTitle(game));
  const platform = canonicalPlatform(game?.platform);
  const override = MANUAL_PSN_TITLE_OVERRIDES.find((entry) => {
    if (entry.platforms?.length && !entry.platforms.includes(platform)) return false;
    const values = uniqueTitleValues([...local.tokens, ...local.compacts]);
    const haystack = values.join(" ");
    const hasMatch = entry.match.every((term) => manualTitleTermMatches(values, haystack, term));
    const hasExcluded = (entry.exclude || []).some((term) => manualTitleTermMatches(values, haystack, term));
    return hasMatch && !hasExcluded;
  });
  if (!override) return null;
  const found = (state.psnActivity.games || []).find((psnGame) => (override.ids || []).includes(psnGame.npCommunicationId));
  if (found) return found;
  return override.fallback && override.ids?.length
    ? { ...override.fallback, npCommunicationId: override.ids[0] }
    : null;
}

function manualTitleTermMatches(values, haystack, term) {
  const compact = normalizeTitleCompact(term);
  if (values.includes(compact)) return true;
  return compact.length >= 3 && haystack.includes(compact);
}

function achievementProgressForGame(game) {
  if (game?.emulator) return null;
  if (isPcGame(game)) return steamProgressForGame(game);
  if (isMicrosoftAchievementGame(game)) return xboxProgressForGame(game);
  return matchedPsnGame(game);
}

function matchedXboxGame(game) {
  if (!isMicrosoftAchievementGame(game)) return null;
  const matchTitle = trophySearchTitle(game);
  let bestMatch = null;
  let bestScore = 0;
  (state.xboxActivity.games || []).forEach((xboxGame) => {
    const titleScore = psnTitleMatchScore(matchTitle, xboxGame.title);
    const platformScore = xboxPlatformMatchScore(game.platform, xboxGame.platform);
    if (!titleScore || platformScore === null) return;
    const score = titleScore + platformScore;
    if (score > bestScore) {
      bestMatch = xboxGame;
      bestScore = score;
    }
  });
  return bestScore >= 75 ? bestMatch : null;
}

function xboxPlatformMatchScore(localPlatform, remotePlatform) {
  const local = canonicalPlatform(localPlatform);
  const remote = canonicalPlatform(remotePlatform);
  if (local === remote) return 18;
  const xboxConsoles = ["X360", "XOne", "Xbox Series"];
  if (xboxConsoles.includes(local) && xboxConsoles.includes(remote)) return 8;
  const modernXbox = ["Xbox PC", "XOne", "Xbox Series"];
  if (modernXbox.includes(local) && modernXbox.includes(remote)) return 8;
  return null;
}

function xboxProgressForGame(game) {
  const match = matchedXboxGame(game);
  if (!match) return null;
  const cacheKey = xboxAchievementCacheKey(match);
  const cached = cacheKey ? state.cardTrophies[cacheKey] : null;
  if (!cached && (game.playing || game.completedAt)) loadCardXboxAchievements(game, match);
  const earned = Number(cached?.earned ?? match.earned ?? 0);
  const total = Number(cached?.total ?? match.total ?? 0);
  if (!total) return null;
  const cachedProgress = clampedProgress(cached?.progress);
  const summaryProgress = clampedProgress(match.progress);
  const earnedProgress = Math.round((earned / Math.max(total, 1)) * 100);
  const progress = cachedProgress ?? summaryProgress ?? earnedProgress;
  return {
    title: match.title || game.title,
    game: `${progress}%`,
    progress,
    label: xboxProgressLabel(earned, total, progress),
    provider: "xbox",
  };
}

function clampedProgress(value) {
  const progress = Number(value);
  return Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.round(progress))) : null;
}

function xboxProgressLabel(earned, total, progress) {
  const inferredEarned = !earned && progress > 0 && progress < 100 && total
    ? Math.round((progress / 100) * total)
    : earned;
  return tt("{earned}/{total} earned", { earned: inferredEarned, total });
}

function xboxAchievementCacheKey(xboxGame) {
  return xboxGame?.titleId ? `xbox:${xboxGame.titleId}` : "";
}

async function fetchXboxTitleAchievements(xboxGame) {
  const params = achievementParams({ titleId: xboxGame.titleId });
  if (state.settings.microsoftUser) params.set("user", state.settings.microsoftUser);
  const response = await fetch(`/api/xbox-achievements?${params}`);
  const data = await response.json().catch(() => ({ error: "Invalid Xbox achievements response" }));
  if (!response.ok || data.authError || data.error) throw new Error(data.error || `Xbox achievements failed (${response.status})`);
  return data;
}

function xboxAchievementCache(data, achievements, summary = null) {
  const detailEarned = Number.isFinite(Number(data.earnedCount))
    ? Number(data.earnedCount)
    : achievements.filter((achievement) => achievement.earned).length;
  const detailTotal = Number.isFinite(Number(data.count)) ? Number(data.count) : achievements.length;
  const summaryEarned = Number(summary?.earned || 0);
  const summaryTotal = Number(summary?.total || 0);
  const earned = Math.max(detailEarned, summaryEarned);
  const total = Math.max(detailTotal, summaryTotal);
  const progressValues = [
    clampedProgress(data.progress),
    clampedProgress(summary?.progress),
    total ? clampedProgress((earned / total) * 100) : null,
  ].filter((value) => value !== null);
  const progress = progressValues.length ? Math.max(...progressValues) : 0;
  return { loading: false, achievements, trophies: achievements, earned, total, progress };
}

function steamAchievementCacheKey(game) {
  const appId = steamAppIdFor(game);
  return appId ? `steam:${appId}` : "";
}

function steamAchievementsForGame(game) {
  const cacheKey = steamAchievementCacheKey(game);
  return cacheKey ? state.cardTrophies[cacheKey] : null;
}

function steamGameIsOwned(game) {
  const appId = steamAppIdFor(game);
  return Boolean(appId && state.steamOwnedAppIds?.has(appId));
}

function steamProgressForGame(game) {
  if (!isPcGame(game)) return null;
  const appId = steamAppIdFor(game);
  if (!appId) return null;
  const cached = steamAchievementsForGame(game);
  if (!cached && !steamGameIsOwned(game)) return null;
  if (!cached) loadCardSteamAchievements(game);
  if (!cached?.achievements?.length) return null;
  const total = cached.total ?? cached.achievements.length;
  const earned = cached.earned ?? cached.achievements.filter((achievement) => achievement.earned).length;
  return {
    title: trophySearchTitle(game),
    game: `${Math.round((earned / Math.max(total, 1)) * 100)}%`,
    progress: Math.round((earned / Math.max(total, 1)) * 100),
    label: tt("{earned}/{total} earned", { earned, total }),
    provider: "steam",
  };
}

function latestTrophiesForGame(game, limit = 3) {
  if (!isPlayStationGame(game)) return [];
  const psn = matchedPsnGame(game);
  const matchTitle = trophySearchTitle(game);
  const trophyId = psn?.npCommunicationId || "";
  if (trophyId) {
    const exact = (state.psnActivity.achievements || [])
      .filter((achievement) => achievement.npCommunicationId === trophyId)
      .sort(compareEarnedTrophies)
      .slice(0, limit);
    if (exact.length) return exact;
  }
  return (state.psnActivity.achievements || [])
    .filter((achievement) => {
      const titleScore = psnTitleMatchScore(matchTitle, achievement.game || achievement.title || "");
      if (!titleScore) return false;
      const platformScore = psnPlatformMatchScore(game.platform, achievement.platform || achievement.rarity || "");
      return platformScore !== null;
    })
    .sort(compareEarnedTrophies)
    .slice(0, limit);
}

function isPlayStationGame(game) {
  return isPlayStationPlatform(game?.platform);
}

function isPlayStationPlatform(platform) {
  return ["PS1", "PS2", "PS3", "PS4", "PS5", "PSP", "PSVita"].includes(canonicalPlatform(platform));
}

function isPcGame(game) {
  return canonicalPlatform(game?.platform) === "Steam";
}

function isMicrosoftAchievementGame(game) {
  return ["Xbox PC", "Xbox Series", "X360", "XOne"].includes(canonicalPlatform(game?.platform));
}

function isNintendoPlayActivityGame(game) {
  return ["Switch", "Switch 2"].includes(canonicalPlatform(game?.platform));
}

function isXboxStoreGame(game) {
  return ["Xbox PC", "Xbox Series", "X360", "XOne"].includes(canonicalPlatform(game?.platform));
}

function psnTitleMatchScore(localTitle, psnTitle) {
  const local = titleMatchParts(localTitle);
  const psn = titleMatchParts(psnTitle);
  if (!local.compact || !psn.compact) return 0;
  if (local.compact === psn.compact) return 100;
  if (local.phrase === psn.phrase) return 100;
  if (local.compacts.some((compact) => psn.acronyms.includes(compact))
    || psn.compacts.some((compact) => local.acronyms.includes(compact))) return 96;
  if (sameTitleTokens(local.tokens, psn.tokens)) return 92;
  if (local.tokens.length >= 2 && containsAllTitleTokens(psn.tokens, local.tokens) && psnExtraTitleTokens(local.tokens, psn.tokens).length === 0) return 82;
  if (psn.tokens.length >= 2 && containsAllTitleTokens(local.tokens, psn.tokens) && psnExtraTitleTokens(psn.tokens, local.tokens).length === 0) return 80;
  return 0;
}

function psnPlatformMatchScore(localPlatform, psnPlatform) {
  const local = canonicalPlatform(localPlatform);
  const psn = String(psnPlatform || "").toUpperCase();
  if (!["PS3", "PS4", "PS5"].includes(local)) return 0;
  if (!/\bPS[345]\b/.test(psn)) return 0;
  if (psn.includes(local)) return 18;
  return null;
}

function titleMatchParts(value) {
  const rawPhrase = normalizeTitleRawPhrase(value);
  const phrase = normalizeTitlePhrase(rawPhrase);
  const rawTokens = rawPhrase ? rawPhrase.split(" ").filter(Boolean) : [];
  const tokens = phrase ? phrase.split(" ").filter(Boolean) : [];
  const compact = tokens.join("");
  const rawCompact = rawTokens.join("");
  const acronym = tokens.map((token) => token[0]).join("");
  const rawAcronym = rawTokens.map((token) => token[0]).join("");
  return {
    phrase,
    tokens,
    compact,
    compacts: uniqueTitleValues([compact, rawCompact, mortalKombatCompactAlias(rawCompact)]),
    acronym,
    acronyms: uniqueTitleValues([acronym, rawAcronym]),
  };
}

function normalizeTitleRawPhrase(value) {
  return String(value || "")
    .replace(/([a-zA-Z0-9])[''’‘ʼ`´]\s*s\b/g, "$1s")
    .replace(/([a-zA-Z0-9])[''’‘ʼ`´](?=[a-zA-Z0-9])/g, "$1")
    .replace(/[™®©℠]/g, " ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(?:tm|sm|registered|copyright)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeTitlePhrase(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\btrophies\b/g, " ")
    .replace(/\bXII\b/gi, "12")
    .replace(/\bXI\b/gi, "11")
    .replace(/\bIX\b/gi, "9")
    .replace(/\bVIII\b/gi, "8")
    .replace(/\bVII\b/gi, "7")
    .replace(/\bVI\b/gi, "6")
    .replace(/\bIV\b/gi, "4")
    .replace(/\bIII\b/gi, "3")
    .replace(/\bII\b/gi, "2")
    .replace(/\bX\b/gi, "10")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function mortalKombatCompactAlias(value) {
  if (value === "mkx") return "mk10";
  if (value === "mortalkombatx") return "mortalkombat10";
  return "";
}

function normalizeTitleCompact(value) {
  return normalizeTitlePhrase(normalizeTitleRawPhrase(value)).replace(/\s+/g, "");
}

function uniqueTitleValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function sameTitleTokens(a, b) {
  return a.length === b.length && a.every((token, index) => token === b[index]);
}

function containsAllTitleTokens(haystack, needles) {
  return needles.every((token) => haystack.includes(token));
}

function psnExtraTitleTokens(localTokens, psnTokens) {
  const allowedExtras = new Set(["ps3", "ps4", "ps5", "xbox", "x360", "360", "series", "pc", "version", "edition", "trophies", "achievements", "remastered", "remaster", "complete", "ultimate", "definitive", "premium", "xl"]);
  return psnTokens.filter((token) => !localTokens.includes(token) && !allowedExtras.has(token));
}

function compareEarnedTrophies(a, b) {
  return earnedTrophyTime(b) - earnedTrophyTime(a)
    || String(b.rawEarnedAt || b.earnedAt || "").localeCompare(String(a.rawEarnedAt || a.earnedAt || ""))
    || stringCompare(a.title, b.title);
}

function earnedTrophyTime(trophy) {
  const value = trophy?.rawEarnedAt || trophy?.earnedAt || "";
  const time = Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

function cardTrophiesFor(game) {
  if (!activityAllowsPsnCardTrophies(game.platform)) return "";
  if (isPcGame(game)) return cardSteamAchievementsFor(game);
  if (isMicrosoftAchievementGame(game)) return cardXboxAchievementsFor(game);
  const psn = matchedPsnGame(game);
  const cacheKey = psn?.npCommunicationId || "";
  const cached = cacheKey ? state.cardTrophies[cacheKey] : null;
  if (psn && !cached) loadCardTrophies(game, psn);
  const guideLinks = guideLinksFor(game);
  const guideRow = state.canEdit && guideLinks.length ? `<div class="guide-links card-guide-row">${guideLinks.join("")}</div>` : "";
  const trophies = cached?.trophies?.length ? cached.trophies : latestTrophiesForGame(game, 3);
  if (!trophies.length && cached?.loading) {
    return `${guideRow}<div class="card-trophy-head">${trophyIcon()}<span>Loading trophies...</span></div>`;
  }
  if (!trophies.length) return guideRow;
  return `
    ${guideRow}
    <div class="card-trophy-head">${trophyIcon()}<span>${escapeHtml(tt("TROPHIES"))}</span>${psn ? psnProgressBadge(psn, { includeIcon: false, className: "card-trophy-progress" }) : ""}</div>
    <div class="card-trophy-list">
      ${trophies.map((trophy) => `
        <a class="card-trophy trophy-${escapeHtml(trophyTone(trophy.type || trophy.rarity))}" href="${escapeHtml(trophy.url || state.psnActivity.sourceUrl || "#")}" target="_blank" rel="noreferrer" title="${escapeHtml([trophy.title, trophy.earnedAt].filter(Boolean).join(" · "))}">
          <img src="${escapeHtml(trophy.icon || platformLogo("PS5"))}" alt="">
          <span>${escapeHtml(trophy.title || "Trophy")}</span>
          ${cardTrophyMeta(trophy)}
        </a>
      `).join("")}
    </div>
  `;
}

function cardSteamAchievementsFor(game) {
  const cacheKey = steamAchievementCacheKey(game);
  const cached = cacheKey ? state.cardTrophies[cacheKey] : null;
  if (cacheKey && !cached && steamGameIsOwned(game)) loadCardSteamAchievements(game);
  const guideLinks = guideLinksFor(game);
  const guideRow = state.canEdit && guideLinks.length ? `<div class="guide-links card-guide-row">${guideLinks.join("")}</div>` : "";
  if (cached?.loading) {
    return `${guideRow}<div class="card-trophy-head card-achievement-head">${trophyIcon()}<span>Loading achievements...</span></div>`;
  }
  const achievements = (cached?.achievements || [])
    .filter((achievement) => achievement.earned && achievement.earnedAt)
    .sort(compareEarnedTrophies)
    .slice(0, 3);
  const progress = steamProgressForGame(game);
  if (!achievements.length) {
    const heading = progress ? `<div class="card-trophy-head card-achievement-head">${trophyIcon()}<span>${escapeHtml(tt("ACHIEVEMENTS"))}</span>${psnProgressBadge(progress, { includeIcon: false, className: "card-trophy-progress" })}</div>` : "";
    return `${guideRow}${heading}`;
  }
  return `
    ${guideRow}
    <div class="card-trophy-head card-achievement-head">${trophyIcon()}<span>${escapeHtml(tt("ACHIEVEMENTS"))}</span>${progress ? psnProgressBadge(progress, { includeIcon: false, className: "card-trophy-progress" }) : ""}</div>
    <div class="card-trophy-list">
      ${achievements.map((achievement) => `
        <a class="card-trophy trophy-steam" href="${escapeHtml(game.storeLinks?.steam || hltbUrlFor(game) || "#")}" target="_blank" rel="noreferrer" title="${escapeHtml([achievement.title, achievement.earnedAt].filter(Boolean).join(" · "))}">
          <img src="${escapeHtml(achievement.icon || platformLogo("Steam"))}" alt="">
          <span>${escapeHtml(achievement.title || "Achievement")}</span>
          ${cardTrophyMeta(achievement)}
        </a>
      `).join("")}
    </div>
  `;
}

function cardXboxAchievementsFor(game) {
  const xboxGame = matchedXboxGame(game);
  const guideLinks = guideLinksFor(game);
  const guideRow = state.canEdit && guideLinks.length ? `<div class="guide-links card-guide-row">${guideLinks.join("")}</div>` : "";
  if (!xboxGame) return guideRow;
  const cacheKey = xboxAchievementCacheKey(xboxGame);
  const cached = cacheKey ? state.cardTrophies[cacheKey] : null;
  if (cacheKey && !cached) loadCardXboxAchievements(game, xboxGame);
  const achievements = (cached?.achievements || xboxGame.achievements || [])
    .filter((achievement) => achievement.earned && achievement.earnedAt)
    .sort(compareEarnedTrophies)
    .slice(0, 3);
  const progress = xboxProgressForGame(game);
  const heading = progress
    ? `<div class="card-trophy-head card-achievement-head">${trophyIcon()}<span>${escapeHtml(tt("ACHIEVEMENTS"))}</span>${psnProgressBadge(progress, { includeIcon: false, className: "card-trophy-progress" })}</div>`
    : "";
  if (!achievements.length) return `${guideRow}${heading}`;
  return `
    ${guideRow}
    ${heading}
    <div class="card-trophy-list">
      ${achievements.map((achievement) => `
        <a class="card-trophy trophy-${escapeHtml(trophyTone(achievement.type || achievement.rarity))}" href="${escapeHtml(state.xboxActivity.sourceUrl || "https://www.xbox.com/")}" target="_blank" rel="noreferrer" title="${escapeHtml([achievement.title, achievement.earnedAt].filter(Boolean).join(" · "))}">
          <img src="${escapeHtml(achievement.icon || platformLogo("Xbox"))}" alt="">
          <span>${escapeHtml(achievement.title || "Achievement")}</span>
          ${cardTrophyMeta(achievement)}
        </a>
      `).join("")}
    </div>
  `;
}

async function loadCardXboxAchievements(game, xboxGame) {
  const cacheKey = xboxAchievementCacheKey(xboxGame);
  if (!cacheKey || state.cardTrophies[cacheKey]) return;
  state.cardTrophies[cacheKey] = { loading: true, achievements: [], trophies: [] };
  try {
    const data = await fetchXboxTitleAchievements(xboxGame);
    const achievements = Array.isArray(data.achievements) ? data.achievements : [];
    state.cardTrophies[cacheKey] = xboxAchievementCache(data, achievements, xboxGame);
  } catch (error) {
    console.warn("[trophies] Xbox card achievements unavailable", { game: game.title, titleId: xboxGame.titleId, error: error.message });
    state.cardTrophies[cacheKey] = xboxAchievementCache({}, [], xboxGame);
  }
  updateCardAchievementUi(game.id);
}

function cardTrophyMeta(trophy) {
  const meta = [tt(trophy.rarity || trophy.type || ""), trophy.earnedAt].filter(Boolean).join(" · ");
  return meta ? `<small class="card-trophy-meta">${escapeHtml(meta)}</small>` : "";
}

async function loadCardTrophies(game, psn) {
  const cacheKey = psn?.npCommunicationId;
  if (!cacheKey || state.cardTrophies[cacheKey]) return;
  state.cardTrophies[cacheKey] = { loading: true, trophies: [] };
  try {
    const params = achievementParams({
      id: cacheKey,
      service: psn.npServiceName || "trophy",
      user: state.settings.psnUser || "",
      debug: "1",
    });
    const response = await fetch(`/api/trophies?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid trophy API JSON response" }));
    logTrophyLoadIssue("card", game, psn, response, data);
    if (!response.ok) throw new Error(`Card trophies failed (${response.status})`);
    const allTrophies = Array.isArray(data.trophies) ? data.trophies : [];
    const trophies = allTrophies
      .filter((trophy) => trophy.earned && trophy.earnedAt)
      .sort(compareEarnedTrophies)
      .slice(0, 3);
    state.cardTrophies[cacheKey] = { loading: false, allTrophies, trophies, earned: allTrophies.filter((trophy) => trophy.earned).length, total: allTrophies.length };
  } catch (error) {
    logTrophyLoadIssue("card", game, psn, null, null, error);
    state.cardTrophies[cacheKey] = { loading: false, trophies: [] };
  }
  updateCardTrophyStrips(game.id);
}

async function loadCardSteamAchievements(game) {
  const cacheKey = steamAchievementCacheKey(game);
  const appId = steamAppIdFor(game);
  const steamUser = state.settings.steamUser || "";
  if (!cacheKey || !appId || state.cardTrophies[cacheKey] || !steamGameIsOwned(game)) return;
  state.cardTrophies[cacheKey] = { loading: true, achievements: [], trophies: [] };
  try {
    const params = steamAchievementParams(appId, steamUser);
    const response = await fetch(`/api/steam-achievements?${params}`);
    const data = await response.json().catch(() => ({ error: "Invalid Steam achievements API JSON response" }));
    logTrophyLoadIssue("steam-card", game, { npCommunicationId: appId, npServiceName: "steam" }, response, { trophies: data.achievements, ...data });
    if (!response.ok) throw new Error(`Steam card achievements failed (${response.status})`);
    const achievements = Array.isArray(data.achievements) ? data.achievements : [];
    const earned = Number.isFinite(Number(data.earnedCount))
      ? Number(data.earnedCount)
      : achievements.filter((achievement) => achievement.earned).length;
    const total = Number.isFinite(Number(data.count)) ? Number(data.count) : achievements.length;
    state.cardTrophies[cacheKey] = { loading: false, achievements, trophies: achievements, earned, total };
  } catch (error) {
    logTrophyLoadIssue("steam-card", game, { npCommunicationId: appId, npServiceName: "steam" }, null, null, error);
    state.cardTrophies[cacheKey] = { loading: false, achievements: [], trophies: [], earned: 0, total: 0 };
  }
  updateCardAchievementUi(game.id);
}

function logTrophyLoadIssue(scope, game, psn, response, data, error = null) {
  const trophyCount = Array.isArray(data?.trophies) ? data.trophies.length : 0;
  const hasIssue = error
    || !response?.ok
    || data?.needsSetup
    || data?.authError
    || data?.error
    || !Array.isArray(data?.trophies);
  if (!hasIssue) return;
  console.warn("[trophies] load issue", {
    scope,
    game: game?.title || "",
    trophyId: psn?.npCommunicationId || "",
    service: psn?.npServiceName || "trophy",
    status: response?.status || 0,
    ok: Boolean(response?.ok),
    trophyCount,
    needsSetup: Boolean(data?.needsSetup),
    authError: Boolean(data?.authError),
    error: error?.message || data?.error || "",
    debug: data?.debug || "",
    data,
  });
}

function updateCardTrophyStrips(gameId) {
  const game = getGame(gameId);
  if (!game) return;
  document.querySelectorAll(`.game-card[data-id="${CSS.escape(gameId)}"] .card-trophies`).forEach((node) => {
    node.innerHTML = game.playing ? cardTrophiesFor(game) : "";
    node.hidden = !node.innerHTML;
    syncPlayingCardTrophyLayout(node.closest(".game-card"), node, game);
  });
  if (game.playing) schedulePlayingCardHeightSync();
}

function updateCardAchievementUi(gameId) {
  const game = getGame(gameId);
  if (!game) return;
  document.querySelectorAll(`.game-card[data-id="${CSS.escape(gameId)}"]`).forEach((card) => {
    const meta = card.querySelector(".meta");
    if (meta) {
      meta.innerHTML = metaFor(game, { includePsn: !game.playing }).join("");
      if (game.playing && card.classList.contains("playing-card")) {
        const playDates = card.querySelector(".play-dates");
        playDates.innerHTML = playDatesFor(game, { includePreorder: true }).join("");
        syncPlayingCardDatePills(card);
      }
    }
    const trophyStrip = card.querySelector(".card-trophies");
    if (trophyStrip) {
      trophyStrip.innerHTML = game.playing ? cardTrophiesFor(game) : "";
      trophyStrip.hidden = !trophyStrip.innerHTML;
      syncPlayingCardTrophyLayout(card, trophyStrip, game);
    }
  });
  document.querySelectorAll(`.completed-row[data-id="${CSS.escape(gameId)}"] .completed-platform, .history-row[data-id="${CSS.escape(gameId)}"] .completed-platform`).forEach((node) => {
    node.innerHTML = completedBadges(game);
  });
  renderPlayingFinished();
  if (game.playing) schedulePlayingCardHeightSync();
}

function syncPlayingCardTrophyLayout(card, trophyStrip, game) {
  if (!card || !trophyStrip || !game.playing) return;
  const main = card.querySelector(".game-main");
  [...(main?.children || [])].forEach((child) => {
    if (child.classList.contains("card-guide-row")) child.remove();
  });
  const guideRow = trophyStrip.querySelector(".card-guide-row");
  const playDates = card.querySelector(".play-dates");
  if (guideRow && playDates) playDates.insertAdjacentElement("afterend", guideRow);
  trophyStrip.hidden = !trophyStrip.querySelector(".card-trophy-head, .card-trophy-list");
}

function syncPlayingCardDatePills(card) {
  const meta = card?.querySelector(".meta");
  const playDates = card?.querySelector(".play-dates");
  if (!meta || !playDates) return;
  while (playDates.firstElementChild) meta.append(playDates.firstElementChild);
  playDates.hidden = true;
}

function normalizeTitleForMatch(value) {
  return normalizeTag(String(value || "")
    .replace(/\bVIII\b/gi, "8")
    .replace(/\bVII\b/gi, "7")
    .replace(/\bVI\b/gi, "6")
    .replace(/\bIV\b/gi, "4")
    .replace(/\bIX\b/gi, "9")
    .replace(/\bIII\b/gi, "3")
    .replace(/\bII\b/gi, "2"));
}

function psnProgressBadge(game, options = {}) {
  const progress = options.progress != null ? achievementProgressPercent({ progress: options.progress }) : achievementProgressPercent(game);
  const label = options.label ?? "";
  const className = ["psn-progress-pill", options.className || ""].filter(Boolean).join(" ");
  return `
    <span class="${escapeHtml(className)}" title="${escapeHtml([game.title, game.game].filter(Boolean).join(" · "))}">
      ${options.includeIcon === false ? "" : trophyIcon()}
      <em style="--progress:${progress}%"></em>
      <strong>${progress}%</strong>
      ${label ? `<span>${options.separator ? "<b>·</b>" : ""}${escapeHtml(label)}</span>` : ""}
    </span>
  `;
}

function completedBadges(game, options = {}) {
  const progress = achievementProgressForGame(game);
  return [
    game.platform ? platformBadge(game.platform, null, { title: game.title }) : "",
    mediaFormatBadge(game),
    game.coop ? coopBadge() : "",
    game.multiplayer && !game.coop ? multiplayerBadge() : "",
    game.dlc ? dlcBadge(game) : "",
    entitlementBadge(game),
    game.emulator ? `<span class="emulator-pill">${escapeHtml(tt("Emulator"))}</span>` : "",
    game.stream ? streamBadge() : "",
    game.replayCount ? replayBadge(game.replayCount) : "",
    options.includePsn === false ? "" : (progress ? psnProgressBadge(progress) : ""),
    options.includeRating === false ? "" : ratingScoreBadge(game),
  ].filter(Boolean).join("");
}

function completedRatingBreakdownMarkup(game) {
  const ratings = normalizeGameRatings(game?.ratings);
  const rows = GAME_RATING_CATEGORIES
    .map(([key, label]) => [key, label, ratings[key] || 0])
    .filter(([, , value]) => value > 0);
  if (!rows.length) return "";
  return `<div class="completed-rating-breakdown" aria-label="${escapeHtml(tt("Rating breakdown"))}">${rows.map(([key, label, value]) => `
    <span class="completed-rating-item" data-rating-key="${escapeHtml(key)}">
      <span class="completed-rating-label">${escapeHtml(tt(label))}</span>
      <span class="completed-rating-stars${value === 5 ? " is-perfect" : ""}" data-rating-value="${value}" style="${ratingStarFillStyle(value)}" aria-label="${escapeHtml(`${tt(label)}: ${value}/5`)}">
        <span class="star-display" aria-hidden="true">${ratingStarsMarkup()}</span>
      </span>
    </span>
  `).join("")}</div>`;
}

function playDatesFor(game, options = {}) {
  const values = [];
  const formatDate = game.completedAt ? formatLongDate : formatShortDate;
  const release = options.includeRelease === false ? "" : releaseStatus(game, { includePast: options.includePastRelease });
  if (release) values.push(releaseStatusPill(release));
  if (options.includePreorder && game.preorderStore) values.push(preorderChip(game.preorderStore));
  else if (options.includePreorder && game.preferredStore) values.push(preferredPreorderChip(game.preferredStore));
  if (options.includeAdded) values.push(gamelistAddedBadge(game));
  if (game.startedAt) values.push(`<span class="history-pill history-date-pill started-date-pill"><small>${escapeHtml(tt("Started"))}</small><strong>${escapeHtml(formatDate(game.startedAt))}</strong></span>`);
  const livePlaytime = game.playing ? Number(state.cardPlaytime[game.id]) : 0;
  if (livePlaytime > 0) values.push(livePlaytimePill(game, livePlaytime));
  if (game.completedAt) values.push(`<span class="history-pill history-date-pill"><small>${escapeHtml(tt("Finished"))}</small><strong>${escapeHtml(formatDate(game.completedAt))}</strong></span>`);
  if (options.includeCalendarState) values.push(calendarStateForGame(game));
  const finishTime = finishHoursText(game);
  if (finishTime) values.push(playTimeHistoryPill(finishTime, finishHoursValue(game.finishHours)));
  return values;
}

async function refreshPlayingCardPlaytime() {
  if (document.hidden) return;
  const playingGames = state.games.filter((game) => game.playing && !game.deletedAt);
  await Promise.all(playingGames.map(async (game) => {
    const hours = await linkedPlatformPlaytimeHours(game);
    if (hours == null || !Number.isFinite(hours) || hours <= 0) return;
    state.cardPlaytime[game.id] = Math.ceil(hours);
    document.querySelectorAll(`.game-card[data-id="${CSS.escape(game.id)}"]`).forEach((card) => {
      const dates = card.classList.contains("playing-card") ? card.querySelector(".meta") : card.querySelector(".play-dates");
      if (!dates) return;
      const value = state.cardPlaytime[game.id];
      let pill = dates.querySelector(".live-playtime-pill");
      if (!pill) {
        dates.insertAdjacentHTML("beforeend", livePlaytimePill(game, value));
        pill = dates.querySelector(".live-playtime-pill");
      }
      pill.style.cssText = livePlaytimePillStyle(game, value);
      pill.querySelector("strong").textContent = `${value} ${value === 1 ? "HR" : "HRS"}`;
      pill.querySelector(".live-playtime-expanded").innerHTML = livePlaytimeExpandedMarkup(game, value);
      const comparison = livePlaytimeComparison(game, value);
      pill.dataset.comparison = comparison;
      pill.removeAttribute("title");
      pill.setAttribute("aria-label", comparison);
      if (!card.classList.contains("playing-card")) dates.hidden = false;
    });
  }));
}

function livePlaytimePill(game, hours) {
  const label = livePlaytimeComparison(game, hours);
  return `<span class="history-pill history-date-pill playtime-date-pill live-playtime-pill" style="${livePlaytimePillStyle(game, hours)}" data-comparison="${escapeHtml(label)}" aria-label="${escapeHtml(label)}" aria-expanded="false"><small>${escapeHtml(tt("Play Time"))}</small><strong>${hours} ${hours === 1 ? "HR" : "HRS"}</strong><span class="live-playtime-expanded">${livePlaytimeExpandedMarkup(game, hours)}</span></span>`;
}

function toggleLivePlaytimePill(event) {
  if (!window.matchMedia("(hover: none)").matches) return;
  const pill = event.target?.closest?.(".live-playtime-pill");
  if (!pill) return;
  event.stopPropagation();
  pill.classList.add("is-tap-controlled");
  const expanded = pill.classList.toggle("is-expanded");
  pill.setAttribute("aria-expanded", String(expanded));
}

function livePlaytimeExpandedMarkup(game, hours) {
  const current = `${hours} ${hours === 1 ? "HR" : "HRS"}`;
  const estimate = Math.ceil(Number(game?.lengthHours));
  return estimate > 0
    ? `<span class="live-playtime-current">${current}</span><span class="live-playtime-estimate">OF ${estimate} HRS</span>`
    : `<span class="live-playtime-current">${current} PLAYED</span>`;
}

function livePlaytimePillStyle(game, hours) {
  const estimate = Number(game?.lengthHours);
  const estimateHours = Number.isFinite(estimate) && estimate > 0 ? estimate : hours;
  const actualHue = Math.round(132 - (132 * Math.max(0, Math.min(1, (Number(hours) - 7) / 53))));
  const estimateHue = Math.round(132 - (132 * Math.max(0, Math.min(1, (estimateHours - 7) / 53))));
  return `${timePillStyle(hours)};--time-color-solid:hsl(${actualHue}, 88%, 56%);--time-light-solid:hsl(${Math.min(140, actualHue + 10)}, 94%, 72%);--time-dark-solid:hsl(${Math.max(0, actualHue - 8)}, 82%, 39%);--time-estimate-color:hsl(${estimateHue}, 88%, 56%);--time-estimate-color-solid:hsl(${estimateHue}, 88%, 56%)`;
}

function livePlaytimeComparison(game, hours) {
  const estimate = Math.ceil(Number(game?.lengthHours));
  return estimate > 0
    ? `${hours} HRS OUT OF ${estimate} HRS`
    : `${hours} ${hours === 1 ? "HR" : "HRS"} PLAYED`;
}

function calendarStateForGame(game) {
  if (game.playing) return calendarStateBadge("Playing", "finished");
  if (game.platinum) return calendarStateBadge("Completed", "completed", trophyIcon());
  if (game.completedAt) return calendarStateBadge("Finished", "finished");
  if (game.section === "backlog") return calendarStateBadge("Backlog", "backlog");
  return "";
}

function playTimeHistoryPill(duration, hours) {
  const style = hours ? ` style="${timePillStyle(hours)}"` : "";
  return `<span class="history-pill history-date-pill playtime-date-pill"${style}><small>${escapeHtml(tt("Play Time"))}</small><strong>${escapeHtml(duration)}</strong></span>`;
}

function timePillStyle(hours) {
  const clamped = Math.max(0, Math.min(1, (Number(hours) - 7) / 53));
  const hue = Math.round(132 - (132 * clamped));
  return `--time-color:hsl(${hue}, 88%, 56%);--time-light:hsl(${Math.min(140, hue + 10)}, 94%, 72%);--time-dark:hsl(${Math.max(0, hue - 8)}, 82%, 39%);--time-glow:hsla(${hue}, 88%, 56%, 0.34)`;
}

function studioText(game) {
  return [game.developer, game.publisher].filter(Boolean).join(" / ");
}

function compareGames(a, b, section) {
  const direction = state.filters.direction === "desc" ? -1 : 1;
  if (state.filters.sort === "custom") {
    return (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY)
      || addedTimeValue(a) - addedTimeValue(b)
      || stringCompare(a.title, b.title);
  }
  const streamSort = compareStreamFirst(a, b);
  if (streamSort) return streamSort;
  if (Boolean(a.playing) !== Boolean(b.playing)) return a.playing ? -1 : 1;
  if (state.filters.sort === "platform") {
    return direction * (stringCompare(canonicalPlatform(a.platform), canonicalPlatform(b.platform)) || stringCompare(a.title, b.title));
  }
  if (state.filters.sort === "region") return direction * (stringCompare(collectionRecordFor(a)?.country || "", collectionRecordFor(b)?.country || "") || stringCompare(a.title, b.title));
  if (state.filters.sort === "value") return direction * (collectionRecordValue(a) - collectionRecordValue(b) || stringCompare(a.title, b.title));
  if (state.filters.sort === "added") {
    return direction * (addedTimeValue(a) - addedTimeValue(b) || stringCompare(a.title, b.title));
  }
  if (state.filters.sort === "time" && section === "upcoming") {
    return compareReleaseSort(a, b, direction);
  }
  if (state.filters.sort === "time" || state.filters.sort === "playtime") {
    return direction * (((a.lengthHours ?? Number.POSITIVE_INFINITY) - (b.lengthHours ?? Number.POSITIVE_INFINITY))
      || stringCompare(a.title, b.title));
  }
  if (state.filters.sort === "rating") {
    return compareRatingSort(a, b, direction)
      || (section === "upcoming"
        ? compareReleaseSort(a, b, direction)
        : direction * (((a.lengthHours ?? Number.POSITIVE_INFINITY) - (b.lengthHours ?? Number.POSITIVE_INFINITY))
          || stringCompare(a.title, b.title)));
  }
  return direction * stringCompare(a.title, b.title);
}

function compareStreamFirst(a, b) {
  return Number(Boolean(b.stream)) - Number(Boolean(a.stream));
}

function compareRatingSort(a, b, direction) {
  const ratingA = ratingScoreValue(a);
  const ratingB = ratingScoreValue(b);
  const hasRatingA = ratingA != null;
  const hasRatingB = ratingB != null;
  if (hasRatingA !== hasRatingB) return hasRatingA ? -1 : 1;
  if (!hasRatingA || ratingA === ratingB) return 0;
  return direction * (ratingA - ratingB);
}

function compareReleaseDates(a, b) {
  return compareReleaseSort(a, b, 1);
}

function compareReleaseSort(a, b, direction = 1) {
  const aRelease = releaseSortKey(a);
  const bRelease = releaseSortKey(b);
  if (aRelease.vague !== bRelease.vague) return aRelease.vague ? 1 : -1;
  if (aRelease.group !== bRelease.group) return aRelease.group - bRelease.group;
  return direction * ((aRelease.time - bRelease.time) || stringCompare(aRelease.text, bRelease.text) || stringCompare(a.title, b.title));
}

function releaseSortKey(game) {
  const date = dateOnly(game?.releaseDate);
  if (date) {
    const time = new Date(`${date}T00:00:00`).getTime();
    if (Number.isFinite(time)) return { group: 0, time, text: date, vague: releaseTextStartsUnknown(game.releaseText) };
  }
  const text = String(game?.releaseText || "").trim();
  return {
    group: text ? 1 : 2,
    time: Number.POSITIVE_INFINITY,
    text,
    vague: releaseTextStartsUnknown(text),
  };
}

function releaseTextStartsUnknown(value) {
  return /^\?+/.test(String(value || "").trim());
}

function stringCompare(a = "", b = "") {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

function platformBadge(platform, count = null, options = {}) {
  const cls = platformClass(platform, options);
  const logo = platformLogo(platform);
  const label = canonicalPlatform(platform) || platform;
  return `
    <span class="platform-badge ${cls}" title="${escapeHtml(platformDisplayName(label))}">
      <span class="platform-icon">
        <img src="${escapeHtml(logo)}" alt="" width="18" height="18" decoding="async">
      </span>
      <span class="platform-label">${escapeHtml(label)}</span>
      ${count == null ? "" : `<span class="platform-count">${count}</span>`}
    </span>
  `;
}

function dlcBadge(game, label = "DLC", options = {}) {
  const platform = typeof game === "string" ? game : game?.platform;
  const title = typeof game === "object" ? game?.title : "";
  const cls = options.tone === "accent" ? "dlc-accent" : platformClass(platform, { title });
  const className = ["dlc-pill", cls, options.className || ""].filter(Boolean).join(" ");
  const platformLabel = platformDisplayName(platform);
  return `<span class="${escapeHtml(className)}" title="${escapeHtml([label, platformLabel].filter(Boolean).join(" - "))}">${escapeHtml(label)}</span>`;
}

function entitlementBadge(game) {
  const type = game?.psPlus ? "psplus" : game?.gamesWithGold ? "gameswithgold" : "";
  if (!type || !(game.digital || game.dlc)) return "";
  const title = type === "psplus" ? "PlayStation Plus" : "Games with Gold";
  return `<span class="entitlement-pill entitlement-${type}" title="${title}" aria-label="${title}"><img src="assets/platforms/${type}.png" alt="" width="22" height="22" decoding="async"></span>`;
}

function ownerBadge(owner) {
  return `<span class="owner-pill ${escapeHtml(ownerColorClass(owner))}">${escapeHtml(owner)}</span>`;
}

function statusBadge(status) {
  return `<span class="status-pill ${escapeHtml(statusType(status))}">${alertTagIcon()}${escapeHtml(localizedTagLabel(status))}</span>`;
}

function calendarStateBadge(label, tone, icon = "") {
  return `<span class="calendar-state-pill calendar-state-${escapeHtml(tone)}">${icon}${escapeHtml(tt(label))}</span>`;
}

function coopBadge() {
  return `<span class="coop-pill" title="${escapeHtml(tt("CoOp"))}" aria-label="${escapeHtml(tt("CoOp"))}">${coopIcon()}</span>`;
}

function multiplayerBadge() {
  return `<span class="multiplayer-pill" title="${escapeHtml(tt("Multiplayer"))}" aria-label="${escapeHtml(tt("Multiplayer"))}">${onlineGlobeIcon()}</span>`;
}

function streamBadge() {
  return `<span class="stream-pill" title="${escapeHtml(tt("Stream"))}" aria-label="${escapeHtml(tt("Stream"))}">${streamPlayIcon()}</span>`;
}

function streamPlayIcon() {
  return `${svgAsset("icons/brands/stream-play", [twitchLogoPath()])}`;
}

function streamPlayOffIcon() {
  return `${svgAsset("icons/brands/stream-play-off", [twitchLogoPath()])}`;
}

function allGamesIcon() {
  return `<img class="stream-all-icon gamelist-filter-icon" src="assets/branding/Icon.png" alt="" aria-hidden="true" decoding="async">`;
}

function twitchLogoPath() {
  return `${svgAsset("icons/brands/twitch-filter-logo-path")}`;
}

function coopIcon() {
  return `${svgAsset("icons/status/coop")}`;
}

function onlineGlobeIcon() {
  return `${svgAsset("icons/status/online-globe")}`;
}

function alertTagIcon() {
  return `${svgAsset("icons/status/alert-tag")}`;
}

function replayBadge(count) {
  return `<span class="replay-pill">${escapeHtml(tt("Replay {count}", { count }))}</span>`;
}

function achievementProviderForGame(game) {
  const platform = String(game?.platform || "").toLowerCase();
  if (platform.includes("pc") || platform.includes("steam")) {
    return { key: "playstation", label: "Completed", icon: "" };
  }
  if (platform.includes("xbox")) {
    return { key: "playstation", label: "Completed", icon: "" };
  }
  return { key: "playstation", label: "Completed", icon: "" };
}

function completionPill(game) {
  if (game?.emulator) return "";
  const provider = achievementProviderForGame(game);
  if (!provider) return "";
  const icon = provider.icon
    ? `<img class="achievement-platform-icon" src="${escapeHtml(provider.icon)}" alt="" width="16" height="16" decoding="async">`
    : trophyIcon();
  return `<span class="platinum-pill achievement-${escapeHtml(provider.key)}">${icon}${escapeHtml(provider.label)}</span>`;
}

function mediaFormatBadge(game) {
  if (!game) return "";
  const cls = platformClass(game.platform, { title: game.title });
  if (game.digital || game.dlc) {
    return `<span class="digital-pill media-format-pill ${escapeHtml(cls)}" title="Digital" aria-label="Digital">${downloadBadgeIcon()}</span>`;
  }
  return `<span class="digital-pill physical-pill media-format-pill ${escapeHtml(cls)}" title="Physical" aria-label="Physical">${physicalDiskIcon(cls)}</span>`;
}

function physicalDiskIcon(platformClassName = "") {
  const ps5 = /\bplatform-ps5\b/.test(platformClassName);
  const src = ps5 ? "assets/platforms/disk-inverted.png" : "assets/platforms/disk.png";
  return `<img src="${src}" alt="" width="18" height="18" decoding="async">`;
}

function pencilIcon() {
  return `
    ${svgAsset("icons/actions/pencil")}
  `;
}

function trashIcon() {
  return `
    ${svgAsset("icons/actions/trash")}
  `;
}

function downloadBadgeIcon() {
  return `
    ${svgAsset("icons/actions/download-badge")}
  `;
}

function calendarMiniIcon() {
  return `
    ${svgAsset("icons/status/calendar-mini")}
  `;
}

function clockIcon() {
  return `
    ${svgAsset("icons/status/clock")}
  `;
}

function shoppingBagIcon() {
  return `
    ${svgAsset("icons/actions/shopping-bag")}
  `;
}

function plusIcon() {
  return `
    ${svgAsset("icons/actions/plus")}
  `;
}

function downloadIcon() {
  return `
    ${svgAsset("icons/actions/download")}
  `;
}

function uploadIcon() {
  return `
    ${svgAsset("icons/actions/download-2")}
  `;
}

function graphIcon() {
  return `
    ${svgAsset("icons/actions/graph")}
  `;
}

function linesIcon() {
  return `
    ${svgAsset("icons/actions/view")}
  `;
}

function gridIcon() {
  return `
    ${svgAsset("icons/actions/view-2")}
  `;
}

function sortArrowIcon(desc = false) {
  return `
    ${svgAsset("icons/navigation/sort-arrow", [desc ? "M12 5v14m-7-7 7 7 7-7" : "M12 19V5m-7 7 7-7 7 7"])}
  `;
}

function pauseIcon() {
  return `
    ${svgAsset("icons/actions/pause")}
  `;
}

function exitIcon() {
  return `
    ${svgAsset("icons/actions/exit")}
  `;
}

function playIcon() {
  return `
    ${svgAsset("icons/actions/play")}
  `;
}

function euroIcon() {
  return `
    ${svgAsset("icons/actions/euro")}
  `;
}

function dollarIcon() {
  return `
    ${svgAsset("icons/actions/dollar")}
  `;
}

function poundIcon() {
  return `
    ${svgAsset("icons/actions/pound")}
  `;
}

function yenIcon() {
  return `
    ${svgAsset("icons/actions/yen")}
  `;
}

function currencyIcon() {
  if (state.settings.currency === "USD") return dollarIcon();
  if (state.settings.currency === "GBP") return poundIcon();
  if (state.settings.currency === "JPY") return yenIcon();
  return euroIcon();
}

function checkIcon() {
  return `
    ${svgAsset("icons/actions/check")}
  `;
}

function backIcon() {
  return `
    ${svgAsset("icons/actions/back")}
  `;
}

function forwardIcon() {
  return `
    ${svgAsset("icons/actions/forward")}
  `;
}

function collectionAddIcon() {
  return `${svgAsset("icons/actions/forward-2")}`;
}

function trophyIcon() {
  return `
    ${svgAsset("icons/status/trophy")}
  `;
}

function platformLogo(platform) {
  const value = String(canonicalPlatform(platform) || platform || "").toLowerCase();
  if (value === "wii") return "assets/platforms/wii.png";
  if (value === "wii u" || value === "wiiu") return "assets/platforms/wiiu.png";
  if (value === "n64") return "assets/platforms/n64.png";
  if (value === "gc" || value.includes("gamecube")) return "assets/platforms/gc.png";
  if (value === "nes") return "assets/platforms/nes.png";
  if (value === "snes") return "assets/platforms/snes.png";
  if (value === "ds") return "assets/platforms/nds.png";
  if (value === "3ds") return "assets/platforms/3ds.png";
  if (value === "gba") return "assets/platforms/gba.png";
  if (value === "gbc") return "assets/platforms/gbc.png";
  if (value === "gb") return "assets/platforms/gb.png";
  if (value === "game gear") return "assets/platforms/gamegear.png";
  if (value === "dc" || value.includes("dreamcast")) return "assets/platforms/dreamcast.png";
  if (isSegaPlatform(value)) return "assets/platforms/sega.png";
  if (value.includes("switch")) return "assets/platforms/switch.png";
  if (value === "ps1" || value === "ps2") return "assets/platforms/playstation_retro.png";
  if (value === "ps5") return "assets/platforms/playstation_modern.png";
  if (/\bps\d*\b/.test(value) || value.includes("playstation") || value.includes("psp") || value.includes("vita")) return "assets/platforms/playstation.png";
  if (value === "x360" || value === "xbox 360") return "assets/platforms/xbox360.png";
  if (value === "xbox") return "assets/platforms/xbox_retro.png";
  if (value.includes("xbox") || value.includes("microsoft") || value === "xone") return "assets/platforms/xbox.png";
  if (value.includes("steam") || value.includes("pc")) return "assets/platforms/steam.png";
  return "assets/branding/Icon.png";
}

function platformClass(platform, options = {}) {
  const value = String(canonicalPlatform(platform) || platform || "").toLowerCase();
  const title = String(options.title || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (value === "wii") return "platform-wii";
  if (value === "wii u" || value === "wiiu") return "platform-wiiu";
  if (value === "n64") return "platform-n64";
  if (value === "gc" || value.includes("gamecube")) return "platform-gamecube";
  if (value === "nes") return "platform-nes";
  if (value === "snes") return "platform-snes";
  if (value === "ds") return "platform-ds";
  if (value === "3ds") return "platform-3ds";
  if (value === "gba") return "platform-gba";
  if (value === "gbc") return "platform-gbc";
  if (value === "gb") return "platform-gb";
  if (value === "game gear") return "platform-gamegear";
  if (value === "dc" || value.includes("dreamcast")) return "platform-dreamcast";
  if (isSegaPlatform(value)) return "platform-sega";
  if (value.includes("switch")) return "platform-nintendo";
  if (value === "ps1") return "platform-playstation platform-ps1";
  if (value === "ps3" && PS3_BLUE_PILL_TITLES.has(title)) return "platform-playstation platform-ps3-as-ps4";
  if (value === "ps3") return "platform-playstation platform-ps3";
  if (value === "ps4") return "platform-playstation platform-ps4";
  if (value === "ps5") return "platform-playstation platform-ps5";
  if (value === "psp") return "platform-playstation platform-psp";
  if (/\bps\d*\b/.test(value) || value.includes("playstation") || value.includes("psp") || value.includes("vita")) return "platform-playstation";
  if (value === "x360" || value === "xbox 360") return "platform-xbox platform-xbox360";
  if (value === "xbox") return "platform-xbox platform-xbox-retro";
  if (value.includes("xbox") || value.includes("microsoft") || value === "xone") return "platform-xbox";
  if (value.includes("steam") || value.includes("pc")) return "platform-pc";
  return "platform-generic";
}

const PS3_BLUE_PILL_TITLES = new Set([
  "deception iv blood ties",
  "drakengard 3",
  "dynasty warriors 8 xtreme legends",
  "everybody dance 3",
  "lego hobbit",
  "mugen souls z",
  "murdered soul suspect",
  "rambo the video game",
  "sports pack vol 1",
  "the amazing spider man 2",
  "ultra street fighter iv",
  "watch dogs",
  "wolfenstein the new order",
]);

function isSegaPlatform(value) {
  return /\b(gen|genesis|mega drive|megadrive|sega|saturn|cd|32x|master system|game gear)\b/i.test(value);
}

function timeBadge(hours, url = "") {
  return timeBadgeMarkup(hours, url, escapeHtml);
}

function chipsFor(game) {
  const chips = [];
  (game.genres || []).slice(0, 4).forEach((genre) => chips.push(chip(localizedTagLabel(genre), "genre")));
  return chips;
}

function cardChipsFor(game) {
  const chips = [];
  (game.genres || []).slice(0, 4).forEach((genre) => chips.push(chip(localizedTagLabel(genre), "genre")));
  return chips;
}

function preorderChip(store) {
  const kickstarter = isKickstarterStore(store);
  const displayStore = kickstarter ? "Kickstarter" : store;
  const icon = kickstarter || isPlayasiaStore(store) ? `<img class="preorder-store-icon" src="${escapeHtml(storeIcon(store))}" alt="" width="14" height="14" decoding="async">` : shoppingBagIcon();
  return `<span class="chip accent preorder-chip${kickstarter ? " preorder-chip-kickstarter" : ""}" title="${escapeHtml(tt("Preordered: {store}", { store: displayStore }))}">${icon}${escapeHtml(displayStore)}</span>`;
}

function preferredPreorderChip(store) {
  const icon = isPlayasiaStore(store) ? `<img class="preorder-store-icon" src="${escapeHtml(storeIcon(store))}" alt="" width="14" height="14" decoding="async">` : "";
  return `<span class="chip preferred-preorder-chip" title="${escapeHtml(tt("Preferred preorder store: {store}", { store }))}">${icon}${escapeHtml(tt("Preferred: {store}", { store }))}</span>`;
}

function chip(label, type = "") {
  return `<span class="chip ${escapeHtml(type)}">${escapeHtml(label)}</span>`;
}

function localizedTagLabel(label) {
  return tt(String(label || "").trim());
}

function gameStatuses(game) {
  return unique([...(game.statuses || []), ...(game.tags || [])].map(canonicalStatus).filter(Boolean));
}

function ownerTags(game) {
  const owners = unique((game.owners || []).map(canonicalOwner).filter(Boolean));
  return owners.length ? owners : [state.settings.defaultOwner || DEFAULT_SETTINGS.defaultOwner];
}

function visibleOwnerTags(game) {
  const defaultOwner = state.settings.defaultOwner || DEFAULT_SETTINGS.defaultOwner;
  return ownerTags(game).filter((owner) => owner !== defaultOwner);
}

function completedOwnerBadges(game) {
  return visibleOwnerTags(game).map(ownerBadge).join("");
}

function ownerCardClass(game) {
  const owners = ownerTags(game);
  return owners.map(ownerCardColorClass).join(" ");
}

function ownerTitleClasses(owners = []) {
  return owners.map(ownerColorClass).join(" ");
}

function applyOwnerCardClasses(element, owners = []) {
  [...element.classList].filter((name) => name.startsWith("owner-card-") || name.startsWith("owner-color-card-")).forEach((name) => element.classList.remove(name));
  owners.map(ownerCardColorClass).forEach((name) => element.classList.add(name));
}

function canonicalStatus(status) {
  const normalized = normalizeTag(status);
  if (!normalized) return "";
  const aliases = {
    tocollect: "To Collect",
    collect: "To Collect",
    porcoleccionar: "To Collect",
    paracoleccionar: "To Collect",
    scarce: "Scarce",
    escaso: "Scarce",
    escasa: "Scarce",
    waitingphysical: "Waiting for Physical",
    waitingforphysical: "Waiting for Physical",
    esperandofisico: "Waiting for Physical",
    esperandoelfisico: "Waiting for Physical",
    esperandoedicionfisica: "Waiting for Physical",
    esperandoedicionenfisico: "Waiting for Physical",
  };
  return aliases[normalized] || "";
}

function canonicalOwner(owner) {
  const cleaned = cleanOwnerLabel(owner);
  const normalized = normalizeTag(owner);
  if (normalized === "xavi") return "Xavi";
  if (normalized === "judy") return "Judy";
  if (normalized === "jordi") return "Jordi";
  if (normalized === "cage") return "Cage";
  return cleaned;
}

function hasJordiToneOwner(owners = []) {
  return owners.includes("Jordi") || owners.includes("Cage");
}

function ownerInputValues(value) {
  const owners = listFrom(value).map(canonicalOwner).filter(Boolean);
  return owners.length ? owners : [state.settings.defaultOwner || DEFAULT_SETTINGS.defaultOwner];
}

function canonicalPlatform(value) {
  const text = String(value || "").trim();
  const normalized = normalizeTag(text);
  const aliases = {
    sonyplaystation: "PS1",
    playstation: "PS1",
    playstation1: "PS1",
    psone: "PS1",
    psx: "PS1",
    ps1: "PS1",
    sonyplaystation2: "PS2",
    playstation2: "PS2",
    ps2: "PS2",
    sonyplaystation3: "PS3",
    playstation3: "PS3",
    ps3: "PS3",
    sonyplaystationportable: "PSP",
    playstationportable: "PSP",
    psp: "PSP",
    sonyplaystationvita: "PSVita",
    playstationvita: "PSVita",
    psvita: "PSVita",
    vita: "PSVita",
    sonyplaystation4: "PS4",
    playstation4: "PS4",
    ps4: "PS4",
    sonyplaystation5: "PS5",
    playstation5: "PS5",
    ps5: "PS5",
    nintendoswitch: "Switch",
    switch: "Switch",
    nintendoswitch2: "Switch 2",
    switch2: "Switch 2",
    steam: "Steam",
    pc: "Steam",
    microsoft: "Xbox PC",
    microsoftpc: "Xbox PC",
    xboxpc: "Xbox PC",
    windowsstore: "Xbox PC",
    microsoftstore: "Xbox PC",
    xbox360: "X360",
    x360: "X360",
    xboxone: "XOne",
    xone: "XOne",
    xboxseries: "Xbox Series",
    xboxseriesx: "Xbox Series",
    xboxseriess: "Xbox Series",
    xboxseriesxs: "Xbox Series",
    xbox: "Xbox",
    wii: "Wii",
    nintendowii: "Wii",
    wiiu: "Wii U",
    nintendowiiu: "Wii U",
    nintendo64: "N64",
    n64: "N64",
    gamecube: "GC",
    nintendogamecube: "GC",
    gc: "GC",
    nintendoentertainmentsystem: "NES",
    nes: "NES",
    supernintendo: "SNES",
    supernintendoentertainmentsystem: "SNES",
    snes: "SNES",
    nintendods: "DS",
    nds: "DS",
    ds: "DS",
    nintendo3ds: "3DS",
    n3ds: "3DS",
    threeds: "3DS",
    "3ds": "3DS",
    gameboyadvance: "GBA",
    gameboyadvanced: "GBA",
    gba: "GBA",
    gameboycolor: "GBC",
    gbc: "GBC",
    gameboy: "GB",
    gb: "GB",
    genesis: "Gen",
    megadrive: "Gen",
    segamegadrive: "Gen",
    segagenesis: "Gen",
    sega: "Sega",
    dreamcast: "DC",
    segadreamcast: "DC",
    dc: "DC",
    segacd: "Sega CD",
    cd: "Sega CD",
    saturn: "Saturn",
    segasaturn: "Saturn",
    mastersystem: "Master System",
    segamastersystem: "Master System",
    gamegear: "Game Gear",
    segagamegear: "Game Gear",
    sega32x: "32X",
    "32x": "32X",
  };
  return aliases[normalized] || text;
}

function platformFilterGroup(platform) {
  const value = canonicalPlatform(platform);
  return value;
}

function platformDisplayName(platform) {
  const value = canonicalPlatform(platform) || platform;
  const labels = {
    PC: "PC",
    PS1: "Sony PlayStation",
    PS2: "Sony PlayStation 2",
    PS3: "Sony PlayStation 3",
    PS4: "Sony PlayStation 4",
    PS5: "Sony PlayStation 5",
    PSP: "Sony Playstation Portable",
    PSVita: "Sony Playstation Vita",
    Switch: "Nintendo Switch",
    "Switch 2": "Nintendo Switch 2",
    "Game Gear": "Sega Game Gear",
    X360: "Xbox 360",
    XOne: "Xbox One",
    GBC: "Game Boy Color",
    GB: "Game Boy",
    GC: "Nintendo Gamecube",
    GBA: "Game Boy Advance",
    NES: "Nintendo Entertainment System",
    SNES: "Super Nintendo Entertainment System",
    N64: "Nintendo 64",
    DS: "Nintendo DS",
    Wii: "Nintendo Wii",
    "Wii U": "Nintendo Wii U",
    "3DS": "Nintendo 3DS",
    Gen: "Sega Genesis",
    DC: "Sega Dreamcast",
  };
  return labels[value] || value;
}

function orderedPlatforms(values) {
  return [...values].sort((a, b) => platformOrderRank(a) - platformOrderRank(b) || stringCompare(platformDisplayName(a), platformDisplayName(b)));
}

function platformOrderRank(platform) {
  const value = platformFilterGroup(platform);
  const order = [
    "Steam", "PC",
    "Game Gear", "Gen", "DC",
    "GB", "GBC", "NES", "SNES", "N64", "GC", "GBA", "DS", "Wii", "Wii U", "3DS", "Switch", "Switch 2",
    "PS1", "PS2", "PS3", "PSP", "PSVita", "PS4", "PS5",
    "Xbox", "X360", "XOne", "Xbox PC", "Xbox Series",
  ];
  const index = order.indexOf(value);
  return index >= 0 ? index : 1000;
}

function normalizeGameRecords(games) {
  const normalized = Array.isArray(games) ? games.map(normalizeGameRecord) : [];
  ["new", "backlog", "upcoming", "wanted"].forEach((section) => {
    normalized
      .filter((game) => !game.deletedAt && !game.completedAt && !game.playing && game.section === section)
      .sort((a, b) => {
        const orderA = Number.isFinite(Number(a.order)) ? Number(a.order) : Number.POSITIVE_INFINITY;
        const orderB = Number.isFinite(Number(b.order)) ? Number(b.order) : Number.POSITIVE_INFINITY;
        return orderA - orderB || addedTimeValue(a) - addedTimeValue(b) || stringCompare(a.title, b.title);
      })
      .forEach((game, index) => {
        game.order = index;
      });
  });
  return normalized;
}

function normalizeGameRecord(game) {
  const normalized = { ...game };
  normalized.editedAt = String(normalized.editedAt || normalized.updatedAt || normalized.createdAt || "");
  normalized.cover = MANUAL_GAME_COVER_OVERRIDES[normalizeTag(normalized.title)] || normalized.cover || "";
  normalized.digital = Boolean(normalized.digital);
  normalized.dlc = Boolean(normalized.dlc);
  normalized.emulator = Boolean(normalized.emulator);
  normalized.coop = Boolean(normalized.coop);
  normalized.multiplayer = Boolean(normalized.multiplayer || normalized.coop);
  normalized.stream = Boolean(normalized.stream);
  normalized.platinum = Boolean(normalized.platinum);
  normalized.playing = Boolean(normalized.playing);
  normalized.replayCount = replayCountValue(normalized.replayCount);
  normalized.finishHours = finishHoursValue(normalized.finishHours);
  normalized.lengthHours = approximatePlaytimeHours(normalized.lengthHours) || null;
  normalized.ratings = normalizeGameRatings(normalized.ratings);
  normalized.startedAt = dateOnly(normalized.startedAt);
  normalized.completedAt = dateOnly(normalized.completedAt);
  normalized.platform = canonicalPlatform(normalized.platform);
  normalized.trophyName = String(normalized.trophyName || "").trim();
  normalized.description = String(normalized.description || "");
  normalized.igdbUrl = String(normalized.igdbUrl || "");
  normalized.hltbUrl = normalizeGuideUrl(normalized.hltbUrl || normalized.howLongToBeatUrl || "");
  normalized.trailerUrl = String(normalized.trailerUrl || "");
  normalized.trailerUrlRemoved = Boolean(normalized.trailerUrlRemoved);
  normalized.releaseRefreshLocked = Boolean(normalized.releaseRefreshLocked);
  normalized.storeLinks = normalizeStoreLinks(normalized.storeLinks);
  normalized.steamAppId = cleanSteamAppId(normalized.steamAppId) || steamAppIdFromUrl(normalized.storeLinks.steam);
  normalized.owners = ownerTags(normalized);
  normalized.statuses = gameStatuses(normalized);
  normalized.genres = unique((Array.isArray(normalized.genres) ? normalized.genres : []).map((genre) => String(genre || "").trim()).filter(Boolean));
  normalized.prices = Array.isArray(normalized.prices) ? normalized.prices : [];
  normalized.section = ["new", "backlog", "upcoming", "wanted"].includes(normalized.section) ? normalized.section : "wanted";
  if (normalized.section === "wanted" && String(normalized.preorderStore || "").trim()) normalized.section = "upcoming";
  return normalized;
}

function normalizeRatingValue(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(5, Math.round(number * 2) / 2));
}

function normalizeGameRatings(value = {}) {
  const ratings = value && typeof value === "object" ? value : {};
  return Object.fromEntries(GAME_RATING_CATEGORIES.map(([key]) => [key, normalizeRatingValue(ratings[key])]));
}

function renderRatingInputs(container, namePrefix) {
  if (!container) return;
  const values = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  container.innerHTML = GAME_RATING_CATEGORIES.map(([key, label]) => `
    <fieldset class="rating-row" data-rating-key="${escapeHtml(key)}" data-rating-value="0" style="${ratingStarFillStyle(0)}">
      <legend data-i18n="${escapeHtml(label)}">${escapeHtml(label)}</legend>
      <div class="star-rating" aria-label="${escapeHtml(label)}">
        <span class="star-display" aria-hidden="true">${ratingStarsMarkup()}</span>
        <span class="star-hitboxes">
        ${values.map((value) => `
          <input type="radio" id="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}-${value}" name="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}" value="${value}">
          <label data-star-value="${value}" for="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}-${value}" title="${value}/5" aria-label="${value}/5"></label>
        `).join("")}
        </span>
        <input type="radio" id="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}-0" name="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}" value="0">
        <span class="rating-step-controls">
          <label class="star-clear" for="${escapeHtml(namePrefix)}Rating-${escapeHtml(key)}-0" title="${escapeHtml(tt("No rating"))}" aria-label="${escapeHtml(tt("No rating"))}" data-i18n-title="No rating" data-i18n-aria-label="No rating">${trashIcon()}</label>
          <button class="rating-step-button" type="button" data-rating-step="-0.5" title="-0.5" aria-label="-0.5">−</button>
          <button class="rating-step-button" type="button" data-rating-step="0.5" title="+0.5" aria-label="+0.5">+</button>
        </span>
      </div>
    </fieldset>
  `).join("");
  container.querySelectorAll(".rating-row").forEach((row) => {
    row.addEventListener("change", (event) => {
      const previous = normalizeRatingValue(row.dataset.ratingValue);
      const next = normalizeRatingValue(row.querySelector("input:checked")?.value);
      setRatingRowValue(row, next);
      playRatingSound(next, previous, event);
    });
    row.querySelectorAll("[data-rating-step]").forEach((button) => {
      button.addEventListener("click", (event) => {
        const current = normalizeRatingValue(row.querySelector("input:checked")?.value);
        const next = normalizeRatingValue(current + Number(button.dataset.ratingStep || 0));
        setRatingInputValue(row, next);
        playRatingSound(next, current, event);
      });
    });
  });
}

function setRatingInputValue(row, value) {
  if (!row) return;
  const rating = normalizeRatingValue(value);
  const input = row.querySelector(`input[value="${rating}"]`);
  if (input) input.checked = true;
  setRatingRowValue(row, rating);
}

function setRatingRowValue(row, value) {
  if (!row) return;
  const rating = normalizeRatingValue(value);
  row.dataset.ratingValue = String(rating);
  updateRatingStarFill(row, rating);
}

function setRatingInputs(container, ratings = {}) {
  if (!container) return;
  const values = normalizeGameRatings(ratings);
  GAME_RATING_CATEGORIES.forEach(([key]) => {
    const value = values[key] || 0;
    const row = container.querySelector(`[data-rating-key="${CSS.escape(key)}"]`);
    setRatingInputValue(row, value);
  });
}

function ratingInputsValue(container) {
  if (!container) return normalizeGameRatings();
  return normalizeGameRatings(Object.fromEntries(GAME_RATING_CATEGORIES.map(([key]) => {
    const selected = container.querySelector(`[data-rating-key="${CSS.escape(key)}"] input:checked`);
    return [key, selected?.value || 0];
  })));
}

function statusType(status) {
  if (status === "Scarce") return "scarce";
  if (status === "Waiting for Physical") return "waiting";
  if (status === "To Collect") return "collect";
  return "";
}

function shortDescription(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function previewDescription(value, maxLength = 180) {
  const text = shortDescription(value);
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 3).trim()}...`;
}

function cssUrl(value) {
  return String(value || "").replace(/["\\\n\r]/g, "");
}

function backgroundCoverUrl(value) {
  const url = coverDisplayUrl(value);
  return url || String(value || "");
}

function coverDisplayUrl(value, size = "card") {
  const sizes = {
    tiny: "t_thumb",
    card: "t_cover_big",
    playing: "t_1080p",
    detail: "t_1080p",
  };
  const replacement = sizes[size] || sizes.card;
  return String(value || "").replace(
    /images\.igdb\.com\/igdb\/image\/upload\/[^/]+\//,
    `images.igdb.com/igdb/image/upload/${replacement}/`
  );
}

function upgradeCoverIfFast(target, value, size, timeoutMs = 900) {
  const highResUrl = coverDisplayUrl(value, size);
  const currentUrl = coverDisplayUrl(value);
  if (!target || !highResUrl || highResUrl === currentUrl) return;
  const requestKey = `${size}:${highResUrl}`;
  target.dataset.coverUpgrade = requestKey;
  const preload = new Image();
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
  }, timeoutMs);
  preload.onload = () => {
    clearTimeout(timer);
    if (expired || target.dataset.coverUpgrade !== requestKey) return;
    target.src = highResUrl;
  };
  preload.onerror = () => clearTimeout(timer);
  preload.decoding = "async";
  preload.src = highResUrl;
}

function normalizeStoreLinks(links) {
  const value = links && typeof links === "object" ? links : {};
  return {
    playstation: String(value.playstation || ""),
    nintendo: String(value.nintendo || ""),
    xbox: String(value.xbox || ""),
    steam: String(value.steam || ""),
  };
}

function cleanSteamAppId(value) {
  return String(value || "").replace(/\D/g, "").slice(0, 12);
}

function steamAppIdFor(game) {
  return cleanSteamAppId(game?.steamAppId) || steamAppIdFromUrl(game?.storeLinks?.steam || "");
}

function steamAppIdFromUrl(value) {
  const text = String(value || "").trim();
  const direct = text.match(/(?:^|[^\d])(\d{2,12})(?:[^\d]|$)/);
  try {
    const url = new URL(text);
    const appIndex = url.pathname.split("/").filter(Boolean).indexOf("app");
    if (appIndex >= 0) return cleanSteamAppId(url.pathname.split("/").filter(Boolean)[appIndex + 1] || "");
  } catch {}
  return direct ? cleanSteamAppId(direct[1]) : "";
}

function storeLinksFor(game) {
  const links = storeLinksWithFallbacks(game);
  const hltbUrl = hltbUrlFor(game);
  const igdbUrl = igdbUrlFor(game);
  const stores = [
    { key: "playstation", label: "PlayStation", cls: "store-playstation", icon: "assets/sites/playstation.png", provider: playStationStoreName() },
    { key: "nintendo", label: "Nintendo", cls: "store-nintendo", icon: "assets/sites/nintendo.png", provider: nintendoStoreName() },
    { key: "steam", label: "Steam", cls: "store-steam", icon: "assets/sites/steam.png", provider: "Steam" },
    { key: "xbox", label: "Xbox", cls: "store-xbox", icon: "assets/platforms/xbox.png", provider: "Xbox" },
  ];
  const providers = platformStoreProvidersForGame(game);
  const buttons = [
    ...stores
    .filter((store) => providers.includes(store.provider))
    .map((store) => ({ ...store, url: links[store.key] })),
    providers.length ? null : { label: "Wikipedia", url: wikipediaUrlFor(game), cls: "store-wikipedia", icon: "assets/sites/wikipedia.ico" },
    hltbUrl ? { label: "HowLongToBeat", url: hltbUrl, cls: "store-hltb", icon: "assets/sites/howlongtobeat.png" } : null,
    igdbUrl ? { label: "IGDB", url: igdbUrl, cls: "store-igdb", icon: "assets/sites/igdb.svg" } : null,
  ];
  return storeButtonsMarkup(buttons, escapeHtml);
}

function igdbUrlFor(game) {
  try {
    const url = new URL(String(game?.igdbUrl || ""));
    return /^https?:$/.test(url.protocol) && /(^|\.)igdb\.com$/i.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
}

function storeLinksWithFallbacks(game) {
  const links = normalizeStoreLinks(game.storeLinks);
  const q = encodeURIComponent(retailTitle(game.title));
  const region = state.settings.region;
  return {
    playstation: regionalStoreLink(links.playstation, "playstation", q, region),
    nintendo: regionalStoreLink(links.nintendo, "nintendo", q, region),
    steam: links.steam || `https://store.steampowered.com/search/?term=${q}`,
    xbox: links.xbox || xboxSearchUrl(q, region),
  };
}

function wikipediaUrlFor(game) {
  return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(retailTitle(game.title))}`;
}

function regionalStoreLink(url, store, query, region = state.settings.region) {
  const fallback = store === "playstation"
    ? playStationSearchUrl(query, region)
    : nintendoSearchUrl(query, region);
  if (!url) return fallback;
  if (store === "playstation" && /playstation\.com\/[^/]+\/search\?/i.test(url)) return fallback;
  if (store === "nintendo" && /nintendo\.com\/(?:us\/search|[^/]+\/(?:Search|Buscar|Cerca|Rechercher|Pesquisar)|jp\/search|es-mx\/search)\//i.test(url)) return fallback;
  return url;
}

function hltbUrlFor(game) {
  const direct = normalizeGuideUrl(game.hltbUrl || game.howLongToBeatUrl);
  if (direct) return direct;
  const id = String(game.hltbId || game.howLongToBeatId || "").trim();
  if (/^\d+$/.test(id)) return `https://howlongtobeat.com/game/${encodeURIComponent(id)}`;
  const query = retailTitle(game.title);
  return query ? `https://howlongtobeat.com/?q=${encodeURIComponent(query)}` : "";
}

function renderDetailGuides(game) {
  const links = guideLinksFor(game);
  el.detailGuides.hidden = !links.length;
  el.detailGuideLinks.innerHTML = links.join("");
}

function guideLinksFor(game) {
  return guideLinksMarkup(game, { title: retailTitle(game.title), playstation: ["PS4", "PS5"].includes(canonicalPlatform(game.platform)), escape: escapeHtml });
}

function renderDetailRatings(game) {
  if (!el.detailRating || !el.detailRatingGrid) return;
  const ratings = normalizeGameRatings(game?.ratings);
  const scoreText = ratingScoreText(game);
  const rows = GAME_RATING_CATEGORIES
    .map(([key, label]) => [key, label, ratings[key] || 0])
    .filter(([, , value]) => value > 0);
  el.detailRating.hidden = !rows.length;
  if (el.detailRatingTitle) el.detailRatingTitle.innerHTML = ownerRatingTitle();
  if (el.detailRatingScore) {
    el.detailRatingScore.textContent = scoreText ? `${scoreText}/10` : "";
    el.detailRatingScore.className = `detail-rating-score${scoreText ? ` rating-score-${ratingScoreTone(game)}` : ""}`;
  }
  el.detailRatingGrid.innerHTML = rows.map(([key, label, value]) => `
    <div class="detail-rating-row" data-rating-key="${escapeHtml(key)}" data-rating-value="${value}" style="${ratingStarFillStyle(value)}">
      <span>${escapeHtml(tt(label))}</span>
      <div class="detail-stars" aria-label="${escapeHtml(`${tt(label)}: ${value}/5`)}">
        <span class="star-display detail-star-display" aria-hidden="true">${ratingStarsMarkup()}</span>
      </div>
    </div>
  `).join("");
}

function ratingStarsMarkup() {
  return [1, 2, 3, 4, 5].map((star) => `
    <span class="rating-star" style="--star-fill:var(--star-${star}-fill, 0%);">
      ${roundedStarSvg("rating-star-svg")}
      <span class="rating-star-fill">${roundedStarSvg("rating-star-svg")}</span>
    </span>
  `).join("");
}

function roundedStarSvg(className = "rounded-star-icon") {
  return `${svgAsset("icons/status/rounded-star-svg", [escapeHtml(className)])}`;
}

function ownerRatingTitle() {
  const owner = cleanOwnerLabel(state.settings.defaultOwner) || DEFAULT_SETTINGS.defaultOwner;
  return `<span class="detail-rating-title-star" aria-hidden="true">${roundedStarSvg()}</span>${escapeHtml(tt("{owner}'s Rating", { owner }))}`;
}

function ratingStarFillStyle(value) {
  const rating = normalizeRatingValue(value);
  return [1, 2, 3, 4, 5].map((star) => {
    const fill = rating >= star ? 100 : rating >= star - 0.5 ? 50 : 0;
    return `--star-${star}-fill:${fill}%;`;
  }).join("");
}

function updateRatingStarFill(row, value) {
  const rating = normalizeRatingValue(value);
  [1, 2, 3, 4, 5].forEach((star) => {
    const fill = rating >= star ? 100 : rating >= star - 0.5 ? 50 : 0;
    row.style.setProperty(`--star-${star}-fill`, `${fill}%`);
  });
}

function ratingScoreValue(gameOrRatings) {
  const ratings = normalizeGameRatings(gameOrRatings?.ratings || gameOrRatings);
  const values = Object.values(ratings).filter((value) => value > 0);
  if (!values.length) return null;
  const averageStars = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.round(averageStars * 20) / 10;
}

function ratingScoreText(gameOrRatings) {
  const score = ratingScoreValue(gameOrRatings);
  if (score == null) return "";
  return score === 10 ? "10" : score.toFixed(1);
}

function ratingScoreBadge(game) {
  const scoreValue = ratingScoreValue(game);
  const score = ratingScoreText(game);
  if (!score) return "";
  const tone = ratingScoreTone(scoreValue);
  return `<span class="rating-score-pill rating-score-${tone}" title="${escapeHtml(`${tt("Rating")}: ${score}/10`)}" aria-label="${escapeHtml(`${tt("Rating")}: ${score}/10`)}"><span class="rating-score-star" aria-hidden="true">${roundedStarSvg()}</span>${escapeHtml(score)}</span>`;
}

function ratingScoreTone(gameOrScore) {
  const score = typeof gameOrScore === "number" ? gameOrScore : ratingScoreValue(gameOrScore);
  if (score >= 9) return "gold";
  if (score >= 7) return "high";
  if (score >= 5) return "mid";
  return "low";
}

function normalizeGuideUrl(value) {
  const url = String(value || "").trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

function hltbUrlFromId(value) {
  const id = String(value || "").trim();
  return /^\d+$/.test(id) ? `https://howlongtobeat.com/game/${encodeURIComponent(id)}` : "";
}

function pricesFor(game) {
  const prices = normalizedPrices(game);
  const best = prices.filter((price) => price.numericPrice).sort((a, b) => a.numericPrice - b.numericPrice)[0];
  return prices.map((price) => {
    const hasPrice = Boolean(price.price);
    const label = hasPrice ? price.price : `- ${currencySymbol()}`;
    const cls = ["price-link", best?.store === price.store && hasPrice ? "best" : "", hasPrice ? "has-price" : "missing-price"].filter(Boolean).join(" ");
    return `
      <a class="${cls}" href="${escapeHtml(price.url)}" target="_blank" rel="noreferrer" title="${escapeHtml(price.store)}" aria-label="${escapeHtml(`${price.store}: ${label}`)}">
        <img class="store-icon" src="${escapeHtml(storeIcon(price.store))}" alt="" width="16" height="16" decoding="async">
        <strong>${escapeHtml(label)}</strong>
      </a>
    `;
  }).join("");
}

function fallbackPriceLinks(game) {
  const q = retailQuery(game.title, game.platform);
  if (game.digital || isXboxStoreGame(game)) {
    const region = state.settings.region;
    const links = [
      { store: nintendoStoreName(), url: nintendoSearchUrl(q, region) },
      { store: playStationStoreName(), url: playStationSearchUrl(q, region) },
      { store: "Steam", url: `https://store.steampowered.com/search/?term=${q}` },
      { store: "Xbox", url: xboxSearchUrl(q, region) },
    ];
    const providers = platformStoreProvidersForGame(game);
    return links.filter((link) => providers.includes(link.store));
  }
  return [
    { store: amazonStoreName(), url: amazonSearchUrl(q, state.settings.region) },
    { store: "eBay", url: ebaySearchUrl(q, state.settings.region) },
    { store: "Xtralife", url: `https://www.xtralife.com/buscar/${q}` },
    { store: "GAME.es", url: `https://www.game.es/buscar/${q}` },
    { store: "Retro Island NY", url: `https://retroislandny.com/search?q=${q}&country=${state.settings.region}&currency=${state.settings.currency}` },
    { store: "GameStop", url: `https://www.gamestop.com/search/?q=${q}` },
    { store: "Walmart", url: `https://www.walmart.com/search?q=${q}` },
  ];
}

function retailQuery(title, platform) {
  return encodeURIComponent(`${retailTitle(title)} ${platform}`.trim());
}

function retailTitle(title) {
  return String(title || "")
    .replace(/\.hack\/{2}\s*/i, "hack gu ")
    .replace(/007:\s*First\s*Light/i, "007 First Light")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[™®]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizedPrices(game) {
  const existing = new Map((game.prices || []).map((price) => [price.store, price]));
  return priceProvidersForGame(game).map((store) => {
    const price = existing.get(store);
    return price || fallbackPriceLinks(game).find((item) => item.store === store);
  });
}

function priceProvidersForGame(game) {
  return game.digital || isXboxStoreGame(game) ? platformStoreProvidersForGame(game) : physicalStoreProviders();
}

function physicalStoreProviders() {
  return (state.settings.stores || []).slice(0, MAX_PRICE_STORES).map((store) => {
    if (store === "Amazon") return amazonStoreName();
    return store;
  });
}

function platformStoreProvidersForGame(game) {
  const platform = canonicalPlatform(game.platform);
  if (platform === "Switch" || platform === "Switch 2") return [nintendoStoreName()];
  if (platform === "PS4" || platform === "PS5") return [playStationStoreName()];
  if (platform === "Steam") return ["Steam"];
  if (["Xbox PC", "Xbox Series", "X360", "XOne"].includes(platform)) return ["Xbox"];
  return [];
}

function currencySymbol() {
  return ({ USD: "$", GBP: "£", JPY: "¥", EUR: "€" })[state.settings.currency] || "€";
}

function amazonStoreName(region = state.settings.region) {
  return ({
    US: "Amazon.com", UK: "Amazon.co.uk", IT: "Amazon.it", IE: "Amazon.ie", FR: "Amazon.fr", JP: "Amazon.co.jp", MX: "Amazon.com.mx",
  })[region] || "Amazon.es";
}

function nintendoStoreName(region = state.settings.region) {
  const regional = {
    US: "Nintendo US", UK: "Nintendo UK", IT: "Nintendo Italia", IE: "Nintendo Ireland", FR: "Nintendo France", PT: "Nintendo Portugal", JP: "Nintendo Japan", MX: "Nintendo Mexico",
  }[region];
  if (regional) return regional;
  if (region === "US") return "Nintendo US";
  if (region === "UK") return "Nintendo UK";
  return "Nintendo España";
}

function playStationStoreName(region = state.settings.region) {
  const regional = {
    US: "PlayStation US", UK: "PlayStation UK", IT: "PlayStation Italia", IE: "PlayStation Ireland", FR: "PlayStation France", PT: "PlayStation Portugal", JP: "PlayStation Japan", MX: "PlayStation Mexico",
  }[region];
  if (regional) return regional;
  if (region === "US") return "PlayStation US";
  if (region === "UK") return "PlayStation UK";
  return "PlayStation España";
}

function amazonSearchUrl(query, region = state.settings.region) {
  const regionalHost = {
    US: "www.amazon.com", UK: "www.amazon.co.uk", IT: "www.amazon.it", IE: "www.amazon.ie", FR: "www.amazon.fr", JP: "www.amazon.co.jp", MX: "www.amazon.com.mx",
  }[region];
  if (regionalHost) return `https://${regionalHost}/s?k=${query}`;
  if (region === "US") return `https://www.amazon.com/s?k=${query}`;
  if (region === "UK") return `https://www.amazon.co.uk/s?k=${query}`;
  return `https://www.amazon.es/s?k=${query}`;
}

function ebaySearchUrl(query, region = state.settings.region) {
  const host = ({ US: "www.ebay.com", UK: "www.ebay.co.uk", IT: "www.ebay.it", IE: "www.ebay.ie", FR: "www.ebay.fr", JP: "www.ebay.com", MX: "www.ebay.com" })[region] || "www.ebay.es";
  return `https://${host}/sch/i.html?_nkw=${query}&LH_BIN=1`;
}

function nintendoSearchUrl(query, region = state.settings.region) {
  const locale = ({ US: "us", UK: "en-gb", IE: "en-gb", IT: "it-it", FR: "fr-fr", PT: "pt-pt", JP: "jp", MX: "es-mx" })[region];
  if (locale === "fr-fr") return `https://www.nintendo.com/fr-fr/Rechercher/Rechercher-299117.html?q=${query}`;
  if (locale === "pt-pt") return `https://www.nintendo.com/pt-pt/Pesquisar/Pesquisar-299117.html?q=${query}`;
  if (locale === "jp") return `https://www.nintendo.com/jp/search/?q=${query}`;
  if (locale === "es-mx") return `https://www.nintendo.com/es-mx/search/?q=${query}`;
  if (locale === "it-it") return `https://www.nintendo.com/it-it/Cerca/Cerca-299117.html?q=${query}`;
  if (locale === "en-gb") return `https://www.nintendo.com/en-gb/Search/Search-299117.html?q=${query}`;
  if (region === "US") return `https://www.nintendo.com/us/search/?q=${query}`;
  if (region === "UK") return `https://www.nintendo.com/en-gb/Search/Search-299117.html?q=${query}`;
  return `https://www.nintendo.com/es-es/Buscar/Buscar-299117.html?q=${query}&f=147394-86`;
}

function playStationSearchUrl(query, region = state.settings.region) {
  const locale = ({ US: "en-us", UK: "en-gb", IE: "en-ie", IT: "it-it", FR: "fr-fr", PT: "pt-pt", JP: "ja-jp", MX: "es-mx" })[region];
  if (locale) return `https://www.playstation.com/${locale}/search/?q=${query}`;
  if (region === "US") return `https://www.playstation.com/en-us/search/?q=${query}`;
  if (region === "UK") return `https://www.playstation.com/en-gb/search/?q=${query}`;
  return `https://www.playstation.com/es-es/search/?q=${query}`;
}

function xboxSearchUrl(query, region = state.settings.region) {
  const locale = ({ US: "en-US", UK: "en-GB", IE: "en-ie", IT: "it-IT", FR: "fr-FR", PT: "pt-PT", JP: "ja-JP", MX: "es-MX" })[region] || "es-ES";
  return `https://www.xbox.com/${locale}/search?q=${query}`;
}

function storeIcon(store) {
  const normalizedStore = normalizeTag(store);
  if (isPlayasiaStore(store)) return "assets/stores/playasia.ico";
  if (store.startsWith("Amazon")) return "assets/stores/amazon.ico";
  if (store === "eBay") return "https://www.ebay.com/favicon.ico";
  if (isKickstarterStore(store)) return "https://www.kickstarter.com/favicon.ico";
  if (store === "Xtralife") return "assets/stores/xtralife.ico";
  if (store === "GAME.es") return "assets/stores/game.ico";
  if (store === "Retro Island NY") return "assets/stores/retroisland.png";
  if (normalizedStore === "limitedrun" || normalizedStore === "limitedrungames" || normalizedStore === "lrg") return "assets/stores/limited-run-games.png";
  if (normalizedStore === "squareenix" || normalizedStore === "squareenixstore") return "assets/stores/square-enix-store.png";
  if (store === "GameStop") return "https://www.gamestop.com/favicon.ico";
  if (store === "Walmart") return "https://www.walmart.com/favicon.ico";
  if (store.startsWith("Nintendo")) return "assets/sites/nintendo.png";
  if (store.startsWith("PlayStation")) return "assets/sites/playstation.png";
  if (store === "Steam") return "assets/sites/steam.png";
  if (store === "Xbox") return "assets/platforms/xbox.png";
  return "";
}

function syncEditFieldIcons() {
  syncPlatformInputIcon();
  syncGamelistEntitlementEditor();
  syncGameEditorCover();
  syncStoreInputIcon(el.fields.preorderStore, el.preorderStoreFieldIcon);
  syncStoreInputIcon(el.fields.preferredStore, el.preferredStoreFieldIcon);
}

function syncGameEditorCover() {
  const image = document.querySelector("#gameEditorCoverPreview");
  if (!image) return;
  const source = el.fields.cover.value.trim();
  image.hidden = !source;
  if (source) image.src = coverDisplayUrl(source);
  else image.removeAttribute("src");
  image.onerror = () => { image.hidden = true; };
}

function syncPlatformInputIcon() {
  const raw = String(el.fields.platform?.value || "").trim();
  const platform = canonicalPlatform(raw) || raw;
  const icon = platform && platformLogo(platform);
  setLeadingFieldIcon(el.platformFieldIcon, icon && icon !== "assets/branding/Icon.png" ? icon : "", platformDisplayName(platform));
}

function syncStoreInputIcon(input, slot) {
  syncStoreFieldIcon(input, slot);
}

function isKickstarterStore(store) {
  return ["kickstarter", "kickstater", "kicstarter", "kickstart"].includes(normalizeTag(store));
}

function setLeadingFieldIcon(slot, icon, title = "", extraClass = "") {
  const wrapper = slot?.closest?.(".icon-input");
  if (!slot || !wrapper) return;
  const baseClasses = String(slot.dataset.baseClass || slot.className || "field-leading-icon").split(/\s+/).filter(Boolean);
  slot.dataset.baseClass = baseClasses.join(" ");
  slot.className = unique([...baseClasses, ...String(extraClass || "").split(/\s+/).filter(Boolean)]).join(" ");
  wrapper.classList.toggle("has-icon", Boolean(icon));
  slot.title = icon ? title : "";
  slot.innerHTML = icon ? `<img src="${escapeHtml(icon)}" alt="" decoding="async">` : "";
}

function releaseStatus(game, options = {}) {
  return activityReleaseStatus(game, options);
}

function dateOnly(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const iso = value.match(/\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function newGameShouldBeUpcoming() {
  const releaseDate = dateOnly(el.fields.releaseDate.value);
  const futureRelease = Boolean(releaseDate) && new Date(`${releaseDate}T00:00:00`).getTime() > new Date().setHours(0, 0, 0, 0);
  return futureRelease || Boolean(el.preorderCheck?.checked || el.fields.preorderStore.value.trim());
}

function markNewGameListTouched() {
  if (state.editingId) return;
  newGameListTouched = true;
  syncNewGameRequiredHighlights();
}

function syncGameAddTargetPicker() {
  const picker = el.gameAddTargetPicker;
  const isNewGame = !state.editingId && el.dialog.classList.contains("is-new-game");
  const collectingSection = document.querySelector("#collectingFormSection");
  const controls = document.querySelector("#gameListControls");
  picker.hidden = isNewGame && state.addDestination !== "gamelist";
  controls.hidden = picker.hidden;
  if (isNewGame) {
    if (controls.parentElement !== el.form || el.gameAddDestinationPicker.nextElementSibling !== controls) {
      el.form.insertBefore(controls, el.gameAddDestinationPicker.nextSibling);
    }
  } else {
    const grid = collectingSection.querySelector(".collection-form-grid");
    const owners = grid.querySelector(".owners-field");
    if (controls.parentElement !== grid || controls.nextElementSibling !== owners) grid.insertBefore(controls, owners);
  }
  syncGamePreorderStreamLayout();
  syncGameListSlider(picker, el.fields.section.value);
  syncGameDialogSaveButtons();
}

function syncGameDialogSaveButtons() {
  const isNewGame = !state.editingId && el.dialog.classList.contains("is-new-game");
  const saveLabel = !isNewGame
    ? "Save"
    : state.addDestination === "shelf"
      ? "Add to Shelf"
      : ["upcoming", "wanted"].includes(el.fields.section.value)
        ? "Add game"
        : "Add to Gamelist";
  [el.gameDialogSaveButton, el.gameDialogBottomSaveButton].forEach((button) => {
    if (!button) return;
    button.dataset.i18n = saveLabel;
    button.textContent = tt(saveLabel);
  });
}

function syncGamePreorderStreamLayout() {
  const editing = Boolean(state.editingId);
  const ratingSection = el.playingRatingGrid?.closest(".rating-section");
  if (ratingSection) ratingSection.hidden = ["wanted", "upcoming"].includes(el.fields.section.value);
  const { isBacklog } = syncGameListControls({
    active: editing || state.addDestination !== "shelf",
    section: el.fields.section.value,
    preorderCheck: el.preorderCheck,
    preorderStore: el.fields.preorderStore,
    preorderField: el.preorderStoreField,
    preorderRow: el.preorderCheck.closest(".game-preorder-control"),
    streamRow: document.querySelector("#gamePreorderStreamRow"),
    streamInput: el.fields.stream,
    hasTwitchAccount: Boolean(cleanTwitchUser(state.settings.twitchUser)),
    editing,
    playingGrid: document.querySelector("#playingFormSection .playing-form-grid"),
  });
  if (isBacklog) {
    syncStoreInputIcon(el.fields.preorderStore, el.preorderStoreFieldIcon);
  }
}

function syncGameAddDestination() {
  const picker = el.gameAddDestinationPicker;
  const isNewGame = !state.editingId && el.dialog.classList.contains("is-new-game");
  const shelfTarget = isNewGame && state.addDestination === "shelf";
  picker.hidden = !isNewGame;
  el.dialog.classList.toggle("shelf-destination-selected", shelfTarget);
  picker.querySelectorAll("[data-game-destination]").forEach((button) => {
    const selected = button.dataset.gameDestination === state.addDestination;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  const options = picker.querySelector(".shelf-gamelist-target-options");
  const activeButton = picker.querySelector(`[data-game-destination="${state.addDestination}"]`);
  options.style.setProperty("--target-count", "2");
  if (activeButton) requestAnimationFrame(() => {
    options.style.setProperty("--target-left", `${activeButton.offsetLeft}px`);
    options.style.setProperty("--target-width", `${activeButton.offsetWidth}px`);
  });
  syncGameDialogSaveButtons();
  el.dialogTitle.textContent = !isNewGame
    ? tt("Edit game")
    : state.addDestination === "gamelist" && el.preorderCheck?.checked
      ? tt("Add a game preorder")
      : el.fields.digital.checked
        ? tt("Add a digital game")
        : shelfTarget
          ? tt("Add to Shelf")
          : tt("Add to Gamelist");
  syncGameAddTargetPicker();
}

function syncNewGameRequiredHighlights() {
  syncGameAddTargetPicker();
  const isNewGame = !state.editingId && el.dialog.classList.contains("is-new-game");
  el.dialog.classList.toggle("needs-title-field", isNewGame && !el.fields.title.value.trim());
  el.dialog.classList.toggle("needs-platform-field", isNewGame && !el.fields.platform.value.trim());
  el.dialog.classList.toggle("needs-release-date-field", isNewGame && !el.fields.releaseDate.value);
  el.dialog.classList.toggle("needs-list-field", isNewGame && !newGameListTouched);
}

function syncNewGameUpcomingSection() {
  if (state.editingId) return;
  if (newGameShouldBeUpcoming()) el.fields.section.value = "upcoming";
  else if (el.fields.releaseDate.value && el.fields.section.value === "upcoming") el.fields.section.value = "wanted";
  syncStyledSelect(el.fields.section, { activeValue: null });
  syncDialogPriceVisibility();
  syncNewGameRequiredHighlights();
}

function shouldCreatePreorderCalendarEvent(existing, game) {
  const releaseDate = dateOnly(game?.releaseDate);
  const existingReleaseDate = dateOnly(existing?.releaseDate);
  const preorderStore = String(game?.preorderStore || "").trim();
  const existingPreorderStore = String(existing?.preorderStore || "").trim();
  return Boolean(game?.preorderStore)
    && !String(game.releaseText || "").trim()
    && validReleaseDate(releaseDate)
    && (!existingPreorderStore || existingPreorderStore !== preorderStore || !existingReleaseDate || existingReleaseDate !== releaseDate);
}

async function createPreorderCalendarEvent(game) {
  const password = sessionStorage.getItem(`${SESSION_KEY}:password`) || "";
  try {
    const response = await fetch("/api/calendar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-edit-password": password,
      },
      body: JSON.stringify({ game }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      throw new Error(data.detail || data.error || "Google Calendar sync failed.");
    }
    if (data.created) showToast(tt("Google Calendar preorder event created."));
    else if (data.skipped) showToast(tt("Google Calendar skipped this preorder."), "error");
  } catch (error) {
    console.warn("Google Calendar preorder sync failed.", error);
    showToast(tt("Google Calendar preorder sync failed."), "error");
  }
}

function formatShortDate(value) {
  const date = dateOnly(value);
  return formatPillDate(date);
}

function formatLongDate(value) {
  const date = dateOnly(value);
  return formatPillDate(date);
}

function formatPillDate(value) {
  const date = dateOnly(value);
  if (!date) return "";
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat(currentLanguage(), { month: "short", day: "2-digit", year: "numeric" }).format(parsed);
}

async function openEditor(id = "") {
  if (!await ensureEditMode()) return;
  if (!id) return openGameAddFlow();
  const playingSection = el.form.querySelector("#playingFormSection");
  const collectingSection = el.form.querySelector("#collectingFormSection");
  if (playingSection && collectingSection) {
    el.form.insertBefore(id ? playingSection : collectingSection, id ? collectingSection : playingSection);
  }
  state.editingId = id;
  state.addDestination = "gamelist";
  state.pendingDescription = "";
  const game = state.games.find((item) => item.id === id) || blankGame();
  newGameListTouched = Boolean(id);
  el.dialogTitle.textContent = id ? tt("Edit game") : tt("Add game");
  const saveLabel = id ? "Save" : "Add to Gamelist";
  el.gameDialogSaveButton.dataset.i18n = saveLabel;
  el.gameDialogSaveButton.textContent = tt(saveLabel);
  el.gameDialogBottomSaveButton.dataset.i18n = saveLabel;
  el.gameDialogBottomSaveButton.textContent = tt(saveLabel);
  el.dialog.classList.toggle("is-new-game", !id);
  el.deleteButton.hidden = !id;
  el.lookupInput.closest("label").hidden = false;
  el.lookupButton.hidden = false;
  el.lookupInput.closest(".lookup-row").hidden = false;
  el.lookupResults.hidden = false;
  el.lookupResults.innerHTML = "";
  el.lookupInput.value = game.title || "";
  el.fields.id.value = game.id || "";
  el.fields.title.value = game.title || "";
  el.fields.platform.value = platformDisplayName(game.platform || "");
  el.fields.dlc.checked = Boolean(game.dlc);
  el.fields.psPlus.checked = Boolean(game.psPlus);
  el.fields.gamesWithGold.checked = Boolean(game.gamesWithGold);
  el.fields.section.value = game.section === "new" ? "backlog" : game.section || "wanted";
  el.fields.releaseDate.value = game.releaseDate || "";
  el.fields.releaseText.value = game.releaseText || "";
  el.fields.length.value = game.lengthHours || "";
  el.fields.startedAt.value = dateOnly(game.startedAt);
  el.fields.completedAt.value = dateOnly(game.completedAt);
  el.fields.finishHours.value = game.finishHours || "";
  el.fields.replayCount.value = game.replayCount || "";
  setRatingInputs(el.playingRatingGrid, game.ratings);
  el.fields.platinum.checked = Boolean(game.platinum);
  el.fields.preorderStore.value = game.preorderStore || "";
  if (el.preorderCheck) el.preorderCheck.checked = Boolean(game.preorderStore);
  if (el.preorderStoreField) el.preorderStoreField.hidden = !game.preorderStore;
  el.fields.preferredStore.value = game.preferredStore || "";
  el.fields.owners.value = ownerTags(game).join(", ");
  el.fields.statuses.value = gameStatuses(game).join(", ");
  el.fields.digital.checked = Boolean(game.digital || game.dlc);
  if (el.fields.emulator) el.fields.emulator.checked = Boolean(game.emulator);
  el.fields.coop.checked = Boolean(game.coop);
  if (el.fields.multiplayer) el.fields.multiplayer.checked = Boolean(game.multiplayer || game.coop);
  if (el.fields.stream) el.fields.stream.checked = Boolean(game.stream);
  el.fields.playing.checked = Boolean(game.playing);
  el.fields.genres.value = (game.genres || []).join(", ");
  el.fields.trophyName.value = game.trophyName || "";
  el.fields.developer.value = game.developer || "";
  el.fields.publisher.value = game.publisher || "";
  el.fields.description.value = game.description || "";
  el.fields.igdbUrl.value = game.igdbUrl || "";
  el.fields.hltbUrl.value = game.hltbUrl || game.howLongToBeatUrl || "";
  el.fields.trailerUrl.value = game.trailerUrl || "";
  el.fields.keyArt.value = game.keyArt || "";
  el.fields.playstationUrl.value = game.storeLinks?.playstation || "";
  el.fields.nintendoUrl.value = game.storeLinks?.nintendo || "";
  el.fields.xboxUrl.value = game.storeLinks?.xbox || "";
  el.fields.steamUrl.value = game.storeLinks?.steam || "";
  el.fields.cover.value = game.cover || "";
  if (el.fields.notes) el.fields.notes.value = game.notes || "";
  syncEditFieldIcons();
  requestAnimationFrame(syncEditFieldIcons);
  window.setTimeout(syncEditFieldIcons, 0);
  syncGamelistEntitlementEditor();
  syncGameAddDestination();
  syncDialogPriceVisibility();
  syncStyledSelect(el.fields.section, { activeValue: null });
  syncNewGameRequiredHighlights();
  gameEditorDirty = false;
  newGameEditorContentBaseline = gameEditorContentSnapshot();
  pauseAllPlayingTrailers();
  el.dialog.showModal();
  syncScrollLock();
}

function openGameAddFlow(options = {}) {
  const section = options.section || (["backlog", "upcoming", "wanted"].includes(state.mobileSection) ? state.mobileSection : "collection");
  const addToBacklog = section === "backlog" && !options.miniGamelistImport;
  const collection = ["collection", "backlog"].includes(section);
  return openSharedAddGame({ ...options, addToBacklog, section: section === "collection" ? "backlog" : section, target: collection && !addToBacklog ? "shelf" : "gamelist", digital: options.digital ?? (state.mobileSection === "shelf" && collectionMedia === "digital" && state.settings.shelfDigitalGames === true), settings: state.settings }, {
    beforeOpen: pauseAllPlayingTrailers,
    afterSave: async result => {
      if (result.target === "shelf" && result.change?.patch && collectionData) {
        try {
          collectionData = { ...applyDataPatch(collectionData, result.change.patch, shelfShape), updatedAt: result.change.updatedAt };
          collectionDataSignature = "";
          void invalidateCollectionCache("/api/shelf");
          if (result.change.linked) await pullCloudData();
          syncCollectionWorkspace();
          renderFilters();
          renderMobileTabs();
        } catch {
          await Promise.all([pullCloudData(), refreshCollectionData()]);
          render();
        }
      } else {
        await Promise.all([pullCloudData(), refreshCollectionData()]);
        render();
      }
      showToast(tt(result.target === "shelf" ? "Added to Shelf." : "Added to Gamelist."));
    },
    afterClose: syncScrollLock,
  });
}

async function addGameFromSearch(query, section = "wanted") {
  if (!await ensureEditMode()) return;
  return openGameAddFlow({ query: String(query || "").trim(), section });
}

function blankGame() {
  const createdAt = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "",
    platform: "",
    dlc: false,
    psPlus: false,
    gamesWithGold: false,
    section: "wanted",
    releaseDate: "",
    releaseText: "",
    releaseRefreshLocked: false,
    lengthHours: null,
    finishHours: 0,
    ratings: normalizeGameRatings(),
    notes: "",
    description: "",
    statuses: [],
    digital: false,
    emulator: false,
    coop: false,
    multiplayer: false,
    stream: false,
    platinum: false,
    playing: false,
    replayCount: 0,
    startedAt: "",
    genres: [],
    trophyName: "",
    developer: "",
    publisher: "",
    igdbUrl: "",
    hltbUrl: "",
    trailerUrl: "",
    steamAppId: "",
    storeLinks: { playstation: "", nintendo: "", xbox: "", steam: "" },
    owners: [state.settings.defaultOwner || DEFAULT_SETTINGS.defaultOwner],
    preorderStore: "",
    preferredStore: "",
    cover: "",
    prices: [],
    order: nextOrder("wanted"),
    completedAt: "",
    createdAt,
    editedAt: createdAt,
    updatedAt: createdAt,
  };
}

async function saveFromForm(event) {
  event.preventDefault();
  const existing = state.games.find((game) => game.id === el.fields.id.value);
  const game = await saveCurrentFormGame();
  if (!game) return;
  gameEditorDirty = false;
  state.finishSetupId = "";
  el.dialog.close();
  if (shouldCreatePreorderCalendarEvent(existing, game)) {
    await createPreorderCalendarEvent(game);
  }
  refreshPricesForGame(game.id, { silent: true });
}

function requestGameEditorClose() {
  if (shouldConfirmGameEditorClose()) {
    showGameEditorUnsavedDialog();
    return;
  }
  el.dialog.close();
}

function shouldConfirmGameEditorClose() {
  return gameEditorDirty && (Boolean(state.editingId) || gameEditorContentSnapshot() !== newGameEditorContentBaseline);
}

function gameEditorContentSnapshot() {
  return JSON.stringify([...el.form.querySelectorAll("input, textarea, select")]
    .filter((field) => !["checkbox", "radio", "button", "submit", "reset"].includes(field.type))
    .filter((field) => field.id !== "gameId" && field.id !== "sectionInput" && !field.matches(".list-field"))
    .map((field) => [field.id || field.name, field.type, field.value]));
}

function showGameEditorUnsavedDialog() {
  document.querySelector("#editorUnsavedDialog")?.showModal();
}

async function saveCurrentFormGame() {
  const id = el.fields.id.value || crypto.randomUUID();
  const existing = state.games.find((game) => game.id === id);
  const completedAt = el.fields.completedAt.value || "";
  const replayInput = el.fields.replayCount.value.trim();
  const replayCount = replayInput ? replayCountValue(replayInput) : (!existing ? nextReplayCountForTitle(el.fields.title.value.trim(), id) : 0);
  const platinum = el.fields.platinum.checked;
  const effectiveCompletedAt = completedAt || (platinum ? todayDate() : "");
  const playing = el.fields.playing.checked && !effectiveCompletedAt;
  const finishingSetup = existing?.section === "new" && state.finishSetupId === id;
  const preorderStore = el.fields.preorderStore.value.trim();
  const requestedSection = !existing && newGameShouldBeUpcoming() ? "upcoming" : el.fields.section.value;
  const section = playing || replayCount || finishingSetup
    ? "backlog"
    : preorderStore && requestedSection === "wanted" ? "upcoming" : requestedSection;
  const startedAt = el.fields.startedAt.value || (playing && !existing?.playing && !existing?.startedAt ? todayDate() : "");
  const trailerUrl = el.fields.trailerUrl.value.trim();
  const trailerUrlRemoved = !trailerUrl && Boolean(existing?.trailerUrl || existing?.trailerUrlRemoved);
  const releaseDate = el.fields.releaseDate.value;
  const releaseText = el.fields.releaseText.value.trim();
  const releaseTime = releaseDate ? new Date(`${releaseDate}T00:00:00`).getTime() : NaN;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const manualUpcomingPastRelease = section === "upcoming"
    && !preorderStore
    && Number.isFinite(releaseTime)
    && releaseTime <= today.getTime();
  const releaseRefreshLocked = Boolean(existing) && (
    manualUpcomingPastRelease
    || (
      section === "upcoming"
      && !preorderStore
      && !releaseDate
      && !releaseText
      && Boolean(existing.releaseDate || existing.releaseText || existing.releaseRefreshLocked)
    )
  );
  const editedAt = new Date().toISOString();
  const game = {
    ...(existing || blankGame()),
    id,
    ...(section === "backlog" && existing && existing.section !== "backlog" ? { backlogAddedAt: editedAt } : {}),
    preorderNewAddition: finishingSetup ? false : Boolean(existing?.preorderNewAddition),
    title: el.fields.title.value.trim(),
    platform: canonicalPlatform(el.fields.platform.value),
    dlc: el.fields.dlc.checked,
    psPlus: (el.fields.digital.checked || el.fields.dlc.checked) && ["PS3", "PS4", "PS5"].includes(canonicalPlatform(el.fields.platform.value)) && el.fields.psPlus.checked,
    gamesWithGold: (el.fields.digital.checked || el.fields.dlc.checked) && ["X360", "XOne"].includes(canonicalPlatform(el.fields.platform.value)) && el.fields.gamesWithGold.checked,
    section,
    releaseDate,
    releaseText,
    releaseRefreshLocked,
    lengthHours: approximatePlaytimeHours(el.fields.length.value) || null,
    finishHours: finishHoursValue(el.fields.finishHours.value),
    ratings: ratingInputsValue(el.playingRatingGrid),
    startedAt,
    completedAt: effectiveCompletedAt,
    preorderStore,
    preferredStore: el.fields.preferredStore.value.trim(),
    owners: ownerInputValues(el.fields.owners.value),
    statuses: listFrom(el.fields.statuses.value).map(canonicalStatus).filter(Boolean),
    digital: el.fields.dlc.checked || el.fields.digital.checked,
    emulator: Boolean(el.fields.emulator?.checked),
    coop: el.fields.coop.checked,
    multiplayer: Boolean(el.fields.multiplayer?.checked || el.fields.coop.checked),
    stream: Boolean(el.fields.stream?.checked),
    platinum,
    playing,
    replayCount,
    genres: listFrom(el.fields.genres.value),
    trophyName: el.fields.trophyName.value.trim(),
    developer: el.fields.developer.value.trim(),
    publisher: el.fields.publisher.value.trim(),
    description: el.fields.description.value.trim() || state.pendingDescription || existing?.description || "",
    igdbUrl: el.fields.igdbUrl.value.trim(),
    hltbUrl: normalizeGuideUrl(el.fields.hltbUrl.value),
    trailerUrl,
    trailerUrlRemoved,
    steamAppId: steamAppIdFromUrl(el.fields.steamUrl.value),
    storeLinks: {
      playstation: el.fields.playstationUrl.value.trim(),
      nintendo: el.fields.nintendoUrl.value.trim(),
      xbox: el.fields.xboxUrl.value.trim(),
      steam: el.fields.steamUrl.value.trim(),
    },
    cover: el.fields.cover.value.trim(),
    keyArt: el.fields.keyArt.value.trim(),
    notes: el.fields.notes ? el.fields.notes.value.trim() : existing?.notes || "",
    order: existing?.section === section ? existing.order : nextOrder(section),
    editedAt,
    updatedAt: editedAt,
  };
  if (game.section === "backlog") game.prices = [];
  await normalizeGameBeforeSave(game);
  if (!await upsertGame(game)) return null;
  el.fields.id.value = game.id;
  el.fields.section.value = game.section;
  syncDialogPriceVisibility();
  return game;
}

function syncDialogPriceVisibility() {
  const draft = {
    section: el.fields.section.value,
    platform: el.fields.platform.value,
    digital: el.fields.dlc.checked || el.fields.digital.checked,
  };
  if (el.pricesButton) el.pricesButton.hidden = draft.section === "backlog" || !priceProvidersForGame(draft).length;
  syncGameAddTargetPicker();
}

function syncDlcDigital() {
  el.fields.digital.checked = el.fields.dlc.checked;
  if (!el.fields.digital.checked) {
    el.fields.psPlus.checked = false;
    el.fields.gamesWithGold.checked = false;
  }
  syncDialogPriceVisibility();
  syncGamelistEntitlementEditor();
  syncGameAddDestination();
}

function syncGamelistEntitlementEditor() {
  const platform = canonicalPlatform(el.fields.platform.value);
  const digital = el.fields.digital.checked || el.fields.dlc.checked;
  el.dialog.classList.toggle("show-psplus-check", digital && ["PS3", "PS4", "PS5"].includes(platform));
  el.dialog.classList.toggle("show-games-with-gold-check", digital && ["X360", "XOne"].includes(platform));
  el.form.querySelector(".unified-game-editor-grid").classList.toggle("has-editor-entitlement", digital && ["PS3", "PS4", "PS5", "X360", "XOne"].includes(platform));
}

function syncReplaySection() {
  if (!replayCountValue(el.fields.replayCount.value)) return;
  el.fields.section.value = "backlog";
  syncDialogPriceVisibility();
}

function upsertGame(game) {
  game = normalizeGameRecord(game);
  const index = state.games.findIndex((item) => item.id === game.id);
  if (index >= 0) state.games[index] = game;
  else state.games.push(game);
  persistLocal();
  return persistCloud();
}

function markGameEdited(game, timestamp = new Date().toISOString()) {
  game.editedAt = timestamp;
  game.updatedAt = timestamp;
  return game;
}

function moveToBacklog(id) {
  if (!state.canEdit) return;
  const game = getGame(id);
  if (!game) return;
  const skipCollectingInfo = Boolean(game.digital || game.dlc) && state.settings.shelfDigitalGames !== true;
  if (["upcoming", "wanted"].includes(game.section) && !skipCollectingInfo) {
    void openGameAddFlow({
      query: game.title,
      platform: game.platform || "",
      shelfGameId: game.shelfId ? String(game.shelfId) : "",
      gamelistGameId: game.id,
      gamelistGame: game,
      target: "gamelist",
      section: "backlog",
      miniGamelistImport: true,
      autocomplete: false,
    });
    return;
  }
  const fromShelfAdditions = isShelfNewAddition(game);
  if (game.section !== "backlog") game.backlogAddedAt = new Date().toISOString();
  game.section = "backlog";
  if (fromShelfAdditions) game.acceptedFromShelfAt = new Date().toISOString();
  game.preorderStore = "";
  game.prices = [];
  game.order = nextOrder("backlog");
  markGameEdited(game);
  upsertGame(game);
}

function returnPlayingToBacklog(id) {
  const game = getGame(id);
  if (!game?.playing) return;
  game.playing = false;
  moveToBacklog(id);
}

function startPlaying(id, { stream = false } = {}) {
  if (!state.canEdit) return;
  const game = getGame(id);
  if (!game || game.completedAt) return;
  if (lentCollectionRecordFor(game)) { void returnLentBacklogGame(game); return; }
  if (isShelfNewAddition(game)) game.acceptedFromShelfAt = new Date().toISOString();
  if (["upcoming", "wanted", "new"].includes(game.section)) game.backlogAddedAt = new Date().toISOString();
  game.section = "backlog";
  game.preorderNewAddition = false;
  game.playing = true;
  if (stream) game.stream = true;
  game.startedAt = game.startedAt || todayDate();
  markGameEdited(game);
  upsertGame(game);
  void refreshPlayingKeyArt();
}

function finishSetupGame(id) {
  state.finishSetupId = id;
  openEditor(id);
}

function isShelfNewAddition(game) {
  return Boolean(game?.section === "new" && game.shelfId);
}

async function completeGame(id) {
  const game = getGame(id);
  if (!game?.playing) return;
  const linkedPlaytime = await linkedPlatformPlaytimeHours(game);
  const finishHours = await requestFinishHours(game, { suggestedHours: linkedPlaytime });
  if (finishHours === undefined) return;
  game.startedAt = game.startedAt || todayDate();
  game.completedAt = todayDate();
  if (finishHours.finishHours !== null) game.finishHours = finishHours.finishHours;
  game.ratings = finishHours.ratings;
  game.coop = finishHours.coop;
  game.multiplayer = finishHours.multiplayer || finishHours.coop;
  game.platinum = finishHours.platinum;
  game.playing = false;
  markGameEdited(game);
  upsertGame(game);
}

async function completeGameWithTrophy(id) {
  const game = getGame(id);
  if (!game?.playing) return;
  const linkedPlaytime = await linkedPlatformPlaytimeHours(game);
  const finishHours = await requestFinishHours(game, { platinum: true, suggestedHours: linkedPlaytime });
  if (finishHours === undefined) return;
  game.startedAt = game.startedAt || todayDate();
  game.completedAt = game.completedAt || todayDate();
  if (finishHours.finishHours !== null) game.finishHours = finishHours.finishHours;
  game.ratings = finishHours.ratings;
  game.coop = finishHours.coop;
  game.multiplayer = finishHours.multiplayer || finishHours.coop;
  game.playing = false;
  game.platinum = finishHours.platinum;
  markGameEdited(game);
  upsertGame(game);
}

async function linkedPlatformPlaytimeHours(game) {
  try {
    if (isNintendoPlayActivityGame(game)) {
      const params = new URLSearchParams({ title: game.title || "", platform: canonicalPlatform(game.platform) });
      const lookupUrl = new URL(`/api/nintendo-playtime?${params}`, window.location.origin).href;
      console.debug("[playtime] Nintendo lookup URL:", lookupUrl);
      const response = await fetch(lookupUrl, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json();
      const hours = Number(data.playtimeHours);
      return Number.isFinite(hours) && hours > 0 ? Math.ceil(hours) : null;
    }
    if (isPcGame(game) && state.settings.steamUser) {
      const appId = steamAppIdFor(game);
      if (!appId) return null;
      const params = achievementParams({ owned: "1" });
      params.set("user", state.settings.steamUser);
      const lookupUrl = new URL(`/api/steam-achievements?${params}`, window.location.origin).href;
      console.debug("[playtime] Steam lookup URL:", lookupUrl);
      const response = await fetch(lookupUrl, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json();
      const match = (data.ownedGames || []).find((item) => cleanSteamAppId(item.appId) === appId);
      const minutes = Number(match?.playtimeForever);
      return Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes / 60) : null;
    }
    if (isPlayStationGame(game) && state.settings.psnUser) {
      const params = achievementParams({ playtime: "1" });
      params.set("user", state.settings.psnUser);
      const lookupUrl = new URL(`/api/achievements?${params}`, window.location.origin).href;
      console.debug("[playtime] PlayStation lookup URL:", lookupUrl);
      const response = await fetch(lookupUrl, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json();
      const wantedTitle = trophySearchTitle(game);
      const matches = (data.playedGames || []).map((played) => ({
        played,
        score: psnTitleMatchScore(wantedTitle, played.title)
          + (psnPlatformMatchScore(game.platform, played.platform) || 0),
        platformMatch: Boolean(played.platform) && psnPlatformMatchScore(game.platform, played.platform) !== null,
      })).filter((item) => item.platformMatch && item.score >= 75).sort((a, b) => b.score - a.score);
      const duration = psnIsoDurationHours(matches[0]?.played?.playDuration);
      return duration > 0 ? Math.round(duration) : null;
    }
    if (isMicrosoftAchievementGame(game) && state.settings.microsoftUser) {
      let xboxGame = matchedXboxGame(game);
      if (!xboxGame) {
        const xboxData = await fetchXboxActivity();
        const wantedTitle = trophySearchTitle(game);
        xboxGame = (xboxData.games || [])
          .map((candidate) => ({ candidate, titleScore: psnTitleMatchScore(wantedTitle, candidate.title), platformScore: xboxPlatformMatchScore(game.platform, candidate.platform) }))
          .filter((item) => item.titleScore && item.platformScore !== null && item.titleScore + item.platformScore >= 75)
          .sort((a, b) => (b.titleScore + b.platformScore) - (a.titleScore + a.platformScore))[0]?.candidate || null;
      }
      if (!xboxGame?.titleId) return null;
      const params = achievementParams({ playtime: "1", titleId: xboxGame.titleId });
      params.set("user", state.settings.microsoftUser);
      const lookupUrl = new URL(`/api/xbox-achievements?${params}`, window.location.origin).href;
      console.debug("[playtime] Xbox lookup URL:", lookupUrl);
      const response = await fetch(lookupUrl, { cache: "no-store" });
      if (!response.ok) return null;
      const data = await response.json();
      const hours = Number(data.playtimeHours);
      return Number.isFinite(hours) && hours > 0 ? Math.round(hours) : null;
    }
    return null;
  } catch {
    return null;
  }
}

function psnIsoDurationHours(value) {
  const match = String(value || "").match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i);
  if (!match) return 0;
  return ((Number(match[1]) || 0) * 24 + (Number(match[2]) || 0))
    + (Number(match[3]) || 0) / 60
    + (Number(match[4]) || 0) / 3600;
}

function requestFinishHours(game, options = {}) {
  if (!el.finishTimeDialog || !el.finishTimeForm || !el.finishTimeInput) {
    return Promise.resolve({ finishHours: null, ratings: normalizeGameRatings(game?.ratings), coop: Boolean(game?.coop), multiplayer: Boolean(game?.multiplayer || game?.coop), platinum: Boolean(options.platinum || game?.platinum) });
  }
  const current = finishHoursValue(game?.finishHours);
  state.finishTimeGameId = game?.id || "";
  const suggested = finishHoursValue(options.suggestedHours);
  el.finishTimeInput.value = current ? String(current) : suggested ? String(suggested) : "";
  if (el.finishCoopInput) el.finishCoopInput.checked = Boolean(game?.coop);
  if (el.finishMultiplayerInput) el.finishMultiplayerInput.checked = Boolean(game?.multiplayer || game?.coop);
  if (el.finishPlatinumInput) el.finishPlatinumInput.checked = Boolean(options.platinum || game?.platinum);
  setRatingInputs(el.finishRatingGrid, game?.ratings);
  if (el.finishTimeError) el.finishTimeError.hidden = true;
  return new Promise((resolve) => {
    const cleanup = () => {
      el.finishTimeForm.removeEventListener("submit", handleSubmit);
      el.finishTimeDialog.removeEventListener("close", handleClose);
    };
    const handleSubmit = (event) => {
      event.preventDefault();
      const value = el.finishTimeInput.value.trim();
      const hours = finishHoursValue(value);
      if (value && !hours) {
        if (el.finishTimeError) el.finishTimeError.hidden = false;
        return;
      }
      cleanup();
      state.finishTimeGameId = "";
      el.finishTimeDialog.close("submit");
      resolve(finishDialogValue(value ? hours : null));
    };
    const handleClose = () => {
      const action = el.finishTimeDialog.returnValue;
      cleanup();
      state.finishTimeGameId = "";
      resolve(action === "skip" ? finishDialogValue(null) : undefined);
    };
    el.finishTimeForm.addEventListener("submit", handleSubmit);
    el.finishTimeDialog.addEventListener("close", handleClose, { once: true });
    el.finishTimeDialog.showModal();
    syncScrollLock();
    requestAnimationFrame(() => el.finishTimeInput.focus());
  });
}

async function refreshPlaytimeIntoInput(button, game, input) {
  if (!game || !input || button?.disabled) return;
  if (button) {
    button.disabled = true;
    button.classList.add("is-refreshing");
  }
  try {
    const hours = await linkedPlatformPlaytimeHours(game);
    if (hours !== null) {
      input.value = String(hours);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      showToast("No playtime was available for this game.", "error");
    }
  } finally {
    if (button) {
      button.disabled = false;
      button.classList.remove("is-refreshing");
    }
  }
}

function finishDialogValue(finishHours) {
  const coop = Boolean(el.finishCoopInput?.checked);
  return {
    finishHours,
    ratings: ratingInputsValue(el.finishRatingGrid),
    coop,
    multiplayer: Boolean(el.finishMultiplayerInput?.checked || coop),
    platinum: Boolean(el.finishPlatinumInput?.checked),
  };
}

function restoreCompletedToBacklog(id) {
  const game = getGame(id);
  if (!game) return;
  game.completedAt = "";
  game.playing = false;
  game.platinum = false;
  game.section = "backlog";
  game.prices = [];
  game.order = nextOrder("backlog");
  markGameEdited(game);
  upsertGame(game);
}

async function deleteCurrentGame() {
  if (state.editingId && await deleteGame(state.editingId)) {
    gameEditorDirty = false;
    el.dialog.close();
  }
}

async function deleteGame(id) {
  if (!state.canEdit) return false;
  const game = getGame(id);
  if (!game) return false;
  if (!await confirmGameDelete(game.title)) return false;
  const deletedAt = new Date().toISOString();
  game.deletedAt = deletedAt;
  markGameEdited(game, deletedAt);
  resetEmptyPlatformFilter();
  upsertGame(game);
  return true;
}

function resetEmptyPlatformFilter() {
  if (state.filters.platform === "all") return;
  const hasMatch = state.games.some((game) => !game.deletedAt && platformFilterGroup(game.platform) === state.filters.platform);
  if (!hasMatch) state.filters.platform = "all";
}

function getGame(id) {
  return state.games.find((game) => game.id === id);
}

function nextOrder(section) {
  return Math.max(-1, ...state.games
    .filter((game) => !game.deletedAt && !game.completedAt && !game.playing && game.section === section)
    .map((game) => Number(game.order) || 0)) + 1;
}

function setupDrag(list, items) {
  items.forEach((item) => {
    if (item.dataset.dragBound === "true") return;
    item.dataset.dragBound = "true";
    item.addEventListener("dragstart", () => {
      state.draggingId = item.dataset.id;
      item.classList.add("dragging");
    });
    item.addEventListener("dragend", () => {
      item.classList.remove("dragging");
      saveSectionOrder(list);
      state.draggingId = "";
    });
    item.addEventListener("dragover", (event) => {
      event.preventDefault();
      const dragging = list.querySelector(".dragging");
      const after = getDragAfterElement(list, event.clientY);
      if (!dragging) return;
      if (after == null) list.insertBefore(dragging, list.querySelector(".list-load-more"));
      else list.insertBefore(dragging, after);
    });
  });
}

function getDragAfterElement(container, y) {
  const items = [...container.querySelectorAll(".game-card:not(.dragging), .game-row:not(.dragging)")];
  return items.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) return { offset, element: child };
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
}

function saveSectionOrder(list) {
  const editedAt = new Date().toISOString();
  let changed = false;
  const visibleIds = [...list.querySelectorAll(".game-card, .game-row")].map(item => item.dataset.id);
  const section = list.dataset.section;
  const ordered = state.games.filter(game => !game.deletedAt
    && (section === "new" ? isNewAdditionGame(game) : game.section === section)
    && !game.completedAt && !game.playing
  ).sort((a, b) => compareGames(a, b, section));
  reorderVisibleItems(ordered, visibleIds).forEach((game, index) => {
    if (!game || game.order === index) return;
    game.order = index;
    markGameEdited(game, editedAt);
    changed = true;
  });
  if (!changed) return;
  persistLocal();
  persistCloud();
}

async function toggleEditMode() {
  if (state.canEdit) {
    state.canEdit = false;
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(`${SESSION_KEY}:password`);
    fetch("/api/auth", { method: "DELETE" }).catch(() => {});
    localStorage.setItem("gamelist-editor-signal", String(Date.now()));
    render();
    return;
  }
  await ensureEditMode();
}

async function hasSharedEditorSession() {
  try {
    const response = await fetch("/api/auth", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

async function syncSharedEditorSession() {
  setSettingsAuthLoading(true);
  const active = await hasSharedEditorSession();
  if (active === state.canEdit) {
    setSettingsAuthLoading(false);
    return;
  }
  state.canEdit = active;
  if (active) sessionStorage.setItem(SESSION_KEY, "true");
  else {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(`${SESSION_KEY}:password`);
  }
  render();
  if (active) maybeShowUpdatesPopup();
}

function setSettingsAuthLoading(loading) {
  document.body.classList.toggle("auth-checking", loading);
  [el.settingsButton, el.mobileDockSettings].forEach((button) => {
    if (!button) return;
    button.disabled = loading;
    if (loading) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  });
}

async function ensureEditMode() {
  if (state.canEdit) return true;
  let showError = false;
  while (!state.canEdit) {
    const password = await requestEditorPassword({ error: showError });
    if (!password) return false;
    setSettingsAuthLoading(true);
    const ok = await verifyPassword(password);
    if (!ok) {
      setSettingsAuthLoading(false);
      showError = true;
      continue;
    }
    state.canEdit = true;
    sessionStorage.setItem(SESSION_KEY, "true");
    sessionStorage.setItem(`${SESSION_KEY}:password`, password);
    localStorage.setItem("gamelist-editor-signal", String(Date.now()));
    render();
    maybeShowUpdatesPopup();
    return true;
  }
  return false;
}

function requestEditorPassword(options = {}) {
  if (!el.authDialog || !el.authForm || !el.authPasswordInput) return Promise.resolve("");
  el.authPasswordInput.value = "";
  if (el.authError) el.authError.hidden = !options.error;
  return new Promise((resolve) => {
    const cleanup = () => {
      el.authForm.removeEventListener("submit", handleSubmit);
      el.authDialog.removeEventListener("close", handleClose);
    };
    const handleSubmit = (event) => {
      event.preventDefault();
      const password = el.authPasswordInput.value;
      cleanup();
      el.authDialog.close("submit");
      resolve(password);
    };
    const handleClose = () => {
      cleanup();
      resolve("");
    };
    el.authForm.addEventListener("submit", handleSubmit);
    el.authDialog.addEventListener("close", handleClose, { once: true });
    el.authDialog.showModal();
    syncScrollLock();
    requestAnimationFrame(() => el.authPasswordInput.focus());
  });
}

async function verifyPassword(password) {
  try {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (response.ok) return true;
  } catch {
    // Local static preview cannot authenticate without the API server.
  }
  return false;
}

async function lookupGame() {
  const query = el.lookupInput.value.trim() || el.fields.title.value.trim();
  if (!query) return;
  el.lookupInput.closest(".lookup-row").hidden = false;
  el.lookupResults.hidden = false;
  showToast(tt("Fetching game info..."));
  el.lookupResults.classList.remove("loaded");
  el.lookupResults.innerHTML = `<div class="empty">${escapeHtml(tt("Searching..."))}</div>`;
  el.lookupResults.classList.add("loaded");
  try {
    const results = await fetchSearchResults(query);
    renderLookupResults(results);
    showToast(results.length ? tt("Found {count} game matches.", { count: results.length }) : tt("No game matches found."));
  } catch {
    renderLookupResults([]);
    showToast(tt("Game info fetch unavailable."), "error");
  }
}

function renderLookupResults(results) {
  el.lookupResults.classList.remove("loaded");
  if (!results.length) {
    el.lookupResults.innerHTML = `<div class="empty">${escapeHtml(tt("No API results yet. You can still fill the game manually."))}</div>`;
    requestAnimationFrame(() => el.lookupResults.classList.add("loaded"));
    return;
  }
  el.lookupResults.innerHTML = "";
  results.slice(0, 10).forEach((result) => {
    const row = document.createElement("div");
    row.className = "lookup-result";
    const igdbRating = igdbRatingBadge(result);
    const publisherDate = lookupPublisherDateLine(result);
    const tags = lookupTagsLine(result);
    const description = previewDescription(result.description || "");
    const matchedTitle = localizedMatchedTitleLine(result);
    row.innerHTML = `
      ${result.cover ? `<img src="${escapeHtml(coverDisplayUrl(result.cover))}" alt="" loading="lazy" decoding="async">` : `<span class="game-editor-search-placeholder" aria-hidden="true"></span>`}
      <div>
        <span class="lookup-result-title"><strong>${escapeHtml(result.title)}</strong>${igdbRating}</span>
        ${matchedTitle ? `<p>${escapeHtml(matchedTitle)}</p>` : ""}
        ${publisherDate ? `<p>${escapeHtml(publisherDate)}</p>` : ""}
        ${tags ? `<p>${escapeHtml(tags)}</p>` : ""}
        ${description ? `<p>${escapeHtml(description)}</p>` : ""}
      </div>
      <button class="ghost-button" type="button">${escapeHtml(tt("Use"))}</button>
    `;
    row.querySelector("button").addEventListener("click", () => applyLookup(result));
    const cover = row.querySelector("img");
    cover?.addEventListener("error", () => {
      if (cover.dataset.placeholderApplied) return;
      cover.dataset.placeholderApplied = "true";
      cover.classList.add("lookup-cover-placeholder");
      cover.src = "assets/branding/Icon.png";
    });
    el.lookupResults.appendChild(row);
  });
  requestAnimationFrame(() => el.lookupResults.classList.add("loaded"));
}

function localizedMatchedTitleLine(result) {
  const matched = String(result?.matchedTitle || "").trim();
  const title = String(result?.title || "").trim();
  if (!matched || normalizeSearchText(matched) === normalizeSearchText(title)) return "";
  return tt("Also known as {title}", { title: matched });
}

function lookupPublisherDateLine(result) {
  return [
    [result.developer, result.publisher].filter(Boolean).join(" / "),
    result.releaseDate || result.releaseText,
  ].filter(Boolean).join(" • ");
}

function lookupTagsLine(result) {
  const tags = unique([...(result.genres || []), ...(result.tags || [])])
    .filter(Boolean)
    .map(tt).join(", ");
  return [tags, lookupPlaytimeText(result)].filter(Boolean).join(" • ");
}

function lookupPlaytimeText(result) {
  const hours = Number(result?.lengthHours);
  if (!Number.isFinite(hours) || hours <= 0) return "";
  const display = Number.isInteger(hours) ? String(hours) : String(Math.round(hours * 10) / 10);
  return tt("{count} hrs", { count: display });
}

function igdbRatingBadge(result) {
  const rating = Number(result?.igdbRating);
  if (!Number.isFinite(rating) || rating <= 0) return "";
  const count = Number(result?.igdbRatingCount || 0);
  const displayRating = (Math.round(rating) / 10).toFixed(1);
  const ratingText = `${displayRating}/10`;
  const countText = count > 0 ? ` (${count.toLocaleString()} votes)` : "";
  return `<span class="lookup-igdb-rating rating-score-${ratingScoreTone(Number(displayRating))}" title="${escapeHtml(`IGDB rating: ${ratingText}${countText}`)}" aria-label="${escapeHtml(`IGDB rating: ${ratingText}${countText}`)}"><span class="lookup-igdb-rating-star" aria-hidden="true">${roundedStarSvg()}</span>${escapeHtml(displayRating)}</span>`;
}

function applyLookup(result) {
  el.fields.title.value = result.title || el.fields.title.value;
  el.fields.releaseDate.value = result.releaseDate || el.fields.releaseDate.value;
  el.fields.releaseText.value = result.releaseDate ? "" : (result.releaseText || el.fields.releaseText.value);
  el.fields.length.value = approximatePlaytimeHours(result.lengthHours) || el.fields.length.value;
  el.fields.cover.value = result.cover || el.fields.cover.value;
  el.fields.description.value = result.description || el.fields.description.value;
  el.fields.igdbUrl.value = result.igdbUrl || el.fields.igdbUrl.value;
  el.fields.hltbUrl.value = normalizeGuideUrl(result.hltbUrl || result.howLongToBeatUrl) || hltbUrlFromId(result.hltbId || result.howLongToBeatId) || el.fields.hltbUrl.value;
  el.fields.trailerUrl.value = result.trailerUrl || el.fields.trailerUrl.value;
  if (result.keyArt) el.fields.keyArt.value = result.keyArt;
  const links = normalizeStoreLinks(result.storeLinks);
  el.fields.playstationUrl.value = links.playstation || el.fields.playstationUrl.value;
  el.fields.nintendoUrl.value = links.nintendo || el.fields.nintendoUrl.value;
  el.fields.xboxUrl.value = links.xbox || el.fields.xboxUrl.value;
  syncNewGameUpcomingSection();
  el.fields.steamUrl.value = links.steam || el.fields.steamUrl.value;
  const current = state.games.find((game) => game.id === el.fields.id.value);
  if (current && !current.description && result.description) current.description = result.description;
  if (!current) state.pendingDescription = result.description || "";
  if (result.genres?.length) el.fields.genres.value = result.genres.map(tt).join(", ");
  if (result.developer) el.fields.developer.value = result.developer;
  if (result.publisher) el.fields.publisher.value = result.publisher;
  if (result.platform && !el.fields.platform.value) el.fields.platform.value = platformDisplayName(result.platform);
  syncEditFieldIcons();
  syncNewGameRequiredHighlights();
  if (!el.fields.id.value && !el.fields.replayCount.value) {
    const replayCount = nextReplayCountForTitle(el.fields.title.value);
    if (replayCount) {
      el.fields.replayCount.value = replayCount;
      syncReplaySection();
    }
  }
  syncGameAddDestination();
  hideGameLookupSearch();
}

function hideGameLookupSearch() {
  const row = el.lookupInput.closest(".lookup-row");
  if (row) row.hidden = false;
  el.lookupResults.hidden = true;
  el.lookupResults.replaceChildren();
  el.lookupResults.classList.remove("loaded");
}

function queueTitleLookup() {
  clearTimeout(titleLookupTimer);
  const query = el.lookupInput.value.trim();
  if (query.length < 3) return;
  titleLookupTimer = setTimeout(async () => {
    await lookupGame();
  }, 450);
}

async function normalizeGameBeforeSave(game) {
  try {
    const result = await lookupFirstResult(game.igdbUrl || game.title);
    if (!result) return;
    if (!game.releaseRefreshLocked && !game.releaseDate && !game.releaseText) {
      game.releaseDate = result.releaseDate || "";
      game.releaseText = result.releaseDate ? "" : (result.releaseText || "");
    }
    game.cover = game.cover || result.cover || "";
    game.keyArt = game.keyArt || result.keyArt || "";
    game.description = game.description || result.description || "";
    game.igdbUrl = game.igdbUrl || result.igdbUrl || "";
    if (!game.trailerUrlRemoved) game.trailerUrl = game.trailerUrl || result.trailerUrl || "";
    mergeStoreLinks(game, result.storeLinks);
    game.lengthHours = game.lengthHours || result.lengthHours || null;
    if (!game.genres?.length || game.genres.some((genre) => genre.toLowerCase().includes("video game"))) {
      game.genres = result.genres || game.genres || [];
    }
    game.developer = game.developer || result.developer || "";
    game.publisher = game.publisher || result.publisher || "";
  } catch {
    // Manual entries still save when lookup is unavailable.
  }
}

async function refreshUnreleasedGamesOnOpen() {
  const moveGames = state.games.filter((game) => !game.deletedAt && !game.completedAt && (
    shouldMoveReleasedToAvailable(game)
    || shouldMoveUnreleasedToUpcoming(game)
  ));
  const refreshMarker = `gamelist:release-refresh:${new Date().toISOString().slice(0, 10)}`;
  const shouldFetchMetadata = state.canEdit && !localStorage.getItem(refreshMarker);
  const refreshGames = shouldFetchMetadata ? state.games.filter((game) => !game.deletedAt && !game.completedAt && shouldRefreshRelease(game) && !moveGames.includes(game)).slice(0, 5) : [];
  if (refreshGames.length) localStorage.setItem(refreshMarker, "running");
  const games = [...moveGames, ...refreshGames];
  if (!games.length) return;
  let changed = false;
  for (const game of games) {
    try {
      let localChanged = false;
      if (shouldMoveReleasedToAvailable(game)) {
        game.section = "wanted";
        game.prices = game.prices || [];
        localChanged = true;
      }
      if (shouldMoveUnreleasedToUpcoming(game)) {
        game.section = "upcoming";
        localChanged = true;
      }
      if (!shouldRefreshRelease(game)) {
        if (localChanged) {
          game.updatedAt = new Date().toISOString();
          changed = true;
        }
        continue;
      }
      const result = await lookupFirstResult(game.igdbUrl || game.title);
      if (!result) continue;
      if (!game.releaseDate && result.releaseDate) {
        game.releaseDate = result.releaseDate;
        game.releaseText = "";
        localChanged = true;
      } else if (!game.releaseDate && result.releaseText && result.releaseText !== game.releaseText) {
        game.releaseText = result.releaseText;
        localChanged = true;
      }
      localChanged = applyFetchedGameData(game, result) || localChanged;
      if (shouldMoveReleasedToAvailable(game)) {
        game.section = "wanted";
        game.prices = game.prices || [];
        localChanged = true;
      }
      if (shouldMoveUnreleasedToUpcoming(game)) {
        game.section = "upcoming";
        localChanged = true;
      }
      if (localChanged) {
        game.updatedAt = new Date().toISOString();
        changed = true;
      }
    } catch {
      return;
    }
  }
  if (changed) {
    persistLocal();
    persistCloud();
  }
  if (refreshGames.length) localStorage.setItem(refreshMarker, "done");
}

function shouldMoveReleasedToAvailable(game) {
  if (game.releaseRefreshLocked) return false;
  if (game.section !== "upcoming" || game.preorderStore) return false;
  if (!game.releaseDate) return false;
  const releaseTime = new Date(`${game.releaseDate}T00:00:00`).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Number.isFinite(releaseTime) && releaseTime <= today.getTime();
}

function shouldMoveUnreleasedToUpcoming(game) {
  if (game.releaseRefreshLocked) return false;
  if (game.section !== "wanted" || game.preorderStore) return false;
  if (!game.releaseDate) return false;
  const releaseTime = new Date(`${game.releaseDate}T00:00:00`).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Number.isFinite(releaseTime) && releaseTime > today.getTime();
}

async function refreshMissingDescriptionsOnOpen() {
  if (!state.canEdit) return;
  const games = activeGames().filter((game) => !game.description && game.title).slice(0, 5);
  if (!games.length) return;
  let changed = false;
  for (const game of games) {
    try {
      const result = await lookupFirstResult(game.igdbUrl || game.title);
      if (!result?.description) continue;
      changed = applyFetchedGameData(game, result) || changed;
    } catch {
      return;
    }
  }
  if (changed) {
    persistLocal();
    persistCloud();
  }
}

async function refreshAllGameData() {
  if (!state.canEdit) return;
  if (!el.fetchDataButton) return;
  const games = state.games.filter((game) => !game.deletedAt && game.title);
  if (!games.length) {
    showToast("No games to refresh.");
    return;
  }

  const originalText = el.fetchDataButton.textContent;
  el.fetchDataButton.disabled = true;
  showToast(`Fetching data for ${games.length} games...`);
  let updated = 0;
  let failed = 0;

  for (const [index, game] of games.entries()) {
    el.fetchDataButton.textContent = `Data ${index + 1}/${games.length}`;
    try {
      const result = await lookupFirstResult(game.igdbUrl || game.title);
      if (result && applyFetchedGameData(game, result, { refreshTextAndTags: true })) updated += 1;
    } catch {
      failed += 1;
    }
  }

  if (updated) {
    persistLocal();
    persistCloud();
  } else {
    render();
  }
  el.fetchDataButton.disabled = false;
  el.fetchDataButton.textContent = originalText;
  showToast(`Updated data for ${updated} games${failed ? `, ${failed} failed` : ""}.`, failed ? "error" : "info");
}

function applyFetchedGameData(game, result, options = {}) {
  let changed = false;
  const refreshTextAndTags = Boolean(options.refreshTextAndTags);
  const setIfEmpty = (key, value) => {
    if (!game[key] && value) {
      game[key] = value;
      changed = true;
    }
  };
  setIfEmpty("cover", result.cover);
  setIfEmpty("keyArt", result.keyArt);
  setIfEmpty("lengthHours", result.lengthHours);
  setIfEmpty("developer", result.developer);
  setIfEmpty("publisher", result.publisher);
  setIfEmpty("igdbUrl", result.igdbUrl);
  if (!game.trailerUrlRemoved) setIfEmpty("trailerUrl", result.trailerUrl);
  changed = mergeStoreLinks(game, result.storeLinks) || changed;
  if (refreshTextAndTags && result.description) {
    const nextDescription = shortDescription(result.description);
    if (nextDescription && game.description !== nextDescription) {
      game.description = nextDescription;
      changed = true;
    }
  } else {
    setIfEmpty("description", result.description);
  }
  if (!game.releaseRefreshLocked && !game.releaseDate && !game.releaseText) {
    game.releaseDate = result.releaseDate || "";
    game.releaseText = result.releaseDate ? "" : (result.releaseText || "");
    if (game.releaseDate || game.releaseText) changed = true;
  }
  if (result.genres?.length && (refreshTextAndTags || !game.genres || !game.genres.length)) {
    const nextGenres = [...new Set(result.genres.map((genre) => String(genre || "").trim()).filter(Boolean))];
    if (nextGenres.join("|") !== (game.genres || []).join("|")) {
      game.genres = nextGenres;
      changed = true;
    }
  }
  if (refreshTextAndTags && result.developer && game.developer !== result.developer) {
    game.developer = result.developer;
    changed = true;
  }
  if (refreshTextAndTags && result.publisher && game.publisher !== result.publisher) {
    game.publisher = result.publisher;
    changed = true;
  }
  if (changed) game.updatedAt = new Date().toISOString();
  return changed;
}

function mergeStoreLinks(game, links) {
  const current = normalizeStoreLinks(game.storeLinks);
  const next = normalizeStoreLinks(links);
  let changed = false;
  for (const key of Object.keys(current)) {
    if (!current[key] && next[key]) {
      current[key] = next[key];
      changed = true;
    }
  }
  game.storeLinks = current;
  return changed;
}

function shouldRefreshRelease(game) {
  if (game.releaseRefreshLocked) return false;
  if (game.section !== "upcoming") return false;
  if (!game.releaseDate) return true;
  return new Date(`${game.releaseDate}T00:00:00`) > new Date();
}

async function lookupFirstResult(title) {
  const results = await fetchSearchResults(title);
  return results[0] || null;
}

async function fetchSearchResults(query) {
  const normalized = String(query || "").trim();
  if (!normalized) return [];
  const language = currentLanguage();
  const cacheKey = `${language}:${normalized.toLocaleLowerCase()}`;
  const now = Date.now();
  const cached = searchCache.get(cacheKey);
  if (cached && (now - cached.timestamp) < SEARCH_CACHE_TTL) return cached.results;
  if (searchInflight.has(cacheKey)) return searchInflight.get(cacheKey);
  const params = new URLSearchParams({ q: normalized, lang: language, v: "4" });
  const request = fetch(`/api/search?${params}`)
    .then(async (response) => {
      if (!response.ok) return [];
      const data = await response.json();
      const results = Array.isArray(data.results) ? data.results : [];
      searchCache.set(cacheKey, { results, timestamp: Date.now() });
      return results;
    })
    .finally(() => {
      searchInflight.delete(cacheKey);
    });
  searchInflight.set(cacheKey, request);
  return request;
}

function shouldFetchPricesForGame(game) {
  return Boolean(game?.title && ["upcoming", "wanted"].includes(game.section) && !game.completedAt && !game.platinum && priceProvidersForGame(game).length);
}

async function refreshCurrentPrices() {
  const title = el.fields.title.value.trim();
  if (!title) return;
  const savedGame = await saveCurrentFormGame();
  if (!savedGame) return;
  gameEditorDirty = false;
  if (!shouldFetchPricesForGame(savedGame)) return;
  el.pricesButton.textContent = tt("Refreshing...");
  showToast(tt("Fetching prices..."));
  try {
    const data = await fetchPrices(savedGame.title, savedGame.platform, savedGame.digital);
    const game = getGame(savedGame.id);
    if (game) {
      game.prices = mergeFetchedPrices(game, data.prices);
      upsertGame(game);
    }
    showToast(tt("Found {count} price links.", { count: game?.prices?.length || data.prices?.length || 0 }));
  } catch {
    showToast(tt("Price refresh is unavailable right now."), "error");
  } finally {
    el.pricesButton.textContent = tt("Refresh Prices");
  }
}

async function refreshPricesForGame(id, options = {}) {
  if (!state.canEdit) return;
  const silent = Boolean(options.silent);
  const game = getGame(id);
  if (!game) return;
  persistLocal();
  if (state.canEdit) await persistCloud();
  if (game.section === "backlog" || game.completedAt || game.platinum) {
    game.prices = [];
    upsertGame(game);
    return;
  }
  if (!priceProvidersForGame(game).length) {
    game.prices = [];
    upsertGame(game);
    return;
  }
  game.prices = priceProvidersForGame(game).map((store) => ({
    ...fallbackPriceLinks(game).find((item) => item.store === store),
    checkedAt: "",
  }));
  persistLocal();
  try {
    const data = await fetchPrices(game.title, game.platform, game.digital);
    game.prices = mergeFetchedPrices(game, data.prices);
    game.updatedAt = new Date().toISOString();
    upsertGame(game);
  } catch {
    if (!silent) showToast("Price refresh is unavailable right now.", "error");
  }
}

async function refreshAllPrices() {
  if (state.mobileSection === "shelf" && collectionUI) return collectionUI.refreshPrices();
  if (!state.canEdit) return;
  const games = activeGames().filter((game) => ["upcoming", "wanted"].includes(game.section) && game.title && priceProvidersForGame(game).length);
  if (!games.length) {
    showToast(tt("No Wishlist or Radar games to refresh."));
    return;
  }

  el.fetchPricesButton.disabled = true;
  showToast(tt("Fetching prices for {count} games...", { count: games.length }));
  let updated = 0;
  let failed = 0;

  for (const [index, game] of games.entries()) {
    const progressLabel = tt("Prices {current}/{total}", { current: index + 1, total: games.length });
    el.fetchPricesButton.innerHTML = `${currencyIcon()}<span class="button-label">${escapeHtml(progressLabel)}</span>`;
    el.fetchPricesButton.title = progressLabel;
    el.fetchPricesButton.setAttribute("aria-label", el.fetchPricesButton.title);
    game.prices = priceProvidersForGame(game).map((store) => ({
      ...fallbackPriceLinks(game).find((item) => item.store === store),
      checkedAt: "",
    }));
    try {
      const data = await fetchPrices(game.title, game.platform, game.digital);
      game.prices = mergeFetchedPrices(game, data.prices);
      game.updatedAt = new Date().toISOString();
      updated += 1;
    } catch {
      failed += 1;
    }
  }

  persistLocal();
  persistCloud();
  el.fetchPricesButton.disabled = false;
  el.fetchPricesButton.innerHTML = `${currencyIcon()}<span class="button-label">${escapeHtml(tt("Fetch New Prices"))}</span>`;
  el.fetchPricesButton.title = tt("Fetch New Prices");
  el.fetchPricesButton.setAttribute("aria-label", tt("Fetch New Prices"));
  showToast(tt("Updated prices for {updated} games{failed}.", { updated, failed: failed ? tt(", {count} failed", { count: failed }) : "" }), failed ? "error" : "info");
}

function mergeFetchedPrices(game, fetchedPrices = []) {
  const fetchedByStore = new Map((Array.isArray(fetchedPrices) ? fetchedPrices : []).map((price) => [price.store, price]));
  return priceProvidersForGame(game).map((store) => {
    const fallback = fallbackPriceLinks(game).find((price) => price.store === store) || { store, url: "" };
    return {
      ...fallback,
      ...(fetchedByStore.get(store) || {}),
      store,
    };
  });
}

async function fetchPrices(title, platform, digital = false) {
  const params = new URLSearchParams({ title, platform });
  if (digital || ["Xbox PC", "Xbox Series", "X360", "XOne"].includes(canonicalPlatform(platform))) params.set("digital", "1");
  params.set("currency", state.settings.currency);
  params.set("region", state.settings.region);
  params.set("stores", state.settings.stores.join(","));
  const response = await fetch(`/api/prices?${params}`);
  if (!response.ok) throw new Error("Price fetch failed");
  return response.json();
}

async function handleCoverUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  el.fields.cover.value = await compressImage(file);
  syncGameEditorCover();
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const maxWidth = 720;
      const maxHeight = 960;
      const scale = Math.min(1, maxWidth / image.width);
      const heightScale = Math.min(1, maxHeight / image.height);
      const finalScale = Math.min(scale, heightScale);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * finalScale);
      canvas.height = Math.round(image.height * finalScale);
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/webp", 0.72));
    };
    image.onerror = reject;
    image.src = URL.createObjectURL(file);
  });
}

async function syncNow() {
  await Promise.all([pullCloudData(), refreshCollectionData()]);
  if (state.canEdit) await persistCloud();
  render();
}

function listFrom(value) {
  return unique(value.split(",").map((item) => item.trim()).filter(Boolean));
}

function cleanPsnUser(value) {
  return String(value || "").trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
}

function cleanMicrosoftUser(value) {
  const text = String(value || "").trim().replace(/[<>]/g, "").slice(0, 128);
  if (!/^https?:\/\//i.test(text)) return text;
  try {
    const parts = new URL(text).pathname.split("/").filter(Boolean);
    const userIndex = parts.findIndex((part) => part.toLowerCase() === "user");
    return decodeURIComponent(userIndex >= 0 ? parts[userIndex + 1] || "" : parts.at(-1) || "").slice(0, 64);
  } catch {
    return "";
  }
}

function cleanSteamUser(value) {
  return String(value || "").trim().replace(/[<>]/g, "").slice(0, 96);
}

function cleanTwitchUser(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const candidate = /^https?:\/\//i.test(text)
    ? (() => {
        try {
          const url = new URL(text);
          if (!/(^|\.)twitch\.tv$/i.test(url.hostname)) return "";
          return url.pathname.split("/").filter(Boolean)[0] || "";
        } catch {
          return "";
        }
      })()
    : text.replace(/^@/, "");
  return candidate.replace(/[^A-Za-z0-9_]/g, "").slice(0, 25);
}

function twitchChannelUrl(value) {
  const user = cleanTwitchUser(value);
  return user ? `https://www.twitch.tv/${encodeURIComponent(user)}` : "";
}

function cleanOwnerLabel(value) {
  return String(value || "").trim().replace(/[<>]/g, "").slice(0, 32);
}

function normalizeTag(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

function unique(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

let collectionUI = null;
let collectionData = null;
let collectionLoad = null;
let collectionMedia = "all";
let collectionRenderInputs = null;
let collectionRefresh = null;
let collectionDataSignature = "";
let defaultCollectionListApplied = false;

function refreshCollectionData() {
  if (collectionRefresh) return collectionRefresh;
  collectionRefresh = (async () => {
    const data = await fetchCollectionJson("/api/shelf");
    const signature = JSON.stringify(data);
    if (signature !== collectionDataSignature) {
      collectionData = data;
      collectionDataSignature = signature;
    }
    return collectionData;
  })().finally(() => { collectionRefresh = null; });
  return collectionRefresh;
}

function applyCommittedCollectionChange(change) {
  if (!change || (!change.shelf && !Array.isArray(change.games))) return false;
  if (change.shelf) {
    collectionData = change.shelf;
    collectionDataSignature = JSON.stringify(collectionData);
  }
  if (Array.isArray(change.games)) {
    state.games = normalizeGameRecords(change.games);
    persistLocal(false);
  }
  return true;
}

function ensureCollectionWorkspace() {
  if (collectionLoad) return collectionLoad;
  collectionLoad = (async () => {
    await Promise.all([refreshCollectionData(), prepareCollectionWorkspace()]);
    const slots = Object.fromEntries(["showcase", "kpis", "toolbar", "library"].map(key => [key, document.querySelector("#collection" + key[0].toUpperCase() + key.slice(1))]));
    const stats = document.createElement("div");
    stats.hidden = true;
    document.body.append(stats);
    slots.stats = stats;
    collectionUI = await mountCollectionWorkspace({ slots, openGame: openDetail, editGame: id => openEditor(id), openSettings: openSettingsDialog, mediaChanged: setCollectionMedia, viewChanged: mode => { state.viewMode = mode; saveSharedViewMode(mode); render(); }, clearFilters: () => {
      Object.assign(state.filters, { query: "", platform: "all", tag: "all", region: "all", condition: "all", preordered: false, lent: false });
      el.searchInput.value = "";
      render();
    }, changed: async change => {
      if (!applyCommittedCollectionChange(change)) {
        await Promise.all([refreshCollectionData(), pullCloudData()]);
        render();
      } else if (change.shelf && !change.games) {
        syncCollectionWorkspace();
        renderFilters();
        renderMobileTabs();
        if (state.mobileSection !== "shelf") renderSection(state.mobileSection);
      } else {
        render();
      }
    } });
    syncCollectionWorkspace();
    renderMobileTabs();
  })().catch(error => {
    collectionLoad = null;
    document.querySelector("#collectionLibrary").textContent = tt("Could not load your collection.");
    console.error(error);
  });
  return collectionLoad;
}

function syncCollectionWorkspace() {
  const collection = state.mobileSection === "shelf";
  const pending = state.mobileSection === "new";
  const hidden = new Set(state.settings.hiddenSections);
  document.body.classList.toggle("collection-selected", collection);
  document.querySelector("#collectionToolbar").hidden = true;
  const toolbar = document.querySelector(".toolbar");
  toolbar.hidden = hidden.has("search");
  toolbar.classList.toggle("collection-toolbar", collection);
  toolbar.querySelectorAll(".collection-filter-field").forEach(field => { field.hidden = !collection; });
  el.preorderedFilter.closest("label").hidden = collection;
  document.querySelector("#collectionKpis").hidden = !collection;
  el.stats.hidden = collection;
  const library = document.querySelector("#collectionLibrary");
  library.hidden = !(collection || pending && collectionUI?.pending().length);
  library.dataset.list = pending ? "new" : "shelf";
  document.querySelector("#unifiedNewHead").hidden = !pending;
  document.querySelector("#collectionShowcase").hidden = hidden.has("showcase");
  const order = new Map(state.settings.pageOrder.map((key, index) => [key, index + 1]));
  document.querySelector("#collectionShowcase").style.order = String(order.get("showcase") || 1);
  document.querySelector("#collectionToolbar").style.order = String(order.get("search") || 4);
  document.querySelector(".mobile-section-tabs").style.setProperty("--toolbar-sticky-height", `${toolbar.getBoundingClientRect().height}px`);
  if (!collectionUI) { void ensureCollectionWorkspace(); return; }
  const inputs = [collectionData, state.games, state.settings, state.canEdit, pending ? "new" : collection ? state.mobileSection : "shelf", collectionMedia, state.viewMode, JSON.stringify(state.filters)];
  if (!collectionRenderInputs || inputs.some((value, index) => value !== collectionRenderInputs[index])) {
    collectionRenderInputs = inputs;
    collectionUI.update({ shelf: collectionData || {}, games: state.games, settings: state.settings, canEdit: state.canEdit, tab: inputs[4], media: collectionMedia, view: state.viewMode, sharedFilters: state.filters });
    const selected = state.mobileSection;
    renderMobileTabs();
    if (selected !== state.mobileSection) return syncCollectionWorkspace();
  }
  if (pending) {
    const nativeCount = filteredGames().filter(game => isNewAdditionGame(game) && !game.completedAt && !game.playing).length;
    const count = nativeCount + (library.hidden ? 0 : collectionUI.visibleCount());
    document.querySelector("#unifiedNewCount").textContent = tt("{count} {item}", { count, item: tt(count === 1 ? "game" : "games") });
  }
  const mobileStats = document.querySelector("#mobileDockStats");
  if (mobileStats) mobileStats.hidden = false;
  if (collection) collectionUI.finishedKpi(el.stats.querySelector("[data-stat-action='completed']"));
  collectionUI.syncMedia(collectionMedia);
  renderCollectionMedia();
}

function setCollectionMedia(mode) {
  if (!["all", "physical", "digital"].includes(mode)) return;
  if (collectionMedia === mode) return;
  collectionMedia = mode;
  render();
}

function renderCollectionMedia() {
  syncMediaFormatToggle(document.querySelector("#collectionMediaToggle"), {
    value: collectionMedia,
    icon: mode => mode === "physical" ? physicalDiskIcon() : downloadBadgeIcon(),
    translate: tt,
    onChange: setCollectionMedia,
  });
}

function gamelistAddedBadge(game) {
  if (["upcoming", "wanted"].includes(game.section)) return "";
  if (!game.backlogAddedAt && !game.createdAt) return "";
  return `<span class="history-pill history-date-pill gamelist-added-pill"><small>${escapeHtml(tt("Added"))}</small><strong>${escapeHtml(formatShortDate(game.backlogAddedAt || game.createdAt))}</strong></span>`;
}

function collectionSettingsMarkup() {
  const lists = [["backlog", "Backlog"], ["shelf", "Shelf"], ["upcoming", "Radar"], ["wanted", "Wishlist"]];
  const toggle = (attribute, title, checked) => `
    <article class="settings-layout-card settings-sync-card settings-collection-setting">
      <div class="settings-theme-select">
        <span>${escapeHtml(tt(title))}</span>
        <div class="settings-check-field"><label class="check-filter toggle-check settings-visible-check">
          <input ${attribute} type="checkbox" aria-label="${escapeHtml(tt(title))}" ${checked ? "checked" : ""}>
          <span>${escapeHtml(tt("Enable"))}</span>
        </label></div>
      </div>
    </article>`;
  return `
    <article class="settings-layout-card settings-order-card settings-collection-setting">
      <label class="settings-theme-select"><span>${escapeHtml(tt("Default list"))}</span>
        <select data-default-list>${lists.map(([value, label]) => `<option value="${value}" ${state.settings.defaultList === value ? "selected" : ""}>${escapeHtml(tt(label))}</option>`).join("")}</select>
      </label>
    </article>
    ${toggle("data-shelf", "Shelf", !state.settings.hideShelf)}
    ${toggle("data-track-digital", "Shelf Digital Games", state.settings.shelfDigitalGames)}
    ${toggle("data-collection-prices", "Show Shelf Prices", !state.settings.shelfHidePrices)}
  `;
}

function mergeCollectionStats(year) {
  if (!collectionUI) return;
  const collection = collectionUI.stats(year, el.finishedStatsDialog, el.finishedStatsBody);
  if (!collection.count) return;
  const kpis = collection.nodes.find(node => node.classList.contains("finished-stats-kpis"));
  const charts = collection.nodes.find(node => node.classList.contains("finished-stats-charts"));
  const periods = collection.nodes.filter(node => node !== kpis && node !== charts);
  if (kpis) {
    kpis.dataset.statsSource = "collection";
    const listKpis = el.finishedStatsBody.querySelector(".finished-stats-kpis");
    if (listKpis) listKpis.after(kpis); else el.finishedStatsBody.append(kpis);
  }
  if (charts) {
    charts.dataset.statsSource = "collection";
    const listCharts = el.finishedStatsBody.querySelector(".finished-stats-charts");
    if (listCharts) listCharts.after(charts); else el.finishedStatsBody.append(charts);
  }
  periods.forEach(node => { node.dataset.statsSource = "collection"; });
  el.finishedStatsBody.append(...periods);
  collection.bind();
}

let collectionRecordSnapshot = null;
function collectionRecords() {
  const data = collectionData || {};
  const digital = state.settings.shelfDigitalGames === true;
  if (collectionRecordSnapshot?.data === data && collectionRecordSnapshot.digital === digital) return collectionRecordSnapshot.records;
  const records = [...(data.sourceGames || []).map(game => ({ ...game, ...(data.overrides?.[game.id] || {}) })), ...(data.games || [])].filter(game => !game.deletedAt && (digital || !(game.digital || game.dlc)));
  collectionRecordSnapshot = { data, digital, records, byId: new Map(records.map(game => [game.id, game])), byGamelist: new Map(records.filter(game => game.gamelistId).map(game => [game.gamelistId, game])) };
  return records;
}
function collectionRecordFor(game) {
  collectionRecords();
  return collectionRecordSnapshot.byId.get(game.shelfId) || collectionRecordSnapshot.byGamelist.get(game.id);
}

function lentCollectionRecordFor(game) {
  if (!game || game.section !== "backlog" || game.digital || game.dlc) return null;
  const record = collectionRecordFor(game);
  return record && !record.digital && !record.dlc && !record.pendingCollection && String(record.lentTo || "").trim() ? record : null;
}

function backlogLentBadge(game) {
  const record = lentCollectionRecordFor(game);
  return record ? `<span class="owner-pill lent-badge ${escapeHtml(ownerColorClass(record.lentTo))}">${escapeHtml(tt("Lent to {name}", { name: record.lentTo }))}</span>` : "";
}

function applyBacklogLendingStyle(node, game) {
  const record = lentCollectionRecordFor(game);
  if (!record) return;
  node.classList.remove(...[...node.classList].filter(name => name.startsWith("owner-color-card-")));
  node.classList.add("lent-card", ownerCardColorClass(record.lentTo));
}

async function returnLentBacklogGame(game) {
  if (!state.canEdit) return;
  const record = lentCollectionRecordFor(game);
  if (!record) return;
  await ensureCollectionWorkspace();
  collectionUI?.returnLentGame(record.id);
}

function collectionRecordValue(game) {
  const record = collectionRecordFor(game);
  if (!record) return 0;
  const key = collectionConditionMatches(record, "sealed") ? "sealed" : collectionConditionMatches(record, "loose") || collectionConditionMatches(record, "loose-plus") ? "loose" : "complete";
  return Number(record.collectionPrices?.[key] ?? record.price) || 0;
}

function collectionConditionMatches(game, condition) {
  if (!game) return false;
  if (game.digital || game.dlc) return true;
  const old = String(game.ownership || "").toLowerCase();
  const value = key => typeof game[key] === "boolean" ? game[key] : key === "game" ? true : key === "box" ? /cib|boxed|new/.test(old) : key === "manual" ? /cib/.test(old) : key === "other" ? /\+/.test(old) : /new|sealed/.test(old);
  const label = value("sealed") ? "sealed" : value("game") && value("box") ? value("manual") || value("other") ? "complete-plus" : "complete" : value("game") && value("manual") ? "loose-plus" : "loose";
  return condition === "all" || label === condition;
}

function syncStatsSourceSlider() {
  document.querySelectorAll("[data-stats-source-tab]").forEach(button => {
    const active = button.dataset.statsSourceTab === state.statsSource;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function changeStatsSource(source) {
  if (!["gamelist", "collection"].includes(source) || source === state.statsSource) return;
  state.statsSource = source;
  syncStatsSourceSlider();
  openUnifiedStatsYear("all");
  if (source === "collection") {
    void ensureCollectionWorkspace().then(() => {
      if (el.finishedStatsDialog.open && state.statsSource === "collection") openUnifiedStatsYear("all");
    });
  }
}
