
(() => {
  'use strict';

  // CONFIGURATION SUPABASE
  const SUPABASE_URL = 'https://kbibazroiefrrprsxjra.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_DXxIjZ_ndI9jJzhLGI42Yg_KKCkDUWX';
  const SUPABASE_FUNCTION_URL =
    `${SUPABASE_URL}/functions/v1/nouvelle-demande`;

  // 1. Année automatique
  const yearEl = document.getElementById('current-year');

  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 2. Menu mobile
  const navToggle = document.querySelector('.nav-toggle');
  const mainNav = document.getElementById('navigation-principale');

  if (navToggle && mainNav) {
    const closeNav = () => {
      mainNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    };

    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!isOpen));
      mainNav.classList.toggle('is-open', !isOpen);
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeNav();
    });
  }

  // 2 bis. Masquer l'en-tête pendant la descente, le retrouver à la remontée.
  const siteHeader = document.querySelector('.site-header');
  let previousScrollY = window.scrollY;
  let scrollFramePending = false;

  if (siteHeader) {
    window.addEventListener('scroll', () => {
      if (scrollFramePending) return;
      scrollFramePending = true;

      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const scrollDelta = currentScrollY - previousScrollY;

        if (currentScrollY < 90 || scrollDelta < -6) {
          siteHeader.classList.remove('is-hidden');
        } else if (scrollDelta > 7) {
          siteHeader.classList.add('is-hidden');
          if (mainNav?.classList.contains('is-open')) {
            mainNav.classList.remove('is-open');
            navToggle?.setAttribute('aria-expanded', 'false');
          }
        }

        previousScrollY = currentScrollY;
        scrollFramePending = false;
      });
    }, { passive: true });
  }

  // 3. Filtres des prestations
  const filterButtons = document.querySelectorAll('.filter-btn');
  const serviceCards = document.querySelectorAll(
    '#services-grid .service-card'
  );
  const serviceSearch = document.getElementById('service-search');
  const serviceSearchStatus = document.getElementById('service-search-status');
  const serviceEmpty = document.getElementById('service-empty');
  let activeServiceCategory = 'all';

  const normalizeSearchText = value => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr');

  const updateServiceResults = () => {
    const query = normalizeSearchText(serviceSearch?.value.trim() || '');
    let visibleCount = 0;

    serviceCards.forEach(card => {
      const matchesCategory = activeServiceCategory === 'all' ||
        card.dataset.category === activeServiceCategory;
      const matchesSearch = !query ||
        normalizeSearchText(card.textContent || '').includes(query);
      const visible = matchesCategory && matchesSearch;

      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    if (serviceSearchStatus) {
      serviceSearchStatus.textContent = query
        ? `${visibleCount} prestation${visibleCount > 1 ? 's' : ''} trouvée${visibleCount > 1 ? 's' : ''}`
        : `${visibleCount} prestation${visibleCount > 1 ? 's' : ''}`;
    }

    if (serviceEmpty) serviceEmpty.hidden = visibleCount > 0;
  };

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      activeServiceCategory = button.dataset.filter || 'all';

      filterButtons.forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });

      updateServiceResults();
    });
  });

  serviceSearch?.addEventListener('input', updateServiceResults);
  document.addEventListener('keydown', event => {
    const activeTag = document.activeElement?.tagName;
    if (
      event.key === '/' &&
      serviceSearch &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)
    ) {
      event.preventDefault();
      serviceSearch.focus();
    }
  });
  updateServiceResults();

  // 4. Agrandissement des photos
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');

  let lastTrigger = null;

  if (lightbox && lightboxImg && lightboxCaption && lightboxClose) {
    const closeLightbox = () => {
      lightbox.hidden = true;
      lightboxImg.removeAttribute('src');

      if (lastTrigger) {
        lastTrigger.focus();
        lastTrigger = null;
      }
    };

    document.querySelectorAll('[data-lightbox-src]').forEach(trigger => {
      trigger.addEventListener('click', () => {
        lastTrigger = trigger;

        const image = trigger.querySelector('img');
        const src = trigger.dataset.lightboxSrc;
        const caption = trigger.dataset.lightboxCaption || '';

        lightboxImg.src = src || '';
        lightboxImg.alt = image ? image.alt : caption;
        lightboxCaption.textContent = caption;
        lightbox.hidden = false;
        lightboxClose.focus();
      });
    });

    lightboxClose.addEventListener('click', closeLightbox);

    lightbox.addEventListener('click', event => {
      if (event.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  // 5. Formulaire de devis connecté à Supabase
  const form = document.getElementById('devis-form');
  const statusBox = document.getElementById('form-status');
  const submitBtn = document.getElementById('submit-btn');

  if (form && statusBox && submitBtn) {
    const showStatus = (type, message) => {
      statusBox.hidden = false;
      statusBox.className = `form-status form-status--${type}`;
      statusBox.textContent = message;
    };

    const getValue = id => {
      const element = document.getElementById(id);
      return element && 'value' in element
        ? element.value.trim()
        : '';
    };

    form.addEventListener('submit', async event => {
      event.preventDefault();

      const data = {
        nom: getValue('nom'),
        telephone: getValue('telephone'),
        email: getValue('email'),
        type_vehicule: getValue('type-vehicule'),
        vehicule: getValue('vehicule'),
        message: getValue('message')
      };

      const consent = document.getElementById('rgpd');
      const botcheck = form.querySelector('[name="botcheck"]');

      if (botcheck && botcheck.checked) return;

      if (
        !data.nom ||
        !data.telephone ||
        !data.email ||
        !data.message
      ) {
        showStatus(
          'error',
          'Merci de remplir tous les champs obligatoires.'
        );
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        showStatus('error', 'Merci de saisir une adresse e-mail valide.');
        return;
      }

      if (!consent || !consent.checked) {
        showStatus('error', 'Merci de cocher la case de consentement.');
        return;
      }

      if (
        !SUPABASE_PUBLISHABLE_KEY ||
        SUPABASE_PUBLISHABLE_KEY === 'COLLE_TA_PUBLISHABLE_KEY_ICI'
      ) {
        showStatus(
          'error',
          'La configuration du formulaire est incomplète.'
        );
        return;
      }

      const originalText = submitBtn.textContent;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
      statusBox.hidden = true;

      try {
        const response = await fetch(SUPABASE_FUNCTION_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': SUPABASE_PUBLISHABLE_KEY
          },
          body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(
            result.error || `Erreur HTTP ${response.status}`
          );
        }

        form.reset();

        showStatus(
          'success',
          `Merci ${data.nom} ! Votre demande a bien été envoyée à GT Mécanique Auto. Nous vous répondrons rapidement. En cas d'urgence, appelez le 02 31 50 64 03.`
        );

      } catch (error) {
        console.error('Erreur lors de l’envoi :', error);

        showStatus(
          'error',
          'Votre demande n’a pas pu être envoyée. Merci de réessayer ou de nous appeler au 02 31 50 64 03.'
        );

      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }
})();
