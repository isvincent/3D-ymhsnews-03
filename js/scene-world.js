// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - 擬真新聞演播廳建築、動態運轉設備與互動人物
import * as THREE from "three";

export class NewsroomWorld {
  constructor(scene, emblemTex, floorTex, screenManager) {
    this.scene = scene;
    this.emblemTex = emblemTex;
    this.floorTex = floorTex;
    this.screenManager = screenManager;

    this.interactables = []; // 供 Raycaster 拾取之人物與機械設備
    this.characters = [];
    this.animatedParts = {
      pressRollers: [],
      conveyorPapers: [],
      tapeReels: [],
      ceilingFans: [],
      signalRings: [],
      dollyGroup: null,
      dollyCamHead: null,
      tallyLightMat: null,
      sngDish: null,
      roofRadar: null,
      tickerCylinder: null
    };

    this.pressBoost = false;
    this.dollyPaused = false;
    this.liveShowMode = false;
    this.studioSpotLights = [];

    this.buildLightingAndSky();
    this.buildArchitecture();
    this.buildBroadcastStage();
    this.buildPrintingPressAndDashboards();
    this.buildOutdoorCampusAndSNG();
    this.buildCharacters();
  }

  buildLightingAndSky() {
    // 夜幕星空與深藍暮色校園天際
    this.scene.background = new THREE.Color("#0b1324");
    this.scene.fog = new THREE.FogExp2("#0b1324", 0.012);

    const hemi = new THREE.HemisphereLight("#dbeafe", "#1e1b18", 1.15);
    this.scene.add(hemi);

    // 主方向光（模擬挑高天窗與演播主光，開啟柔和陰影）
    const dirLight = new THREE.DirectionalLight("#fff7ed", 1.85);
    dirLight.position.set(12, 22, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 55;
    dirLight.shadow.camera.left = -22;
    dirLight.shadow.camera.right = 22;
    dirLight.shadow.camera.top = 22;
    dirLight.shadow.camera.bottom = -22;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    // 抽屜櫃專屬暖白洗牆補光
    const cabinetLight = new THREE.PointLight("#fde68a", 22, 22, 1.4);
    cabinetLight.position.set(0, 6.2, -5.5);
    this.scene.add(cabinetLight);

    // 演播台洋紅與科技藍氛圍補光
    this.stageAccentA = new THREE.PointLight("#ff2e93", 14, 18, 1.5);
    this.stageAccentA.position.set(-10.5, 4.8, -1.5);
    this.scene.add(this.stageAccentA);

    this.stageAccentB = new THREE.PointLight("#38bdf8", 14, 18, 1.5);
    this.stageAccentB.position.set(10.5, 4.8, -1.5);
    this.scene.add(this.stageAccentB);
  }

  buildArchitecture() {
    const archGroup = new THREE.Group();

    // 1. 室內拋光石材大廳地板 (30m x 24m)
    const floorGeo = new THREE.BoxGeometry(30, 0.4, 24);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.22,
      metalness: 0.18
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.2, 0);
    floor.receiveShadow = true;
    archGroup.add(floor);

    // 大廳中央校徽鑲嵌地坪圓環
    const medallionRim = new THREE.Mesh(
      new THREE.RingGeometry(2.65, 2.95, 64),
      new THREE.MeshStandardMaterial({ color: "#e5a93c", metalness: 0.75, roughness: 0.25 })
    );
    medallionRim.rotation.x = -Math.PI / 2;
    medallionRim.position.set(0, 0.012, 1.2);
    archGroup.add(medallionRim);

    const medallionDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.65, 64),
      new THREE.MeshStandardMaterial({
        map: this.emblemTex,
        roughness: 0.35,
        metalness: 0.1
      })
    );
    medallionDisc.rotation.x = -Math.PI / 2;
    medallionDisc.position.set(0, 0.015, 1.2);
    medallionDisc.receiveShadow = true;
    archGroup.add(medallionDisc);

    // 2. 北牆（歷年抽屜櫃主背牆 Z = -11.6）
    const wallMat = new THREE.MeshStandardMaterial({
      color: "#162032",
      roughness: 0.7
    });
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(30, 9.2, 0.6), wallMat);
    northWall.position.set(0, 4.6, -11.6);
    northWall.receiveShadow = true;
    archGroup.add(northWall);

    // 北牆木格柵吸音裝飾條
    const slatMat = new THREE.MeshStandardMaterial({ color: "#3b2316", roughness: 0.55 });
    for (let x = -14; x <= 14; x += 0.7) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 8.6, 0.18), slatMat);
      slat.position.set(x, 4.4, -11.22);
      archGroup.add(slat);
    }

    // 北牆上方中央：巨型立體背光校徽與館名牌匾 (Y = 7.25)
    const headerPlaque = new THREE.Mesh(
      new THREE.BoxGeometry(13.6, 1.75, 0.35),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.5, roughness: 0.3 })
    );
    headerPlaque.position.set(0, 7.45, -10.95);
    archGroup.add(headerPlaque);

    const headerGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(13.8, 1.9, 0.25),
      new THREE.MeshStandardMaterial({
        color: "#e5a93c",
        emissive: "#b45309",
        emissiveIntensity: 0.35,
        metalness: 0.8,
        roughness: 0.2
      })
    );
    headerGoldTrim.position.set(0, 7.45, -11.02);
    archGroup.add(headerGoldTrim);

    // 館名牌匾文字貼圖
    const bannerTex = this.createBannerSignTexture();
    const bannerPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(10.8, 1.45),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    bannerPlane.position.set(1.1, 7.45, -10.76);
    archGroup.add(bannerPlane);

    // 牌匾左側立體發光校徽圓盤
    const crestGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.08, 0.16, 48),
      new THREE.MeshStandardMaterial({
        color: "#ffffff",
        emissive: "#ff2e93",
        emissiveIntensity: 0.55
      })
    );
    crestGlow.rotation.x = Math.PI / 2;
    crestGlow.position.set(-5.35, 7.45, -10.78);
    archGroup.add(crestGlow);

    const crestFace = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 48),
      new THREE.MeshBasicMaterial({ map: this.emblemTex })
    );
    crestFace.position.set(-5.35, 7.45, -10.68);
    archGroup.add(crestFace);

    // 3. 左右側牆（西牆 X = -15, 東牆 X = +15）
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9.2, 24), wallMat);
    westWall.position.set(-15, 4.6, 0);
    archGroup.add(westWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9.2, 24), wallMat);
    eastWall.position.set(15, 4.6, 0);
    archGroup.add(eastWall);

    // 建築立柱與金色燈帶
    const colMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.4, roughness: 0.4 });
    const stripMat = new THREE.MeshBasicMaterial({ color: "#e5a93c" });
    [
      [-14.5, -11.1],
      [14.5, -11.1],
      [-14.5, 0],
      [14.5, 0],
      [-14.5, 11.6],
      [14.5, 11.6]
    ].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.2, 0.9), colMat);
      col.position.set(cx, 4.6, cz);
      archGroup.add(col);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 8.6, 0.08), stripMat);
      strip.position.set(cx > 0 ? cx - 0.48 : cx + 0.48, 4.5, cz);
      archGroup.add(strip);
    });

    // 4. 挑高攝影棚鋼構桁架天花板與聚光燈陣列
    const trussMat = new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.8, roughness: 0.3 });
    for (let z = -9; z <= 9; z += 6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(29.4, 0.28, 0.28), trussMat);
      beam.position.set(0, 8.65, z);
      archGroup.add(beam);
    }
    for (let x = -12; x <= 12; x += 6) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 23.4), trussMat);
      cross.position.set(x, 8.65, 0);
      archGroup.add(cross);
    }

    // 懸掛 2 組工業排風散熱旋轉扇
    [-8.5, 8.5].forEach((fx) => {
      const fanHub = new THREE.Group();
      fanHub.position.set(fx, 8.35, -2);
      const center = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.25, 0.2, 16),
        trussMat
      );
      fanHub.add(center);
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.04, 0.24),
          new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.7 })
        );
        blade.rotation.y = (b * Math.PI) / 2;
        blade.position.set(Math.cos((b * Math.PI) / 2) * 0.9, 0, Math.sin((b * Math.PI) / 2) * 0.9);
        fanHub.add(blade);
      }
      archGroup.add(fanHub);
      this.animatedParts.ceilingFans.push(fanHub);
    });

    // 6 盞攝影棚軌道聚光燈（附半透明體積光錐）
    const spotConfigs = [
      { pos: [-7, 8.4, -4.5], target: [-6, 2.5, -9.5], color: "#fef08a" },
      { pos: [0, 8.4, -4.5], target: [0, 2.5, -9.5], color: "#fffbeb" },
      { pos: [7, 8.4, -4.5], target: [6, 2.5, -9.5], color: "#fef08a" },
      { pos: [-8.5, 8.4, 2.5], target: [-10.8, 1.8, 1.5], color: "#fbcfe8" },
      { pos: [8.5, 8.4, 2.5], target: [10.5, 1.6, 1.8], color: "#bae6fd" }
    ];
    spotConfigs.forEach((cfg) => {
      const lamp = new THREE.Group();
      lamp.position.set(...cfg.pos);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.32, 0.55, 16),
        new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7, roughness: 0.3 })
      );
      body.rotation.x = Math.PI / 2;
      lamp.add(body);

      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 16),
        new THREE.MeshBasicMaterial({ color: cfg.color })
      );
      lens.position.z = 0.29;
      lamp.add(lens);

      // 柔和體積光束錐
      const coneMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5.5, 20, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.z = 2.9;
      lamp.add(cone);

      lamp.lookAt(...cfg.target);
      archGroup.add(lamp);
      this.studioSpotLights.push({ coneMat, baseColor: cfg.color });
    });

    // 5. 大廳中央上空 360° 懸吊環形 LED 新聞跑馬燈 (提高至 Y = 6.95 不遮擋抽屜櫃頂牌，內襯深色背板消除反字)
    const tickerGroup = new THREE.Group();
    tickerGroup.position.set(0, 6.95, 2.2);

    const ringGeo = new THREE.CylinderGeometry(4.3, 4.3, 0.62, 64, 1, true);
    const ringMat = new THREE.MeshBasicMaterial({
      map: this.screenManager.tickerTex,
      side: THREE.FrontSide
    });
    const tickerCyl = new THREE.Mesh(ringGeo, ringMat);
    tickerGroup.add(tickerCyl);
    this.animatedParts.tickerCylinder = tickerCyl;

    const innerLiner = new THREE.Mesh(
      new THREE.CylinderGeometry(4.26, 4.26, 0.62, 64, 1, true),
      new THREE.MeshStandardMaterial({ color: "#0b1324", roughness: 0.7, side: THREE.BackSide })
    );
    tickerGroup.add(innerLiner);

    const rimMat = new THREE.MeshStandardMaterial({
      color: "#e5a93c",
      metalness: 0.85,
      roughness: 0.2
    });
    [0.33, -0.33].forEach((ry) => {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(4.32, 0.045, 12, 64), rimMat);
      torus.rotation.x = Math.PI / 2;
      torus.position.y = ry;
      tickerGroup.add(torus);
    });

    // 吊索
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8),
        trussMat
      );
      cable.position.set(Math.cos(a) * 4.2, 0.85, Math.sin(a) * 4.2);
      tickerGroup.add(cable);
    }
    archGroup.add(tickerGroup);

    // 6. 南側現代通透玻璃翼牆與門廊框（保留中央超寬敞觀景開口方便全景俯瞰）
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: "#93c5fd",
      transparent: true,
      opacity: 0.18,
      roughness: 0.1,
      transmission: 0.6
    });
    [-10.5, 10.5].forEach((gx) => {
      const gPane = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.2, 0.12), glassMat);
      gPane.position.set(gx, 2.1, 11.9);
      archGroup.add(gPane);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.14, 0.22), rimMat);
      rail.position.set(gx, 4.25, 11.9);
      archGroup.add(rail);
    });

    this.scene.add(archGroup);
  }

  createBannerSignTexture() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 140;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 1024, 140);
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 46px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("桃園市立楊梅高級中等學校 · 新聞典藏館", 512, 66);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("YANGMEI SENIOR HIGH SCHOOL · 3D NEWS CLIPPING ARCHIVE & BROADCAST CENTER", 512, 112);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ==========================================================================
  // 左側西區：新聞主播演播舞台、巨型直播電視牆、軌道搖臂攝影機、導播控台
  // ==========================================================================
  buildBroadcastStage() {
    const stageGroup = new THREE.Group();

    // 1. 演播圓弧地台
    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.7, 0.24, 48),
      new THREE.MeshStandardMaterial({ color: "#172554", roughness: 0.35, metalness: 0.3 })
    );
    platform.position.set(-10.8, 0.12, 1.5);
    platform.receiveShadow = true;
    stageGroup.add(platform);

    const platformGlow = new THREE.Mesh(
      new THREE.TorusGeometry(4.62, 0.05, 12, 64),
      new THREE.MeshBasicMaterial({ color: "#ff2e93" })
    );
    platformGlow.rotation.x = Math.PI / 2;
    platformGlow.position.set(-10.8, 0.24, 1.5);
    stageGroup.add(platformGlow);

    // 2. 西牆巨型新聞直播電視牆 (寬 7.4m x 高 3.7m)
    const wallFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 3.95, 7.65),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7, roughness: 0.25 })
    );
    wallFrame.position.set(-14.55, 3.25, 1.5);
    stageGroup.add(wallFrame);

    const mainScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(7.35, 3.68),
      new THREE.MeshBasicMaterial({ map: this.screenManager.mainWallTex })
    );
    mainScreen.rotation.y = Math.PI / 2;
    mainScreen.position.set(-14.39, 3.25, 1.5);
    stageGroup.add(mainScreen);

    // 3. 弧形現代新聞主播台
    const deskGroup = new THREE.Group();
    deskGroup.position.set(-10.8, 0.24, 1.5);

    const deskBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.65, 1.02, 32, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25, metalness: 0.15 })
    );
    deskBase.position.y = 0.51;
    deskBase.castShadow = true;
    deskGroup.add(deskBase);

    const deskTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.92, 1.92, 0.1, 32, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.2, metalness: 0.4 })
    );
    deskTop.position.y = 1.05;
    deskGroup.add(deskTop);

    // 主播台正面洋紅燈條與校徽圓牌
    const deskStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(1.78, 1.78, 0.16, 32, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      new THREE.MeshBasicMaterial({ color: "#c40068" })
    );
    deskStripe.position.y = 0.72;
    deskGroup.add(deskStripe);

    const deskEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 32),
      new THREE.MeshBasicMaterial({ map: this.emblemTex })
    );
    deskEmblem.rotation.y = Math.PI / 2;
    deskEmblem.position.set(1.79, 0.54, 0);
    deskGroup.add(deskEmblem);

    // 主播桌上：雙電容麥克風、主播筆電、新聞稿紙
    const micMat = new THREE.MeshStandardMaterial({ color: "#111827", metalness: 0.8 });
    [-0.45, 0.45].forEach((mz) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 0.34, 12), micMat);
      stand.position.set(1.25, 1.25, mz);
      stand.rotation.z = 0.25;
      deskGroup.add(stand);
    });

    const laptop = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.26, 0.46),
      new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.7, roughness: 0.2 })
    );
    laptop.position.set(1.05, 1.22, 0);
    laptop.rotation.z = -0.35;
    deskGroup.add(laptop);

    stageGroup.add(deskGroup);

    // 4. 可移動運轉物品：攝影棚軌道機器人搖臂攝影機 (Robotic Dolly Camera)
    const railMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.85, roughness: 0.2 });
    [-0.28, 0.28].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 5.4), railMat);
      rail.position.set(-6.3 + rx, 0.03, 1.5);
      stageGroup.add(rail);
    });
    for (let sz = -1.0; sz <= 4.0; sz += 0.5) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 0.08), railMat);
      tie.position.set(-6.3, 0.015, sz);
      stageGroup.add(tie);
    }

    const dollyGroup = new THREE.Group();
    dollyGroup.position.set(-6.3, 0.08, 1.5);

    const dollyCart = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.16, 0.85),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.6, roughness: 0.3 })
    );
    dollyCart.position.y = 0.1;
    dollyGroup.add(dollyCart);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 1.35, 16),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7 })
    );
    pedestal.position.y = 0.85;
    dollyGroup.add(pedestal);

    const camHead = new THREE.Group();
    camHead.position.set(0, 1.62, 0);

    const camBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.42, 0.38),
      new THREE.MeshStandardMaterial({ color: "#090d16", metalness: 0.5, roughness: 0.35 })
    );
    camHead.add(camBody);

    const lensBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.42, 20),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.8, roughness: 0.2 })
    );
    lensBarrel.rotation.z = Math.PI / 2;
    lensBarrel.position.x = -0.5;
    camHead.add(lensBarrel);

    // 提詞機遮光罩與 ON AIR Tally 紅燈
    const tallyMat = new THREE.MeshBasicMaterial({ color: "#ef4444" });
    this.animatedParts.tallyLightMat = tallyMat;
    const tallyBulb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), tallyMat);
    tallyBulb.position.set(-0.28, 0.26, 0);
    camHead.add(tallyBulb);

    // 攝影機背面小監看螢幕
    const viewfinder = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.2),
      new THREE.MeshBasicMaterial({ map: this.screenManager.mainWallTex })
    );
    viewfinder.rotation.y = Math.PI / 2;
    viewfinder.position.set(0.35, 0.05, 0);
    camHead.add(viewfinder);

    dollyGroup.add(camHead);
    stageGroup.add(dollyGroup);

    this.animatedParts.dollyGroup = dollyGroup;
    this.animatedParts.dollyCamHead = camHead;

    dollyGroup.userData = {
      interactType: "machine",
      machineId: "camera_dolly",
      label: "攝影棚自動軌道攝影機 (點擊切換巡航/定點)"
    };
    this.registerInteractable(dollyGroup);

    // 5. 導播多螢幕控台 + 持續旋轉的盤式錄音資料備份機 (Z = 6.8, X = -10.5)
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(-10.2, 0, 6.8);

    const consoleDesk = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.95, 1.3),
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.4, metalness: 0.4 })
    );
    consoleDesk.position.y = 0.48;
    consoleDesk.castShadow = true;
    consoleGroup.add(consoleDesk);

    // 斜面多螢幕導播監控儀 (綁定 consoleTex)
    const monitorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.22, 0.1),
      new THREE.MeshStandardMaterial({ color: "#090d16", metalness: 0.7 })
    );
    monitorFrame.position.set(-0.4, 1.56, -0.35);
    monitorFrame.rotation.x = -0.18;
    consoleGroup.add(monitorFrame);

    const monitorScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.18, 1.1),
      new THREE.MeshBasicMaterial({ map: this.screenManager.consoleTex })
    );
    monitorScreen.position.set(-0.4, 1.56, -0.29);
    monitorScreen.rotation.x = -0.18;
    consoleGroup.add(monitorScreen);

    // 混音推桿彩色發光按鈕陣列
    const btnColors = ["#ef4444", "#22c55e", "#38bdf8", "#fbbf24", "#c40068"];
    for (let i = 0; i < 10; i++) {
      const slider = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.05, 0.14),
        new THREE.MeshBasicMaterial({ color: btnColors[i % btnColors.length] })
      );
      slider.position.set(-1.3 + i * 0.2, 0.98, 0.22);
      consoleGroup.add(slider);
    }

    // 盤式錄音備份機 (雙磁帶盤持續旋轉)
    const deckBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.58, 0.42),
      new THREE.MeshStandardMaterial({ color: "#334155", metalness: 0.6, roughness: 0.3 })
    );
    deckBox.position.set(1.12, 1.24, -0.1);
    consoleGroup.add(deckBox);

    [0.88, 1.36].forEach((rx) => {
      const reel = new THREE.Group();
      reel.position.set(rx, 1.34, 0.13);
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.03, 24),
        new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.2 })
      );
      disc.rotation.x = Math.PI / 2;
      reel.add(disc);
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.04, 0.04),
        new THREE.MeshBasicMaterial({ color: "#0f172a" })
      );
      reel.add(spoke);
      consoleGroup.add(reel);
      this.animatedParts.tapeReels.push(reel);
    });

    stageGroup.add(consoleGroup);
    this.scene.add(stageGroup);
  }

  // ==========================================================================
  // 右側東區：雙數據儀表板螢幕牆、滾筒新聞印刷機(運轉中)與剪報閱覽桌
  // ==========================================================================
  buildPrintingPressAndDashboards() {
    const eastGroup = new THREE.Group();

    // 1. 東牆雙巨型數據儀表板顯示器 (X = 14.4)
    // (A) 歷年篇數與未來10年容量統計儀表板 (Z = -2.2)
    const chartFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.05, 5.8),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7 })
    );
    chartFrame.position.set(14.55, 3.4, -2.1);
    eastGroup.add(chartFrame);

    const chartScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(5.56, 2.82),
      new THREE.MeshBasicMaterial({ map: this.screenManager.yearlyChartTex })
    );
    chartScreen.rotation.y = -Math.PI / 2;
    chartScreen.position.set(14.41, 3.4, -2.1);
    eastGroup.add(chartScreen);

    // (B) 新聞主題光譜雷達儀表板 (Z = +4.2)
    const topicFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.05, 4.4),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7 })
    );
    topicFrame.position.set(14.55, 3.4, 4.1);
    eastGroup.add(topicFrame);

    const topicScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.18, 2.82),
      new THREE.MeshBasicMaterial({ map: this.screenManager.topicTex })
    );
    topicScreen.rotation.y = -Math.PI / 2;
    topicScreen.position.set(14.41, 3.4, 4.1);
    eastGroup.add(topicScreen);

    // 2. 可移動與運轉物品：梅高時代滾筒新聞印刷機 (Rotary Newspaper Printing Press)
    const pressGroup = new THREE.Group();
    pressGroup.position.set(10.6, 0, -0.8);

    const baseFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.3, 4.4),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.7, roughness: 0.35 })
    );
    baseFrame.position.y = 0.15;
    baseFrame.castShadow = true;
    pressGroup.add(baseFrame);

    // 鑄鐵側機架
    const castMat = new THREE.MeshStandardMaterial({ color: "#0f3d3e", metalness: 0.6, roughness: 0.35 });
    [-0.95, 0.95].forEach((px) => {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.15, 2.1), castMat);
      sideWall.position.set(px, 1.22, -0.8);
      sideWall.castShadow = true;
      pressGroup.add(sideWall);
    });

    // 多組旋轉滾筒（白報紙捲筒 + 洋紅/金銅油墨壓印滾筒）
    const rollerSpecs = [
      { y: 1.95, z: -1.25, r: 0.42, col: "#f8fafc", dir: 1 },
      { y: 1.25, z: -1.1, r: 0.28, col: "#c40068", dir: -1 },
      { y: 1.25, z: -0.45, r: 0.28, col: "#d97706", dir: 1 },
      { y: 0.78, z: -0.45, r: 0.24, col: "#94a3b8", dir: -1 }
    ];
    rollerSpecs.forEach((sp) => {
      const roller = new THREE.Group();
      roller.position.set(0, sp.y, sp.z);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(sp.r, sp.r, 1.72, 24),
        new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.35, metalness: 0.35 })
      );
      cyl.rotation.z = Math.PI / 2;
      roller.add(cyl);

      // 滾筒軸向條紋讓旋轉清晰可見
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.74, sp.r * 2.04, 0.06),
        new THREE.MeshStandardMaterial({ color: "#1e293b" })
      );
      roller.add(stripe);
      roller.userData.spinDir = sp.dir;
      pressGroup.add(roller);
      this.animatedParts.pressRollers.push(roller);
    });

    // 側面大型黃銅飛輪
    const flywheel = new THREE.Group();
    flywheel.position.set(-1.12, 1.3, -0.8);
    const wheelRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.07, 12, 32),
      new THREE.MeshStandardMaterial({ color: "#e5a93c", metalness: 0.85, roughness: 0.2 })
    );
    wheelRim.rotation.y = Math.PI / 2;
    flywheel.add(wheelRim);
    for (let s = 0; s < 3; s++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 1.12, 0.08),
        new THREE.MeshStandardMaterial({ color: "#e5a93c", metalness: 0.8 })
      );
      bar.rotation.x = (s * Math.PI) / 3;
      flywheel.add(bar);
    }
    flywheel.userData.spinDir = 1;
    flywheel.userData.isSideWheel = true;
    pressGroup.add(flywheel);
    this.animatedParts.pressRollers.push(flywheel);

    // 報紙輸送帶與持續移動的新聞報紙疊
    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.12, 2.35),
      new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.7 })
    );
    belt.position.set(0, 0.72, 0.95);
    pressGroup.add(belt);

    for (let p = 0; p < 4; p++) {
      const sheet = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.03, 0.52),
        new THREE.MeshStandardMaterial({ color: "#fef9ef", roughness: 0.6 })
      );
      sheet.position.set(0, 0.8, 0.0 + p * 0.56);
      // 報紙上的洋紅頭條橫條
      const mast = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.035, 0.08),
        new THREE.MeshBasicMaterial({ color: "#c40068" })
      );
      mast.position.z = -0.16;
      sheet.add(mast);
      sheet.userData.offsetPhase = p * 0.25;
      pressGroup.add(sheet);
      this.animatedParts.conveyorPapers.push(sheet);
    }

    pressGroup.userData = {
      interactType: "machine",
      machineId: "printing_press",
      label: "滾筒新聞印刷機 (點擊切換高速加印模式)"
    };
    this.registerInteractable(pressGroup);
    eastGroup.add(pressGroup);

    // 3. 剪報閱覽圓桌與復古銀行綠罩檯燈 (X = 10.2, Z = 5.4)
    const tableGroup = new THREE.Group();
    tableGroup.position.set(10.2, 0, 5.4);

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.25, 0.09, 32),
      new THREE.MeshStandardMaterial({ color: "#4b2e1e", roughness: 0.35 })
    );
    tableTop.position.y = 0.82;
    tableTop.castShadow = true;
    tableGroup.add(tableTop);

    const tableLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.45, 0.8, 20),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.6 })
    );
    tableLeg.position.y = 0.4;
    tableGroup.add(tableLeg);

    // 復古銀行綠罩閱覽燈
    const lampStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.12, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: "#e5a93c", metalness: 0.85 })
    );
    lampStem.position.set(0, 1.06, 0);
    tableGroup.add(lampStem);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: "#059669",
        emissive: "#10b981",
        emissiveIntensity: 0.55
      })
    );
    lampShade.position.set(0, 1.28, 0);
    tableGroup.add(lampShade);

    eastGroup.add(tableGroup);
    this.scene.add(eastGroup);
  }

  // ==========================================================================
  // 戶外校園廣場：梅高 SNG 衛星新聞轉播車、旋轉雷達天線、校名石碑與楊梅樹
  // ==========================================================================
  buildOutdoorCampusAndSNG() {
    const outGroup = new THREE.Group();

    // 戶外車道與草坪地基 (Z = 12 ~ 28)
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.3, 18),
      new THREE.MeshStandardMaterial({ color: "#17202a", roughness: 0.85 })
    );
    plaza.position.set(0, -0.22, 21);
    plaza.receiveShadow = true;
    outGroup.add(plaza);

    // 左右兩片校園翠綠草坪
    [-14.5, 14.5].forEach((lx) => {
      const lawn = new THREE.Mesh(
        new THREE.BoxGeometry(15, 0.12, 13),
        new THREE.MeshStandardMaterial({ color: "#14532d", roughness: 0.9 })
      );
      lawn.position.set(lx, -0.02, 19.5);
      outGroup.add(lawn);
    });

    // 1. 梅高 SNG 衛星新聞轉播車 (停靠於左前廣場 X = -9.5, Z = 16.5)
    const sngVan = new THREE.Group();
    sngVan.position.set(-9.5, 0.05, 16.5);
    sngVan.rotation.y = 0.35;

    const vanBody = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.15, 2.05),
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.25, metalness: 0.2 })
    );
    vanBody.position.y = 1.42;
    vanBody.castShadow = true;
    sngVan.add(vanBody);

    // 車頭駕駛艙
    const vanCab = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 1.65, 1.98),
      new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.25 })
    );
    vanCab.position.set(2.65, 1.16, 0);
    vanCab.castShadow = true;
    sngVan.add(vanCab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.78, 1.76),
      new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.8, roughness: 0.1 })
    );
    windshield.position.set(3.31, 1.48, 0);
    sngVan.add(windshield);

    // 車身梅高洋紅塗裝色帶與校徽貼圖
    const vanStripe = new THREE.Mesh(
      new THREE.BoxGeometry(4.45, 0.38, 2.09),
      new THREE.MeshBasicMaterial({ color: "#c40068" })
    );
    vanStripe.position.y = 1.18;
    sngVan.add(vanStripe);

    [-1.05, 1.05].forEach((vz) => {
      const logo = new THREE.Mesh(
        new THREE.CircleGeometry(0.52, 32),
        new THREE.MeshBasicMaterial({ map: this.emblemTex })
      );
      logo.position.set(-0.3, 1.62, vz);
      if (vz < 0) logo.rotation.y = Math.PI;
      sngVan.add(logo);
    });

    // 四顆車輪
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 20);
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#090d16", roughness: 0.8 });
    [
      [-1.3, 1.0],
      [-1.3, -1.0],
      [2.2, 1.0],
      [2.2, -1.0]
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.42, wz);
      sngVan.add(w);
    });

    // 車頂持續旋轉 SNG 衛星碟型天線與發射訊號波環
    const dishMount = new THREE.Group();
    dishMount.position.set(-0.4, 2.65, 0);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.45, 16),
      new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.7 })
    );
    dishMount.add(mast);

    const dishBowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 24, 16, 0, Math.PI * 2, 0, 0.95),
      new THREE.MeshStandardMaterial({
        color: "#e2e8f0",
        metalness: 0.5,
        roughness: 0.25,
        side: THREE.DoubleSide
      })
    );
    dishBowl.rotation.x = -2.35;
    dishBowl.position.y = 0.65;
    dishMount.add(dishBowl);

    // 擴散電磁訊號環
    for (let r = 0; r < 2; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.025, 8, 32),
        new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.7 })
      );
      ring.position.set(0, 1.15, 0.45);
      ring.rotation.x = 0.7;
      ring.userData.phase = r * 0.5;
      dishMount.add(ring);
      this.animatedParts.signalRings.push(ring);
    }

    sngVan.add(dishMount);
    this.animatedParts.sngDish = dishMount;

    sngVan.userData = {
      interactType: "machine",
      machineId: "sng_van",
      label: "梅高 SNG 衛星新聞轉播車 (點擊檢查雲端連線訊號)"
    };
    this.registerInteractable(sngVan);
    outGroup.add(sngVan);

    // 2. 右前庭園：楊梅高中校名紀念石碑與結滿紅果的楊梅樹群 (X = 11.5, Z = 16.2)
    const monument = new THREE.Group();
    monument.position.set(11.2, 0.05, 15.8);
    monument.rotation.y = -0.35;

    const stoneBase = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.45, 1.3),
      new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.8 })
    );
    stoneBase.position.y = 0.22;
    monument.add(stoneBase);

    const stoneSlab = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.1, 0.65),
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5, metalness: 0.2 })
    );
    stoneSlab.position.y = 1.45;
    stoneSlab.castShadow = true;
    monument.add(stoneSlab);

    const stoneEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.65, 32),
      new THREE.MeshBasicMaterial({ map: this.emblemTex })
    );
    stoneEmblem.position.set(0, 1.55, 0.34);
    monument.add(stoneEmblem);
    outGroup.add(monument);

    // 楊梅樹群（象徵楊梅高中的常綠喬木與洋紅楊梅果實）
    [
      [-15.5, 15.5],
      [15.2, 15.2],
      [13.8, 20.5]
    ].forEach(([tx, tz]) => {
      outGroup.add(this.createYangmeiTree(tx, tz));
    });

    this.scene.add(outGroup);
  }

  createYangmeiTree(x, z) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.34, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.9 })
    );
    trunk.position.y = 1.1;
    tree.add(trunk);

    const crownMat = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.8 });
    [
      [0, 2.9, 0, 1.45],
      [-0.7, 2.5, 0.4, 1.05],
      [0.75, 2.55, -0.3, 1.1]
    ].forEach(([cx, cy, cz, cr]) => {
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), crownMat);
      foliage.position.set(cx, cy, cz);
      tree.add(foliage);
    });

    // 點綴紅潤楊梅果實
    const berryMat = new THREE.MeshStandardMaterial({
      color: "#e11d48",
      emissive: "#9f1239",
      emissiveIntensity: 0.35
    });
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10;
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), berryMat);
      berry.position.set(Math.cos(ang) * 1.15, 2.4 + (i % 3) * 0.35, Math.sin(ang) * 1.15);
      tree.add(berry);
    }
    return tree;
  }

  // ==========================================================================
  // 4 位可互動擬真 3D 人物角色（主播、典藏館長、現場導播、梅高學生記者）
  // ==========================================================================
  buildCharacters() {
    const specs = [
      {
        id: "anchor",
        name: "林梅芳 主播",
        role: "梅高新聞台首席主播",
        pos: [-11.85, 0.24, 1.5],
        rotY: Math.PI / 2,
        jacketColor: "#c40068",
        shirtColor: "#ffffff",
        pantsColor: "#1e293b",
        hairColor: "#1c1917",
        longHair: true,
        prop: "mic_script",
        pitchIdx: 0
      },
      {
        id: "curator",
        name: "張館長",
        role: "校史新聞典藏館館長",
        pos: [4.2, 0, -6.6],
        rotY: -0.25,
        jacketColor: "#4b2e1e",
        shirtColor: "#fef3c7",
        pantsColor: "#1e293b",
        hairColor: "#475569",
        longHair: false,
        prop: "magnifier",
        patrol: { baseX: 4.2, rangeX: 2.6, speed: 0.45 },
        pitchIdx: 1
      },
      {
        id: "director",
        name: "陳導播",
        role: "演播廳現場總導播",
        pos: [-7.8, 0, 5.2],
        rotY: 0.65,
        jacketColor: "#0f172a",
        shirtColor: "#38bdf8",
        pantsColor: "#1e293b",
        hairColor: "#18181b",
        longHair: false,
        prop: "clapperboard",
        pitchIdx: 2
      },
      {
        id: "student",
        name: "小楊同學",
        role: "梅高校園特派小記者",
        pos: [7.8, 0, 2.8],
        rotY: -0.7,
        jacketColor: "#1d4ed8",
        shirtColor: "#ffffff",
        pantsColor: "#1e293b",
        hairColor: "#27272a",
        longHair: false,
        prop: "camera",
        pitchIdx: 3
      }
    ];

    specs.forEach((sp) => {
      const charObj = this.createHumanoidFigure(sp);
      this.scene.add(charObj.root);
      this.characters.push(charObj);
      this.registerInteractable(charObj.root);
    });
  }

  createHumanoidFigure(spec) {
    const root = new THREE.Group();
    root.position.set(...spec.pos);
    root.rotation.y = spec.rotY;

    const skinMat = new THREE.MeshStandardMaterial({ color: "#fcd5b5", roughness: 0.6 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: spec.jacketColor, roughness: 0.5 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.5 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsColor, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.8 });

    // 腳底互動高亮光圈
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 32),
      new THREE.MeshBasicMaterial({
        color: "#fbbf24",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55
      })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.02;
    root.add(aura);

    // 雙腿與皮鞋
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.13, 0.82, 0);
    const lLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.62, 8, 12), pantsMat);
    lLegMesh.position.y = -0.36;
    lLegMesh.castShadow = true;
    leftLeg.add(lLegMesh);
    root.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.13, 0.82, 0);
    const rLegMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.62, 8, 12), pantsMat);
    rLegMesh.position.y = -0.36;
    rLegMesh.castShadow = true;
    rightLeg.add(rLegMesh);
    root.add(rightLeg);

    // 軀幹西裝/制服外套 + 胸前梅高校徽名牌
    const torso = new THREE.Group();
    torso.position.y = 1.15;

    const bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.44, 10, 16), jacketMat);
    bodyMesh.castShadow = true;
    torso.add(bodyMesh);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.24), shirtMat);
    collar.position.set(0, 0.1, 0.11);
    torso.add(collar);

    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.055, 16),
      new THREE.MeshBasicMaterial({ map: this.emblemTex })
    );
    badge.position.set(0.11, 0.14, 0.225);
    torso.add(badge);

    // 頭部、眼睛與髮型
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.52;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.202, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.rotation.x = -0.22;
    hairCap.position.y = 0.02;
    headGroup.add(hairCap);

    if (spec.longHair) {
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.16), hairMat);
      backHair.position.set(0, -0.08, -0.1);
      headGroup.add(backHair);
    }

    // 雙眼
    const eyeMat = new THREE.MeshBasicMaterial({ color: "#111827" });
    [-0.065, 0.065].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeMat);
      eye.position.set(ex, 0.02, 0.175);
      headGroup.add(eye);
    });

    torso.add(headGroup);

    // 左右手臂與手持道具
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.28, 0.2, 0);
    const lArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.42, 8, 12), jacketMat);
    lArmMesh.position.y = -0.22;
    leftArm.add(lArmMesh);
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), skinMat);
    lHand.position.y = -0.46;
    leftArm.add(lHand);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.28, 0.2, 0);
    const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.42, 8, 12), jacketMat);
    rArmMesh.position.y = -0.22;
    rightArm.add(rArmMesh);
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), skinMat);
    rHand.position.y = -0.46;
    rightArm.add(rHand);

    // 角色專屬新聞道具
    if (spec.prop === "magnifier") {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.018, 10, 24),
        new THREE.MeshStandardMaterial({ color: "#e5a93c", metalness: 0.9 })
      );
      ring.position.set(0, -0.52, 0.12);
      rightArm.add(ring);
      rightArm.rotation.x = -0.7;
    } else if (spec.prop === "clapperboard") {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.22, 0.03),
        new THREE.MeshStandardMaterial({ color: "#111827" })
      );
      board.position.set(0, -0.5, 0.14);
      rightArm.add(board);
      rightArm.rotation.x = -0.65;
    } else if (spec.prop === "camera") {
      const cam = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.15, 0.14),
        new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7 })
      );
      cam.position.set(-0.08, -0.48, 0.15);
      rightArm.add(cam);
      rightArm.rotation.x = -0.8;
    } else if (spec.prop === "mic_script") {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.18, 0.015),
        new THREE.MeshBasicMaterial({ color: "#fef3c7" })
      );
      card.position.set(0, -0.48, 0.14);
      rightArm.add(card);
      rightArm.rotation.x = -0.75;
    }

    torso.add(rightArm);
    root.add(torso);

    // 頭頂懸浮角色名牌 Sprite
    const tagSprite = this.createCharacterNameSprite(spec.name, spec.role);
    tagSprite.position.set(0, 2.15, 0);
    root.add(tagSprite);

    root.userData = {
      interactType: "character",
      characterId: spec.id,
      name: spec.name,
      role: spec.role,
      pitchIdx: spec.pitchIdx,
      label: `${spec.name}（${spec.role}）· 點擊互動對話`
    };

    return {
      spec,
      root,
      torso,
      headGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      aura,
      waveUntil: 0
    };
  }

  createCharacterNameSprite(name, role) {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 112;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.roundRect(10, 10, 364, 92, 20);
    ctx.fill();
    ctx.strokeStyle = "#e5a93c";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`💬 ${name}`, 192, 52);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "20px 'Microsoft JhengHei', sans-serif";
    ctx.fillText(role, 192, 84);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.65, 0.48, 1);
    return sp;
  }

  registerInteractable(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.rootInteractable = obj;
      }
    });
    this.interactables.push(obj);
  }

  // 觸發人物揮手互動
  triggerCharacterWave(characterId, elapsed) {
    const ch = this.characters.find((c) => c.spec.id === characterId);
    if (ch) {
      ch.waveUntil = elapsed + 2.6;
    }
  }

  // 切換滾筒印刷機高速運轉
  togglePressBoost() {
    this.pressBoost = !this.pressBoost;
    return this.pressBoost;
  }

  // 切換攝影棚軌道攝影機巡航/定點
  toggleDollyCruise() {
    this.dollyPaused = !this.dollyPaused;
    return !this.dollyPaused;
  }

  // 切換演播廳 LIVE 特別燈光秀模式
  toggleLiveShowLighting() {
    this.liveShowMode = !this.liveShowMode;
    this.screenManager.liveMode = this.liveShowMode;
    this.stageAccentA.intensity = this.liveShowMode ? 28 : 14;
    this.stageAccentB.intensity = this.liveShowMode ? 28 : 14;
    this.studioSpotLights.forEach((s, idx) => {
      s.coneMat.opacity = this.liveShowMode ? 0.11 : 0.055;
      s.coneMat.color.set(this.liveShowMode && idx % 2 === 0 ? "#ff2e93" : s.baseColor);
    });
    return this.liveShowMode;
  }

  // 每幀動態更新所有運轉設備與人物動作
  update(elapsed, delta) {
    // 1. 滾筒印刷機與報紙傳送帶
    const speed = this.pressBoost ? 6.5 : 2.1;
    this.animatedParts.pressRollers.forEach((r) => {
      if (r.userData.isSideWheel) {
        r.rotation.x += delta * speed * r.userData.spinDir;
      } else {
        r.rotation.x += delta * speed * r.userData.spinDir;
      }
    });
    this.animatedParts.conveyorPapers.forEach((sheet) => {
      const progress = ((elapsed * (this.pressBoost ? 1.15 : 0.42) + sheet.userData.offsetPhase) % 1);
      sheet.position.z = -0.15 + progress * 2.15;
    });

    // 2. 攝影棚軌道攝影機平滑往復運動 + Tally 燈閃爍
    if (this.animatedParts.dollyGroup && !this.dollyPaused) {
      this.animatedParts.dollyGroup.position.z = 1.5 + Math.sin(elapsed * 0.55) * 2.1;
      if (this.animatedParts.dollyCamHead) {
        this.animatedParts.dollyCamHead.rotation.y =
          Math.sin(elapsed * 0.55) * 0.36;
      }
    }
    if (this.animatedParts.tallyLightMat) {
      this.animatedParts.tallyLightMat.color.set(
        Math.sin(elapsed * 5) > -0.2 ? "#ef4444" : "#450a0a"
      );
    }

    // 3. 盤式錄音備份機磁帶盤、天花板散熱扇、SNG 衛星碟盤與電磁波環
    this.animatedParts.tapeReels.forEach((reel, i) => {
      reel.rotation.z -= delta * (1.8 + i * 0.3);
    });
    this.animatedParts.ceilingFans.forEach((fan) => {
      fan.rotation.y += delta * 2.8;
    });
    if (this.animatedParts.sngDish) {
      this.animatedParts.sngDish.rotation.y = Math.sin(elapsed * 0.45) * 1.1;
    }
    this.animatedParts.signalRings.forEach((ring) => {
      const p = (elapsed * 0.85 + ring.userData.phase) % 1;
      const sc = 0.6 + p * 1.8;
      ring.scale.set(sc, sc, sc);
      ring.material.opacity = (1 - p) * 0.75;
    });

    // 4. 4 位人物自然待機、館長巡視走動與點擊揮手回應
    this.characters.forEach((ch, idx) => {
      const breath = Math.sin(elapsed * 2.3 + idx) * 0.018;
      ch.torso.position.y = 1.15 + breath;
      ch.aura.rotation.z = elapsed * 0.8;

      if (elapsed < ch.waveUntil) {
        // 熱情揮手動作
        ch.leftArm.rotation.z = -2.35 + Math.sin(elapsed * 12) * 0.35;
        ch.headGroup.rotation.y = Math.sin(elapsed * 5) * 0.18;
      } else {
        ch.leftArm.rotation.z = 0;
        ch.headGroup.rotation.y = Math.sin(elapsed * 0.9 + idx * 1.7) * 0.22;

        // 典藏館長在抽屜櫃前優雅巡視走動
        if (ch.spec.patrol) {
          const p = ch.spec.patrol;
          const phase = elapsed * p.speed;
          const nx = p.baseX + Math.sin(phase) * p.rangeX;
          const dir = Math.cos(phase);
          ch.root.position.x = nx;
          ch.root.rotation.y = dir >= 0 ? 0.35 : -0.35;
          const walkSwing = Math.sin(elapsed * 4.5) * 0.32;
          ch.leftLeg.rotation.x = walkSwing;
          ch.rightLeg.rotation.x = -walkSwing;
          ch.leftArm.rotation.x = -walkSwing * 0.6;
        } else {
          // 主播與導播自然手勢微擺
          ch.leftArm.rotation.x = Math.sin(elapsed * 1.8 + idx) * 0.14;
        }
      }
    });
  }
}
