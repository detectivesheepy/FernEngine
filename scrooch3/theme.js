(function () {
  // Set your main color here
  const navColor = '#008000'; // Background

  function renameMyBlocksCategory() {
    if (window.vm && window.vm.runtime) {
      const categories = window.vm.runtime._blockInfo;
      if (Array.isArray(categories)) {
        for (const category of categories) {
          if (
            category.id === 'procedures' ||
            category.id === 'myBlocks' ||
            category.name === 'My Blocks'
          ) {
            category.name = 'Functions';
          }
        }
      }
    }

    for (const label of document.querySelectorAll('.scratchCategoryMenuItemLabel')) {
      if (label.textContent.trim() === 'My Blocks') {
        label.textContent = 'Functions';
      }
    }

    for (const label of document.querySelectorAll('.blocklyFlyoutLabelText')) {
      if (label.textContent.trim() === 'My Blocks') {
        label.textContent = 'Functions';
      }
    }
  }
  
  // Darken a hex color by a percentage (0-1)
  function darkenColor(hex, amount = 0.25) {
    let c = hex.slice(1);
    if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
    const num = parseInt(c, 16);
    let r = Math.floor(((num >> 16) & 0xFF) * (1 - amount));
    let g = Math.floor(((num >> 8) & 0xFF) * (1 - amount));
    let b = Math.floor((num & 0xFF) * (1 - amount));
    return `rgb(${r},${g},${b})`;
  }

  // Automatically generate shades
  const smallBtnColor = navColor;                      // for small buttons
  const outlineColor = darkenColor(navColor, 0.4);     // for main button outlines

  function applyColors() {
    renameMyBlocksCategory();
    // Navbar
    document.querySelectorAll('div.menu-bar_menu-bar_JcuHF.box_box_2jjDp')
      .forEach(el => el.style.backgroundColor = navColor);

    // Feedback button
    document.querySelectorAll('a.menu-bar_feedback-link_1BnAR')
      .forEach(link => {
        const span = link.querySelector('.button_content_3jdgj span');
        if (span) span.style.color = navColor;
      });

    // Extension buttons
    document.querySelectorAll('.gui_extension-button-container_b4rCs.box_box_2jjDp button.gui_extension-button_2T7PA')
      .forEach(b => {
        b.style.setProperty('background-color', navColor, 'important');
        b.style.setProperty('border', '2px solid ' + navColor, 'important');
        b.style.setProperty('outline', '2px solid ' + navColor, 'important');
        b.style.setProperty('box-shadow', 'none', 'important');
      });

    // Main sprite buttons
    document.querySelectorAll('.action-menu_main-button_3ccfy')
      .forEach(e => {
        e.style.background = navColor;
        e.style.outline = '4px solid ' + outlineColor;
      });

    // Small sprite buttons
    document.querySelectorAll('.action-menu_more-button_1fMGZ')
      .forEach(e => e.style.background = smallBtnColor);

    // Container behind small buttons
    document.querySelectorAll('.action-menu_more-buttons_3Bjkq,.action-menu_more-buttons-outer_3J9yZ')
      .forEach(e => {
        e.style.background = smallBtnColor;
        e.style.boxShadow = 'none';
        e.style.border = 'none';
      });

    let styleEl = document.getElementById('tooltip-navcolor-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'tooltip-navcolor-style';
    }
    styleEl.textContent = `
      .action-menu_button_1qbot,
      .action-menu_button_1qbot:hover,
      .action-menu_main-button_3ccfy,
      .action-menu_main-button_3ccfy:hover,
      .action-menu_more-button_1fMGZ,
      .action-menu_more-button_1fMGZ:hover,
      .action-menu_button_1qbot.action-menu_coming-soon_2URvV:hover {
        background: ${navColor} !important;
      }
      .action-menu_main-button_3ccfy,
      .action-menu_main-button_3ccfy:hover {
        box-shadow: 0 0 0 4px ${outlineColor} !important;
        outline-color: ${outlineColor} !important;
      }
      .action-menu_tooltip_3Bkh5,
      .action-menu_coming-soon-tooltip_3jthM {
        background-color: ${navColor} !important;
        color: white !important;
      }
      .menu_menu_3k7QT,
      body[theme="dark"] .menu_menu_3k7QT {
        background: ${navColor} !important;
        color: white !important;
      }
      .menu_menu-item_3EwYA:hover,
      .menu_menu-item_3EwYA.menu_active_ebXO6 {
        background: ${outlineColor} !important;
        color: white !important;
      }
      .modal_header_1h7ps,
      body[theme="dark"] .modal_header_1h7ps {
        background: ${navColor} !important;
        color: white !important;
      }
      .settings-modal_button_15QCA,
      .settings-modal_button_15QCA:hover,
      .settings-modal_button_15QCA:focus,
      .settings-modal_button_15QCA:active {
        background: ${navColor} !important;
      }
      .settings-modal_button_15QCA:focus,
      .settings-modal_button_15QCA:active {
        box-shadow: 0 0 0 3px ${outlineColor} !important;
      }
      .settings-modal_setting_PxhNM.settings-modal_active_1McfX {
        background: rgba(0, 128, 0, 0.18) !important;
      }
      .settings-modal_setting_PxhNM:hover,
      .settings-modal_setting_PxhNM:focus-within {
        background: rgba(0, 128, 0, 0.28) !important;
      }
      .settings-modal_checkbox_1dXwG {
        accent-color: ${navColor} !important;
      }
      .library_filter-bar_1W0DW {
        background: #1a1a1a !important;
      }
      .tag-button_tag-button_nBLRM,
      .tag-button_tag-button_nBLRM:hover {
        background: ${navColor} !important;
        color: white !important;
      }
      .tag-button_tag-button_nBLRM.tag-button_active_2stEz,
      .tag-button_tag-button_nBLRM.tag-button_active_2stEz:hover {
        background: ${outlineColor} !important;
        color: white !important;
        box-shadow: 0 0 0 2px ${navColor} !important;
      }
      .action-menu_tooltip_3Bkh5::after,
      .action-menu_coming-soon-tooltip_3jthM::after {
        background-color: ${navColor} !important;
        border-color: ${navColor} !important;
      }
      .gui_tab_27Unf.gui_is-selected_sHAiu,
      .library-item_library-item_1DcMO:hover,
      .sprite-selector-item_sprite-selector-item_kQm-i:hover,
      .sprite-selector-item_sprite-selector-item_kQm-i.sprite-selector-item_is-selected_24tQj,
      .stage-selector_stage-selector_3oWOr:hover,
      .stage-selector_stage-selector_3oWOr.stage-selector_is-selected_2x2r_ {
        border-color: ${navColor} !important;
      }
      .icon-button_container_278u5,
      .gui_tab_27Unf.gui_is-selected_sHAiu,
      .selector_new-buttons_2qHDd {
        color: ${navColor} !important;
      }
      .sprite-selector-item_sprite-selector-item_kQm-i.sprite-selector-item_is-selected_24tQj {
        box-shadow: 0 0 0 4px ${outlineColor} !important;
      }
      .sprite-selector-item_sprite-selector-item_kQm-i.sprite-selector-item_is-selected_24tQj .sprite-selector-item_sprite-info_-I0i_,
      .stage-selector_stage-selector_3oWOr.stage-selector_is-selected_2x2r_ .stage-selector_header_2GVr1,
      .action-menu_coming-soon_2URvV:hover {
        background-color: ${navColor} !important;
      }
      .checkbox_checkbox_2QbUl:checked,
      .checkbox_checkbox_2QbUl:hover,
      .checkbox_checkbox_2QbUl:focus,
      .checkbox_checkbox_2QbUl:active,
      .input_input-form_l9eYg:focus,
      .input_input-form_l9eYg:hover,
      .paint-editor_bitmap-button_keW7B,
      .paint-editor_bitmap-button_keW7B:hover {
        border-color: ${navColor} !important;
        accent-color: ${navColor} !important;
      }
      .paint-editor_bitmap-button_keW7B,
      .paint-editor_bitmap-button_keW7B:hover {
        background-color: ${navColor} !important;
      }
      .__react_component_tooltip {
        background-color: ${navColor} !important;
        color: white !important;
      }
      .__react_component_tooltip.place-top::after {
        border-top-color: ${navColor} !important;
      }
      .__react_component_tooltip.place-bottom::after {
        border-bottom-color: ${navColor} !important;
      }
      .__react_component_tooltip.place-left::after {
        border-left-color: ${navColor} !important;
      }
      .__react_component_tooltip.place-right::after {
        border-right-color: ${navColor} !important;
      }
      .delete-button_delete-button-visible_kym6v,
      .close-button_small_3BsRW {
        background-color: ${navColor} !important;
      }
      .delete-button_delete-button-visible_kym6v {
        box-shadow: 0 0 0 2px ${outlineColor} !important;
      }
    `;
    document.head.appendChild(styleEl);
  }

  // Run immediately
  applyColors();

  // Observe dynamic DOM changes
  const observer = new MutationObserver(applyColors);
  observer.observe(document.body, { childList: true, subtree: true });
})();
