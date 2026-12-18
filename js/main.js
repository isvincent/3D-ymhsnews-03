// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - 主控制器（整合 Three.js、RWD 3D 鏡頭自適應、PWA 離線快取、GSAP、Tone.js 與雲端同步）
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  loadSchoolEmblem,
  createEmblemTexture,
  createFloorTexture,
  DashboardScreenManager
} from "./textures.js";
import { SoundEngine } from "./sound.js";
import { NewsroomWorld } from "./scene-world.js";
import { ArchiveCabinetSystem } from "./cabinet-papers.js";

class YMHSNewsArchiveApp {
  constructor() {
    this.container = document.getElementById("canvas-container");
    this.sound = new SoundEngine();
    this.archiveData = this.normalizeArchiveData(window.YMHS_ARCHIVE_DATA || {});

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.pointerDownInfo = null;

    this.sidebarFilterMode = "historic"; // 'historic' | 'future'
    this.currentPdfContext = null; // { year, items, index }
    this.deferredInstallPrompt = null;

    // 基準攝影機視角座標集（會經由 getResponsivePreset 依螢幕比例智慧調整）
    this.cameraPresets = {
      panorama: { pos: [0, 6.3, 18.2], target: [0, 2.5, -3.2] },
      cabinet: { pos: [0, 3.0, -0.2], target: [0, 2.5, -8.8] },
      stage: { pos: [-3.8, 3.1, 4.4], target: [-11.5, 2.2, 1.8] },
      press: { pos: [4.2, 3.4, 2.6], target: [12.2, 2.4, 0.8] },
      outdoor: { pos: [-2.2, 4.6, 24.5], target: [-7.5, 1.8, 16.0] }
    };

    this.init();
  }

  // 確保不論未來新增多少年份，永遠自動保留最新年份往後 10 年的預留抽屜
  normalizeArchiveData(raw) {
    const data = JSON.parse(JSON.stringify(raw));
    const years = Array.isArray(data.years) ? data.years : [];
    const realYears = years.filter((y) => !y.isFuture);
    const minY = realYears.length ? Math.min(...realYears.map((y) => y.year)) : 2009;
    const maxRealY = realYears.length ? Math.max(...realYears.map((y) => y.year)) : 2026;

    const map = new Map();
    years.forEach((y) => map.set(y.year, y));

    const complete = [];
    for (let y = minY; y <= maxRealY + 10; y++) {
      if (map.has(y)) {
        const entry = map.get(y);
        entry.isFuture = y > maxRealY && (entry.count || 0) === 0;
        complete.push(entry);
      } else {
        complete.push({
          year: y,
          label: `${y}年`,
          folderId: null,
          folderUrl:
            data.rootFolderUrl ||
            "https://drive.google.com/drive/folders/13BCUSDr706Oahv922mA8EaUQfSoAPxsb",
          isFuture: y > maxRealY,
          count: 0,
          items: []
        });
      }
    }

    data.minYear = minY;
    data.maxExistingYear = maxRealY;
    data.maxDrawerYear = maxRealY + 10;
    data.years = complete;
    data.totalArticles = complete.reduce((acc, y) => acc + (y.items ? y.items.length : 0), 0);
    return data;
  }

  async init() {
    // 1. 初始化 Three.js 渲染器、場景與鏡頭
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / window.innerHeight,
      0.15,
      170
    );

    // 2. OrbitControls：桌面拖曳旋轉 + 滾輪縮放；手機單指旋轉 + 雙指縮放
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    this.applyResponsiveCameraFov();
    const initPreset = this.getResponsivePreset("panorama");
    this.camera.position.set(...initPreset.pos);
    this.controls.target.set(...initPreset.target);
    this.controls.update();

    // 3. 載入校徽.jpg 與建立動態儀表板管理器
    this.emblemImg = await loadSchoolEmblem("./校徽.jpg");
    this.emblemTex = createEmblemTexture(this.emblemImg);
    this.floorTex = createFloorTexture();
    this.screenManager = new DashboardScreenManager(this.archiveData, this.emblemImg);

    // 4. 建立擬真演播廳建築、運轉機械設備、互動人物與 28 座年份抽屜櫃
    this.world = new NewsroomWorld(
      this.scene,
      this.emblemTex,
      this.floorTex,
      this.screenManager
    );

    this.cabinet = new ArchiveCabinetSystem(
      this.scene,
      this.archiveData,
      this.emblemImg,
      this.emblemTex,
      this.sound,
      (pdfPayload) => this.handleOpenPdfModal(pdfPayload)
    );

    // 5. 綁定 RWD 介面高度觀測、PWA Service Worker、按鈕與指針事件
    this.setupHudResizeObserver();
    this.initPWA();
    this.bindUI();
    this.bindPointerEvents();
    this.renderSidebarDrawers();
    this.updateHeaderSummary();

