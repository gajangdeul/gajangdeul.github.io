import { portfolioDestination, isPlainActivation, isActiveInquiryMessage } from './portfolio-overlay-utils.js';

// This viewer is shared by the city, About links, and the flat project index.
// The case stays in its own document; closing never changes the scene route.
const stylesheet = new URL('./portfolio-overlay.css', import.meta.url).href;
if (![...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === stylesheet)) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = stylesheet;
  document.head.append(link);
}

const LOAD_TIMEOUT = 20000;
let dialog, frame, title, company, loading, loadingText, spinner, stateActions, externalNotice, closeButton;
let sticky, stickyTitle, stickyMeta, stickyLogo, childContext = null;
let current = null, opener = null, timeout = 0, generation = 0, closing = false, afterClose = null;
let unlockScroll = null;
let manifestRequest;

function manifest() {
  if (!manifestRequest) manifestRequest = fetch('/assets/works/manifest.json', { cache: 'no-cache' })
    .then(response => { if (!response.ok) throw new Error('Manifest unavailable'); return response.json(); })
    .then(data => Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : [])
    .catch(() => []);
  return manifestRequest;
}

function emit(open) {
  window.dispatchEvent(new CustomEvent('yours012:overlay', {
    detail: { open: open || Boolean(document.querySelector('dialog[open]')), kind: 'portfolio' },
  }));
  window.dispatchEvent(new CustomEvent('yours012:portfoliooverlaychange', {
    detail: { open, url: current?.href || null },
  }));
}

function lockScroll() {
  const body = document.body, root = document.documentElement;
  const x = window.scrollX, y = window.scrollY;
  const keys = ['position', 'top', 'left', 'width', 'overflow'];
  const before = keys.map(key => [key, body.style.getPropertyValue(key), body.style.getPropertyPriority(key)]);
  const rootOverflow = [root.style.getPropertyValue('overflow'), root.style.getPropertyPriority('overflow')];
  body.style.position = 'fixed';
  body.style.top = `${-y}px`;
  body.style.left = `${-x}px`;
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  root.style.overflow = 'hidden';
  return () => {
    for (const [key, value, priority] of before) value ? body.style.setProperty(key, value, priority) : body.style.removeProperty(key);
    rootOverflow[0] ? root.style.setProperty('overflow', ...rootOverflow) : root.style.removeProperty('overflow');
    // Avoid an existing smooth-scroll rule animating the restored index position.
    const behavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(x, y);
    root.style.scrollBehavior = behavior;
  };
}

