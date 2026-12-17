(function () {
  const widgetSelector = '[data-kofi-topbar-widget]';
  let widgetReady = false;

  function addWidget() {
    if (!widgetReady) return;

    const topbar = document.querySelector('.menu-bar_account-info-group_MeJZP') ||
      document.querySelector('.menu-bar_menu-bar_JcuHF');
    if (!topbar || topbar.querySelector(widgetSelector)) return;

    const container = document.createElement('div');
    container.dataset.kofiTopbarWidget = '';
    container.style.cssText = 'display:flex;align-items:center;margin:0 8px';
    container.innerHTML = window.kofiwidget2.getHTML();
    const style = document.createElement('style');
    style.textContent = [
      '[data-kofi-topbar-widget] .btn-container{min-width:0!important}',
      '[data-kofi-topbar-widget] a.kofi-button{font-size:11px!important;line-height:27px!important;min-width:120px!important;padding:1px 6px!important}',
      '[data-kofi-topbar-widget] span.kofitext{line-height:27px!important}',
      '[data-kofi-topbar-widget] img.kofiimg{height:10px!important;width:15px!important;margin-right:3px!important;margin-bottom:1px!important}'
    ].join('');
    container.appendChild(style);
    topbar.appendChild(container);
  }

  const widgetScript = document.createElement('script');
  widgetScript.src = 'https://storage.ko-fi.com/cdn/widget/Widget_2.js';
  widgetScript.onload = () => {
    if (!window.kofiwidget2 || typeof window.kofiwidget2.getHTML !== 'function') {
      console.error('[Ko-fi] The widget script loaded without its expected API.');
      return;
    }

    window.kofiwidget2.init('Help pay for a new domain', '#111111', 'M8Q321Z62L');
    widgetReady = true;
    addWidget();
  };
  widgetScript.onerror = () => {
    console.error('[Ko-fi] Failed to load the widget script.');
  };
  document.head.appendChild(widgetScript);

  new MutationObserver(addWidget).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  addWidget();
})();
