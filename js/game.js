// Main game controller for Kar Bahçesi.

import { ICONS } from "./icons.js";
import { sound } from "./audio.js";
import {
  DEFAULT_CAMERA,
  getActiveUsername,
  listAccounts,
  loadAccount,
  normalizeUsername,
  requiredPointsHForLevel,
  resetAccount,
  saveAccount,
} from "./storage.js";
import {
  BIRD_MIN_SHOOT_DIST,
  MAX_SNOW,
  MAX_STONES,
  SNOWBALL_BASE_RADIUS,
  SNOWBALL_COST,
  SNOWMAN_COST,
  STONE_BASE_RADIUS,
  STONE_COST,
  createBird,
  createWorldEntities,
  distanceToBird,
  getLaunchOrigin,
  getPerchScreenPos,
  project,
  screenToGround,
} from "./world.js";
import { GardenRenderer } from "./renderer.js";

const POINTS = {
  SHOVEL: 1,           // 0.01
  TREE_SNOW: 2,        // 0.02
  SNOWMAN_DESTROY: 20, // 0.20
  SNOWMAN_BUILD: 200,  // 2.00
  EAT_BIRD: 300,       // 3.00
  DEER_HIT: 400,       // 4.00
};

const CLEAR_GROUND_UNLOCK_LVL = 30;
const CLEAR_AIR_UNLOCK_LVL = 50;
const BIRD_COMBO_TARGET = 5;
const COMBO_TIMEOUT_SEC = 15;

class KarBahcesiGame {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.fxCanvas = document.getElementById("fx-canvas");
    this.fxCtx = this.fxCanvas.getContext("2d");

    this.renderer = new GardenRenderer();
    this.world = createWorldEntities();

    // Load active user state
    this.state = loadAccount(getActiveUsername());
    sound.setEnabled(this.state.soundEnabled);

    // Dynamic simulation state
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.time = 0;
    this.lastFrame = performance.now();
    this.seasonMix = this.state.season === "summer" ? 1 : 0; // smooth transition

    this.activeTool = "shovel"; // shovel | snowball | snowman | decorate | clear-ground | clear-air
    this.hoverPointer = null;
    this.pointerDown = false;
    this.lastPointer = null;

    // Gameplay pools (bounded for stable 60fps)
    this.snowflakes = [];
    this.pollen = [];
    this.particles = [];
    this.celebration = [];
    this.snowballs = [];
    this.smoke = [];
    this.clearMarks = [];
    this.fallenOrnaments = [];

    // Transient animations
    this.shovelAnim = null;
    this.airSweep = null;
    this.snowmanFx = new Map(); // id -> { flash, wobble, wobbleVel }
    this.nextSnowmanId = this.state.snowmen.reduce((m, sm) => Math.max(m, sm.id || 0), 0) + 1;
    this.nextStoneTowerId = (this.state.stoneTowers || []).reduce((m, tw) => Math.max(m, tw.id || 0), 0) + 1;
    this.selectedSnowmanId =
      this.state.snowmen.length > 0 ? this.state.snowmen[this.state.snowmen.length - 1].id : null;
    this.smokeTimer = 0;
    this.saveTimer = 0;
    this.clearSweepSoundCd = 0;
    this.clearGroundSnowCd = 0;
    this.clearAirSnowCd = 0;
    this.deerDustCd = 0;
    this.birdCombo = 0;
    this.comboTimer = 0;
    this.comboHideTimer = null;

    // Drag/flick fallen ornament state
    this.draggingOrnament = null;
    this.dragSamples = [];

    // Bird close-range visual highlight
    this.tooCloseBirdId = -1;
    this.warnTimer = null;
    this.infoTimer = null;
    this.levelupTimer = null;

    // Bind UI
    this.cacheDom();
    this.injectIcons();
    this.bindEvents();
    this.resize();
    this.seedAmbientParticles();
    this.applySeasonBodyClass();
    this.syncDockUI();
    this.syncHudUI();
    this.syncSettingsUI();
    this.syncOrnamentBar();
    this.updateBirdScreenPositions();

