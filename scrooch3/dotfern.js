(function () {
  const maxExtensions = 10;
  const maxURLLength = 2048;
  let attachedVM = null;

  function parseManifest(vm) {
    const urls = new Set();
    let skipped = 0;

    for (const target of vm.runtime.targets) {
      if (typeof target.getName !== 'function' || target.getName() !== '.fern') continue;

      for (const comment of Object.values(target.comments || {})) {
        if (!comment || typeof comment.text !== 'string') continue;

        const lines = comment.text.split(/\r?\n/).map(line => line.trim());
        if (!lines[0] || lines[0].toLowerCase() !== 'ext') continue;

        for (const line of lines.slice(1)) {
          if (!line) continue;
          if (line.length > maxURLLength || urls.size >= maxExtensions) {
            skipped++;
            continue;
          }

          try {
            const url = new URL(line);
            if (url.protocol !== 'https:' || url.username || url.password) {
              skipped++;
              continue;
            }
            urls.add(url.href);
          } catch (error) {
            skipped++;
          }
        }
      }
    }

    return {urls: [...urls], skipped};
  }

  async function loadManifest(vm) {
    const manager = vm.extensionManager;
    if (typeof manager.allAsyncExtensionsLoaded === 'function') {
      await manager.allAsyncExtensionsLoaded();
    }

    const manifest = parseManifest(vm);
    const loadedURLs = new Set(Object.values(manager.getExtensionURLs()));
    const urls = manifest.urls.filter(url => !loadedURLs.has(url));

    if (manifest.skipped) {
      console.warn('[Dotfern] Skipped invalid or excess extension URLs in the .fern manifest.');
    }
    if (!urls.length) return;

    const warning = [
      'Dotfern found these extension URLs in the .fern sprite:',
      '',
      ...urls,
      '',
      'These scripts will run unsandboxed and may access this page and project.',
      'Only continue if you trust every URL.',
      manifest.skipped ? '' : null,
      manifest.skipped ? 'Some invalid or excess entries will be ignored.' : null
    ].filter(line => line !== null).join('\n');

    if (!window.confirm(warning)) return;

    const failures = [];
    for (const url of urls) {
      try {
        await manager.loadExtensionURL(url, true);
      } catch (error) {
        console.error('[Dotfern] Failed to load extension:', url, error);
        failures.push(url);
      }
    }

    if (failures.length) {
      window.alert('Dotfern could not load these extensions:\n\n' + failures.join('\n'));
    }
  }

  function scheduleManifestLoad(vm) {
    window.setTimeout(() => {
      loadManifest(vm).catch(error => {
        console.error('[Dotfern] Could not process the .fern manifest:', error);
        window.alert('Dotfern could not process the .fern extension manifest. See the console for details.');
      });
    }, 0);
  }

  function attachToVM() {
    const vm = window.vm || window.Scratch && window.Scratch.vm;
    if (!vm || !vm.runtime || vm === attachedVM) return;

    attachedVM = vm;
    vm.runtime.on('PROJECT_LOADED', () => scheduleManifestLoad(vm));
    if (vm.editingTarget) scheduleManifestLoad(vm);
    vmObserver.disconnect();
  }

  const vmObserver = new MutationObserver(attachToVM);
  vmObserver.observe(document.documentElement, {childList: true, subtree: true});
  window.addEventListener('load', attachToVM, {once: true});
  attachToVM();
})();
