(function () {
  const menuSelector = '.menu-bar_file-group_1_CHX';
  const searchButtonSelector = '[data-fern-search-button]';
  let modal = null;
  let iframe = null;

  function closeSearch() {
    if (!modal) return;
    modal.remove();
    modal = null;
    iframe = null;
    document.removeEventListener('keydown', handleKeydown);
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') closeSearch();
  }

  function openSearch() {
    if (modal) return;

    modal = document.createElement('div');
    modal.className = 'ReactModal__Overlay ReactModal__Overlay--after-open modal_modal-overlay_1Lcbx';
    modal.addEventListener('click', event => {
      if (event.target === modal) closeSearch();
    });

    const dialog = document.createElement('div');
    dialog.className = 'ReactModal__Content ReactModal__Content--after-open modal_modal-content_1h3ll settings-modal_modal-content_2bE7f';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Search');
    dialog.style.cssText = 'width:758px;height:auto;box-sizing:border-box;max-width:90vw;max-height:90vh;display:flex';

    const box = document.createElement('div');
    box.className = 'box_box_2jjDp';
    box.dir = 'ltr';
    box.style.cssText = 'display:flex;flex-direction:column;flex-grow:1;min-height:0';

    const header = document.createElement('div');
    header.className = 'modal_header_1h7ps';

    const title = document.createElement('div');
    title.className = 'modal_header-item_2zQTd modal_header-item-title_tLOU5';
    title.textContent = 'Search';

    const closeContainer = document.createElement('div');
    closeContainer.className = 'modal_header-item_2zQTd modal_header-item-close_2XDeL';
    const closeButton = document.createElement('div');
    closeButton.className = 'close-button_close-button_lOp2G close-button_large_2oadS';
    closeButton.setAttribute('role', 'button');
    closeButton.setAttribute('tabindex', '0');
    closeButton.setAttribute('aria-label', 'Close');
    closeButton.addEventListener('click', closeSearch);
    closeButton.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        closeSearch();
      }
    });
    const closeIcon = document.createElement('img');
    closeIcon.className = 'close-button_close-icon_HBCuO';
    closeIcon.alt = 'Close';
    closeIcon.src = new URL('static/assets/cb666b99d3528f91b52f985dfb102afa.svg', document.baseURI).href;
    closeButton.appendChild(closeIcon);
    closeContainer.appendChild(closeButton);
    header.append(title, closeContainer);

    const body = document.createElement('div');
    body.className = 'settings-modal_body_cAUJ0 box_box_2jjDp';
    body.style.cssText = 'display:flex;padding:0;overflow:hidden;flex:0 0 auto';

    iframe = document.createElement('iframe');
    iframe.title = 'FernSearch';
    iframe.src = new URL('FernSearch.html', document.baseURI).href;
    iframe.style.cssText = 'display:block;width:100%;height:auto;aspect-ratio:4 / 3;flex:0 0 auto;border:0;background:#000';

    body.appendChild(iframe);
    box.append(header, body);
    dialog.appendChild(box);
    modal.appendChild(dialog);
    document.body.appendChild(modal);
    document.addEventListener('keydown', handleKeydown);
    closeButton.focus();
  }

  function handleMessage(event) {
    if (!iframe || event.source !== iframe.contentWindow) return;

    const projectId = typeof event.data === 'number' || typeof event.data === 'string'
      ? String(event.data).trim()
      : '';
    if (!/^[1-9]\d*$/.test(projectId)) return;

    closeSearch();
    window.location.hash = projectId;
  }

  function addSearchButton() {
    const menu = document.querySelector(menuSelector);
    if (!menu || menu.querySelector(searchButtonSelector)) return;

    const compilerButton = [...menu.querySelectorAll('.menu-bar_menu-bar-item_oLDa-')]
      .find(item => item.textContent.trim() === 'Compiler');
    if (!compilerButton) return;

    const button = document.createElement('div');
    button.className = 'menu-bar_menu-bar-item_oLDa- menu-bar_hoverable_c6WFB';
    button.dataset.fernSearchButton = '';
    button.setAttribute('role', 'button');
    button.setAttribute('tabindex', '0');
    button.textContent = 'Search';
    button.addEventListener('click', openSearch);
    button.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openSearch();
      }
    });
    compilerButton.after(button);
  }

  function shouldOpenSearchOnLoad() {
    const pageName = window.location.pathname.split('/').pop().toLowerCase();
    if (pageName === 'editor.html' || pageName === 'index.html') return false;
    if (pageName && pageName !== 'studio.html') return false;

    if (/^#\/?\d+/.test(window.location.hash)) return false;
    if (/^[?&]?\d+/.test(window.location.search)) return false;

    const projectUrl = new URLSearchParams(window.location.search).get('project_url');
    if (projectUrl) return false;

    return true;
  }

  window.addEventListener('message', handleMessage);
  new MutationObserver(addSearchButton).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  addSearchButton();

  if (shouldOpenSearchOnLoad()) {
    if (document.readyState === 'complete') {
      openSearch();
    } else {
      window.addEventListener('load', openSearch, { once: true });
    }
  }
})();
