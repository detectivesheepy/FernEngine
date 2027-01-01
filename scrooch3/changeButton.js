(function () {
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