function createViewer() {
  if (dialog) return;
  dialog = document.createElement('dialog');
  dialog.id = 'portfolio-detail-dialog';
  dialog.className = 'portfolio-detail-dialog';
  dialog.setAttribute('aria-labelledby', 'portfolio-detail-title');
  dialog.setAttribute('aria-describedby', 'portfolio-detail-company');
  dialog.innerHTML = `
    <div class="portfolio-detail-label"><p id="portfolio-detail-company"></p><h2 id="portfolio-detail-title"></h2></div>
    <button class="portfolio-detail-close" type="button" aria-label="포트폴리오 상세 닫기" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
    <div class="portfolio-detail-sheet">
    <p class="portfolio-detail-external" hidden>외부 서비스 화면입니다. 표시되지 않으면 <a data-detail-direct target="_self">같은 탭에서 직접 보기</a></p>
    <div class="portfolio-detail-content">
      <header class="portfolio-detail-sticky" aria-label="프로젝트 개요" hidden>
        <div class="portfolio-detail-sticky-inner">
          <div class="portfolio-sticky-brand" aria-label="가장들"><span class="portfolio-sticky-logo" aria-hidden="true"></span></div>
          <div class="portfolio-sticky-project"><p class="portfolio-sticky-title"></p><p class="portfolio-sticky-meta"></p></div>
          <button class="portfolio-sticky-inquiry" type="button">프로젝트 문의</button>
        </div>
      </header>
      <div class="portfolio-detail-state" role="status" aria-live="polite"><span class="portfolio-detail-spinner" aria-hidden="true"></span><p class="portfolio-detail-state-text">포트폴리오를 불러오는 중…</p><div class="portfolio-detail-state-actions" hidden><button class="portfolio-detail-retry" type="button">다시 불러오기</button><a class="portfolio-detail-fallback" data-detail-direct target="_self">페이지에서 직접 보기 ↗</a></div></div>
    </div></div>`;
  document.body.append(dialog);
  title = dialog.querySelector('#portfolio-detail-title');
  company = dialog.querySelector('#portfolio-detail-company');
  closeButton = dialog.querySelector('.portfolio-detail-close');
  loading = dialog.querySelector('.portfolio-detail-state');
  loadingText = dialog.querySelector('.portfolio-detail-state-text');
  spinner = dialog.querySelector('.portfolio-detail-spinner');
  stateActions = dialog.querySelector('.portfolio-detail-state-actions');
  externalNotice = dialog.querySelector('.portfolio-detail-external');
  sticky = dialog.querySelector('.portfolio-detail-sticky');
  stickyTitle = dialog.querySelector('.portfolio-sticky-title');
  stickyMeta = dialog.querySelector('.portfolio-sticky-meta');
  stickyLogo = dialog.querySelector('.portfolio-sticky-logo');
  dialog.querySelector('.portfolio-sticky-inquiry').addEventListener('click', () => requestInquiry(current?.title));
  new ResizeObserver(() => {
    if (!sticky.hidden && childContext?.frame === frame && childContext.token === generation) {
      childContext.doc.documentElement.style.setProperty('--portfolio-sticky-height', `${Math.ceil(sticky.getBoundingClientRect().height)}px`);
    }
  }).observe(sticky);
  closeButton.addEventListener('click', () => closePortfolioOverlay());
  dialog.querySelector('.portfolio-detail-retry').addEventListener('click', () => {
    if (current) loadFrame(current);
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    // An Escape from the parent toolbar still gives a child photo dialog first refusal.
    try {
      const nested = frame?.contentDocument?.querySelector('dialog[open]');
      if (nested) {
        const allowed = nested.dispatchEvent(new frame.contentWindow.Event('cancel', { cancelable: true }));
        if (allowed && nested.open) nested.close();
        frame.contentWindow.focus();
        return;
      }
    } catch { /* Cross-origin service frames keep the normal outer close behavior. */ }
    closePortfolioOverlay();
  });
  // A click must begin and end on the backdrop, never on an iframe scrollbar.
  let backdropDown = false;
  const isBackdrop = event => {
    if (event.target !== dialog) return false;
    const rect = dialog.querySelector('.portfolio-detail-sheet').getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  dialog.addEventListener('pointerdown', event => { backdropDown = isBackdrop(event); });
  dialog.addEventListener('click', event => { if (backdropDown && isBackdrop(event)) closePortfolioOverlay(); backdropDown = false; });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', finishClose);
}

function finishClose() {
  clearTimeout(timeout);
  generation++;
  clearChildContext();
  frame?.remove();
  frame = null;
  const returnTo = opener;
  const next = afterClose;
  current = null;
  opener = null;
  afterClose = null;
  closing = false;
  unlockScroll?.();
  unlockScroll = null;
  emit(false);
  if (returnTo?.isConnected && returnTo.getClientRects().length) returnTo.focus({ preventScroll: true });
  next?.();
}

function updateHeading(details) {
  title.textContent = details.title || '포트폴리오 상세';
  company.textContent = details.company || '가장들 / PROJECT';
  for (const link of dialog.querySelectorAll('[data-detail-direct]')) link.href = details.href;
  if (frame) frame.title = `${details.company ? `${details.company} · ` : ''}${details.title || '포트폴리오'} 상세`;
  updateSticky(details, childContext?.doc);
}

function setLoadState(state) {
  dialog.dataset.loadState = state;
  const busy = state === 'loading';
  if (state !== 'ready' && sticky) sticky.hidden = true;
  dialog.setAttribute('aria-busy', String(busy));
  loading.hidden = ['ready', 'external'].includes(state);
  spinner.hidden = !busy;
  stateActions.hidden = state !== 'error';
  externalNotice.hidden = state !== 'external';
  loadingText.textContent = busy ? '포트폴리오를 불러오는 중…' : '화면을 불러오지 못했어요. 다시 시도하거나 페이지에서 직접 확인해 주세요.';
}

function requestInquiry(project) {
  const context = typeof project === 'string' && project.trim() ? project.trim() : current?.title || '';
  closePortfolioOverlay(() => {
    if (document.querySelector('#inquiry-dialog')) {
      // Wait for this dialog's close lifecycle before the existing inquiry opens.
      window.postMessage({ type: 'yours012:inquiry', project: context }, location.origin);
    } else {
      const url = new URL('/', location.origin);
      url.searchParams.set('inquiry', '1');
      window.location.assign(url.href);
    }
  });
}

function clearChildContext() {
  childContext?.cleanup();
  childContext = null;
  if (sticky) sticky.hidden = true;
}

function cleanPublicText(value, limit = 140) {
  return (value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

function updateSticky(details, doc) {
  if (!sticky) return;
  stickyTitle.textContent = cleanPublicText(details?.title) || '프로젝트 상세';
  stickyTitle.title = stickyTitle.textContent;
  let role = '', period = '', client = cleanPublicText(details?.company);
  for (const item of doc?.querySelectorAll('.hero-meta > *') || []) {
    const label = cleanPublicText(item.querySelector('span,small,dt')?.textContent).toUpperCase();
    const value = cleanPublicText(item.querySelector('b,strong,dd')?.textContent);
    if (/ROLE|SCOPE|담당|역할/.test(label) && !role && !/개인 참여|TEAM|공동 납품/.test(value)) role = value;
    if (/PERIOD|DATE|기간/.test(label) && !period) period = value;
    if (/CLIENT|COMPANY|고객사/.test(label) && value) client = value;
  }
  const parts = [...new Set([client, role, period].filter(Boolean))];
  stickyMeta.textContent = parts.join(' · ');
  stickyMeta.title = stickyMeta.textContent;
  // Reuse the live site's exact approved outlines; remove any sampled motion state.
  if (!stickyLogo.firstElementChild) {
    const source = document.querySelector('[data-brand-logo] [data-logo-svg]');
    if (source) {
      const clone = source.cloneNode(true);
      clone.removeAttribute('hidden'); clone.removeAttribute('aria-label');
      clone.setAttribute('aria-hidden', 'true'); clone.setAttribute('focusable', 'false');
      clone.style.opacity = '1';
      clone.querySelector('[data-logo-refresh]')?.remove();
      clone.querySelector('[data-logo-ink]')?.removeAttribute('opacity');
      clone.querySelectorAll('[data-logo-ink] path').forEach(path => path.removeAttribute('transform'));
      const prefix = `portfolio-sticky-${generation}-`;
      const ids = [...clone.querySelectorAll('[id]')].map(node => [node.id, prefix + node.id]);
      for (const [before, after] of ids) {
        clone.querySelectorAll('*').forEach(node => {
          for (const attribute of [...node.attributes]) {
            if (attribute.name === 'id' && attribute.value === before) node.setAttribute('id', after);
            else if (attribute.value.includes(`url(#${before})`)) node.setAttribute(attribute.name, attribute.value.replaceAll(`url(#${before})`, `url(#${after})`));
          }
        });
      }
      stickyLogo.replaceChildren(clone);
    }
  }
}

function prepareEmbeddedCase(doc, slug) {
  doc.documentElement.dataset.portfolioEmbed = slug;
  const embedStyle = doc.createElement('style');
  embedStyle.textContent = `
    html[data-portfolio-embed]{--portfolio-sticky-height:76px;scroll-padding-top:calc(var(--portfolio-sticky-height) + 12px)}
    html[data-portfolio-embed] body > .case-nav{display:none!important}
    html[data-portfolio-embed] [id]{scroll-margin-top:12px}
    @media(min-width:801px){
      html:is([data-portfolio-embed="naver-media"],[data-portfolio-embed="kamo-games"],[data-portfolio-embed="able-operations"],[data-portfolio-embed="ndl-edms"],[data-portfolio-embed="yanolja-b2b"]) .hero-copy{top:72px!important}
      html:is([data-portfolio-embed="shoppable"],[data-portfolio-embed="gajago"],[data-portfolio-embed="zigzag"],[data-portfolio-embed="fashion-crawling"]) .hero{padding-top:64px!important}
      html:is([data-portfolio-embed="ebs-modernization"],[data-portfolio-embed="glossign-migration"],[data-portfolio-embed="gs-home-shopping"],[data-portfolio-embed="sk-platforms"],[data-portfolio-embed="snapper"]) .hero{align-items:start!important;padding-top:64px!important}
      html:is([data-portfolio-embed="ebs-modernization"],[data-portfolio-embed="glossign-migration"],[data-portfolio-embed="gs-home-shopping"],[data-portfolio-embed="sk-platforms"],[data-portfolio-embed="snapper"]) .hero-copy{align-self:start!important;margin-top:0!important}
    }
    @media(min-width:651px){
      html[data-portfolio-embed="on-vacation"]{--portfolio-embed-hero:clamp(700px,100svh,840px)}
      html[data-portfolio-embed="on-vacation"] .hero{height:var(--portfolio-embed-hero)!important;min-height:0!important;max-height:none!important}
      html[data-portfolio-embed="on-vacation"] .hero-copy{top:64px!important}
      html[data-portfolio-embed="on-vacation"] .hero .hero-art{top:48px!important;height:calc(var(--portfolio-embed-hero) - 180px)!important}
      html[data-portfolio-embed="on-vacation"] .hero-service-phone.ov-phone{width:min(31%,calc((var(--portfolio-embed-hero) - 180px)*.45995))!important;max-height:none!important}
    }
    @media(max-width:650px){
      html[data-portfolio-embed]{--portfolio-sticky-height:70px}
      html:is([data-portfolio-embed="on-vacation"],[data-portfolio-embed="able-operations"],[data-portfolio-embed="ndl-edms"]) .hero{padding-top:40px!important}
      html:is([data-portfolio-embed="naver-media"],[data-portfolio-embed="kamo-games"]) .hero-copy{top:46px!important}
      html:is([data-portfolio-embed="shoppable"],[data-portfolio-embed="gajago"],[data-portfolio-embed="zigzag"],[data-portfolio-embed="fashion-crawling"]) .hero{padding-top:44px!important}
      html[data-portfolio-embed="yanolja-b2b"] .hero-copy{padding-top:44px!important}
    }
  `;
  doc.head.append(embedStyle);
}

function attachChildNavigation(childDocument, childFrame, token) {
  let scrollFrame = 0;
  const childWindow = childFrame.contentWindow;
  const active = () => token === generation && childFrame === frame && dialog.open;
  const onClick = event => {
    if (!isPlainActivation(event) || token !== generation || childFrame !== frame) return;
    const target = event.target?.closest?.('a[href], [data-inquiry-open]');
    if (!target) return;
    const href = target.getAttribute('href');
    const intent = href ? portfolioDestination(href, childFrame.contentWindow.location.href) : null;
    if (target.hasAttribute('data-inquiry-open') || intent?.kind === 'inquiry') {
      event.preventDefault(); event.stopImmediatePropagation();
      requestInquiry(target.dataset.inquiryOpen || current.title);
      return;
    }
    if (!href || target.hasAttribute('download') || href.startsWith('#')) return;
    if (intent?.kind === 'case') {
      event.preventDefault(); event.stopImmediatePropagation();
      const nextTitle = target.dataset.portfolioTitle || target.textContent.trim().replace(/[↗↖→]/g, '').trim();
      showCase(intent, { title: nextTitle || '포트폴리오 상세' });
    } else if (intent?.kind === 'return') {
      event.preventDefault(); event.stopImmediatePropagation();
      closePortfolioOverlay(() => {
        if (intent.page && document.querySelector('#stage')) window.dispatchEvent(new CustomEvent('yours012:navigate', { detail: { page: intent.page } }));
      });
    } else if (intent?.kind === 'external') {
      // Explicit external links also stay inside the viewer, with a same-tab exit.
      event.preventDefault(); event.stopImmediatePropagation();
      showCase(intent, { title: target.textContent.trim() || '서비스 바로 보기', company: current.company });
    }
  };
  const onKeydown = event => {
    if (event.key !== 'Escape' || event.isComposing || token !== generation || childFrame !== frame) return;
    // Keep a case's own photo/lightbox dialog independent of the outer viewer.
    if (childDocument.querySelector('dialog[open]')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    closePortfolioOverlay();
  };
  const onScroll = () => {
    if (scrollFrame || !active()) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!active() || dialog.dataset.loadState !== 'ready') return;
      const y = childWindow.scrollY || childDocument.scrollingElement?.scrollTop || 0;
      sticky.hidden = y < 145;
    });
  };
  childDocument.addEventListener('click', onClick, true);
  childDocument.addEventListener('keydown', onKeydown, true);
  childWindow.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  return () => {
    cancelAnimationFrame(scrollFrame);
    childDocument.removeEventListener('click', onClick, true);
    childDocument.removeEventListener('keydown', onKeydown, true);
    childWindow.removeEventListener('scroll', onScroll);
  };
}

function loadFrame(details) {
  clearTimeout(timeout);
  const token = ++generation;
  clearChildContext();
  frame?.remove();
  setLoadState('loading');
  const nextFrame = document.createElement('iframe');
  frame = nextFrame;
  nextFrame.className = 'portfolio-detail-frame';
  nextFrame.title = `${details.company ? `${details.company} · ` : ''}${details.title || '포트폴리오'} 상세`;
  nextFrame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-downloads');
  nextFrame.setAttribute('allow', 'autoplay; fullscreen');
  nextFrame.setAttribute('allowfullscreen', '');
  nextFrame.referrerPolicy = 'strict-origin-when-cross-origin';
  nextFrame.addEventListener('load', () => {
    if (token !== generation || !dialog.open || nextFrame !== frame) return;
    clearTimeout(timeout);
    clearChildContext();
    if (details.kind === 'external') { setLoadState('external'); return; }
    try {
      const doc = nextFrame.contentDocument;
      const destination = portfolioDestination(nextFrame.contentWindow.location.href, location.href);
      if (!doc?.body || !doc.querySelector('main') || !doc.querySelector('h1') || doc.querySelector('#stage') || destination?.kind !== 'case') throw new Error('Case document unavailable');
      // The sheet is already inside the site's navigation. Start with the case
      // itself instead of repeating its standalone navigation bar in the layer.
      prepareEmbeddedCase(doc, destination.slug);
      const cleanup = attachChildNavigation(doc, nextFrame, token);
      childContext = { doc, frame: nextFrame, token, cleanup };
      updateSticky(current, doc);
      setLoadState('ready');
    } catch { clearChildContext(); setLoadState('error'); }
  });
  nextFrame.addEventListener('error', () => {
    if (token !== generation || nextFrame !== frame) return;
    clearTimeout(timeout); setLoadState('error');
  });
  nextFrame.src = details.href;
  dialog.querySelector('.portfolio-detail-content').prepend(nextFrame);
  timeout = window.setTimeout(() => {
    if (token === generation && dialog.open && nextFrame === frame) setLoadState('error');
  }, LOAD_TIMEOUT);
}

function showCase(destination, options = {}) {
  current = { ...destination, title: options.title || '포트폴리오 상세', company: options.company || '' };
  updateHeading(current);
  loadFrame(current);
  const displayed = current;
  if (destination.kind === 'case') manifest().then(items => {
    if (!dialog.open || current !== displayed) return;
    const entry = items.find(item => {
      const candidate = portfolioDestination(item.visitURL || item.pageURL || item.url || '', location.href);
      return candidate?.kind === 'case' && candidate.slug === destination.slug;
    });
    if (entry) {
      current = { ...current, title: entry.projectName || entry.title || current.title, company: entry.company || current.company };
      updateHeading(current);
    }
  });
}

export function openPortfolioOverlay(value, options = {}) {
  const destination = portfolioDestination(value, location.href);
  if (!destination || !['case', 'external'].includes(destination.kind)) return false;
  if (closing) { afterClose = () => openPortfolioOverlay(value, options); return true; }
  createViewer();
  if (!dialog.open) {
    if (document.querySelector('dialog[open]')) return false;
    opener = options.opener || document.activeElement;
    unlockScroll = lockScroll();
    dialog.showModal();
    closeButton.focus({ preventScroll: true });
  }
  showCase(destination, options);
  emit(true);
  return true;
}

export function closePortfolioOverlay(next) {
  if (!dialog?.open || closing) return false;
  if (typeof next === 'function') afterClose = next;
  closing = true;
  dialog.close();
  return true;
}

// Child postMessage is checked against the one active frame, not any same-origin
// cover preview. Capture prevents the existing main inquiry from opening early.
window.addEventListener('message', event => {
  if (!dialog?.open || !isActiveInquiryMessage(event, location.origin, frame?.contentWindow)) return;
  event.stopImmediatePropagation();
  requestInquiry(event.data.project);
}, true);

document.addEventListener('click', event => {
  if (!isPlainActivation(event)) return;
  const link = event.target?.closest?.('.member-portfolio-links a[href], .project-card > a[href], a[data-portfolio-open][href]');
  if (!link || link.id === 'work-visit' || link.hasAttribute('download')) return;
  const card = link.closest('.project-card');
  const options = {
    opener: link,
    title: link.dataset.portfolioTitle || card?.querySelector('h2')?.textContent || link.textContent.replace(/[↗↖→]/g, '').trim(),
    company: link.dataset.portfolioCompany || card?.querySelector('.card-meta > span')?.textContent || '',
  };
  if (openPortfolioOverlay(link.href, options)) event.preventDefault();
});

window.yours012Portfolio = Object.freeze({
  open: openPortfolioOverlay,
  close: closePortfolioOverlay,
  getCurrent: () => dialog?.open && current ? { ...current } : null,
});
