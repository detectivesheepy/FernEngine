(function () {
  const categorySelector = '.scratchCategoryMenuItem';
  const menuAttribute = 'data-fern-extension-menu';
  let menu = null;
  const removingExtensions = new Set();

  function getVM() {
    return window.Scratch && window.Scratch.vm || window.vm;
  }

  function getExtensionCategory(categoryItem) {
    const categoryClass = [...categoryItem.classList]
      .find(className => className.startsWith('scratchCategoryId-'));
    if (!categoryClass) return null;

    const vm = getVM();
    const runtime = vm && vm.runtime;
    if (!runtime || !Array.isArray(runtime._blockInfo)) return null;

    const id = categoryClass.slice('scratchCategoryId-'.length);
    const category = runtime._blockInfo.find(info => info.id === id);
    return category ? {vm, runtime, id, category} : null;
  }

  function blockUsesExtension(blocks, blockId, blockTypes, visited) {
    if (!blockId || visited.has(blockId)) return false;
    visited.add(blockId);

    const block = blocks.getBlock(blockId);
    if (!block) return false;
    if (blockTypes.has(block.opcode)) return true;
    if (block.next && blockUsesExtension(blocks, block.next, blockTypes, visited)) return true;

    return Object.values(block.inputs || {}).some(input =>
      blockUsesExtension(blocks, input.block, blockTypes, visited) ||
      input.shadow !== input.block && blockUsesExtension(blocks, input.shadow, blockTypes, visited)
    );
  }

  function getAffectedScripts(runtime, blockTypes) {
    const scripts = [];
    for (const target of runtime.targets) {
      const blocks = target.blocks;
      for (const rootId of blocks.getScripts()) {
        if (blockUsesExtension(blocks, rootId, blockTypes, new Set())) {
          scripts.push({blocks, rootId});
        }
      }
    }
    return scripts;
  }

  function closeMenu() {
    if (!menu) return;
    menu.remove();
    menu = null;
    document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    document.removeEventListener('keydown', handleMenuKeydown, true);
  }

  function handleOutsidePointerDown(event) {
    if (menu && !menu.contains(event.target)) closeMenu();
  }

  function handleMenuKeydown(event) {
    if (event.key === 'Escape') closeMenu();
  }

  function removeExtension({vm, runtime, id, category}, categoryItem) {
    if (removingExtensions.has(id)) return;
    const blockTypes = new Set((category.blocks || [])
      .map(block => block.json && block.json.type)
      .filter(type => typeof type === 'string'));
    const scripts = getAffectedScripts(runtime, blockTypes);
    const monitorBlocks = runtime.monitorBlocks && runtime.monitorBlocks._blocks;
    const monitors = monitorBlocks ? Object.keys(monitorBlocks)
      .filter(monitorId => blockTypes.has(monitorBlocks[monitorId].opcode)) : [];
    const affectedItems = scripts.length + monitors.length;
    const warning = affectedItems
      ? ' ' + affectedItems + ' script stack(s) or monitor(s) using this extension will also be removed.'
      : '';

    if (!window.confirm('Delete the ' + (category.name || id) + ' extension from this project?' + warning)) {
      return;
    }

    removingExtensions.add(id);
    try {
      vm.stopAll();

      if (categoryItem.classList.contains('categorySelected')) {
        const fallbackCategory = document.querySelector('.scratchCategoryId-motion');
        if (fallbackCategory) fallbackCategory.click();
      }

      for (const script of scripts) {
        script.blocks.deleteBlock(script.rootId);
      }

      for (const monitorId of monitors) {
        runtime.monitorBlocks.deleteBlock(monitorId);
        runtime.requestRemoveMonitor(monitorId);
      }

      for (const blockType of blockTypes) {
        delete runtime._primitives[blockType];
        delete runtime._hats[blockType];
      }

      const categoryIndex = runtime._blockInfo.indexOf(category);
      if (categoryIndex !== -1) runtime._blockInfo.splice(categoryIndex, 1);
      vm.extensionManager._loadedExtensions.delete(id);

      vm.emitWorkspaceUpdate();
    } finally {
      removingExtensions.delete(id);
    }
  }

  function showMenu(extension, categoryItem, x, y) {
    closeMenu();
    menu = document.createElement('div');
    menu.setAttribute(menuAttribute, '');
    menu.setAttribute('role', 'menu');
    menu.style.cssText = [
      'position:fixed',
      'z-index:10000',
      'min-width:170px',
      'padding:4px',
      'border:1px solid rgba(0,0,0,.2)',
      'border-radius:4px',
      'background:var(--ui-black,#111111)',
      'box-shadow:0 2px 8px rgba(0,0,0,.25)',
      'font:13px "Helvetica Neue",Helvetica,Arial,sans-serif',
      'color:var(--text-primary,#575e75)'
    ].join(';');
    menu.style.left = Math.max(0, Math.min(x, window.innerWidth - 180)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, window.innerHeight - 48)) + 'px';

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.setAttribute('role', 'menuitem');
    removeButton.textContent = 'Delete extension';
    removeButton.style.cssText = 'display:block;width:100%;padding:8px 10px;border:0;border-radius:3px;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit';
    removeButton.addEventListener('mouseenter', () => {
      removeButton.style.background = 'var(--ui-black-transparent,rgba(0,0,0,.1))';
    });
    removeButton.addEventListener('mouseleave', () => {
      removeButton.style.background = 'transparent';
    });
    removeButton.addEventListener('click', () => {
      closeMenu();
      removeExtension(extension, categoryItem);
    });

    menu.appendChild(removeButton);
    document.body.appendChild(menu);
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    document.addEventListener('keydown', handleMenuKeydown, true);
    removeButton.focus();
  }

  document.addEventListener('contextmenu', event => {
    const categoryItem = event.target.closest(categorySelector);
    if (!categoryItem) return;

    const extension = getExtensionCategory(categoryItem);
    if (!extension) return;

    event.preventDefault();
    event.stopPropagation();
    showMenu(extension, categoryItem, event.clientX, event.clientY);
  }, true);
})();
