(function () {
  const EXTENSION_ID = "SPspritePanel";
  let resetPromise = null;
  let resetGeneration = 0;

  function normalizeExtensionURL(extensionURL) {
    if (typeof extensionURL !== "string") return extensionURL;
    let normalized = extensionURL;
    normalized = normalized.replace(
      /^https?:\/\/lorenzo\.nya\.je\/FernEngine/i,
      "https://fernengine.fyi"
    );
    normalized = normalized.replace(/^http:\/\/(?:[^/]+)/i, match => match.replace(/^http:/i, "https:"));
    return normalized;
  }

  function installExtensionURLGuard(vm) {
    const manager = vm?.extensionManager;
    if (!manager || manager.__fernExtensionURLGuard) return;
    const originalLoad = manager.loadExtensionURL;
    manager.loadExtensionURL = function (extensionURL, forceUnsandboxed) {
      return originalLoad.call(this, normalizeExtensionURL(extensionURL), forceUnsandboxed);
    };
    manager.__fernExtensionURLGuard = true;
  }

  function ensureSpritePanelTopBar(vm) {
    if (!window._fernSpritePanelOpen) return false;

    const menuItems = Array.from(document.querySelectorAll('[class^="menu-bar_menu-bar-item_"]'));
    if (!menuItems.length) return false;

    let existing = Array.from(document.querySelectorAll('[role="button"]')).find(
      item => item.textContent?.trim() === "Sprite Panel"
    );
    if (existing) return true;

    const anchor = menuItems.find(item =>
      item.className.includes("menu-bar_hoverable")
      && item.textContent?.trim() === "Search"
    ) || menuItems.find(item =>
      item.className.includes("menu-bar_hoverable")
      && item.textContent?.trim() === "Compiler"
    ) || menuItems[menuItems.length - 1];
    if (!anchor?.parentNode) return false;

    const clone = anchor.cloneNode(true);
    clone.textContent = "Sprite Panel";
    clone.removeAttribute("title");
    clone.setAttribute("role", "button");
    clone.setAttribute("tabindex", "0");
    clone.className = `${anchor.className} fern-sprite-panel-topbar`;
    clone.onclick = () => window._fernSpritePanelOpen();
    clone.onkeydown = event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventText;
        window._fernSpritePanelOpen();
      }
    };
    anchor.parentNode.insertBefore(clone, anchor.nextElementSibling);
    return true;
  }

  function removeExtension(vm) {
    const manager = vm?.extensionManager;
    const runtime = vm?.runtime;
    if (!manager || !runtime) return false;

    const category = Array.isArray(runtime._blockInfo)
      ? runtime._blockInfo.find(info => info && info.id === EXTENSION_ID)
      : null;

    if (category) {
      for (const block of category.blocks || []) {
        const opcode = block?.opcode ? `${EXTENSION_ID}_${block.opcode}` : null;
        if (opcode) {
          delete runtime._primitives[opcode];
          delete runtime._hats[opcode];
        }
      }
      const index = runtime._blockInfo.indexOf(category);
      if (index !== -1) runtime._blockInfo.splice(index, 1);
    }

    manager._loadedExtensions?.delete(EXTENSION_ID);
    document.querySelector(`.scratchCategoryId-${EXTENSION_ID}`)?.remove();
    document.getElementById("SPspritePanel-modal")?.remove();
    delete window._fernSpritePanelOpen;

    if (typeof vm.emitWorkspaceUpdate === "function") vm.emitWorkspaceUpdate();
    return true;
  }

  async function resetSpritePanel(vm) {
    const generation = ++resetGeneration;
    const manager = vm?.extensionManager;
    if (!manager) return;

    removeExtension(vm);
    await Promise.resolve();
    if (generation !== resetGeneration) return;

    const extensionURL = new URL("extensions/Sprite-Panel.js", document.baseURI).href;
    try {
      await manager.loadExtensionURL(extensionURL, true);
      for (let i = 0; i < 40; i++) {
        if (ensureSpritePanelTopBar(vm)) break;
        await new Promise(resolve => window.setTimeout(resolve, 25));
      }
    } catch (error) {
      console.error("[FernEngine] Could not reset Sprite-Panel extension.", error);
    }
  }

  function attachAndReset() {
    const vm = window.vm || window.Scratch?.vm;
    if (!vm?.runtime) {
      window.setTimeout(attachAndReset, 25);
      return;
    }
    installExtensionURLGuard(vm);
    if (resetPromise) return;
    resetPromise = resetSpritePanel(vm).finally(() => {
      resetPromise = null;
    });
  }

  window.addEventListener("pageshow", attachAndReset);
  window.addEventListener("DOMContentLoaded", attachAndReset);
  const topBarObserver = new MutationObserver(() => {
    const vm = window.vm || window.Scratch?.vm;
    if (vm) ensureSpritePanelTopBar(vm);
  });
  topBarObserver.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  attachAndReset();
})();
