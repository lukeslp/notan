/* Minimal Primitives • Luke Steuber. Load after the game's control frame. */
(() => {
  'use strict';
  const web = document.currentScript?.dataset.platform === 'web';
  const games = 'https://lukesteuber.com/games/';
  const home = 'https://lukesteuber.com/minimal/';
  const tag = (type, css, text) => {
    const el = document.createElement(type);
    el.className = css;
    if (text) el.textContent = text;
    return el;
  };
  const rank = name => {
    const i = ['This board', 'Boards', 'Main boards', 'Stages', 'Play', 'Display', 'Access', 'Share', 'New Game+', 'Endless'].indexOf(name);
    return i < 0 ? 11 : i;
  };
  function formatMenu(dialog, body) {
    // Keep the controls themselves, their game-owned hidden states and their listeners.
    const groups = [];
    const quipu = dialog.id === 'more';
    const sections = [...body.querySelectorAll(':scope > section')];
    if (quipu) {
      sections[0]?.prepend(tag('h3','group','This board'));
      sections[1]?.prepend(tag('h3','group','Play'));
    }
    // Bending nests the access heading inside Display.
    for (const h of body.querySelectorAll(':scope > section > h3.access-group')) {
      const section = h.parentElement, next = tag('section','');
      section.after(next);
      while (h.nextElementSibling?.classList.contains('access-row')) next.append(h.nextElementSibling);
      next.prepend(h);
    }
    let current;
    for (const element of [...body.children]) {
      const h = element.matches('section') ? element.querySelector(':scope > h3') : null;
      if (h || element.matches('h3')) {
        const box = h ? element : tag('section','');
        if (!h) { element.before(box); box.append(element); }
        const head = h || element;
        const name = head.textContent.trim();
        current = {box,head,name};
        groups.push(current);
        if (h) current = null;
      } else if (element.matches('section,details,footer,#settings-feedback')) {
        current = null;
      } else if (current) current.box.append(element);
    }
    const refresh = [];
    groups.sort((a,b) => rank(a.name)-rank(b.name));
    const fragment = document.createDocumentFragment();
    for (const {box, head, name} of groups) {
      fragment.append(box);
      box.classList.add('mp-section');
      head.classList.add('mp-heading');
      if (name === 'This board') { box.classList.add('mp-board'); continue; }
      const content = tag('div','mp-rows');
      content.id = 'mp-'+dialog.id+'-'+refresh.length;
      while (head.nextElementSibling) content.append(head.nextElementSibling);
      box.append(content);
      const toggle = tag('button','mp-toggle');
      const title = tag('span','mp-name'), state = tag('span','mp-state');
      while (head.firstChild) title.append(head.firstChild);
      toggle.type = 'button';
      toggle.setAttribute('aria-controls',content.id);
      toggle.append(title,state);
      head.append(toggle);
      function expand(show) {
        content.hidden = !show;
        toggle.setAttribute('aria-expanded',String(show));
      }
      expand(false);
      toggle.addEventListener('click',() => {
        if (content.hidden) {
          dialog.style.minHeight = 'min('+Math.ceil(dialog.getBoundingClientRect().height)+'px, calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px)))';
        }
        expand(content.hidden);
        if (!content.hidden && toggle.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom - 100)
          toggle.scrollIntoView({block:'start'});
      });
      if (/^(Main boards|Boards|Stages)$/.test(name)) {
        // The board number on the toolbar jumps straight to the current entry.
        const open = () => expand(true);
        const read = document.getElementById('readout');
        read?.addEventListener('click',open,true);
        read?.addEventListener('keydown',e => { if (['Enter',' '].includes(e.key)) open(); },true);
      }
      refresh.push(() => {
        let value = '';
        const selected = key => content.querySelector(key)?.selectedOptions?.[0]?.textContent.trim();
        if (name === 'Display') value = selected('#theme:not([hidden] #theme)') || selected('#motion') || '';
        if (name === 'Play') value = selected('#input-mode') || selected('#mode') || '';
        if (name === 'Access') value = selected('#access-mode') || content.querySelector('[data-access="mode"] button')?.textContent.trim() || '';
        if (name === 'New Game+' && [...content.querySelectorAll('p, .quiet, .save-note')].some(e => !e.hidden && /to unlock/i.test(e.textContent))) value = 'Locked';
        if (/^(Main boards|Boards|Stages)$/.test(name)) {
          const chosen = content.querySelector('[aria-current]:not([aria-current="false"])');
          const number = (chosen?.getAttribute('aria-label') || chosen?.textContent || '').match(/\d+/);
          if (number) value = (name === 'Stages' ? 'Stage ' : 'Board ')+number[0];
        }
        if (state.textContent !== value) state.textContent = value;
        box.classList.toggle('mp-empty', ![...content.children].some(e => !e.hidden && !(e.matches('p') && !e.textContent.trim())));
      });
    }
    body.prepend(fragment);
    function update() { for (const fn of refresh) fn(); }
    dialog.addEventListener('change',update);
    dialog.addEventListener('click',() => requestAnimationFrame(update));
    new MutationObserver(update).observe(dialog,{attributes:true,attributeFilter:['open']});
    update();
  }
  function formatHelp(body) {
    body.classList.add('mp-help');
    const lead = body.querySelector(':scope > p:first-of-type');
    lead?.classList.add('mp-lead');
    const lesson = body.querySelector(':scope > .lesson');
    if (lead && lesson) {
      lead.after(lesson);
      const replay = body.querySelector('#replay-opening')?.closest('p');
      if (replay) lesson.after(replay);
    }
  }
  function setup() {
    for (const foot of document.querySelectorAll('.game-links')) {
      const modal = foot.closest('dialog, .help-panel, .modal-content');
      if (!modal || modal.classList.contains('mp-menu')) continue;
      const link = foot.querySelector('.games-home');
      if (link && link.getAttribute('href') !== '#more-games') {
        link.href = games;
        link.textContent = 'More games';
      }
      if (web && !document.querySelector('#control-home,#minimal-home') &&
          !window.frameElement && !new URLSearchParams(location.search).has('minimal') &&
          !foot.querySelector('.mp-home')) {
        const house = tag('a','mp-home');
        house.href = home;
        house.setAttribute('aria-label','Home');
        house.title = 'Home';
        house.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 11 12 3 21 11M5 10v11h5v-7h4v7h5V10"/></svg>';
        foot.prepend(house);
      }
      modal.classList.add('mp-menu');
      const body = modal.querySelector('.sheet-body');
      if (!body) continue;
      if (body.contains(foot)) body.after(foot);
      if (modal.matches('#settings,#more')) formatMenu(modal,body);
      else formatHelp(body);
    }
    const control = document.getElementById('control-home');
    if (control) { control.href=home; control.title='Home'; }
  }
  // Hexsweeper's wrapper supplies its footer when the native page finishes.
  if (document.querySelector('.menu-links:not(.game-links)')) {
    const watch = new MutationObserver(() => {
      if (document.querySelector('.menu-links.game-links .games-home')) { watch.disconnect(); setup(); }
    });
    watch.observe(document.body,{subtree:true,childList:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();
