/* Course Study Site — Unified Editorial Sheet + Retina HiDPI Interactive Runtime */
(function () {
  const PROGRESS_PREFIX = "course_site_progress::";
  const VISITED_PREFIX = "course_site_visited::";
  const courseSlug = document.body.dataset.courseSlug || "course";
  const chapterId = document.body.dataset.chapterId || "";

  function loadJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore private-mode storage errors */
    }
  }

  function parseConfig(container, fallback) {
    const el = container.querySelector("script.sim-config");
    if (!el) return fallback;
    try {
      return Object.assign({}, fallback, JSON.parse(el.textContent));
    } catch {
      return fallback;
    }
  }

  /* 1. Topic Tabs + Dedicated Checkpoint Tab + Floating Pill Dock + Arrow Keys */
  function initTopicTabs() {
    const tabbar = document.getElementById("topic-tabbar");
    const panes = Array.from(document.querySelectorAll(".topic-section, .checkpoint"));
    if (!tabbar || !panes.length) return;

    const visitedKey = VISITED_PREFIX + courseSlug + "::" + chapterId;
    const visited = loadJson(visitedKey);
    const prevBtn = document.getElementById("pane-prev");
    const nextBtn = document.getElementById("pane-next");
    const dockDotsHost = document.getElementById("dock-dots");

    const buttons = panes.map((pane, idx) => {
      const isCheckpoint = pane.classList.contains("checkpoint");
      const h2 = pane.querySelector("h2");
      const rawTitle = pane.dataset.tabLabel || (h2 ? h2.textContent.trim() : "Topic " + (idx + 1));
      const shortLabel = isCheckpoint
        ? (pane.dataset.tabLabel || "Checkpoint")
        : rawTitle.length > 30
        ? rawTitle.slice(0, 28) + "…"
        : rawTitle;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "topic-tab" + (isCheckpoint ? " is-checkpoint" : "");
      btn.dataset.paneIndex = String(idx);

      const check = document.createElement("span");
      check.className = "tab-check";
      check.textContent = isCheckpoint ? "★" : String(idx + 1);

      const label = document.createElement("span");
      label.textContent = shortLabel;

      btn.appendChild(check);
      btn.appendChild(label);
      tabbar.appendChild(btn);
      return { btn, check, isCheckpoint, label: shortLabel, id: pane.id || "pane-" + idx };
    });

    // Build clickable dots + counter in Floating Bottom Pill Dock
    const dotEls = [];
    let dockCounter = null;
    if (dockDotsHost) {
      dockDotsHost.innerHTML = "";
      buttons.forEach((item, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "dock-dot";
        dot.title = item.label;
        dot.setAttribute("aria-label", "Go to " + item.label);
        dot.addEventListener("click", () => showPane(idx, true));
        dockDotsHost.appendChild(dot);
        dotEls.push(dot);
      });
      dockCounter = document.createElement("span");
      dockCounter.style.marginLeft = "0.25rem";
      dockDotsHost.appendChild(dockCounter);
    }

    let activeIdx = 0;
    const hashId = window.location.hash ? window.location.hash.slice(1) : "";
    if (hashId) {
      const found = panes.findIndex((p) => p.id === hashId);
      if (found >= 0) activeIdx = found;
    }

    function syncVisitedBadges() {
      buttons.forEach((item, idx) => {
        const isDone = Boolean(visited[item.id]);
        item.btn.classList.toggle("is-visited", isDone);
        item.check.textContent = isDone ? "✓" : item.isCheckpoint ? "★" : String(idx + 1);
        if (dotEls[idx]) dotEls[idx].classList.toggle("is-visited", isDone);
      });
    }

    function showPane(idx, scrollTop) {
      activeIdx = Math.max(0, Math.min(panes.length - 1, idx));
      visited[buttons[activeIdx].id] = true;
      saveJson(visitedKey, visited);
      syncVisitedBadges();

      panes.forEach((pane, i) => {
        pane.hidden = i !== activeIdx;
      });
      buttons.forEach((item, i) => {
        const on = i === activeIdx;
        item.btn.classList.toggle("is-active", on);
        item.btn.setAttribute("aria-selected", String(on));
        if (dotEls[i]) dotEls[i].classList.toggle("is-active", on);
        if (on) item.btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      });

      if (dockCounter) {
        dockCounter.textContent = activeIdx + 1 + " / " + panes.length;
      }

      if (prevBtn) {
        prevBtn.disabled = activeIdx === 0;
        prevBtn.textContent = activeIdx > 0 ? "← " + buttons[activeIdx - 1].label : "← Previous";
      }
      if (nextBtn) {
        nextBtn.disabled = activeIdx === panes.length - 1;
        nextBtn.textContent =
          activeIdx < panes.length - 1 ? buttons[activeIdx + 1].label + " →" : "Done";
      }

      window.dispatchEvent(new Event("resize"));
      if (scrollTop) window.scrollTo({ top: 0, behavior: "smooth" });
    }

    buttons.forEach((item, idx) => item.btn.addEventListener("click", () => showPane(idx, true)));
    if (prevBtn) prevBtn.addEventListener("click", () => showPane(activeIdx - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => showPane(activeIdx + 1, true));

    document.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "textarea" || tag === "input" || tag === "select" || (e.target && e.target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowLeft" && activeIdx > 0) {
        e.preventDefault();
        showPane(activeIdx - 1, true);
      } else if (e.key === "ArrowRight" && activeIdx < panes.length - 1) {
        e.preventDefault();
        showPane(activeIdx + 1, true);
      }
    });

    showPane(activeIdx, false);
  }

  /* 2. Code Block 1-Click Copy Chrome */
  function initCodeCopyButtons() {
    document.querySelectorAll(".code-block").forEach((block) => {
      const head = block.querySelector(".code-block-head");
      const code = block.querySelector("pre code") || block.querySelector("pre");
      if (!head || !code || head.querySelector(".code-copy-btn")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy-btn";
      btn.textContent = "Copy";
      btn.addEventListener("click", () => {
        const text = code.textContent || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
        btn.textContent = "Copied!";
        setTimeout(() => {
          btn.textContent = "Copy";
        }, 1200);
      });
      head.appendChild(btn);
    });
  }

  /* 3. Block B Step-State Tabs (Strictly for step states of ONE diagram) */
  function initFigureTabs() {
    document.querySelectorAll("[data-fig-tabs]").forEach((figure) => {
      const buttons = figure.querySelectorAll(".fig-pill[data-target]");
      const panels = figure.querySelectorAll("[data-fig-panel]");
      if (!buttons.length) return;

      const activate = (targetId) => {
        buttons.forEach((b) => {
          const on = b.dataset.target === targetId;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", String(on));
        });
        panels.forEach((panel) => {
          const match = panel.dataset.figPanel === targetId;
          if (panel.tagName.toLowerCase() === "g") panel.style.display = match ? "" : "none";
          else panel.hidden = !match;
        });
      };

      buttons.forEach((btn) => btn.addEventListener("click", () => activate(btn.dataset.target)));
      const initial = figure.querySelector(".fig-pill.is-active") || buttons[0];
      if (initial) activate(initial.dataset.target);
    });
  }

  /* 4. Pattern B: Real Editable Live HTML/CSS/JS Sandbox */
  function initLiveSandboxes() {
    document.querySelectorAll("[data-live-sandbox]").forEach((box) => {
      const tpl = box.querySelector("template.sandbox-src");
      const editor = box.querySelector("textarea.live-sandbox-editor");
      const frame = box.querySelector("iframe.live-sandbox-frame");
      const resetBtn = box.querySelector(".sandbox-reset-btn");
      if (!tpl || !editor || !frame) return;

      const initialCode = tpl.innerHTML.trim();
      frame.setAttribute("sandbox", "allow-scripts");
      const render = () => {
        frame.srcdoc = editor.value;
      };
      editor.value = initialCode;
      render();
      editor.addEventListener("input", render);
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          editor.value = initialCode;
          render();
        });
      }
    });
  }

  /* 5. Pattern C: 5 Retina HiDPI Continuous Canvas Simulations (Smoked Stone Semantic Palette) */
  const PAL = {
    canvas: "#131210",
    card: "#24211d",
    slotEmpty: "#171512",
    border: "rgba(242, 237, 228, 0.18)",
    ink: "#f3eee4",
    muted: "#b5ada0",
    amber: "#e6a952",
    terracotta: "#d97242",
    cobalt: "#8ab4d8",
    sage: "#82c49c",
    coral: "#e57c6b"
  };

  function isVisible(el) {
    return el.offsetParent !== null;
  }

  function fitRetinaCanvas(canvas, ctx, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(540, Math.floor(rect.width || 760));
    canvas.style.height = cssHeight + "px";
    if (canvas.width !== w * dpr || canvas.height !== cssHeight * dpr) {
      canvas.width = w * dpr;
      canvas.height = cssHeight * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h: cssHeight };
  }

  function drawRoundBox(ctx, x, y, w, h, r, fill, stroke, lineW) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW || 1.6;
      ctx.stroke();
    }
  }

  function drawFittedText(ctx, text, x, y, maxWidth) {
    const str = String(text);
    if (maxWidth <= 0) return;
    if (ctx.measureText(str).width <= maxWidth) {
      ctx.fillText(str, x, y);
      return;
    }
    let trimmed = str;
    while (trimmed.length > 1 && ctx.measureText(trimmed + "…").width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    if (ctx.measureText(trimmed + "…").width <= maxWidth) {
      ctx.fillText(trimmed + "…", x, y);
    }
  }

  function drawGlowDot(ctx, x, y, r, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 9;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function mountPacketQueueSim(box) {
    const cfg = parseConfig(box, {
      clientLabel: "Clients",
      middleLabel: "Router Buffer",
      serverLabel: "Server",
      bufferSize: 8,
      defaultIn: 3,
      defaultOut: 4,
      defaultLoss: 0
    });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Incoming Rate</span><span class="v-in"></span></div><input class="sl-in" type="range" min="1" max="10" value="' + cfg.defaultIn + '"></label>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Processing Speed</span><span class="v-out"></span></div><input class="sl-out" type="range" min="1" max="10" value="' + cfg.defaultOut + '"></label>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Link Loss %</span><span class="v-loss"></span></div><input class="sl-loss" type="range" min="0" max="40" step="5" value="' + cfg.defaultLoss + '"></label>' +
      "</div>" +
      '<canvas class="sim-canvas"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Buffer Occupancy</div><div class="sim-stat-val st-q">0 / ' + cfg.bufferSize + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Delivered</div><div class="sim-stat-val st-ok" style="color:var(--sage)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Dropped</div><div class="sim-stat-val st-drop" style="color:var(--coral)">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slIn = body.querySelector(".sl-in");
    const slOut = body.querySelector(".sl-out");
    const slLoss = body.querySelector(".sl-loss");
    const vIn = body.querySelector(".v-in");
    const vOut = body.querySelector(".v-out");
    const vLoss = body.querySelector(".v-loss");
    const stQ = body.querySelector(".st-q");
    const stOk = body.querySelector(".st-ok");
    const stDrop = body.querySelector(".st-drop");

    const maxQ = Math.max(4, Math.min(14, Number(cfg.bufferSize) || 8));
    let incoming = [], outgoing = [], dropped = [];
    let qCount = 0, okCount = 0, dropCount = 0, sAcc = 0, pAcc = 0;
    let last = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitRetinaCanvas(canvas, ctx, 190);
        const inR = Number(slIn.value), outR = Number(slOut.value), lossPct = Number(slLoss.value);
        vIn.textContent = inR + " pkt/s";
        vOut.textContent = outR + " pkt/s";
        vLoss.textContent = lossPct + "%";

        const cX = 76, mX = w * 0.5, sX = w - 76, midY = h * 0.54;
        sAcc += dt * inR;
        while (sAcc >= 1) {
          sAcc -= 1;
          incoming.push({ x: cX + 42, lostAt: Math.random() * 100 < lossPct ? cX + 80 + Math.random() * (mX - cX - 180) : null });
        }
        for (let i = incoming.length - 1; i >= 0; i--) {
          incoming[i].x += dt * 195;
          if (incoming[i].lostAt !== null && incoming[i].x >= incoming[i].lostAt) {
            dropCount += 1;
            dropped.push({ x: incoming[i].x, y: midY, vy: 50, a: 1, tag: "LOSS" });
            incoming.splice(i, 1);
          } else if (incoming[i].x >= mX - 78) {
            incoming.splice(i, 1);
            if (qCount < maxQ) qCount += 1;
            else {
              dropCount += 1;
              dropped.push({ x: mX - 70, y: midY, vy: 55, a: 1, tag: "FULL" });
            }
          }
        }
        if (qCount > 0) {
          pAcc += dt * outR;
          while (pAcc >= 1 && qCount > 0) {
            pAcc -= 1;
            qCount -= 1;
            outgoing.push({ x: mX + 78 });
          }
        } else pAcc = 0;

        for (let i = outgoing.length - 1; i >= 0; i--) {
          outgoing[i].x += dt * 210;
          if (outgoing[i].x >= sX - 42) {
            outgoing.splice(i, 1);
            okCount += 1;
          }
        }
        for (let i = dropped.length - 1; i >= 0; i--) {
          dropped[i].y += dt * dropped[i].vy;
          dropped[i].vy += dt * 140;
          dropped[i].a -= dt * 1.1;
          if (dropped[i].a <= 0) dropped.splice(i, 1);
        }

        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = PAL.border;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cX + 42, midY); ctx.lineTo(mX - 76, midY);
        ctx.moveTo(mX + 76, midY); ctx.lineTo(sX - 42, midY);
        ctx.stroke();
        ctx.setLineDash([]);

        drawRoundBox(ctx, cX - 42, midY - 26, 84, 52, 10, PAL.card, PAL.cobalt, 1.8);
        ctx.fillStyle = PAL.ink; ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center";
        drawFittedText(ctx, cfg.clientLabel, cX, midY + 4, 72);

        drawRoundBox(ctx, mX - 76, midY - 34, 152, 68, 12, PAL.card, qCount >= maxQ ? PAL.coral : PAL.amber, 1.8);
        ctx.fillStyle = PAL.muted; ctx.font = "700 11px ui-monospace, monospace";
        drawFittedText(ctx, cfg.middleLabel.toUpperCase(), mX, midY - 43, 170);

        const slotW = Math.min(13, Math.floor(122 / maxQ) - 2), gap = 3;
        const startX = mX - ((maxQ * slotW + (maxQ - 1) * gap) / 2);
        for (let i = 0; i < maxQ; i++) {
          drawRoundBox(ctx, startX + i * (slotW + gap), midY - 14, slotW, 28, 3, i < qCount ? (qCount >= maxQ ? PAL.coral : PAL.amber) : PAL.slotEmpty, PAL.border, 1);
        }

        drawRoundBox(ctx, sX - 42, midY - 26, 84, 52, 10, PAL.card, PAL.sage, 1.8);
        ctx.fillStyle = PAL.ink; ctx.font = "600 12px Inter, sans-serif";
        drawFittedText(ctx, cfg.serverLabel, sX, midY + 4, 72);

        incoming.forEach((p) => drawGlowDot(ctx, p.x, midY, 5.8, PAL.amber));
        outgoing.forEach((p) => drawGlowDot(ctx, p.x, midY, 5.8, PAL.sage));
        dropped.forEach((p) => {
          ctx.save(); ctx.globalAlpha = Math.max(0, p.a);
          drawGlowDot(ctx, p.x, p.y, 5.5, PAL.coral);
          ctx.fillStyle = PAL.coral; ctx.font = "700 10px ui-monospace, monospace";
          ctx.fillText(p.tag, p.x, p.y + 17);
          ctx.restore();
        });

        stQ.textContent = qCount + " / " + maxQ;
        stOk.textContent = String(okCount);
        stDrop.textContent = String(dropCount);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountCpuSchedulerSim(box) {
    const cfg = parseConfig(box, {
      defaultAlgo: "rr",
      defaultQuantum: 2,
      processes: [
        { name: "P1", burst: 6, color: PAL.amber },
        { name: "P2", burst: 3, color: PAL.cobalt },
        { name: "P3", burst: 4, color: PAL.sage },
        { name: "P4", burst: 2, color: PAL.coral }
      ]
    });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Policy</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active" data-algo="rr">Round Robin</button><button type="button" class="fig-pill" data-algo="fcfs">FCFS</button><button type="button" class="fig-pill" data-algo="sjf">SJF</button></div></div>' +
      '  <label class="sim-control"><div class="sim-control-row"><span>RR Time Quantum</span><span class="v-q"></span></div><input class="sl-q" type="range" min="1" max="6" value="' + cfg.defaultQuantum + '"></label>' +
      "</div>" +
      '<canvas class="sim-canvas"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Avg Wait Time</div><div class="sim-stat-val st-wait" style="color:var(--amber)">0.0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Avg Turnaround</div><div class="sim-stat-val st-turn" style="color:var(--cobalt)">0.0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Context Switches</div><div class="sim-stat-val st-sw">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slQ = body.querySelector(".sl-q");
    const vQ = body.querySelector(".v-q");
    const algoBtns = body.querySelectorAll("[data-algo]");
    let algo = cfg.defaultAlgo || "rr";
    let cursor = 0, last = performance.now();

    function buildSchedule() {
      const q = Number(slQ.value);
      vQ.textContent = q + " ticks";
      const procs = cfg.processes.map((p, i) => ({
        name: p.name, burst: Number(p.burst), rem: Number(p.burst),
        color: p.color || [PAL.amber, PAL.cobalt, PAL.sage, PAL.coral, "#74b8b0"][i % 5],
        finish: 0
      }));
      const slices = [];
      let t = 0;
      if (algo === "fcfs" || algo === "sjf") {
        const order = algo === "sjf" ? procs.slice().sort((a, b) => a.burst - b.burst) : procs;
        order.forEach((p) => { slices.push({ name: p.name, start: t, end: t + p.burst, color: p.color }); t += p.burst; p.finish = t; });
      } else {
        const queue = procs.slice();
        while (queue.length) {
          const p = queue.shift();
          const run = Math.min(q, p.rem);
          slices.push({ name: p.name, start: t, end: t + run, color: p.color });
          t += run; p.rem -= run;
          if (p.rem > 0) queue.push(p);
          else p.finish = t;
        }
      }
      const total = Math.max(1, t);
      const avgTurn = procs.reduce((s, p) => s + p.finish, 0) / procs.length;
      const avgWait = procs.reduce((s, p) => s + (p.finish - p.burst), 0) / procs.length;
      body.querySelector(".st-wait").textContent = avgWait.toFixed(1) + " ticks";
      body.querySelector(".st-turn").textContent = avgTurn.toFixed(1) + " ticks";
      body.querySelector(".st-sw").textContent = String(Math.max(0, slices.length - 1));
      return { slices, total };
    }

    let schedule = buildSchedule();
    algoBtns.forEach((b) => {
      b.addEventListener("click", () => {
        algo = b.dataset.algo;
        algoBtns.forEach((x) => x.classList.toggle("is-active", x === b));
        schedule = buildSchedule();
        cursor = 0;
      });
    });
    slQ.addEventListener("input", () => { schedule = buildSchedule(); cursor = 0; });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitRetinaCanvas(canvas, ctx, 175);
        cursor = (cursor + dt * 2.2) % (schedule.total + 1.5);
        const playhead = Math.min(cursor, schedule.total);

        ctx.clearRect(0, 0, w, h);
        const padX = 28, barY = 58, barH = 52, barW = w - padX * 2;
        ctx.fillStyle = PAL.muted; ctx.font = "700 11px ui-monospace, monospace"; ctx.textAlign = "left";
        ctx.fillText("LIVE CPU GANTT TIMELINE (" + algo.toUpperCase() + ")", padX, 34);

        schedule.slices.forEach((sl) => {
          const x = padX + (sl.start / schedule.total) * barW;
          const sw = ((sl.end - sl.start) / schedule.total) * barW;
          const active = playhead >= sl.start && playhead <= sl.end;
          const reached = playhead >= sl.start;
          ctx.globalAlpha = active ? 1 : reached ? 0.78 : 0.3;
          drawRoundBox(ctx, x, barY, Math.max(3, sw - 3), barH, 6, reached ? sl.color : PAL.card, null);
          ctx.globalAlpha = 1;
          ctx.fillStyle = reached ? "#131210" : PAL.muted;
          ctx.font = "700 12px ui-monospace, monospace"; ctx.textAlign = "center";
          if (ctx.measureText(sl.name).width <= sw - 8) {
            ctx.fillText(sl.name, x + sw / 2, barY + 31);
          } else if (sw >= 22) {
            drawFittedText(ctx, sl.name, x + sw / 2, barY + 31, sw - 6);
          }
          ctx.fillStyle = PAL.muted; ctx.font = "11px ui-monospace, monospace";
          ctx.fillText(String(sl.start), x, barY + barH + 20);
        });
        ctx.fillStyle = PAL.muted; ctx.textAlign = "center";
        ctx.fillText(String(schedule.total), padX + barW, barY + barH + 20);

        const px = padX + (playhead / schedule.total) * barW;
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, barY - 10); ctx.lineTo(px, barY + barH + 6); ctx.stroke();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountClientServerSim(box) {
    const cfg = parseConfig(box, { defaultLatency: 120, defaultCached: false, resourceLabel: "GET /index.html" });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Network Latency (RTT)</span><span class="v-lat"></span></div><input class="sl-lat" type="range" min="20" max="400" step="20" value="' + cfg.defaultLatency + '"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Browser / Edge Cache</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active" data-cache="miss">Cache Miss (Origin)</button><button type="button" class="fig-pill" data-cache="hit">Cache Hit (Local)</button></div></div>' +
      "</div>" +
      '<canvas class="sim-canvas"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Request</div><div class="sim-stat-val" style="font-size:0.88rem">' + cfg.resourceLabel + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Total Load Time</div><div class="sim-stat-val st-time" style="color:var(--amber)">0 ms</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Origin Hits</div><div class="sim-stat-val st-orig" style="color:var(--sage)">1</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slLat = body.querySelector(".sl-lat");
    const vLat = body.querySelector(".v-lat");
    const cacheBtns = body.querySelectorAll("[data-cache]");
    let cacheHit = Boolean(cfg.defaultCached);
    let phase = 0, last = performance.now();

    cacheBtns.forEach((b) => {
      b.addEventListener("click", () => {
        cacheHit = b.dataset.cache === "hit";
        cacheBtns.forEach((x) => x.classList.toggle("is-active", x === b));
        phase = 0;
      });
    });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitRetinaCanvas(canvas, ctx, 180);
        const rtt = Number(slLat.value);
        vLat.textContent = rtt + " ms";
        const speed = cacheHit ? 1.8 : Math.max(0.35, 1.3 - rtt / 450);
        phase = (phase + dt * speed) % 2.4;

        body.querySelector(".st-time").textContent = (cacheHit ? 8 : rtt + 45) + " ms";
        body.querySelector(".st-orig").textContent = cacheHit ? "0 (Served from Cache)" : "1 (Origin Server)";

        const cX = 78, cacheX = w * 0.5, srvX = w - 82, topY = 58, botY = 122;
        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = PAL.border; ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cX + 42, topY); ctx.lineTo(srvX - 42, topY);
        ctx.moveTo(cX + 42, botY); ctx.lineTo(srvX - 42, botY);
        ctx.stroke();
        ctx.setLineDash([]);

        const drawNode = (x, label, stroke) => {
          drawRoundBox(ctx, x - 44, 34, 88, 112, 10, PAL.card, stroke, 1.8);
          ctx.fillStyle = PAL.ink; ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center";
          drawFittedText(ctx, label, x, 94, 76);
        };
        drawNode(cX, "Browser", PAL.cobalt);
        drawNode(cacheX, "Cache", cacheHit ? PAL.sage : PAL.amber);
        drawNode(srvX, "Origin", cacheHit ? PAL.border : PAL.coral);

        const targetX = cacheHit ? cacheX - 44 : srvX - 44;
        if (phase < 1) {
          const x = cX + 44 + phase * (targetX - (cX + 44));
          drawGlowDot(ctx, x, topY, 6.5, PAL.amber);
          ctx.fillStyle = PAL.amber; ctx.font = "700 11px ui-monospace, monospace";
          ctx.fillText("REQ", x, topY - 12);
        } else if (phase < 2) {
          const p = phase - 1;
          const x = targetX - p * (targetX - (cX + 44));
          drawGlowDot(ctx, x, botY, 6.5, PAL.sage);
          ctx.fillStyle = PAL.sage; ctx.font = "700 11px ui-monospace, monospace";
          ctx.fillText(cacheHit ? "200 (CACHE)" : "200 OK", x, botY + 21);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountDbIndexRaceSim(box) {
    const cfg = parseConfig(box, { defaultRows: 2000, targetLabel: "WHERE id = 1742" });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Table Size</span><span class="v-rows"></span></div><input class="sl-rows" type="range" min="100" max="10000" step="100" value="' + cfg.defaultRows + '"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Query</span></div><code style="font-size:0.82rem">' + cfg.targetLabel + "</code></div>" +
      "</div>" +
      '<canvas class="sim-canvas"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Full Table Scan Reads</div><div class="sim-stat-val st-scan" style="color:var(--coral)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Index Lookup Reads</div><div class="sim-stat-val st-idx" style="color:var(--sage)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Speedup</div><div class="sim-stat-val st-ratio" style="color:var(--amber)">1x</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slRows = body.querySelector(".sl-rows");
    const vRows = body.querySelector(".v-rows");
    let prog = 0, last = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitRetinaCanvas(canvas, ctx, 175);
        const rows = Number(slRows.value);
        vRows.textContent = rows.toLocaleString() + " rows";
        const scanReads = Math.round(rows * 0.78);
        const idxReads = Math.max(2, Math.ceil(Math.log2(rows)));
        body.querySelector(".st-scan").textContent = scanReads.toLocaleString() + " rows";
        body.querySelector(".st-idx").textContent = idxReads + " steps";
        body.querySelector(".st-ratio").textContent = Math.max(1, Math.round(scanReads / idxReads)) + "x faster";

        const cycle = Math.max(2.2, Math.min(6.5, rows / 1400));
        prog = (prog + dt) % (cycle + 1.2);

        const padX = 28, trackW = w - padX * 2;
        const blocks = 36, bw = trackW / blocks;
        const targetBlock = 29;
        const scanPos = Math.min(targetBlock, Math.floor((prog / cycle) * targetBlock));
        const idxDone = prog > 0.35;

        ctx.clearRect(0, 0, w, h);
        ctx.font = "700 11px ui-monospace, monospace"; ctx.textAlign = "left";
        ctx.fillStyle = PAL.coral; ctx.fillText("FULL TABLE SCAN (CHECKS PAGE BY PAGE)", padX, 26);
        for (let i = 0; i < blocks; i++) {
          const fill = i === targetBlock && scanPos >= targetBlock ? PAL.sage : i <= scanPos ? PAL.coral : PAL.card;
          drawRoundBox(ctx, padX + i * bw, 36, bw - 3, 30, 3, fill, null);
        }

        ctx.fillStyle = PAL.sage; ctx.fillText("INDEX LOOKUP (JUMPS VIA TREE LEVELS)", padX, 102);
        const hops = [0, 14, 24, targetBlock];
        for (let i = 0; i < blocks; i++) {
          const isTarget = i === targetBlock && idxDone;
          const isHop = hops.includes(i) && prog > 0.12;
          const fill = isTarget ? PAL.sage : isHop ? PAL.amber : PAL.card;
          drawRoundBox(ctx, padX + i * bw, 112, bw - 3, 30, 3, fill, null);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function mountAlgoBarsSim(box) {
    const cfg = parseConfig(box, { algorithm: "bubble", values: [42, 18, 75, 29, 64, 12, 53, 37, 84, 24] });
    const body = box.querySelector(".sim-body");
    body.innerHTML =
      '<div class="sim-controls">' +
      '  <label class="sim-control"><div class="sim-control-row"><span>Step Speed</span><span class="v-spd"></span></div><input class="sl-spd" type="range" min="1" max="10" value="5"></label>' +
      '  <div class="sim-control"><div class="sim-control-row"><span>Controls</span></div><div class="fig-controls"><button type="button" class="fig-pill is-active btn-play">Pause</button><button type="button" class="fig-pill btn-reset">Reset</button></div></div>' +
      "</div>" +
      '<canvas class="sim-canvas"></canvas>' +
      '<div class="sim-stats">' +
      '  <div class="sim-stat"><div class="sim-stat-label">Algorithm</div><div class="sim-stat-val" style="text-transform:uppercase">' + cfg.algorithm + "</div></div>" +
      '  <div class="sim-stat"><div class="sim-stat-label">Comparisons</div><div class="sim-stat-val st-cmp" style="color:var(--amber)">0</div></div>' +
      '  <div class="sim-stat"><div class="sim-stat-label">Swaps</div><div class="sim-stat-val st-swp" style="color:var(--cobalt)">0</div></div>' +
      "</div>";

    const canvas = body.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const slSpd = body.querySelector(".sl-spd");
    const vSpd = body.querySelector(".v-spd");
    const playBtn = body.querySelector(".btn-play");
    const resetBtn = body.querySelector(".btn-reset");

    function generateFrames(arr, algo) {
      const a = arr.slice();
      const frames = [{ arr: a.slice(), hi: [], cmp: 0, swp: 0 }];
      let cmp = 0, swp = 0;
      if (algo === "insertion") {
        for (let i = 1; i < a.length; i++) {
          let j = i;
          while (j > 0) {
            cmp += 1;
            frames.push({ arr: a.slice(), hi: [j - 1, j], cmp, swp });
            if (a[j - 1] > a[j]) {
              [a[j - 1], a[j]] = [a[j], a[j - 1]];
              swp += 1;
              frames.push({ arr: a.slice(), hi: [j - 1, j], cmp, swp });
              j -= 1;
            } else break;
          }
        }
      } else {
        for (let i = 0; i < a.length; i++) {
          for (let j = 0; j < a.length - 1 - i; j++) {
            cmp += 1;
            frames.push({ arr: a.slice(), hi: [j, j + 1], cmp, swp });
            if (a[j] > a[j + 1]) {
              [a[j], a[j + 1]] = [a[j + 1], a[j]];
              swp += 1;
              frames.push({ arr: a.slice(), hi: [j, j + 1], cmp, swp });
            }
          }
        }
      }
      frames.push({ arr: a.slice(), hi: [], cmp, swp, done: true });
      return frames;
    }

    const frames = generateFrames(cfg.values, cfg.algorithm);
    let idx = 0, acc = 0, playing = true, last = performance.now();

    playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "Pause" : "Play"; });
    resetBtn.addEventListener("click", () => { idx = 0; playing = true; playBtn.textContent = "Pause"; });

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (isVisible(canvas)) {
        const { w, h } = fitRetinaCanvas(canvas, ctx, 175);
        const spd = Number(slSpd.value);
        vSpd.textContent = spd + " steps/s";
        if (playing) {
          acc += dt * spd;
          while (acc >= 1) {
            acc -= 1;
            idx = (idx + 1) % frames.length;
          }
        }
        const f = frames[idx];
        body.querySelector(".st-cmp").textContent = String(f.cmp);
        body.querySelector(".st-swp").textContent = String(f.swp);

        ctx.clearRect(0, 0, w, h);
        const padX = 28, gap = 8, maxV = Math.max(...cfg.values, 1);
        const bw = (w - padX * 2 - gap * (f.arr.length - 1)) / f.arr.length;
        f.arr.forEach((val, i) => {
          const bh = Math.max(16, (val / maxV) * (h - 46));
          const x = padX + i * (bw + gap);
          const y = h - 22 - bh;
          const fill = f.done ? PAL.sage : f.hi.includes(i) ? PAL.terracotta : PAL.cobalt;
          drawRoundBox(ctx, x, y, bw, bh, 5, fill, null);
          ctx.fillStyle = PAL.ink; ctx.font = "700 11px ui-monospace, monospace"; ctx.textAlign = "center";
          if (ctx.measureText(String(val)).width <= bw + gap - 2) {
            ctx.fillText(String(val), x + bw / 2, h - 6);
          }
        });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function initSimulations() {
    document.querySelectorAll("[data-sim]").forEach((box) => {
      const kind = box.dataset.sim;
      if (kind === "packet-queue") mountPacketQueueSim(box);
      else if (kind === "cpu-scheduler") mountCpuSchedulerSim(box);
      else if (kind === "client-server") mountClientServerSim(box);
      else if (kind === "db-index-race") mountDbIndexRaceSim(box);
      else if (kind === "algo-bars") mountAlgoBarsSim(box);
    });
  }

  /* 6. Topic Knowledge Checks (Instant Feedback + Retry Button) */
  function initTopicChecks() {
    document.querySelectorAll(".topic-check").forEach((box) => {
      const correctIdx = Number(box.dataset.correct);
      const explanation = box.dataset.explanation || "";
      const buttons = box.querySelectorAll(".quiz-option");
      const feedback = box.querySelector(".quiz-feedback");
      if (!buttons.length || !feedback) return;

      let retryBtn = box.querySelector(".quiz-retry-btn");
      if (!retryBtn) {
        const eyebrow = box.querySelector(".quiz-eyebrow");
        const topRow = document.createElement("div");
        topRow.className = "quiz-top-row";
        retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "btn btn-sm quiz-retry-btn";
        retryBtn.textContent = "Retry";
        retryBtn.hidden = true;
        if (eyebrow) {
          eyebrow.parentNode.insertBefore(topRow, eyebrow);
          topRow.appendChild(eyebrow);
          topRow.appendChild(retryBtn);
        } else {
          topRow.appendChild(retryBtn);
          box.prepend(topRow);
        }
      }

      const resetCheck = () => {
        buttons.forEach((b) => {
          b.disabled = false;
          b.classList.remove("is-selected", "is-correct", "is-wrong");
        });
        feedback.className = "quiz-feedback";
        feedback.innerHTML = "";
        retryBtn.hidden = true;
      };

      retryBtn.addEventListener("click", resetCheck);

      buttons.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          const isRight = idx === correctIdx;
          buttons.forEach((b, i) => {
            b.disabled = true;
            b.classList.remove("is-selected", "is-correct", "is-wrong");
            if (i === correctIdx) b.classList.add("is-correct");
            else if (i === idx && !isRight) b.classList.add("is-wrong");
          });
          feedback.className = "quiz-feedback is-visible " + (isRight ? "is-correct" : "is-wrong");
          feedback.innerHTML = "";
          const lead = document.createElement("strong");
          lead.textContent = isRight ? "Correct. " : "Not quite. ";
          feedback.appendChild(lead);
          feedback.appendChild(document.createTextNode(explanation));
          retryBtn.hidden = false;
        });
      });
    });
  }

  /* 7. Chapter Checkpoint (Final Exam Drills + Optional MCQ Practice / Mock Exam) */
  function initCheckpoint() {
    const section = document.querySelector(".checkpoint");
    if (!section) return;
    const dataEl = section.querySelector("script.checkpoint-data");
    const bodyEl = section.querySelector(".checkpoint-body");
    const modeBtns = section.querySelectorAll(".mode-btn");
    if (!dataEl || !bodyEl) return;

    let questions = [];
    let examDrills = [];
    try {
      const parsed = JSON.parse(dataEl.textContent);
      questions = Array.isArray(parsed) ? parsed : parsed.questions || [];
      examDrills = Array.isArray(parsed) ? [] : parsed.examDrills || [];
    } catch {
      return;
    }
    if (!questions.length && !examDrills.length) return;

    let timerHandle = null;
    let elapsedSeconds = 0;

    function stopTimer() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function formatTime(secs) {
      return String(Math.floor(secs / 60)).padStart(2, "0") + ":" + String(secs % 60).padStart(2, "0");
    }

    function countWords(text) {
      const clean = (text || "").trim();
      return clean ? clean.split(/\s+/).length : 0;
    }

    function renderKeyTermChips(terms, userText) {
      if (!terms || !terms.length) return null;
      const row = document.createElement("div");
      row.className = "key-terms-row";
      const label = document.createElement("span");
      label.textContent = "Key exam terms:";
      row.appendChild(label);
      const low = (userText || "").toLowerCase();
      terms.forEach((term) => {
        const chip = document.createElement("span");
        const matched = low && low.includes(term.toLowerCase());
        chip.className = "key-term-chip" + (matched ? " is-hit" : "");
        chip.textContent = matched ? "✓ " + term : term;
        row.appendChild(chip);
      });
      return row;
    }

    function appendExplanation(container, q, isRight) {
      container.innerHTML = "";
      container.className = "quiz-feedback is-visible " + (isRight ? "is-correct" : "is-wrong");
      const lead = document.createElement("strong");
      lead.textContent = isRight ? "Correct. " : "Incorrect. ";
      container.appendChild(lead);
      container.appendChild(document.createTextNode(q.explanation || ""));
      if (q.sourceNote) {
        container.appendChild(document.createElement("br"));
        const note = document.createElement("span");
        note.className = "source-note";
        note.textContent = q.sourceNote;
        container.appendChild(note);
      }
    }

    function renderExamDrills(activeFilter) {
      bodyEl.innerHTML = "";
      const filter = activeFilter || "all";

      const counts = {
        all: examDrills.length,
        scenario: examDrills.filter((d) => d.type === "scenario").length,
        repair: examDrills.filter((d) => d.type === "repair").length,
        hints: examDrills.filter((d) => d.type === "hints").length,
        incorrect: examDrills.filter((d) => d.type === "incorrect").length
      };

      const toolbar = document.createElement("div");
      toolbar.className = "drill-toolbar";

      const filtersWrap = document.createElement("div");
      filtersWrap.className = "drill-filters";
      const filterDefs = [
        { id: "all", label: "All (" + counts.all + ")" },
        { id: "scenario", label: "Scenario <=12w (" + counts.scenario + ")" },
        { id: "repair", label: "Repair Action Plan (" + counts.repair + ")" },
        { id: "hints", label: "HINTS Box (" + counts.hints + ")" },
        { id: "incorrect", label: "Incorrect Statement (" + counts.incorrect + ")" }
      ];
      filterDefs.forEach((f) => {
        if (f.id !== "all" && counts[f.id] === 0) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "drill-filter-btn" + (filter === f.id ? " is-active" : "");
        btn.textContent = f.label;
        btn.addEventListener("click", () => renderExamDrills(f.id));
        filtersWrap.appendChild(btn);
      });

      const rightMeta = document.createElement("div");
      rightMeta.className = "drill-meta-right";
      const masteredStatus = document.createElement("span");
      const resetAllBtn = document.createElement("button");
      resetAllBtn.type = "button";
      resetAllBtn.className = "btn btn-sm";
      resetAllBtn.textContent = "Reset Drills";
      resetAllBtn.addEventListener("click", () => renderExamDrills(filter));
      rightMeta.appendChild(masteredStatus);
      rightMeta.appendChild(resetAllBtn);

      toolbar.appendChild(filtersWrap);
      toolbar.appendChild(rightMeta);
      bodyEl.appendChild(toolbar);

      const visibleDrills = filter === "all" ? examDrills : examDrills.filter((d) => d.type === filter);
      const states = new Array(visibleDrills.length).fill("open");
      function syncStatus() {
        const done = states.filter((s) => s === "done").length;
        masteredStatus.textContent = "Completed: " + done + " / " + visibleDrills.length;
      }
      syncStatus();

      const list = document.createElement("div");
      list.className = "checkpoint-q-list";

      visibleDrills.forEach((d, idx) => {
        const card = document.createElement("div");
        card.className = "drill-card";

        const head = document.createElement("div");
        head.className = "drill-card-head";
        const badges = document.createElement("div");
        badges.className = "drill-badges";

        const typeBadge = document.createElement("span");
        const typeLabels = {
          scenario: "Scenario Analysis • Max 12 Words",
          repair: "Repair the Action Plan • Detect & Replace",
          hints: "Choose from the HINTS Box",
          incorrect: "Identify the Incorrect Statement"
        };
        typeBadge.className = "drill-badge is-" + d.type;
        typeBadge.textContent = typeLabels[d.type] || d.type;
        badges.appendChild(typeBadge);

        if (d.topic) {
          const topicEl = document.createElement("span");
          topicEl.className = "drill-topic-pill";
          topicEl.textContent = d.topic;
          badges.appendChild(topicEl);
        }

        const numEl = document.createElement("span");
        numEl.className = "checkpoint-q-num";
        numEl.textContent = "Drill " + (idx + 1) + " of " + visibleDrills.length;

        head.appendChild(badges);
        head.appendChild(numEl);
        card.appendChild(head);

        /* --- FORMAT 1: SCENARIO ANALYSIS (MAX 12 WORDS) --- */
        if (d.type === "scenario") {
          if (d.scenario) {
            const scen = document.createElement("p");
            scen.className = "checkpoint-scenario";
            scen.textContent = d.scenario;
            card.appendChild(scen);
          }

          const prompt = document.createElement("p");
          prompt.className = "quiz-question";
          prompt.textContent = d.prompt;
          card.appendChild(prompt);

          const wrap = document.createElement("div");
          wrap.className = "drill-input-wrap";

          const input = document.createElement("input");
          input.type = "text";
          input.className = "drill-text-input";
          input.placeholder = "Write a concise short phrase (no more than 12 words)...";
          input.setAttribute("aria-label", "Short phrase answer, maximum 12 words");

          const counterRow = document.createElement("div");
          counterRow.className = "drill-input-row";
          const counter = document.createElement("span");
          counter.className = "word-counter";
          counter.textContent = "0 / 12 words";
          counterRow.appendChild(counter);

          function updateCounter() {
            const wc = countWords(input.value);
            counter.className = "word-counter" + (wc === 0 ? "" : wc <= 12 ? " is-ok" : " is-over");
            counter.textContent = wc <= 12 ? wc + " / 12 words" : wc + " / 12 words (Over limit!)";
            input.classList.toggle("is-over-limit", wc > 12);
          }
          input.addEventListener("input", updateCounter);

          wrap.appendChild(input);
          wrap.appendChild(counterRow);
          card.appendChild(wrap);

          const actions = document.createElement("div");
          actions.className = "drill-actions";
          const checkBtn = document.createElement("button");
          checkBtn.type = "button";
          checkBtn.className = "btn btn-primary btn-sm";
          checkBtn.textContent = "Check Answer";

          const retryBtn = document.createElement("button");
          retryBtn.type = "button";
          retryBtn.className = "btn btn-sm";
          retryBtn.textContent = "Retry";
          retryBtn.hidden = true;

          actions.appendChild(checkBtn);
          actions.appendChild(retryBtn);
          card.appendChild(actions);

          const ansBox = document.createElement("div");
          ansBox.className = "drill-answer-box";
          card.appendChild(ansBox);

          function revealScenario() {
            const wc = countWords(input.value);
            const modelWc = countWords(d.modelAnswer);
            ansBox.innerHTML = "";
            ansBox.className = "drill-answer-box is-visible" + (wc > 12 ? " is-wrong" : "");

            if (wc > 12) {
              const warn = document.createElement("div");
              warn.innerHTML = "<strong>Word-limit warning:</strong> Your draft has " + wc + " words. Trim it to 12 words or fewer on the exam.";
              ansBox.appendChild(warn);
            }

            const modelLabel = document.createElement("div");
            modelLabel.innerHTML = "<strong>Model Short-Phrase Answer (" + modelWc + " words):</strong>";
            ansBox.appendChild(modelLabel);

            const phrase = document.createElement("div");
            phrase.className = "model-phrase";
            phrase.textContent = d.modelAnswer;
            ansBox.appendChild(phrase);

            const chips = renderKeyTermChips(d.keyTerms, input.value);
            if (chips) ansBox.appendChild(chips);

            if (d.explanation) {
              const why = document.createElement("div");
              why.textContent = d.explanation;
              ansBox.appendChild(why);
            }

            const selfRow = document.createElement("div");
            selfRow.className = "self-grade-row";
            const selfTxt = document.createElement("span");
            selfTxt.textContent = "Self-check:";
            const gotBtn = document.createElement("button");
            gotBtn.type = "button";
            gotBtn.className = "btn btn-sm";
            gotBtn.textContent = "Got It";
            const revBtn = document.createElement("button");
            revBtn.type = "button";
            revBtn.className = "btn btn-sm";
            revBtn.textContent = "Review Again";
            gotBtn.addEventListener("click", () => {
              states[idx] = "done";
              card.classList.add("is-mastered");
              card.classList.remove("is-review");
              ansBox.className = "drill-answer-box is-visible is-correct";
              syncStatus();
            });
            revBtn.addEventListener("click", () => {
              states[idx] = "review";
              card.classList.add("is-review");
              card.classList.remove("is-mastered");
              syncStatus();
            });
            selfRow.appendChild(selfTxt);
            selfRow.appendChild(gotBtn);
            selfRow.appendChild(revBtn);
            ansBox.appendChild(selfRow);

            retryBtn.hidden = false;
          }

          checkBtn.addEventListener("click", revealScenario);
          input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              revealScenario();
            }
          });
          retryBtn.addEventListener("click", () => {
            input.value = "";
            updateCounter();
            ansBox.className = "drill-answer-box";
            ansBox.innerHTML = "";
            retryBtn.hidden = true;
            states[idx] = "open";
            card.classList.remove("is-mastered", "is-review");
            syncStatus();
            input.focus();
          });
        }

        /* --- FORMAT 2: REPAIR THE ACTION PLAN (DETECT & REPLACE) --- */
        else if (d.type === "repair") {
          if (d.scenario) {
            const scen = document.createElement("p");
            scen.className = "checkpoint-scenario";
            scen.textContent = d.scenario;
            card.appendChild(scen);
          }

          if (d.planTitle) {
            const title = document.createElement("h4");
            title.className = "repair-plan-title";
            title.textContent = d.planTitle;
            card.appendChild(title);
          }

          const step1Label = document.createElement("div");
          step1Label.className = "repair-sub-label";
          step1Label.textContent = "Step 1: Click the ONE incorrect step in this action plan";
          card.appendChild(step1Label);

          let pickedIdx = null;
          let checked = false;
          const stepsWrap = document.createElement("div");
          stepsWrap.className = "repair-steps";
          const stepBtns = [];

          (d.steps || []).forEach((st, sIdx) => {
            const sBtn = document.createElement("button");
            sBtn.type = "button";
            sBtn.className = "repair-step-btn";
            const badge = document.createElement("span");
            badge.className = "repair-step-num";
            badge.textContent = "Step " + (sIdx + 1);
            const txt = document.createElement("span");
            txt.textContent = st;
            sBtn.appendChild(badge);
            sBtn.appendChild(txt);
            sBtn.addEventListener("click", () => {
              if (checked) return;
              pickedIdx = sIdx;
              stepBtns.forEach((b, i) => b.classList.toggle("is-selected", i === sIdx));
            });
            stepBtns.push(sBtn);
            stepsWrap.appendChild(sBtn);
          });
          card.appendChild(stepsWrap);

          const step2Label = document.createElement("div");
          step2Label.className = "repair-sub-label";
          step2Label.textContent = "Step 2: Write the corrected replacement for that step";
          card.appendChild(step2Label);

          const repInput = document.createElement("textarea");
          repInput.className = "drill-textarea";
          repInput.rows = 2;
          repInput.placeholder = "Write how the incorrect step should be replaced...";
          card.appendChild(repInput);

          const actions = document.createElement("div");
          actions.className = "drill-actions";
          const checkBtn = document.createElement("button");
          checkBtn.type = "button";
          checkBtn.className = "btn btn-primary btn-sm";
          checkBtn.textContent = "Check Repair";
          const revealBtn = document.createElement("button");
          revealBtn.type = "button";
          revealBtn.className = "btn btn-sm";
          revealBtn.textContent = "Reveal Solution";
          const retryBtn = document.createElement("button");
          retryBtn.type = "button";
          retryBtn.className = "btn btn-sm";
          retryBtn.textContent = "Retry";
          retryBtn.hidden = true;
          actions.appendChild(checkBtn);
          actions.appendChild(revealBtn);
          actions.appendChild(retryBtn);
          card.appendChild(actions);

          const ansBox = document.createElement("div");
          ansBox.className = "drill-answer-box";
          card.appendChild(ansBox);

          function evaluateRepair(forceReveal) {
            if (!forceReveal && pickedIdx === null) {
              ansBox.className = "drill-answer-box is-visible is-wrong";
              ansBox.innerHTML = "<strong>Select a step first:</strong> Click the step in the action plan that you believe is incorrect, then press Check Repair.";
              return;
            }
            checked = true;
            const isRightStep = pickedIdx === d.wrongStepIndex;
            stepBtns.forEach((b, i) => {
              b.disabled = true;
              b.classList.remove("is-selected");
              if (i === d.wrongStepIndex) {
                b.classList.add(isRightStep ? "is-detected" : "is-faulty-reveal");
              } else if (i === pickedIdx && !isRightStep) {
                b.classList.add("is-wrong-pick");
              }
            });

            ansBox.innerHTML = "";
            ansBox.className = "drill-answer-box is-visible " + (isRightStep ? "is-correct" : "is-wrong");

            const verdict = document.createElement("div");
            const vStrong = document.createElement("strong");
            if (isRightStep) {
              vStrong.textContent = "Incorrect step detected (Step " + (d.wrongStepIndex + 1) + "): ";
            } else if (pickedIdx === null) {
              vStrong.textContent = "Faulty step is Step " + (d.wrongStepIndex + 1) + ": ";
            } else {
              vStrong.textContent = "Not Step " + (pickedIdx + 1) + ". The faulty step is Step " + (d.wrongStepIndex + 1) + ": ";
            }
            verdict.appendChild(vStrong);
            verdict.appendChild(document.createTextNode(d.whyWrong || ""));
            ansBox.appendChild(verdict);

            const repLabel = document.createElement("div");
            repLabel.innerHTML = "<strong>Correct Replacement for Step " + (d.wrongStepIndex + 1) + ":</strong>";
            ansBox.appendChild(repLabel);

            const repBox = document.createElement("div");
            repBox.className = "model-phrase";
            repBox.textContent = d.correctReplacement;
            ansBox.appendChild(repBox);

            const chips = renderKeyTermChips(d.keyTerms, repInput.value);
            if (chips) ansBox.appendChild(chips);

            const selfRow = document.createElement("div");
            selfRow.className = "self-grade-row";
            const selfTxt = document.createElement("span");
            selfTxt.textContent = "Did your replacement match?";
            const gotBtn = document.createElement("button");
            gotBtn.type = "button";
            gotBtn.className = "btn btn-sm";
            gotBtn.textContent = "Got It";
            const revBtn = document.createElement("button");
            revBtn.type = "button";
            revBtn.className = "btn btn-sm";
            revBtn.textContent = "Review Again";
            gotBtn.addEventListener("click", () => {
              states[idx] = "done";
              card.classList.add("is-mastered");
              card.classList.remove("is-review");
              syncStatus();
            });
            revBtn.addEventListener("click", () => {
              states[idx] = "review";
              card.classList.add("is-review");
              card.classList.remove("is-mastered");
              syncStatus();
            });
            selfRow.appendChild(selfTxt);
            selfRow.appendChild(gotBtn);
            selfRow.appendChild(revBtn);
            ansBox.appendChild(selfRow);

            retryBtn.hidden = false;
          }

          checkBtn.addEventListener("click", () => evaluateRepair(false));
          revealBtn.addEventListener("click", () => evaluateRepair(true));
          retryBtn.addEventListener("click", () => {
            pickedIdx = null;
            checked = false;
            repInput.value = "";
            stepBtns.forEach((b) => {
              b.disabled = false;
              b.classList.remove("is-selected", "is-detected", "is-faulty-reveal", "is-wrong-pick");
            });
            ansBox.className = "drill-answer-box";
            ansBox.innerHTML = "";
            retryBtn.hidden = true;
            states[idx] = "open";
            card.classList.remove("is-mastered", "is-review");
            syncStatus();
          });
        }

        /* --- FORMAT 3: CHOOSE FROM THE HINTS BOX --- */
        else if (d.type === "hints") {
          const prompt = document.createElement("p");
          prompt.className = "quiz-question";
          prompt.textContent = d.prompt || "Choose the best matching term from the HINTS Box for each statement.";
          card.appendChild(prompt);

          const bank = document.createElement("div");
          bank.className = "hints-bank";
          const bankTitle = document.createElement("div");
          bankTitle.className = "hints-bank-title";
          bankTitle.textContent = "HINTS BOX (Includes extra distractors)";
          const chipList = document.createElement("div");
          chipList.className = "hints-chip-list";
          const chipMap = {};
          (d.hints || []).forEach((h) => {
            const chip = document.createElement("span");
            chip.className = "hint-chip";
            chip.textContent = h;
            chipMap[h] = chip;
            chipList.appendChild(chip);
          });
          bank.appendChild(bankTitle);
          bank.appendChild(chipList);
          card.appendChild(bank);

          const itemsWrap = document.createElement("div");
          itemsWrap.className = "hints-items";
          const selects = [];
          const itemCards = [];
          const itemNotes = [];

          function syncUsedChips() {
            const used = new Set(selects.map((s) => s.value).filter(Boolean));
            Object.keys(chipMap).forEach((k) => {
              chipMap[k].classList.toggle("is-used", used.has(k));
            });
          }

          (d.items || []).forEach((item, iIdx) => {
            const row = document.createElement("div");
            row.className = "hints-item";
            const num = document.createElement("strong");
            num.textContent = (iIdx + 1) + ". ";
            row.appendChild(num);
            row.appendChild(document.createTextNode(item.before || ""));

            const sel = document.createElement("select");
            sel.className = "hints-select";
            sel.setAttribute("aria-label", "Select term from HINTS Box for statement " + (iIdx + 1));
            const defOpt = document.createElement("option");
            defOpt.value = "";
            defOpt.textContent = "-- Select from HINTS --";
            sel.appendChild(defOpt);
            (d.hints || []).forEach((h) => {
              const opt = document.createElement("option");
              opt.value = h;
              opt.textContent = h;
              sel.appendChild(opt);
            });
            sel.addEventListener("change", syncUsedChips);
            row.appendChild(sel);
            row.appendChild(document.createTextNode(item.after || ""));

            const note = document.createElement("div");
            note.className = "hints-item-note";
            note.hidden = true;
            row.appendChild(note);

            selects.push(sel);
            itemCards.push(row);
            itemNotes.push(note);
            itemsWrap.appendChild(row);
          });
          card.appendChild(itemsWrap);

          const actions = document.createElement("div");
          actions.className = "drill-actions";
          const checkBtn = document.createElement("button");
          checkBtn.type = "button";
          checkBtn.className = "btn btn-primary btn-sm";
          checkBtn.textContent = "Check HINTS Box";
          const retryBtn = document.createElement("button");
          retryBtn.type = "button";
          retryBtn.className = "btn btn-sm";
          retryBtn.textContent = "Retry";
          retryBtn.hidden = true;
          const scorePill = document.createElement("span");
          scorePill.className = "hints-score-pill";
          actions.appendChild(checkBtn);
          actions.appendChild(retryBtn);
          actions.appendChild(scorePill);
          card.appendChild(actions);

          checkBtn.addEventListener("click", () => {
            let rightCount = 0;
            (d.items || []).forEach((item, iIdx) => {
              const chosen = selects[iIdx].value;
              const isRight = chosen === item.answer;
              if (isRight) rightCount += 1;
              selects[iIdx].disabled = true;
              itemCards[iIdx].classList.remove("is-correct", "is-wrong");
              itemCards[iIdx].classList.add(isRight ? "is-correct" : "is-wrong");
              itemNotes[iIdx].hidden = false;
              itemNotes[iIdx].innerHTML = "";
              const nStrong = document.createElement("strong");
              nStrong.textContent = isRight
                ? "Correct (" + item.answer + "): "
                : "Correct term: " + item.answer + ". ";
              itemNotes[iIdx].appendChild(nStrong);
              itemNotes[iIdx].appendChild(document.createTextNode(item.reason || ""));
            });
            scorePill.textContent = "Score: " + rightCount + " / " + (d.items || []).length;
            retryBtn.hidden = false;
            if (rightCount === (d.items || []).length) {
              states[idx] = "done";
              card.classList.add("is-mastered");
              card.classList.remove("is-review");
            } else {
              states[idx] = "review";
              card.classList.add("is-review");
              card.classList.remove("is-mastered");
            }
            syncStatus();
          });

          retryBtn.addEventListener("click", () => {
            selects.forEach((s) => {
              s.value = "";
              s.disabled = false;
            });
            itemCards.forEach((r) => r.classList.remove("is-correct", "is-wrong"));
            itemNotes.forEach((n) => {
              n.hidden = true;
              n.innerHTML = "";
            });
            scorePill.textContent = "";
            retryBtn.hidden = true;
            states[idx] = "open";
            card.classList.remove("is-mastered", "is-review");
            syncUsedChips();
            syncStatus();
          });
        }

        /* --- FORMAT 4: IDENTIFY THE INCORRECT STATEMENT --- */
        else if (d.type === "incorrect") {
          const prompt = document.createElement("p");
          prompt.className = "quiz-question";
          prompt.textContent = d.prompt;
          card.appendChild(prompt);

          const optsWrap = document.createElement("div");
          optsWrap.className = "incorrect-options";
          const feedback = document.createElement("div");
          feedback.className = "quiz-feedback";
          const retryBtn = document.createElement("button");
          retryBtn.type = "button";
          retryBtn.className = "btn btn-sm";
          retryBtn.textContent = "Retry";
          retryBtn.hidden = true;

          const letters = ["A", "B", "C", "D"];
          const optButtons = [];
          (d.statements || []).forEach((stmt, sIdx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "quiz-option";
            const letter = document.createElement("span");
            letter.className = "opt-letter";
            letter.textContent = letters[sIdx] || String(sIdx + 1);
            const txt = document.createElement("span");
            txt.textContent = stmt;
            btn.appendChild(letter);
            btn.appendChild(txt);
            btn.addEventListener("click", () => {
              const isRight = sIdx === d.incorrectIndex;
              optButtons.forEach((b, i) => {
                b.disabled = true;
                if (i === d.incorrectIndex) b.classList.add("is-correct");
                else if (i === sIdx && !isRight) b.classList.add("is-wrong");
              });
              feedback.className = "quiz-feedback is-visible " + (isRight ? "is-correct" : "is-wrong");
              feedback.innerHTML = "";
              const lead = document.createElement("strong");
              lead.textContent = isRight
                ? "Correct: Statement " + letters[d.incorrectIndex] + " is the INCORRECT statement. "
                : "Not quite: Statement " + letters[d.incorrectIndex] + " is the INCORRECT statement. ";
              feedback.appendChild(lead);
              feedback.appendChild(document.createTextNode(d.whyIncorrect || ""));
              if (d.whyOthersTrue) {
                const rest = document.createElement("div");
                rest.style.marginTop = "0.45rem";
                const rStrong = document.createElement("strong");
                rStrong.textContent = "Why the other three are true: ";
                rest.appendChild(rStrong);
                rest.appendChild(document.createTextNode(d.whyOthersTrue));
                feedback.appendChild(rest);
              }
              retryBtn.hidden = false;
              states[idx] = isRight ? "done" : "review";
              card.classList.toggle("is-mastered", isRight);
              card.classList.toggle("is-review", !isRight);
              syncStatus();
            });
            optButtons.push(btn);
            optsWrap.appendChild(btn);
          });

          const actions = document.createElement("div");
          actions.className = "drill-actions";
          actions.appendChild(retryBtn);

          retryBtn.addEventListener("click", () => {
            optButtons.forEach((b) => {
              b.disabled = false;
              b.classList.remove("is-correct", "is-wrong");
            });
            feedback.className = "quiz-feedback";
            feedback.innerHTML = "";
            retryBtn.hidden = true;
            states[idx] = "open";
            card.classList.remove("is-mastered", "is-review");
            syncStatus();
          });

          card.appendChild(optsWrap);
          card.appendChild(feedback);
          card.appendChild(actions);
        }

        list.appendChild(card);
      });

      bodyEl.appendChild(list);
    }

    function renderMode(mode) {
      stopTimer();
      modeBtns.forEach((b) => {
        const on = b.dataset.mode === mode;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      bodyEl.innerHTML = "";

      if (mode === "drills" && examDrills.length) {
        renderExamDrills("all");
        return;
      }

      const answers = new Array(questions.length).fill(null);
      let submitted = false;
      let statusText = null;

      if (mode === "practice") {
        const bar = document.createElement("div");
        bar.className = "mock-status-bar";
        const info = document.createElement("span");
        info.textContent = "Practice Mode: instant feedback after each question.";
        const resetAll = document.createElement("button");
        resetAll.type = "button";
        resetAll.className = "btn btn-sm";
        resetAll.textContent = "Retry All Practice";
        resetAll.addEventListener("click", () => renderMode("practice"));
        bar.appendChild(info);
        bar.appendChild(resetAll);
        bodyEl.appendChild(bar);
      } else {
        const bar = document.createElement("div");
        bar.className = "mock-status-bar";
        statusText = document.createElement("span");
        statusText.textContent = "Answered: 0 / " + questions.length;
        const timerText = document.createElement("span");
        elapsedSeconds = 0;
        timerText.textContent = "Time: 00:00";
        bar.appendChild(statusText);
        bar.appendChild(timerText);
        bodyEl.appendChild(bar);
        timerHandle = setInterval(() => {
          elapsedSeconds += 1;
          timerText.textContent = "Time: " + formatTime(elapsedSeconds);
        }, 1000);
      }

      const list = document.createElement("div");
      list.className = "checkpoint-q-list";
      const cardRefs = [];

      questions.forEach((q, qIdx) => {
        const card = document.createElement("div");
        card.className = "checkpoint-q-card";

        const head = document.createElement("div");
        head.className = "checkpoint-q-head";
        const num = document.createElement("div");
        num.className = "checkpoint-q-num";
        num.textContent = "Question " + (qIdx + 1) + " of " + questions.length;
        head.appendChild(num);

        let qRetry = null;
        if (mode === "practice") {
          qRetry = document.createElement("button");
          qRetry.type = "button";
          qRetry.className = "btn btn-sm";
          qRetry.textContent = "Retry";
          qRetry.hidden = true;
          head.appendChild(qRetry);
        }
        card.appendChild(head);

        if (q.scenario) {
          const scen = document.createElement("p");
          scen.className = "checkpoint-scenario";
          scen.textContent = q.scenario;
          card.appendChild(scen);
        }

        const qText = document.createElement("p");
        qText.className = "quiz-question";
        qText.textContent = q.question;
        card.appendChild(qText);

        const optsWrap = document.createElement("div");
        optsWrap.className = "quiz-options";
        const feedback = document.createElement("div");
        feedback.className = "quiz-feedback";

        const optButtons = [];
        const letters = ["A", "B", "C", "D", "E", "F"];
        (q.options || []).forEach((optText, oIdx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-option";
          const letter = document.createElement("span");
          letter.className = "opt-letter";
          letter.textContent = letters[oIdx] || String(oIdx + 1);
          const span = document.createElement("span");
          span.textContent = optText;
          btn.appendChild(letter);
          btn.appendChild(span);

          btn.addEventListener("click", () => {
            if (mode === "practice") {
              const isRight = oIdx === q.correctAnswerIndex;
              optButtons.forEach((b, i) => {
                b.disabled = true;
                if (i === q.correctAnswerIndex) b.classList.add("is-correct");
                else if (i === oIdx && !isRight) b.classList.add("is-wrong");
              });
              appendExplanation(feedback, q, isRight);
              if (qRetry) qRetry.hidden = false;
            } else {
              if (submitted) return;
              answers[qIdx] = oIdx;
              optButtons.forEach((b, i) => b.classList.toggle("is-selected", i === oIdx));
              const doneCount = answers.filter((v) => v !== null).length;
              if (statusText) statusText.textContent = "Answered: " + doneCount + " / " + questions.length;
            }
          });

          optButtons.push(btn);
          optsWrap.appendChild(btn);
        });

        if (qRetry) {
          qRetry.addEventListener("click", () => {
            optButtons.forEach((b) => {
              b.disabled = false;
              b.classList.remove("is-selected", "is-correct", "is-wrong");
            });
            feedback.className = "quiz-feedback";
            feedback.innerHTML = "";
            qRetry.hidden = true;
          });
        }

        card.appendChild(optsWrap);
        card.appendChild(feedback);
        list.appendChild(card);
        cardRefs.push({ q, optButtons, feedback });
      });

      bodyEl.appendChild(list);

      if (mode === "mock") {
        const actions = document.createElement("div");
        actions.className = "mock-actions";

        const submitBtn = document.createElement("button");
        submitBtn.type = "button";
        submitBtn.className = "btn btn-primary";
        submitBtn.textContent = "Submit Mock Exam";

        const retakeBtn = document.createElement("button");
        retakeBtn.type = "button";
        retakeBtn.className = "btn";
        retakeBtn.textContent = "Retake Mock Exam";
        retakeBtn.hidden = true;

        const resultBox = document.createElement("div");
        resultBox.className = "mock-result";
        resultBox.hidden = true;

        submitBtn.addEventListener("click", () => {
          const unanswered = answers.filter((v) => v === null).length;
          if (unanswered > 0) {
            resultBox.hidden = false;
            resultBox.innerHTML =
              "<h3>Finish all questions first</h3><p>You still have " +
              unanswered +
              " unanswered question" +
              (unanswered === 1 ? "" : "s") +
              ".</p>";
            return;
          }
          submitted = true;
          stopTimer();
          let score = 0;
          cardRefs.forEach(({ q, optButtons, feedback }, idx) => {
            const chosen = answers[idx];
            const isRight = chosen === q.correctAnswerIndex;
            if (isRight) score += 1;
            optButtons.forEach((b, i) => {
              b.disabled = true;
              b.classList.remove("is-selected");
              if (i === q.correctAnswerIndex) b.classList.add("is-correct");
              else if (i === chosen && !isRight) b.classList.add("is-wrong");
            });
            appendExplanation(feedback, q, isRight);
          });

          const pct = Math.round((score / questions.length) * 100);
          resultBox.hidden = false;
          resultBox.innerHTML =
            "<h3>Score: " +
            score +
            " / " +
            questions.length +
            " (" +
            pct +
            "%)</h3><p>Completed in " +
            formatTime(elapsedSeconds) +
            ". Review each explanation above, especially any missed questions.</p>";

          submitBtn.hidden = true;
          retakeBtn.hidden = false;

          if (chapterId) {
            const prog = loadJson(PROGRESS_PREFIX + courseSlug);
            const prevBest = (prog[chapterId] && prog[chapterId].bestScore) || 0;
            prog[chapterId] = {
              completed: true,
              bestScore: Math.max(prevBest, pct),
              lastScore: pct,
              updatedAt: new Date().toISOString()
            };
            saveJson(PROGRESS_PREFIX + courseSlug, prog);
            syncCompleteButton();
          }
        });

        retakeBtn.addEventListener("click", () => renderMode("mock"));
        actions.appendChild(submitBtn);
        actions.appendChild(retakeBtn);
        bodyEl.appendChild(actions);
        bodyEl.appendChild(resultBox);
      }
    }

    modeBtns.forEach((btn) => btn.addEventListener("click", () => renderMode(btn.dataset.mode)));
    renderMode(examDrills.length ? "drills" : "practice");
  }

  /* 8. Mark Chapter Complete & Dashboard Progress Sync */
  function syncCompleteButton() {
    const btn = document.getElementById("mark-complete-btn");
    if (!btn || !chapterId) return;
    const prog = loadJson(PROGRESS_PREFIX + courseSlug);
    const done = Boolean(prog[chapterId] && prog[chapterId].completed);
    btn.classList.toggle("is-active", done);
    btn.textContent = done ? "Completed" : "Mark Chapter Complete";
  }

  function initCompletionAndDashboard() {
    const btn = document.getElementById("mark-complete-btn");
    if (btn && chapterId) {
      syncCompleteButton();
      btn.addEventListener("click", () => {
        const prog = loadJson(PROGRESS_PREFIX + courseSlug);
        const cur = prog[chapterId] || {};
        prog[chapterId] = Object.assign({}, cur, { completed: !cur.completed, updatedAt: new Date().toISOString() });
        saveJson(PROGRESS_PREFIX + courseSlug, prog);
        syncCompleteButton();
      });
    }

    const cards = document.querySelectorAll(".chapter-card[data-chapter-id]");
    if (!cards.length) return;
    const prog = loadJson(PROGRESS_PREFIX + courseSlug);
    let builtCount = 0;
    let doneCount = 0;

    cards.forEach((card) => {
      const id = card.dataset.chapterId;
      if (card.dataset.status === "built") builtCount += 1;
      const entry = prog[id];
      const badgeHost = card.querySelector(".chapter-progress-slot");
      if (entry && entry.completed) {
        doneCount += 1;
        if (badgeHost) {
          const scorePart = typeof entry.bestScore === "number" ? " (" + entry.bestScore + "%)" : "";
          badgeHost.innerHTML = '<span class="tag tag-done">Done' + scorePart + "</span>";
        }
      }
    });

    const pct = builtCount > 0 ? Math.round((doneCount / builtCount) * 100) : 0;
    const fill = document.getElementById("course-progress-fill");
    const label = document.getElementById("course-progress-label");
    if (fill) fill.style.width = pct + "%";
    if (label) label.textContent = doneCount + " of " + builtCount + " built chapters completed (" + pct + "%)";
  }

  document.addEventListener("DOMContentLoaded", () => {
    initTopicTabs();
    initCodeCopyButtons();
    initFigureTabs();
    initLiveSandboxes();
    initSimulations();
    initTopicChecks();
    initCheckpoint();
    initCompletionAndDashboard();
  });
})();
