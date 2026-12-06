(function () {
  const STORAGE_KEY = "birthday_surprise_custom_v2";
  const WISHES_KEY = "birthday_surprise_wishes_v1";
  const CURTAIN_KEY = "birthday_unlocked_v2";
  const MUSIC_KEY = "birthday_music_autoplay";

  function getConfig() {
    const base = window.BIRTHDAY_CONFIG || {};
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        return { ...base, ...saved };
      }
    } catch (_) {}
    return base;
  }

  function saveCustomConfig(updates) {
    try {
      const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...updates }));
    } catch (_) {}
  }

  function getWishes() {
    const cfg = getConfig();
    const defaults = cfg.defaultWishes || [];
    try {
      const custom = JSON.parse(localStorage.getItem(WISHES_KEY) || "[]");
      if (Array.isArray(custom)) {
        return [...custom, ...defaults];
      }
    } catch (_) {}
    return defaults;
  }

  function addCustomWish(wish) {
    try {
      const custom = JSON.parse(localStorage.getItem(WISHES_KEY) || "[]");
      const next = Array.isArray(custom) ? [wish, ...custom] : [wish];
      localStorage.setItem(WISHES_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function getSavedCustomWishes() {
    try {
      const custom = JSON.parse(localStorage.getItem(WISHES_KEY) || "[]");
      return Array.isArray(custom) ? custom : [];
    } catch (_) {
      return [];
    }
  }

  // UTF-8 safe Base64URL helpers for Shareable Personalized Links
  function encodeSharePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeSharePayload(str) {
    let b64 = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function applyIncomingShareFromUrl() {
    try {
      let token = "";
      if (window.location.hash && window.location.hash.includes("gift=")) {
        const hashPart = window.location.hash.slice(1);
        const params = new URLSearchParams(hashPart);
        token = params.get("gift") || "";
      }
      if (!token && window.location.search) {
        const q = new URLSearchParams(window.location.search);
        token = q.get("gift") || "";
      }
      if (!token) return;

      const data = decodeSharePayload(token);
      if (!data || typeof data !== "object") return;

      const customUpdates = {};
      if (typeof data.r === "string" && data.r.trim()) customUpdates.recipientName = data.r.trim();
      if (typeof data.a === "string" && data.a.trim()) customUpdates.ageOrEdition = data.a.trim();
      if (typeof data.h === "string" && data.h.trim()) customUpdates.heroSubtitle = data.h.trim();
      if (typeof data.s === "string" && data.s.trim()) customUpdates.senderName = data.s.trim();
      if (typeof data.lt === "string" && data.lt.trim()) customUpdates.letterTitle = data.lt.trim();
      if (Array.isArray(data.lp) && data.lp.length) customUpdates.letterParagraphs = data.lp;

      if (Object.keys(customUpdates).length) {
        saveCustomConfig(customUpdates);
      }
      if (Array.isArray(data.w) && data.w.length) {
        localStorage.setItem(WISHES_KEY, JSON.stringify(data.w));
      }
    } catch (_) {}
  }

  function buildShareableUrl() {
    const cfg = getConfig();
    const payload = {
      r: cfg.recipientName,
      a: cfg.ageOrEdition,
      h: cfg.heroSubtitle,
      s: cfg.senderName,
      lt: cfg.letterTitle,
      lp: cfg.letterParagraphs
    };
    const customWishes = getSavedCustomWishes();
    if (customWishes.length) {
      payload.w = customWishes;
    }
    const token = encodeSharePayload(payload);
    const baseHref = window.location.href.split("#")[0].split("?")[0];
    const indexHref = baseHref.replace(/\/(gallery|game|wishes)\.html$/i, "/index.html");
    return `${indexHref}#gift=${token}`;
  }

  function copyShareLinkToClipboard(url, boxEl, outputEl, statusEl) {
    if (outputEl) outputEl.value = url;
    if (boxEl) boxEl.classList.add("visible");

    const onCopied = (ok) => {
      if (statusEl) {
        statusEl.textContent = ok
          ? "Copied! Send this link to Riya — her phone will open with all your custom edits:"
          : "Link ready below! Select & copy to share with Riya:";
      }
      if (outputEl) {
        outputEl.focus();
        outputEl.select();
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => onCopied(true)).catch(() => {
        onCopied(false);
      });
    } else {
      try {
        outputEl.select();
        const ok = document.execCommand("copy");
        onCopied(ok);
      } catch (_) {
        onCopied(false);
      }
    }
  }

  // Confetti Engine
  // Shared Confetti & Fireworks Canvas Engine
  let confettiParticles = [];
  let fireworkSparks = [];
  let pendingBursts = 0;
  let canvasAnimId = null;

  function ensureCanvasLoop() {
    if (canvasAnimId) return;
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      confettiParticles = confettiParticles.filter((p) => p.y < canvas.height + 40 && p.opacity > 0.05);
      for (const p of confettiParticles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.rot += p.vRot;
        if (p.y > canvas.height * 0.8) p.opacity -= 0.025;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      fireworkSparks = fireworkSparks.filter((s) => s.alpha > 0.04);
      for (const s of fireworkSparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.045;
        s.vx *= 0.985;
        s.alpha -= 0.015;
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (confettiParticles.length > 0 || fireworkSparks.length > 0 || pendingBursts > 0) {
        canvasAnimId = requestAnimationFrame(tick);
      } else {
        canvasAnimId = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    canvasAnimId = requestAnimationFrame(tick);
  }

  function launchConfetti(count = 130) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f2b749", "#d93870", "#ffe29a", "#f57aa4", "#ffffff", "#ff8fab"];
    for (let i = 0; i < count; i++) {
      confettiParticles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * (canvas.height * 0.35),
        w: 7 + Math.random() * 7,
        h: 5 + Math.random() * 6,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2.5 + Math.random() * 4.5,
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 9,
        color: colors[Math.floor(Math.random() * colors.length)],
        opacity: 1
      });
    }
    ensureCanvasLoop();
  }

  function launchConfettiAt(x, y, count = 28) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f2b749", "#d93870", "#ffe29a", "#f57aa4", "#ffffff", "#ff8fab"];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5.5;
      confettiParticles.push({
        x,
        y,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        color: colors[Math.floor(Math.random() * colors.length)],
        opacity: 1
      });
    }
    ensureCanvasLoop();
  }

  function launchFireworks(bursts = 6) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette = ["#ffd166", "#f2b749", "#ff5d8f", "#ff8fab", "#ffffff", "#c77dff"];
    pendingBursts += bursts;

    function spawnBurst() {
      pendingBursts = Math.max(0, pendingBursts - 1);
      const cx = canvas.width * (0.18 + Math.random() * 0.64);
      const cy = canvas.height * (0.15 + Math.random() * 0.35);
      const color = palette[Math.floor(Math.random() * palette.length)];
      const count = 48;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
        const speed = 2.2 + Math.random() * 5.0;
        fireworkSparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.2 + Math.random() * 2.5,
          color,
          alpha: 1
        });
      }
    }

    ensureCanvasLoop();
    for (let b = 0; b < bursts; b++) {
      setTimeout(spawnBurst, b * 360);
    }
  }

  window.launchConfetti = launchConfetti;
  window.launchFireworks = launchFireworks;

  // Gentle Synthesized Happy Birthday Music Box
  let audioCtx = null;
  let musicPlaying = false;
  let musicTimer = null;

  const MELODY = [
    [261.63, 0.32], [261.63, 0.18], [293.66, 0.5], [261.63, 0.5], [349.23, 0.5], [329.63, 0.95],
    [261.63, 0.32], [261.63, 0.18], [293.66, 0.5], [261.63, 0.5], [392.00, 0.5], [349.23, 0.95],
    [261.63, 0.32], [261.63, 0.18], [523.25, 0.5], [440.00, 0.5], [349.23, 0.5], [329.63, 0.5], [293.66, 0.85],
    [466.16, 0.32], [466.16, 0.18], [440.00, 0.5], [349.23, 0.5], [392.00, 0.5], [349.23, 1.05]
  ];

  function playNote(freq, dur) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, audioCtx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur + 0.04);
  }

  function updateMusicBtnUI(btn, isPlaying) {
    if (btn) {
      if (isPlaying) {
        btn.classList.add("playing");
        btn.innerHTML = "⏸ <span>Pause Tune</span>";
      } else {
        btn.classList.remove("playing");
        btn.innerHTML = "🎵 <span>Play Tune</span>";
      }
    }
    const vinylDisc = document.getElementById("vinyl-disc");
    const tonearm = document.getElementById("vinyl-tonearm");
    const vinylBtn = document.getElementById("vinyl-play-btn");
    if (vinylDisc) vinylDisc.classList.toggle("spinning", isPlaying);
    if (tonearm) tonearm.classList.toggle("engaged", isPlaying);
    if (vinylBtn) {
      vinylBtn.textContent = isPlaying ? "⏸ Pause Vinyl Tune" : "🎵 Play Vinyl Tune";
    }
  }

  function stopMusic(btn, userPaused = false) {
    musicPlaying = false;
    clearTimeout(musicTimer);
    musicTimer = null;
    updateMusicBtnUI(btn, false);
    if (userPaused) {
      try { sessionStorage.setItem(MUSIC_KEY, "0"); } catch (_) {}
    }
  }

  function startMusic(btn, fromUserGesture = false) {
    if (musicPlaying) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();

    const beginLoop = () => {
      if (musicPlaying) return;
      if (document.body.classList.contains("is-locked")) return;
      musicPlaying = true;
      updateMusicBtnUI(btn, true);
      try { sessionStorage.setItem(MUSIC_KEY, "1"); } catch (_) {}

      let idx = 0;
      function step() {
        if (!musicPlaying) return;
        const [freq, dur] = MELODY[idx % MELODY.length];
        playNote(freq, dur * 0.9);
        idx++;
        musicTimer = setTimeout(step, dur * 1000);
      }
      step();
    };

    if (audioCtx.state === "running") {
      beginLoop();
    } else {
      audioCtx.resume().then(() => {
        if (audioCtx.state === "running") {
          beginLoop();
        }
      }).catch(() => {});

      if (!fromUserGesture) {
        const resumeOnce = () => {
          if (sessionStorage.getItem(MUSIC_KEY) === "0") return;
          if (!audioCtx) return;
          audioCtx.resume().then(() => {
            if (audioCtx.state === "running") beginLoop();
          }).catch(() => {});
        };
        document.addEventListener("pointerdown", resumeOnce, { once: true });
        document.addEventListener("keydown", resumeOnce, { once: true });
      }
    }
  }

  function toggleMusic(btn) {
    if (musicPlaying) {
      stopMusic(btn, true);
    } else {
      startMusic(btn, true);
    }
  }

  // Apply personalized fields everywhere
  function applyPersonalization() {
    const cfg = getConfig();
    document.querySelectorAll("[data-bind='recipientName']").forEach((el) => {
      el.textContent = cfg.recipientName;
    });
    document.querySelectorAll("[data-bind='heroSubtitle']").forEach((el) => {
      el.textContent = cfg.heroSubtitle;
    });
    document.querySelectorAll("[data-bind='birthdayDate']").forEach((el) => {
      el.textContent = cfg.birthdayDate || "17 December";
    });
    document.querySelectorAll("[data-bind='ageOrEdition']").forEach((el) => {
      el.textContent = cfg.ageOrEdition;
    });
    document.querySelectorAll("[data-bind='senderName']").forEach((el) => {
      el.textContent = cfg.senderName;
    });
    document.querySelectorAll("[data-bind='letterTitle']").forEach((el) => {
      el.textContent = cfg.letterTitle;
    });

    const letterBody = document.getElementById("letter-paragraphs");
    if (letterBody && Array.isArray(cfg.letterParagraphs)) {
      letterBody.innerHTML = "";
      cfg.letterParagraphs.forEach((pText) => {
        const p = document.createElement("p");
        p.textContent = pText;
        letterBody.appendChild(p);
      });
    }
  }

  // Customize Modal Setup
  function setupCustomizeModal() {
    const openBtn = document.getElementById("open-customize");
    const modal = document.getElementById("customize-modal");
    const closeBtn = document.getElementById("close-customize");
    const form = document.getElementById("customize-form");
    const resetBtn = document.getElementById("reset-customize");
    const copyLinkBtn = document.getElementById("copy-share-link-btn");
    const shareBox = document.getElementById("share-link-box");
    const shareOutput = document.getElementById("share-link-output");
    const shareStatus = document.getElementById("share-link-status");
    if (!openBtn || !modal || !form) return;

    const saveFromForm = () => {
      const paragraphs = form.letterBody.value
        .split(/\n\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      saveCustomConfig({
        recipientName: form.recipientName.value.trim() || window.BIRTHDAY_CONFIG.recipientName,
        ageOrEdition: form.ageOrEdition.value.trim() || window.BIRTHDAY_CONFIG.ageOrEdition,
        heroSubtitle: form.heroSubtitle.value.trim() || window.BIRTHDAY_CONFIG.heroSubtitle,
        senderName: form.senderName.value.trim() || window.BIRTHDAY_CONFIG.senderName,
        letterTitle: form.letterTitle.value.trim() || window.BIRTHDAY_CONFIG.letterTitle,
        letterParagraphs: paragraphs.length ? paragraphs : window.BIRTHDAY_CONFIG.letterParagraphs
      });
      applyPersonalization();
    };

    const populate = () => {
      const cfg = getConfig();
      form.recipientName.value = cfg.recipientName || "";
      form.ageOrEdition.value = cfg.ageOrEdition || "";
      form.heroSubtitle.value = cfg.heroSubtitle || "";
      form.senderName.value = cfg.senderName || "";
      form.letterTitle.value = cfg.letterTitle || "";
      form.letterBody.value = (cfg.letterParagraphs || []).join("\n\n");
      if (shareBox) shareBox.classList.remove("visible");
    };

    openBtn.addEventListener("click", () => {
      populate();
      modal.classList.add("open");
    });

    const closeModal = () => modal.classList.remove("open");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      saveFromForm();
      closeModal();
      launchConfetti(80);
    });

    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        saveFromForm();
        const url = buildShareableUrl();
        copyShareLinkToClipboard(url, shareBox, shareOutput, shareStatus);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        localStorage.removeItem(STORAGE_KEY);
        applyPersonalization();
        populate();
      });
    }
  }

  // Passcode Lock Logic (Shared across all pages)
  function initPasscodeLock() {
    const curtain = document.getElementById("surprise-curtain");
    const pinDotsWrap = document.getElementById("pin-dots");
    const feedbackEl = document.getElementById("lock-feedback");
    const hintBtn = document.getElementById("show-hint-btn");
    const clearBtn = document.getElementById("key-clear");
    const backBtn = document.getElementById("key-back");
    const relockBtn = document.getElementById("relock-surprise-btn");
    const keyBtns = Array.from(document.querySelectorAll(".key-btn[data-key]"));

    if (!curtain || !pinDotsWrap) {
      document.body.classList.remove("is-locked");
      return;
    }

    const dots = Array.from(pinDotsWrap.querySelectorAll(".pin-dot"));
    let entered = "";
    let wrongCount = 0;
    let lockedBusy = false;

    const playfulHints = [
      "Oops! Almost — think of the most special day in December 🎂",
      "Close! Try your birthday date + month (DDMM) ✨",
      "Psst… it starts with 17 and ends with December's number (12) 😉",
      "Final clue: 1 - 7 - 1 - 2 🎉"
    ];

    function playKeyTone(freq) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended") audioCtx.resume();
        playNote(freq, 0.08);
      } catch (_) {}
    }

    function renderDots(stateClass) {
      dots.forEach((dot, i) => {
        dot.classList.remove("filled", "error", "success");
        if (i < entered.length) {
          dot.textContent = "✦";
          dot.classList.add("filled");
        } else {
          dot.textContent = "";
        }
        if (stateClass) dot.classList.add(stateClass);
      });
    }

    function showMessage(text, type) {
      if (!feedbackEl) return;
      feedbackEl.className = "lock-feedback" + (type ? " " + type : "");
      feedbackEl.textContent = text;
    }

    function unlockSite(withCelebration) {
      document.body.classList.remove("is-locked");
      curtain.classList.add("hidden");
      const musicBtn = document.getElementById("music-toggle");
      if (withCelebration) {
        launchConfetti(180);
        try { sessionStorage.setItem(MUSIC_KEY, "1"); } catch (_) {}
        setTimeout(() => startMusic(musicBtn, true), 520);
      } else if (sessionStorage.getItem(MUSIC_KEY) !== "0") {
        startMusic(musicBtn, false);
      }
    }

    function checkPin() {
      const expected = String((getConfig().passcode) || "1712");
      if (entered === expected) {
        lockedBusy = true;
        renderDots("success");
        showMessage("Unlocked! Happy Birthday, " + (getConfig().recipientName || "Riya") + "! 🎉", "success");
        playKeyTone(523.25);
        setTimeout(() => playKeyTone(659.25), 90);
        setTimeout(() => playKeyTone(783.99), 180);
        setTimeout(() => {
          sessionStorage.setItem(CURTAIN_KEY, "1");
          unlockSite(true);
          entered = "";
          lockedBusy = false;
          renderDots();
          showMessage("");
        }, 420);
      } else {
        lockedBusy = true;
        renderDots("error");
        pinDotsWrap.classList.remove("shake");
        void pinDotsWrap.offsetWidth;
        pinDotsWrap.classList.add("shake");
        playKeyTone(196);
        const msg = playfulHints[wrongCount % playfulHints.length];
        wrongCount++;
        showMessage(msg, "");
        setTimeout(() => {
          entered = "";
          lockedBusy = false;
          renderDots();
        }, 560);
      }
    }

    function pressDigit(digit) {
      if (lockedBusy || curtain.classList.contains("hidden")) return;
      if (entered.length >= 4) return;
      entered += digit;
      playKeyTone(392 + entered.length * 45);
      renderDots();
      if (entered.length === 4) {
        checkPin();
      }
    }

    if (sessionStorage.getItem(CURTAIN_KEY) === "1") {
      unlockSite(false);
    }

    keyBtns.forEach((btn) => {
      btn.addEventListener("click", () => pressDigit(btn.dataset.key));
    });

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (lockedBusy) return;
        entered = entered.slice(0, -1);
        renderDots();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (lockedBusy) return;
        entered = "";
        renderDots();
        showMessage("");
      });
    }

    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        const cfg = getConfig();
        showMessage(cfg.passcodeHint || "Psst! It's 17 December (1712) 🎂", "hint");
      });
    }

    if (relockBtn) {
      relockBtn.addEventListener("click", () => {
        sessionStorage.removeItem(CURTAIN_KEY);
        stopMusic(document.getElementById("music-toggle"), false);
        entered = "";
        wrongCount = 0;
        renderDots();
        showMessage("");
        document.body.classList.add("is-locked");
        curtain.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    document.addEventListener("keydown", (e) => {
      if (curtain.classList.contains("hidden")) return;
      if (/^[0-9]$/.test(e.key)) {
        pressDigit(e.key);
      } else if (e.key === "Backspace" && !lockedBusy) {
        entered = entered.slice(0, -1);
        renderDots();
      } else if (e.key === "Escape" && !lockedBusy) {
        entered = "";
        renderDots();
      }
    });
  }

  // Home Page Logic
  function initHomePage() {
    function updateCountdown() {
      const box = document.getElementById("birthday-countdown");
      if (!box) return;
      const cfg = getConfig();
      const month = Number(cfg.birthdayMonth) || 12;
      const day = Number(cfg.birthdayDay) || 17;
      const now = new Date();

      if (now.getMonth() + 1 === month && now.getDate() === day) {
        box.innerHTML = `<span style="color:var(--gold-soft);font-weight:600;">🎉 Today is ${escapeHtml(cfg.recipientName)}'s Birthday (${escapeHtml(cfg.birthdayDate || "17 December")})! 🎉</span>`;
        return;
      }

      let target = new Date(now.getFullYear(), month - 1, day, 0, 0, 0, 0);
      if (target <= now) {
        target = new Date(now.getFullYear() + 1, month - 1, day, 0, 0, 0, 0);
      }
      const diff = target - now;
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      const dEl = document.getElementById("cd-days");
      const hEl = document.getElementById("cd-hours");
      const mEl = document.getElementById("cd-mins");
      const sEl = document.getElementById("cd-secs");
      if (dEl) dEl.textContent = String(days).padStart(2, "0");
      if (hEl) hEl.textContent = String(hours).padStart(2, "0");
      if (mEl) mEl.textContent = String(mins).padStart(2, "0");
      if (sEl) sEl.textContent = String(secs).padStart(2, "0");
    }

    updateCountdown();
    if (document.getElementById("birthday-countdown")) {
      setInterval(updateCountdown, 1000);
    }

    const candles = Array.from(document.querySelectorAll(".candle"));
    const blowAllBtn = document.getElementById("blow-candles-btn");
    const relightBtn = document.getElementById("relight-candles-btn");
    const wishBanner = document.getElementById("wish-reveal-banner");
    const micBlowBtn = document.getElementById("mic-blow-btn");
    const micStatusWrap = document.getElementById("mic-status-wrap");
    const micStatusText = document.getElementById("mic-status-text");
    const micMeterFill = document.getElementById("mic-meter-fill");

    let micStream = null;
    let micAnalyser = null;
    let micRafId = null;
    let micListening = false;

    function stopMicBlow() {
      micListening = false;
      if (micRafId) {
        cancelAnimationFrame(micRafId);
        micRafId = null;
      }
      if (micStream) {
        micStream.getTracks().forEach((t) => t.stop());
        micStream = null;
      }
      if (micBlowBtn) micBlowBtn.textContent = "🎤 Blow Into Mic";
      if (micMeterFill) micMeterFill.style.width = "0%";
    }

    function checkAllBlown() {
      if (candles.length && candles.every((c) => c.classList.contains("blown"))) {
        if (wishBanner) wishBanner.classList.add("visible");
        launchConfetti(150);
        stopMicBlow();
        if (micStatusWrap) micStatusWrap.classList.remove("active");
      }
    }

    function blowSequentially() {
      candles.forEach((c, idx) => {
        setTimeout(() => {
          c.classList.add("blown");
          if (idx === candles.length - 1) checkAllBlown();
        }, idx * 140);
      });
    }

    candles.forEach((candle) => {
      candle.addEventListener("click", () => {
        candle.classList.add("blown");
        checkAllBlown();
      });
    });

    if (blowAllBtn) {
      blowAllBtn.addEventListener("click", blowSequentially);
    }

    if (relightBtn) {
      relightBtn.addEventListener("click", () => {
        candles.forEach((c) => c.classList.remove("blown"));
        if (wishBanner) wishBanner.classList.remove("visible");
      });
    }

    if (micBlowBtn) {
      micBlowBtn.addEventListener("click", async () => {
        if (micListening) {
          stopMicBlow();
          if (micStatusWrap) micStatusWrap.classList.remove("active");
          return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          if (micStatusWrap) micStatusWrap.classList.add("active");
          if (micStatusText) micStatusText.textContent = "Microphone unavailable in this browser — tap 'Tap to Blow Candles'!";
          return;
        }
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const AC = window.AudioContext || window.webkitAudioContext;
          const localCtx = audioCtx || new AC();
          if (!audioCtx) audioCtx = localCtx;
          if (localCtx.state === "suspended") await localCtx.resume();

          const source = localCtx.createMediaStreamSource(micStream);
          micAnalyser = localCtx.createAnalyser();
          micAnalyser.fftSize = 512;
          source.connect(micAnalyser);

          const dataArr = new Uint8Array(micAnalyser.frequencyBinCount);
          let blowFrames = 0;
          micListening = true;
          micBlowBtn.textContent = "🛑 Stop Mic";
          if (micStatusWrap) micStatusWrap.classList.add("active");
          if (micStatusText) micStatusText.textContent = "Listening… blow gently toward your mic!";

          const monitor = () => {
            if (!micListening) return;
            micAnalyser.getByteFrequencyData(dataArr);
            let sum = 0;
            const bins = Math.min(40, dataArr.length);
            for (let i = 0; i < bins; i++) sum += dataArr[i];
            const avg = sum / bins;
            const pct = Math.min(100, Math.round((avg / 95) * 100));
            if (micMeterFill) micMeterFill.style.width = pct + "%";

            if (avg > 44) {
              blowFrames++;
              if (blowFrames >= 8) {
                if (micStatusText) micStatusText.textContent = "Whoosh! Candles blown out! ✨";
                blowSequentially();
                return;
              }
            } else {
              blowFrames = Math.max(0, blowFrames - 1);
            }
            micRafId = requestAnimationFrame(monitor);
          };
          micRafId = requestAnimationFrame(monitor);
        } catch (_) {
          if (micStatusWrap) micStatusWrap.classList.add("active");
          if (micStatusText) micStatusText.textContent = "Mic permission denied — tap 'Tap to Blow Candles' instead!";
        }
      });
    }

    initVinylAndPhotoFan();
    initBalloonSky();
  }

  // Spinning Vinyl & Draggable 3D Fanned Photo Deck
  function initVinylAndPhotoFan() {
    const stage = document.getElementById("photo-fan-stage");
    if (!stage) return;

    const cfg = getConfig();
    const photos = cfg.photos || [];
    if (!photos.length) return;

    const vinylDisc = document.getElementById("vinyl-disc");
    const vinylLabelImg = document.getElementById("vinyl-label-img");
    const vinylTitle = document.getElementById("vinyl-track-title");
    const vinylSub = document.getElementById("vinyl-track-sub");
    const vinylPlayBtn = document.getElementById("vinyl-play-btn");
    const prevBtn = document.getElementById("fan-prev-btn");
    const nextBtn = document.getElementById("fan-next-btn");
    const counterEl = document.getElementById("fan-counter");

    let activeIdx = 0;
    let dragStartX = null;
    let dragDeltaX = 0;

    stage.innerHTML = "";
    const cardEls = photos.map((photo, idx) => {
      const card = document.createElement("div");
      card.className = "fan-print";
      card.innerHTML = `
        <img src="${photo.src}" alt="${escapeHtml(photo.title)}" style="object-position: ${photo.objectPosition || "50% 25%"};" />
        <span>${escapeHtml(photo.title)}</span>
      `;
      card.addEventListener("click", () => {
        if (Math.abs(dragDeltaX) > 12) return;
        if (idx !== activeIdx) {
          activeIdx = idx;
          layoutFan(0);
        }
      });
      stage.appendChild(card);
      return card;
    });

    function layoutFan(liveOffsetX = 0) {
      const total = cardEls.length;
      cardEls.forEach((card, i) => {
        let diff = i - activeIdx;
        if (diff > total / 2) diff -= total;
        if (diff < -total / 2) diff += total;

        const absDiff = Math.abs(diff);
        const tx = diff * 54 + (diff === 0 ? liveOffsetX : 0);
        const tz = -absDiff * 55;
        const rotZ = diff * 8 + (diff === 0 ? liveOffsetX * 0.04 : 0);
        const rotY = -diff * 12;
        const scale = diff === 0 ? 1 : Math.max(0.8, 1 - absDiff * 0.08);
        const zIndex = total - absDiff;
        const opacity = absDiff > 2 ? 0 : 1 - absDiff * 0.14;

        card.style.transition = liveOffsetX !== 0 && diff === 0 ? "none" : "";
        card.style.zIndex = String(zIndex);
        card.style.opacity = String(opacity);
        card.style.filter = diff === 0 ? "brightness(1)" : "brightness(0.86)";
        card.style.transform = `translateX(calc(-50% + ${tx}px)) translateZ(${tz}px) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`;
      });

      const current = photos[activeIdx];
      if (vinylLabelImg && current) vinylLabelImg.src = current.src;
      if (vinylTitle && current) vinylTitle.textContent = current.title;
      if (vinylSub && current) vinylSub.textContent = `${cfg.recipientName || "Riya"}'s Birthday Edition · ${current.dateTag || "17 Dec"}`;
      if (counterEl) counterEl.textContent = `${activeIdx + 1} / ${total}`;
    }

    const goNext = () => {
      activeIdx = (activeIdx + 1) % photos.length;
      layoutFan(0);
    };
    const goPrev = () => {
      activeIdx = (activeIdx - 1 + photos.length) % photos.length;
      layoutFan(0);
    };

    if (prevBtn) prevBtn.addEventListener("click", goPrev);
    if (nextBtn) nextBtn.addEventListener("click", goNext);

    stage.addEventListener("pointerdown", (e) => {
      dragStartX = e.clientX;
      dragDeltaX = 0;
    });

    window.addEventListener("pointermove", (e) => {
      if (dragStartX === null) return;
      dragDeltaX = e.clientX - dragStartX;
      layoutFan(Math.max(-130, Math.min(130, dragDeltaX)));
    });

    window.addEventListener("pointerup", () => {
      if (dragStartX === null) return;
      if (dragDeltaX < -42) {
        goNext();
      } else if (dragDeltaX > 42) {
        goPrev();
      } else {
        layoutFan(0);
      }
      dragStartX = null;
      setTimeout(() => { dragDeltaX = 0; }, 50);
    });

    const toggleFromVinyl = () => toggleMusic(document.getElementById("music-toggle"));
    if (vinylDisc) {
      vinylDisc.addEventListener("click", toggleFromVinyl);
      vinylDisc.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleFromVinyl();
        }
      });
    }
    if (vinylPlayBtn) vinylPlayBtn.addEventListener("click", toggleFromVinyl);

    updateMusicBtnUI(document.getElementById("music-toggle"), musicPlaying);
    layoutFan(0);
  }

  // Balloon Pop Compliments Sky
  function initBalloonSky() {
    const sky = document.getElementById("balloon-sky");
    if (!sky) return;

    const scoreEl = document.getElementById("balloon-score");
    const releaseBtn = document.getElementById("release-balloons-btn");
    const labelEl = document.getElementById("balloon-compliment-label");
    const textEl = document.getElementById("balloon-compliment-text");

    const compliments = getConfig().balloonCompliments || [
      "Happy Birthday, Riya! You shine brighter every year ✨"
    ];
    const colors = ["rose", "gold", "pearl"];
    const lanes = [8, 20, 32, 44, 56, 68, 80];
    const MAX_BALLOONS = 11;
    let poppedCount = 0;
    let msgIdx = 0;
    let laneIdx = 0;

    function playPopSound() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended") audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(140, audioCtx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
      } catch (_) {}
    }

    function spawnBalloon(staggerSec = 0, oneShot = false) {
      if (sky.querySelectorAll(".balloon").length >= MAX_BALLOONS) return;
      const recipient = getConfig().recipientName || "Riya";
      const b = document.createElement("button");
      b.type = "button";
      const theme = colors[Math.floor(Math.random() * colors.length)];
      b.className = `balloon ${theme}` + (oneShot ? " once" : "");
      b.setAttribute("aria-label", `Pop birthday balloon for ${recipient}`);

      const baseLeft = lanes[laneIdx % lanes.length];
      laneIdx++;
      const jitter = (Math.random() - 0.5) * 6;
      b.style.left = `${Math.max(4, Math.min(84, baseLeft + jitter))}%`;
      b.style.setProperty("--dur", `${9 + Math.random() * 3.5}s`);
      b.style.setProperty("--sway", `${(Math.random() - 0.5) * 28}px`);
      b.style.animationDelay = `${staggerSec}s`;

      b.innerHTML = `
        <span class="balloon-sparkle" aria-hidden="true">✦</span>
        <span class="balloon-msg">Happy<br>Birthday<br><em data-bind="recipientName">${escapeHtml(recipient)}</em></span>
      `;

      if (oneShot) {
        b.addEventListener("animationend", (e) => {
          if (e.target === b) b.remove();
        });
      }

      b.addEventListener("click", () => {
        const rect = b.getBoundingClientRect();
        launchConfettiAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 26);
        playPopSound();
        b.remove();

        poppedCount++;
        if (scoreEl) scoreEl.textContent = `🎈 Popped: ${poppedCount}`;
        const compliment = compliments[msgIdx % compliments.length];
        msgIdx++;
        if (labelEl) labelEl.textContent = `Compliment #${poppedCount} for ${getConfig().recipientName || "Riya"}`;
        if (textEl) textEl.textContent = compliment;

        if (!oneShot) {
          setTimeout(() => spawnBalloon(0, false), 1100);
        }
      });

      sky.appendChild(b);
    }

    for (let i = 0; i < 7; i++) {
      spawnBalloon(-i * 1.4, false);
    }

    if (releaseBtn) {
      releaseBtn.addEventListener("click", () => {
        for (let i = 0; i < 4; i++) {
          spawnBalloon(i * 0.28, true);
        }
      });
    }
  }

  // Gallery Page Logic
  function initGalleryPage() {
    const grid = document.getElementById("polaroid-grid");
    if (!grid) return;
    const photos = getConfig().photos || [];
    const filterBtns = Array.from(document.querySelectorAll(".filter-pill"));
    const slideshowBtn = document.getElementById("slideshow-btn");

    const lightbox = document.getElementById("lightbox-modal");
    const lbImg = document.getElementById("lb-img");
    const lbTitle = document.getElementById("lb-title");
    const lbCaption = document.getElementById("lb-caption");
    const lbTag = document.getElementById("lb-tag");
    const lbClose = document.getElementById("lb-close");
    const lbPrev = document.getElementById("lb-prev");
    const lbNext = document.getElementById("lb-next");

    let currentFilter = "all";
    let filteredPhotos = photos;
    let activeIdx = 0;
    let slideshowTimer = null;

    function renderGrid() {
      filteredPhotos = currentFilter === "all"
        ? photos
        : photos.filter((p) => p.category === currentFilter);

      grid.innerHTML = "";
      filteredPhotos.forEach((photo, idx) => {
        const card = document.createElement("article");
        card.className = "polaroid-card";
        card.innerHTML = `
          <div class="polaroid-photo-wrap">
            <img src="${photo.src}" alt="${photo.title}" style="object-position: ${photo.objectPosition || '50% 25%'};" loading="lazy">
            <span class="photo-tag">${photo.dateTag}</span>
          </div>
          <div class="polaroid-caption">
            <h3>${photo.title}</h3>
            <p>${photo.caption}</p>
          </div>
        `;
        card.addEventListener("click", () => openLightbox(idx));
        grid.appendChild(card);
      });
    }

    function showSlide(idx) {
      if (!filteredPhotos.length) return;
      activeIdx = (idx + filteredPhotos.length) % filteredPhotos.length;
      const p = filteredPhotos[activeIdx];
      lbImg.src = p.src;
      lbImg.alt = p.title;
      lbTitle.textContent = p.title;
      lbCaption.textContent = p.caption;
      lbTag.textContent = p.dateTag;
    }

    function openLightbox(idx) {
      showSlide(idx);
      lightbox.classList.add("open");
    }

    function stopSlideshow() {
      if (slideshowTimer) {
        clearInterval(slideshowTimer);
        slideshowTimer = null;
      }
      if (slideshowBtn) slideshowBtn.textContent = "▶ Play Memory Slideshow";
    }

    function closeLightbox() {
      lightbox.classList.remove("open");
      stopSlideshow();
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = btn.dataset.filter || "all";
        renderGrid();
      });
    });

    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lbPrev) lbPrev.addEventListener("click", () => showSlide(activeIdx - 1));
    if (lbNext) lbNext.addEventListener("click", () => showSlide(activeIdx + 1));
    if (lightbox) {
      lightbox.addEventListener("click", (e) => {
        if (e.target === lightbox) closeLightbox();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (!lightbox || !lightbox.classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") showSlide(activeIdx - 1);
      if (e.key === "ArrowRight") showSlide(activeIdx + 1);
    });

    if (slideshowBtn) {
      slideshowBtn.addEventListener("click", () => {
        if (slideshowTimer) {
          stopSlideshow();
          return;
        }
        openLightbox(0);
        slideshowBtn.textContent = "⏸ Playing Slideshow...";
        slideshowTimer = setInterval(() => showSlide(activeIdx + 1), 3200);
      });
    }

    renderGrid();

    // Storybook Memory Timeline
    const timelineEl = document.getElementById("memory-timeline");
    if (timelineEl) {
      timelineEl.innerHTML = "";
      photos.forEach((photo, idx) => {
        const item = document.createElement("article");
        item.className = "timeline-item" + (idx % 2 === 1 ? " reverse" : "");
        item.innerHTML = `
          <div class="timeline-node" aria-hidden="true">${String(idx + 1).padStart(2, "0")}</div>
          <div class="timeline-photo-card" role="button" tabindex="0" aria-label="View ${escapeHtml(photo.title)}">
            <img src="${photo.src}" alt="${escapeHtml(photo.title)}" style="object-position: ${photo.objectPosition || "50% 25%"};" loading="lazy" />
          </div>
          <div class="timeline-story-card">
            <span class="timeline-chapter">${escapeHtml(photo.chapter || photo.dateTag)}</span>
            <h3>${escapeHtml(photo.title)}</h3>
            <p>${escapeHtml(photo.story || photo.caption)}</p>
            <div class="timeline-date-foot">✦ ${escapeHtml(photo.storyDate || photo.dateTag)}</div>
          </div>
        `;
        const photoCard = item.querySelector(".timeline-photo-card");
        const openFromTimeline = () => {
          filteredPhotos = photos;
          openLightbox(idx);
        };
        photoCard.addEventListener("click", openFromTimeline);
        photoCard.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openFromTimeline();
          }
        });
        timelineEl.appendChild(item);
      });
    }
  }

  // Memory Match Game Logic (10 cards from 5 photos)
  function initMemoryGamePage() {
    const grid = document.getElementById("memory-grid");
    if (!grid) return;

    const pairsEl = document.getElementById("game-pairs");
    const movesEl = document.getElementById("game-moves");
    const timerEl = document.getElementById("game-timer");
    const restartBtn = document.getElementById("game-restart-btn");
    const playAgainBtn = document.getElementById("play-again-btn");
    const moreFwBtn = document.getElementById("more-fireworks-btn");
    const winBanner = document.getElementById("secret-win-banner");
    const winBadge = document.getElementById("win-badge");
    const winTitle = document.getElementById("win-title");
    const winBody = document.getElementById("win-body");

    const cfg = getConfig();
    const photos = (cfg.photos || []).slice(0, 5);
    let flippedCards = [];
    let lockBoard = false;
    let matchedCount = 0;
    let moves = 0;
    let seconds = 0;
    let timerId = null;
    let started = false;

    function formatTime(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      return `${m}:${s}`;
    }

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function startTimerIfNeeded() {
      if (started) return;
      started = true;
      timerId = setInterval(() => {
        seconds++;
        if (timerEl) timerEl.textContent = formatTime(seconds);
      }, 1000);
    }

    function updateHud() {
      if (pairsEl) pairsEl.textContent = `${matchedCount} / ${photos.length}`;
      if (movesEl) movesEl.textContent = String(moves);
      if (timerEl) timerEl.textContent = formatTime(seconds);
    }

    function playGameTone(freq, dur = 0.1) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended") audioCtx.resume();
        playNote(freq, dur);
      } catch (_) {}
    }

    function handleWin() {
      stopTimer();
      const msg = cfg.gameSecretMessage || {};
      if (winBadge) winBadge.textContent = msg.badge || "✨ Secret Unlocked · 17 December ✨";
      if (winTitle) winTitle.textContent = msg.title || `You Matched Every Memory, ${cfg.recipientName || "Riya"}!`;
      if (winBody) winBody.textContent = msg.body || "Happy Birthday!";
      if (winBanner) winBanner.classList.add("visible");

      playGameTone(523.25, 0.2);
      setTimeout(() => playGameTone(659.25, 0.2), 120);
      setTimeout(() => playGameTone(783.99, 0.25), 240);
      setTimeout(() => playGameTone(1046.5, 0.45), 360);

      launchFireworks(7);
      setTimeout(() => launchConfetti(140), 500);
    }

    function setupBoard() {
      stopTimer();
      flippedCards = [];
      lockBoard = false;
      matchedCount = 0;
      moves = 0;
      seconds = 0;
      started = false;
      if (winBanner) winBanner.classList.remove("visible");
      updateHud();

      const deck = [...photos, ...photos].map((p, idx) => ({
        pairId: p.src,
        photo: p,
        uid: idx
      }));

      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }

      grid.innerHTML = "";
      deck.forEach((item) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "memory-card";
        btn.dataset.pair = item.pairId;
        btn.setAttribute("aria-label", "Memory card");
        btn.innerHTML = `
          <div class="memory-card-inner">
            <div class="memory-face memory-front">
              <span class="crest">✦</span>
              <small>${escapeHtml(cfg.recipientName || "Riya")}</small>
            </div>
            <div class="memory-face memory-back">
              <img src="${item.photo.src}" alt="${escapeHtml(item.photo.title)}" style="object-position: ${item.photo.objectPosition || "50% 25%"};" />
            </div>
          </div>
        `;

        btn.addEventListener("click", () => {
          if (lockBoard || btn.classList.contains("flipped") || btn.classList.contains("matched")) return;
          startTimerIfNeeded();
          btn.classList.add("flipped");
          playGameTone(440, 0.08);
          flippedCards.push(btn);

          if (flippedCards.length === 2) {
            moves++;
            updateHud();
            const [first, second] = flippedCards;
            if (first.dataset.pair === second.dataset.pair) {
              first.classList.add("matched");
              second.classList.add("matched");
              flippedCards = [];
              matchedCount++;
              updateHud();
              playGameTone(659.25, 0.14);
              if (matchedCount === photos.length) {
                setTimeout(handleWin, 320);
              }
            } else {
              lockBoard = true;
              setTimeout(() => {
                first.classList.remove("flipped");
                second.classList.remove("flipped");
                flippedCards = [];
                lockBoard = false;
              }, 780);
            }
          }
        });

        grid.appendChild(btn);
      });
    }

    if (restartBtn) restartBtn.addEventListener("click", setupBoard);
    if (playAgainBtn) playAgainBtn.addEventListener("click", setupBoard);
    if (moreFwBtn) moreFwBtn.addEventListener("click", () => launchFireworks(6));

    setupBoard();
  }

  // Wishes & Letter Page Logic
  function initWishesPage() {
    const sealBtn = document.getElementById("wax-seal-btn");
    const letterContent = document.getElementById("letter-content");
    const sealPrompt = document.getElementById("seal-prompt");

    if (sealBtn && letterContent) {
      sealBtn.addEventListener("click", () => {
        const isOpen = letterContent.classList.toggle("open");
        if (sealPrompt) {
          sealPrompt.textContent = isOpen ? "Sealed with love — tap to fold back" : "Tap the wax seal to open your birthday letter";
        }
        if (isOpen) launchConfetti(90);
      });
    }

    const wishesGrid = document.getElementById("wishes-grid");
    const wishForm = document.getElementById("add-wish-form");

    function renderWishes() {
      if (!wishesGrid) return;
      const list = getWishes();
      wishesGrid.innerHTML = "";
      list.forEach((w) => {
        const card = document.createElement("article");
        card.className = "wish-card";
        card.innerHTML = `
          <div>
            <span class="wish-tag">${escapeHtml(w.tag || "Birthday Wish")}</span>
            <p style="margin-top: 14px;">“${escapeHtml(w.message)}”</p>
          </div>
          <div class="wish-author">— ${escapeHtml(w.author || "Someone who cares")}</div>
        `;
        wishesGrid.appendChild(card);
      });
    }

    if (wishForm) {
      wishForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const author = wishForm.wishAuthor.value.trim();
        const tag = wishForm.wishTag.value.trim();
        const message = wishForm.wishMessage.value.trim();
        if (!message) return;

        addCustomWish({
          author: author || "A Warm Friend",
          tag: tag || "Birthday Wish",
          message
        });
        wishForm.reset();
        renderWishes();
        launchConfetti(80);
      });
    }

    renderWishes();

    const wishesShareBtn = document.getElementById("wishes-share-btn");
    const wishesShareBox = document.getElementById("wishes-share-box");
    const wishesShareOutput = document.getElementById("wishes-share-output");
    const wishesShareStatus = document.getElementById("wishes-share-status");
    if (wishesShareBtn) {
      wishesShareBtn.addEventListener("click", () => {
        const url = buildShareableUrl();
        copyShareLinkToClipboard(url, wishesShareBox, wishesShareOutput, wishesShareStatus);
      });
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyIncomingShareFromUrl();
    applyPersonalization();
    setupCustomizeModal();

    const musicBtn = document.getElementById("music-toggle");
    if (musicBtn) {
      musicBtn.addEventListener("click", () => toggleMusic(musicBtn));
    }

    const celebrateBtn = document.getElementById("celebrate-confetti-btn");
    if (celebrateBtn) {
      celebrateBtn.addEventListener("click", () => launchConfetti(140));
    }

    initPasscodeLock();
    initHomePage();
    initGalleryPage();
    initMemoryGamePage();
    initWishesPage();
  });
})();
