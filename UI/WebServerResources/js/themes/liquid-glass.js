/*
 * SOGo "Liquid Glass" theme - https://github.com/MadPatrick/ns8-sogo-liquid-glass
 *
 * Enable it in sogo.conf:  SOGoUIAdditionalJSFiles = (js/themes/liquid-glass.js);
 * See "Using the Liquid Glass theme" in the SOGo Developer's Guide.
 *
 * pdb-themeswitch (boot): pick the theme per browser.
 * localStorage 'pdb-theme' = 'dark' | 'light' | 'original' | 'auto' (follows the device); no choice: PDB_DEFAULT_THEME.
 * Sets window.PDB_THEME ('dark'|'light'|'original') and class pdb-dark/pdb-light/pdb-original on <html>,
 * and window.PDB_T(key) for the few texts the theme adds itself (English, Dutch).
 */
var PDB_DEFAULT_THEME='light';
(function(){
  var D=(['dark','light','original','auto'].indexOf(PDB_DEFAULT_THEME) < 0) ? 'light' : PDB_DEFAULT_THEME;
  window.PDB_DEFAULT_THEME = D;
  var v=D;
  try { v = window.localStorage.getItem('pdb-theme') || D; } catch(e) {}
  if (['dark','light','original','auto'].indexOf(v) < 0) v = D;
  window.PDB_THEME_CHOICE = v;
  if (v === 'auto') {
    v = 'dark';
    try { if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) v = 'light'; } catch(e) {}
  }
  window.PDB_THEME = v;
  var L10N = {
    en: { theme:'Theme', original:'Original Theme', auto:'Automatic (follow device)',
          dirty:'Unsaved changes in the preferences will be lost. Continue?', nostore:'The theme choice could not be saved in this browser.',
          newtab:'Open in new tab', save:'Save', close:'Close', loading:'Loading preview…', failed:'The preview could not be loaded. Use Save.' },
    nl: { theme:'Thema', original:'Original Theme', auto:'Automatisch (volgt apparaat)',
          dirty:'Niet-opgeslagen wijzigingen in de voorkeuren gaan verloren. Doorgaan?', nostore:'De themakeuze kon niet worden opgeslagen in deze browser.',
          newtab:'Openen in nieuw tabblad', save:'Opslaan', close:'Sluiten', loading:'Voorbeeld laden…', failed:'Het voorbeeld kon niet worden geladen. Gebruik Opslaan.' }
  };
  var lang = 'en';
  try { lang = ((document.documentElement.getAttribute('lang') || navigator.language || 'en') + '').toLowerCase().slice(0,2); } catch(e) {}
  var dict = L10N[lang] || L10N.en;
  window.PDB_T = function(k){ return dict[k] || L10N.en[k] || k; };
  try { document.documentElement.classList.add('pdb-' + v); } catch(e) {}
})();
/*
 * Main block: glass base theme.
 * Soft colour field with blurred colour spots, smoked-glass panels, light text.
 *
 * 1. Removes the precompiled (green) css/theme-default.css so that the
 *    runtime theme below applies everywhere.
 * 2. Defines the Angular Material palettes (dark, or light when PDB_THEME is light).
 * 3. Appends the glass CSS to <head>.
 */
(function() {
  'use strict';
  if (window.PDB_THEME === 'original') return;

  // --- 1. switch off the precompiled default theme --------------------------
  var links = document.querySelectorAll('link[href*="css/theme-default.css"]');
  for (var i = 0; i < links.length; i++) { links[i].parentNode.removeChild(links[i]); }

  // --- 3. glass-CSS ---------------------------------------------------------
  var css = [
    ':root{',
    '  --lg-bg:#1B1E24;',
    '  --lg-text:#EEF3FF; --lg-text-2:#C9CFDA; --lg-muted:#9AA3B2;',
    '  --lg-brand:#2F7CF6; --lg-accent:#A3B6D4;',
    '  --lg-surface:rgba(78,84,98,0.40); --lg-surface-solid:rgba(44,48,58,0.97);',
    '  --lg-pane:rgba(40,44,54,0.50); --lg-list:rgba(34,37,45,0.58);',
    '  --lg-topbar:rgba(58,63,74,0.55);',
    '  --lg-hover:rgba(255,255,255,0.075); --lg-selected:rgba(110,140,190,0.30);',
    '  --lg-border:rgba(210,218,230,0.16); --lg-divider:rgba(210,218,230,0.10);',
    '  --lg-edge:rgba(225,230,238,0.38);',
    '  --lg-blur:blur(28px) saturate(190%); --lg-blur-soft:blur(20px) saturate(180%);',
    '  --lg-sheen:linear-gradient(155deg,rgba(235,240,248,0.14) 0%,rgba(235,240,248,0.04) 32%,rgba(235,240,248,0) 55%);',
    '  --lg-shadow:0 1px 1px rgba(0,0,0,0.30),0 12px 32px rgba(0,8,32,0.45);',
    '  --lg-shadow-pop:0 28px 64px rgba(0,6,24,0.65),0 2px 8px rgba(0,0,0,0.35);',
    '  --lg-btn:linear-gradient(180deg,#424B5C 0%,#262C38 100%);',
    '}',

    /* colour field */
    'html{background:',
    '  radial-gradient(1100px 620px at 6% -10%,rgba(148,163,184,0.38),transparent 62%),',
    '  radial-gradient(900px 600px at 100% 0%,rgba(120,128,145,0.34),transparent 60%),',
    '  radial-gradient(900px 700px at 90% 100%,rgba(130,145,160,0.28),transparent 62%),',
    '  radial-gradient(800px 640px at 0% 100%,rgba(100,110,128,0.32),transparent 60%),',
    '  var(--lg-bg) !important;background-attachment:fixed !important;color-scheme:dark;}',
    'body{background:transparent !important;color:var(--lg-text);}',
    'body::before{content:"";position:fixed;inset:-20vmax;z-index:-1;pointer-events:none;background:',
    '  radial-gradient(32vmax 32vmax at 25% 30%,rgba(160,170,188,0.24),transparent 70%),',
    '  radial-gradient(28vmax 28vmax at 75% 40%,rgba(125,133,150,0.22),transparent 70%),',
    '  radial-gradient(30vmax 30vmax at 50% 80%,rgba(140,150,165,0.18),transparent 70%);}',

    /* large areas transparent so the colour field shows through */
    'main.view, main.view.md-bg, [ui-view] > md-content, md-content, .md-virtual-repeat-container,',
    '.md-virtual-repeat-scroller, .md-virtual-repeat-offsetter, section[ui-view], .view-detail > md-content',
    '{background-color:transparent !important;}',

    /* sidebar */
    'md-sidenav.md-sidenav-left{background:var(--lg-pane) !important;-webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);',
    '  border-right:1px solid var(--lg-border);box-shadow:none !important;}',
    'md-sidenav.md-sidenav-left > md-toolbar{background:var(--lg-sheen),rgba(78,84,98,0.35) !important;color:var(--lg-text) !important;',
    '  border-bottom:1px solid var(--lg-divider);}',
    'md-sidenav.md-sidenav-left md-content{background-color:transparent !important;color:var(--lg-text);}',
    'md-sidenav md-list-item, md-sidenav md-list-item .md-list-item-text, md-sidenav md-list-item p, md-sidenav .md-subheader{color:var(--lg-text-2) !important;background:transparent !important;}',
    'md-sidenav md-icon{color:var(--lg-muted) !important;}',
    'md-sidenav md-list-item:hover{background:var(--lg-hover) !important;}',
    'md-sidenav md-list-item.md-bg, md-sidenav md-list-item[class*="sg-active"], md-sidenav md-list-item.md-default-theme.md-bg{',
    '  background:var(--lg-selected) !important;color:var(--lg-text) !important;border-radius:12px;}',
    'md-sidenav md-divider{border-color:var(--lg-divider) !important;}',

    /* top bar (date, navigation) */
    'md-toolbar.toolbar-main{background:var(--lg-topbar) !important;color:var(--lg-text) !important;',
    '  -webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);border-bottom:1px solid var(--lg-border);box-shadow:none !important;}',
    'md-toolbar.toolbar-main md-icon, md-toolbar.toolbar-main .md-button{color:var(--lg-text-2) !important;}',
    'md-toolbar.toolbar-main .sg-date-today{color:var(--lg-text) !important;opacity:.9;}',

    /* message list */
    '.view-list{background:var(--lg-list) !important;-webkit-backdrop-filter:var(--lg-blur-soft);backdrop-filter:var(--lg-blur-soft);',
    '  border-right:1px solid var(--lg-border);}',
    '.view-list md-toolbar, .view-detail md-toolbar{background:rgba(78,84,98,0.30) !important;color:var(--lg-text) !important;',
    '  border-bottom:1px solid var(--lg-divider);box-shadow:none !important;}',
    '.view-list md-toolbar md-icon, .view-list md-toolbar input, .view-list md-toolbar .md-button{color:var(--lg-text-2) !important;}',
    '.view-list md-list-item{background:transparent !important;color:var(--lg-text) !important;border-bottom:1px solid var(--lg-divider);}',
    '.view-list md-list-item:nth-child(even){background:rgba(255,255,255,0.025) !important;}',
    '.view-list md-list-item:hover{background:var(--lg-hover) !important;}',
    '.view-list md-list-item.md-bg, .view-list md-list-item.md-accent.md-bg{background:var(--lg-selected) !important;',
    '  box-shadow:inset 3px 0 0 var(--lg-brand);color:var(--lg-text) !important;}',
    '.view-list md-list-item .md-list-item-text, .view-list md-list-item p, .view-list md-list-item h3, .view-list md-list-item h4,',
    '.view-list md-list-item .sg-tile-content, .view-list md-list-item span{color:inherit !important;}',
    '.view-list md-list-item .sg-tile-date, .view-list md-list-item .sg-tile-size, .view-list md-list-item .msg-size,',
    '.view-list md-list-item .md-caption{color:var(--lg-muted) !important;}',
    '.view-list md-list-item md-icon{color:var(--lg-muted) !important;}',
    '.view-list md-list-item sg-avatar-image md-icon{color:var(--lg-accent) !important;}',

    /* message view */
    '.view-detail{background:transparent !important;}',
    '.view-detail md-card, md-card{background:var(--lg-sheen),var(--lg-surface) !important;color:var(--lg-text) !important;',
    '  -webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);border:1px solid var(--lg-border);',
    '  border-radius:20px !important;box-shadow:var(--lg-shadow) !important;}',
    'md-card md-card-actions, md-card md-card-content{background:transparent !important;}',
    'md-card .msg-date, md-card .md-caption, md-card .msg-recipients{color:var(--lg-muted) !important;}',
    'md-card a{color:#8DB8FF;}',
    /* keep HTML mail bodies light: many messages assume a white background */
    '.msg-body .sg-mail-part{background:#FFFFFF;color:#111827;border-radius:14px;padding:12px;}',
    '.msg-body .sg-mail-part a{color:#1d4fb8;}',
    'md-whiteframe, .md-whiteframe-z1, .md-whiteframe-z2{box-shadow:none !important;}',
    'md-card md-whiteframe{background:rgba(255,183,77,0.08) !important;border:1px solid rgba(255,183,77,0.25);border-radius:12px;}',

    /* menus, dialogs, selects, tooltips */
    'md-menu-content, .md-select-menu-container md-select-menu, md-select-menu md-content, md-dialog, md-dialog md-dialog-content,',
    '.md-autocomplete-suggestions-container, md-bottom-sheet, md-toast .md-toast-content, md-datepicker .md-datepicker-calendar-pane',
    '{background:var(--lg-surface-solid) !important;color:var(--lg-text) !important;}',
    'md-menu-content, md-dialog, .md-select-menu-container md-select-menu, .md-autocomplete-suggestions-container{',
    '  border:1px solid var(--lg-border);border-radius:16px !important;box-shadow:var(--lg-shadow-pop) !important;',
    '  -webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);}',
    'md-dialog md-toolbar{background:rgba(70,76,90,0.60) !important;color:var(--lg-text) !important;}',
    'md-menu-item > .md-button, md-option, .md-autocomplete-suggestions li{color:var(--lg-text) !important;}',
    'md-menu-item > .md-button:hover, md-option:hover, md-option[selected], .md-autocomplete-suggestions li:hover, .md-autocomplete-suggestions li.selected',
    '{background:var(--lg-hover) !important;}',
    '.md-tooltip, md-tooltip .md-content{background:rgba(44,48,58,0.96) !important;color:var(--lg-text) !important;}',

    /* input fields */
    'md-input-container label, md-input-container .md-placeholder{color:var(--lg-muted) !important;}',
    'md-input-container .md-input, input, textarea, md-select .md-select-value{color:var(--lg-text) !important;border-color:var(--lg-border) !important;}',
    'md-input-container.md-input-focused .md-input{border-color:var(--lg-brand) !important;}',
    'input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus{',
    '  -webkit-text-fill-color:var(--lg-text) !important;-webkit-box-shadow:0 0 0 1000px rgba(52,57,68,1) inset !important;',
    '  caret-color:var(--lg-text);transition:background-color 9999s;}',

    /* buttons: graphite glass */
    '.md-button.md-fab, .md-button.md-raised.md-accent, .md-button.md-raised.md-primary{background:var(--lg-btn) !important;',
    '  color:#FFFFFF !important;border:1px solid var(--lg-edge);box-shadow:0 4px 16px rgba(0,0,0,0.45) !important;}',
    '.md-button.md-fab md-icon{color:#FFFFFF !important;}',
    '.md-button.md-fab:hover{filter:brightness(1.15);}',
    '.md-button.md-accent:not(.md-raised):not(.md-fab){color:#8DB8FF !important;}',

    /* login page */
    '[ui-view=login], [ui-view=login] > md-content{background:transparent !important;}',
    '#loginContent{background:var(--lg-sheen),var(--lg-surface) !important;-webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);',
    '  border:1px solid var(--lg-border);border-top-color:var(--lg-edge);border-radius:28px;overflow:hidden;',
    '  box-shadow:var(--lg-shadow-pop) !important;max-width:1000px;margin-left:auto;margin-right:auto;}',
    '#loginContent .sg-logo{background:transparent !important;}',
    '#loginContent .sg-login, #loginContent .sg-login.md-bg{background:rgba(30,33,40,0.40) !important;color:var(--lg-text) !important;',
    '  border-left:1px solid var(--lg-divider);}',
    '#loginContent sg-ripple, #loginContent sg-ripple.md-bg{background:rgba(30,33,40,0.55) !important;}',
    '#loginContent .md-fg, #loginContent md-icon, #loginContent label, #loginContent .md-switch-label{color:var(--lg-text-2) !important;}',
    '#loginContent md-switch .md-bar{background-color:rgba(210,218,230,0.25) !important;}',
    '#loginContent md-switch.md-checked .md-thumb{background-color:var(--lg-brand) !important;}',
    '.motd{color:var(--lg-text-2) !important;border-color:var(--lg-border) !important;}',

    /* other */
    'md-divider{border-top-color:var(--lg-divider) !important;}',
    '.md-subheader, .md-subheader .md-subheader-inner{background:transparent !important;color:var(--lg-muted) !important;}',
    'md-progress-linear .md-container{background-color:rgba(210,218,230,0.15) !important;}',
    'md-progress-linear .md-bar{background-color:var(--lg-brand) !important;}',
    '*{scrollbar-width:thin;scrollbar-color:rgba(210,218,230,0.25) transparent;}',
    '::-webkit-scrollbar{width:10px;height:10px;} ::-webkit-scrollbar-track{background:transparent;}',
    '::-webkit-scrollbar-thumb{background:rgba(210,218,230,0.22);border-radius:10px;border:2px solid transparent;background-clip:padding-box;}'
  ].join('\n');
  var style = document.createElement('style');
  style.id = 'pdb-liquid-glass';
  style.appendChild(document.createTextNode(css));
  document.head.appendChild(style);

  // --- 2. palettes ----------------------------------------------------------
  angular.module('SOGo.Common')
    .config(configure);

  configure.$inject = ['$mdThemingProvider'];
  function configure($mdThemingProvider) {

    // Background: dark slate, lighter towards 50
    var bg = $mdThemingProvider.extendPalette('grey', {
      '50':   '4a505c',
      '100':  '424752',
      '200':  '343842',   // right pane, menus
      '300':  '2b2e36',   // sidebar
      '400':  '30343c',
      '500':  '9aa3b2',   // muted text ("no message selected")
      '600':  '292c33',
      '700':  '25282e',
      '800':  '23262c',
      '900':  '1f2227',
      'A100': '383c46',
      'A200': '2e3139',
      'A400': '24272d',
      'A700': '1b1e24',
      '1000': '646c7c',   // busy times in the calendar
      'contrastDefaultColor': 'light'
    });
    $mdThemingProvider.definePalette('lg-bg', bg);

    // Primary: dark glass blue for toolbars
    var primary = $mdThemingProvider.extendPalette('blue-grey', {
      '100':  '343842',   // thread view
      '200':  '3e434e',
      '300':  '56627a',   // events in the attendees editor
      '400':  '3a3f4a',
      '500':  '40454f',
      '600':  '30343c',
      '700':  'b4bccb',   // hours in the calendar
      'A700': '2f7cf6',
      'contrastDefaultColor': 'light',
      'contrastDarkColors': ['700']
    });
    $mdThemingProvider.definePalette('lg-primary', primary);

    // Accent: brand blue
    var accent = $mdThemingProvider.extendPalette('blue', {
      '100':  '8db8ff',
      '200':  '6ea8fe',
      '300':  '343842',
      '400':  '4f6286',
      '500':  '2f7cf6',
      '600':  '2f7cf6',
      '700':  '2563eb',
      'A100': '343842',
      'A200': '3d8bfd',
      'A400': '4f6286',
      'A700': '8db8ff',
      'contrastDefaultColor': 'light',
      'contrastDarkColors': []
    });
    $mdThemingProvider.definePalette('lg-accent', accent);

    // Light variant: light background, same accents
    if (window.PDB_THEME === 'light') {
      $mdThemingProvider.definePalette('lg-bg-light', $mdThemingProvider.extendPalette('grey', {
        '50': 'f4f7fc', '100': 'eef2f9', '200': 'e6ecf6', '300': 'dde5f1', '400': 'd3dcea',
        '500': '485470', '600': 'c9d3e3', '700': 'bcc7da', '800': 'aebbd1', '900': '9eadc6',
        'A100': 'ffffff', 'A200': 'f7f9fd', 'A400': 'eef2f9', 'A700': 'd9e2f1', '1000': '8a99b6',
        'contrastDefaultColor': 'dark'
      }));
      $mdThemingProvider.definePalette('lg-primary-light', $mdThemingProvider.extendPalette('blue-grey', {
        '100': 'dbe4f2', '200': 'c9d6ea', '300': '9fb3d4', '400': '2e4c78', '500': '2e4c78',
        '600': '1e3658', '700': '2e4c78', 'A700': '2f7cf6',
        'contrastDefaultColor': 'light', 'contrastDarkColors': ['50', '100', '200', '300']
      }));
      $mdThemingProvider.definePalette('lg-accent-light', $mdThemingProvider.extendPalette('blue', {
        '100': 'dbe8fd', '200': 'b9d2fb', '300': 'e6ecf6', '400': 'c9d8f2', '500': '2f7cf6',
        '600': '2f7cf6', '700': '2563eb', 'A100': 'e6ecf6', 'A200': '3d8bfd', 'A400': 'c9d8f2', 'A700': '2e4c78',
        'contrastDefaultColor': 'light', 'contrastDarkColors': ['50', '100', '200', '300', '400', 'A100', 'A400']
      }));
      $mdThemingProvider.theme('default')
        .primaryPalette('lg-primary-light', { 'default': '400', 'hue-1': '400', 'hue-2': '600', 'hue-3': 'A700' })
        .accentPalette('lg-accent-light', { 'default': '600', 'hue-1': '300', 'hue-2': '400', 'hue-3': 'A700' })
        .warnPalette('red')
        .backgroundPalette('lg-bg-light', { 'default': '50', 'hue-1': 'A100', 'hue-2': '100', 'hue-3': '300' });
      $mdThemingProvider.generateThemesOnDemand(false);
      return;
    }

    $mdThemingProvider.theme('default')
      .primaryPalette('lg-primary', {
        'default': '400',
        'hue-1':   '400',
        'hue-2':   '600',
        'hue-3':   'A700'
      })
      .accentPalette('lg-accent', {
        'default': '600',
        'hue-1':   '300',
        'hue-2':   '400',
        'hue-3':   'A700'
      })
      .warnPalette('red')
      .backgroundPalette('lg-bg', {
        'default': 'A400',
        'hue-1':   '800',
        'hue-2':   '900',
        'hue-3':   'A200'
      })
      .dark();

    $mdThemingProvider.generateThemesOnDemand(false);
  }
})();

