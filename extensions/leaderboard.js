// Stage Leaderboard - an extension for MistWarp / TurboWarp and modified for FernEngine
// A polished black-and-white leaderboard on the stage, in the same style as the Alerts box.
// Players are ranked by ELO only. The top 3 get gold, cheese and metal medals.
// Feed it a JSON array with "load leaderboard from json", or add players one by one.
// You choose the leaderboard's x, y, width and height.
// Load it with: Extensions > Custom Extension > load from file
// (it must run UNSANDBOXED so it can draw on top of the stage).
//
// JSON formats it understands:
//   1. Objects:   [{"name":"Mia","elo":4200,"icon":"https://..."}, ...]
//                 (also accepts username/player, score/rating, image/avatar/pfp)
//   2. Arrays:    [["Mia", 4200, "https://..."], ...]
//   3. Flat list: a whole account list in one array (name, hash, flags, icon, ..., "Wood Type A", 1200, ...).
//                 Each account starts at a name followed by a 64-character hash (the first item always
//                 starts one), the ELO is the number right after the rank ("Wood Type A" ... "Platinum Type B"),
//                 and the icon is the first image link in that account.

(function (Scratch) {
  'use strict';

  if (!Scratch.extensions.unsandboxed) {
    throw new Error('Stage Leaderboard must be loaded as an unsandboxed extension.');
  }

  const vm = Scratch.vm;
  const Cast = Scratch.Cast;

  // ---------- settings ----------
  let x = 0, y = 0;                 // center of the leaderboard, in Scratch coordinates
  let width = 260, height = 160;    // in stage pixels (the stage is 480 x 360)
  let title = 'LEADERBOARD';
  let topCount = 3;
  let visible = true;
  let panelColor = '#000000';
  let panelOpacity = 95;            // percent
  let medals = ['#ffd24a', '#ff9f1c', '#aeb8c6'];   // gold, cheese, metal
  let skipNoElo = false;            // when loading JSON: skip accounts that have no ELO number
  let status = 'ready';

  // ---------- data ----------
  const players = [];               // { name, elo, icon, order }
  let orderCounter = 0;

  const key = (name) => String(name).trim().toLowerCase();
  const find = (name) => players.find((p) => key(p.name) === key(name));
  const sorted = () => players.slice().sort((a, b) => (b.elo - a.elo) || (a.order - b.order));
  const formatElo = (n) => (Number.isFinite(n) ? n.toLocaleString('en-US') : String(n));

  const upsert = (name, elo, icon) => {
    const n = String(name).trim();
    if (!n) return;
    const existing = find(n);
    if (existing) {
      existing.elo = elo;
      if (icon) existing.icon = icon;
    } else {
      players.push({ name: n, elo, icon: icon || '', order: orderCounter++ });
    }
  };

  // ---------- reading JSON ----------
  const RANK_RE = /^(wood|silver|platinum)\s+type\s+[ab]$/i;
  const HASH_RE = /^[0-9a-f]{64}$/i;
  const ICON_RE = /^(data:image\/|https?:\/\/)/i;

  const toNum = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
    return NaN;
  };

  const pick = (obj, names) => {
    for (const k of Object.keys(obj)) if (names.includes(k.toLowerCase())) return obj[k];
    return undefined;
  };

  // returns [{name, elo (NaN if missing), icon}]
  const parseEntries = (data) => {
    if (!Array.isArray(data)) throw new Error('the JSON must be an array');
    if (!data.length) return [];

    // 1. array of objects
    if (data.every((d) => d && typeof d === 'object' && !Array.isArray(d))) {
      return data.map((d) => ({
        name: String(pick(d, ['name', 'username', 'player', 'user']) ?? ''),
        elo: toNum(pick(d, ['elo', 'score', 'rating'])),
        icon: String(pick(d, ['icon', 'image', 'avatar', 'pfp', 'profile']) ?? '')
      }));
    }

    // 2. array of [name, elo, icon] arrays
    if (data.every((d) => Array.isArray(d))) {
      return data.map((d) => ({ name: String(d[0] ?? ''), elo: toNum(d[1]), icon: String(d[2] ?? '') }));
    }

    // 3. one flat list that holds many accounts
    const out = [];
    const starts = [];
    for (let i = 0; i < data.length; i++) {
      if (typeof data[i] !== 'string' || !String(data[i]).trim()) continue;
      if (i === 0 || HASH_RE.test(String(data[i + 1]))) starts.push(i);
    }
    starts.forEach((s, n) => {
      const end = n + 1 < starts.length ? starts[n + 1] : data.length;
      const record = data.slice(s, end);
      const icon = record.find((t) => typeof t === 'string' && ICON_RE.test(t)) || '';
      const rankAt = record.findIndex((t) => typeof t === 'string' && RANK_RE.test(t.trim()));
      const elo = rankAt >= 0 ? toNum(record[rankAt + 1]) : NaN;
      out.push({ name: String(record[0]), elo, icon });
    });
    return out;
  };

  const parseJsonText = (text) => {
    const raw = String(text).trim();
    if (!raw) throw new Error('nothing to load');
    try {
      return JSON.parse(raw);
    } catch (e) {
      // not JSON: treat it as a list exported one item per line
      if (raw.indexOf('\n') !== -1) return raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
      throw new Error('that is not valid JSON');
    }
  };

  // ---------- styling helpers ----------
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgba = (hex, a) => { const c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };

  const FONT = '"Fredoka", "Fredoka One", "Segoe UI", Helvetica, Arial, sans-serif';

  const injectStyles = () => {
    if (!document.head || document.getElementById('stageleaderboard-style')) return;
    // load the Fredoka font from Google Fonts
    const font = document.createElement('link');
    font.id = 'stageleaderboard-font';
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap';
    document.head.appendChild(font);
    const style = document.createElement('style');
    style.id = 'stageleaderboard-style';
    style.textContent =
      '@keyframes slbRow{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}' +
      '@keyframes slbPanel{from{opacity:0;transform:translate(-50%,-50%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}';
    document.head.appendChild(style);
  };

  // ---------- drawing ----------
  let panel = null;
  let content = null;

  const ensurePanel = () => {
    if (panel) return;
    injectStyles();
    panel = document.createElement('div');
    panel.style.position = 'absolute';
    panel.style.boxSizing = 'border-box';
    panel.style.overflow = 'hidden';
    panel.style.pointerEvents = 'none';
    panel.style.zIndex = '25';
    panel.style.borderRadius = '14px';
    panel.style.fontFamily = FONT;
    panel.style.color = '#ffffff';
    panel.style.border = '1px solid rgba(255,255,255,0.10)';
    panel.style.boxShadow = '0 8px 24px rgba(0,0,0,0.5)';

    const renderer = vm.renderer;
    if (renderer && renderer.addOverlay) {
      // scales with the stage, so sizes are in 480x360 stage pixels
      renderer.addOverlay(panel, 'scale');
    } else if (renderer && renderer.canvas && renderer.canvas.parentElement) {
      renderer.canvas.parentElement.appendChild(panel);
    }
  };

  const makeIcon = (player, size, ring) => {
    const wrap = document.createElement('div');
    wrap.style.width = size + 'px';
    wrap.style.height = size + 'px';
    wrap.style.flex = '0 0 auto';
    wrap.style.borderRadius = '50%';
    wrap.style.boxSizing = 'border-box';
    wrap.style.border = '2px solid ' + ring;
    wrap.style.overflow = 'hidden';
    wrap.style.background = '#000000';
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.justifyContent = 'center';

    const initial = () => {
      wrap.textContent = player ? String(player.name).trim().charAt(0).toUpperCase() : '';
      wrap.style.fontWeight = '700';
      wrap.style.fontSize = Math.round(size * 0.45) + 'px';
      wrap.style.color = 'rgba(255,255,255,0.9)';
    };

    if (player && player.icon) {
      const img = document.createElement('img');
      img.src = player.icon;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.display = 'block';
      img.addEventListener('error', () => { if (img.remove) img.remove(); initial(); });
      wrap.appendChild(img);
    } else {
      initial();
    }
    return wrap;
  };

  const render = (animate) => {
    ensurePanel();
    const s = panel.style;
    const sw = (vm.runtime && vm.runtime.stageWidth) || 480;
    const sh = (vm.runtime && vm.runtime.stageHeight) || 360;
    s.left = (x + sw / 2) + 'px';
    s.top = (sh / 2 - y) + 'px';
    s.width = width + 'px';
    s.height = height + 'px';
    s.transform = 'translate(-50%, -50%)';
    s.display = visible ? 'block' : 'none';
    s.background = rgba(panelColor, panelOpacity / 100);
    if (animate) s.animation = 'slbPanel 0.35s cubic-bezier(.2,.8,.2,1) both';

    if (content && content.remove) content.remove();
    content = document.createElement('div');
    content.style.width = '100%';
    content.style.height = '100%';
    content.style.boxSizing = 'border-box';
    content.style.padding = '10px 12px 12px';
    content.style.display = 'flex';
    content.style.flexDirection = 'column';

    // header: title on the left, ELO label on the right
    const headerH = Math.max(16, Math.min(26, height * 0.15));
    const head = document.createElement('div');
    head.style.height = headerH + 'px';
    head.style.flex = '0 0 auto';
    head.style.display = 'flex';
    head.style.alignItems = 'center';
    head.style.justifyContent = 'space-between';
    head.style.padding = '0 4px';
    head.style.marginBottom = '6px';
    head.style.borderBottom = '1px solid rgba(255,255,255,0.10)';
    const headTitle = document.createElement('div');
    headTitle.textContent = title;
    headTitle.style.fontWeight = '700';
    headTitle.style.letterSpacing = '2.5px';
    headTitle.style.fontSize = Math.round(headerH * 0.5) + 'px';
    headTitle.style.color = 'rgba(255,255,255,0.92)';
    headTitle.style.whiteSpace = 'nowrap';
    const headLabel = document.createElement('div');
    headLabel.textContent = 'ELO';
    headLabel.style.fontWeight = '600';
    headLabel.style.letterSpacing = '1.5px';
    headLabel.style.fontSize = Math.round(headerH * 0.4) + 'px';
    headLabel.style.color = 'rgba(255,255,255,0.45)';
    head.appendChild(headTitle);
    head.appendChild(headLabel);
    content.appendChild(head);

    // rows
    const ranking = sorted();
    const slots = Math.max(1, Math.min(10, topCount));
    const gap = 5;
    const avail = height - 22 - headerH - 6 - 1;           // padding + header + margin + border
    const rowH = Math.max(16, (avail - gap * (slots - 1)) / slots);
    const nameSize = Math.max(8, Math.min(28, Math.round(rowH * 0.4)));
    const iconSize = Math.max(14, Math.round(rowH - 8));
    const badge = Math.max(14, Math.round(rowH * 0.5));

    const list = document.createElement('div');
    list.style.flex = '1 1 auto';
    list.style.display = 'flex';
    list.style.flexDirection = 'column';
    list.style.gap = gap + 'px';

    for (let i = 0; i < slots; i++) {
      const p = ranking[i];
      const medal = i < 3 ? medals[i] : null;
      const ring = medal || 'rgba(255,255,255,0.28)';

      const row = document.createElement('div');
      row.style.height = rowH + 'px';
      row.style.flex = '0 0 auto';
      row.style.boxSizing = 'border-box';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '9px';
      row.style.padding = '0 12px 0 8px';
      row.style.borderRadius = '11px';
      row.style.border = '1px solid ' + (p ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)');
      row.style.background = '#000000';
      if (animate) row.style.animation = 'slbRow 0.45s cubic-bezier(.2,.8,.2,1) ' + (0.08 * i + 0.05) + 's both';

      const num = document.createElement('div');
      num.textContent = String(i + 1);
      num.style.width = badge + 'px';
      num.style.height = badge + 'px';
      num.style.flex = '0 0 auto';
      num.style.borderRadius = '50%';
      num.style.boxSizing = 'border-box';
      num.style.background = medal || '#000000';
      num.style.border = medal ? 'none' : '1px solid rgba(255,255,255,0.35)';
      num.style.color = medal ? '#000000' : 'rgba(255,255,255,0.85)';
      num.style.fontWeight = '800';
      num.style.fontSize = Math.round(badge * 0.58) + 'px';
      num.style.display = 'flex';
      num.style.alignItems = 'center';
      num.style.justifyContent = 'center';
      row.appendChild(num);

      row.appendChild(makeIcon(p, iconSize, ring));

      const name = document.createElement('div');
      name.textContent = p ? p.name : '—';
      name.style.flex = '1 1 auto';
      name.style.minWidth = '0';
      name.style.overflow = 'hidden';
      name.style.textOverflow = 'ellipsis';
      name.style.whiteSpace = 'nowrap';
      name.style.fontWeight = '600';
      name.style.fontSize = nameSize + 'px';
      name.style.color = p ? '#ffffff' : 'rgba(255,255,255,0.3)';
      row.appendChild(name);

      const elo = document.createElement('div');
      elo.textContent = p ? formatElo(p.elo) : '';
      elo.style.flex = '0 0 auto';
      elo.style.fontWeight = '700';
      elo.style.fontSize = nameSize + 'px';
      elo.style.color = '#ffffff';
      elo.style.fontVariantNumeric = 'tabular-nums';
      row.appendChild(elo);

      list.appendChild(row);
    }
    content.appendChild(list);
    panel.appendChild(content);
  };

  // ---------- the extension ----------
  class StageLeaderboard {
    getInfo() {
      return {
        id: 'stageleaderboard',
        name: 'Leaderboard',
        color1: '#2b2b2b',
        color2: '#222222',
        color3: '#1a1a1a',
        blocks: [
          {
            opcode: 'loadJson',
            blockType: Scratch.BlockType.COMMAND,
            text: 'load leaderboard from json [JSON]',
            arguments: { JSON: { type: Scratch.ArgumentType.STRING, defaultValue: '[{"name":"Mia","elo":4200},{"name":"Leo","elo":9800}]' } }
          },
          {
            opcode: 'noEloMode',
            blockType: Scratch.BlockType.COMMAND,
            text: 'when loading, accounts with no elo are [MODE]',
            arguments: { MODE: { type: Scratch.ArgumentType.STRING, menu: 'noElo', defaultValue: 'shown at 0' } }
          },
          { opcode: 'getStatus', blockType: Scratch.BlockType.REPORTER, text: 'leaderboard status' },
          '---',
          {
            opcode: 'addPlayer',
            blockType: Scratch.BlockType.COMMAND,
            text: 'add player [NAME] with elo [ELO] and icon [ICON]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ELO: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1000 },
              ICON: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            opcode: 'setElo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set elo of [NAME] to [ELO]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ELO: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1500 }
            }
          },
          {
            opcode: 'changeElo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'change elo of [NAME] by [AMOUNT]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              AMOUNT: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 }
            }
          },
          {
            opcode: 'setIcon',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set icon of [NAME] to [ICON]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ICON: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            opcode: 'removePlayer',
            blockType: Scratch.BlockType.COMMAND,
            text: 'remove player [NAME]',
            arguments: { NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' } }
          },
          { opcode: 'clearBoard', blockType: Scratch.BlockType.COMMAND, text: 'clear leaderboard' },
          '---',
          {
            opcode: 'moveTo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'move leaderboard to x: [X] y: [Y]',
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
            }
          },
          {
            opcode: 'setSize',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard width to [W] height to [H]',
            arguments: {
              W: { type: Scratch.ArgumentType.NUMBER, defaultValue: 260 },
              H: { type: Scratch.ArgumentType.NUMBER, defaultValue: 160 }
            }
          },
          { opcode: 'show', blockType: Scratch.BlockType.COMMAND, text: 'show leaderboard' },
          { opcode: 'hide', blockType: Scratch.BlockType.COMMAND, text: 'hide leaderboard' },
          '---',
          {
            opcode: 'setTitle',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard title to [TEXT]',
            arguments: { TEXT: { type: Scratch.ArgumentType.STRING, defaultValue: 'LEADERBOARD' } }
          },
          {
            opcode: 'setTop',
            blockType: Scratch.BlockType.COMMAND,
            text: 'show top [N] players (1-10)',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 3 } }
          },
          {
            opcode: 'setMedals',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set medal colors: gold [GOLD] cheese [CHEESE] metal [METAL]',
            arguments: {
              GOLD: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ffd24a' },
              CHEESE: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ff9f1c' },
              METAL: { type: Scratch.ArgumentType.COLOR, defaultValue: '#aeb8c6' }
            }
          },
          {
            opcode: 'setPanelColor',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard box color to [COLOR]',
            arguments: { COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#000000' } }
          },
          {
            opcode: 'setOpacity',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard box opacity to [PERCENT] %',
            arguments: { PERCENT: { type: Scratch.ArgumentType.NUMBER, defaultValue: 95 } }
          },
          '---',
          {
            opcode: 'nameAt',
            blockType: Scratch.BlockType.REPORTER,
            text: 'player at place [N]',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 } }
          },
          {
            opcode: 'eloAt',
            blockType: Scratch.BlockType.REPORTER,
            text: 'elo at place [N]',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 } }
          },
          {
            opcode: 'placeOf',
            blockType: Scratch.BlockType.REPORTER,
            text: 'place of [NAME]',
            arguments: { NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' } }
          },
          { opcode: 'count', blockType: Scratch.BlockType.REPORTER, text: 'players on leaderboard' }
        ],
        menus: {
          noElo: { acceptReporters: false, items: ['shown at 0', 'skipped'] }
        }
      };
    }

    loadJson(args) {
      try {
        const entries = parseEntries(parseJsonText(args.JSON));
        players.length = 0;
        orderCounter = 0;
        let skipped = 0;
        for (const e of entries) {
          if (!String(e.name).trim()) continue;
          if (!Number.isFinite(e.elo)) {
            if (skipNoElo) { skipped++; continue; }
            e.elo = 0;
          }
          upsert(e.name, e.elo, e.icon);
        }
        status = 'loaded ' + players.length + ' players' + (skipped ? ' (' + skipped + ' skipped, no elo)' : '');
      } catch (err) {
        status = 'error: ' + (err && err.message ? err.message : err);
      }
      render(true);
    }

    noEloMode(args) { skipNoElo = args.MODE === 'skipped'; }
    getStatus() { return status; }

    addPlayer(args) {
      upsert(args.NAME, Cast.toNumber(args.ELO), String(args.ICON).trim());
      render(false);
    }

    setElo(args) {
      const p = find(args.NAME);
      if (p) { p.elo = Cast.toNumber(args.ELO); render(false); }
    }

    changeElo(args) {
      const p = find(args.NAME);
      if (p) { p.elo += Cast.toNumber(args.AMOUNT); render(false); }
    }

    setIcon(args) {
      const p = find(args.NAME);
      if (p) { p.icon = String(args.ICON).trim(); render(false); }
    }

    removePlayer(args) {
      const i = players.findIndex((p) => key(p.name) === key(args.NAME));
      if (i !== -1) { players.splice(i, 1); render(false); }
    }

    clearBoard() { players.length = 0; render(false); }

    moveTo(args) { x = Cast.toNumber(args.X); y = Cast.toNumber(args.Y); render(false); }

    setSize(args) {
      width = Math.max(100, Cast.toNumber(args.W));
      height = Math.max(60, Cast.toNumber(args.H));
      render(false);
    }

    show() { visible = true; render(true); }
    hide() { visible = false; render(false); }

    setTitle(args) { title = String(args.TEXT); render(false); }
    setTop(args) { topCount = Math.max(1, Math.min(10, Math.round(Cast.toNumber(args.N)))); render(false); }
    setMedals(args) { medals = [String(args.GOLD), String(args.CHEESE), String(args.METAL)]; render(false); }
    setPanelColor(args) { panelColor = String(args.COLOR); render(false); }
    setOpacity(args) { panelOpacity = Math.max(0, Math.min(100, Cast.toNumber(args.PERCENT))); render(false); }

    nameAt(args) {
      const p = sorted()[Math.round(Cast.toNumber(args.N)) - 1];
      return p ? p.name : '';
    }

    eloAt(args) {
      const p = sorted()[Math.round(Cast.toNumber(args.N)) - 1];
      return p ? p.elo : 0;
    }

    placeOf(args) {
      const i = sorted().findIndex((p) => key(p.name) === key(args.NAME));
      return i === -1 ? 0 : i + 1;
    }

    count() { return players.length; }
  }

  Scratch.extensions.register(new StageLeaderboard());
})(Scratch);// Stage Leaderboard - an extension for MistWarp / TurboWarp
// A polished black-and-white leaderboard on the stage, in the same style as the Alerts box.
// Players are ranked by ELO only. The top 3 get gold, cheese and metal medals.
// Feed it a JSON array with "load leaderboard from json", or add players one by one.
// You choose the leaderboard's x, y, width and height.
// Load it with: Extensions > Custom Extension > load from file
// (it must run UNSANDBOXED so it can draw on top of the stage).
//
// JSON formats it understands:
//   1. Objects:   [{"name":"Mia","elo":4200,"icon":"https://..."}, ...]
//                 (also accepts username/player, score/rating, image/avatar/pfp)
//   2. Arrays:    [["Mia", 4200, "https://..."], ...]
//   3. Flat list: a whole account list in one array (name, hash, flags, icon, ..., "Wood Type A", 1200, ...).
//                 Each account starts at a name followed by a 64-character hash (the first item always
//                 starts one), the ELO is the number right after the rank ("Wood Type A" ... "Platinum Type B"),
//                 and the icon is the first image link in that account.

