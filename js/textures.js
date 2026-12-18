// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - 高解析度動態 Canvas 貼圖與儀表板繪製器
import * as THREE from "three";

export const CATEGORY_COLORS = {
  "繁星升學": "#d97706",
  "體育競技": "#0284c7",
  "藝文展演": "#c40068",
  "科學雙語": "#059669",
  "校園建設": "#7c3aed",
  "校園綜合": "#334155"
};

// 載入校徽.jpg（若瀏覽器離線限制則自動繪製高精細梅高校徽備援）
export function loadSchoolEmblem(url = "./校徽.jpg") {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#c40068";
      ctx.lineWidth = 14;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(24, 42);
      ctx.lineTo(232, 42);
      ctx.lineTo(128, 224);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(128, 42);
      ctx.lineTo(100, 180);
      ctx.moveTo(128, 42);
      ctx.lineTo(156, 180);
      ctx.stroke();
      // 梅花五瓣
      ctx.fillStyle = "#c40068";
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(128 + Math.cos(ang) * 20, 138 + Math.sin(ang) * 20, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#111111";
      ctx.font = "bold 46px 'Microsoft JhengHei', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("梅", 78, 98);
      ctx.fillText("高", 178, 98);
      resolve(c);
    };
    img.src = url;
  });
}

// 建立圓形或白底校徽 3D 貼圖
export function createEmblemTexture(emblemImg) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(256, 256, 246, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#c40068";
  ctx.lineWidth = 12;
  ctx.stroke();

  ctx.strokeStyle = "#e5a93c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();

  // 繪製校徽本體
  ctx.drawImage(emblemImg, 76, 84, 360, 360);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 拋光石材地板貼圖
export function createFloorTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1e2430";
  ctx.fillRect(0, 0, 512, 512);

  // 格線與微石紋
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#222938" : "#1b212d";
      ctx.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
    }
  }
  ctx.strokeStyle = "rgba(229, 169, 60, 0.14)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 128, 0);
    ctx.lineTo(i * 128, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * 128);
    ctx.lineTo(512, i * 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 抽屜正面銘牌貼圖（區分歷年有資料、歷年0篇、以及未來10年預留抽屜）
export function createDrawerFrontTexture(yearObj, isSelected = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d");

  const isFuture = yearObj.isFuture;
  const hasItems = yearObj.count > 0;

  // 木紋或未來科技胡桃木底色
  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  if (isFuture) {
    grad.addColorStop(0, "#19283a");
    grad.addColorStop(1, "#101c2b");
  } else {
    grad.addColorStop(0, "#4b2e1e");
    grad.addColorStop(0.5, "#5c3926");
    grad.addColorStop(1, "#3d2417");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // 細木紋線條
  ctx.strokeStyle = isFuture ? "rgba(56, 189, 248, 0.08)" : "rgba(255, 210, 160, 0.07)";
  ctx.lineWidth = 2;
  for (let y = 12; y < 185; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 4, 340, y - 4, 512, y);
    ctx.stroke();
  }

  // 外邊框（選中時發亮金框）
  ctx.strokeStyle = isSelected
    ? "#fbbf24"
    : isFuture
    ? "#38bdf8"
    : "#d49b4b";
  ctx.lineWidth = isSelected ? 10 : 6;
  ctx.strokeRect(8, 8, 496, 176);

  // 左側金屬年份銘牌框
  ctx.fillStyle = isFuture ? "rgba(14, 116, 144, 0.35)" : "rgba(20, 14, 10, 0.68)";
  ctx.fillRect(24, 28, 215, 136);
  ctx.strokeStyle = isFuture ? "#38bdf8" : "#e5a93c";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 28, 215, 136);

  // 年份文字
  ctx.fillStyle = isFuture ? "#7dd3fc" : "#fef3c7";
  ctx.font = "bold 54px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${yearObj.year}`, 131, 96);

  ctx.fillStyle = isFuture ? "#bae6fd" : "#e5a93c";
  ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
  ctx.fillText(isFuture ? "未來預留年份" : "年度新聞卷宗", 131, 140);

  // 右側篇數狀態牌（中間預留給 3D 立體把手）
  ctx.fillStyle = isFuture
    ? "rgba(56, 189, 248, 0.16)"
    : hasItems
    ? "rgba(196, 0, 104, 0.85)"
    : "rgba(71, 85, 105, 0.65)";
  roundRect(ctx, 316, 48, 170, 96, 14);
  ctx.fill();
  ctx.strokeStyle = isFuture ? "#38bdf8" : hasItems ? "#fbcfe8" : "#94a3b8";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 狀態燈圓點
  ctx.fillStyle = isFuture ? "#38bdf8" : hasItems ? "#4ade80" : "#94a3b8";
  ctx.beginPath();
  ctx.arc(342, 76, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "left";
  if (isFuture) {
    ctx.fillText("預留槽", 360, 85);
    ctx.font = "19px 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = "#bae6fd";
    ctx.fillText("待未來收錄", 340, 122);
  } else {
    ctx.fillText(`${yearObj.count} 篇`, 360, 86);
    ctx.font = "19px 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = "#fde68a";
    ctx.fillText(hasItems ? "點擊拉開檢閱" : "尚無剪報檔案", 336, 122);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 繪製單張 3D 新聞剪報紙張貼圖（真實報紙排版、校徽印章、日期與大字主題）
export function createNewspaperPageTexture(item, yearNum, indexInYear, emblemImg) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 680;
  const ctx = c.getContext("2d");

  // 仿真報紙微暖象牙紙色
  const bg = ctx.createLinearGradient(0, 0, 512, 680);
  bg.addColorStop(0, "#fcf9f2");
  bg.addColorStop(0.6, "#f6f0e2");
  bg.addColorStop(1, "#ede3ce");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 680);

  // 紙張細微纖維雜訊線
  ctx.fillStyle = "rgba(130, 105, 70, 0.04)";
  for (let i = 0; i < 65; i++) {
    ctx.fillRect((i * 73) % 500, (i * 109) % 670, 26, 2);
  }

  // 外框雙線（經典報紙版心線）
  ctx.strokeStyle = "#2c2520";
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 640);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(27, 27, 458, 626);

  // 頂部報頭區：校徽 + 楊梅高中新聞剪輯
  if (emblemImg) {
    ctx.drawImage(emblemImg, 38, 38, 62, 62);
  }
  ctx.fillStyle = "#c40068";
  ctx.font = "bold 25px 'Microsoft JhengHei', serif";
  ctx.textAlign = "left";
  ctx.fillText("楊梅高中新聞剪輯典藏", 110, 66);

  ctx.fillStyle = "#57534e";
  ctx.font = "bold 17px 'Microsoft JhengHei', sans-serif";
  ctx.fillText(`YMHS NEWS CLIPPING ARCHIVE · ${yearNum}年度`, 110, 94);

  // 卷宗編號印章
  ctx.fillStyle = "#1e293b";
  roundRect(ctx, 398, 42, 74, 52, 8);
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.font = "bold 22px monospace";
  ctx.textAlign = "center";
  ctx.fillText(`#${String(indexInYear + 1).padStart(2, "0")}`, 435, 76);

  // 報頭分隔粗紅線
  ctx.fillStyle = "#c40068";
  ctx.fillRect(36, 112, 440, 5);
  ctx.fillStyle = "#1c1917";
  ctx.fillRect(36, 121, 440, 2);

  // 日期與分類標籤列
  const catColor = CATEGORY_COLORS[item.category] || "#334155";
  ctx.fillStyle = catColor;
  roundRect(ctx, 36, 136, 122, 36, 6);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(item.category || "校園新聞", 97, 161);

  // 新聞日期
  ctx.fillStyle = "#292524";
  ctx.font = "bold 24px monospace";
  ctx.textAlign = "right";
  ctx.fillText(`📅 ${item.date}`, 474, 162);

  // 主題大標題區（自動多行斷行）
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 33px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "left";
  const lines = wrapChineseText(ctx, item.title, 436, 4);
  let ty = 222;
  lines.forEach((line) => {
    ctx.fillText(line, 38, ty);
    ty += 44;
  });

  // 模擬剪報圖片框與欄位排版示意區
  const boxTop = Math.max(365, ty + 10);
  const photoH = 155;

  // 左側剪報示意插圖區
  ctx.fillStyle = "#e7dfd1";
  ctx.fillRect(38, boxTop, 210, photoH);
  ctx.strokeStyle = "#78716c";
  ctx.lineWidth = 2;
  ctx.strokeRect(38, boxTop, 210, photoH);

  if (emblemImg) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(emblemImg, 88, boxTop + 22, 110, 110);
    ctx.restore();
  }
  ctx.fillStyle = catColor;
  ctx.font = "bold 18px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`【${item.ext.toUpperCase()} 原始剪報影本】`, 143, boxTop + photoH - 16);

  // 右側模擬報紙段落橫線
  ctx.fillStyle = "#57534e";
  for (let r = 0; r < 7; r++) {
    const lw = r === 6 ? 130 : 208;
    ctx.fillRect(264, boxTop + 8 + r * 22, lw, 9);
  }

  // 下方通欄摘要紋理與原檔名顯示
  const footY = boxTop + photoH + 26;
  ctx.fillStyle = "#78716c";
  ctx.font = "16px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "left";
  const fnShort = item.fileName.length > 30 ? item.fileName.slice(0, 29) + "…" : item.fileName;
  ctx.fillText(`檔名：${fnShort}`, 38, footY);

  // 底部行動召喚橫幅
  ctx.fillStyle = "#c40068";
  roundRect(ctx, 38, 592, 436, 46, 8);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("👆 點選此張剪報紙張 · 開啟 PDF 內容", 256, 622);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 未來預留年份或空抽屜的「預留典藏卷宗紙張」貼圖
