// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - 歷年暨未來10年抽屜櫃與 3D 實體新聞紙張陣列系統
import * as THREE from "three";
import {
  createDrawerFrontTexture,
  createNewspaperPageTexture,
  createPlaceholderPaperTexture
} from "./textures.js";

export class ArchiveCabinetSystem {
  constructor(scene, archiveData, emblemImg, emblemTex, soundEngine, onOpenPdfCallback) {
    this.scene = scene;
    this.data = archiveData;
    this.emblemImg = emblemImg;
    this.emblemTex = emblemTex;
    this.sound = soundEngine;
    this.onOpenPdf = onOpenPdfCallback;

    this.cabinetRoot = new THREE.Group();
    this.cabinetRoot.position.set(0, 0, -9.6);
    this.scene.add(this.cabinetRoot);

    // 飛出之 3D 新聞紙張群組（位於空間獨立座標以便在抽屜前方弧形展開）
    this.papersRoot = new THREE.Group();
    this.scene.add(this.papersRoot);

    this.drawerEntries = []; // { yearObj, group, frontMesh, closedZ, worldPos }
    this.interactableDrawers = [];
    this.interactablePapers = [];

    this.activeDrawer = null;
    this.currentPageIndex = 0;
    this.papersPerPage = 10; // 每批同時於 3D 空間展開 10 張高解析度剪報紙張 (2排x5列)
    this.filteredItems = null; // 若有搜尋過濾時使用
    this.selectedPaperIndexInYear = -1;

    this.buildCabinetAndDrawers();
  }

  // 當雲端同步獲得新資料（包含新增年份或新增PDF檔案）時，動態重建抽屜櫃
  rebuildWithData(newArchiveData) {
    this.closeActiveDrawer(true);
    this.data = newArchiveData;

    while (this.cabinetRoot.children.length > 0) {
      const ch = this.cabinetRoot.children[0];
      this.cabinetRoot.remove(ch);
    }
    this.drawerEntries = [];
    this.interactableDrawers = [];
    this.buildCabinetAndDrawers();
  }

