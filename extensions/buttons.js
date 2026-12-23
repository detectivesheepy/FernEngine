// Stage Buttons - an extension for MistWarp / TurboWarp and Modified for FernEngine
// Place clickable buttons on the stage, styled like the Notifications extension
// (dark rounded box with a colored stripe on the left). Put your own scripts under
// "when button [id] is clicked" to decide what each button does.
// Load it with: Extensions > Custom Extension > load from file
// (it must run UNSANDBOXED so it can draw on top of the stage).

(function (Scratch) {
  'use strict';

  if (!Scratch.extensions.unsandboxed) {
    throw new Error('Stage Buttons must be loaded as an unsandboxed extension.');
  }

  const vm = Scratch.vm;
  const Cast = Scratch.Cast;

  const TYPE_COLORS = {
    info: '#3b9cff',
    success: '#3ddc84',
    warning: '#ffb02e',
    error: '#ff5252'
  };

  const CLICK_WINDOW_MS = 100;    // how long a click stays "active" so scripts can see it

  // ---------- state ----------
  const buttons = new Map();      // id -> button record
  let lastClicked = '';
  let container = null;

  const hexToRgba = (hex, alpha) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return 'rgba(30,30,30,' + alpha + ')';
    const n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  };

  const stageSize = () => ({
    w: (vm.runtime && vm.runtime.stageWidth) || 480,
    h: (vm.runtime && vm.runtime.stageHeight) || 360
  });

  // The buttons live on the page itself, above every other panel, and follow the stage around.
  let pressing = false;   // never move the layer in the middle of a click

  const follow = () => {
    requestAnimationFrame(follow);
    if (!buttons.size) { container.style.display = 'none'; return; }
    const canvas = vm.renderer && vm.renderer.canvas;
    const r = canvas && canvas.getBoundingClientRect();
    if (!r || !r.width || !r.height) { container.style.display = 'none'; return; }
    const { w, h } = stageSize();
    const s = container.style;
    s.display = 'block';
    s.left = r.left + 'px';
    s.top = r.top + 'px';
    s.width = w + 'px';     // sizes stay in 480x360 stage pixels and are scaled to fit
    s.height = h + 'px';
    s.transform = 'scale(' + r.width / w + ',' + r.height / h + ')';
    // stay last on the page, so a panel with the same z-index cannot cover the buttons
    const parent = document.fullscreenElement || document.body;
    if (!pressing && parent.lastElementChild !== container) parent.appendChild(container);
  };

  const ensureContainer = () => {
    if (container) return;
    container = document.createElement('div');
    const s = container.style;
    s.position = 'fixed';
    s.transformOrigin = '0 0';
    s.pointerEvents = 'none';   // only the buttons themselves catch clicks
    s.zIndex = '2147483647';    // the highest there is
    container.addEventListener('pointerdown', () => { pressing = true; }, true);
    window.addEventListener('pointerup', () => { setTimeout(() => { pressing = false; }, 0); }, true);
    window.addEventListener('pointercancel', () => { pressing = false; }, true);
    document.body.appendChild(container);
    follow();
  };

  // ---------- drawing one button ----------
  const render = (b) => {
    const s = b.el.style;
    const { w, h } = stageSize();
    b.el.textContent = b.text;
    s.left = (b.x + w / 2) + 'px';
    s.top = (h / 2 - b.y) + 'px';
    s.minWidth = b.width > 0 ? b.width + 'px' : '0';
    s.fontSize = b.textSize + 'px';
    s.color = b.textColor;
    s.borderLeft = '4px solid ' + b.accent;
    s.background = hexToRgba(b.bg, 0.9);
    s.display = b.visible ? 'block' : 'none';
    s.opacity = b.enabled ? '1' : '0.45';
    s.cursor = b.enabled ? 'pointer' : 'default';
    s.pointerEvents = b.enabled ? 'auto' : 'none';
  };

  const createButton = (id, text, x, y) => {
    ensureContainer();
    removeButton(id);

    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.transform = 'translate(-50%, -50%)';
    el.style.boxSizing = 'border-box';
    el.style.maxWidth = '90%';
    el.style.padding = '8px 14px';
    el.style.borderRadius = '8px';
    el.style.fontFamily = '"Helvetica Neue", Helvetica, Arial, sans-serif';
    el.style.lineHeight = '1.3';
    el.style.fontWeight = '600';
    el.style.textAlign = 'center';
    el.style.whiteSpace = 'nowrap';
    el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.35)';
    el.style.userSelect = 'none';
    el.style.transition = 'filter 0.12s ease, box-shadow 0.12s ease';

    const b = {
      id, el, text, x, y,
      width: 0, textSize: 16,
      textColor: '#ffffff', bg: '#1e1e1e', accent: TYPE_COLORS.info,
      visible: true, enabled: true,
      clicks: 0, activeUntil: 0
    };

    // hover and press feedback, like a Roblox menu button
    el.addEventListener('mouseenter', () => { el.style.filter = 'brightness(1.25)'; });
    el.addEventListener('mouseleave', () => { el.style.filter = 'none'; el.style.transform = 'translate(-50%, -50%)'; });
    // keep clicks away from the project so sprites under the button don't also get clicked
    const swallow = (e) => { e.stopPropagation(); };
    el.addEventListener('mousedown', (e) => { swallow(e); el.style.transform = 'translate(-50%, -50%) scale(0.96)'; });
    el.addEventListener('mouseup', (e) => { swallow(e); el.style.transform = 'translate(-50%, -50%)'; });
    el.addEventListener('pointerdown', swallow);
    el.addEventListener('touchstart', swallow);
    el.addEventListener('click', (e) => {
      swallow(e);
      if (!b.enabled) return;
      b.clicks++;
      b.activeUntil = performance.now() + CLICK_WINDOW_MS;
      lastClicked = b.id;
    });

    container.appendChild(el);
    buttons.set(id, b);
    render(b);
    return b;
  };

  const removeButton = (id) => {
    const b = buttons.get(id);
    if (!b) return;
    if (b.el.remove) b.el.remove();
    buttons.delete(id);
  };

  const get = (id) => buttons.get(String(id).trim());

  // ---------- the extension ----------
  class StageButtons {
    getInfo() {
      return {
        id: 'stagebuttons',
        name: 'Buttons',
        color1: '#2f9e6e',
        color2: '#278a5e',
        color3: '#1f764f',
        blocks: [
          {
            opcode: 'addButton',
            blockType: Scratch.BlockType.COMMAND,
            text: 'add button [ID] saying [TEXT] at x: [X] y: [Y]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, defaultValue: 'play' },
              TEXT: { type: Scratch.ArgumentType.STRING, defaultValue: 'Play' },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
            }
          },
          {
            opcode: 'whenClicked',
            blockType: Scratch.BlockType.HAT,
            text: 'when button [ID] is clicked',
            isEdgeActivated: true,
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' }
            }
          },
          {
            opcode: 'removeBtn',
            blockType: Scratch.BlockType.COMMAND,
            text: 'remove button [ID]',
            arguments: { ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' } }
          },
          { opcode: 'removeAll', blockType: Scratch.BlockType.COMMAND, text: 'remove all buttons' },
          '---',
          {
            opcode: 'setText',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] text to [TEXT]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              TEXT: { type: Scratch.ArgumentType.STRING, defaultValue: 'Play' }
            }
          },
          {
            opcode: 'moveTo',
            blockType: Scratch.BlockType.COMMAND,
            text: 'move button [ID] to x: [X] y: [Y]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              X: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 },
              Y: { type: Scratch.ArgumentType.NUMBER, defaultValue: 0 }
            }
          },
          {
            opcode: 'setState',
            blockType: Scratch.BlockType.COMMAND,
            text: 'make button [ID] [STATE]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              STATE: { type: Scratch.ArgumentType.STRING, menu: 'states', defaultValue: 'hidden' }
            }
          },
          '---',
          {
            opcode: 'setStyle',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] stripe to [TYPE]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              TYPE: { type: Scratch.ArgumentType.STRING, menu: 'types', defaultValue: 'success' }
            }
          },
          {
            opcode: 'setAccent',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] stripe color to [COLOR]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#3b9cff' }
            }
          },
          {
            opcode: 'setBg',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] background color to [COLOR]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#1e1e1e' }
            }
          },
          {
            opcode: 'setTextColor',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] text color to [COLOR]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              COLOR: { type: Scratch.ArgumentType.COLOR, defaultValue: '#ffffff' }
            }
          },
          {
            opcode: 'setTextSize',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] text size to [SIZE]',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              SIZE: { type: Scratch.ArgumentType.NUMBER, defaultValue: 16 }
            }
          },
          {
            opcode: 'setWidth',
            blockType: Scratch.BlockType.COMMAND,
            text: 'set button [ID] minimum width to [WIDTH] (0 = fit text)',
            arguments: {
              ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' },
              WIDTH: { type: Scratch.ArgumentType.NUMBER, defaultValue: 120 }
            }
          },
          '---',
          {
            opcode: 'exists',
            blockType: Scratch.BlockType.BOOLEAN,
            text: 'button [ID] exists?',
            arguments: { ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' } }
          },
          {
            opcode: 'clickCount',
            blockType: Scratch.BlockType.REPORTER,
            text: 'times button [ID] was clicked',
            arguments: { ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' } }
          },
          {
            opcode: 'resetClicks',
            blockType: Scratch.BlockType.COMMAND,
            text: 'reset click count of button [ID]',
            arguments: { ID: { type: Scratch.ArgumentType.STRING, menu: 'ids', defaultValue: 'play' } }
          },
          { opcode: 'getLast', blockType: Scratch.BlockType.REPORTER, text: 'last button clicked' }
        ],
        menus: {
          ids: { acceptReporters: true, items: 'getIds' },
          states: { acceptReporters: false, items: ['shown', 'hidden', 'enabled', 'disabled'] },
          types: { acceptReporters: false, items: ['info', 'success', 'warning', 'error'] }
        }
      };
    }

    getIds() {
      const ids = Array.from(buttons.keys());
      return ids.length ? ids : ['play'];
    }

    addButton(args) {
      createButton(String(args.ID).trim(), String(args.TEXT), Cast.toNumber(args.X), Cast.toNumber(args.Y));
    }

    whenClicked(args) {
      const b = get(args.ID);
      return !!b && performance.now() < b.activeUntil;
    }

    removeBtn(args) { removeButton(String(args.ID).trim()); }
    removeAll() { Array.from(buttons.keys()).forEach(removeButton); }

    setText(args) { const b = get(args.ID); if (b) { b.text = String(args.TEXT); render(b); } }

    moveTo(args) {
      const b = get(args.ID);
      if (b) { b.x = Cast.toNumber(args.X); b.y = Cast.toNumber(args.Y); render(b); }
    }

    setState(args) {
      const b = get(args.ID);
      if (!b) return;
      switch (args.STATE) {
        case 'shown': b.visible = true; break;
        case 'hidden': b.visible = false; break;
        case 'enabled': b.enabled = true; break;
        case 'disabled': b.enabled = false; break;
      }
      render(b);
    }

    setStyle(args) {
      const b = get(args.ID);
      if (b && TYPE_COLORS[args.TYPE]) { b.accent = TYPE_COLORS[args.TYPE]; render(b); }
    }
    setAccent(args) { const b = get(args.ID); if (b) { b.accent = String(args.COLOR); render(b); } }
    setBg(args) { const b = get(args.ID); if (b) { b.bg = String(args.COLOR); render(b); } }
    setTextColor(args) { const b = get(args.ID); if (b) { b.textColor = String(args.COLOR); render(b); } }
    setTextSize(args) { const b = get(args.ID); if (b) { b.textSize = Math.max(4, Cast.toNumber(args.SIZE)); render(b); } }
    setWidth(args) { const b = get(args.ID); if (b) { b.width = Math.max(0, Cast.toNumber(args.WIDTH)); render(b); } }

    exists(args) { return buttons.has(String(args.ID).trim()); }
    clickCount(args) { const b = get(args.ID); return b ? b.clicks : 0; }
    resetClicks(args) { const b = get(args.ID); if (b) b.clicks = 0; }
    getLast() { return lastClicked; }
  }

  Scratch.extensions.register(new StageButtons());
})(Scratch);