    // 手機與平板直式螢幕預設收合左側清單，保持完整 3D 視野
    if (window.innerWidth <= 900) {
      this.setSidebarCollapsed(true);
    }

    // 處理 PWA 捷徑網址參數 (?view=cabinet | ?view=stage | ?year=2025)
    this.handleUrlParams();

    window.addEventListener("resize", () => this.onResize());
    window.addEventListener("orientationchange", () => setTimeout(() => this.onResize(), 120));
    this.animate();
  }

  // ==========================================================================
  // RWD 響應式 3D 鏡頭視野 (FOV) 與介面動態避讓
  // ==========================================================================
  applyResponsiveCameraFov() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    // 直式手機或窄視窗自動擴大垂直 FOV，避免左右兩側建築與抽屜櫃被裁切
    if (aspect < 0.65) {
      this.camera.fov = 64;
    } else if (aspect < 1.0) {
      this.camera.fov = 56;
    } else {
      this.camera.fov = 48;
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  getResponsivePreset(key) {
    const base = this.cameraPresets[key] || this.cameraPresets.panorama;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect >= 1.0) return base;

    // 直式螢幕自動微幅拉遠距離，使主體完整納入窄螢幕中
    const extraZ = aspect < 0.65 ? 4.8 : 2.6;
    if (key === "panorama") {
      return {
        pos: [base.pos[0], base.pos[1] + 0.8, base.pos[2] + extraZ],
        target: base.target
      };
    }
    if (key === "cabinet") {
      return {
        pos: [base.pos[0], base.pos[1] + 0.2, base.pos[2] + extraZ * 1.15],
        target: base.target
      };
    }
    return base;
  }

  setupHudResizeObserver() {
    const hud = document.getElementById("top-hud");
    if (!hud) return;
    const updateOffset = () => {
      const rect = hud.getBoundingClientRect();
      const offset = Math.ceil(rect.bottom + 10);
      document.documentElement.style.setProperty("--top-hud-offset", `${offset}px`);
    };
    updateOffset();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateOffset);
      ro.observe(hud);
    }
    window.addEventListener("resize", updateOffset);
  }

  onResize() {
    this.applyResponsiveCameraFov();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  handleUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const yearParam = Number(params.get("year"));
    const viewParam = params.get("view");
    if (yearParam && !Number.isNaN(yearParam)) {
      setTimeout(() => this.focusAndOpenYearDrawer(yearParam), 400);
    } else if (viewParam && this.cameraPresets[viewParam]) {
      setTimeout(() => {
        this.setActiveDockBtn(viewParam);
        const p = this.getResponsivePreset(viewParam);
        this.flyCameraTo(p.pos, p.target, 1.0);
      }, 350);
    }
  }

  // ==========================================================================
  // PWA 註冊 (Service Worker、安裝提示與離線狀態偵測)
  // ==========================================================================
  initPWA() {
    // 1. 註冊 Service Worker（使用相對路徑 ./sw.js 以相容 GitHub Pages 子目錄）
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("./sw.js", { scope: "./" })
          .then((reg) => {
            reg.addEventListener("updatefound", () => {
              const newWorker = reg.installing;
              if (!newWorker) return;
              newWorker.addEventListener("statechange", () => {
                if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                  this.showToast("✨ 新版典藏館資源已就緒，重新整理即可套用更新");
                }
              });
            });
          })
          .catch((err) => console.warn("Service Worker 註冊略過:", err));
      });
    }

    // 2. 攔截 PWA 安裝事件並顯示「📲 安裝 App」按鈕
    const installBtn = document.getElementById("btn-install-pwa");
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        const { outcome } = await this.deferredInstallPrompt.userChoice;
        if (outcome === "accepted") {
          this.showToast("📲 感謝安裝「梅高 3D 新聞館」應用程式！");
          installBtn.hidden = true;
        }
        this.deferredInstallPrompt = null;
      });
    }

    window.addEventListener("appinstalled", () => {
      this.deferredInstallPrompt = null;
      if (installBtn) installBtn.hidden = true;
    });

    // 3. 線上 / 離線狀態即時監控
    const updateOnlineStatus = () => {
      const online = navigator.onLine;
      const dot = document.getElementById("network-dot");
      const badge = document.getElementById("offline-badge");
      if (dot) dot.classList.toggle("offline", !online);
      if (badge) badge.hidden = online;
      if (!online) {
        this.showToast("📴 已切換至 PWA 離線快取模式，仍可自由瀏覽 3D 演播廳與歷年抽屜！");
      }
    };
    window.addEventListener("online", () => {
      updateOnlineStatus();
      this.showToast("🌐 網路已恢復連線！");
    });
    window.addEventListener("offline", updateOnlineStatus);
    updateOnlineStatus();
  }

  // ==========================================================================
  // 攝影機平滑飛行運鏡與「回到全景」
  // ==========================================================================
  flyCameraTo(posArr, targetArr, duration = 1.1) {
    const tooltip = document.getElementById("hover-tooltip");
    if (tooltip) tooltip.style.display = "none";
    this.sound.playCameraWhoosh();
    if (window.gsap) {
      gsap.killTweensOf(this.camera.position);
      gsap.killTweensOf(this.controls.target);
      gsap.to(this.camera.position, {
        x: posArr[0],
        y: posArr[1],
        z: posArr[2],
        duration,
        ease: "power3.inOut"
      });
      gsap.to(this.controls.target, {
        x: targetArr[0],
        y: targetArr[1],
        z: targetArr[2],
        duration,
        ease: "power3.inOut",
        onUpdate: () => this.controls.update()
      });
    } else {
      this.camera.position.set(...posArr);
      this.controls.target.set(...targetArr);
      this.controls.update();
    }
  }

  resetToPanorama() {
    this.cabinet.closeActiveDrawer(false);
    this.updatePaperGalleryBar();
    this.hideCharacterDialog();
    this.highlightActiveSidebarChip(null);
    this.setActiveDockBtn("panorama");
    const p = this.getResponsivePreset("panorama");
    this.flyCameraTo(p.pos, p.target, 1.15);
  }

  // 開啟指定年份抽屜並運鏡聚焦於飛出的多張 3D 紙張（含手機直式自動距離最佳化）
  focusAndOpenYearDrawer(yearNum, options = {}) {
    const entry = this.cabinet.openDrawerByYear(yearNum, options);
    if (!entry) return;

    this.highlightActiveSidebarChip(yearNum);
    this.updatePaperGalleryBar();

    const items = entry.yearObj.items || [];
    if (items.length > 0) {
      const sample = items[0];
      this.screenManager.setFocusHeadline({
        year: yearNum,
        date: sample.date,
        title: sample.title,
        category: sample.category
      });
    } else {
      this.screenManager.setFocusHeadline({
        year: yearNum,
        date: `${yearNum}.01.01`,
        title: entry.yearObj.isFuture
          ? `${yearNum}年度未來擴充預留抽屜 · 等待未來新聞剪輯歸檔`
          : `${yearNum}年度目前尚無剪報檔案`,
        category: entry.yearObj.isFuture ? "未來預留" : "年度卷宗"
      });
    }

    const drawerPos = this.cabinet.getDrawerWorldPosition(entry);
    const galleryX = THREE.MathUtils.clamp(drawerPos.x, -5.2, 5.2);
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    let camDistZ = 0.45;
    if (aspect < 0.65) {
      camDistZ = 4.6;
    } else if (aspect < 1.0) {
      camDistZ = 2.6;
    }

    this.flyCameraTo([galleryX, 2.72, camDistZ], [galleryX, 2.5, -5.5], 0.95);
  }

  // ==========================================================================
  // 智慧指針拾取：嚴格區分拖曳旋轉視角與點選 3D 物件（抽屜 / 紙張 / 人物 / 機械）
  // ==========================================================================
  bindPointerEvents() {
    const dom = this.renderer.domElement;
    const tooltip = document.getElementById("hover-tooltip");

    dom.addEventListener("pointerdown", (e) => {
      if (!this.sound.initialized && this.sound.enabled) {
        this.sound.startAmbient();
      }
      this.pointerDownInfo = {
        x: e.clientX,
        y: e.clientY,
        time: performance.now()
      };
    });

    dom.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const hit = this.raycastScene(e.clientX, e.clientY);
      if (hit && hit.userData) {
        dom.style.cursor = "pointer";
        tooltip.style.display = "block";
        tooltip.style.left = `${Math.min(window.innerWidth - 280, e.clientX + 16)}px`;
        tooltip.style.top = `${Math.max(16, e.clientY - 12)}px`;
        tooltip.textContent = hit.userData.label || "點擊互動";

        if (
          hit.userData.interactType === "paper" ||
          hit.userData.interactType === "placeholder_paper"
        ) {
          this.cabinet.setHoveredPaper(hit);
        } else {
          this.cabinet.setHoveredPaper(null);
        }
      } else {
        dom.style.cursor = "grab";
        tooltip.style.display = "none";
        this.cabinet.setHoveredPaper(null);
      }
    });

    dom.addEventListener("pointerleave", () => {
      tooltip.style.display = "none";
      this.cabinet.setHoveredPaper(null);
    });

    dom.addEventListener("pointerup", (e) => {
      if (!this.pointerDownInfo) return;
      const dx = e.clientX - this.pointerDownInfo.x;
      const dy = e.clientY - this.pointerDownInfo.y;
      const dist = Math.hypot(dx, dy);
      const dt = performance.now() - this.pointerDownInfo.time;
      this.pointerDownInfo = null;

      if (dist > 8 || dt > 550) return;

      const hit = this.raycastScene(e.clientX, e.clientY);
      if (!hit || !hit.userData) return;

      const type = hit.userData.interactType;
      if (type === "paper" || type === "placeholder_paper") {
        this.cabinet.selectPaperMesh(hit);
      } else if (type === "drawer") {
        this.focusAndOpenYearDrawer(hit.userData.year);
      } else if (type === "character") {
        this.handleCharacterInteraction(hit.userData);
      } else if (type === "machine") {
        this.handleMachineInteraction(hit.userData);
      }
    });
  }

  raycastScene(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const targets = [
      ...this.cabinet.interactablePapers,
      ...this.cabinet.interactableDrawers,
      ...this.world.interactables
    ];
    const intersects = this.raycaster.intersectObjects(targets, true);
    if (intersects.length === 0) return null;

    for (const hit of intersects) {
      if (hit.object && hit.object.userData && hit.object.userData.rootInteractable) {
        return hit.object.userData.rootInteractable;
      }
    }
    return null;
  }

  // ==========================================================================
  // 人物與運轉設備互動對話邏輯
  // ==========================================================================
  pickRandomRealArticle(filterCategory = null) {
    const pool = [];
    (this.archiveData.years || []).forEach((y) => {
      (y.items || []).forEach((item, idx) => {
        if (!filterCategory || item.category === filterCategory) {
          pool.push({ year: y.year, item, idx });
        }
      });
    });
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  handleCharacterInteraction(uData) {
    const elapsed = this.clock.getElapsedTime();
    this.world.triggerCharacterWave(uData.characterId, elapsed);
    this.sound.playCharacterTalk(uData.pitchIdx || 0);

    if (uData.characterId === "anchor") {
      const picked = this.pickRandomRealArticle();
      if (picked) {
        this.screenManager.setFocusHeadline({
          year: picked.year,
          date: picked.item.date,
          title: picked.item.title,
          category: picked.item.category
        });
        this.showCharacterDialog({
          badge: "LIVE 新聞主播",
          name: uData.name,
          text: `各位觀眾您好！為您播報楊梅高中歷年精選頭條：【${picked.item.date}】「${picked.item.title}」（收錄於 ${picked.year} 年抽屜，分類：${picked.item.category}）。您想立刻拉開該年份抽屜閱讀原件嗎？`,
          actions: [
            {
              label: `📂 拉開 ${picked.year} 年抽屜看紙張`,
              onClick: () => {
                const pageIdx = Math.floor(picked.idx / this.cabinet.papersPerPage);
                this.focusAndOpenYearDrawer(picked.year, { pageIndex: pageIdx });
              }
            },
            {
              label: "📄 直接開啟此篇 PDF",
              secondary: true,
              onClick: () => {
                const yr = this.archiveData.years.find((y) => y.year === picked.year);
                this.handleOpenPdfModal({
                  isPlaceholder: false,
                  year: picked.year,
                  item: picked.item,
                  indexInYear: picked.idx,
                  allItemsInDrawer: yr ? yr.items : [picked.item]
                });
              }
            }
          ]
        });
      }
    } else if (uData.characterId === "curator") {
      this.showCharacterDialog({
        badge: "典藏館館長",
        name: uData.name,
        text: `歡迎來到梅高新聞典藏館！目前雲端硬碟共收錄 ${this.archiveData.minYear} 至 ${this.archiveData.maxExistingYear} 年合計 ${this.archiveData.totalArticles} 篇新聞剪輯，並在右側特別保留了 ${this.archiveData.maxExistingYear + 1} 至 ${this.archiveData.maxDrawerYear} 共 10 年的未來擴充抽屜！`,
        actions: [
          {
            label: "📂 開啟 2025 年豐收抽屜 (43篇)",
            onClick: () => this.focusAndOpenYearDrawer(2025)
          },
          {
            label: "🚀 查看 2027 未來預留抽屜",
            secondary: true,
            onClick: () => this.focusAndOpenYearDrawer(this.archiveData.maxExistingYear + 1)
          }
        ]
      });
    } else if (uData.characterId === "director") {
      const isLive = this.world.toggleLiveShowLighting();
      this.showCharacterDialog({
        badge: "現場總導播",
        name: uData.name,
        text: isLive
          ? "🎬 已為您切換至【LIVE 特別頭條演播燈光模式】！請看頭頂聚光燈束、軌道自動攝影機與控台多軌頻譜儀正全力運作中！"
          : "💡 已恢復【標準典藏館溫潤照明模式】。您可以隨時點擊軌道攝影機或右側滾筒印刷機體驗設備運轉互動！",
        actions: [
          {
            label: isLive ? "切換回標準照明" : "✨ 啟動 LIVE 燈光秀",
            onClick: () => this.handleCharacterInteraction(uData)
          },
          {
            label: "📊 查看東側統計儀表板",
            secondary: true,
            onClick: () => {
              const p = this.getResponsivePreset("press");
              this.flyCameraTo(p.pos, p.target);
            }
          }
        ]
      });
    } else if (uData.characterId === "student") {
      const honor =
        this.pickRandomRealArticle("繁星升學") || this.pickRandomRealArticle("體育競技");
      this.showCharacterDialog({
        badge: "特派學生記者",
        name: uData.name,
        text: honor
          ? `學長姐超厲害！我在整理剪報時發現這篇【${honor.item.date}】「${honor.item.title}」！不管是繁星放榜、跆拳道田徑奪金還是管樂發表會，都在抽屜櫃裡完整保存喔！`
          : "我正在印刷機旁整理歷年梅高新聞剪報，點選北牆任一抽屜就能看到當年所有新聞紙張飛出來喔！",
        actions: honor
          ? [
              {
                label: `📂 前往 ${honor.year} 年抽屜`,
                onClick: () => {
                  const pIdx = Math.floor(honor.idx / this.cabinet.papersPerPage);
                  this.focusAndOpenYearDrawer(honor.year, { pageIndex: pIdx });
                }
              }
            ]
          : []
      });
    }
  }

  handleMachineInteraction(uData) {
    if (uData.machineId === "printing_press") {
      const boosted = this.world.togglePressBoost();
      this.sound.playMachineBoost();
      this.showToast(
        boosted
          ? "🖨️ 滾筒新聞印刷機已切換至【高速加印運轉模式】！"
          : "🖨️ 滾筒新聞印刷機已恢復【常規巡航印刷速度】。"
      );
    } else if (uData.machineId === "camera_dolly") {
      const cruising = this.world.toggleDollyCruise();
      this.sound.playClick();
      this.showToast(
        cruising
          ? "🎥 攝影棚軌道搖臂攝影機已恢復【自動軌道追蹤取景】。"
          : "🎥 攝影棚軌道搖臂攝影機已【鎖定當前取景位置】。"
      );
    } else if (uData.machineId === "sng_van") {
      this.sound.playCharacterTalk(2);
      this.showCharacterDialog({
        badge: "SNG 衛星轉播車",
        name: "雲端硬碟即時同步系統",
        text: `📡 衛星鏈路正常運作中！連接目標：楊梅高中新聞剪輯雲端資料夾（目前共 ${this.archiveData.totalArticles} 篇剪報、涵蓋 ${this.archiveData.minYear}–${this.archiveData.maxExistingYear} 年並預留未來 10 年抽屜）。若雲端新增了年份或 PDF 檔案，可立即執行同步！`,
        actions: [
          {
            label: "🔄 立即同步雲端硬碟",
            onClick: () => this.syncFromCloudDrive()
          },
          {
            label: "🔗 開啟雲端硬碟資料夾",
            secondary: true,
            onClick: () => window.open(this.archiveData.rootFolderUrl, "_blank")
          }
        ]
      });
    }
  }

  showCharacterDialog({ badge, name, text, actions = [] }) {
    const box = document.getElementById("character-dialog");
    document.getElementById("dialog-badge").textContent = badge;
    document.getElementById("dialog-name").textContent = name;
    document.getElementById("dialog-body").textContent = text;

    const actionsEl = document.getElementById("dialog-actions");
    actionsEl.innerHTML = "";
    actions.forEach((act) => {
      const btn = document.createElement("button");
      btn.className = `dialog-action-btn ${act.secondary ? "secondary" : ""}`;
      btn.textContent = act.label;
      btn.addEventListener("click", () => act.onClick());
      actionsEl.appendChild(btn);
    });

    box.classList.add("visible");
  }

  hideCharacterDialog() {
    document.getElementById("character-dialog").classList.remove("visible");
  }

  // ==========================================================================
  // PDF 原件檢閱模態視窗（點選 3D 紙張後展現真實 PDF 內容）
  // ==========================================================================
  handleOpenPdfModal(payload) {
    if (payload.isPlaceholder) {
      const y = payload.yearObj;
      this.showCharacterDialog({
        badge: y.isFuture ? "未來 10 年預留抽屜" : "空白年度卷宗",
        name: `${y.year}年度 新聞典藏夾`,
        text: y.isFuture
          ? `此為預留供 ${y.year} 年使用的未來新聞抽屜。未來只需在 Google 雲端硬碟新增「${y.year}年」資料夾並上傳「日期_主題.pdf」檔案，同步後即可自動裝入新聞紙張！`
          : `${y.year} 年度資料夾目前尚無新聞剪輯 PDF 檔案。上傳後同步即可自動顯示。`,
        actions: [
          {
            label: "🔗 前往 Google 雲端硬碟資料夾",
            onClick: () => window.open(y.folderUrl || this.archiveData.rootFolderUrl, "_blank")
          }
        ]
      });
      return;
    }

    this.currentPdfContext = {
      year: payload.year,
      items: payload.allItemsInDrawer || [payload.item],
      index: payload.indexInYear || 0
    };
    this.renderCurrentPdfModalItem();
    document.getElementById("pdf-modal-backdrop").classList.add("open");
  }

  renderCurrentPdfModalItem() {
    if (!this.currentPdfContext) return;
    const { year, items, index } = this.currentPdfContext;
    const item = items[index];
    if (!item) return;

    this.screenManager.setFocusHeadline({
      year,
      date: item.date,
      title: item.title,
      category: item.category
    });

    document.getElementById("pdf-meta-line").textContent =
      `${year}年度抽屜 · 第 ${index + 1} / ${items.length} 張剪報紙 · 📅 ${item.date} · 【${item.category}】`;
    document.getElementById("pdf-main-title").textContent = item.title;
    document.getElementById("pdf-filename-tag").textContent = `原始檔名：${item.fileName}`;

    const iframe = document.getElementById("pdf-iframe");
    iframe.src = item.previewUrl;

    document.getElementById("pdf-open-drive").href = item.viewUrl;
    document.getElementById("pdf-download-link").href = item.downloadUrl;

    document.getElementById("pdf-prev-btn").disabled = index <= 0;
    document.getElementById("pdf-next-btn").disabled = index >= items.length - 1;
  }

  closePdfModal() {
    const backdrop = document.getElementById("pdf-modal-backdrop");
    backdrop.classList.remove("open");
    document.getElementById("pdf-iframe").src = "about:blank";
  }

  // ==========================================================================
  // 雲端硬碟動態同步（支援本地 server.py 即時爬取 & GitHub Pages 靜態 JSON 熱重載）
  // ==========================================================================
  async applyUpdatedArchivePayload(newPayload, sourceLabel) {
    this.archiveData = this.normalizeArchiveData(newPayload);
    window.YMHS_ARCHIVE_DATA = this.archiveData;

    this.emblemImg = await loadSchoolEmblem(`./校徽.jpg?t=${Date.now()}`);
    this.screenManager.setArchiveData(this.archiveData);
    this.cabinet.rebuildWithData(this.archiveData);
    this.renderSidebarDrawers();
    this.updateHeaderSummary();
    this.updatePaperGalleryBar();

    this.sound.playCharacterTalk(1);
    this.showToast(
      `✅ ${sourceLabel}完成！共 ${this.archiveData.totalArticles} 篇剪報、${this.archiveData.years.length} 座抽屜（含未來10年預留）`
    );
  }

  async syncFromCloudDrive() {
    const btn = document.getElementById("btn-sync-drive");
    const origHTML = btn.innerHTML;
    btn.innerHTML = '⏳ <span class="btn-label-collapsible">同步中...</span>';
    btn.disabled = true;

    try {
      // 1. 優先嘗試本地或伺服器端 /api/sync 即時連線爬取 Google 雲端硬碟
      const resp = await fetch("./api/sync", { cache: "no-store" });
      if (resp.ok) {
        const resJson = await resp.json();
        if (resJson && resJson.ok && resJson.data) {
          await this.applyUpdatedArchivePayload(resJson.data, "雲端硬碟即時同步");
          return;
        }
      }
      throw new Error("StaticHostingMode");
    } catch (_) {
      // 2. GitHub Pages 等純靜態託管環境：重新抓取最新部署之 ./data/archive-data.json（配合 GitHub Actions 自動排程更新）
      try {
        const staticResp = await fetch(`./data/archive-data.json?t=${Date.now()}`, {
          cache: "no-store"
        });
        if (staticResp.ok) {
          const staticData = await staticResp.json();
          await this.applyUpdatedArchivePayload(staticData, "遠端靜態資料庫同步");
          return;
        }
      } catch (e2) {
        console.warn("離線或靜態資料讀取略過:", e2);
      }
      this.showToast(
        `📁 目前顯示最新快取資料（共 ${this.archiveData.totalArticles} 篇剪報 · 同步時間 ${this.archiveData.lastSyncedAt || "最新"}）`
      );
    } finally {
      btn.innerHTML = origHTML;
      btn.disabled = false;
    }
  }

  // ==========================================================================
  // HUD 介面、側邊抽屜清單、全域關鍵字搜尋綁定
  // ==========================================================================
  bindUI() {
    document.getElementById("btn-top-panorama").addEventListener("click", () => this.resetToPanorama());
    document.getElementById("btn-mobile-panorama").addEventListener("click", () => this.resetToPanorama());
    document.getElementById("dock-panorama").addEventListener("click", () => this.resetToPanorama());

    const presetsMap = [
      ["dock-cabinet", "cabinet"],
      ["dock-stage", "stage"],
      ["dock-press", "press"],
      ["dock-outdoor", "outdoor"]
    ];
    presetsMap.forEach(([id, key]) => {
      document.getElementById(id).addEventListener("click", () => {
        this.setActiveDockBtn(key);
        const p = this.getResponsivePreset(key);
        this.flyCameraTo(p.pos, p.target, 1.05);
      });
    });

    // 音效開關
    const soundBtn = document.getElementById("btn-toggle-sound");
    const soundIcon = document.getElementById("sound-icon");
    const soundLabel = document.getElementById("sound-label");
    soundBtn.addEventListener("click", () => {
      const on = this.sound.toggle();
      if (on) this.sound.startAmbient();
      if (soundIcon) soundIcon.textContent = on ? "🔊" : "🔇";
      if (soundLabel) soundLabel.textContent = on ? "音效開啟" : "音效靜音";
    });

    document.getElementById("btn-sync-drive").addEventListener("click", () => this.syncFromCloudDrive());

    document.getElementById("btn-close-sidebar").addEventListener("click", () => this.setSidebarCollapsed(true));
    document.getElementById("btn-open-sidebar").addEventListener("click", () => this.setSidebarCollapsed(false));

    document.getElementById("tab-historic").addEventListener("click", () => {
      this.sidebarFilterMode = "historic";
      document.getElementById("tab-historic").classList.add("active");
      document.getElementById("tab-future").classList.remove("active");
      this.renderSidebarDrawers();
    });
    document.getElementById("tab-future").addEventListener("click", () => {
      this.sidebarFilterMode = "future";
      document.getElementById("tab-future").classList.add("active");
      document.getElementById("tab-historic").classList.remove("active");
      this.renderSidebarDrawers();
    });

    document.getElementById("paper-prev-page").addEventListener("click", () => {
      this.cabinet.changePaperPage(-1);
      this.updatePaperGalleryBar();
    });
    document.getElementById("paper-next-page").addEventListener("click", () => {
      this.cabinet.changePaperPage(1);
      this.updatePaperGalleryBar();
    });
    document.getElementById("paper-close-drawer").addEventListener("click", () => {
      this.cabinet.closeActiveDrawer(false);
      this.highlightActiveSidebarChip(null);
      this.updatePaperGalleryBar();
    });

    document.getElementById("dialog-close-btn").addEventListener("click", () => this.hideCharacterDialog());

    document.getElementById("pdf-close-btn").addEventListener("click", () => this.closePdfModal());
    document.getElementById("pdf-footer-close").addEventListener("click", () => this.closePdfModal());
    document.getElementById("pdf-modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "pdf-modal-backdrop") this.closePdfModal();
    });

    document.getElementById("pdf-prev-btn").addEventListener("click", () => {
      if (this.currentPdfContext && this.currentPdfContext.index > 0) {
        this.currentPdfContext.index--;
        this.sound.playPaperSelect();
        this.renderCurrentPdfModalItem();
      }
    });
    document.getElementById("pdf-next-btn").addEventListener("click", () => {
      if (
        this.currentPdfContext &&
        this.currentPdfContext.index < this.currentPdfContext.items.length - 1
      ) {
        this.currentPdfContext.index++;
        this.sound.playPaperSelect();
        this.renderCurrentPdfModalItem();
      }
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closePdfModal();
      }
    });

    const searchInput = document.getElementById("search-input");
    const clearBtn = document.getElementById("search-clear-btn");
    const dropdown = document.getElementById("search-results-dropdown");

    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      clearBtn.style.display = q ? "block" : "none";
      if (!q) {
        dropdown.style.display = "none";
        return;
      }

      const matches = [];
      (this.archiveData.years || []).forEach((y) => {
        (y.items || []).forEach((it, idx) => {
          if (
            it.title.toLowerCase().includes(q) ||
            it.date.toLowerCase().includes(q) ||
            it.category.toLowerCase().includes(q)
          ) {
            matches.push({ year: y.year, item: it, idx });
          }
        });
      });

      dropdown.innerHTML = "";
      if (matches.length === 0) {
        dropdown.innerHTML = `<div class="search-result-item"><div class="search-result-title">找不到包含「${searchInput.value}」的新聞剪輯</div></div>`;
      } else {
        matches.slice(0, 25).forEach((m) => {
          const row = document.createElement("div");
          row.className = "search-result-item";
          row.innerHTML = `
            <div class="search-result-meta">📂 ${m.year}年抽屜 · 📅 ${m.item.date} · ${m.item.category}</div>
            <div class="search-result-title">${m.item.title}</div>
          `;
          row.addEventListener("click", () => {
            dropdown.style.display = "none";
            const pageIdx = Math.floor(m.idx / this.cabinet.papersPerPage);
            this.focusAndOpenYearDrawer(m.year, { pageIndex: pageIdx });
          });
          dropdown.appendChild(row);
        });
      }
      dropdown.style.display = "block";
    });

    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      clearBtn.style.display = "none";
      dropdown.style.display = "none";
    });
  }

  setSidebarCollapsed(collapsed) {
    const sb = document.getElementById("drawer-sidebar");
    const pill = document.getElementById("btn-open-sidebar");
    if (collapsed) {
      sb.classList.add("collapsed");
      pill.style.display = "block";
    } else {
      sb.classList.remove("collapsed");
      pill.style.display = "none";
    }
  }

  renderSidebarDrawers() {
    const listEl = document.getElementById("drawer-list");
    listEl.innerHTML = "";

    const years = (this.archiveData.years || []).filter((y) =>
      this.sidebarFilterMode === "future" ? y.isFuture : !y.isFuture
    );

    years.forEach((y) => {
      const btn = document.createElement("button");
      btn.className = `drawer-chip ${y.isFuture ? "future" : ""}`;
      btn.dataset.year = y.year;
      if (this.cabinet.activeDrawer && this.cabinet.activeDrawer.yearObj.year === y.year) {
        btn.classList.add("active");
      }
      btn.innerHTML = `
        <div class="chip-year">🗄️ ${y.year}年</div>
        <div class="chip-count">${y.isFuture ? "未來預留抽屜" : `新聞 ${y.count} 篇`}</div>
      `;
      btn.addEventListener("click", () => {
        this.focusAndOpenYearDrawer(y.year);
        if (window.innerWidth <= 900) {
          this.setSidebarCollapsed(true);
        }
      });
      listEl.appendChild(btn);
    });
  }

  highlightActiveSidebarChip(yearNum) {
    document.querySelectorAll(".drawer-chip").forEach((el) => {
      el.classList.toggle("active", Number(el.dataset.year) === yearNum);
    });
  }

  setActiveDockBtn(key) {
    const map = {
      panorama: "dock-panorama",
      cabinet: "dock-cabinet",
      stage: "dock-stage",
      press: "dock-press",
      outdoor: "dock-outdoor"
    };
    Object.entries(map).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle("active", k === key && k !== "panorama");
    });
  }

  updatePaperGalleryBar() {
    const bar = document.getElementById("paper-gallery-bar");
    const st = this.cabinet.getPaginationState();
    if (!st) {
      bar.classList.remove("visible");
      return;
    }
    bar.classList.add("visible");
    const info = document.getElementById("paper-bar-info");
    if (st.isFuture) {
      info.textContent = `📂 ${st.year}年【未來預留抽屜】· 點選紙張看說明`;
    } else if (st.totalItems === 0) {
      info.textContent = `📂 ${st.year}年抽屜 · 尚無剪報檔案`;
    } else {
      info.textContent = `📂 ${st.year}年 (${st.totalItems}張紙) · 第 ${st.currentPage}/${st.totalPages} 批 · 點紙看PDF`;
    }

    document.getElementById("paper-prev-page").disabled = st.currentPage <= 1;
    document.getElementById("paper-next-page").disabled = st.currentPage >= st.totalPages;
  }

  updateHeaderSummary() {
    const sub = document.getElementById("archive-summary-text");
    sub.textContent = `已收錄 ${this.archiveData.minYear}–${this.archiveData.maxExistingYear} 年共 ${this.archiveData.totalArticles} 篇剪報 ｜ 預留 ${this.archiveData.maxExistingYear + 1}–${this.archiveData.maxDrawerYear} 未來 10 年抽屜`;
  }

  showToast(msg) {
    const toast = document.getElementById("toast-banner");
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
  }

  // ==========================================================================
  // 主動畫渲染迴圈
  // ==========================================================================
  animate() {
    requestAnimationFrame(() => this.animate());
    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.controls.update();
    this.world.update(elapsed, delta);
    this.cabinet.update(elapsed);
    this.screenManager.updateDynamic(elapsed);

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.ymhsApp = new YMHSNewsArchiveApp();
});