/* pdb-fix: calendar grid, CKEditor and small leftovers */
;(function(){var css=String.raw`
html body .clickableHourCell,html body .clickableHourCell.outOfDay{background-color:transparent !important}
html body .clickableHourCell.outOfDay{background-color:rgba(0,0,0,.22) !important}
html body .clickableHourCell,html body .hours .hour,html body .day,html body .days .day{border-color:rgba(255,255,255,.07) !important}
html body [class^="minutes"],html body [class*=" minutes"]{border-color:rgba(255,255,255,.06) !important}
html body .md-toolbar-tools{background-color:transparent !important}
html body .daysView,html body .daysView *,html body .sg-calendar-day-header,html body .sg-calendar-day-header *{opacity:1 !important}
html body .daysView,html body .daysView *{color:#e6eaf2 !important}
html body .ck.ck-toolbar,html body .ck.ck-editor__top .ck-sticky-panel__content{background:rgba(255,255,255,.04) !important;border-color:rgba(255,255,255,.09) !important}
html body .ck.ck-button,html body .ck.ck-button .ck-icon,html body .ck.ck-toolbar .ck-icon{color:#c7cfdd !important}
html body .ck.ck-button:hover:not(.ck-disabled),html body .ck.ck-button.ck-on{background:rgba(255,255,255,.08) !important}
html body .ck.ck-editor__main>.ck-editor__editable,html body .ck.ck-editor__editable:not(.ck-editor__nested-editable){background:rgba(255,255,255,.03) !important;color:#e6eaf2 !important;border-color:rgba(255,255,255,.09) !important}
html body .ck.ck-editor__editable.ck-focused:not(.ck-editor__nested-editable){border-color:#3b82f6 !important;box-shadow:none !important}
html body .ck.ck-dropdown__panel,html body .ck.ck-balloon-panel{background:#141a28 !important;border-color:rgba(255,255,255,.09) !important}
html body .ck.ck-list,html body .ck.ck-list__item .ck-button{background:transparent !important;color:#e6eaf2 !important}
html body .sg-md-caption.md-fg.md-primary{color:#8d97ab !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-fix'))return;var s=document.createElement('style');s.id='pdb-fix';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-unread: clear difference between read and unread messages in the list */
;(function(){var css=String.raw`
html body .view-list .sg-message-list-item .sg-md-subhead,html body .view-list .sg-message-list-item .sg-md-body,html body .view-list .sg-message-list-item .sg-tile-date{font-weight:400 !important;color:#AEB6C4 !important}
html body .view-list .sg-message-list-item.unread .sg-md-subhead,html body .view-list .sg-message-list-item.unread .sg-md-body,html body .view-list .unread .sg-md-subhead,html body .view-list .unread .sg-md-body{font-weight:700 !important;color:#FFFFFF !important}
html body .view-list .sg-message-list-item.unread .sg-tile-date,html body .view-list .unread .sg-tile-date{font-weight:600 !important;color:#8DB8FF !important}
html body .view-list .sg-message-list-item.unread,html body .view-list md-list-item.unread{box-shadow:inset 3px 0 0 #6EA8FE}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-unread'))return;var s=document.createElement('style');s.id='pdb-unread';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-mailview: lighter message view, attachments as light glass, readable address chips */
;(function(){var css=String.raw`
html body .view-detail md-card{background:linear-gradient(155deg,rgba(235,240,248,0.16) 0%,rgba(235,240,248,0.05) 35%,rgba(235,240,248,0) 60%),rgba(130,137,152,0.62) !important}
html body .msg-body .sg-mail-part{background:transparent !important;color:#EEF3FF !important;padding:0 !important;border-radius:0 !important}
html body .msg-body .sg-mail-part[ng-bind-html]{background:#FFFFFF !important;color:#111827 !important;padding:12px !important;border-radius:14px !important}
html body .msg-body .sg-mail-part md-card{background:rgba(255,255,255,0.12) !important;border:1px solid rgba(225,230,238,0.28) !important;border-radius:14px !important;box-shadow:0 4px 14px rgba(0,0,0,0.18) !important;-webkit-backdrop-filter:none;backdrop-filter:none;margin:6px 8px 6px 0 !important;min-width:220px}
html body .msg-body .sg-mail-part md-card md-card-content,html body .msg-body .sg-mail-part md-card md-dialog-actions{background:transparent !important}
html body .msg-body .sg-attachment-name{color:#EEF3FF !important;font-weight:500}
html body .msg-body .sg-attachment-size{color:#C9CFDA !important}
html body .msg-body .sg-label-outline{color:#EEF3FF !important;border-color:rgba(225,230,238,0.45) !important;background:rgba(255,255,255,0.08) !important;border-radius:6px}
html body .msg-body .sg-mail-part md-card md-icon{color:#DDE3EC !important}
html body .msg-body .sg-mail-part md-card .md-button:hover{background:rgba(255,255,255,0.12) !important;border-radius:50%}
html body .view-detail md-chip,html body md-card md-chip{background:rgba(255,255,255,0.12) !important;color:#E4E8EF !important;border:1px solid rgba(225,230,238,0.22)}
html body .view-detail md-chip md-icon{color:#C9CFDA !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-mailview'))return;var s=document.createElement('style');s.id='pdb-mailview';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-top: graphic icon buttons and date tile in the top bar */
;(function(){var css=String.raw`
html body md-toolbar.toolbar-main{min-height:68px !important;height:68px !important;padding:0 10px !important}
html body md-toolbar.toolbar-main .md-toolbar-tools{height:68px !important;max-height:68px !important;gap:10px}
html body md-toolbar.toolbar-main .md-icon-button{width:42px !important;height:42px !important;min-width:42px !important;min-height:42px !important;padding:0 !important;margin:0 3px !important;border-radius:13px !important;display:inline-flex !important;align-items:center;justify-content:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 14px rgba(0,0,0,.25) !important;transition:transform .15s ease,box-shadow .15s ease,background .15s ease !important}
html body md-toolbar.toolbar-main .md-icon-button md-icon{font-size:23px !important;width:23px !important;height:23px !important;min-width:23px;min-height:23px;line-height:23px !important;margin:0 !important;background:linear-gradient(180deg,#ffffff 0%,#e1e7f0 50%,#aebfd9 100%) !important;-webkit-background-clip:text !important;background-clip:text !important;color:transparent !important;-webkit-text-fill-color:transparent !important;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}
html body md-toolbar.toolbar-main .md-icon-button:hover:not([disabled]){transform:translateY(-1px);background:linear-gradient(160deg,rgba(255,255,255,.18),rgba(255,255,255,.06)) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 8px 20px rgba(0,0,0,.3) !important}
html body md-toolbar.toolbar-main .sg-toolbar-group-last .md-icon-button[disabled]{opacity:1 !important;background:linear-gradient(150deg,#6b8fd0 0%,#4a6fae 55%,#3d5a8f 100%) !important;border-color:rgba(190,210,245,.45) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 6px 18px rgba(74,111,174,.45) !important}
html body md-toolbar.toolbar-main .sg-toolbar-group-last .md-icon-button[disabled] md-icon{background:none !important;color:#fff !important;-webkit-text-fill-color:#fff !important}
html body md-toolbar.toolbar-main .sg-toolbar-group-last .md-icon-button:last-child{margin-left:14px !important}
html body md-toolbar.toolbar-main .sg-toolbar-group-last .md-icon-button:last-child:hover md-icon{background:linear-gradient(180deg,#ffd0d0,#f08a8a) !important;-webkit-background-clip:text !important;background-clip:text !important}
html body md-toolbar.toolbar-main .sg-date-today{order:-1;margin:0 4px 0 6px !important;width:50px;height:50px;border-radius:14px;display:flex !important;align-items:center;justify-content:center;padding-top:12px;box-sizing:border-box;position:relative;overflow:hidden;font-size:24px !important;font-weight:600 !important;line-height:1 !important;letter-spacing:-.5px;color:#f3f6fb !important;background:linear-gradient(170deg,rgba(255,255,255,.14),rgba(255,255,255,.04)) !important;border:1px solid rgba(235,240,250,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.15),0 4px 14px rgba(0,0,0,.28)}
html body md-toolbar.toolbar-main .sg-date-today::before{content:"";position:absolute;left:0;right:0;top:0;height:13px;background:linear-gradient(90deg,#6b8fd0,#4a6fae)}
html body md-toolbar.toolbar-main .sg-date-group{order:0;display:flex !important;flex-direction:column;align-items:flex-start !important;justify-content:center !important;padding:0 6px !important;gap:1px}
html body md-toolbar.toolbar-main .sg-date-group p{margin:0 !important;line-height:1.2 !important;text-align:left !important}
html body md-toolbar.toolbar-main .sg-date-group .sg-day{font-size:15px !important;font-weight:600 !important;color:#eef1f5 !important;text-transform:capitalize !important;letter-spacing:0 !important}
html body md-toolbar.toolbar-main .sg-date-group .sg-month,html body md-toolbar.toolbar-main .sg-date-group .sg-year{display:inline !important;font-size:12px !important;color:#9aa1ad !important;text-transform:capitalize !important;letter-spacing:.2px !important}
@media (min-width:1280px){html body md-toolbar.toolbar-main .md-icon-button.hide-gt-md{display:none !important}}
@media (max-width:1279px){html body md-toolbar.toolbar-main .md-icon-button.hide.show-gt-md{display:none !important}}
html body md-toolbar.toolbar-main .sg-toolbar-group-1 > .md-icon-button{order:-2}
html body md-toolbar.toolbar-main .sg-date-group{flex-direction:row !important;flex-wrap:wrap;align-items:baseline !important;align-content:center;width:auto;max-width:170px;column-gap:4px !important;row-gap:2px !important}
html body md-toolbar.toolbar-main .sg-date-group .sg-day{flex-basis:100%}
html body md-toolbar.toolbar-main .sg-date-today{flex:0 0 50px !important;min-width:50px !important;max-width:50px !important}
html body md-toolbar.toolbar-main .sg-date-group{flex:0 0 auto !important;min-width:150px !important;max-width:none !important}
html body md-toolbar.toolbar-main .sg-date-group .sg-month,html body md-toolbar.toolbar-main .sg-date-group .sg-year{display:block !important;flex:0 0 auto !important;width:auto !important}
html body md-toolbar.toolbar-main .sg-date-group{display:grid !important;grid-template-columns:auto auto;justify-content:start !important;justify-items:start;column-gap:4px !important}
html body md-toolbar.toolbar-main .sg-date-group .sg-day{grid-column:1 / -1}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-top'))return;var s=document.createElement('style');s.id='pdb-top';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-user: user block with avatar badge, glass card, settings button, quota bar */
;(function(){var css=String.raw`
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall{margin:10px 10px 6px !important;border-radius:16px !important;min-height:0 !important;height:auto !important;padding:14px 12px !important;display:flex !important;flex-direction:row !important;align-items:center !important;gap:12px;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.035)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 18px rgba(0,0,0,.22) !important}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall sg-avatar-image{flex:0 0 52px !important;width:52px !important;height:52px !important;margin:0 !important;border-radius:50% !important;position:relative;background:linear-gradient(150deg,#6b8fd0 0%,#4a6fae 55%,#3d5a8f 100%) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 0 3px rgba(107,143,208,.22),0 6px 16px rgba(74,111,174,.45) !important;display:flex !important;align-items:center;justify-content:center;overflow:hidden}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall sg-avatar-image .sg-icon-badge-container{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall sg-avatar-image md-icon:not(.sg-icon--badge){color:#fff !important;background:none !important;padding:0 !important;font-size:30px !important;width:30px !important;height:30px !important;min-width:30px;min-height:30px;line-height:30px !important;margin:0 !important}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall sg-avatar-image img{border-radius:50%;width:100%;height:100%;object-fit:cover}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall > div{flex:1 1 auto;min-width:0;display:flex !important;align-items:center !important;gap:8px}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall > div > div{min-width:0;flex:1 1 auto}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .sg-md-title{font-size:16px !important;font-weight:700 !important;color:#f4f6fa !important;margin:0 0 2px !important;line-height:1.25 !important;letter-spacing:.1px}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .md-caption{font-size:12px !important;color:#9fa7b3 !important;margin:0 !important;line-height:1.3 !important}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .md-icon-button{flex:0 0 38px;width:38px !important;height:38px !important;min-width:38px !important;min-height:38px !important;padding:0 !important;margin:0 !important;border-radius:12px !important;display:inline-flex !important;align-items:center;justify-content:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.22) !important;transition:transform .15s ease,background .15s ease}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .md-icon-button:hover{transform:translateY(-1px);background:linear-gradient(160deg,rgba(255,255,255,.18),rgba(255,255,255,.06)) !important}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .md-icon-button md-icon{font-size:21px !important;width:21px !important;height:21px !important;min-width:21px;min-height:21px;line-height:21px !important;margin:0 !important;background:linear-gradient(180deg,#ffffff 0%,#e1e7f0 50%,#aebfd9 100%) !important;-webkit-background-clip:text !important;background-clip:text !important;color:transparent !important;-webkit-text-fill-color:transparent !important;transition:transform .4s ease}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall .md-icon-button:hover md-icon{transform:rotate(60deg)}
html body md-sidenav.md-sidenav-left section.sg-account-section > md-list > md-list-item:first-child{margin:4px 10px !important;border-radius:12px !important;background:rgba(255,255,255,.05) !important;border:1px solid rgba(235,240,250,.10)}
html body md-sidenav.md-sidenav-left .sg-quota md-progress-linear,html body md-sidenav.md-sidenav-left md-progress-linear{margin:6px 14px 2px !important;width:auto !important;height:6px !important;border-radius:6px !important;overflow:hidden}
html body md-sidenav.md-sidenav-left md-progress-linear .md-container{height:6px !important;border-radius:6px !important;background-color:rgba(255,255,255,.10) !important}
html body md-sidenav.md-sidenav-left md-progress-linear .md-bar{height:6px !important;border-radius:6px !important;background:linear-gradient(90deg,#6b8fd0,#4a6fae) !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-user'))return;var s=document.createElement('style');s.id='pdb-user';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-userfix: keep the user card inside the sidebar (no overflow on the right) */
;(function(){var css=String.raw`
html body md-sidenav.md-sidenav-left{overflow-x:hidden !important}
html body md-sidenav.md-sidenav-left > md-toolbar.md-tall{box-sizing:border-box !important;width:auto !important;max-width:calc(100% - 20px) !important;align-self:stretch !important;flex:0 0 auto !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-userfix'))return;var s=document.createElement('style');s.id='pdb-userfix';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-mv: message toolbar with glass action buttons, sender avatar badge, notices as glass bars */
;(function(){var css=String.raw`
html body .view-detail md-card > md-card-actions .sg-icon-button,html body .view-detail md-card > md-card-actions .md-icon-button{width:36px !important;height:36px !important;min-width:36px !important;min-height:36px !important;padding:0 !important;margin:0 3px !important;border-radius:11px !important;display:inline-flex !important;align-items:center;justify-content:center;line-height:1 !important;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04)) !important;border:1px solid rgba(235,240,250,.18) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 3px 10px rgba(0,0,0,.18) !important;transition:transform .15s ease,background .15s ease !important}
html body .view-detail md-card > md-card-actions .sg-icon-button:hover,html body .view-detail md-card > md-card-actions .md-icon-button:hover{transform:translateY(-1px);background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.08)) !important}
html body .view-detail md-card > md-card-actions .sg-icon-button md-icon,html body .view-detail md-card > md-card-actions .md-icon-button md-icon{font-size:20px !important;width:20px !important;height:20px !important;min-width:20px;min-height:20px;line-height:20px !important;margin:0 !important;color:#f1f4f8 !important;fill:#f1f4f8 !important}
html body .view-detail md-card > md-card-actions md-icon svg path:not([fill="none"]){fill:#f1f4f8 !important}
html body .view-detail md-card > md-card-actions .sg-icon-button[aria-label*="erwijder"]:hover md-icon,html body .view-detail md-card > md-card-actions .sg-icon-button[aria-label*="elete"]:hover md-icon{color:#ffb4b4 !important}
html body .view-detail md-card-content sg-avatar-image.md-tile-left{width:44px !important;height:44px !important;min-width:44px;border-radius:50% !important;display:flex !important;align-items:center;justify-content:center;overflow:hidden;background:linear-gradient(150deg,#6b8fd0 0%,#4a6fae 55%,#3d5a8f 100%) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 0 3px rgba(107,143,208,.20),0 4px 12px rgba(74,111,174,.40) !important;margin:0 14px 0 2px !important;flex:0 0 44px !important}
html body .view-detail md-card-content sg-avatar-image.md-tile-left md-icon{color:#fff !important;background:none !important;padding:0 !important;font-size:26px !important;width:26px !important;height:26px !important;min-width:26px;min-height:26px;line-height:26px !important;margin:0 !important}
html body .view-detail md-card-content sg-avatar-image.md-tile-left img{border-radius:50%;width:100%;height:100%;object-fit:cover}
html body .view-detail md-card .hide-print md-list-item:has(md-icon.md-warn){margin:6px 14px !important;border-radius:14px !important;min-height:48px !important;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12) !important}
html body .view-detail md-card md-list-item md-icon.md-warn{width:30px !important;height:30px !important;min-width:30px;border-radius:9px;display:inline-flex !important;align-items:center;justify-content:center;font-size:18px !important;line-height:30px !important;color:#fff !important;background:linear-gradient(150deg,#6b8fd0,#4a6fae) !important;box-shadow:0 3px 10px rgba(74,111,174,.4)}
html body .view-detail md-card md-list-item:has(md-icon.md-warn) p{color:#eef1f5 !important;font-weight:500 !important}
html body .view-detail md-card md-list-item:has(md-icon.md-warn) md-icon:not(.md-warn){color:#e6ebf2 !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-mv'))return;var s=document.createElement('style');s.id='pdb-mv';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-from: sender and recipients in equal rounded boxes, addresses aligned */
;(function(){var css=String.raw`
html body .view-detail md-card-content > div[layout=row]{align-items:stretch !important;gap:12px;padding:0 14px 8px !important;box-sizing:border-box}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact,html body .view-detail md-card-content > div[layout=row] > .msg-recipients{flex:1 1 calc(50% - 6px) !important;max-width:calc(50% - 6px) !important;box-sizing:border-box;margin:0 !important;padding:10px 14px !important;border-radius:14px !important;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12) !important;min-height:68px;display:flex !important;flex-direction:column;justify-content:center}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact > div{align-items:center !important}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact > div > div{display:flex;flex-direction:column;align-items:flex-start;min-width:0}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact > div > div > span{display:block;font-weight:600;color:#f4f6fa !important;line-height:20px;margin:0 0 4px}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact a.md-caption{display:inline-block;line-height:22px;padding:0 10px;border-radius:12px;background:rgba(255,255,255,.12);border:1px solid rgba(225,230,238,.22);color:#E4E8EF !important;text-decoration:none !important;font-size:12px !important;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact a.md-caption:hover{background:rgba(255,255,255,.2)}
html body .view-detail .msg-recipients > .pseudo-input-container--compact{padding:0 !important;margin:0 !important;min-height:0 !important}
html body .view-detail .msg-recipients .pseudo-input-label{position:static !important;transform:none !important;display:block;line-height:20px !important;margin:0 0 4px !important;padding:0 !important;font-size:13px !important;font-weight:600;color:#f4f6fa !important}
html body .view-detail .msg-recipients .pseudo-input-field{margin:0 !important;padding:0 !important;min-height:0 !important;border:0 !important}
html body .view-detail .msg-recipients md-chips .md-chips{padding:0 !important;box-shadow:none !important}
html body .view-detail .msg-recipients md-chip{margin:0 6px 4px 0 !important;height:24px !important;line-height:22px !important;font-size:12px !important}
@media (max-width:599px){html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact,html body .view-detail md-card-content > div[layout=row] > .msg-recipients{flex-basis:100% !important;max-width:100% !important}}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-from'))return;var s=document.createElement('style');s.id='pdb-from';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-login: login page icons as blue tiles, clearer switch, info button as glass tile */
;(function(){var css=String.raw`
html body #loginContent md-input-container > md-icon:not(#password-visibility-icon),html body #loginContent .sg-login-content div[layout=row] > md-icon{width:30px !important;height:30px !important;min-width:30px !important;min-height:30px !important;border-radius:9px !important;display:inline-flex !important;align-items:center;justify-content:center;font-size:18px !important;line-height:30px !important;color:#fff !important;background:linear-gradient(150deg,#6b8fd0 0%,#4a6fae 55%,#3d5a8f 100%) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.30),0 3px 10px rgba(74,111,174,.40) !important}
html body #loginContent md-input-container > md-icon:not(#password-visibility-icon){left:-2px !important;margin-top:-3px !important}
html body #loginContent .sg-login-content div[layout=row] > md-icon{margin:0 8px 22px 0 !important}
html body #loginContent #password-visibility-icon{width:30px !important;height:30px !important;min-width:30px !important;min-height:30px !important;border-radius:9px !important;display:inline-flex !important;align-items:center;justify-content:center;font-size:18px !important;line-height:30px !important;margin-top:-3px !important;color:#e6ebf2 !important;cursor:pointer;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04)) !important;border:1px solid rgba(235,240,250,.18) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 3px 10px rgba(0,0,0,.22) !important;transition:background .15s ease,color .15s ease}
html body #loginContent #password-visibility-icon:hover{color:#fff !important;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.08)) !important}
html body #loginContent md-switch .md-container{width:40px !important}
html body #loginContent md-switch .md-bar{background:rgba(255,255,255,.28) !important;border:1px solid rgba(255,255,255,.38);box-sizing:border-box;height:16px !important;top:4px !important;border-radius:8px !important}
html body #loginContent md-switch .md-thumb{background:#e9edf3 !important;box-shadow:0 2px 6px rgba(0,0,0,.45) !important}
html body #loginContent md-switch.md-checked .md-bar{background:linear-gradient(90deg,#6b8fd0,#4a6fae) !important;border-color:rgba(190,210,245,.6)}
html body #loginContent md-switch.md-checked .md-thumb{background:#fff !important;box-shadow:0 0 0 3px rgba(107,143,208,.35),0 2px 6px rgba(0,0,0,.45) !important}
html body #loginContent md-switch .md-label{color:#fff !important;font-weight:500}
html body #loginContent md-switch:hover .md-bar{border-color:rgba(255,255,255,.6)}
html body #loginContent .md-icon-button:not(.md-fab){width:38px !important;height:38px !important;min-width:38px !important;padding:0 !important;border-radius:12px !important;display:inline-flex !important;align-items:center;justify-content:center;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03)) !important;border:1px solid rgba(235,240,250,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.22) !important}
html body #loginContent .md-icon-button:not(.md-fab) md-icon{color:#e6ebf2 !important;background:none !important;box-shadow:none !important;width:22px !important;height:22px !important;min-width:22px !important;font-size:22px !important;line-height:22px !important;margin:0 !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-login'))return;var s=document.createElement('style');s.id='pdb-login';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-loginfields: login fields as rounded glass boxes */
;(function(){var css=String.raw`
html body #loginContent md-input-container .md-input,html body #loginContent md-input-container input{height:38px !important;line-height:36px !important;padding:0 12px !important;box-sizing:border-box !important;border:1px solid rgba(225,230,238,.22) !important;border-radius:12px !important;background:rgba(255,255,255,.06) !important;color:#f4f6fa !important;transition:border-color .15s ease,background .15s ease,box-shadow .15s ease}
html body #loginContent md-input-container .md-input:hover{border-color:rgba(225,230,238,.38) !important}
html body #loginContent md-input-container.md-input-focused .md-input,html body #loginContent md-input-container .md-input:focus{border-color:#6b8fd0 !important;background:rgba(255,255,255,.09) !important;box-shadow:0 0 0 3px rgba(107,143,208,.25) !important;outline:none}
html body #loginContent md-input-container.md-input-invalid .md-input{border-color:#ff8a8a !important}
html body #loginContent md-input-container input:-webkit-autofill{-webkit-box-shadow:0 0 0 1000px #353942 inset !important;border-radius:12px !important}
html body #loginContent md-input-container .md-errors-spacer{min-height:6px !important}
html body #loginContent md-input-container > md-icon:not(#password-visibility-icon){margin-top:1px !important}
html body #loginContent #password-visibility-icon{margin-top:1px !important}
html body #loginContent md-select .md-select-value{height:38px !important;min-height:38px !important;padding:0 12px !important;box-sizing:border-box;border:1px solid rgba(225,230,238,.22) !important;border-radius:12px !important;background:rgba(255,255,255,.06) !important;color:#f4f6fa !important}
html body #loginContent md-select:focus .md-select-value,html body #loginContent md-select[aria-expanded=true] .md-select-value{border-color:#6b8fd0 !important;box-shadow:0 0 0 3px rgba(107,143,208,.25) !important}
html body #loginContent md-select .md-select-value .md-select-icon{color:#C9CFDA !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-loginfields'))return;var s=document.createElement('style');s.id='pdb-loginfields';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-loginfields2: labels above the rounded login fields */
(function(){
  var css = [
    'html body form[name=loginForm] md-input-container.md-icon-left{margin-top:26px!important}',
    'html body form[name=loginForm] md-input-container.md-icon-left:first-of-type{margin-top:38px!important}',
    'html body form[name=loginForm] md-input-container.md-icon-left > .md-input{padding-left:14px!important;padding-right:14px!important}',
    'html body form[name=loginForm] md-input-container.md-icon-left > label{transform:translate3d(4px,-4px,0) scale(.85)!important;bottom:100%!important;top:auto!important;transform-origin:left top!important;transition:color .15s!important;color:rgba(235,240,250,.7)!important}',
    'html body form[name=loginForm] md-input-container.md-icon-left.md-input-focused > label{color:#a9c4f0!important}',
    'html body form[name=loginForm] md-input-container.md-input-invalid > .md-input{border-color:rgba(255,150,150,.45)!important}',
    'html body form[name=loginForm] .layout-row > md-input-container.md-flex{margin-left:0!important}',
    'html body form[name=loginForm] .layout-row > md-input-container.md-flex > label{left:4px!important;color:rgba(235,240,250,.7)!important}',
    'html body form[name=loginForm] .layout-row > md-input-container.md-flex md-select{margin-left:-4px!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-loginfields2')) return; var s=document.createElement('style'); s.id='pdb-loginfields2'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-logincompact: more compact login page, switch between info and arrow button */
(function(){
  var F = 'html body form[name=loginForm]';
  var css = [
    F+'{position:relative!important}',
    F+' > div > .layout-row.layout-align-center-center:has(md-switch){position:absolute!important;left:44px!important;right:72px!important;bottom:11px!important;height:46px!important;justify-content:center!important;z-index:2!important}',
    F+' md-switch{margin:0!important;display:flex!important;align-items:center!important;width:auto!important;max-width:100%!important;height:auto!important}',
    F+' md-switch .md-container{flex:0 0 40px!important;margin:0 10px 0 0!important}',
    F+' md-switch .md-label{white-space:normal!important;font-size:13px!important;line-height:15px!important;width:auto!important;max-width:110px!important;margin:0!important}',
    F+' md-input-container.md-icon-left{margin-top:22px!important;margin-bottom:4px!important}',
    F+' md-input-container.md-icon-left:first-of-type{margin-top:30px!important}',
    F+' > div > .layout-row.layout-align-start-end{margin-bottom:10px!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-logincompact')) return; var s=document.createElement('style'); s.id='pdb-logincompact'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-darkbox: darker boxes in the message view (sender, To, notices), like the user card */
;(function(){var css=String.raw`
html body .view-detail md-card-content > div[layout=row] > .pseudo-input-container--compact,html body .view-detail md-card-content > div[layout=row] > .msg-recipients,html body .view-detail md-card .hide-print md-list-item:has(md-icon.md-warn){background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,0) 60%),rgba(30,33,41,.34) !important;border-color:rgba(235,240,250,.14) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 4px 14px rgba(0,0,0,.14) !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-darkbox'))return;var s=document.createElement('style');s.id='pdb-darkbox';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-mobile: phone/tablet: opaque message view, wrapping toolbar, top bar without date */
(function(){
  var css = [
    '@media (max-width:1279px){html body .view-detail{background:linear-gradient(180deg,#2b3039,#22262e)!important}}',
    '@media (max-width:959px){html body md-toolbar.toolbar-main .md-toolbar-tools > .sg-date-group.show-gt-md,html body md-toolbar.toolbar-main .md-toolbar-tools > .sg-date-today.show-gt-md,html body md-toolbar.toolbar-main > .sg-date-group.show-gt-md,html body md-toolbar.toolbar-main > .sg-date-today.show-gt-md{display:none!important}}',
    '@media (max-width:599px){',
    'html body md-toolbar.toolbar-main{padding:0 4px!important}',
    'html body md-toolbar.toolbar-main > .md-toolbar-tools{padding:0 4px!important;gap:4px!important}',
    'html body md-toolbar.toolbar-main .md-button.md-icon-button{width:36px!important;height:36px!important;min-width:36px!important;margin:0!important;padding:0!important}',
    'html body .view-detail md-card > md-card-actions{flex-wrap:wrap!important;justify-content:flex-end!important;row-gap:6px!important;height:auto!important;min-height:0!important;overflow:visible!important}',
    'html body .view-detail md-card > md-card-actions .sg-icon-button,html body .view-detail md-card > md-card-actions .md-icon-button{width:34px!important;height:34px!important;margin:0 2px!important}',
    '}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-mobile')) return; var s=document.createElement('style'); s.id='pdb-mobile'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-compose: compose window in glass style */
(function(){
  var E='html body md-dialog#mailEditor';
  var glass='linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(22,26,34,.38)';
  var tile='width:38px!important;height:38px!important;min-width:38px!important;padding:0!important;margin:0 4px!important;border-radius:11px!important;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04))!important;border:1px solid rgba(235,240,250,.18)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.22)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;transition:transform .15s,background .15s!important';
  var T=E+' > form > md-toolbar';
  var C=E+' md-dialog-content';
  var css=[
    E+'{border-radius:22px!important;overflow:hidden!important;border:1px solid rgba(235,240,250,.14)!important;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,0) 50%),rgba(40,44,54,.97)!important;box-shadow:0 24px 60px rgba(0,0,0,.45)!important}',
    T+'{background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03))!important;border-bottom:1px solid rgba(235,240,250,.12)!important;min-height:64px!important}',
    T+' .md-icon-button,'+T+' .sg-icon-button{'+tile+'}',
    T+' .md-icon-button:hover,'+T+' .sg-icon-button:hover{transform:translateY(-1px)!important;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.08))!important}',
    T+' .sg-icon-button[disabled]{opacity:.45!important}',
    T+' md-icon{color:#f1f4f8!important}',
    T+' sg-avatar-image{width:36px!important;height:36px!important;border-radius:50%!important;background:linear-gradient(160deg,#6b8fd0,#4a6fae 55%,#3d5a8f)!important;display:flex!important;align-items:center!important;justify-content:center!important;box-shadow:0 0 0 2px rgba(255,255,255,.12),0 4px 12px rgba(0,0,0,.3)!important}',
    T+' sg-avatar-image md-icon{color:#fff!important}',
    T+' md-autocomplete,'+T+' md-autocomplete md-autocomplete-wrap{background:'+glass+'!important;border-radius:12px!important;box-shadow:none!important}',
    T+' md-autocomplete{border:1px solid rgba(235,240,250,.16)!important}',
    C+'{padding:14px 16px 6px!important;background:transparent!important}',
    C+' md-chips .md-chips{border-radius:12px!important;border:1px solid rgba(235,240,250,.16)!important;background:'+glass+'!important;box-shadow:none!important;padding:4px 10px!important;min-height:40px!important}',
    C+' md-chips .md-chips.md-focused{border-color:rgba(120,160,230,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    C+' md-input-container:not(.sg-mail-editor-content) .md-input{height:40px!important;border-radius:12px!important;border:1px solid rgba(235,240,250,.16)!important;background:'+glass+'!important;padding:0 12px!important}',
    C+' md-input-container.md-input-focused:not(.sg-mail-editor-content) .md-input{border-color:rgba(120,160,230,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    C+' md-input-container:not(.sg-mail-editor-content) > label{padding-left:12px!important}',
    C+' md-input-container.md-input-has-value:not(.sg-mail-editor-content) > label,'+C+' md-input-container.md-input-focused:not(.sg-mail-editor-content) > label{padding-left:4px!important;color:rgba(235,240,250,.7)!important}',
    C+' .pseudo-input-label{color:rgba(235,240,250,.7)!important;font-size:12px!important;transform:none!important;margin:0 0 4px 4px!important}',
    C+' .msg-header-buttons .sg-icon-button{min-width:46px!important;height:28px!important;line-height:26px!important;margin:4px 0!important;padding:0 10px!important;border-radius:14px!important;font-size:12px!important;font-weight:600!important;color:#e9eef6!important;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04))!important;border:1px solid rgba(235,240,250,.18)!important}',
    C+' .msg-header-buttons .sg-icon-button:hover{background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.08))!important}',
    E+' .ck.ck-editor__top .ck-toolbar{border-radius:12px 12px 0 0!important;border:1px solid rgba(235,240,250,.16)!important;background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.03))!important}',
    E+' .ck.ck-editor__main > .ck-editor__editable{border-radius:0 0 12px 12px!important;border:1px solid rgba(235,240,250,.16)!important;border-top:0!important;background:rgba(22,26,34,.35)!important}',
    E+' .ck.ck-editor__main > .ck-editor__editable.ck-focused{border-color:rgba(120,160,230,.55)!important;box-shadow:none!important}',
    E+' md-dialog-actions{background:transparent!important;border-top:1px solid rgba(235,240,250,.10)!important}',
    E+' md-dialog-actions .md-icon-button,'+E+' md-dialog-actions .sg-icon-button{'+tile+'}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-compose')) return; var s=document.createElement('style'); s.id='pdb-compose'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-contact: contact card with larger photo, smaller name */
;(function(){var css=String.raw`
html body .view-detail md-card-content sg-avatar-image.md-avatar.md-tile-left{width:88px !important;height:88px !important;min-width:88px !important;flex:0 0 88px !important;margin:0 18px 0 2px !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 0 3px rgba(107,143,208,.25),0 6px 18px rgba(0,0,0,.30) !important}
html body .view-detail md-card-content sg-avatar-image.md-avatar.md-tile-left img{width:100% !important;height:100% !important;max-width:none !important;max-height:none !important;border-radius:50% !important;object-fit:cover}
html body .view-detail md-card-content sg-avatar-image.md-avatar.md-tile-left md-icon{font-size:46px !important;width:46px !important;height:46px !important;min-width:46px;min-height:46px;line-height:46px !important}
html body .view-detail .sg-md-display-2--thin{font-size:26px !important;line-height:32px !important;font-weight:500 !important;letter-spacing:0 !important;color:#f4f6fa !important}
html body .view-detail .sg-md-display-2-subheader--thin{font-size:14px !important;line-height:20px !important;margin-top:2px !important;color:#C9CFDA !important}
@media (max-width:599px){html body .view-detail md-card-content sg-avatar-image.md-avatar.md-tile-left{width:64px !important;height:64px !important;min-width:64px !important;flex:0 0 64px !important}html body .view-detail .sg-md-display-2--thin{font-size:21px !important;line-height:26px !important}}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-contact'))return;var s=document.createElement('style');s.id='pdb-contact';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* pdb-contactlayout: contact details in glass boxes, in columns */
(function(){
  var V='html body .view-detail md-card-content > section.msg-body';
  var bg='linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,0) 60%),rgba(30,33,41,.34)';
  var css=[
    V+'{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))!important;gap:12px!important;padding-top:14px!important;align-items:start!important}',
    V+' > *{margin:0!important;padding:10px 14px 12px!important;border-radius:16px!important;background:'+bg+'!important;border:1px solid rgba(235,240,250,.14)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 18px rgba(0,0,0,.18)!important;min-width:0!important}',
    V+' > * > .pseudo-input-label,'+V+' > .section .pseudo-input-label{display:block!important;font-size:11px!important;letter-spacing:.06em!important;text-transform:uppercase!important;color:rgba(235,240,250,.65)!important;margin:0 0 4px!important;position:static!important;transform:none!important}',
    V+' .pseudo-input-field,'+V+' .pseudo-input-field span{color:#eef1f5!important;font-size:14px!important}',
    V+' a{color:#a9c4f0!important;text-decoration:none!important}',
    V+' a:hover{text-decoration:underline!important}',
    V+' > .section .pseudo-input-container{padding:0!important;margin:0 0 6px!important}',
    V+' md-list{padding:0!important;background:transparent!important}',
    V+' md-list-item{min-height:40px!important;padding:0!important}',
    V+' md-list-item sg-avatar-image{width:30px!important;height:30px!important;min-width:30px!important;border-radius:9px!important;background:linear-gradient(160deg,#6b8fd0,#4a6fae 55%,#3d5a8f)!important;display:flex!important;align-items:center!important;justify-content:center!important;margin:0 10px 0 0!important;box-shadow:none!important;flex:0 0 30px!important}',
    V+' md-list-item sg-avatar-image md-icon{color:#fff!important;font-size:18px!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-contactlayout')) return; var s=document.createElement('style'); s.id='pdb-contactlayout'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-contacthead: contact photo and name in a glass box */
(function(){
  var H='html body .view-detail md-card-content > header.msg-header:has(sg-avatar-image.md-avatar)';
  var bg='linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,0) 60%),rgba(30,33,41,.34)';
  var css=[
    H+'{padding:14px 18px!important;border-radius:18px!important;background:'+bg+'!important;border:1px solid rgba(235,240,250,.14)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 18px rgba(0,0,0,.18)!important;align-items:center!important;margin:0 0 2px!important}',
    H+' .msg-header-content{display:flex!important;flex-direction:column!important;justify-content:center!important}',
    H+' .sg-md-display-2-subheader--thin:empty{display:none!important}',
    H+' md-chips md-chips-wrap:not(:has(md-chip)){display:none!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-contacthead')) return; var s=document.createElement('style'); s.id='pdb-contacthead'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-dialogs: all dialogs (calendar: view/edit appointment, etc.) in glass style */
(function(){
  var D='html body md-dialog:not(#mailEditor)';
  var glass='linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,0) 60%),rgba(30,33,41,.34)';
  var tile='width:38px!important;height:38px!important;min-width:38px!important;padding:0!important;margin:0 4px!important;border-radius:11px!important;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04))!important;border:1px solid rgba(235,240,250,.18)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px rgba(0,0,0,.22)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important';
  var css=[
    D+'{border-radius:22px!important;overflow:hidden!important;border:1px solid rgba(235,240,250,.14)!important;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,0) 50%),rgba(40,44,54,.97)!important;box-shadow:0 24px 60px rgba(0,0,0,.45)!important;color:#eef1f5!important}',
    D+' md-toolbar{background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03))!important;border-bottom:1px solid rgba(235,240,250,.12)!important;color:#f1f4f8!important}',
    D+' md-toolbar .sg-icon-toolbar-bg{opacity:.06!important}',
    D+' md-toolbar .md-icon-button:not(.ng-hide){'+tile+'}',
    D+' md-toolbar .md-icon-button:hover{background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,.08))!important}',
    D+' md-toolbar md-icon{color:#f1f4f8!important}',
    D+' md-dialog-content,'+D+' md-content,'+D+' form{background:transparent!important;color:#eef1f5!important}',
    D+' md-card{background:'+glass+'!important;border:1px solid rgba(235,240,250,.14)!important;border-radius:16px!important;box-shadow:none!important;color:#eef1f5!important}',
    D+' md-list-item > md-icon:first-child,'+D+' md-list-item .md-list-item-inner > md-icon:first-child{color:#a9c4f0!important}',
    D+' .pseudo-input-label,'+D+' md-input-container label,'+D+' label{color:rgba(235,240,250,.7)!important}',
    D+' .md-input,'+D+' md-select .md-select-value,'+D+' input,'+D+' textarea{color:#eef1f5!important;border-color:rgba(235,240,250,.22)!important}',
    D+' md-radio-button .md-label,'+D+' md-checkbox .md-label,'+D+' .md-label{color:#eef1f5!important}',
    D+' md-dialog-actions{background:transparent!important;border-top:1px solid rgba(235,240,250,.10)!important;padding:10px 14px!important;gap:8px!important}',
    D+' md-dialog-actions .md-button:not(.md-icon-button){border-radius:12px!important;padding:0 16px!important;min-height:36px!important;line-height:36px!important;color:#eef1f5!important;background:linear-gradient(160deg,rgba(255,255,255,.14),rgba(255,255,255,.04))!important;border:1px solid rgba(235,240,250,.18)!important;text-transform:none!important;font-weight:600!important}',
    D+' md-dialog-actions .md-button.md-warn{color:#ffb4b4!important}',
    D+' md-dialog-actions .md-button.md-primary:not(.md-warn),'+D+' md-dialog-actions .md-button.md-accent{background:linear-gradient(160deg,#6b8fd0,#4a6fae)!important;border-color:rgba(160,190,240,.5)!important;color:#fff!important}',
    D+' md-dialog-actions .md-button[disabled]{opacity:.45!important}',
    D+' md-dialog-content.sg-has-form-sections{padding:12px 14px!important;background:transparent!important}',
    D+' md-dialog-content .sg-form-section{background:'+glass+'!important;border:1px solid rgba(235,240,250,.14)!important;border-radius:16px!important;margin:0 0 12px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08)!important;color:#eef1f5!important}',
    D+' md-dialog-content .sg-form-section:last-child{margin-bottom:0!important}',
    D+' .md-input,'+D+' md-select .md-select-value{border-bottom-color:rgba(235,240,250,.25)!important}',
    D+' .md-input::placeholder{color:rgba(235,240,250,.5)!important}',
    D+' md-select .md-select-value .md-select-icon,'+D+' .md-datepicker-triangle-button .md-datepicker-expand-triangle{color:rgba(235,240,250,.7)!important;border-top-color:rgba(235,240,250,.7)!important}',
    D+' md-datepicker .md-datepicker-input-container{border-bottom-color:rgba(235,240,250,.25)!important}',
    D+' md-datepicker .md-datepicker-button md-icon,'+D+' .md-datepicker-calendar-icon{color:#a9c4f0!important;fill:#a9c4f0!important}',
    D+' md-radio-button .md-off{border-color:rgba(235,240,250,.6)!important}',
    D+' md-checkbox .md-icon{border-color:rgba(235,240,250,.6)!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-dialogs')) return; var s=document.createElement('style'); s.id='pdb-dialogs'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-calcompact: rounded events; more compact appointment view and editor */
(function(){
  var D='html body md-dialog:not(#mailEditor)';
  var C=D+' md-dialog-content';
  var F=D+' md-dialog-content.sg-has-form-sections';
  var css=[
    'html body .sg-event{border-radius:10px!important;overflow:hidden!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(0,0,0,.22)!important}',
    'html body .sg-calendar-list .sg-event{margin:3px 0!important}',
    'html body .days .sg-event,html body .sg-calendar-day .sg-event{border-radius:7px!important}',
    C+' > md-list{padding:6px 0!important}',
    C+' md-list-item,'+C+' md-list-item .md-list-item-inner,'+C+' md-list-item .md-no-style{min-height:38px!important;height:auto!important}',
    C+' md-list-item.md-3-line,'+C+' md-list-item.md-3-line .md-no-style{min-height:0!important;padding-top:4px!important;padding-bottom:4px!important}',
    C+' md-list-item > md-icon:first-child{margin-top:7px!important;margin-bottom:7px!important;margin-right:20px!important}',
    C+' md-list-item.md-3-line{align-items:center!important}',
    C+' md-list-item.md-3-line > md-icon:first-child{margin-top:0!important;margin-bottom:0!important}',
    C+' md-list-item:has(> p > a):not(:has(> p > a:not(:empty))){display:none!important}',
    F+' .sg-form-section{padding:4px 14px 6px!important}',
    F+' md-input-container{margin-top:10px!important;margin-bottom:2px!important}',
    F+' md-input-container .md-errors-spacer{min-height:0!important}',
    F+' md-radio-group md-radio-button,'+F+' md-checkbox{margin-top:6px!important;margin-bottom:6px!important}',
    F+' .sg-form-section > *{margin-top:0!important}',
    F+' .md-padding{padding-top:4px!important;padding-bottom:4px!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-calcompact')) return; var s=document.createElement('style'); s.id='pdb-calcompact'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-prefs: preferences in glass style (top bar, tabs, card, day picker, save button) */
(function(){
  var css=[
    'html body md-toolbar.toolbar-main.md-tall{min-height:68px!important;height:68px!important;max-height:68px!important;overflow:visible!important}',
    'html body md-toolbar.toolbar-main.md-tall > .md-fab{top:74px!important;bottom:auto!important;right:24px!important;width:48px!important;height:48px!important;min-width:0!important;background:linear-gradient(160deg,#6b8fd0,#4a6fae)!important;border:1px solid rgba(160,190,240,.5)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 6px 16px rgba(0,0,0,.3)!important;z-index:3!important}',
    'html body md-toolbar.toolbar-main.md-tall > .md-fab[disabled]{opacity:.5!important}',
    'html body md-tabs md-tabs-wrapper{background:transparent!important;border:0!important}',
    'html body md-tabs md-tabs-canvas{height:44px!important}',
    'html body md-tabs md-tab-item{border-radius:12px!important;margin:4px!important;padding:8px 18px!important;line-height:20px!important;height:36px!important;text-transform:none!important;font-weight:600!important;color:rgba(235,240,250,.75)!important;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(255,255,255,.02))!important;border:1px solid rgba(235,240,250,.12)!important}',
    'html body md-tabs md-tab-item.md-active{color:#fff!important;background:linear-gradient(160deg,#6b8fd0,#4a6fae)!important;border-color:rgba(160,190,240,.5)!important}',
    'html body md-tabs md-ink-bar{display:none!important}',
    'html body md-tab-content > div > md-content.md-padding,html body [ui-view] > md-content.md-inline-form{margin:12px 16px 16px!important;padding:16px 20px!important;border-radius:18px!important;background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,0) 60%),rgba(30,33,41,.34)!important;border:1px solid rgba(235,240,250,.14)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 18px rgba(0,0,0,.18)!important}',
    'html body md-grid-tile.sg-icon-button.md-accent{border-radius:10px!important;background:linear-gradient(160deg,#6b8fd0,#4a6fae)!important;border:1px solid rgba(160,190,240,.5)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.2)!important}',
    'html body md-grid-tile.sg-icon-button:not(.md-accent){border-radius:10px!important;background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.03))!important;border:1px solid rgba(235,240,250,.16)!important}',
    'html body .pseudo-input-container > .pseudo-input-label{color:rgba(235,240,250,.7)!important}'
  ].join('\n');
  function mark(){
    var tbs=document.querySelectorAll('md-toolbar:not(.toolbar-main)');
    for(var i=0;i<tbs.length;i++){ if(tbs[i].querySelector(':scope > .sg-toolbar-group-1')) tbs[i].classList.add('toolbar-main'); }
  }
  function add(){if(window.PDB_THEME==='original')return;
    if(!document.getElementById('pdb-prefs')){ var s=document.createElement('style'); s.id='pdb-prefs'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
    mark();
    if(window.MutationObserver && document.body){ var n=0; var mo=new MutationObserver(function(){ mark(); if(++n>400) mo.disconnect(); }); mo.observe(document.body,{childList:true,subtree:true}); }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-prefsfields: input and select fields in preferences as rounded glass boxes */
(function(){
  var S=['html body md-tab-content md-content','html body [ui-view] > md-content'];
  function q(x){ return S.map(function(s){return s+' '+x;}).join(','); }
  var box='height:40px!important;border-radius:12px!important;border:1px solid rgba(235,240,250,.16)!important;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(22,26,34,.38)!important;padding:0 12px!important;box-sizing:border-box!important';
  var css=[
    q('md-input-container')+'{margin-top:22px!important;margin-bottom:6px!important}',
    q('md-input-container > label:not(.md-no-float)')+'{transform:translate3d(2px,-4px,0) scale(.85)!important;bottom:100%!important;top:auto!important;transform-origin:left top!important;color:rgba(235,240,250,.7)!important}',
    q('md-input-container .md-input')+','+q('md-input-container md-select .md-select-value')+'{'+box+';display:flex!important;align-items:center!important;color:#eef1f5!important}',
    q('md-input-container md-select')+'{margin:0!important}',
    q('md-input-container.md-input-focused .md-input')+','+q('md-select:focus .md-select-value')+'{border-color:rgba(120,160,230,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    q('md-input-container textarea.md-input')+'{height:auto!important;min-height:40px!important;padding:8px 12px!important}',
    q('md-select .md-select-value .md-select-icon')+'{color:rgba(235,240,250,.7)!important}',
    q('md-chips .md-chips')+'{border-radius:12px!important;border:1px solid rgba(235,240,250,.16)!important;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(22,26,34,.38)!important;box-shadow:none!important;padding:4px 10px!important}',
    q('.md-errors-spacer')+'{min-height:0!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-prefsfields')) return; var s=document.createElement('style'); s.id='pdb-prefsfields'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-checks: checkboxes and radio buttons in glass style, everywhere */
(function(){
  var css=[
    'html body md-checkbox .md-container{width:20px!important;height:20px!important}',
    'html body md-checkbox .md-icon{width:20px!important;height:20px!important;border-radius:6px!important;border:1.5px solid rgba(235,240,250,.45)!important;background:linear-gradient(160deg,rgba(255,255,255,.10),rgba(255,255,255,.02)),rgba(22,26,34,.35)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.10)!important;transition:background .15s,border-color .15s!important}',
    'html body md-checkbox:not(.md-checked):hover .md-icon{border-color:rgba(235,240,250,.7)!important}',
    'html body md-checkbox.md-checked .md-icon{background:linear-gradient(160deg,#7d9fe0,#4a6fae)!important;border-color:rgba(170,200,245,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18),inset 0 1px 0 rgba(255,255,255,.25)!important}',
    'html body md-checkbox.md-checked .md-icon:after{border-color:#fff!important;left:5.5px!important;top:1.5px!important}',
    'html body md-checkbox[disabled] .md-icon{opacity:.5!important}',
    'html body md-radio-button .md-off{border-color:rgba(235,240,250,.45)!important;border-width:1.5px!important;background:rgba(22,26,34,.35)!important}',
    'html body md-radio-button.md-checked .md-off{border-color:rgba(170,200,245,.8)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    'html body md-radio-button .md-on{background:linear-gradient(160deg,#7d9fe0,#4a6fae)!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-checks')) return; var s=document.createElement('style'); s.id='pdb-checks'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-categories: category fields in preferences (contacts/calendar), trash tiles, glass buttons */
(function(){
  var css = [
"html body md-tab-content md-content md-list-item:has(> md-input-container){align-items:center!important;padding-right:16px!important;box-sizing:border-box!important}",
"html body md-tab-content md-content md-list-item > md-input-container:not(:has(> label)){margin:6px 0!important;padding:0!important}",
"html body md-tab-content md-content md-list-item > md-input-container .md-errors-spacer{display:none!important;min-height:0!important}",
"html body md-tab-content md-content md-list-item > md-input-container ~ .md-button{flex:0 0 40px!important;width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;padding:0!important;margin:0 0 0 8px!important;border-radius:12px!important;background:rgba(235,240,250,.06)!important;border:1px solid rgba(235,240,250,.16)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;box-shadow:none!important}",
"html body md-tab-content md-content md-list-item > md-input-container ~ .md-button md-icon{font-size:0!important;width:20px!important;height:20px!important;min-width:20px!important;min-height:20px!important;line-height:20px!important;color:rgba(235,240,250,.72)!important;background:none!important;margin:0!important}",
"html body md-tab-content md-content md-list-item > md-input-container ~ .md-button md-icon::before{content:'delete_outline';font-family:'Material Icons';font-size:20px;line-height:20px;font-feature-settings:'liga';-webkit-font-feature-settings:'liga'}",
"html body md-tab-content md-content md-list-item > md-input-container ~ .md-button:hover{background:rgba(220,90,90,.18)!important;border-color:rgba(230,110,110,.5)!important}",
"html body md-tab-content md-content md-list-item > md-input-container ~ .md-button:hover md-icon{color:#f2a6a6!important}",
"html body md-tab-content md-content .md-button:not(.md-icon-button):not(.sg-icon-button):not(.md-fab){border-radius:12px!important;padding:0 16px!important;background:rgba(235,240,250,.07)!important;border:1px solid rgba(235,240,250,.16)!important;text-transform:none!important;font-weight:500!important;color:#e8ecf4!important}",
"html body md-tab-content md-content .md-button:not(.md-icon-button):not(.sg-icon-button):not(.md-fab):hover{background:rgba(100,140,220,.22)!important;border-color:rgba(125,159,224,.5)!important}"
  ].join("\n");
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-categories')) return; var s=document.createElement('style'); s.id='pdb-categories'; s.textContent=css; document.head.appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-fieldsall: the same rounded glass input fields everywhere (dialogs, contact editor, sidebar, search bar),
   time/date pickers, sliders, date picker popup, trash tiles, folder toggles fixed */
(function(){
  var S=['html body md-dialog:not(:has(#mailEditor)):not(:has(.sg-mail-editor))','html body .view-detail md-card','html body md-sidenav'];
  function q(x){ return S.map(function(s){return s+' '+x;}).join(','); }
  var glass='border-radius:12px!important;border:1px solid rgba(235,240,250,.16)!important;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(22,26,34,.38)!important;box-sizing:border-box!important';
  var box='height:40px!important;'+glass+';padding:0 12px!important';
  var T='html body form.sg-toolbar-secondary md-input-container';
  var B='html body .md-button:has(> md-icon[aria-label="remove_circle"])';
  var P='html body .md-datepicker-calendar-pane';
  var css=[
    /* folder tree: the expand toggle is not a checkbox */
    'html body md-checkbox.sg-folder .md-container{width:18px!important;height:18px!important}',
    'html body md-checkbox.sg-folder .md-icon, html body md-checkbox.sg-folder.md-checked .md-icon{background:none!important;border:0!important;box-shadow:none!important}',
    'html body md-checkbox.sg-folder .md-icon::after{border-color:transparent!important}',
    /* input fields */
    q('md-input-container:not(.md-icon-left)')+'{margin-top:20px!important;margin-bottom:6px!important}',
    q('md-input-container > label:not(.md-no-float)')+'{transform:translate3d(2px,-4px,0) scale(.85)!important;bottom:100%!important;top:auto!important;transform-origin:left top!important;color:rgba(235,240,250,.7)!important}',
    q('md-input-container .md-input')+','+q('md-select .md-select-value')+'{'+box+';display:flex!important;align-items:center!important;color:#eef1f5!important;border-bottom-width:1px!important}',
    q('md-input-container textarea.md-input')+'{height:auto!important;min-height:40px!important;padding:8px 12px!important;display:block!important}',
    q('md-input-container.md-input-focused .md-input')+','+q('md-select:focus .md-select-value')+'{border-color:rgba(120,160,230,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    q('md-select .md-select-value .md-select-icon')+'{color:rgba(235,240,250,.7)!important}',
    q('md-chips .md-chips')+'{'+glass+';box-shadow:none!important;padding:4px 10px!important;min-height:40px!important}',
    q('.md-errors-spacer')+'{min-height:0!important}',
    /* date and time pickers */
    q('md-datepicker .md-datepicker-input-container')+','+q('sg-timepicker .sg-timepicker-input-container')+'{'+glass+';height:40px!important;display:inline-flex!important;align-items:center!important;padding:0 6px 0 12px!important;margin-left:0!important}',
    q('md-datepicker .md-datepicker-input')+','+q('sg-timepicker .sg-timepicker-input')+'{border:0!important;background:none!important;height:auto!important;padding:0!important;color:#eef1f5!important}',
    q('md-datepicker .md-datepicker-expand-triangle')+','+q('sg-timepicker .sg-timepicker-expand-triangle')+'{border-top-color:rgba(235,240,250,.7)!important}',
    q('md-datepicker .md-datepicker-button md-icon')+','+q('sg-timepicker .sg-timepicker-button md-icon')+'{color:rgba(235,240,250,.75)!important}',
    /* title field at the top of dialogs */
    'html body md-dialog > form > md-toolbar:has(md-input-container), html body md-dialog > md-toolbar:has(md-input-container){padding-top:12px!important;height:auto!important;min-height:64px!important;max-height:none!important}',
    'html body md-dialog md-toolbar md-input-container{margin-top:14px!important;margin-bottom:6px!important}',
    /* sliders */
    'html body md-slider .md-track-container{height:4px!important}',
    'html body md-slider .md-track{background:rgba(235,240,250,.18)!important;border-radius:4px!important;height:4px!important}',
    'html body md-slider .md-track.md-track-fill{background:linear-gradient(90deg,#7d9fe0,#4a6fae)!important}',
    'html body md-slider .md-thumb:after{background:linear-gradient(160deg,#9db8ec,#5a7fc0)!important;border:2px solid rgba(235,240,250,.85)!important;box-shadow:0 0 0 4px rgba(100,140,220,.18)!important}',
    'html body md-slider.md-min .md-thumb:after{background:rgba(22,26,34,.9)!important;border-color:rgba(235,240,250,.6)!important}',
    'html body md-slider .md-sign{background:#4a6fae!important}',
    'html body md-slider .md-sign:after{border-top-color:#4a6fae!important}',
    'html body md-slider .md-focus-ring{background:rgba(100,140,220,.25)!important}',
    /* date picker popup */
    P+'{border-radius:14px!important;overflow:hidden!important;border:1px solid rgba(235,240,250,.18)!important;box-shadow:0 18px 40px rgba(0,0,0,.45)!important;background:rgba(32,37,47,.96)!important;backdrop-filter:blur(14px)!important}',
    P+' .md-datepicker-input-mask{display:none!important}',
    P+' .md-datepicker-calendar, '+P+' md-calendar, '+P+' .md-calendar{background:transparent!important}',
    P+' .md-calendar-day-header, '+P+' .md-calendar-day-header th{background:rgba(255,255,255,.05)!important;color:rgba(235,240,250,.65)!important}',
    P+' .md-calendar-date-selection-indicator{border-radius:10px!important}',
    P+' .md-calendar-date:hover .md-calendar-date-selection-indicator{background:rgba(100,140,220,.22)!important}',
    P+' .md-calendar-selected-date .md-calendar-date-selection-indicator, '+P+' .md-calendar-date.md-focus.md-calendar-selected-date .md-calendar-date-selection-indicator{background:linear-gradient(160deg,#7d9fe0,#4a6fae)!important;color:#fff!important}',
    P+' .md-calendar-date.md-calendar-date-today .md-calendar-date-selection-indicator{border:1px solid rgba(125,159,224,.8)!important}',
    P+' .md-calendar-month-label{color:#9db8ec!important;font-weight:600!important}',
    /* readable button labels (contact editor) */
    'html body label.button-label{color:rgba(235,240,250,.82)!important}',
    /* remove buttons as trash tiles everywhere, add buttons blue */
    B+'{width:36px!important;height:36px!important;min-width:36px!important;min-height:36px!important;padding:0!important;border-radius:11px!important;background:rgba(235,240,250,.06)!important;border:1px solid rgba(235,240,250,.16)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;align-self:center!important;box-shadow:none!important}',
    B+' md-icon{font-size:0!important;width:20px!important;height:20px!important;min-width:20px!important;min-height:20px!important;line-height:20px!important;color:rgba(235,240,250,.72)!important;margin:0!important;background:none!important}',
    B+' md-icon::before{content:"delete_outline";font-family:"Material Icons";font-size:20px;line-height:20px;font-feature-settings:"liga";-webkit-font-feature-settings:"liga"}',
    B+':hover{background:rgba(220,90,90,.18)!important;border-color:rgba(230,110,110,.5)!important}',
    B+':hover md-icon{color:#f2a6a6!important}',
    'html body .md-button > md-icon[aria-label="add_circle"]{color:#9db8ec!important}',
    /* search bar in the message list */
    T+'{margin-top:14px!important;margin-bottom:0!important;padding-top:0!important}',
    T+' > label{transform:translate3d(2px,-2px,0) scale(.8)!important;bottom:100%!important;top:auto!important;transform-origin:left bottom!important;color:rgba(235,240,250,.65)!important}',
    T+' .md-input, '+T+' md-select .md-select-value{height:34px!important;'+glass+';padding:0 10px!important;color:#eef1f5!important;display:flex!important;align-items:center!important;border-bottom-width:1px!important}',
    T+'.md-input-focused .md-input{border-color:rgba(120,160,230,.7)!important;box-shadow:0 0 0 3px rgba(100,140,220,.18)!important}',
    T+' md-select{margin:0!important}',
    T+' .md-errors-spacer{display:none!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-fieldsall')) return; var s=document.createElement('style'); s.id='pdb-fieldsall'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-nghide: whatever SOGo hides (ng-hide) stays hidden, even when a theme rule sets display.
   Example: Help button (no help URL) and Administration button (admins only) in the top bar. */
(function(){
  var css='html:root body .ng-hide.ng-hide.ng-hide:not(.ng-hide-animate){display:none!important}';
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-nghide')) return; var s=document.createElement('style'); s.id='pdb-nghide'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-carddark: darker, blue-grey card (message view, contact, calendar) */
(function(){
  var css=[
    'html:root body .view-detail md-card{background:linear-gradient(155deg,rgba(200,215,240,.10) 0%,rgba(200,215,240,.03) 35%,rgba(200,215,240,0) 60%),rgba(50,57,72,.80)!important;border:1px solid rgba(235,240,250,.12)!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-carddark')) return; var s=document.createElement('style'); s.id='pdb-carddark'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-rcptcenter: To/Cc/Bcc chips vertically centred in their box in the message view */
(function(){
  var css=[
    'html:root body .view-detail .msg-recipients md-chips.sg-readonly .md-chips{display:flex!important;flex-wrap:wrap!important;align-items:center!important;align-content:center!important;padding:5px 6px!important;min-height:38px!important;box-sizing:border-box!important}',
    'html:root body .view-detail .msg-recipients md-chips.sg-readonly md-chip{margin:2px 4px 2px 0!important;float:none!important;display:inline-flex!important;align-items:center!important;height:26px!important;line-height:26px!important}',
    'html:root body .view-detail .msg-recipients md-chips.sg-readonly md-chip .md-chip-content{line-height:26px!important}'
  ].join('\n');
  function add(){if(window.PDB_THEME==='original')return; if(document.getElementById('pdb-rcptcenter')) return; var s=document.createElement('style'); s.id='pdb-rcptcenter'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-themeswitch (picker): Preferences > General > 'Theme'. Works in every mode, also 'original'.
   Own listbox styled like the themed md-select-menu (no native select, so the hover uses theme colours too).
   Its style is in <style id="xpdb-themepicker">: deliberately not 'pdb-' so the Light converter leaves it alone. */
(function(){
  if (!/\/Preferences/.test(location.pathname)) return;
  var T = window.PDB_T || function(k){ return k; };
  var OPTS = [['dark','Liquid Glass Dark'],['light','Liquid Glass Light'],['original',T('original')],['auto',T('auto')]];
  var CSS = [
    '#pdb-themeswitch-row{position:relative;margin:8px 0 18px;max-width:420px;display:flex;flex-direction:column;gap:6px}',
    '#pdb-themeswitch-row .pdb-tp-label{font-size:12px;opacity:.75}',
    '#pdb-themeswitch{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;height:40px;padding:0 8px 0 12px;box-sizing:border-box;border-radius:12px;font:inherit;font-size:15px;text-align:left;cursor:pointer;outline:none;transition:border-color .15s,box-shadow .15s,background .15s}',
    '#pdb-themeswitch .pdb-tp-arrow,#pdb-tp-list .pdb-tp-check{font-family:"Material Icons";font-weight:normal;font-style:normal;font-size:22px;line-height:1;letter-spacing:normal;text-transform:none;white-space:nowrap;-webkit-font-feature-settings:"liga";font-feature-settings:"liga";-webkit-font-smoothing:antialiased}',
    '#pdb-tp-list{position:absolute;left:0;right:0;top:100%;margin:6px 0 0;padding:6px;list-style:none;border-radius:16px;z-index:1000;box-sizing:border-box;outline:none}',
    '#pdb-tp-list[hidden]{display:none}',
    '#pdb-tp-list li{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:38px;padding:0 10px 0 12px;border-radius:9px;cursor:pointer;font-size:15px;user-select:none}',
    '#pdb-tp-list li .pdb-tp-check{font-size:18px;visibility:hidden}',
    '#pdb-tp-list li[aria-selected="true"] .pdb-tp-check{visibility:visible}',
    /* Dark */
    'html.pdb-dark #pdb-themeswitch{color:#eef1f5;border:1px solid rgba(235,240,250,.16);background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(22,26,34,.38)}',
    'html.pdb-dark #pdb-themeswitch:hover{border-color:rgba(235,240,250,.30)}',
    'html.pdb-dark #pdb-themeswitch:focus-visible,html.pdb-dark #pdb-themeswitch[aria-expanded="true"]{border-color:rgba(120,160,230,.7);box-shadow:0 0 0 3px rgba(100,140,220,.18)}',
    'html.pdb-dark #pdb-themeswitch .pdb-tp-arrow{color:rgba(235,240,250,.7)}',
    'html.pdb-dark #pdb-tp-list{color:#eef1f5;background:rgba(44,48,58,.97);border:1px solid rgba(210,218,230,.16);box-shadow:0 18px 40px rgba(0,0,0,.45);-webkit-backdrop-filter:blur(28px) saturate(190%);backdrop-filter:blur(28px) saturate(190%)}',
    'html.pdb-dark #pdb-tp-list li.pdb-tp-active{background:rgba(255,255,255,.075)}',
    'html.pdb-dark #pdb-tp-list li[aria-selected="true"]{background:rgba(110,140,190,.30)}',
    'html.pdb-dark #pdb-tp-list li[aria-selected="true"].pdb-tp-active{background:rgba(110,140,190,.40)}',
    'html.pdb-dark #pdb-tp-list li .pdb-tp-check{color:#8db8ff}',
    /* Light */
    'html.pdb-light #pdb-themeswitch{color:#0b1324;border:1px solid rgba(15,23,42,.14);background:linear-gradient(160deg,rgba(255,255,255,.85),rgba(255,255,255,.55))}',
    'html.pdb-light #pdb-themeswitch:hover{border-color:rgba(15,23,42,.28)}',
    'html.pdb-light #pdb-themeswitch:focus-visible,html.pdb-light #pdb-themeswitch[aria-expanded="true"]{border-color:rgba(46,76,120,.6);box-shadow:0 0 0 3px rgba(46,76,120,.15)}',
    'html.pdb-light #pdb-themeswitch .pdb-tp-arrow{color:rgba(11,19,36,.55)}',
    'html.pdb-light #pdb-tp-list{color:rgb(19,23,32);background:rgba(246,248,252,.97);border:1px solid rgba(26,33,44,.16);box-shadow:0 18px 40px rgba(30,58,120,.18);-webkit-backdrop-filter:blur(28px) saturate(190%);backdrop-filter:blur(28px) saturate(190%)}',
    'html.pdb-light #pdb-tp-list li.pdb-tp-active{background:rgba(74,111,174,.13)}',
    'html.pdb-light #pdb-tp-list li[aria-selected="true"]{color:#3d5a8f;font-weight:600}',
    'html.pdb-light #pdb-tp-list li .pdb-tp-check{color:#3d5a8f}',
    /* Original (standard SOGo): neutral Material */
    'html.pdb-original #pdb-themeswitch{color:rgba(0,0,0,.87);border:1px solid rgba(0,0,0,.24);background:#fff}',
    'html.pdb-original #pdb-themeswitch:focus-visible,html.pdb-original #pdb-themeswitch[aria-expanded="true"]{border-color:rgba(0,0,0,.54)}',
    'html.pdb-original #pdb-themeswitch .pdb-tp-arrow{color:rgba(0,0,0,.54)}',
    'html.pdb-original #pdb-tp-list{color:rgba(0,0,0,.87);background:#fff;border:1px solid rgba(0,0,0,.08);box-shadow:0 8px 24px rgba(0,0,0,.2)}',
    'html.pdb-original #pdb-tp-list li.pdb-tp-active{background:#eeeeee}',
    'html.pdb-original #pdb-tp-list li[aria-selected="true"]{background:#e0e0e0}'
  ].join('\n');

  function current(){ return window.PDB_THEME_CHOICE || window.PDB_DEFAULT_THEME || 'light'; }
  function labelOf(v){ for (var i=0;i<OPTS.length;i++) if (OPTS[i][0]===v) return OPTS[i][1]; return v; }
  function dirty(){
    try { var f=document.querySelector('form[name=preferencesForm]'); var c=f && window.angular && angular.element(f).controller('form'); return !!(c && c.$dirty); } catch(e) { return false; }
  }
  function choose(v){
    if (v === current()) return true;
    if (dirty() && !window.confirm(T('dirty'))) return false;
    try { window.localStorage.setItem('pdb-theme', v); } catch(e) { window.alert(T('nostore')); return false; }
    location.reload();
    return true;
  }
  function addCss(){
    if (document.getElementById('xpdb-themepicker')) return;
    var s=document.createElement('style'); s.id='xpdb-themepicker'; s.textContent=CSS;
    (document.head||document.documentElement).appendChild(s);
  }
  function build(){
    var host=document.querySelector('#generalOptionsView-content > div');
    if (!host || document.getElementById('pdb-themeswitch-row')) return;
    addCss();
    var row=document.createElement('div'); row.id='pdb-themeswitch-row';
    var lab=document.createElement('span'); lab.className='pdb-tp-label'; lab.id='pdb-tp-label'; lab.textContent=T('theme');
    var btn=document.createElement('button'); btn.type='button'; btn.id='pdb-themeswitch';
    btn.setAttribute('aria-haspopup','listbox'); btn.setAttribute('aria-expanded','false');
    btn.setAttribute('aria-labelledby','pdb-tp-label pdb-themeswitch');
    var val=document.createElement('span'); val.className='pdb-tp-val'; val.textContent=labelOf(current());
    var arr=document.createElement('span'); arr.className='pdb-tp-arrow'; arr.setAttribute('aria-hidden','true'); arr.textContent='arrow_drop_down';
    btn.appendChild(val); btn.appendChild(arr);
    var list=document.createElement('ul'); list.id='pdb-tp-list'; list.setAttribute('role','listbox');
    list.setAttribute('aria-labelledby','pdb-tp-label'); list.tabIndex=-1; list.hidden=true;
    var items=[];
    for (var i=0;i<OPTS.length;i++){
      var li=document.createElement('li'); li.setAttribute('role','option'); li.id='pdb-tp-opt-'+OPTS[i][0];
      li.setAttribute('data-value',OPTS[i][0]); li.setAttribute('aria-selected', OPTS[i][0]===current() ? 'true' : 'false');
      var t=document.createElement('span'); t.textContent=OPTS[i][1];
      var ck=document.createElement('span'); ck.className='pdb-tp-check'; ck.setAttribute('aria-hidden','true'); ck.textContent='check';
      li.appendChild(t); li.appendChild(ck); list.appendChild(li); items.push(li);
    }
    var active=0;
    function setActive(n){
      active=(n+items.length)%items.length;
      for (var j=0;j<items.length;j++) items[j].classList.toggle('pdb-tp-active', j===active);
      list.setAttribute('aria-activedescendant', items[active].id);
    }
    function open(){
      if (!list.hidden) return;
      list.hidden=false; btn.setAttribute('aria-expanded','true');
      var cur=0; for (var j=0;j<items.length;j++) if (items[j].getAttribute('data-value')===current()) cur=j;
      setActive(cur); list.focus();
      document.addEventListener('mousedown', outside, true);
    }
    function close(refocus){
      if (list.hidden) return;
      list.hidden=true; btn.setAttribute('aria-expanded','false');
      document.removeEventListener('mousedown', outside, true);
      if (refocus) btn.focus();
    }
    function outside(e){ if (!row.contains(e.target)) close(false); }
    function pick(n){ var v=items[n].getAttribute('data-value'); if (choose(v)) close(true); }
    btn.addEventListener('click', function(e){ e.preventDefault(); if (list.hidden) open(); else close(true); });
    btn.addEventListener('keydown', function(e){
      if (e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Enter'||e.key===' '){ e.preventDefault(); open(); }
    });
    list.addEventListener('keydown', function(e){
      switch(e.key){
        case 'ArrowDown': e.preventDefault(); setActive(active+1); break;
        case 'ArrowUp': e.preventDefault(); setActive(active-1); break;
        case 'Home': e.preventDefault(); setActive(0); break;
        case 'End': e.preventDefault(); setActive(items.length-1); break;
        case 'Enter': case ' ': e.preventDefault(); pick(active); break;
        case 'Escape': e.preventDefault(); e.stopPropagation(); close(true); break;
        case 'Tab': close(false); break;
      }
    });
    list.addEventListener('mousemove', function(e){ var li=e.target.closest && e.target.closest('li[role=option]'); if (li) setActive(items.indexOf(li)); });
    list.addEventListener('click', function(e){ var li=e.target.closest && e.target.closest('li[role=option]'); if (li) pick(items.indexOf(li)); });
    row.appendChild(lab); row.appendChild(btn); row.appendChild(list);
    host.insertBefore(row, host.firstChild);
  }
  function start(){
    build();
    if (window.MutationObserver && document.body) {
      var t=null;
      new MutationObserver(function(){ if (t) return; t=setTimeout(function(){ t=null; build(); }, 150); }).observe(document.body,{childList:true,subtree:true});
    }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
/* pdb-light: Liquid Glass Light. When PDB_THEME==='light', converts the colours of all pdb- style blocks
   to a light variant (invert lightness, keep accents, white glass, softer shadows). */
(function(){
  if(window.PDB_THEME!=='light') return;
  function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
  function rgb2hsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),h=0,s=0,l=(mx+mn)/2;
    if(mx!==mn){var d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);
      h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6;}return [h,s,l];}
  function hsl2rgb(h,s,l){function f(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;}
    if(s===0)return [l*255,l*255,l*255];var q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;return [f(p,q,h+1/3)*255,f(p,q,h)*255,f(p,q,h-1/3)*255];}
  function parse(c){var m;
    if((m=c.match(/^#([0-9a-f]{3,8})$/i))){var x=m[1];if(x.length<6)x=x.split('').map(function(ch){return ch+ch;}).join('');
      return [parseInt(x.substr(0,2),16),parseInt(x.substr(2,2),16),parseInt(x.substr(4,2),16),x.length>=8?parseInt(x.substr(6,2),16)/255:1];}
    if((m=c.match(/^rgba?\(([^)]*)\)$/i))){var p=m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);return [p[0],p[1],p[2],p.length>3?p[3]:1];}
    return null;}
  function out(r,g,b,a){return 'rgba('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+','+(+a.toFixed(3))+')';}
  function mapColor(c,prop){var v=parse(c);if(!v)return c;var r=v[0],g=v[1],b=v[2],a=v[3];
    var hsl=rgb2hsl(r,g,b),h=hsl[0],s=hsl[1],l=hsl[2];
    if(/shadow/.test(prop)){ if(l<.5) return out(20,30,50,a*.35); return out(255,255,255,Math.min(a*1.6,.9)); }
    var bg=!CLIP&&/background|^--lg-(bg|surface|pane|list|topbar|btn|sheen)/.test(prop);
    if(s>.35&&l>.18&&l<.88){ /* accent */
      if(prop==='color'&&l>.55){var t=hsl2rgb(h,Math.min(s,.6),.38);return out(t[0],t[1],t[2],a);}
      if(bg&&a<.35&&l>.55){var u=hsl2rgb(h,s,.5);return out(u[0],u[1],u[2],a);}
      return c; }
    if(bg&&l>.8){ if(a<.6) return out(255,255,255,Math.min(.38+a*2.4,.92)); return c; }   /* white glass; white areas (mail content) stay white */
    if(!bg&&l<.4) return c;                                  /* dark text was already on white */
    if(!bg&&l>=.99&&a>.9&&(prop==='color'||prop==='-webkit-text-fill-color')) return c;          /* white on blue stays white */
    var nl=clamp(1-l,.1,.975); if(bg&&nl>.6) nl=clamp(nl+.02,.6,.985);
    var ns=s; if(!bg&&nl<.4) ns=Math.min(s,.25);
    var k=hsl2rgb(h,ns,nl); return out(k[0],k[1],k[2],a);}
  var COLOR=/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g, CLIP=false;
  function decl(body){ return body.replace(/(--[\w-]+|[a-z-]+)\s*:([^;{}]+)/gi,function(m,prop,val){
      if(!COLOR.test(val)){COLOR.lastIndex=0;return m;} COLOR.lastIndex=0;
      var p=prop.toLowerCase(); return prop+':'+val.replace(COLOR,function(c){return mapColor(c,p);});}); }
  function conv(css){
    css=css.replace(/color-scheme\s*:\s*dark/g,'color-scheme:light');
    /* per rule; text with background-clip:text (graphic icons) counts as text colour */
    return css.replace(/\{([^{}]*)\}/g,function(m,body){ CLIP=/background-clip\s*:\s*text/i.test(body); var r='{'+decl(body)+'}'; CLIP=false; return r; });}
  function fix(s){ if(!s||s.getAttribute('data-pdb-light')) return; if(!/^pdb-/.test(s.id||'')||s.id==='pdb-themeswitch') return;
    s.textContent=conv(s.textContent); s.setAttribute('data-pdb-light','1'); }
  function all(){ var ss=document.querySelectorAll('style[id]'); for(var i=0;i<ss.length;i++) fix(ss[i]); }
  /* fixed additions for light */
  var EXTRA=['html.pdb-light body .sg-event, html.pdb-light body .sg-event .text, html.pdb-light body .sg-event md-icon{color:#fff!important}',
    'html.pdb-light body .md-fab:not(.md-mini){background:linear-gradient(150deg,#6b8fd0 0%,#4a6fae 60%,#3d5a8f 100%)!important;border-color:rgba(255,255,255,.5)!important}',
    'html.pdb-light body .md-fab:not(.md-mini) md-icon{color:#fff!important}'].join('\n');
  function extra(){ if(document.getElementById('pdb-light-extra')) return; var e=document.createElement('style'); e.id='pdb-light-extra'; e.setAttribute('data-pdb-light','1'); e.textContent=EXTRA; document.head.appendChild(e); }
  document.documentElement.classList.add('pdb-light');
  function start(){ all(); extra();
    var mo=new MutationObserver(function(ms){ms.forEach(function(m){[].forEach.call(m.addedNodes,function(n){if(n.tagName==='STYLE')fix(n);});});});
    mo.observe(document.head,{childList:true}); if(document.body) mo.observe(document.body,{childList:true}); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(start,0); }); else start();
})();

/* lg-lightpopups: in Liquid Glass Light all drop-downs and menus (md-select, md-menu, autocomplete, date picker) in light glass */
(function(){
  if(window.PDB_THEME!=='light') return;
  var L='html.pdb-light body ';
  var css=[L+'md-select-menu',L+'md-select-menu md-content',L+'md-menu-content',L+'.md-autocomplete-suggestions-container',L+'.md-autocomplete-suggestions',L+'.md-datepicker-calendar-pane',L+'.md-datepicker-calendar-pane .md-datepicker-calendar'].join(',')+'{background:rgba(246,248,252,.97)!important}'+
    [L+'md-select-menu md-option:not([disabled]):hover',L+'md-select-menu md-option.md-focused',L+'md-menu-content md-menu-item>.md-button:hover',L+'md-menu-content md-menu-item>.md-button:focus',L+'.md-autocomplete-suggestions li:hover',L+'.md-autocomplete-suggestions li.selected'].join(',')+'{background:rgba(74,111,174,.13)!important}'+
    L+'md-select-menu md-option[selected]{color:#3d5a8f!important;font-weight:600}';
  function go(){ if(document.getElementById('lg-lightpopups')) return; var s=document.createElement('style'); s.id='lg-lightpopups'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.head) go(); else document.addEventListener('DOMContentLoaded', go);
})();

/* lg-lightunread: in Liquid Glass Light unread mail in black bold (pdb-unread sets white, which is for Dark) */
(function(){
  if(window.PDB_THEME!=='light') return;
  var L='html.pdb-light body .view-list ';
  var css=[
    L+'.sg-message-list-item.unread .sg-md-subhead,'+L+'.sg-message-list-item.unread .sg-md-body,'+L+'.unread .sg-md-subhead,'+L+'.unread .sg-md-body{color:#0b1324!important;font-weight:700!important}',
    L+'.sg-message-list-item.unread .sg-tile-date,'+L+'.unread .sg-tile-date{color:#2e4c78!important;font-weight:700!important}',
    L+'.sg-message-list-item.unread,'+L+'md-list-item.unread{box-shadow:inset 3px 0 0 #4a6fae}'
  ].join('\n');
  function go(){ if(document.getElementById('lg-lightunread')) return; var s=document.createElement('style'); s.id='lg-lightunread'; s.textContent=css; (document.body||document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(go,0); }); else go();
})();

/* lg-pdfpreview: 'View attachment' on a PDF or image shows a preview in a glass window instead of downloading.
   Many mail programs send PDFs as application/octet-stream, so the browser saves them.
   We fetch the file ourselves and hand it to the browser's PDF viewer as application/pdf (or show the image).
   Id without 'pdb-' so the Light converter does not change the style. */
(function(){
  var CSS=[
    '#lg-pdfp{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(10,14,22,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
    '#lg-pdfp .lg-pdfp-box{display:flex;flex-direction:column;width:min(1100px,94vw);height:92vh;border-radius:18px;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.45)}',
    '#lg-pdfp .lg-pdfp-bar{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 16px;font-size:15px;font-weight:600}',
    '#lg-pdfp .lg-pdfp-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#lg-pdfp .lg-pdfp-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;border:1px solid transparent;cursor:pointer;text-decoration:none;background:transparent;color:inherit;font-family:"Material Icons";font-size:21px;font-weight:normal;-webkit-font-feature-settings:"liga";font-feature-settings:"liga"}',
    '#lg-pdfp iframe{flex:1;width:100%;border:0;background:#525659}',
    '#lg-pdfp .lg-pdfp-msg{flex:1;display:flex;align-items:center;justify-content:center;font-size:15px;opacity:.8}',
    'html.pdb-dark #lg-pdfp .lg-pdfp-box{background:rgba(44,48,58,.97);border:1px solid rgba(210,218,230,.16);color:#eef1f5}',
    'html.pdb-dark #lg-pdfp .lg-pdfp-btn{background:rgba(255,255,255,.06);border-color:rgba(235,240,250,.14)}',
    'html.pdb-dark #lg-pdfp .lg-pdfp-btn:hover{background:rgba(255,255,255,.14)}',
    'html.pdb-light #lg-pdfp .lg-pdfp-box{background:rgba(246,248,252,.97);border:1px solid rgba(26,33,44,.16);color:#131720}',
    'html.pdb-light #lg-pdfp .lg-pdfp-btn{background:rgba(255,255,255,.7);border-color:rgba(15,23,42,.14)}',
    'html.pdb-light #lg-pdfp .lg-pdfp-btn:hover{background:rgba(74,111,174,.13)}',
    'html.pdb-original #lg-pdfp .lg-pdfp-box,html:not(.pdb-dark):not(.pdb-light) #lg-pdfp .lg-pdfp-box{background:#fff;color:rgba(0,0,0,.87)}',
    'html.pdb-original #lg-pdfp .lg-pdfp-btn:hover{background:#eee}',
    '@media (max-width:600px){#lg-pdfp .lg-pdfp-box{width:100vw;height:100vh;border-radius:0}}',
    '#lg-pdfp .lg-pdfp-img{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;background:#2a2d33;padding:12px;box-sizing:border-box}',
    'html.pdb-light #lg-pdfp .lg-pdfp-img{background:#e9edf4}',
    '#lg-pdfp .lg-pdfp-img img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.25)}'
  ].join('\n');
  var cur=null;
  function addCss(){ if(document.getElementById('lg-pdfpreview')) return; var s=document.createElement('style'); s.id='lg-pdfpreview'; s.textContent=CSS; (document.head||document.documentElement).appendChild(s); }
  function close(){ if(!cur) return; document.removeEventListener('keydown', onKey, true); if(cur.url) URL.revokeObjectURL(cur.url); cur.el.remove(); cur=null; }
  function onKey(e){ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); close(); } }
  function btn(icon, title){ var b=document.createElement('a'); b.className='lg-pdfp-btn'; b.textContent=icon; b.title=title; b.setAttribute('aria-label',title); b.setAttribute('role','button'); b.tabIndex=0; return b; }
  function open(href, name){
    addCss(); close();
    var wrap=document.createElement('div'); wrap.id='lg-pdfp'; wrap.setAttribute('role','dialog'); wrap.setAttribute('aria-modal','true'); wrap.setAttribute('aria-label',name);
    var box=document.createElement('div'); box.className='lg-pdfp-box';
    var bar=document.createElement('div'); bar.className='lg-pdfp-bar';
    var nm=document.createElement('span'); nm.className='lg-pdfp-name'; nm.textContent=name;
    var bNew=btn('open_in_new',(window.PDB_T?PDB_T('newtab'):'Open in new tab')); bNew.target='_blank'; bNew.rel='noopener';
    var bDl=btn('file_download',(window.PDB_T?PDB_T('save'):'Save')); bDl.href=href.replace(/\/([^\/]+)$/,'/asAttachment/$1');
    var bX=btn('close',(window.PDB_T?PDB_T('close'):'Close')); bX.addEventListener('click',function(e){ e.preventDefault(); close(); });
    bar.appendChild(nm); bar.appendChild(bNew); bar.appendChild(bDl); bar.appendChild(bX);
    var msg=document.createElement('div'); msg.className='lg-pdfp-msg'; msg.textContent=(window.PDB_T?PDB_T('loading'):'Loading preview…');
    box.appendChild(bar); box.appendChild(msg); wrap.appendChild(box);
    wrap.addEventListener('mousedown',function(e){ if(e.target===wrap) close(); });
    document.body.appendChild(wrap);
    cur={el:wrap,url:null};
    document.addEventListener('keydown', onKey, true);
    var mine=cur;
    fetch(href,{credentials:'same-origin'}).then(function(r){ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function(buf){
      if(cur!==mine) return;
      var ext=(name.split('.').pop()||'').toLowerCase(), IMG={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp'};
      var url=URL.createObjectURL(new Blob([buf],{type:IMG[ext]||'application/pdf'})); cur.url=url;
      bNew.href=url;
      var f; if(IMG[ext]){ f=document.createElement('div'); f.className='lg-pdfp-img'; var im=document.createElement('img'); im.alt=name; im.src=url; f.appendChild(im); } else { f=document.createElement('iframe'); f.title=name; f.src=url; }
      box.replaceChild(f,msg); bX.focus();
    }).catch(function(){ if(cur===mine) msg.textContent=(window.PDB_T?PDB_T('failed'):'The preview could not be loaded.'); });
  }
  document.addEventListener('click', function(e){
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
    var a=e.target.closest&&e.target.closest('a[href]'); if(!a||a.closest('#lg-pdfp')) return;
    var h=a.getAttribute('href')||'';
    if(!/\/Mail\/.+\.(pdf|png|jpe?g|gif|webp|bmp)$/i.test(h) || /\/asAttachment\//.test(h)) return;
    e.preventDefault(); e.stopPropagation();
    var name=decodeURIComponent(h.split('/').pop());
    open(a.href, name);
  }, true);
})();

/* lg-loginpolish: login card a bit darker than the page, SOGo wordmark under the logo, logo readable in Light.
   Own id (not pdb-) so the Light colour converter leaves these colours alone. */
(function(){
  if(window.PDB_THEME==='original') return;
  var L='html body #loginContent';
  var css=[
    /* Dark: card slightly darker than the page */
    L+'{background:var(--lg-sheen),rgba(14,17,23,.52)!important}',
    L+' .sg-login, '+L+' .sg-login.md-bg{background:rgba(10,12,17,.32)!important}',
    /* Light: card and right half a shade darker than the page background */
    'html.pdb-light body #loginContent{background:linear-gradient(155deg,rgba(255,255,255,.28),rgba(255,255,255,0) 55%),rgba(168,181,205,.62)!important;border-color:rgba(60,80,120,.22)!important;border-top-color:rgba(255,255,255,.7)!important}',
    'html.pdb-light body #loginContent .sg-login, html.pdb-light body #loginContent .sg-login.md-bg{background:rgba(70,92,135,.16)!important;border-left-color:rgba(60,80,120,.20)!important}',
    L+' .sg-logo{display:flex;flex-direction:column;align-items:center}',
    /* the SOGo wordmark (logo from sogo.nu, embedded so no external request is made) under the logo */
    L+' .sg-logo::after{content:"";display:block;width:96px;height:52px;margin:-4px auto 12px;background:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%2274.5%2054.5%20642.8%20355.0%22%3E%3Cpath%20fill%3D%22%2350BD37%22%20d%3D%22M643.711%2C144.938C633.849%2C144.938%20626.847%2C137.721%20626.847%2C128.035C626.847%2C118.341%20633.849%2C111.123%20643.711%2C111.123C653.65%2C111.123%20660.652%2C118.341%20660.652%2C128.035C660.652%2C137.721%20653.65%2C144.938%20643.711%2C144.938ZM643.681%2C94.5835C624.154%2C94.5835%20610.288%2C108.861%20610.288%2C128.035C610.288%2C147.2%20624.154%2C161.478%20643.681%2C161.478C663.335%2C161.478%20677.202%2C147.2%20677.202%2C128.035C677.202%2C108.861%20663.335%2C94.5835%20643.681%2C94.5835ZM643.652%2C178.811C614.019%2C178.811%20592.965%2C157.13%20592.965%2C128.035C592.965%2C98.9315%20614.019%2C77.2602%20643.652%2C77.2602C673.48%2C77.2602%20694.525%2C98.9315%20694.525%2C128.035C694.525%2C157.13%20673.48%2C178.811%20643.652%2C178.811ZM643.613%2C58.4876C603.032%2C58.4876%20574.212%2C88.1791%20574.212%2C128.035C574.212%2C167.882%20603.032%2C197.564%20643.613%2C197.564C684.458%2C197.564%20713.288%2C167.882%20713.288%2C128.035C713.288%2C88.1791%20684.458%2C58.4876%20643.613%2C58.4876ZM157.492%2C182.836L136.653%2C177.871C117.684%2C173.513%20108.048%2C168.538%20108.048%2C154.858C108.048%2C139.307%20123.903%2C133.079%20138.21%2C133.079C152.752%2C133.079%20163.377%2C140.345%20169.635%2C151.656C169.654%2C151.704%20169.684%2C151.753%20169.723%2C151.812C169.85%2C152.057%20169.997%2C152.292%20170.124%2C152.537L170.154%2C152.517C172.122%2C155.494%20175.432%2C157.482%20178.997%2C157.482C185.068%2C157.482%20189.465%2C153.095%20189.465%2C147.024C189.465%2C144.703%20188.966%2C142.245%20187.879%2C140.394C177.205%2C122.248%20159.607%2C114.424%20139.454%2C114.424C112.093%2C114.424%2085.6524%2C128.104%2085.6524%2C158.266C85.6524%2C185.95%20113.023%2C194.038%20122.972%2C196.516L142.871%2C201.187C158.109%2C204.918%20170.546%2C209.903%20170.546%2C224.504C170.546%2C241.298%20153.134%2C248.77%20136.34%2C248.77C119.241%2C248.77%20106.579%2C240.025%2097.8541%2C227.118L97.8443%2C227.118C95.9054%2C224.288%2092.899%2C222.3%2089.2169%2C222.3C83.2826%2C222.3%2078.5037%2C227.177%2078.7191%2C233.102C78.8171%2C235.52%2079.6201%2C237.567%2080.854%2C239.32C94.5246%2C259.777%20114.296%2C267.425%20136.34%2C267.425C164.641%2C267.425%20192.942%2C254.362%20192.942%2C222.643C192.942%2C202.127%20177.704%2C187.507%20157.492%2C182.836ZM296.617%2C248.682C263.038%2C248.682%20241.886%2C223.495%20241.886%2C190.846C241.886%2C158.187%20263.038%2C133%20296.617%2C133C330.52%2C133%20351.662%2C158.187%20351.662%2C190.846C351.662%2C223.495%20330.52%2C248.682%20296.617%2C248.682ZM296.617%2C114.345C251.531%2C114.345%20219.499%2C146.994%20219.499%2C190.846C219.499%2C234.688%20251.531%2C267.337%20296.617%2C267.337C342.016%2C267.337%20374.048%2C234.688%20374.048%2C190.846C374.048%2C146.994%20342.016%2C114.345%20296.617%2C114.345ZM514.985%2C232.818C514.221%2C233.552%20513.448%2C234.277%20512.606%2C234.972C511.509%2C235.981%20510.236%2C237.068%20508.786%2C238.155C500.032%2C244.491%20488.976%2C248.163%20476.049%2C248.163C442.46%2C248.163%20421.318%2C222.976%20421.318%2C190.327C421.318%2C157.668%20442.46%2C132.481%20476.049%2C132.481C509.942%2C132.481%20531.084%2C157.668%20531.084%2C190.327C531.084%2C207.376%20525.316%2C222.369%20514.985%2C232.818ZM464.797%2C315.733C467.304%2C315.733%20469.899%2C315.566%20472.592%2C315.233C477.567%2C314.607%20482.101%2C314.332%20486.204%2C314.332C505.281%2C314.44%20514.995%2C319.983%20520.851%2C326.387C526.697%2C332.831%20528.95%2C341.566%20528.94%2C348.989C528.95%2C352.544%20528.391%2C355.726%20527.774%2C357.636C524.856%2C366.488%20518.961%2C372.511%20509.932%2C377.045C500.972%2C381.491%20489.015%2C383.763%20476.51%2C383.743C472.034%2C383.743%20467.481%2C383.459%20462.986%2C382.921C454.486%2C381.941%20443.244%2C378.289%20435.096%2C371.923C430.993%2C368.751%20427.614%2C364.99%20425.235%2C360.534C422.875%2C356.059%20421.406%2C350.869%20421.396%2C344.23L421.396%2C343.495C421.651%2C331.254%20427.272%2C323.126%20433.431%2C317.221C436.477%2C314.342%20439.611%2C312.198%20441.892%2C310.836C442.255%2C310.621%20442.597%2C310.425%20442.911%2C310.249C448.953%2C313.823%20456.454%2C315.762%20464.797%2C315.733ZM476.049%2C113.826C430.964%2C113.826%20398.922%2C146.475%20398.922%2C190.327C398.922%2C219.96%20413.562%2C244.461%20436.976%2C257.241C436.663%2C257.554%20436.359%2C257.877%20436.066%2C258.2C430.014%2C264.83%20426.919%2C273.32%20426.909%2C281.909C426.9%2C285.698%20427.526%2C289.586%20428.868%2C293.307C425.832%2C295.246%20422.209%2C297.9%20418.497%2C301.386C409.547%2C309.72%20399.921%2C323.733%20399.637%2C343.123C399.627%2C343.573%20399.627%2C343.946%20399.627%2C344.23C399.617%2C354.218%20401.987%2C363.227%20406.031%2C370.778C412.113%2C382.147%20421.582%2C390.059%20431.355%2C395.338C441.187%2C400.626%20451.44%2C403.436%20460.381%2C404.533C465.708%2C405.17%20471.114%2C405.512%20476.51%2C405.512C491.532%2C405.493%20506.514%2C402.957%20519.549%2C396.572C532.524%2C390.285%20543.678%2C379.464%20548.496%2C364.285C549.926%2C359.771%20550.689%2C354.649%20550.709%2C348.989C550.689%2C337.492%20547.389%2C323.449%20537.058%2C311.855C526.727%2C300.221%20509.638%2C292.455%20486.204%2C292.563C481.112%2C292.563%20475.687%2C292.916%20469.919%2C293.63C468.058%2C293.856%20466.354%2C293.963%20464.797%2C293.963C457.619%2C293.915%20454.016%2C291.927%20451.871%2C289.899C449.756%2C287.833%20448.698%2C285.101%20448.669%2C281.909C448.659%2C278.657%20449.942%2C275.24%20452.106%2C272.909C454.319%2C270.598%20457.071%2C269.031%20461.869%2C268.972C462.3%2C268.972%20462.761%2C268.982%20463.231%2C269.021C466.306%2C269.237%20469.292%2C269.345%20472.191%2C269.345C496.173%2C269.393%20514.212%2C261.961%20526.482%2C251.737C538.791%2C241.514%20545.294%2C229.077%20548.369%2C219.255L548.329%2C219.245C551.669%2C210.422%20553.48%2C200.688%20553.48%2C190.327C553.48%2C146.475%20521.448%2C113.826%20476.049%2C113.826Z%22%2F%3E%3C%2Fsvg%3E) center/contain no-repeat}',
    /* Light: logo (light-blue letters, e.g. the @) gets more contrast */
    'html.pdb-light body #loginContent .sg-logo img{filter:saturate(1.25) brightness(.78) contrast(1.12) drop-shadow(0 0 1px rgba(20,40,90,.55))}',
    /* Light: page background a shade darker on the login page; the gradient stays (overlay below all content) */
    "html.pdb-light body:has(#loginContent)::after{content:'';position:fixed;inset:0;background:rgba(10,20,40,.075);pointer-events:none;z-index:-1}",
    /* SOGo version under the wordmark (text taken from SOGo's own About box) */
    L+' .sg-logo > *{order:0}', L+' .sg-logo::after{order:1}',
    L+' .lg-version{order:2;margin:-8px 0 8px;font-size:11px;line-height:14px;letter-spacing:.06em;color:rgba(235,240,250,.55);text-align:center}',
    'html.pdb-light body #loginContent .lg-version{color:rgba(30,48,86,.55)}',
    /* phones: compact card that only takes the height of its content, centred on the page */
    '@media (max-width:599px){'+
      'html body [ui-view=login] > md-content{justify-content:center!important;padding:12px 0!important;box-sizing:border-box}'+
      L+'{flex:0 0 auto!important;margin:0 12px!important;min-height:0!important}'+
      L+' .sg-logo{margin:14px auto 0!important}'+
      L+' .sg-logo > div.md-padding{padding:4px 16px 0!important}'+
      L+' .sg-logo img{max-height:13vh!important;margin:0 auto!important}'+
      L+' .sg-logo::after{margin:-2px auto 4px!important}'+
      L+' .lg-version{margin:-4px 0 4px!important}'+
      L+' .sg-login, '+L+' .sg-login.md-bg{flex:0 0 auto!important;flex-grow:0!important;padding-bottom:14px!important;border-left:0!important}'+
      L+' .sg-login-content{margin:0 auto!important}'+
    '}'
  ].join('\n');
  function version(){
    var logo=document.querySelector('#loginContent .sg-logo'); if(!logo||logo.querySelector('.lg-version')) return;
    var t=document.getElementById('aboutBox.html'); var m=t && /Version\s+([0-9][0-9.]*)/.exec(t.textContent||t.innerHTML||'');
    if(!m) return; var v=document.createElement('div'); v.className='lg-version'; v.textContent='v'+m[1]; logo.appendChild(v);
  }
  function add(){ version(); if(document.getElementById('lg-loginpolish')) return; var s=document.createElement('style'); s.id='lg-loginpolish'; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

/* pdb-monthdays: readable day numbers in the calendar month view (SOGo's own CSS makes them light grey/white) */
;(function(){var css=String.raw`
html body [ui-view=calendars] .calendarView.monthView md-grid-tile .sg-calendar-tile-header,html body [ui-view=calendars] .calendarView.monthView md-grid-tile .sg-calendar-tile-header.md-fg{color:#c9d0dc !important}
html body [ui-view=calendars] .calendarView.monthView md-grid-tile .sg-calendar-tile-header > span:not(.md-accent){color:#e6eaf2 !important;font-weight:600 !important}
html body [ui-view=calendars] .calendarView.monthView md-grid-tile .sg-calendar-tile-header > span.md-accent,html body [ui-view=calendars] .calendarView.monthView md-grid-tile.dayOfToday .sg-calendar-tile-header > span{background:linear-gradient(160deg,#6b8fd0,#4a6fae) !important;color:#fff !important;border-radius:50%}
html body [ui-view=calendars] .calendarView.monthView md-grid-tile.dayOfAnotherMonth{background-color:rgba(0,0,0,.12) !important}
html body [ui-view=calendars] .calendarView.monthView md-grid-tile.dayOfAnotherMonth .sg-calendar-tile-header,html body [ui-view=calendars] .calendarView.monthView md-grid-tile.dayOfAnotherMonth .sg-calendar-tile-header > span:not(.md-accent){color:#7d8696 !important}
`;function add(){if(window.PDB_THEME==='original')return;if(document.getElementById('pdb-monthdays'))return;var s=document.createElement('style');s.id='pdb-monthdays';s.textContent=css;(document.body||document.documentElement).appendChild(s);}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',add);}else{add();}})();

/* lg-loginicons: align the login field icons (user, key, language) with their field boxes.
   Measured in the browser at load and on resize: same x for all icons, each icon vertically
   centred on its input / select box (not on the floating label). Inline styles only. */
(function(){
  if(window.PDB_THEME==='original') return;
  function px(n){ return Math.round(n*10)/10+'px'; }
  function align(){
    var form=document.querySelector('#loginContent form[name=loginForm]'); if(!form) return;
    var x=null;
    var rows=form.querySelectorAll('md-input-container.md-icon-left');
    for(var i=0;i<rows.length;i++){
      var c=rows[i], ic=c.querySelector(':scope > md-icon:not(#password-visibility-icon)'), inp=c.querySelector('.md-input');
      if(!ic||!inp||!inp.offsetHeight) continue;
      ic.style.setProperty('margin-top','0','important');
      ic.style.setProperty('top', px(inp.offsetTop + (inp.offsetHeight-ic.offsetHeight)/2), 'important');
      if(x===null) x=ic.getBoundingClientRect().left;
    }
    var gl=form.querySelectorAll('div[layout=row] > md-icon');
    for(var j=0;j<gl.length;j++){
      var g=gl[j], row=g.parentNode, box=row.querySelector('.md-select-value, .md-input'); if(!box||!box.offsetHeight) continue;
      g.style.setProperty('align-self','flex-start','important');
      g.style.setProperty('margin-bottom','0','important');
      g.style.setProperty('margin-top','0','important');
      if(x!==null){ g.style.setProperty('margin-left','0','important'); g.style.setProperty('margin-left', px(x - g.getBoundingClientRect().left), 'important'); }
      var rb=box.getBoundingClientRect(), gb=g.getBoundingClientRect();
      g.style.setProperty('margin-top', px(rb.top - gb.top + (rb.height-gb.height)/2), 'important');
    }
  }
  function soon(){ setTimeout(align,0); setTimeout(align,300); setTimeout(align,1200); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', soon); else soon();
  window.addEventListener('load', soon);
  window.addEventListener('resize', function(){ clearTimeout(window.__lgLiT); window.__lgLiT=setTimeout(align,120); });
})();
