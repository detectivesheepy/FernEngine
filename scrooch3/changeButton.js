(function () {
  function installTargetStretchCompatibility() {
    const runtime = window.vm?.runtime;
    if (!runtime) return false;

    const patchTarget = (target) => {
      if (!target || typeof target !== "object") return;
      if (typeof target.setSize === "function" && !target.setSize.__fernStretchCompatible) {
        const originalSetSize = target.setSize;
        const wrappedSetSize = function (size) {
          originalSetSize.call(this, size);
          if (typeof this.setStretch === "function" && this.stretch) {
            this.setStretch(this.stretch[0], this.stretch[1]);
          }
        };
        wrappedSetSize.__fernStretchCompatible = true;
        target.setSize = wrappedSetSize;
      }
      if (typeof target.setStretch !== "function") {
        target.setStretch = function (x, y) {
          const stretchX = Number.isFinite(Number(x)) ? Number(x) : (this.stretch?.[0] ?? 100);
          const stretchY = Number.isFinite(Number(y)) ? Number(y) : (this.stretch?.[1] ?? 100);
          this.stretch = [stretchX, stretchY];
          const drawable = this.drawableID !== undefined
            ? window.vm?.renderer?._allDrawables?.[this.drawableID]
            : null;
          if (drawable) {
            const size = this.size ?? 100;
            drawable.updateScale([
              (size / 100) * (stretchX / 100),
              (size / 100) * (stretchY / 100)
            ]);
          } else if (typeof this.updateAllDrawableProperties === "function") {
            this.updateAllDrawableProperties();
          }
        };
      }
    };

    for (const target of runtime.targets || []) patchTarget(target);
    for (const prototype of [
      runtime.targets?.[0]?.constructor?.prototype,
      runtime.targets?.[1]?.constructor?.prototype
    ]) {
      if (prototype && typeof prototype.setSize === "function" && !prototype.setSize.__fernStretchCompatible) {
        const originalSetSize = prototype.setSize;
        const wrappedSetSize = function (size) {
          originalSetSize.call(this, size);
          if (typeof this.setStretch === "function" && this.stretch) {
            this.setStretch(this.stretch[0], this.stretch[1]);
          }
        };
        wrappedSetSize.__fernStretchCompatible = true;
        prototype.setSize = wrappedSetSize;
      }
      if (prototype && typeof prototype.setStretch !== "function") {
        prototype.setStretch = function (x, y) {
          const stretchX = Number.isFinite(Number(x)) ? Number(x) : (this.stretch?.[0] ?? 100);
          const stretchY = Number.isFinite(Number(y)) ? Number(y) : (this.stretch?.[1] ?? 100);
          this.stretch = [stretchX, stretchY];
          const drawable = this.drawableID !== undefined
            ? window.vm?.renderer?._allDrawables?.[this.drawableID]
            : null;
          if (drawable) {
            const size = this.size ?? 100;
            drawable.updateScale([
              (size / 100) * (stretchX / 100),
              (size / 100) * (stretchY / 100)
            ]);
          }
        };
      }
    }

    return true;
  }

  installTargetStretchCompatibility();

  function findStageElement() {
    return document.querySelector('[class*="stage_stage_"]')
      || document.querySelector('[class*="stage-canvas-wrapper"]')
      || document.querySelector('canvas')?.parentElement;
  }

  function installRendererOverlaySupport() {
    const renderer = window.vm?.renderer;
    if (!renderer) return false;

    if (!renderer.__fernOverlayCompatibility) {
      renderer.__fernOverlayCompatibility = true;
      renderer._fernOverlays = new Map();

      renderer.addOverlay = function (element, mode) {
        const stage = findStageElement();
        if (!stage) return null;

        stage.style.position = "relative";
        element.dataset.fernOverlayMode = mode || "manual";
        element.style.position = "absolute";
        element.style.zIndex = "20";

        let host = null;
        if ((mode || "manual") === "scale-centered") {
          host = document.createElement("div");
          host.dataset.fernOverlayHost = "true";
          host.style.position = "absolute";
          host.style.left = "50%";
          host.style.top = "50%";
          host.style.width = "0";
          host.style.height = "0";
          host.style.zIndex = "20";
          host.appendChild(element);
          stage.appendChild(host);
        } else {
          stage.appendChild(element);
        }

        const overlay = {
          element,
          host,
          mode: mode || "manual"
        };
        overlay.mode = mode || "manual";
        renderer._fernOverlays.set(element, overlay);
        return overlay;
      };

      renderer.removeOverlay = function (element) {
        const overlay = renderer._fernOverlays.get(element);
        if (overlay?.host?.parentElement) {
          overlay.host.parentElement.removeChild(overlay.host);
        } else if (element?.parentElement) {
          element.parentElement.removeChild(element);
        }
        renderer._fernOverlays.delete(element);
      };

      renderer._updateOverlays = function () {
        const stage = findStageElement();
        if (!stage) return;

        stage.style.position = "relative";
        for (const overlay of renderer._fernOverlays.values()) {
          overlay.mode = overlay.mode || "manual";
          if (overlay.mode === "scale-centered") {
            if (!overlay.host?.isConnected) {
              overlay.host = document.createElement("div");
              overlay.host.dataset.fernOverlayHost = "true";
              overlay.host.style.position = "absolute";
              overlay.host.style.left = "50%";
              overlay.host.style.top = "50%";
              overlay.host.style.width = "0";
              overlay.host.style.height = "0";
              overlay.host.style.zIndex = "20";
            }
            if (overlay.element.parentElement !== overlay.host) {
              overlay.host.appendChild(overlay.element);
            }
            if (overlay.host.parentElement !== stage) stage.appendChild(overlay.host);
          } else {
            if (overlay.host?.parentElement) overlay.host.parentElement.removeChild(overlay.host);
            overlay.host = null;
            if (overlay.element.parentElement !== stage) stage.appendChild(overlay.element);
          }
        }
      };
    } else {
      renderer._updateOverlays?.();
    }

    return true;
  }

  installRendererOverlaySupport();
  function installUnsandboxedAPICompatibility() {
    if (!window.Scratch) return false;

    if (window.Scratch.extensions) {
      window.Scratch.extensions.isPenguinMod = false;
    }

    window.Scratch.gui = {
      getBlockly: () => Promise.resolve(window.ScratchBlocks || window.Blockly),
      getVM: () => window.vm,
      getRenderer: () => window.vm?.renderer,
      getReduxStore: () => window.ReduxStore,
      refreshWorkspace: () => window.vm?.refreshWorkspace?.()
    };

    window.Scratch.canOpenWindow = () => Promise.resolve(true);
    window.Scratch.openWindow = (url, name) => {
      const opened = window.open(url, name || "_blank");
      return opened ? Promise.resolve(opened) : Promise.reject(new Error("Window was blocked"));
    };
    window.Scratch.canRedirect = () => Promise.resolve(true);
    window.Scratch.redirect = (url) => {
      window.location.assign(url);
      return Promise.resolve();
    };
    window.Scratch.canRecordAudio = () => Promise.resolve(!!navigator.mediaDevices?.getUserMedia);
    window.Scratch.canRecordVideo = () => Promise.resolve(!!navigator.mediaDevices?.getUserMedia);
    window.Scratch.canReadClipboard = () => Promise.resolve(!!navigator.clipboard);
    window.Scratch.canNotify = () => Promise.resolve("Notification" in window);
    window.Scratch.canGeolocate = () => Promise.resolve("geolocation" in navigator);
    window.Scratch.canEmbed = (url) => Promise.resolve(/^(https?:\/\/|data:text\/html(?:[;,])|blob:)/i.test(String(url || "")));
    window.Scratch.canDownload = () => Promise.resolve(true);
    window.Scratch.download = (url, name) => {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name || "download";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return Promise.resolve();
    };

    installTargetStretchCompatibility();
    return true;
  }

  installUnsandboxedAPICompatibility();
  function installCustomExtensionButtonCallbacks() {
    const blocks = window.ScratchBlocks;
    const workspace = blocks?.getMainWorkspace?.();
    const flyout = workspace?.getFlyout?.();
    const flyoutWorkspace = flyout?.getWorkspace?.();
    if (!flyoutWorkspace?.registerButtonCallback) return false;

    for (const callback of ["openPanel", "openSpritePanel"]) {
      flyoutWorkspace.registerButtonCallback(callback, () => {
        if (typeof window._fernSpritePanelOpen === "function") {
          window._fernSpritePanelOpen();
          return;
        }
        document.querySelector('button')?.textContent;
      });
    }
    return true;
  }

  installCustomExtensionButtonCallbacks();
  const rendererOverlayObserver = new MutationObserver(() => {
    installRendererOverlaySupport();
    installTargetStretchCompatibility();
    installUnsandboxedAPICompatibility();
    installCustomExtensionButtonCallbacks();
    window.vm?.renderer?._updateOverlays?.();
  });
  rendererOverlayObserver.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  const style = document.createElement('style');
  style.id = 'fern-neutral-tab-border';
  style.textContent = `
    .scratchCategoryId-SPspritePanel,
    .scratchCategoryMenuItem[class*="SPspritePanel"] {
      display: none !important;
    }

    [class*="gui_tab_"],
    [class*="gui_tab_"][class*="gui_is-selected"],
    [class*="gui_tab_"][class*="gui_is-selected"]:focus,
    [class*="gui_tab_"][class*="gui_is-selected"]:hover {
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-top: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-right: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-left: 1px solid rgba(255, 255, 255, 0.15) !important;
    }

    [class*="gui_tab_"] > img,
    [class*="gui_tab_"] img,
    [class*="gui_tab_"] > svg,
    [class*="gui_tab_"] svg {
      width: 16px !important;
      height: 16px !important;
      max-width: 16px !important;
      max-height: 16px !important;
      object-fit: contain !important;
      flex-shrink: 0 !important;
    }

    [class*="gui_tab-list"] > [class*="gui_tab_"]:nth-child(3) img,
    [class*="gui_tab-list"] > [class*="gui_tab_"]:nth-child(3) svg,
    [class*="gui_tab-list"] > [class*="gui_tab_"]:nth-child(4) img,
    [class*="gui_tab-list"] > [class*="gui_tab_"]:nth-child(4) svg {
      width: 18px !important;
      height: 18px !important;
      max-width: 18px !important;
      max-height: 18px !important;
    }
  `;
  document.head.appendChild(style);

  function updateButton() {
    const neutralBorder = 'rgba(255, 255, 255, 0.15)';
    document.querySelectorAll('[class*="gui_tab_"]').forEach(tab => {
      tab.style.setProperty('border', `1px solid ${neutralBorder}`, 'important');
      tab.style.setProperty('border-top', `1px solid ${neutralBorder}`, 'important');
      tab.style.setProperty('border-right', `1px solid ${neutralBorder}`, 'important');
      tab.style.setProperty('border-bottom', `1px solid ${neutralBorder}`, 'important');
      tab.style.setProperty('border-left', `1px solid ${neutralBorder}`, 'important');
      tab.style.setProperty('border-color', neutralBorder, 'important');
    });

    const links = document.querySelectorAll(
      'a.menu-bar_feedback-link_1BnAR[href="https://scratch.mit.edu/discuss/topic/636814/"]'
    );

    links.forEach(link => {
      // Change link
      link.href = "https://fernengine.fyi";

      // Change text inside
      const span = link.querySelector(".button_content_3jdgj span");
      if (span) {
        span.textContent = "Back to Home";
      }
    });
  }

  // Run once
  updateButton();

  // Keep checking (for dynamic UI updates)
  const observer = new MutationObserver(updateButton);
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
})();