export function createPlaceholderPaperTexture(yearObj, emblemImg) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 680;
  const ctx = c.getContext("2d");

  ctx.fillStyle = yearObj.isFuture ? "#0f1e32" : "#f5efe2";
  ctx.fillRect(0, 0, 512, 680);

  ctx.strokeStyle = yearObj.isFuture ? "#38bdf8" : "#94a3b8";
  ctx.lineWidth = 6;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(24, 24, 464, 632);
  ctx.setLineDash([]);

  if (emblemImg) {
    ctx.drawImage(emblemImg, 181, 70, 150, 150);
  }

  ctx.fillStyle = yearObj.isFuture ? "#7dd3fc" : "#334155";
  ctx.font = "bold 40px 'Microsoft JhengHei', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${yearObj.year}年度 預留典藏夾`, 256, 285);

  ctx.fillStyle = yearObj.isFuture ? "#e0f2fe" : "#475569";
  ctx.font = "bold 23px 'Microsoft JhengHei', sans-serif";
  ctx.fillText(
    yearObj.isFuture ? "【未來 10 年擴充預留抽屜】" : "【本年度目前尚無剪報檔案】",
    256,
    340
  );

  ctx.font = "20px 'Microsoft JhengHei', sans-serif";
  ctx.fillStyle = yearObj.isFuture ? "#94a3b8" : "#64748b";
  const tips = [
    "當未來於 Google 雲端硬碟新增：",
    `「${yearObj.year}年」資料夾`,
    "並放入「日期_主題.pdf」檔案後，",
    "點擊右上角【同步雲端硬碟】按鈕，",
    "本抽屜將自動生成新聞剪報紙張！"
  ];
  tips.forEach((t, idx) => {
    ctx.fillText(t, 256, 405 + idx * 38);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 動態儀表板與 3D 顯示器更新引擎（4 大顯示器 + 360° 環形跑馬燈）
// ============================================================================
export class DashboardScreenManager {
  constructor(archiveData, emblemImg) {
    this.data = archiveData;
    this.emblemImg = emblemImg;
    this.activeYear = archiveData.maxExistingYear || 2026;
    this.headlineText = "歡迎蒞臨桃園市立楊梅高級中等學校 3D 歷年新聞剪輯數位典藏館";
    this.headlineDate = `${this.activeYear}.12.18`;
    this.headlineCategory = "校園榮耀";
    this.liveMode = false;

    // 1. 主舞台巨型電視牆 (1024x512)
    this.mainWallCanvas = document.createElement("canvas");
    this.mainWallCanvas.width = 1024;
    this.mainWallCanvas.height = 512;
    this.mainWallTex = new THREE.CanvasTexture(this.mainWallCanvas);
    this.mainWallTex.colorSpace = THREE.SRGBColorSpace;

    // 2. 歷年篇數統計長條圖儀表板 (1024x512)
    this.yearlyChartCanvas = document.createElement("canvas");
    this.yearlyChartCanvas.width = 1024;
    this.yearlyChartCanvas.height = 512;
    this.yearlyChartTex = new THREE.CanvasTexture(this.yearlyChartCanvas);
    this.yearlyChartTex.colorSpace = THREE.SRGBColorSpace;

    // 3. 主題分類光譜圓環儀表板 (768x512)
    this.topicCanvas = document.createElement("canvas");
    this.topicCanvas.width = 768;
    this.topicCanvas.height = 512;
    this.topicTex = new THREE.CanvasTexture(this.topicCanvas);
    this.topicTex.colorSpace = THREE.SRGBColorSpace;

    // 4. 導播控台音訊與衛星訊號監控儀 (768x384)
    this.consoleCanvas = document.createElement("canvas");
    this.consoleCanvas.width = 768;
    this.consoleCanvas.height = 384;
    this.consoleTex = new THREE.CanvasTexture(this.consoleCanvas);
    this.consoleTex.colorSpace = THREE.SRGBColorSpace;

    // 5. 360度懸吊環形新聞跑馬燈 (2048x128)
    this.tickerCanvas = document.createElement("canvas");
    this.tickerCanvas.width = 2048;
    this.tickerCanvas.height = 128;
    this.tickerTex = new THREE.CanvasTexture(this.tickerCanvas);
    this.tickerTex.wrapS = THREE.RepeatWrapping;
    this.tickerTex.colorSpace = THREE.SRGBColorSpace;

    this.buildTickerString();
    this.redrawStaticCharts();
    this.updateDynamic(0);
  }

  setArchiveData(newData) {
    this.data = newData;
    this.buildTickerString();
    this.redrawStaticCharts();
  }

  setFocusHeadline({ year, date, title, category }) {
    if (year) this.activeYear = year;
    if (date) this.headlineDate = date;
    if (title) this.headlineText = title;
    if (category) this.headlineCategory = category;
    this.redrawStaticCharts();
  }

  buildTickerString() {
    const snippets = [];
    (this.data.years || []).forEach((y) => {
      (y.items || []).slice(0, 3).forEach((it) => {
        snippets.push(`【${it.date}】${it.title}`);
      });
    });
    this.tickerText =
      snippets.slice(0, 26).join("   ★   ") +
      "   ★   桃園市立楊梅高級中等學校歷年新聞數位典藏 · 點選抽屜展開年度剪報紙張 · 點選紙張檢閱 PDF 原件   ★   ";
    this.drawTickerCanvas();
  }

  drawTickerCanvas() {
    const ctx = this.tickerCanvas.getContext("2d");
    ctx.fillStyle = "#090f1d";
    ctx.fillRect(0, 0, 2048, 128);
    ctx.fillStyle = "#c40068";
    ctx.fillRect(0, 0, 2048, 10);
    ctx.fillStyle = "#e5a93c";
    ctx.fillRect(0, 118, 2048, 10);

    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 42px 'Microsoft JhengHei', sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(this.tickerText, 24, 64);
    this.tickerTex.needsUpdate = true;
  }

  redrawStaticCharts() {
    this.drawYearlyChart();
    this.drawTopicDashboard();
  }

  // 儀表板 2：2009～2036 歷年與未來10年預留抽屜容量統計儀表板
  drawYearlyChart() {
    const c = this.yearlyChartCanvas;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#081120";
    ctx.fillRect(0, 0, c.width, c.height);

    // 科技格線
    ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
    ctx.lineWidth = 1;
    for (let y = 80; y < 450; y += 50) {
      ctx.beginPath();
      ctx.moveTo(50, y);
      ctx.lineTo(980, y);
      ctx.stroke();
    }

    // 標題列
    ctx.fillStyle = "#c40068";
    ctx.fillRect(0, 0, 1024, 64);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("📊 歷年新聞剪輯典藏統計暨未來 10 年預留容量儀表板", 28, 42);

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `總計 ${this.data.totalArticles} 篇 | 抽屜 ${this.data.years.length} 座 (${this.data.minYear}-${this.data.maxDrawerYear})`,
      996,
      42
    );

    const years = this.data.years || [];
    const maxCount = Math.max(45, ...years.map((y) => y.count || 0));
    const chartLeft = 56;
    const chartBottom = 432;
    const chartH = 310;
    const barSlot = (930 / Math.max(1, years.length));
    const barW = Math.max(12, barSlot - 8);

    years.forEach((y, idx) => {
      const x = chartLeft + idx * barSlot;
      const isSelected = y.year === this.activeYear;

      if (y.isFuture) {
        // 未來預留10年虛線槽
        ctx.strokeStyle = isSelected ? "#fbbf24" : "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(x, chartBottom - 70, barW, 70);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
        ctx.fillRect(x, chartBottom - 70, barW, 70);
      } else {
        const h = Math.max(6, (y.count / maxCount) * chartH);
        const grad = ctx.createLinearGradient(0, chartBottom - h, 0, chartBottom);
        if (isSelected) {
          grad.addColorStop(0, "#fbbf24");
          grad.addColorStop(1, "#d97706");
        } else {
          grad.addColorStop(0, "#f43f5e");
          grad.addColorStop(1, "#881337");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, chartBottom - h, barW, h);

        if (y.count > 0) {
          ctx.fillStyle = isSelected ? "#fef08a" : "#e2e8f0";
          ctx.font = "bold 15px monospace";
          ctx.textAlign = "center";
          ctx.fillText(String(y.count), x + barW / 2, chartBottom - h - 8);
        }
      }

      // 年份後兩位數
      ctx.save();
      ctx.translate(x + barW / 2, chartBottom + 18);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = isSelected ? "#fbbf24" : y.isFuture ? "#38bdf8" : "#cbd5e1";
      ctx.font = isSelected ? "bold 16px monospace" : "14px monospace";
      ctx.textAlign = "right";
      ctx.fillText(String(y.year), 4, 6);
      ctx.restore();
    });

    // 圖例
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(60, 478, 18, 18);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "18px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("已收錄歷年新聞剪報", 86, 493);

    ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
    ctx.fillRect(290, 478, 18, 18);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText("未來 10 年預留擴充抽屜 (2027–2036)", 316, 493);

    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(670, 478, 18, 18);
    ctx.fillStyle = "#fef08a";
    ctx.fillText(`目前聚焦年份：${this.activeYear}年`, 696, 493);

    this.yearlyChartTex.needsUpdate = true;
  }

  // 儀表板 3：新聞主題光譜分析儀
  drawTopicDashboard() {
    const c = this.topicCanvas;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#08121e";
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = "#0f766e";
    ctx.fillRect(0, 0, c.width, 60);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 26px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("🧭 梅高新聞主題光譜與分類雷達儀", 24, 40);

    const stats = this.data.categoryStats || {};
    const entries = Object.entries(stats).sort((a, b) => b[1] - a[1]);
    const total = Math.max(1, this.data.totalArticles || 1);

    // 左側圓環圖
    const cx = 195;
    const cy = 285;
    const radius = 135;
    let startAng = -Math.PI / 2;
    entries.forEach(([cat, val]) => {
      const slice = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAng, startAng + slice);
      ctx.closePath();
      ctx.fillStyle = CATEGORY_COLORS[cat] || "#64748b";
      ctx.fill();
      startAng += slice;
    });

    // 中空內圓
    ctx.fillStyle = "#08121e";
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 34px monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(this.data.totalArticles), cx, cy + 4);
    ctx.font = "17px 'Microsoft JhengHei', sans-serif";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("總典藏篇數", cx, cy + 32);

    // 右側水平計量條清單
    entries.forEach(([cat, val], i) => {
      const y = 112 + i * 62;
      const pct = ((val / total) * 100).toFixed(1);
      const col = CATEGORY_COLORS[cat] || "#64748b";

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 21px 'Microsoft JhengHei', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(cat, 376, y);

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 20px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`${val}篇 (${pct}%)`, 734, y);

      ctx.fillStyle = "#1e293b";
      roundRect(ctx, 376, y + 10, 358, 18, 9);
      ctx.fill();

      ctx.fillStyle = col;
      roundRect(ctx, 376, y + 10, Math.max(18, (val / total) * 358), 18, 9);
      ctx.fill();
    });

    this.topicTex.needsUpdate = true;
  }

  // 每隔數幀即時更新：主舞台直播電視牆、導播控台波形儀、環形跑馬燈偏移
  updateDynamic(elapsed) {
    this.tickerTex.offset.x = (elapsed * 0.032) % 1;

    // 節流重繪 Canvas（約 12 FPS 即極流暢又省效能）
    if (this._lastDraw && elapsed - this._lastDraw < 0.085) return;
    this._lastDraw = elapsed;

    this.drawMainBroadcastWall(elapsed);
    this.drawDirectorConsole(elapsed);
  }

  drawMainBroadcastWall(elapsed) {
    const c = this.mainWallCanvas;
    const ctx = c.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 1024, 512);
    bg.addColorStop(0, this.liveMode ? "#2a081c" : "#0b1528");
    bg.addColorStop(0.5, "#13223d");
    bg.addColorStop(1, "#09101f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // 動態背景地球經緯網格線
    ctx.strokeStyle = "rgba(196, 0, 104, 0.18)";
    ctx.lineWidth = 1.5;
    const shift = (elapsed * 28) % 64;
    for (let x = -64 + shift; x < 1024; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 75);
      ctx.lineTo(x, 430);
      ctx.stroke();
    }

    // 頂部新聞台導航條
    ctx.fillStyle = "#c40068";
    ctx.fillRect(0, 0, 1024, 72);

    // ON AIR 閃爍燈
    const blink = Math.sin(elapsed * 5) > -0.2;
    ctx.fillStyle = blink ? "#ef4444" : "#7f1d1d";
    roundRect(ctx, 26, 16, 134, 40, 8);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText("● ON AIR", 93, 43);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("桃園市立楊梅高級中等學校 · 新聞演播中心", 182, 47);

    // 即時時間碼
    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 8);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 26px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`LIVE ${timeStr}`, 996, 46);

    // 左側校徽展示圓框
    if (this.emblemImg) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(146, 250, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#e5a93c";
      ctx.stroke();
      ctx.drawImage(this.emblemImg, 78, 184, 136, 136);
    }

    // 右側焦點頭條新聞內容
    ctx.fillStyle = "#e5a93c";
    roundRect(ctx, 276, 118, 186, 40, 8);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${this.activeYear}年度焦點剪報`, 369, 145);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`日期：${this.headlineDate}   |   分類：${this.headlineCategory}`, 482, 146);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 40px 'Microsoft JhengHei', sans-serif";
    const lines = wrapChineseText(ctx, this.headlineText, 700, 3);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, 276, 218 + idx * 54);
    });

    // 底部即時音訊頻譜裝飾與快訊底條
    ctx.fillStyle = "#060b14";
    ctx.fillRect(0, 434, 1024, 78);
    ctx.fillStyle = "#c40068";
    ctx.fillRect(0, 434, 190, 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 25px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("新聞快訊", 95, 482);

    // 動態聲波柱
    for (let i = 0; i < 28; i++) {
      const h = 14 + Math.abs(Math.sin(elapsed * 4.5 + i * 0.65)) * 38;
      ctx.fillStyle = i % 3 === 0 ? "#c40068" : "#38bdf8";
      ctx.fillRect(220 + i * 27, 494 - h, 18, h);
    }

    this.mainWallTex.needsUpdate = true;
  }

  drawDirectorConsole(elapsed) {
    const c = this.consoleCanvas;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#050b14";
    ctx.fillRect(0, 0, 768, 384);

    // 分割四格監控畫面
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 372, 180);
    ctx.strokeRect(390, 6, 372, 180);
    ctx.strokeRect(6, 198, 372, 180);
    ctx.strokeRect(390, 198, 372, 180);

    // 左上：SNG 衛星鏈路波形
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 18px 'Microsoft JhengHei', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("🛰️ SNG 衛星雲端硬碟同步鏈路 [ONLINE]", 20, 36);
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 20; x < 360; x += 6) {
      const y = 110 + Math.sin(x * 0.05 + elapsed * 6) * 28 * Math.cos(x * 0.015 - elapsed * 2);
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 右上：音訊 VU 電平表
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("🎚️ TONE.JS 演播室多軌混音電平", 406, 36);
    const channels = ["CH1 主播麥克風", "CH2 環境音效", "CH3 抽屜機構", "CH4 印刷滾筒"];
    channels.forEach((ch, idx) => {
      const y = 62 + idx * 30;
      ctx.fillStyle = "#94a3b8";
      ctx.font = "15px 'Microsoft JhengHei', sans-serif";
      ctx.fillText(ch, 406, y + 14);
      const lv = 0.45 + 0.45 * Math.abs(Math.sin(elapsed * (3 + idx) + idx));
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(535, y, 205, 16);
      ctx.fillStyle = lv > 0.8 ? "#ef4444" : "#4ade80";
      ctx.fillRect(535, y, 205 * lv, 16);
    });

    // 左下：雲端同步與儲存槽狀態
    ctx.fillStyle = "#4ade80";
    ctx.font = "bold 18px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("🗄️ 典藏抽屜櫃感測器狀態", 20, 228);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "17px monospace";
    ctx.fillText(`ACTIVE YEAR : ${this.activeYear}`, 22, 265);
    ctx.fillText(`TOTAL PDFS  : ${this.data.totalArticles} FILES`, 22, 295);
    ctx.fillText(`FUTURE SLOTS: 10 YEARS RESERVED`, 22, 325);
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`DRIVE ID    : 13BCUSDr...Pxsb`, 22, 355);

    // 右下：雷達掃描圓盤
    ctx.fillStyle = "#f472b6";
    ctx.font = "bold 18px 'Microsoft JhengHei', sans-serif";
    ctx.fillText("📡 校園新聞雷達掃描儀", 406, 228);
    const rcx = 576;
    const rcy = 300;
    ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
    ctx.lineWidth = 1.5;
    [25, 50, 72].forEach((r) => {
      ctx.beginPath();
      ctx.arc(rcx, rcy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    const ang = elapsed * 2.6;
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rcx, rcy);
    ctx.lineTo(rcx + Math.cos(ang) * 72, rcy + Math.sin(ang) * 72);
    ctx.stroke();

    this.consoleTex.needsUpdate = true;
  }
}

// 輔助：圓角矩形
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 輔助：中文標題多行自動換行
function wrapChineseText(ctx, text, maxWidth, maxLines = 4) {
  const chars = Array.from(text || "未命名新聞剪輯");
  const lines = [];
  let current = "";
  for (let i = 0; i < chars.length; i++) {
    const test = current + chars[i];
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = chars[i];
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + "…";
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}