  buildCabinetAndDrawers() {
    const years = this.data.years || [];
    const rows = 4; // 每座直欄 4 層抽屜，高度適中極易點選
    const cols = Math.ceil(years.length / rows);

    const drawerW = 2.16;
    const drawerH = 0.68;
    const drawerD = 1.28;
    const gapX = 0.22;
    const gapY = 0.14;

    const totalW = cols * drawerW + (cols - 1) * gapX + 0.8;
    const totalH = rows * drawerH + (rows - 1) * gapY + 0.85;

    // 1. 實木胡桃木典藏巨型外櫃體與底座
    const woodCabinetMat = new THREE.MeshStandardMaterial({
      color: "#2b1810",
      roughness: 0.48,
      metalness: 0.12
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#e5a93c",
      metalness: 0.85,
      roughness: 0.22
    });

    // 底座踢腳板
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.3, 0.38, drawerD + 0.26),
      new THREE.MeshStandardMaterial({ color: "#170e0a", roughness: 0.6 })
    );
    plinth.position.set(0, 0.19, 0);
    plinth.receiveShadow = true;
    this.cabinetRoot.add(plinth);

    // 櫃體背板與頂冠
    const carcassBack = new THREE.Mesh(
      new THREE.BoxGeometry(totalW, totalH, 0.14),
      woodCabinetMat
    );
    carcassBack.position.set(0, 0.38 + totalH / 2, -drawerD / 2 - 0.05);
    this.cabinetRoot.add(carcassBack);

    const crownTop = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.45, 0.26, drawerD + 0.42),
      woodCabinetMat
    );
    crownTop.position.set(0, 0.38 + totalH + 0.13, 0.05);
    crownTop.castShadow = true;
    this.cabinetRoot.add(crownTop);

    const crownBrass = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.5, 0.07, drawerD + 0.46),
      brassMat
    );
    crownBrass.position.set(0, 0.38 + totalH + 0.27, 0.05);
    this.cabinetRoot.add(crownBrass);

    // 左右側板與每欄直立隔板
    const startX = -((cols - 1) * (drawerW + gapX)) / 2;
    for (let c = 0; c <= cols; c++) {
      const dividerX = startX - (drawerW + gapX) / 2 + c * (drawerW + gapX);
      const divider = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, totalH, drawerD + 0.08),
        woodCabinetMat
      );
      divider.position.set(dividerX, 0.38 + totalH / 2, 0);
      this.cabinetRoot.add(divider);
    }

    // 櫃頂分區導引燈牌（歷年典藏區 vs 未來10年預留區）
    const historicBanner = this.createZoneSign(
      `📜 歷年新聞剪輯典藏抽屜 (${this.data.minYear}–${this.data.maxExistingYear})`,
      "#c40068",
      "#fde68a"
    );
    historicBanner.position.set(-4.2, 0.38 + totalH + 0.68, 0.25);
    this.cabinetRoot.add(historicBanner);

    const futureBanner = this.createZoneSign(
      `🚀 未來 10 年預留擴充抽屜 (${this.data.maxExistingYear + 1}–${this.data.maxDrawerYear})`,
      "#0369a1",
      "#bae6fd"
    );
    futureBanner.position.set(5.4, 0.38 + totalH + 0.68, 0.25);
    this.cabinetRoot.add(futureBanner);

    // 櫃頂中央立體校徽圓章
    const topMedallion = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 32),
      new THREE.MeshBasicMaterial({ map: this.emblemTex })
    );
    topMedallion.position.set(0.65, 0.38 + totalH + 0.68, 0.32);
    this.cabinetRoot.add(topMedallion);

    // 2. 建立每一個年份的獨立可拉開 3D 抽屜
    const boxInnerMat = new THREE.MeshStandardMaterial({ color: "#5c3a24", roughness: 0.7 });
    const paperStackMat = new THREE.MeshStandardMaterial({ color: "#f8f4ec", roughness: 0.8 });
    const futureStackMat = new THREE.MeshStandardMaterial({
      color: "#0ea5e9",
      roughness: 0.4,
      transparent: true,
      opacity: 0.35
    });

    years.forEach((yearObj, idx) => {
      const col = Math.floor(idx / rows);
      const rowFromTop = idx % rows; // 由上而下依序排列年份，符合閱讀直覺
      const rowFromBottom = rows - 1 - rowFromTop;

      const posX = startX + col * (drawerW + gapX);
      const posY = 0.38 + 0.48 + rowFromBottom * (drawerH + gapY);
      const closedZ = 0.06;

      const drawerGroup = new THREE.Group();
      drawerGroup.position.set(posX, posY, closedZ);

      // (a) 抽屜木盒（底板、左右側板、背板）
      const bottom = new THREE.Mesh(
        new THREE.BoxGeometry(drawerW - 0.12, 0.05, drawerD - 0.1),
        boxInnerMat
      );
      bottom.position.set(0, -drawerH / 2 + 0.06, -0.04);
      drawerGroup.add(bottom);

      [-1, 1].forEach((side) => {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, drawerH - 0.14, drawerD - 0.1),
          boxInnerMat
        );
        wall.position.set(side * (drawerW / 2 - 0.09), 0, -0.04);
        drawerGroup.add(wall);
      });

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(drawerW - 0.12, drawerH - 0.14, 0.06),
        boxInnerMat
      );
      back.position.set(0, 0, -drawerD / 2 + 0.04);
      drawerGroup.add(back);

      // (b) 抽屜內部躺著的新聞紙疊（篇數越多紙疊越厚！）
      if (yearObj.count > 0) {
        const stackH = Math.min(0.36, 0.06 + (yearObj.count / 45) * 0.3);
        const stack = new THREE.Mesh(
          new THREE.BoxGeometry(drawerW - 0.34, stackH, drawerD - 0.32),
          paperStackMat
        );
        stack.position.set(0, -drawerH / 2 + 0.09 + stackH / 2, -0.02);
        drawerGroup.add(stack);
      } else if (yearObj.isFuture) {
        const reserveFolder = new THREE.Mesh(
          new THREE.BoxGeometry(drawerW - 0.38, 0.05, drawerD - 0.36),
          futureStackMat
        );
        reserveFolder.position.set(0, -drawerH / 2 + 0.12, -0.02);
        drawerGroup.add(reserveFolder);
      }

      // (c) 抽屜前面板（年份、篇數、狀態燈銘牌貼圖）
      const frontTex = createDrawerFrontTexture(yearObj, false);
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        roughness: 0.35,
        metalness: 0.15
      });
      const frontPanel = new THREE.Mesh(
        new THREE.BoxGeometry(drawerW, drawerH, 0.09),
        frontMat
      );
      frontPanel.position.set(0, 0, drawerD / 2);
      frontPanel.castShadow = true;
      frontPanel.receiveShadow = true;
      drawerGroup.add(frontPanel);

      // (d) 立體黃銅拉手 (位置與銘牌排版完美配合在中間偏右)
      const handleMat = yearObj.isFuture
        ? new THREE.MeshStandardMaterial({ color: "#38bdf8", metalness: 0.85, roughness: 0.2 })
        : brassMat;
      const handleBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.28, 12),
        handleMat
      );
      handleBar.rotation.z = Math.PI / 2;
      handleBar.position.set(0.11, 0, drawerD / 2 + 0.11);
      drawerGroup.add(handleBar);

      [-0.12, 0.12].forEach((hx) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10),
          handleMat
        );
        post.rotation.x = Math.PI / 2;
        post.position.set(0.11 + hx, 0, drawerD / 2 + 0.065);
        drawerGroup.add(post);
      });

      const entry = {
        yearObj,
        group: drawerGroup,
        frontMesh: frontPanel,
        closedZ,
        localX: posX,
        localY: posY,
        drawerD
      };

      drawerGroup.userData = {
        interactType: "drawer",
        year: yearObj.year,
        drawerEntry: entry,
        label: yearObj.isFuture
          ? `${yearObj.year}年 未來預留抽屜（點擊開啟預留卷宗）`
          : `${yearObj.year}年 新聞剪輯抽屜（共 ${yearObj.count} 篇 · 點擊拉開展現新聞紙張）`
      };

      drawerGroup.traverse((ch) => {
        if (ch.isMesh) {
          ch.userData.rootInteractable = drawerGroup;
        }
      });

      this.cabinetRoot.add(drawerGroup);
      this.drawerEntries.push(entry);
      this.interactableDrawers.push(drawerGroup);
    });
  }

  createZoneSign(text, bgColor, textColor) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(6, 6, 756, 84, 16);
    ctx.fill();
    ctx.strokeStyle = "#e5a93c";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = "bold 30px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 384, 60);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 0.7),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
    return mesh;
  }

  getDrawerWorldPosition(entry) {
    const v = new THREE.Vector3();
    entry.group.getWorldPosition(v);
    return v;
  }

  // ==========================================================================
  // 核心互動 (一)：點選抽屜 → 拉開抽屜並從抽屜內飛出多張 3D 新聞剪報紙張
  // ==========================================================================
  openDrawerByYear(yearNum, options = {}) {
    const entry = this.drawerEntries.find((d) => d.yearObj.year === yearNum);
    if (!entry) return null;

    // 若點擊已經打開的同一個抽屜且沒有強制指定開啟特定紙張，可重新聚焦
    const isSameDrawer = this.activeDrawer && this.activeDrawer.yearObj.year === yearNum;

    if (this.activeDrawer && !isSameDrawer) {
      const prev = this.activeDrawer;
      prev.frontMesh.material.map.dispose();
      prev.frontMesh.material.map = createDrawerFrontTexture(prev.yearObj, false);
      prev.frontMesh.material.needsUpdate = true;
      if (window.gsap) {
        gsap.to(prev.group.position, {
          z: prev.closedZ,
          duration: 0.55,
          ease: "power2.inOut"
        });
      } else {
        prev.group.position.z = prev.closedZ;
      }
    }

    this.activeDrawer = entry;
    this.filteredItems = options.filterItems || null;
    this.currentPageIndex = options.pageIndex || 0;
    this.selectedPaperIndexInYear = -1;

    // 更新選中抽屜前面板金框貼圖並拉出抽屜
    entry.frontMesh.material.map.dispose();
    entry.frontMesh.material.map = createDrawerFrontTexture(entry.yearObj, true);
    entry.frontMesh.material.needsUpdate = true;

    this.sound.playDrawerOpen();

    if (window.gsap) {
      gsap.to(entry.group.position, {
        z: entry.closedZ + 0.98,
        duration: 0.65,
        ease: "back.out(1.2)"
      });
    } else {
      entry.group.position.z = entry.closedZ + 0.98;
    }

    // 展開該抽屜內的 3D 新聞紙張陣列
    this.spawnPapersForActiveDrawer();
    return entry;
  }

  // 收合目前開啟的抽屜與所有 3D 紙張
  closeActiveDrawer(immediate = false) {
    this.clearPapers(immediate);
    if (!this.activeDrawer) return;

    const prev = this.activeDrawer;
    this.activeDrawer = null;
    this.filteredItems = null;

    prev.frontMesh.material.map.dispose();
    prev.frontMesh.material.map = createDrawerFrontTexture(prev.yearObj, false);
    prev.frontMesh.material.needsUpdate = true;

    if (!immediate) {
      this.sound.playDrawerClose();
    }

    if (window.gsap && !immediate) {
      gsap.to(prev.group.position, {
        z: prev.closedZ,
        duration: 0.5,
        ease: "power2.inOut"
      });
    } else {
      prev.group.position.z = prev.closedZ;
    }
  }

  clearPapers(immediate = false) {
    this.interactablePapers = [];
    while (this.papersRoot.children.length > 0) {
      const mesh = this.papersRoot.children[0];
      this.papersRoot.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      } else if (mesh.material) {
        if (mesh.material.map) mesh.material.map.dispose();
        mesh.material.dispose();
      }
    }
  }

  // 生成並飛出當前抽屜頁次的 3D 新聞紙張陣列
  spawnPapersForActiveDrawer() {
    this.clearPapers(true);
    if (!this.activeDrawer) return;

    const entry = this.activeDrawer;
    const yearObj = entry.yearObj;
    const items = this.filteredItems || yearObj.items || [];
    const origin = this.getDrawerWorldPosition(entry);
    origin.z += 0.75;

    // 決定展示中心：跟隨該抽屜的 X（但限制在舒適視野內避免貼牆），高度在 2.45m，Z 在 -5.3m
    const galleryCenterX = THREE.MathUtils.clamp(origin.x, -5.2, 5.2);
    const galleryCenterY = 2.55;
    const galleryCenterZ = -5.25;

    // 若是未來 10 年預留抽屜或 0 篇抽屜：飛出一張精緻預留典藏說明紙張
    if (items.length === 0) {
      const tex = createPlaceholderPaperTexture(yearObj, this.emblemImg);
      const paperMesh = this.createCurvedPaperMesh(tex, 1.55, 2.06);
      paperMesh.position.copy(origin);
      paperMesh.scale.set(0.15, 0.15, 0.15);

      paperMesh.userData = {
        interactType: "placeholder_paper",
        yearObj,
        label: `${yearObj.year}年 預留典藏卷宗（待未來新增 日期_主題.pdf）`
      };
      paperMesh.traverse((c) => {
        if (c.isMesh) c.userData.rootInteractable = paperMesh;
      });

      this.papersRoot.add(paperMesh);
      this.interactablePapers.push(paperMesh);
      this.sound.playPaperFanOut(2);

      if (window.gsap) {
        gsap.to(paperMesh.position, {
          x: galleryCenterX,
          y: galleryCenterY,
          z: galleryCenterZ,
          duration: 0.7,
          ease: "back.out(1.15)"
        });
        gsap.to(paperMesh.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.65,
          ease: "power3.out"
        });
      } else {
        paperMesh.position.set(galleryCenterX, galleryCenterY, galleryCenterZ);
        paperMesh.scale.set(1, 1, 1);
      }
      return;
    }

    // 有新聞剪輯：分批展示（每批最多 10 張大紙張，排成 2 排 x 5 列微弧形懸浮報紙牆）
    const totalPages = Math.max(1, Math.ceil(items.length / this.papersPerPage));
    this.currentPageIndex = THREE.MathUtils.clamp(this.currentPageIndex, 0, totalPages - 1);

    const startIdx = this.currentPageIndex * this.papersPerPage;
    const slice = items.slice(startIdx, startIdx + this.papersPerPage);

    this.sound.playPaperFanOut(slice.length);

    const cols = Math.min(5, slice.length);
    const rows = Math.ceil(slice.length / 5);
    const spacingX = 1.48;
    const spacingY = 1.88;

    slice.forEach((item, localIdx) => {
      const globalIdx = startIdx + localIdx;
      const r = Math.floor(localIdx / 5);
      const colInRow = localIdx % 5;
      const colsThisRow = r === rows - 1 && slice.length % 5 !== 0 ? slice.length % 5 : cols;

      const offsetX = (colInRow - (colsThisRow - 1) / 2) * spacingX;
      const offsetY = ((rows - 1) / 2 - r) * spacingY;

      // 微弧形環繞深度與角度，讓每一張紙都面向觀眾好閱讀
      const normX = colsThisRow > 1 ? offsetX / ((colsThisRow - 1) * spacingX * 0.5) : 0;
      const curveZ = -Math.pow(Math.abs(normX), 1.6) * 0.55;
      const rotY = -normX * 0.18;

      const targetX = galleryCenterX + offsetX;
      const targetY = galleryCenterY + offsetY;
      const targetZ = galleryCenterZ + curveZ;

      const tex = createNewspaperPageTexture(item, yearObj.year, globalIdx, this.emblemImg);
      const paperMesh = this.createCurvedPaperMesh(tex, 1.32, 1.75);
      paperMesh.position.copy(origin);
      paperMesh.scale.set(0.12, 0.12, 0.12);
      paperMesh.rotation.set(-0.5, 0, (Math.random() - 0.5) * 0.3);

      paperMesh.userData = {
        interactType: "paper",
        year: yearObj.year,
        item,
        indexInYear: globalIdx,
        totalInYear: items.length,
        baseTargetPos: new THREE.Vector3(targetX, targetY, targetZ),
        baseRotY: rotY,
        label: `📄 ${item.date}｜${item.title}（點擊展開 PDF 內容）`
      };
      paperMesh.traverse((c) => {
        if (c.isMesh) c.userData.rootInteractable = paperMesh;
      });

      this.papersRoot.add(paperMesh);
      this.interactablePapers.push(paperMesh);

      if (window.gsap) {
        gsap.to(paperMesh.position, {
          x: targetX,
          y: targetY,
          z: targetZ,
          duration: 0.72,
          delay: localIdx * 0.045,
          ease: "power3.out"
        });
        gsap.to(paperMesh.scale, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.68,
          delay: localIdx * 0.045,
          ease: "back.out(1.2)"
        });
        gsap.to(paperMesh.rotation, {
          x: -0.04,
          y: rotY,
          z: 0,
          duration: 0.72,
          delay: localIdx * 0.045,
          ease: "power3.out"
        });
      } else {
        paperMesh.position.set(targetX, targetY, targetZ);
        paperMesh.scale.set(1, 1, 1);
        paperMesh.rotation.set(-0.04, rotY, 0);
      }
    });
  }

  // 建立具有真實紙張微彎曲弧度與雙面材質、金色選中邊框的 3D 新聞紙張模型
  createCurvedPaperMesh(frontTex, width, height) {
    const group = new THREE.Group();

    const segX = 12;
    const geo = new THREE.PlaneGeometry(width, height, segX, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      // 輕微紙張自然彎折感
      const bend = Math.cos((px / (width * 0.5)) * 1.1) * 0.035;
      pos.setZ(i, bend);
    }
    geo.computeVertexNormals();

    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.62,
      metalness: 0.04
    });
    const frontSheet = new THREE.Mesh(geo, frontMat);
    frontSheet.castShadow = true;
    group.add(frontSheet);

    // 紙張背面淺米色層避免旋轉到背後透明
    const backMat = new THREE.MeshStandardMaterial({
      color: "#ebe2d0",
      roughness: 0.75,
      side: THREE.BackSide
    });
    const backSheet = new THREE.Mesh(geo, backMat);
    backSheet.position.z = -0.004;
    group.add(backSheet);

    // 懸停/選中高亮光暈外框
    const glowMat = new THREE.MeshBasicMaterial({
      color: "#fbbf24",
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide
    });
    const glowBorder = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 0.08, height + 0.08),
      glowMat
    );
    glowBorder.position.z = -0.01;
    group.add(glowBorder);
    group.userData.glowMat = glowMat;

    return group;
  }

  // 切換同一抽屜的上一批 / 下一批 3D 新聞紙張
  changePaperPage(deltaPage) {
    if (!this.activeDrawer) return null;
    const items = this.filteredItems || this.activeDrawer.yearObj.items || [];
    const totalPages = Math.max(1, Math.ceil(items.length / this.papersPerPage));
    const next = THREE.MathUtils.clamp(this.currentPageIndex + deltaPage, 0, totalPages - 1);
    if (next === this.currentPageIndex) return this.getPaginationState();

    this.currentPageIndex = next;
    this.spawnPapersForActiveDrawer();
    return this.getPaginationState();
  }

  getPaginationState() {
    if (!this.activeDrawer) return null;
    const items = this.filteredItems || this.activeDrawer.yearObj.items || [];
    const totalPages = Math.max(1, Math.ceil(items.length / this.papersPerPage));
    return {
      year: this.activeDrawer.yearObj.year,
      isFuture: this.activeDrawer.yearObj.isFuture,
      totalItems: items.length,
      currentPage: this.currentPageIndex + 1,
      totalPages
    };
  }

  // 滑鼠懸停在某張 3D 紙張時輕微浮出與發光回饋
  setHoveredPaper(paperGroup) {
    this.interactablePapers.forEach((p) => {
      const isHovered = p === paperGroup;
      if (p.userData.glowMat) {
        p.userData.glowMat.opacity = isHovered ? 0.85 : 0.0;
      }
      if (p.userData.baseTargetPos && window.gsap) {
        gsap.to(p.scale, {
          x: isHovered ? 1.07 : 1.0,
          y: isHovered ? 1.07 : 1.0,
          z: isHovered ? 1.07 : 1.0,
          duration: 0.22
        });
      }
    });
  }

  // ==========================================================================
  // 核心互動 (二)：點選單張 3D 紙張 → 紙張推進特寫並觸發 PDF 內容檢視器
  // ==========================================================================
  selectPaperMesh(paperGroup) {
    if (!paperGroup || !paperGroup.userData) return;
    const u = paperGroup.userData;

    if (u.interactType === "placeholder_paper") {
      this.sound.playClick();
      if (this.onOpenPdf) {
        this.onOpenPdf({
          isPlaceholder: true,
          yearObj: u.yearObj
        });
      }
      return;
    }

    if (u.interactType === "paper") {
      this.sound.playPaperSelect();
      this.selectedPaperIndexInYear = u.indexInYear;

      if (window.gsap && u.baseTargetPos) {
        gsap.fromTo(
          paperGroup.position,
          { z: u.baseTargetPos.z },
          { z: u.baseTargetPos.z + 0.32, duration: 0.22, yoyo: true, repeat: 1 }
        );
      }

      if (this.onOpenPdf) {
        const items = this.filteredItems || this.activeDrawer.yearObj.items || [];
        this.onOpenPdf({
          isPlaceholder: false,
          year: u.year,
          item: u.item,
          indexInYear: u.indexInYear,
          allItemsInDrawer: items
        });
      }
    }
  }

  // 每幀微幅呼吸懸浮效果，讓展開的 3D 紙張更具空間生命力
  update(elapsed) {
    this.interactablePapers.forEach((p, idx) => {
      if (p.userData.baseTargetPos && (!window.gsap || !gsap.isTweening(p.position))) {
        p.position.y = p.userData.baseTargetPos.y + Math.sin(elapsed * 1.8 + idx * 0.7) * 0.022;
      }
    });
  }
}
