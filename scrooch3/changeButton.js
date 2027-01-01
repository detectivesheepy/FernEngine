(function () {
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
  const rendererOverlayObserver = new MutationObserver(() => {
    installRendererOverlaySupport();
    window.vm?.renderer?._updateOverlays?.();
  });
  rendererOverlayObserver.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  const style = document.createElement('style');
  style.textContent = `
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