(function (Scratch) {
  'use strict';

  if (!Scratch.extensions.unsandboxed) {
    throw new Error('Stage Leaderboard must be loaded as an unsandboxed extension.');
  }

  const vm = Scratch.vm;
  const Cast = Scratch.Cast;

  // ---------- settings ----------
  let x = 0, y = 0;                 // center of the leaderboard, in Scratch coordinates
  let width = 260, height = 160;    // in stage pixels (the stage is 480 x 360)
  let title = 'LEADERBOARD';
  let topCount = 3;
  let visible = true;
  let panelColor = '#000000';
  let panelOpacity = 95;            // percent
  let medals = ['#ffd24a', '#ff9f1c', '#aeb8c6'];   // gold, cheese, metal
  let skipNoElo = false;            // when loading JSON: skip accounts that have no ELO number
  let status = 'ready';

  // ---------- data ----------
  const players = [];               // { name, elo, icon, order }
  let orderCounter = 0;

  const key = (name) => String(name).trim().toLowerCase();
  const find = (name) => players.find((p) => key(p.name) === key(name));
  const sorted = () => players.slice().sort((a, b) => (b.elo - a.elo) || (a.order - b.order));
  const formatElo = (n) => (Number.isFinite(n) ? n.toLocaleString('en-US') : String(n));

  const upsert = (name, elo, icon) => {
    const n = String(name).trim();
    if (!n) return;
    const existing = find(n);
    if (existing) {
      existing.elo = elo;
      if (icon) existing.icon = icon;
    } else {
      players.push({ name: n, elo, icon: icon || '', order: orderCounter++ });
    }
  };

  // ---------- reading JSON ----------
  const RANK_RE = /^(wood|silver|platinum)\s+type\s+[ab]$/i;
  const HASH_RE = /^[0-9a-f]{64}$/i;
  const ICON_RE = /^(data:image\/|https?:\/\/)/i;

  const toNum = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
    return NaN;
  };

  const pick = (obj, names) => {
    for (const k of Object.keys(obj)) if (names.includes(k.toLowerCase())) return obj[k];
    return undefined;
  };

  // returns [{name, elo (NaN if missing), icon}]
  const parseEntries = (data) => {
    if (!Array.isArray(data)) throw new Error('the JSON must be an array');
    if (!data.length) return [];

    // 1. array of objects
    if (data.every((d) => d && typeof d === 'object' && !Array.isArray(d))) {
      return data.map((d) => ({
        name: String(pick(d, ['name', 'username', 'player', 'user']) ?? ''),
        elo: toNum(pick(d, ['elo', 'score', 'rating'])),
        icon: String(pick(d, ['icon', 'image', 'avatar', 'pfp', 'profile']) ?? '')
      }));
    }

    // 2. array of [name, elo, icon] arrays
    if (data.every((d) => Array.isArray(d))) {
      return data.map((d) => ({ name: String(d[0] ?? ''), elo: toNum(d[1]), icon: String(d[2] ?? '') }));
    }

    // 3. one flat list that holds many accounts
    const out = [];
    const starts = [];
    for (let i = 0; i < data.length; i++) {
      if (typeof data[i] !== 'string' || !String(data[i]).trim()) continue;
      if (i === 0 || HASH_RE.test(String(data[i + 1]))) starts.push(i);
    }
    starts.forEach((s, n) => {
      const end = n + 1 < starts.length ? starts[n + 1] : data.length;
      const record = data.slice(s, end);
      const icon = record.find((t) => typeof t === 'string' && ICON_RE.test(t)) || '';
      const rankAt = record.findIndex((t) => typeof t === 'string' && RANK_RE.test(t.trim()));
      const elo = rankAt >= 0 ? toNum(record[rankAt + 1]) : NaN;
      out.push({ name: String(record[0]), elo, icon });
    });
    return out;
  };

  const parseJsonText = (text) => {
    const raw = String(text).trim();
    if (!raw) throw new Error('nothing to load');
    try {
      return JSON.parse(raw);
    } catch (e) {
      // not JSON: treat it as a list exported one item per line
      if (raw.indexOf('\n') !== -1) return raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
      throw new Error('that is not valid JSON');
    }
  };

  // ---------- styling helpers ----------
  const hexToRgb = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return [0, 0, 0];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgba = (hex, a) => { const c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };

  const FONT = '"Fredoka", "Fredoka One", "Segoe UI", Helvetica, Arial, sans-serif';

  const injectStyles = () => {
    if (!document.head || document.getElementById('stageleaderboard-style')) return;
    // load the Fredoka font from Google Fonts
    const font = document.createElement('link');
    font.id = 'stageleaderboard-font';
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&display=swap';
    document.head.appendChild(font);
    const style = document.createElement('style');
    style.id = 'stageleaderboard-style';
    style.textContent =
      '@keyframes slbRow{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}' +
      '@keyframes slbPanel{from{opacity:0;transform:translate(-50%,-50%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}';
    document.head.appendChild(style);
  };

  // ---------- drawing ----------
  let panel = null;
  let content = null;

  const ensurePanel = () => {
    if (panel) return;
    injectStyles();
    panel = document.createElement('div');
    panel.style.position = 'absolute';
    panel.style.boxSizing = 'border-box';
    panel.style.overflow = 'hidden';
    panel.style.pointerEvents = 'none';
    panel.style.zIndex = '25';
    panel.style.borderRadius = '14px';
    panel.style.fontFamily = FONT;
    panel.style.color = '#ffffff';
    panel.style.border = '1px solid rgba(255,255,255,0.10)';
    panel.style.boxShadow = '0 8px 24px rgba(0,0,0,0.5)';

    const renderer = vm.renderer;
    if (renderer && renderer.addOverlay) {
      // scales with the stage, so sizes are in 480x360 stage pixels
      renderer.addOverlay(panel, 'scale');
    } else if (renderer && renderer.canvas && renderer.canvas.parentElement) {
      renderer.canvas.parentElement.appendChild(panel);
    }
  };

  const makeIcon = (player, size, ring) => {
    const wrap = document.createElement('div');
    wrap.style.width = size + 'px';
    wrap.style.height = size + 'px';
    wrap.style.flex = '0 0 auto';
    wrap.style.borderRadius = '50%';
    wrap.style.boxSizing = 'border-box';
    wrap.style.border = '2px solid ' + ring;
    wrap.style.overflow = 'hidden';
    wrap.style.background = '#000000';
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.justifyContent = 'center';

    const initial = () => {
      wrap.textContent = player ? String(player.name).trim().charAt(0).toUpperCase() : '';
      wrap.style.fontWeight = '700';
      wrap.style.fontSize = Math.round(size * 0.45) + 'px';
      wrap.style.color = 'rgba(255,255,255,0.9)';
    };

    if (player && player.icon) {
      const img = document.createElement('img');
      img.src = player.icon;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.display = 'block';
      img.addEventListener('error', () => { if (img.remove) img.remove(); initial(); });
      wrap.appendChild(img);
    } else {
      initial();
    }
    return wrap;
  };

  const render = (animate) => {
    ensurePanel();
    const s = panel.style;
    const sw = (vm.runtime && vm.runtime.stageWidth) || 480;
    const sh = (vm.runtime && vm.runtime.stageHeight) || 360;
    s.left = (x + sw / 2) + 'px';
    s.top = (sh / 2 - y) + 'px';
    s.width = width + 'px';
    s.height = height + 'px';
    s.transform = 'translate(-50%, -50%)';
    s.display = visible ? 'block' : 'none';
    s.background = rgba(panelColor, panelOpacity / 100);
    if (animate) s.animation = 'slbPanel 0.35s cubic-bezier(.2,.8,.2,1) both';

    if (content && content.remove) content.remove();
    content = document.createElement('div');
    content.style.width = '100%';
    content.style.height = '100%';
    content.style.boxSizing = 'border-box';
    content.style.padding = '10px 12px 12px';
    content.style.display = 'flex';
    content.style.flexDirection = 'column';

    // header: title on the left, ELO label on the right
    const headerH = Math.max(16, Math.min(26, height * 0.15));
    const head = document.createElement('div');
    head.style.height = headerH + 'px';
    head.style.flex = '0 0 auto';
    head.style.display = 'flex';
    head.style.alignItems = 'center';
    head.style.justifyContent = 'space-between';
    head.style.padding = '0 4px';
    head.style.marginBottom = '6px';
    head.style.borderBottom = '1px solid rgba(255,255,255,0.10)';
    const headTitle = document.createElement('div');
    headTitle.textContent = title;
    headTitle.style.fontWeight = '700';
    headTitle.style.letterSpacing = '2.5px';
    headTitle.style.fontSize = Math.round(headerH * 0.5) + 'px';
    headTitle.style.color = 'rgba(255,255,255,0.92)';
    headTitle.style.whiteSpace = 'nowrap';
    const headLabel = document.createElement('div');
    headLabel.textContent = 'ELO';
    headLabel.style.fontWeight = '600';
    headLabel.style.letterSpacing = '1.5px';
    headLabel.style.fontSize = Math.round(headerH * 0.4) + 'px';
    headLabel.style.color = 'rgba(255,255,255,0.45)';
    head.appendChild(headTitle);
    head.appendChild(headLabel);
    content.appendChild(head);

    // rows
    const ranking = sorted();
    const slots = Math.max(1, Math.min(10, topCount));
    const gap = 5;
    const avail = height - 22 - headerH - 6 - 1;           // padding + header + margin + border
    const rowH = Math.max(16, (avail - gap * (slots - 1)) / slots);
    const nameSize = Math.max(8, Math.min(28, Math.round(rowH * 0.4)));
    const iconSize = Math.max(14, Math.round(rowH - 8));
    const badge = Math.max(14, Math.round(rowH * 0.5));

    const list = document.createElement('div');
    list.style.flex = '1 1 auto';
    list.style.display = 'flex';
    list.style.flexDirection = 'column';
    list.style.gap = gap + 'px';

    for (let i = 0; i < slots; i++) {
      const p = ranking[i];
      const medal = i < 3 ? medals[i] : null;
      const ring = medal || 'rgba(255,255,255,0.28)';

      const row = document.createElement('div');
      row.style.height = rowH + 'px';
      row.style.flex = '0 0 auto';
      row.style.boxSizing = 'border-box';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '9px';
      row.style.padding = '0 12px 0 8px';
      row.style.borderRadius = '11px';
      row.style.border = '1px solid ' + (p ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)');
      row.style.background = '#000000';
      if (animate) row.style.animation = 'slbRow 0.45s cubic-bezier(.2,.8,.2,1) ' + (0.08 * i + 0.05) + 's both';

      const num = document.createElement('div');
      num.textContent = String(i + 1);
      num.style.width = badge + 'px';
      num.style.height = badge + 'px';
      num.style.flex = '0 0 auto';
      num.style.borderRadius = '50%';
      num.style.boxSizing = 'border-box';
      num.style.background = medal || '#000000';
      num.style.border = medal ? 'none' : '1px solid rgba(255,255,255,0.35)';
      num.style.color = medal ? '#000000' : 'rgba(255,255,255,0.85)';
      num.style.fontWeight = '800';
      num.style.fontSize = Math.round(badge * 0.58) + 'px';
      num.style.display = 'flex';
      num.style.alignItems = 'center';
      num.style.justifyContent = 'center';
      row.appendChild(num);

      row.appendChild(makeIcon(p, iconSize, ring));

      const name = document.createElement('div');
      name.textContent = p ? p.name : '—';
      name.style.flex = '1 1 auto';
      name.style.minWidth = '0';
      name.style.overflow = 'hidden';
      name.style.textOverflow = 'ellipsis';
      name.style.whiteSpace = 'nowrap';
      name.style.fontWeight = '600';
      name.style.fontSize = nameSize + 'px';
      name.style.color = p ? '#ffffff' : 'rgba(255,255,255,0.3)';
      row.appendChild(name);

      const elo = document.createElement('div');
      elo.textContent = p ? formatElo(p.elo) : '';
      elo.style.flex = '0 0 auto';
      elo.style.fontWeight = '700';
      elo.style.fontSize = nameSize + 'px';
      elo.style.color = '#ffffff';
      elo.style.fontVariantNumeric = 'tabular-nums';
      row.appendChild(elo);

      list.appendChild(row);
    }
    content.appendChild(list);
    panel.appendChild(content);
  };

  // ---------- the extension ----------
  class StageLeaderboard {
    getInfo() {
      return {
        id: 'stageleaderboard',
        name: 'Leaderboard',
        color1: '#2b2b2b',
        color2: '#222222',
        color3: '#1a1a1a',
        blocks: [
          {
            opcode: 'loadJson',
            blockType: Scratch.BlockType.COMMAND,
            text: 'load leaderboard from json [JSON]',
            arguments: { JSON: { type: Scratch.ArgumentType.STRING, defaultValue: '[{"name":"Mia","elo":4200},{"name":"Leo","elo":9800}]' } }
          },
          {
            opcode: 'noEloMode',
            blockType: Scratch.BlockType.COMMAND,
            text: 'when loading, accounts with no elo are [MODE]',
            arguments: { MODE: { type: Scratch.ArgumentType.STRING, menu: 'noElo', defaultValue: 'shown at 0' } }
          },
          { opcode: 'getStatus', blockType: Scratch.BlockType.REPORTER, text: 'leaderboard status' },
          '---',
          {
            opcode: 'addPlayer',
            blockType: Scratch.BlockType.COMMAND,
            text: 'add player [NAME] with elo [ELO] and icon [ICON]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ELO: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1000 },
              ICON: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            opcode: 'setElo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set elo of [NAME] to [ELO]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ELO: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1500 }
            }
          },
          {
            opcode: 'changeElo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'change elo of [NAME] by [AMOUNT]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              AMOUNT: { type: Scratch.ArgumentType.NUMBER, defaultValue: 100 }
            }
          },
          {
            opcode: 'setIcon',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set icon of [NAME] to [ICON]',
            arguments: {
              NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' },
              ICON: { type: Scratch.ArgumentType.STRING, defaultValue: '' }
            }
          },
          {
            opcode: 'removePlayer',
            blockType: Scratch.BlockType.COMMAND,
            text: 'remove player [NAME]',
            arguments: { NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' } }
          },
          { opcode: 'clearBoard', blockType: Scratch.BlockType.COMMAND, text: 'clear leaderboard' },
          '---',
          {
            opcode: 'moveTo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'move leaderboard to x: [X] y: [Y]',
            arguments: {
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
            }
          },
          {
            opcode: 'setSize',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard width to [W] height to [H]',
            arguments: {
              W: { type: Scratch.ArgumentType.NUMBER, defaultValue: 260 },
              H: { type: Scratch.ArgumentType.NUMBER, defaultValue: 160 }
            }
          },
          { opcode: 'show', blockType: Scratch.BlockType.COMMAND, text: 'show leaderboard' },
          { opcode: 'hide', blockType: Scratch.BlockType.COMMAND, text: 'hide leaderboard' },
          '---',
          {
            opcode: 'setTitle',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard title to [TEXT]',
            arguments: { TEXT: { type: Scratch.ArgumentType.STRING, defaultValue: 'LEADERBOARD' } }
          },
          {
            opcode: 'setTop',
            blockType: Scratch.BlockType.COMMAND,
            text: 'show top [N] players (1-10)',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 3 } }
          },
          {
            opcode: 'setMedals',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set medal colors: gold [GOLD] cheese [CHEESE] metal [METAL]',
            arguments: {
              GOLD: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ffd24a' },
              CHEESE: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ff9f1c' },
              METAL: { type: Scratch.ArgumentType.COLOR, defaultValue: '#aeb8c6' }
            }
          },
          {
            opcode: 'setPanelColor',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard box color to [COLOR]',
            arguments: { COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#000000' } }
          },
          {
            opcode: 'setOpacity',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set leaderboard box opacity to [PERCENT] %',
            arguments: { PERCENT: { type: Scratch.ArgumentType.NUMBER, defaultValue: 95 } }
          },
          '---',
          {
            opcode: 'nameAt',
            blockType: Scratch.BlockType.REPORTER,
            text: 'player at place [N]',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 } }
          },
          {
            opcode: 'eloAt',
            blockType: Scratch.BlockType.REPORTER,
            text: 'elo at place [N]',
            arguments: { N: { type: Scratch.ArgumentType.NUMBER, defaultValue: 1 } }
          },
          {
            opcode: 'placeOf',
            blockType: Scratch.BlockType.REPORTER,
            text: 'place of [NAME]',
            arguments: { NAME: { type: Scratch.ArgumentType.STRING, defaultValue: 'Player1' } }
          },
          { opcode: 'count', blockType: Scratch.BlockType.REPORTER, text: 'players on leaderboard' }
        ],
        menus: {
          noElo: { acceptReporters: false, items: ['shown at 0', 'skipped'] }
        }
      };
    }

    loadJson(args) {
      try {
        const entries = parseEntries(parseJsonText(args.JSON));
        players.length = 0;
        orderCounter = 0;
        let skipped = 0;
        for (const e of entries) {
          if (!String(e.name).trim()) continue;
          if (!Number.isFinite(e.elo)) {
            if (skipNoElo) { skipped++; continue; }
            e.elo = 0;
          }
          upsert(e.name, e.elo, e.icon);
        }
        status = 'loaded ' + players.length + ' players' + (skipped ? ' (' + skipped + ' skipped, no elo)' : '');
      } catch (err) {
        status = 'error: ' + (err && err.message ? err.message : err);
      }
      render(true);
    }

    noEloMode(args) { skipNoElo = args.MODE === 'skipped'; }
    getStatus() { return status; }

    addPlayer(args) {
      upsert(args.NAME, Cast.toNumber(args.ELO), String(args.ICON).trim());
      render(false);
    }

    setElo(args) {
      const p = find(args.NAME);
      if (p) { p.elo = Cast.toNumber(args.ELO); render(false); }
    }

    changeElo(args) {
      const p = find(args.NAME);
      if (p) { p.elo += Cast.toNumber(args.AMOUNT); render(false); }
    }

    setIcon(args) {
      const p = find(args.NAME);
      if (p) { p.icon = String(args.ICON).trim(); render(false); }
    }

    removePlayer(args) {
      const i = players.findIndex((p) => key(p.name) === key(args.NAME));
      if (i !== -1) { players.splice(i, 1); render(false); }
    }

    clearBoard() { players.length = 0; render(false); }

    moveTo(args) { x = Cast.toNumber(args.X); y = Cast.toNumber(args.Y); render(false); }

    setSize(args) {
      width = Math.max(100, Cast.toNumber(args.W));
      height = Math.max(60, Cast.toNumber(args.H));
      render(false);
    }

    show() { visible = true; render(true); }
    hide() { visible = false; render(false); }

    setTitle(args) { title = String(args.TEXT); render(false); }
    setTop(args) { topCount = Math.max(1, Math.min(10, Math.round(Cast.toNumber(args.N)))); render(false); }
    setMedals(args) { medals = [String(args.GOLD), String(args.CHEESE), String(args.METAL)]; render(false); }
    setPanelColor(args) { panelColor = String(args.COLOR); render(false); }
    setOpacity(args) { panelOpacity = Math.max(0, Math.min(100, Cast.toNumber(args.PERCENT))); render(false); }

    nameAt(args) {
      const p = sorted()[Math.round(Cast.toNumber(args.N)) - 1];
      return p ? p.name : '';
    }

    eloAt(args) {
      const p = sorted()[Math.round(Cast.toNumber(args.N)) - 1];
      return p ? p.elo : 0;
    }

    placeOf(args) {
      const i = sorted().findIndex((p) => key(p.name) === key(args.NAME));
      return i === -1 ? 0 : i + 1;
    }

    count() { return players.length; }
  }

  Scratch.extensions.register(new StageLeaderboard());
})(Scratch);