    // Start loop
    requestAnimationFrame((t) => this.loop(t));
  }

  cacheDom() {
    this.dom = {
      hudUsername: document.getElementById("hud-username"),
      levelValue: document.getElementById("level-value"),
      levelBarFill: document.getElementById("level-bar-fill"),
      levelPoints: document.getElementById("level-points"),
      seasonToggle: document.getElementById("season-toggle"),
      seasonIcon: document.getElementById("season-icon"),
      seasonPill: document.getElementById("season-pill"),
      snowValue: document.getElementById("snow-value"),
      snowBarFill: document.getElementById("snow-bar-fill"),
      snowBadgeIcon: document.getElementById("snow-badge-icon"),
      settingsBtn: document.getElementById("settings-btn"),
      settingsIcon: document.getElementById("settings-icon"),
      settingsBackdrop: document.getElementById("settings-backdrop"),
      settingsClose: document.getElementById("settings-close"),
      warningToast: document.getElementById("warning-toast"),
      warningTitle: document.getElementById("warning-title"),
      warningSub: document.getElementById("warning-sub"),
      infoToast: document.getElementById("info-toast"),
      comboPanel: document.getElementById("combo-panel"),
      comboCount: document.getElementById("combo-count"),
      comboBarFill: document.getElementById("combo-bar-fill"),
      comboTimerFill: document.getElementById("combo-timer-fill"),
      comboTimerText: document.getElementById("combo-timer-text"),
      levelupBanner: document.getElementById("levelup-banner"),
      levelupStar: document.getElementById("levelup-star"),
      levelupSub: document.getElementById("levelup-sub"),
      ornamentBar: document.getElementById("ornament-bar"),
      ornScarf: document.getElementById("orn-scarf"),
      ornCarrot: document.getElementById("orn-carrot"),
      ornLights: document.getElementById("orn-lights"),
      toolDock: document.getElementById("tool-dock"),
      dockToggle: document.getElementById("dock-toggle"),
      dockChevron: document.getElementById("dock-chevron"),
      dockToggleLabel: document.getElementById("dock-toggle-label"),
      toolBtns: Array.from(document.querySelectorAll(".tool-btn")),
      iconShovel: document.getElementById("icon-shovel"),
      iconSnowball: document.getElementById("icon-snowball"),
      iconSnowman: document.getElementById("icon-snowman"),
      iconClearAir: document.getElementById("icon-clear-air"),
      nameShovel: document.querySelector("#tool-shovel .tool-name"),
      nameSnowball: document.querySelector("#tool-snowball .tool-name"),
      nameSnowman: document.querySelector("#tool-snowman .tool-name"),
      nameClearAir: document.querySelector("#tool-clear-air .tool-name"),
      toolClearGround: document.getElementById("tool-clear-ground"),
      toolClearAir: document.getElementById("tool-clear-air"),
      activeUsername: document.getElementById("active-username"),
      usernameInput: document.getElementById("username-input"),
      accountSwitchBtn: document.getElementById("account-switch-btn"),
      accountList: document.getElementById("account-list"),
      newGameBtn: document.getElementById("new-game-btn"),
      newGameConfirm: document.getElementById("new-game-confirm"),
      newGameYes: document.getElementById("new-game-yes"),
      newGameNo: document.getElementById("new-game-no"),
      camPitch: document.getElementById("cam-pitch"),
      camPitchVal: document.getElementById("cam-pitch-val"),
      camYaw: document.getElementById("cam-yaw"),
      camYawVal: document.getElementById("cam-yaw-val"),
      camZoom: document.getElementById("cam-zoom"),
      camZoomVal: document.getElementById("cam-zoom-val"),
      resetCameraBtn: document.getElementById("reset-camera-btn"),
      snowSpeed: document.getElementById("snow-speed"),
      snowSpeedVal: document.getElementById("snow-speed-val"),
      snowAmount: document.getElementById("snow-amount"),
      snowAmountVal: document.getElementById("snow-amount-val"),
      soundToggle: document.getElementById("sound-toggle"),
    };
  }

  injectIcons() {
    document.getElementById("icon-shovel").innerHTML = ICONS.shovel;
    document.getElementById("icon-snowball").innerHTML = ICONS.snowball;
    document.getElementById("icon-snowman").innerHTML = ICONS.snowman;
    document.getElementById("icon-decorate").innerHTML = ICONS.decorate;
    document.getElementById("icon-clear-ground").innerHTML = ICONS.clearGround;
    document.getElementById("icon-clear-air").innerHTML = ICONS.clearAir;
    document.getElementById("icon-orn-scarf").innerHTML = ICONS.scarf;
    document.getElementById("icon-orn-carrot").innerHTML = ICONS.carrot;
    document.getElementById("icon-orn-lights").innerHTML = ICONS.lights;
    this.dom.snowBadgeIcon.innerHTML = ICONS.snowPile;
    this.dom.settingsIcon.innerHTML = ICONS.settings;
    this.dom.dockChevron.innerHTML = ICONS.chevronDown;
    this.dom.levelupStar.innerHTML = ICONS.star;
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    // Reliable global AudioContext unlock on first interaction (desktop & mobile)
    const unlockAudio = () => {
      sound.ensureContext();
    };
    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio, { passive: true });

    // Pointer interactions on canvas
    this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    window.addEventListener("pointermove", (e) => this.onPointerMove(e));
    window.addEventListener("pointerup", (e) => this.onPointerUp(e));
    window.addEventListener("pointercancel", (e) => this.onPointerUp(e));

    // Season toggle ("Yaz / Kış")
    this.dom.seasonToggle.addEventListener("click", () => {
      sound.ensureContext();
      this.state.season = this.state.season === "winter" ? "summer" : "winter";
      sound.toggleSeason(this.state.season === "summer");
      this.applySeasonBodyClass();
      this.syncHudUI();
      this.saveNow();
    });

    // Collapsible tool dock
    this.dom.dockToggle.addEventListener("click", () => {
      this.state.dockOpen = !this.state.dockOpen;
      this.syncDockUI();
      this.syncOrnamentBar();
      this.saveNow();
    });

    // Tool selection (respects level locks on Yer temizle 30 & Kar temizle 50)
    for (const btn of this.dom.toolBtns) {
      btn.addEventListener("click", () => {
        sound.ensureContext();
        const tool = btn.dataset.tool;
        if (tool === "clear-ground" && this.state.level < CLEAR_GROUND_UNLOCK_LVL) {
          sound.warn();
          this.showInfo(`Yer temizle ${CLEAR_GROUND_UNLOCK_LVL}. levelde açılır`);
          return;
        }
        if (tool === "clear-air" && this.state.level < CLEAR_AIR_UNLOCK_LVL) {
          sound.warn();
          const label = this.state.season === "summer" ? "Yeri 3x kazı" : "Kar temizle";
          this.showInfo(`${label} ${CLEAR_AIR_UNLOCK_LVL}. levelde açılır`);
          return;
        }
        this.activeTool = tool;
        for (const b of this.dom.toolBtns) b.classList.toggle("active", b === btn);
        this.tooCloseBirdId = -1;
        this.syncOrnamentBar();
      });
    }

    // Snowman ornaments toggle (applies to currently selected snowman)
    const bindOrn = (btn, key) => {
      btn.addEventListener("click", () => {
        const sm = this.getSelectedSnowman();
        if (!sm) {
          this.showInfo("Önce kardan adam yapmalısın");
          return;
        }
        sm[key] = !sm[key];
        sound.decorate();
        this.syncOrnamentBar();
        this.saveNow();
      });
    };
    bindOrn(this.dom.ornScarf, "scarf");
    bindOrn(this.dom.ornCarrot, "carrot");
    bindOrn(this.dom.ornLights, "lights");

    // Settings open/close
    this.dom.settingsBtn.addEventListener("click", () => {
      this.syncSettingsUI();
      this.dom.newGameConfirm.classList.remove("open");
      this.dom.settingsBackdrop.classList.add("open");
      this.dom.settingsBackdrop.setAttribute("aria-hidden", "false");
    });
    this.dom.settingsClose.addEventListener("click", () => this.closeSettings());
    this.dom.settingsBackdrop.addEventListener("click", (e) => {
      if (e.target === this.dom.settingsBackdrop) this.closeSettings();
    });

    // Account switching / creation
    this.dom.accountSwitchBtn.addEventListener("click", () => this.switchAccountFromInput());
    this.dom.usernameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.switchAccountFromInput();
    });

    // New Game with inline confirmation
    this.dom.newGameBtn.addEventListener("click", () => {
      this.dom.newGameConfirm.classList.toggle("open");
    });
    this.dom.newGameNo.addEventListener("click", () => {
      this.dom.newGameConfirm.classList.remove("open");
    });
    this.dom.newGameYes.addEventListener("click", () => {
      this.state = resetAccount(this.state.username);
      this.seasonMix = this.state.season === "summer" ? 1 : 0;
      this.fallenOrnaments = [];
      this.clearMarks = [];
      this.snowballs = [];
      this.snowmanFx.clear();
      this.nextSnowmanId = 1;
      this.nextStoneTowerId = 1;
      this.selectedSnowmanId = null;
      this.birdCombo = 0;
      this.comboTimer = 0;
      this.syncComboUI(false);
      this.world = createWorldEntities();
      this.applySeasonBodyClass();
      this.syncDockUI();
      this.syncHudUI();
      this.syncSettingsUI();
      this.syncOrnamentBar();
      this.dom.newGameConfirm.classList.remove("open");
      this.showInfo("Yeni oyun başladı");
    });

    // Camera sliders
    const updateCam = () => {
      this.state.camera.pitch = Number(this.dom.camPitch.value);
      this.state.camera.yaw = Number(this.dom.camYaw.value);
      this.state.camera.zoom = Number(this.dom.camZoom.value);
      this.syncCameraLabels();
    };
    this.dom.camPitch.addEventListener("input", updateCam);
    this.dom.camYaw.addEventListener("input", updateCam);
    this.dom.camZoom.addEventListener("input", updateCam);
    this.dom.camPitch.addEventListener("change", () => this.saveNow());
    this.dom.camYaw.addEventListener("change", () => this.saveNow());
    this.dom.camZoom.addEventListener("change", () => this.saveNow());
    this.dom.resetCameraBtn.addEventListener("click", () => {
      this.state.camera = { ...DEFAULT_CAMERA };
      this.syncSettingsUI();
      this.saveNow();
    });

    // Snow speed & amount sliders (unlocked at lvl 50 & lvl 100)
    this.dom.snowSpeed.addEventListener("input", () => {
      if (this.state.level < 50) return;
      this.state.snowSpeed = Number(this.dom.snowSpeed.value);
      this.dom.snowSpeedVal.textContent = `${this.state.snowSpeed}%`;
    });
    this.dom.snowSpeed.addEventListener("change", () => this.saveNow());

    this.dom.snowAmount.addEventListener("input", () => {
      if (this.state.level < 100) return;
      this.state.snowAmount = Number(this.dom.snowAmount.value);
      this.dom.snowAmountVal.textContent = `${this.state.snowAmount}%`;
    });
    this.dom.snowAmount.addEventListener("change", () => this.saveNow());

    // Sound toggle
    this.dom.soundToggle.addEventListener("click", () => {
      this.state.soundEnabled = !this.state.soundEnabled;
      sound.setEnabled(this.state.soundEnabled);
      if (this.state.soundEnabled) sound.testChime();
      this.dom.soundToggle.classList.toggle("on", this.state.soundEnabled);
      this.dom.soundToggle.setAttribute("aria-pressed", String(this.state.soundEnabled));
      this.saveNow();
    });
  }

  closeSettings() {
    this.dom.settingsBackdrop.classList.remove("open");
    this.dom.settingsBackdrop.setAttribute("aria-hidden", "true");
    this.dom.newGameConfirm.classList.remove("open");
  }

  switchAccountFromInput() {
    const clean = normalizeUsername(this.dom.usernameInput.value);
    if (!clean) {
      this.showInfo("Geçerli bir kullanıcı adı girin");
      return;
    }
    this.saveNow();
    this.switchAccount(clean);
    this.dom.usernameInput.value = "";
  }

  switchAccount(username) {
    this.state = loadAccount(username);
    sound.setEnabled(this.state.soundEnabled);
    this.seasonMix = this.state.season === "summer" ? 1 : 0;
    this.fallenOrnaments = [];
    this.snowballs = [];
    this.clearMarks = [];
    this.snowmanFx.clear();
    this.nextSnowmanId = this.state.snowmen.reduce((m, sm) => Math.max(m, sm.id || 0), 0) + 1;
    this.nextStoneTowerId = (this.state.stoneTowers || []).reduce((m, tw) => Math.max(m, tw.id || 0), 0) + 1;
    this.selectedSnowmanId =
      this.state.snowmen.length > 0 ? this.state.snowmen[this.state.snowmen.length - 1].id : null;
    this.birdCombo = 0;
    this.comboTimer = 0;
    this.syncComboUI(false);
    this.applySeasonBodyClass();
    this.syncDockUI();
    this.syncHudUI();
    this.syncSettingsUI();
    this.syncOrnamentBar();
    this.updateBirdScreenPositions();
    this.showInfo(`Hoş geldin, ${this.state.username}`);
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    for (const c of [this.canvas, this.fxCanvas]) {
      c.width = Math.floor(this.width * this.dpr);
      c.height = Math.floor(this.height * this.dpr);
      c.style.width = `${this.width}px`;
      c.style.height = `${this.height}px`;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  seedAmbientParticles() {
    this.snowflakes = [];
    for (let i = 0; i < 160; i++) {
      this.snowflakes.push(this.makeSnowflake(true));
    }
    this.pollen = [];
    for (let i = 0; i < 36; i++) {
      this.pollen.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.4 + Math.random() * 2.2,
        vx: 8 + Math.random() * 14,
        vy: -5 + Math.random() * 10,
        alpha: 0.35 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  makeSnowflake(randomY = false) {
    const layer = Math.random(); // 0 far .. 1 near
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : -10 - Math.random() * 30,
      r: 1.1 + layer * 2.9,
      vy: 26 + layer * 72,
      vx: -10 + Math.random() * 24,
      driftPhase: Math.random() * Math.PI * 2,
      alpha: 0.32 + layer * 0.62,
      cleared: false,
    };
  }

  applySeasonBodyClass() {
    const isSummer = this.state.season === "summer";
    document.body.classList.toggle("season-summer", isSummer);
    document.body.classList.toggle("season-winter", !isSummer);
    this.dom.seasonIcon.innerHTML = isSummer ? ICONS.sun : ICONS.snowflake;
    this.dom.seasonPill.textContent = isSummer ? "Yaz" : "Kış";

    // Automatically swap Shovel <-> Pickaxe and Snowball <-> Stone between Winter and Summer
    if (this.dom.iconShovel) {
      this.dom.iconShovel.innerHTML = isSummer ? ICONS.pickaxe : ICONS.shovel;
      this.dom.nameShovel.textContent = isSummer ? "Kazma" : "Kar küre";
      document.getElementById("tool-shovel").setAttribute("aria-label", isSummer ? "Kazma" : "Kar küre");
    }
    if (this.dom.iconSnowball) {
      this.dom.iconSnowball.innerHTML = isSummer ? ICONS.stone : ICONS.snowball;
      this.dom.nameSnowball.textContent = isSummer ? "Taş" : "Kartopu";
      document.getElementById("tool-snowball").setAttribute("aria-label", isSummer ? "Taş" : "Kartopu");
    }
    if (this.dom.iconSnowman) {
      this.dom.iconSnowman.innerHTML = isSummer ? ICONS.stoneTower : ICONS.snowman;
      this.dom.nameSnowman.textContent = isSummer ? "Taş kule" : "Kardan adam";
      document.getElementById("tool-snowman").setAttribute("aria-label", isSummer ? "Taş kule" : "Kardan adam");
    }
    if (this.dom.iconClearAir) {
      this.dom.iconClearAir.innerHTML = isSummer ? ICONS.pickaxe3x : ICONS.clearAir;
      this.dom.nameClearAir.textContent = isSummer ? "3x Kazı" : "Kar temizle";
      this.dom.toolClearAir.setAttribute("aria-label", isSummer ? "Yeri 3x kazı" : "Kar temizle");
    }
    if (this.dom.snowBadgeIcon) {
      this.dom.snowBadgeIcon.innerHTML = isSummer ? ICONS.stonePile : ICONS.snowPile;
    }
  }

  getSelectedSnowman() {
    const list = this.state.snowmen;
    if (!list || list.length === 0) return null;
    let found = list.find((s) => s.id === this.selectedSnowmanId);
    if (!found) {
      found = list[list.length - 1];
      this.selectedSnowmanId = found.id;
    }
    return found;
  }

  syncDockUI() {
    this.dom.toolDock.classList.toggle("open", this.state.dockOpen);
    this.dom.toolDock.classList.toggle("collapsed", !this.state.dockOpen);
    this.dom.dockToggle.setAttribute("aria-expanded", String(this.state.dockOpen));
    this.dom.dockToggleLabel.textContent = this.state.dockOpen ? "Gizle" : "Araçlar";
    this.syncToolLocks();
  }

  syncToolLocks() {
    const gLocked = this.state.level < CLEAR_GROUND_UNLOCK_LVL;
    const aLocked = this.state.level < CLEAR_AIR_UNLOCK_LVL;
    if (this.dom.toolClearGround) this.dom.toolClearGround.classList.toggle("locked", gLocked);
    if (this.dom.toolClearAir) this.dom.toolClearAir.classList.toggle("locked", aLocked);
    if ((this.activeTool === "clear-ground" && gLocked) || (this.activeTool === "clear-air" && aLocked)) {
      this.activeTool = "shovel";
      for (const b of this.dom.toolBtns) b.classList.toggle("active", b.dataset.tool === "shovel");
    }
  }

  syncOrnamentBar() {
    const sm = this.getSelectedSnowman();
    const show = this.state.dockOpen && this.activeTool === "decorate" && Boolean(sm);
    this.dom.ornamentBar.classList.toggle("show", show);
    this.dom.ornScarf.classList.toggle("active", Boolean(sm?.scarf));
    this.dom.ornCarrot.classList.toggle("active", Boolean(sm?.carrot));
    this.dom.ornLights.classList.toggle("active", Boolean(sm?.lights));
  }

  syncHudUI() {
    if (this.dom.hudUsername) {
      this.dom.hudUsername.textContent = this.state.username || "Misafir";
    }
    const req = requiredPointsHForLevel(this.state.level);
    const pct = Math.max(0, Math.min(100, (this.state.pointsH / req) * 100));
    this.dom.levelValue.textContent = String(this.state.level);
    this.dom.levelBarFill.style.width = `${pct.toFixed(1)}%`;
    const curFmt = (this.state.pointsH / 100).toFixed(2).replace(".", ",");
    const reqFmt = String(req / 100);
    this.dom.levelPoints.textContent = `${curFmt} / ${reqFmt}`;

    const isSummer = this.state.season === "summer";
    const curRes = isSummer ? this.state.stones : this.state.snow;
    const maxRes = isSummer ? MAX_STONES : MAX_SNOW;
    this.dom.snowValue.textContent = String(curRes);
    this.dom.snowBarFill.style.width = `${(curRes / maxRes) * 100}%`;
  }

  syncCameraLabels() {
    this.dom.camPitchVal.textContent = `${Math.round(this.state.camera.pitch)}%`;
    this.dom.camYawVal.textContent = `${Math.round(this.state.camera.yaw)}°`;
    this.dom.camZoomVal.textContent = `${Math.round(this.state.camera.zoom)}%`;
  }

  syncSettingsUI() {
    this.dom.activeUsername.textContent = this.state.username;
    this.dom.camPitch.value = String(this.state.camera.pitch);
    this.dom.camYaw.value = String(this.state.camera.yaw);
    this.dom.camZoom.value = String(this.state.camera.zoom);
    this.syncCameraLabels();

    // Snow speed unlock at Level 50
    const speedUnlocked = this.state.level >= 50;
    this.dom.snowSpeed.disabled = !speedUnlocked;
    this.dom.snowSpeed.value = String(this.state.snowSpeed);
    if (speedUnlocked) {
      this.dom.snowSpeedVal.className = "";
      this.dom.snowSpeedVal.textContent = `${this.state.snowSpeed}%`;
    } else {
      this.dom.snowSpeedVal.className = "lock-label";
      this.dom.snowSpeedVal.textContent = "50. levelde açılır";
    }

    // Snow amount unlock at Level 100
    const amountUnlocked = this.state.level >= 100;
    this.dom.snowAmount.disabled = !amountUnlocked;
    this.dom.snowAmount.value = String(this.state.snowAmount);
    if (amountUnlocked) {
      this.dom.snowAmountVal.className = "";
      this.dom.snowAmountVal.textContent = `${this.state.snowAmount}%`;
    } else {
      this.dom.snowAmountVal.className = "lock-label";
      this.dom.snowAmountVal.textContent = "100. levelde açılır";
    }

    this.dom.soundToggle.classList.toggle("on", this.state.soundEnabled);
    this.dom.soundToggle.setAttribute("aria-pressed", String(this.state.soundEnabled));

    // Saved accounts chips
    const accounts = listAccounts();
    this.dom.accountList.innerHTML = "";
    for (const acc of accounts) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "account-chip" + (acc.username === this.state.username ? " active" : "");
      chip.textContent = `${acc.username} · Lv.${acc.level}`;
      chip.addEventListener("click", () => this.switchAccount(acc.username));
      this.dom.accountList.appendChild(chip);
    }
  }

  addPointsH(amountH) {
    this.state.pointsH += amountH;
    let leveledUp = false;
    while (this.state.pointsH >= requiredPointsHForLevel(this.state.level)) {
      this.state.pointsH -= requiredPointsHForLevel(this.state.level);
      this.state.level += 1;
      leveledUp = true;
    }
    this.syncHudUI();
    this.syncToolLocks();
    if (leveledUp) {
      this.triggerLevelUpCelebration(this.state.level);
      this.syncSettingsUI();
    }
    this.saveNow();
  }

  showWarning(title, sub) {
    sound.warn();
    this.dom.warningTitle.textContent = title;
    this.dom.warningSub.textContent = sub;
    this.dom.warningToast.classList.add("show");
    clearTimeout(this.warnTimer);
    this.warnTimer = setTimeout(() => {
      this.dom.warningToast.classList.remove("show");
    }, 2300);
  }

  showLowSnowWarning(kind = "snow") {
    if (kind === "stone") {
      this.showWarning("Az taş", "Taş kazmalısın");
    } else {
      this.showWarning("Az kar", "Kar küremelisin");
    }
  }

  showStorageFullWarning(kind = "snow") {
    if (this.fullWarnCd > 0) return;
    this.fullWarnCd = 1.4;
    const sub = kind === "stone" ? "Taş at veya taş kule yap" : "Kartopu at veya kardan adam yap";
    this.showWarning("Depo dolu", sub);
  }

  checkLowMaterialWarning(kind = "snow") {
    const val = kind === "stone" ? this.state.stones : this.state.snow;
    if (val < 20) {
      const sub = kind === "stone" ? "Taş kazmalısın" : "Kar küremelisin";
      this.showWarning("Malzeme azalıyor", sub);
    }
  }

  syncComboUI(visible = true, broken = false) {
    if (!this.dom.comboPanel) return;
    clearTimeout(this.comboHideTimer);
    this.dom.comboCount.textContent = `${this.birdCombo} / ${BIRD_COMBO_TARGET}`;
    const pct = Math.max(0, Math.min(100, (this.birdCombo / BIRD_COMBO_TARGET) * 100));
    this.dom.comboBarFill.style.width = `${pct}%`;
    this.syncComboTimerBar();
    this.dom.comboPanel.classList.toggle("broken", broken);
    if (visible) {
      this.dom.comboPanel.classList.add("show");
      if (broken) {
        this.comboHideTimer = setTimeout(() => {
          this.dom.comboPanel.classList.remove("show", "broken");
        }, 1050);
      }
    } else {
      this.dom.comboPanel.classList.remove("show", "broken");
    }
  }

  syncComboTimerBar() {
    if (!this.dom.comboTimerFill || !this.dom.comboTimerText) return;
    const tPct = Math.max(0, Math.min(100, (this.comboTimer / COMBO_TIMEOUT_SEC) * 100));
    this.dom.comboTimerFill.style.width = `${tPct}%`;
    this.dom.comboTimerText.textContent = `${Math.max(0, Math.ceil(this.comboTimer))} sn`;
  }

  registerBirdComboHit() {
    this.birdCombo = Math.min(BIRD_COMBO_TARGET, this.birdCombo + 1);
    this.comboTimer = COMBO_TIMEOUT_SEC;
    this.syncComboUI(true, false);

    // Increase bird frequency immediately while combo timer is active
    for (const b of this.world.birds) {
      if (b.state === "gone") {
        b.respawnTimer = Math.min(b.respawnTimer, 1.4 + Math.random() * 0.9);
      }
    }

    if (this.birdCombo >= BIRD_COMBO_TARGET) {
      this.spawnDeer();
      this.birdCombo = 0;
      this.comboTimer = 0;
      this.comboHideTimer = setTimeout(() => {
        this.syncComboUI(false, false);
      }, 900);
    }
  }

  breakBirdCombo() {
    if (this.birdCombo > 0) {
      this.birdCombo = 0;
      this.comboTimer = 0;
      this.syncComboUI(true, true);
    }
  }

  spawnDeer() {
    const deer = this.world.deer;
    if (!deer) return;
    deer.dir = Math.random() < 0.5 ? 1 : -1;
    deer.x = deer.dir === 1 ? -1.42 : 1.42;
    deer.z = 0.26 + Math.random() * 0.05; // right in front of the house snowbank
    deer.speed = 0.62 + Math.random() * 0.22;
    deer.gallopPhase = 0;
    deer.hitFade = 0;
    deer.active = true;
    sound.hitDeer();
    this.showInfo("Geyik geldi!");
  }

  showInfo(msg) {
    this.dom.infoToast.textContent = msg;
    this.dom.infoToast.classList.add("show");
    clearTimeout(this.infoTimer);
    this.infoTimer = setTimeout(() => {
      this.dom.infoToast.classList.remove("show");
    }, 1800);
  }

  triggerLevelUpCelebration(newLevel) {
    sound.levelUp();
    this.dom.levelupSub.textContent = `Level ${newLevel}`;
    this.dom.levelupBanner.classList.add("show");
    clearTimeout(this.levelupTimer);
    this.levelupTimer = setTimeout(() => {
      this.dom.levelupBanner.classList.remove("show");
    }, 2400);

    // Spawn vibrant golden confetti & star sparkles on #fx-canvas
    const colors = ["#ffe066", "#ffd43b", "#74c0fc", "#ff8787", "#63e6be", "#ffffff"];
    const cx = this.width * 0.5;
    const cy = this.height * 0.42;
    for (let i = 0; i < 68; i++) {
      const ang = (Math.PI * 2 * i) / 68 + (Math.random() - 0.5) * 0.25;
      const spd = 140 + Math.random() * 320;
      this.celebration.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        r: 3.5 + Math.random() * 4.5,
        color: colors[i % colors.length],
        life: 1.5 + Math.random() * 0.9,
        maxLife: 2.2,
        rot: Math.random() * Math.PI * 2,
        rotVel: (Math.random() - 0.5) * 10,
      });
    }
  }

  saveNow() {
    saveAccount(this.state);
  }

  // ===== Pointer Handling =====
  getCanvasPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    sound.ensureContext();
    const pt = this.getCanvasPoint(e);
    this.pointerDown = true;
    this.lastPointer = pt;
    this.hoverPointer = pt;

    // 1. Check fallen bird tap (eat fallen bird -> +3 level puanı!)
    const fallenBird = this.findFallenBirdAt(pt.x, pt.y);
    if (fallenBird) {
      this.eatBird(fallenBird);
      return;
    }

    // 2. Check fallen ornament grab (drag/flick left or right to destroy!)
    const orn = this.findFallenOrnamentAt(pt.x, pt.y);
    if (orn) {
      this.draggingOrnament = orn;
      orn.vx = 0;
      orn.vy = 0;
      orn.grounded = false;
      this.dragSamples = [{ x: pt.x, y: pt.y, t: performance.now() }];
      return;
    }

    // 3. Tool actions
    if (this.activeTool === "shovel") {
      this.useShovel(pt.x, pt.y);
    } else if (this.activeTool === "snowball") {
      this.tryThrowSnowball(pt.x, pt.y);
    } else if (this.activeTool === "snowman") {
      this.tryPlaceSnowman(pt.x, pt.y);
    } else if (this.activeTool === "clear-ground") {
      this.useGroundCleaner(pt.x, pt.y);
    } else if (this.activeTool === "clear-air") {
      this.useAirCleaner(pt.x, pt.y);
    } else if (this.activeTool === "decorate") {
      if (this.state.snowmen.length === 0) {
        this.showInfo("Önce kardan adam yapmalısın");
        return;
      }
      const picked = this.findSnowmanAt(pt.x, pt.y);
      if (picked) {
        this.selectedSnowmanId = picked.id;
        sound.decorate();
        this.syncOrnamentBar();
      }
    }
  }

  onPointerMove(e) {
    const pt = this.getCanvasPoint(e);
    this.hoverPointer = pt;

    if (this.draggingOrnament) {
      const g = screenToGround(pt.x, pt.y, this.width, this.height, this.state.camera);
      if (g) {
        this.draggingOrnament.x = Math.max(-1.4, Math.min(1.4, g.x));
        this.draggingOrnament.z = Math.max(0.18, Math.min(0.95, g.z));
      } else {
        this.draggingOrnament.y = Math.max(0.05, this.draggingOrnament.y + 0.01);
      }
      this.dragSamples.push({ x: pt.x, y: pt.y, t: performance.now() });
      if (this.dragSamples.length > 6) this.dragSamples.shift();
      return;
    }

    if (this.pointerDown) {
      if (this.activeTool === "clear-ground") {
        this.useGroundCleaner(pt.x, pt.y);
      } else if (this.activeTool === "clear-air") {
        this.useAirCleaner(pt.x, pt.y);
      } else if (this.activeTool === "shovel") {
        const dist = this.lastPointer ? Math.hypot(pt.x - this.lastPointer.x, pt.y - this.lastPointer.y) : 99;
        if (dist > 46) {
          this.useShovel(pt.x, pt.y);
          this.lastPointer = pt;
        }
      }
    }
  }

  onPointerUp() {
    this.pointerDown = false;
    if (this.draggingOrnament) {
      const orn = this.draggingOrnament;
      this.draggingOrnament = null;
      // Compute flick velocity (especially horizontal left/right!)
      if (this.dragSamples.length >= 2) {
        const first = this.dragSamples[0];
        const last = this.dragSamples[this.dragSamples.length - 1];
        const dt = Math.max(0.016, (last.t - first.t) / 1000);
        const vxPx = (last.x - first.x) / dt;
        const vyPx = (last.y - first.y) / dt;
        if (Math.abs(vxPx) > 260) {
          orn.vx = Math.max(-4.5, Math.min(4.5, vxPx / (this.width * 0.42)));
          orn.vy = Math.max(0.4, Math.min(1.6, Math.abs(vyPx) / this.height + 0.55));
          orn.angleVel = (vxPx > 0 ? 1 : -1) * (8 + Math.random() * 6);
          orn.flicked = true;
          orn.grounded = false;
          sound.flick();
        } else {
          orn.grounded = true;
          orn.y = 0;
        }
      } else {
        orn.grounded = true;
        orn.y = 0;
      }
      this.dragSamples = [];
    }
  }

  // ===== Actions =====
  useShovel(sx, sy) {
    const g = screenToGround(sx, sy, this.width, this.height, this.state.camera);
    if (!g) return;

    // Summer mode: Kazma (pickaxe) mines stones from the ground with exact same logic as Kar küre!
    if (this.state.season === "summer") {
      sound.pickaxe();
      this.shovelAnim = { x: sx, y: sy, progress: 0, alpha: 1, kind: "pickaxe" };
      this.addClearMark(g.x, g.z, 0.72, "stone");
      this.spawnBurst(sx, sy, "#cbd5e1", 9, 140);
      this.spawnBurst(sx, sy, "#8b7355", 6, 110);
      if (this.state.stones >= MAX_STONES) {
        this.showStorageFullWarning("stone");
      } else {
        this.state.stones = Math.min(MAX_STONES, this.state.stones + 1);
      }
      this.addPointsH(POINTS.SHOVEL);
      return;
    }

    sound.shovel();
    this.shovelAnim = { x: sx, y: sy, progress: 0, alpha: 1, kind: "shovel" };
    this.addClearMark(g.x, g.z, 0.72, "snow");
    this.spawnSnowBurst(sx, sy, 12, 140);

    // Every shovel scoop grants +1 snow (max 200) and +0.01 level points
    if (this.state.snow >= MAX_SNOW) {
      this.showStorageFullWarning("snow");
    } else {
      this.state.snow = Math.min(MAX_SNOW, this.state.snow + 1);
    }
    this.addPointsH(POINTS.SHOVEL);
  }

  tryThrowSnowball(tx, ty) {
    const isSummer = this.state.season === "summer";
    const cost = isSummer ? STONE_COST : SNOWBALL_COST;
    const pool = isSummer ? this.state.stones : this.state.snow;

    if (pool < cost) {
      this.showLowSnowWarning(isSummer ? "stone" : "snow");
      return;
    }

    // Check close-range bird restriction ONLY when targeting a close bird.
    // Does NOT block any other throw (trees, snowmen, ground, sky, distant birds).
    const aimedBird = this.findActiveBirdAt(tx, ty, 38);
    if (aimedBird && distanceToBird(aimedBird, this.state.camera) < BIRD_MIN_SHOOT_DIST) {
      this.tooCloseBirdId = aimedBird.id;
      sound.warn();
      this.showInfo("Kuşa çok yakınsın");
      return;
    }
    this.tooCloseBirdId = -1;

    // Deduct 20 snow (winter) or 20 stone (summer)
    if (isSummer) {
      this.state.stones = Math.max(0, this.state.stones - cost);
      sound.throwStone();
      this.checkLowMaterialWarning("stone");
    } else {
      this.state.snow = Math.max(0, this.state.snow - cost);
      sound.throwBall();
      this.checkLowMaterialWarning("snow");
    }
    this.syncHudUI();

    const origin = getLaunchOrigin(this.width, this.height);
    const dist = Math.hypot(tx - origin.x, ty - origin.y);
    const duration = Math.max(0.3, Math.min(0.62, dist / (isSummer ? 1200 : 1080)));

    this.snowballs.push({
      kind: isSummer ? "stone" : "snowball",
      startX: origin.x,
      startY: origin.y,
      targetX: tx,
      targetY: ty,
      x: origin.x,
      y: origin.y,
      shadowY: origin.y,
      progress: 0,
      duration,
      arcHeight: 58 + Math.min(125, dist * 0.22),
      r: isSummer ? STONE_BASE_RADIUS : SNOWBALL_BASE_RADIUS, // fixed slightly-above-standard size
      trail: [],
      done: false,
    });
    this.saveNow();
  }

  tryPlaceSnowman(sx, sy) {
    const isSummer = this.state.season === "summer";
    const g = screenToGround(sx, sy, this.width, this.height, this.state.camera);
    if (!g) return;
    const clampedZ = Math.max(0.24, Math.min(0.84, g.z));
    const clampedX = Math.max(-0.92, Math.min(0.92, g.x));

    // Summer mode: build a Stone Tower (Taş kule) using 50 taş (+2 level points!)
    if (isSummer) {
      if (this.state.stones < SNOWMAN_COST) {
        this.showLowSnowWarning("stone");
        return;
      }
      this.state.stones = Math.max(0, this.state.stones - SNOWMAN_COST);
      if (!Array.isArray(this.state.stoneTowers)) this.state.stoneTowers = [];
      const newTw = {
        id: this.nextStoneTowerId++,
        x: clampedX,
        z: clampedZ,
        hp: 100,
        maxHp: 100,
      };
      this.state.stoneTowers.push(newTw);
      this.snowmanFx.set(`t${newTw.id}`, { flash: 0, wobble: 0, wobbleVel: 0 });
      sound.stoneHit();
      sound.buildSnowman();
      this.spawnBurst(sx, sy, "#cbd5e1", 18, 175);
      this.spawnBurst(sx, sy, "#8b7355", 10, 145);
      this.addPointsH(POINTS.SNOWMAN_BUILD);
      this.checkLowMaterialWarning("stone");
      return;
    }

    if (this.state.snow < SNOWMAN_COST) {
      this.showLowSnowWarning("snow");
      return;
    }

    this.state.snow = Math.max(0, this.state.snow - SNOWMAN_COST);
    const newSm = {
      id: this.nextSnowmanId++,
      x: clampedX,
      z: clampedZ,
      hp: 100,
      maxHp: 100,
      scarf: false,
      carrot: false,
      lights: false,
    };
    this.state.snowmen.push(newSm);
    this.snowmanFx.set(newSm.id, { flash: 0, wobble: 0, wobbleVel: 0 });
    this.selectedSnowmanId = newSm.id;
    sound.buildSnowman();
    this.spawnSnowBurst(sx, sy, 22, 190);
    this.addPointsH(POINTS.SNOWMAN_BUILD);
    this.checkLowMaterialWarning("snow");
    this.syncOrnamentBar();
  }

  useGroundCleaner(sx, sy) {
    if (this.state.level < CLEAR_GROUND_UNLOCK_LVL) {
      sound.warn();
      this.showInfo(`Yer temizle ${CLEAR_GROUND_UNLOCK_LVL}. levelde açılır`);
      return;
    }
    const g = screenToGround(sx, sy, this.width, this.height, this.state.camera);
    if (!g) return;
    this.addClearMark(g.x, g.z, 1.35, "snow");
    this.spawnSnowBurst(sx, sy, 5, 95);
    if (this.clearGroundSnowCd <= 0) {
      if (this.state.snow >= MAX_SNOW) {
        this.showStorageFullWarning("snow");
      } else {
        this.state.snow = Math.min(MAX_SNOW, this.state.snow + 2);
        this.syncHudUI();
      }
      this.clearGroundSnowCd = 0.24;
    }
    if (this.clearSweepSoundCd <= 0) {
      sound.sweep();
      this.clearSweepSoundCd = 0.14;
    }
  }

  useAirCleaner(sx, sy) {
    const isSummer = this.state.season === "summer";
    if (this.state.level < CLEAR_AIR_UNLOCK_LVL) {
      sound.warn();
      const label = isSummer ? "Yeri 3x kazı" : "Kar temizle";
      this.showInfo(`${label} ${CLEAR_AIR_UNLOCK_LVL}. levelde açılır`);
      return;
    }

    // Summer mode: Yeri 3x kazı -> +3 taş & +0,03 level puanı per dig!
    if (isSummer) {
      if (this.clearAirSnowCd > 0) return;
      const g = screenToGround(sx, sy, this.width, this.height, this.state.camera);
      if (!g) return;
      sound.pickaxe();
      this.shovelAnim = { x: sx, y: sy, progress: 0, alpha: 1, kind: "pickaxe" };
      this.addClearMark(g.x, g.z, 1.05, "stone");
      this.spawnBurst(sx, sy, "#fde047", 10, 165);
      this.spawnBurst(sx, sy, "#cbd5e1", 12, 160);
      this.spawnBurst(sx, sy, "#8b7355", 8, 125);
      if (this.state.stones >= MAX_STONES) {
        this.showStorageFullWarning("stone");
      } else {
        this.state.stones = Math.min(MAX_STONES, this.state.stones + 3);
      }
      this.addPointsH(POINTS.SHOVEL * 3);
      this.clearAirSnowCd = 0.24;
      return;
    }

    // Winter mode: Kar temizle -> clears falling snow & adds +3 kar!
    const radius = 84;
    this.airSweep = { x: sx, y: sy, radius, alpha: 1 };
    let swept = 0;
    for (const f of this.snowflakes) {
      const dx = f.x - sx;
      const dy = f.y - sy;
      if (dx * dx + dy * dy < radius * radius) {
        f.alpha *= 0.2;
        f.x += (dx >= 0 ? 1 : -1) * 34;
        f.y -= 18;
        swept++;
      }
    }
    if (swept > 0 && this.clearAirSnowCd <= 0) {
      if (this.state.snow >= MAX_SNOW) {
        this.showStorageFullWarning("snow");
      } else {
        this.state.snow = Math.min(MAX_SNOW, this.state.snow + 3);
        this.syncHudUI();
      }
      this.clearAirSnowCd = 0.26;
    }
    if (this.clearSweepSoundCd <= 0) {
      sound.sweep();
      this.clearSweepSoundCd = 0.18;
    }
  }

  addClearMark(x, z, radius, kind = "snow") {
    // Merge close marks to keep array tiny & fast
    for (const m of this.clearMarks) {
      if (m.kind === kind && Math.hypot(m.x - x, m.z - z) < radius * 0.08) {
        m.alpha = Math.min(1, m.alpha + 0.35);
        m.radius = Math.max(m.radius, radius);
        return;
      }
    }
    this.clearMarks.push({ x, z, radius, kind, alpha: 0.9, angle: (Math.random() - 0.5) * 0.4 });
    if (this.clearMarks.length > 75) this.clearMarks.shift();
  }

  findSnowmanAt(sx, sy) {
    // Check frontmost (largest z) first
    const sorted = [...this.state.snowmen].sort((a, b) => b.z - a.z);
    for (const sm of sorted) {
      const sp = project(sm.x, 0, sm.z, this.width, this.height, this.state.camera);
      const s = sp.scale * 1.12;
      if (Math.abs(sx - sp.x) < 58 * s && sy < sp.y + 10 * s && sy > sp.y - 190 * s) {
        return sm;
      }
    }
    return null;
  }

  findStoneTowerAt(sx, sy) {
    const sorted = [...(this.state.stoneTowers || [])].sort((a, b) => b.z - a.z);
    for (const tw of sorted) {
      const sp = project(tw.x, 0, tw.z, this.width, this.height, this.state.camera);
      const s = sp.scale * 1.22;
      if (Math.abs(sx - sp.x) < 56 * s && sy < sp.y + 10 * s && sy > sp.y - 185 * s) {
        return tw;
      }
    }
    return null;
  }

  findActiveBirdAt(sx, sy, hitRadius = 32) {
    for (const b of this.world.birds) {
      if (b.state !== "perched" && b.state !== "flying" && b.state !== "swooping") continue;
      const r = hitRadius * Math.max(0.75, b.screenScale);
      const by = b.screenY - (b.state === "perched" ? 13 * b.screenScale : 6 * b.screenScale);
      if (Math.hypot(sx - b.screenX, sy - by) <= r) {
        return b;
      }
    }
    return null;
  }

  findFallenBirdAt(sx, sy) {
    for (const b of this.world.birds) {
      if (b.state !== "fallen") continue;
      if (Math.hypot(sx - b.screenX, sy - (b.screenY - 6 * b.screenScale)) <= 38 * Math.max(0.85, b.screenScale)) {
        return b;
      }
    }
    return null;
  }

  findFallenOrnamentAt(sx, sy) {
    for (let i = this.fallenOrnaments.length - 1; i >= 0; i--) {
      const orn = this.fallenOrnaments[i];
      if (orn.flicked) continue;
      const p = project(orn.x, orn.y, orn.z, this.width, this.height, this.state.camera);
      if (Math.hypot(sx - p.x, sy - (p.y - 6 * p.scale)) <= 34 * Math.max(0.85, p.scale)) {
        return orn;
      }
    }
    return null;
  }

  eatBird(bird) {
    sound.eatBird();
    this.spawnBurst(bird.screenX, bird.screenY - 8, "#fde047", 14, 150);
    this.spawnBurst(bird.screenX, bird.screenY - 8, "#e05a42", 8, 120);
    bird.state = "gone";
    // Faster respawn during active combo so chaining 5 birds feels brisk & fun!
    bird.respawnTimer = this.birdCombo > 0 ? 1.5 + Math.random() * 1.2 : 12 + Math.random() * 8;
    this.addPointsH(POINTS.EAT_BIRD);
  }

  collapseSnowman(sm, melted = false) {
    const idx = this.state.snowmen.indexOf(sm);
    if (idx === -1) return;
    const p = project(sm.x, 0, sm.z, this.width, this.height, this.state.camera);

    // Drop any worn ornaments onto the ground so the player can flick them left/right!
    const dropKinds = [];
    if (sm.scarf) dropKinds.push("scarf");
    if (sm.carrot) dropKinds.push("carrot");
    if (sm.lights) dropKinds.push("lights");
    dropKinds.forEach((kind, i) => {
      const offsetX = (i - (dropKinds.length - 1) / 2) * 0.11;
      this.fallenOrnaments.push({
        id: Math.random(),
        kind,
        x: sm.x + offsetX,
        y: 0.24 - i * 0.03,
        z: Math.min(0.92, sm.z + 0.04 + (i % 2) * 0.03),
        vx: (i - (dropKinds.length - 1) / 2) * 0.16,
        vy: 0.55 + Math.random() * 0.2,
        angle: (Math.random() - 0.5) * 0.6,
        angleVel: (Math.random() - 0.5) * 3.2,
        grounded: false,
        flicked: false,
        alpha: 1,
      });
    });

    this.state.snowmen.splice(idx, 1);
    this.snowmanFx.delete(sm.id);
    if (this.selectedSnowmanId === sm.id) {
      this.selectedSnowmanId =
        this.state.snowmen.length > 0 ? this.state.snowmen[this.state.snowmen.length - 1].id : null;
    }

    if (melted) {
      // Summer melt -> shimmering water puddle!
      this.state.puddles.push({
        x: sm.x,
        z: sm.z,
        alpha: 0.08,
      });
      if (this.state.puddles.length > 12) this.state.puddles.shift();
      this.spawnBurst(p.x, p.y - 12, "rgba(136, 208, 255, 0.9)", 22, 140);
    } else {
      sound.collapseSnowman();
      this.spawnSnowBurst(p.x, p.y - 46 * p.scale, 34, 240);
      this.addPointsH(POINTS.SNOWMAN_DESTROY);
    }

    this.syncOrnamentBar();
    this.saveNow();
  }

  resolveSnowballImpact(sb) {
    const tx = sb.targetX;
    const ty = sb.targetY;
    const isStone = sb.kind === "stone";

    // 0. Check fast running deer in front of the house (+4 level points!)
    const deer = this.world.deer;
    if (deer && deer.active) {
      const ds = deer.screenScale || 1;
      const inX = Math.abs(tx - deer.screenX) < 62 * ds;
      const inY = ty < deer.screenY + 12 * ds && ty > deer.screenY - 102 * ds;
      if (inX && inY) {
        sound.hitDeer();
        deer.active = false;
        deer.hitFade = 1;
        this.spawnBurst(deer.screenX, deer.screenY - 36 * ds, "#fde047", 20, 210);
        this.spawnBurst(deer.screenX, deer.screenY - 36 * ds, "#ffffff", 14, 175);
        this.addPointsH(POINTS.DEER_HIT);
        return;
      }
    }

    // 1. Check active birds (skip if too close — safe zone rule!)
    const hitBird = this.findActiveBirdAt(tx, ty, 38);
    if (hitBird && distanceToBird(hitBird, this.state.camera) >= BIRD_MIN_SHOOT_DIST) {
      sound.hitBird();
      this.spawnBurst(hitBird.screenX, hitBird.screenY - 6, "#e05a42", 9, 125);
      this.spawnBurst(
        hitBird.screenX,
        hitBird.screenY - 6,
        isStone ? "#cbd5e1" : "#f5fbff",
        11,
        120
      );
      hitBird.state = "falling";
      hitBird.vy = 0; // screen-space velocity downward (px/s)
      hitBird.spinVel = (hitBird.facing || 1) * 7.5;
      // Convert exact current screen pos to landing ground z
      const gLand = screenToGround(hitBird.screenX, Math.min(this.height * 0.86, Math.max(this.height * 0.56, hitBird.screenY + 180)), this.width, this.height, this.state.camera);
      hitBird.fallTargetY = gLand ? project(gLand.x, 0, gLand.z, this.width, this.height, this.state.camera).y : this.height * 0.78;
      hitBird.fallX = gLand ? gLand.x : hitBird.x;
      hitBird.fallZ = gLand ? Math.max(0.24, Math.min(0.84, gLand.z)) : 0.45;
      this.registerBirdComboHit();
      this.showInfo("Vurulan kuşları topla");
      return;
    }

    // Any snowball/stone throw that does NOT hit a bird (or deer) breaks the combo!
    this.breakBirdCombo();

    // 2. Check Multiple Snowmen (frontmost first; never shrinks!)
    const hitSm = this.findSnowmanAt(tx, ty);
    if (hitSm) {
      if (isStone) {
        sound.stoneHit();
        this.spawnBurst(tx, ty, "#cbd5e1", 10, 145);
      } else {
        sound.hitSnowman();
      }
      const sp = project(hitSm.x, 0, hitSm.z, this.width, this.height, this.state.camera);
      const fx = this.snowmanFx.get(hitSm.id) || { flash: 0, wobble: 0, wobbleVel: 0 };
      fx.flash = 1;
      fx.wobbleVel = (tx < sp.x ? 1 : -1) * 4.2;
      this.snowmanFx.set(hitSm.id, fx);
      this.spawnSnowBurst(tx, ty, 18, 165);
      hitSm.hp = Math.max(0, hitSm.hp - 20);
      if (hitSm.hp <= 0) {
        this.collapseSnowman(hitSm, false);
      } else {
        this.saveNow();
      }
      return;
    }

    // 2b. Check Stone Towers (built in Summer; collapse gives +0,2 level points!)
    const hitTw = this.findStoneTowerAt(tx, ty);
    if (hitTw) {
      sound.stoneHit();
      const sp = project(hitTw.x, 0, hitTw.z, this.width, this.height, this.state.camera);
      const key = `t${hitTw.id}`;
      const fx = this.snowmanFx.get(key) || { flash: 0, wobble: 0, wobbleVel: 0 };
      fx.flash = 1;
      fx.wobbleVel = (tx < sp.x ? 1 : -1) * 3.4;
      this.snowmanFx.set(key, fx);
      this.spawnBurst(tx, ty, "#cbd5e1", 16, 170);
      hitTw.hp = Math.max(0, hitTw.hp - 20);
      if (hitTw.hp <= 0) {
        const idx = this.state.stoneTowers.indexOf(hitTw);
        if (idx !== -1) this.state.stoneTowers.splice(idx, 1);
        this.snowmanFx.delete(key);
        sound.collapseSnowman();
        this.spawnBurst(sp.x, sp.y - 60 * sp.scale, "#94a3b8", 28, 230);
        this.spawnBurst(sp.x, sp.y - 60 * sp.scale, "#64748b", 18, 210);
        this.addPointsH(POINTS.SNOWMAN_DESTROY);
      } else {
        this.saveNow();
      }
      return;
    }

    // 3. Check Trees (shakes tree, knocks snow off -> +0.02 level points in winter!)
    // House is intentionally IGNORED — snowballs and stones never hit the house!
    for (let i = this.world.trees.length - 1; i >= 0; i--) {
      const tree = this.world.trees[i];
      const tp = project(tree.x, 0, tree.z, this.width, this.height, this.state.camera);
      const s = tp.scale;
      const h = tree.height * 390 * s;
      const w = tree.width * 340 * s;
      const inX = Math.abs(tx - tp.x) < w * 0.48;
      const inY = ty < tp.y && ty > tp.y - h;
      if (inX && inY) {
        if (isStone) {
          sound.stoneHit();
          this.spawnBurst(tx, ty, "#4ade80", 10, 130);
          this.spawnBurst(tx, ty, "#cbd5e1", 6, 120);
        } else {
          sound.hitTree();
          this.spawnSnowBurst(tx, ty, 24, 180);
          // Cascade snow clumps from higher branches
          for (let k = 0; k < 10; k++) {
            this.particles.push({
              x: tp.x + (Math.random() - 0.5) * w * 0.65,
              y: tp.y - h * (0.3 + Math.random() * 0.55),
              vx: (Math.random() - 0.5) * 65,
              vy: 40 + Math.random() * 90,
              gravity: 240,
              r: 4 + Math.random() * 4.5,
              color: "#ffffff",
              alpha: 0.95,
              life: 0.75 + Math.random() * 0.35,
              maxLife: 1.1,
            });
          }
          if (this.seasonMix < 0.85 && tree.snowLoad > 0.1) {
            tree.snowLoad = Math.max(0.22, tree.snowLoad - 0.24);
            this.addPointsH(POINTS.TREE_SNOW);
          }
        }
        tree.shakeVel = (tx < tp.x ? 1 : -1) * 0.48;
        // Scare birds perched on this tree
        for (const b of this.world.birds) {
          if (b.state === "perched" && b.perch && b.perch.treeId === tree.id) {
            this.pickNextPerch(b);
          }
        }
        return;
      }
    }

    // 4. Open ground/sky soft burst (never collides with house!)
    if (isStone) {
      sound.stoneHit();
      this.spawnBurst(tx, ty, "#94a3b8", 10, 110);
    } else {
      this.spawnSnowBurst(tx, ty, 12, 110);
    }
  }

  pickNextPerch(bird) {
    // Mostly fly directly between house roof and pine tree perches!
    if (Math.random() < 0.18) {
      bird.fromPerch = bird.perch;
      bird.state = "swooping";
      bird.swoopPos = {
        x: (Math.random() * 2 - 1) * 0.48,
        y: 0.24 + Math.random() * 0.14,
        z: 0.9 + Math.random() * 0.06,
      };
      bird.flightProgress = 0;
      bird.flightDuration = 1.6;
      return;
    }
    const choices = this.world.perches.filter((p) => p !== bird.perch);
    const next = choices[Math.floor(Math.random() * choices.length)];
    bird.fromPerch = bird.perch;
    bird.targetPerch = next;
    bird.flightProgress = 0;
    bird.flightDuration = 1.25 + Math.random() * 0.7;
    bird.state = "flying";
  }

  updateBirdScreenPositions() {
    for (const b of this.world.birds) {
      if (b.state === "perched") {
        const pp = getPerchScreenPos(b.perch, this.width, this.height, this.state.camera, this.world, this.time);
        b.screenX = pp.x;
        b.screenY = pp.y;
        b.screenScale = pp.scale;
        b.z = pp.z;
        b.x = (pp.x - this.width * 0.5) / (this.width * 0.5);
        b.y = Math.max(0.15, (this.height - pp.y) / this.height);
      } else if (b.state === "flying") {
        const fromPos = getPerchScreenPos(b.fromPerch, this.width, this.height, this.state.camera, this.world, this.time);
        const toPos = getPerchScreenPos(b.targetPerch, this.width, this.height, this.state.camera, this.world, this.time);
        const t = Math.max(0, Math.min(1, b.flightProgress));
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const arc = Math.sin(t * Math.PI) * 58;
        b.screenX = fromPos.x + (toPos.x - fromPos.x) * ease;
        b.screenY = fromPos.y + (toPos.y - fromPos.y) * ease - arc;
        b.screenScale = fromPos.scale + (toPos.scale - fromPos.scale) * ease;
        b.z = fromPos.z + (toPos.z - fromPos.z) * ease;
        b.facing = toPos.x >= fromPos.x ? 1 : -1;
        b.x = (b.screenX - this.width * 0.5) / (this.width * 0.5);
        b.y = Math.max(0.15, (this.height - b.screenY) / this.height);
      } else if (b.state === "swooping") {
        const fromPos = getPerchScreenPos(b.fromPerch, this.width, this.height, this.state.camera, this.world, this.time);
        const swoopScreen = project(b.swoopPos.x, b.swoopPos.y, b.swoopPos.z, this.width, this.height, this.state.camera);
        const t = Math.max(0, Math.min(1, b.flightProgress));
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        b.screenX = fromPos.x + (swoopScreen.x - fromPos.x) * ease;
        b.screenY = fromPos.y + (swoopScreen.y - fromPos.y) * ease - Math.sin(t * Math.PI) * 35;
        b.screenScale = fromPos.scale + (swoopScreen.scale - fromPos.scale) * ease;
        b.z = fromPos.z + (b.swoopPos.z - fromPos.z) * ease;
        b.facing = swoopScreen.x >= fromPos.x ? 1 : -1;
        b.x = b.swoopPos.x * ease;
        b.y = b.swoopPos.y;
      } else if (b.state === "fallen") {
        const gp = project(b.fallX ?? b.x, 0, b.fallZ ?? 0.45, this.width, this.height, this.state.camera);
        b.screenX = gp.x;
        b.screenY = gp.y;
        b.screenScale = gp.scale;
        b.z = b.fallZ ?? 0.45;
      }
    }
  }

  spawnSnowBurst(x, y, count, speed) {
    this.spawnBurst(x, y, "#f5fbff", count, speed);
  }

  spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.28 + Math.random() * 0.72);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        gravity: 340,
        r: 2.2 + Math.random() * 3.6,
        color,
        alpha: 0.95,
        life: 0.38 + Math.random() * 0.42,
        maxLife: 0.8,
      });
    }
  }

  // ===== Simulation Update =====
  update(dt) {
    this.time += dt;
    this.clearSweepSoundCd = Math.max(0, this.clearSweepSoundCd - dt);
    this.clearGroundSnowCd = Math.max(0, this.clearGroundSnowCd - dt);
    this.clearAirSnowCd = Math.max(0, this.clearAirSnowCd - dt);
    this.deerDustCd = Math.max(0, this.deerDustCd - dt);
    this.fullWarnCd = Math.max(0, (this.fullWarnCd || 0) - dt);

    // 15-second combo countdown timer
    if (this.birdCombo > 0) {
      this.comboTimer -= dt;
      this.syncComboTimerBar();
      if (this.comboTimer <= 0) {
        this.breakBirdCombo();
      }
    }

    // Update fast running deer in front of the house
    const deer = this.world.deer;
    if (deer) {
      if (deer.active) {
        deer.x += deer.dir * deer.speed * dt;
        deer.gallopPhase += dt * 15;
        if (this.deerDustCd <= 0) {
          this.deerDustCd = 0.09;
          const p = project(deer.x - deer.dir * 0.08, 0, deer.z, this.width, this.height, this.state.camera);
          this.particles.push({
            x: p.x,
            y: p.y - 4,
            vx: -deer.dir * (45 + Math.random() * 40),
            vy: -25 - Math.random() * 30,
            gravity: 120,
            r: 3 + Math.random() * 3.5,
            color: this.seasonMix > 0.5 ? "rgba(214, 198, 170, 0.72)" : "rgba(240, 249, 255, 0.85)",
            alpha: 0.85,
            life: 0.35 + Math.random() * 0.2,
            maxLife: 0.55,
          });
        }
        if (deer.x > 1.48 || deer.x < -1.48) {
          deer.active = false;
        }
      } else {
        deer.hitFade = Math.max(0, deer.hitFade - dt * 2.2);
      }
    }

    // Smooth season transition (winter 0 <-> summer 1)
    const targetSeason = this.state.season === "summer" ? 1 : 0;
    this.seasonMix += (targetSeason - this.seasonMix) * Math.min(1, dt * 1.45);

    // Summer melting logic: EVERY snowman stays FULL size, its HP bar drains, then melts into its own puddle!
    if (this.seasonMix > 0.48) {
      const toMelt = [];
      for (const sm of this.state.snowmen) {
        sm.hp = Math.max(0, sm.hp - dt * 16.5 * this.seasonMix);
        if (sm.hp <= 0) toMelt.push(sm);
      }
      for (const sm of toMelt) {
        this.collapseSnowman(sm, true);
      }
    }

    // Puddles fade in during summer and gently freeze back under snow in winter
    for (let i = this.state.puddles.length - 1; i >= 0; i--) {
      const pd = this.state.puddles[i];
      if (this.state.season === "summer") {
        pd.alpha = Math.min(1, pd.alpha + dt * 1.4);
      } else {
        pd.alpha = Math.max(0, pd.alpha - dt * 0.22);
        if (pd.alpha <= 0.01) this.state.puddles.splice(i, 1);
      }
    }

    // Snowmen & Stone Towers wobble & flash recovery
    for (const sm of this.state.snowmen) {
      let fx = this.snowmanFx.get(sm.id);
      if (!fx) {
        fx = { flash: 0, wobble: 0, wobbleVel: 0 };
        this.snowmanFx.set(sm.id, fx);
      }
      fx.flash = Math.max(0, fx.flash - dt * 3.8);
      fx.wobbleVel += -fx.wobble * 48 * dt;
      fx.wobbleVel *= Math.pow(0.08, dt);
      fx.wobble += fx.wobbleVel * dt;
    }
    for (const tw of this.state.stoneTowers || []) {
      const key = `t${tw.id}`;
      let fx = this.snowmanFx.get(key);
      if (!fx) {
        fx = { flash: 0, wobble: 0, wobbleVel: 0 };
        this.snowmanFx.set(key, fx);
      }
      fx.flash = Math.max(0, fx.flash - dt * 3.8);
      fx.wobbleVel += -fx.wobble * 56 * dt;
      fx.wobbleVel *= Math.pow(0.07, dt);
      fx.wobble += fx.wobbleVel * dt;
    }

    // Trees spring-shake & snow refill in winter
    for (const t of this.world.trees) {
      t.shakeVel += -t.shakeAngle * 34 * dt;
      t.shakeVel *= Math.pow(0.06, dt);
      t.shakeAngle += t.shakeVel * dt;
      if (this.seasonMix < 0.35 && t.snowLoad < 1) {
        t.snowLoad = Math.min(1, t.snowLoad + dt * 0.032);
      }
    }

    // Gradually refill ground clear marks during winter snowfall
    if (this.seasonMix < 0.35) {
      for (let i = this.clearMarks.length - 1; i >= 0; i--) {
        this.clearMarks[i].alpha -= dt * 0.022;
        if (this.clearMarks[i].alpha <= 0.02) this.clearMarks.splice(i, 1);
      }
    } else if (this.seasonMix > 0.7) {
      // Fade marks out smoothly as grass appears in summer
      for (let i = this.clearMarks.length - 1; i >= 0; i--) {
        this.clearMarks[i].alpha -= dt * 0.3;
        if (this.clearMarks[i].alpha <= 0.02) this.clearMarks.splice(i, 1);
      }
    }

    // Chimney smoke puffs (originating directly from chimney cap)
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.34;
      this.smoke.push({
        x: this.world.house.x + 0.145,
        y: 0.455,
        z: this.world.house.z - 0.008,
        vx: 0.025 + Math.random() * 0.02,
        vy: 0.07 + Math.random() * 0.03,
        radius: 10 + Math.random() * 6,
        alpha: 0.52,
      });
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const puff = this.smoke[i];
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.radius += 14 * dt;
      puff.alpha -= 0.16 * dt;
      if (puff.alpha <= 0.01) this.smoke.splice(i, 1);
    }

    // Update falling snow (respects unlocked speed/amount settings)
    const speedFactor = this.state.level >= 50 ? this.state.snowSpeed / 100 : 1;
    const amountFactor = this.state.level >= 100 ? this.state.snowAmount / 100 : 1;
    const targetFlakes = Math.round(Math.max(20, Math.min(280, 145 * amountFactor)));
    while (this.snowflakes.length < targetFlakes) {
      this.snowflakes.push(this.makeSnowflake(true));
    }
    if (this.snowflakes.length > targetFlakes) {
      this.snowflakes.length = targetFlakes;
    }
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      f.y += f.vy * speedFactor * dt;
      f.x += (f.vx + Math.sin(this.time * 1.4 + f.driftPhase) * 18) * speedFactor * dt;
      if (f.y > this.height + 12 || f.x < -20 || f.x > this.width + 20) {
        this.snowflakes[i] = this.makeSnowflake(false);
      }
    }

    // Summer pollen & butterflies
    if (this.seasonMix > 0.15) {
      for (const m of this.pollen) {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(this.time * 1.5 + m.phase) * 8) * dt;
        if (m.x > this.width + 10) m.x = -10;
        if (m.y < -10) m.y = this.height + 10;
        if (m.y > this.height + 10) m.y = -10;
      }
      for (const bf of this.world.butterflies) {
        bf.x += bf.vx * dt;
        if (bf.x > 1.15) bf.vx = -Math.abs(bf.vx);
        if (bf.x < -1.15) bf.vx = Math.abs(bf.vx);
      }
    }

    // Update birds AI & exact perch flight physics
    const comboActive = this.birdCombo > 0;
    let activeFlyingOrPerched = this.world.birds.filter(
      (x) => x.state === "perched" || x.state === "flying" || x.state === "swooping"
    ).length;

    // During active combo, ensure fresh birds fly in swiftly so the 5-hit combo is always achievable!
    if (comboActive && activeFlyingOrPerched < 2 && this.world.birds.length < 4) {
      const p = this.world.perches[Math.floor(Math.random() * this.world.perches.length)];
      const nb = createBird(Date.now() + Math.random(), p, 1);
      nb.fromPerch = { x: Math.random() < 0.5 ? -1.35 : 1.35, y: 0.72, z: p.z };
      nb.targetPerch = p;
      nb.perch = p;
      nb.flightProgress = 0;
      nb.flightDuration = 1.1;
      nb.state = "flying";
      this.world.birds.push(nb);
      activeFlyingOrPerched++;
    }

    for (let bi = this.world.birds.length - 1; bi >= 0; bi--) {
      const b = this.world.birds[bi];
      if (b.state === "gone") {
        // Trim temporary bonus birds once combo is over
        if (!comboActive && this.world.birds.length > 2) {
          this.world.birds.splice(bi, 1);
          continue;
        }
        // Spawn birds noticeably faster while combo countdown is active
        const rate = comboActive ? (activeFlyingOrPerched === 0 ? 3.8 : 2.2) : 1;
        b.respawnTimer -= dt * rate;
        if (b.respawnTimer <= 0) {
          const p = this.world.perches[Math.floor(Math.random() * this.world.perches.length)];
          b.fromPerch = { x: Math.random() < 0.5 ? -1.35 : 1.35, y: 0.72, z: p.z };
          b.targetPerch = p;
          b.perch = p;
          b.flightProgress = 0;
          b.flightDuration = comboActive ? 1.15 : 1.65;
          b.state = "flying";
        }
        continue;
      }

      if (b.state === "perched") {
        b.stateTimer -= dt;
        if (b.stateTimer <= 0) {
          this.pickNextPerch(b);
          b.stateTimer = comboActive ? 3.0 + Math.random() * 3.0 : 5.5 + Math.random() * 6.5;
        }
      } else if (b.state === "flying") {
        b.wingPhase += dt * 16;
        b.flightProgress += dt / Math.max(0.4, b.flightDuration);
        if (b.flightProgress >= 1) {
          b.perch = b.targetPerch;
          b.state = "perched";
          b.flightProgress = 1;
          b.stateTimer = comboActive ? 3.0 + Math.random() * 3.0 : 5.5 + Math.random() * 6.5;
        }
      } else if (b.state === "swooping") {
        b.wingPhase += dt * 17;
        b.flightProgress += dt / Math.max(0.5, b.flightDuration);
        if (b.flightProgress >= 1) {
          const p = this.world.perches[Math.floor(Math.random() * this.world.perches.length)];
          b.fromPerch = b.swoopPos;
          b.targetPerch = p;
          b.flightProgress = 0;
          b.flightDuration = 1.5;
          b.state = "flying";
        }
      } else if (b.state === "falling") {
        b.vy += 420 * dt;
        b.screenY += b.vy * dt;
        b.spin += b.spinVel * dt;
        const targetY = b.fallTargetY ?? this.height * 0.78;
        if (b.screenY >= targetY) {
          b.screenY = targetY;
          b.vy = 0;
          b.state = "fallen";
        }
      }
    }

    // Recompute pixel-exact screen coordinates for perched/flying/swooping birds
    this.updateBirdScreenPositions();

    // Update projectiles in flight (snowballs in Winter, stones in Summer)
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const sb = this.snowballs[i];
      sb.progress += dt / sb.duration;
      const t = Math.min(1, sb.progress);
      sb.x = sb.startX + (sb.targetX - sb.startX) * t;
      sb.shadowY = sb.startY + (sb.targetY - sb.startY) * t;
      const arc = Math.sin(t * Math.PI) * sb.arcHeight;
      sb.y = sb.shadowY - arc;
      const baseR = sb.kind === "stone" ? STONE_BASE_RADIUS : SNOWBALL_BASE_RADIUS;
      sb.r = baseR * (1.06 - t * 0.42);
      sb.trail.push({ x: sb.x, y: sb.y, r: sb.r });
      if (sb.trail.length > 7) sb.trail.shift();

      if (sb.progress >= 1) {
        this.resolveSnowballImpact(sb);
        this.snowballs.splice(i, 1);
      }
    }

    // Update fallen ornaments physics (flick left/right to destroy!)
    for (let i = this.fallenOrnaments.length - 1; i >= 0; i--) {
      const orn = this.fallenOrnaments[i];
      if (orn === this.draggingOrnament) continue;
      if (!orn.grounded || orn.flicked) {
        orn.x += orn.vx * dt;
        orn.y += orn.vy * dt;
        orn.vy -= 2.4 * dt;
        orn.angle += orn.angleVel * dt;
        if (orn.flicked) {
          orn.alpha -= dt * 0.85;
          if (Math.abs(orn.x) > 1.7 || orn.alpha <= 0.02) {
            const p = project(Math.max(-1.1, Math.min(1.1, orn.x)), Math.max(0, orn.y), orn.z, this.width, this.height, this.state.camera);
            this.spawnSnowBurst(p.x, p.y, 10, 100);
            this.fallenOrnaments.splice(i, 1);
            continue;
          }
        } else if (orn.y <= 0) {
          orn.y = 0;
          orn.vy = 0;
          orn.vx *= 0.25;
          orn.angleVel = 0;
          orn.grounded = true;
        }
      }
    }

    // Update transient particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update shovel animation
    if (this.shovelAnim) {
      this.shovelAnim.progress += dt * 4.4;
      this.shovelAnim.alpha = Math.max(0, 1 - this.shovelAnim.progress);
      if (this.shovelAnim.progress >= 1) this.shovelAnim = null;
    }

    // Update air sweep halo
    if (this.airSweep) {
      this.airSweep.alpha -= dt * 2.8;
      if (this.airSweep.alpha <= 0.01) this.airSweep = null;
    }

    // Update celebration confetti on #fx-canvas
    if (this.celebration.length > 0) {
      for (let i = this.celebration.length - 1; i >= 0; i--) {
        const c = this.celebration[i];
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 320 * dt;
        c.vx *= Math.pow(0.45, dt);
        c.rot += c.rotVel * dt;
        if (c.life <= 0) this.celebration.splice(i, 1);
      }
    }

    // Periodic autosave
    this.saveTimer += dt;
    if (this.saveTimer >= 6) {
      this.saveTimer = 0;
      this.saveNow();
    }
  }

  renderCelebration() {
    this.fxCtx.clearRect(0, 0, this.width, this.height);
    if (this.celebration.length === 0) return;
    for (const c of this.celebration) {
      this.fxCtx.save();
      this.fxCtx.globalAlpha = Math.max(0, Math.min(1, c.life / 0.8));
      this.fxCtx.translate(c.x, c.y);
      this.fxCtx.rotate(c.rot);
      this.fxCtx.fillStyle = c.color;
      this.fxCtx.fillRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
      this.fxCtx.restore();
    }
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    this.update(dt);

    this.renderer.render(this.ctx, this.width, this.height, {
      time: this.time,
      seasonMix: this.seasonMix,
      camera: this.state.camera,
      world: this.world,
      state: this.state,
      clearMarks: this.clearMarks,
      snowflakes: this.snowflakes,
      pollen: this.pollen,
      particles: this.particles,
      snowballs: this.snowballs,
      smoke: this.smoke,
      fallenOrnaments: this.fallenOrnaments,
      shovelAnim: this.shovelAnim,
      airSweep: this.airSweep,
      hoverPointer: this.hoverPointer,
      activeTool: this.activeTool,
      selectedSnowmanId: this.selectedSnowmanId,
      snowmanFx: this.snowmanFx,
      draggingOrnament: this.draggingOrnament,
      tooCloseBirdId: this.tooCloseBirdId,
    });

    this.renderCelebration();

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.__karBahcesi = new KarBahcesiGame();
});
