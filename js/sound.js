// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - Tone.js 擬真程序化音訊引擎
// 透過合成器產生抽屜滑軌、報紙翻頁、演播廳環境音、印刷機節拍與人物互動音效

export class SoundEngine {
  constructor() {
    this.enabled = true;
    this.initialized = false;
    this.ambientPlaying = false;
    this.ambientLoop = null;
  }

  async init() {
    if (this.initialized || typeof window.Tone === "undefined") return;
    try {
      await Tone.start();
      const masterVol = new Tone.Volume(-6).toDestination();
      this.master = masterVol;

      // 柔和演播廳空間殘響
      this.reverb = new Tone.Reverb({ decay: 2.2, wet: 0.28 }).connect(masterVol);

      // 1. 介面與人物和弦合成器
      this.chimeSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "triangle" },
        envelope: { attack: 0.015, decay: 0.25, sustain: 0.08, release: 0.6 }
      }).connect(this.reverb);

      // 2. 木質抽屜低頻滑軌聲（濾波噪音 + 低音共鳴）
      this.drawerFilter = new Tone.Filter({ frequency: 380, type: "bandpass", Q: 1.8 }).connect(masterVol);
      this.drawerNoise = new Tone.NoiseSynth({
        noise: { type: "brown" },
        envelope: { attack: 0.04, decay: 0.32, sustain: 0.05, release: 0.18 }
      }).connect(this.drawerFilter);

      this.woodThud = new Tone.MembraneSynth({
        pitchDecay: 0.04,
        octaves: 2.5,
        envelope: { attack: 0.005, decay: 0.14, sustain: 0, release: 0.08 }
      }).connect(masterVol);

      // 3. 報紙紙張展開與翻頁沙沙聲（高通白噪音）
      this.paperFilter = new Tone.Filter({ frequency: 2400, type: "bandpass", Q: 1.2 }).connect(masterVol);
      this.paperNoise = new Tone.NoiseSynth({
        noise: { type: "white" },
        envelope: { attack: 0.008, decay: 0.11, sustain: 0.0, release: 0.06 }
      }).connect(this.paperFilter);

      // 4. 新聞演播廳輕柔科技環境背景音
      this.padSynth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sine" },
        envelope: { attack: 1.8, decay: 1.5, sustain: 0.4, release: 2.8 }
      }).connect(new Tone.Volume(-20).connect(this.reverb));

      this.initialized = true;
    } catch (err) {
      console.warn("音訊初始化略過:", err);
    }
  }

  async ensureReady() {
    if (!this.enabled) return false;
    if (!this.initialized) {
      await this.init();
    }
    return this.initialized && this.enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled && this.ambientLoop) {
      this.stopAmbient();
    } else if (this.enabled) {
      this.playClick();
    }
    return this.enabled;
  }

  async startAmbient() {
    if (!(await this.ensureReady()) || this.ambientPlaying) return;
    this.ambientPlaying = true;
    const chords = [
      ["C4", "G4", "B4", "D5"],
      ["A3", "E4", "G4", "C5"],
      ["F3", "C4", "G4", "A4"],
      ["G3", "D4", "A4", "B4"]
    ];
    let idx = 0;
    this.ambientLoop = setInterval(() => {
      if (!this.enabled || !this.initialized) return;
      try {
        this.padSynth.triggerAttackRelease(chords[idx % chords.length], "2.5s");
        idx++;
      } catch (_) {}
    }, 5500);
  }

  stopAmbient() {
    if (this.ambientLoop) {
      clearInterval(this.ambientLoop);
      this.ambientLoop = null;
    }
    this.ambientPlaying = false;
  }

  async playDrawerOpen() {
    if (!(await this.ensureReady())) return;
    try {
      const now = Tone.now();
      this.woodThud.triggerAttackRelease("G1", "16n", now, 0.55);
      this.drawerFilter.frequency.setValueAtTime(240, now);
      this.drawerFilter.frequency.exponentialRampToValueAtTime(520, now + 0.35);
      this.drawerNoise.triggerAttackRelease("8n", now + 0.02, 0.5);
      this.chimeSynth.triggerAttackRelease(["E5", "B5"], "16n", now + 0.18, 0.18);
    } catch (_) {}
  }

  async playDrawerClose() {
    if (!(await this.ensureReady())) return;
    try {
      const now = Tone.now();
      this.drawerNoise.triggerAttackRelease("16n", now, 0.35);
      this.woodThud.triggerAttackRelease("E1", "16n", now + 0.16, 0.6);
    } catch (_) {}
  }

  async playPaperFanOut(count = 5) {
    if (!(await this.ensureReady())) return;
    try {
      const bursts = Math.min(6, Math.max(2, count));
      const now = Tone.now();
      for (let i = 0; i < bursts; i++) {
        const t = now + 0.12 + i * 0.055;
        this.paperNoise.triggerAttackRelease("32n", t, 0.22);
      }
    } catch (_) {}
  }

  async playPaperSelect() {
    if (!(await this.ensureReady())) return;
    try {
      const now = Tone.now();
      this.paperNoise.triggerAttackRelease("16n", now, 0.35);
      this.chimeSynth.triggerAttackRelease(["G5", "D6"], "16n", now + 0.05, 0.24);
    } catch (_) {}
  }

  async playCharacterTalk(pitchIndex = 0) {
    if (!(await this.ensureReady())) return;
    try {
      const sets = [
        ["C5", "E5", "G5"],
        ["D5", "F#5", "A5"],
        ["F5", "A5", "C6"],
        ["G4", "B4", "D5"]
      ];
      const notes = sets[pitchIndex % sets.length];
      const now = Tone.now();
      notes.forEach((n, i) => {
        this.chimeSynth.triggerAttackRelease(n, "16n", now + i * 0.07, 0.25);
      });
    } catch (_) {}
  }

  async playMachineBoost() {
    if (!(await this.ensureReady())) return;
    try {
      const now = Tone.now();
      for (let i = 0; i < 4; i++) {
        this.woodThud.triggerAttackRelease(i % 2 === 0 ? "C2" : "G2", "32n", now + i * 0.09, 0.4);
      }
    } catch (_) {}
  }

  async playCameraWhoosh() {
    if (!(await this.ensureReady())) return;
    try {
      const now = Tone.now();
      this.chimeSynth.triggerAttackRelease(["C5", "G5"], "32n", now, 0.15);
    } catch (_) {}
  }

  async playClick() {
    if (!(await this.ensureReady())) return;
    try {
      this.chimeSynth.triggerAttackRelease("A5", "32n", Tone.now(), 0.14);
    } catch (_) {}
  }
}
