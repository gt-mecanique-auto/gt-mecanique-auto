
(() => {
  'use strict';

  const WEB3FORMS_URL = 'https://api.web3forms.com/submit';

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
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';

      navToggle.setAttribute('aria-expanded', String(!expanded));
      mainNav.classList.toggle('is-open', !expanded);
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && mainNav.classList.contains('is-open')) {
        closeNav();
        navToggle.focus();
      }
    });
  }

  // 3. Filtres des prestations
  const filterButtons = document.querySelectorAll('.filter-btn');
  const serviceCards = document.querySelectorAll(
    '#services-grid .service-card'
  );

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-filter');

      filterButtons.forEach(item => {
        const active = item === btn;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });

      serviceCards.forEach(card => {
        const category = card.getAttribute('data-category');
        card.hidden = !(selected === 'all' || category === selected);
      });
    });
  });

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
        const src = trigger.getAttribute('data-lightbox-src');
        const caption = trigger.getAttribute('data-lightbox-caption') || '';
        const innerImg = trigger.querySelector('img');

        lastTrigger = trigger;
        lightboxImg.src = src || '';
        lightboxImg.alt = innerImg ? innerImg.alt : caption;
        lightboxCaption.textContent = caption;
        lightbox.hidden = false;
        lightboxClose.focus();
      });
    });

    lightboxClose.addEventListener('click', closeLightbox);

    lightbox.addEventListener('click', event => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  // 5. Formulaire de contact Web3Forms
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
      return element ? element.value.trim() : '';
    };

    const buildMailto = data => {
      const subject = `Demande de devis — ${data.vehicule || data.typeVehicule}`;

      const body = [
        'Bonjour GT Mécanique Auto,',
        '',
        `Nom : ${data.nom}`,
        `Téléphone : ${data.telephone}`,
        `E-mail : ${data.email}`,
        `Type de véhicule : ${data.typeVehicule}`,
        `Véhicule : ${data.vehicule || 'Non précisé'}`,
        '',
        'Détails de la demande :',
        data.message
      ].join('\n');

      return `mailto:gt.mecaniqueauto@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    form.addEventListener('submit', async event => {
      event.preventDefault();

      // Récupération par ID HTML
      const nom = getValue('nom');
      const telephone = getValue('telephone');
      const email = getValue('email');
      const typeVehicule = getValue('type-vehicule');
      const vehicule = getValue('vehicule');
      const message = getValue('message');

      const consentElement = document.getElementById('rgpd');
      const consent = consentElement ? consentElement.checked : false;

      const keyElement = form.querySelector('[name="access_key"]');
      const accessKey = keyElement ? keyElement.value.trim() : '';

      // Protection anti-spam
      const honey = form.querySelector('[name="_honey"]');
      const botcheck = form.querySelector('[name="botcheck"]');

      if ((honey && honey.value.trim()) ||
          (botcheck && botcheck.checked)) {
        return;
      }

      // Vérification des champs
      if (!nom || !telephone || !email || !message) {
        showStatus('error', 'Merci de remplir tous les champs obligatoires.');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showStatus('error', 'Merci de saisir une adresse e-mail valide.');
        return;
      }

      if (!consent) {
        showStatus('error', 'Merci de cocher la case de consentement.');
        return;
      }

      if (!accessKey || accessKey.includes('COLLEZ_VOTRE')) {
        showStatus('error', 'La clé Web3Forms est absente. Vérifiez votre fichier index.html.');
        return;
      }

      const data = {
        nom,
        telephone,
        email,
        typeVehicule,
        vehicule,
        message
      };

      const mailtoLink = buildMailto(data);
      const originalText = submitBtn.textContent;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
      statusBox.hidden = true;

      try {
        const payload = new FormData();

        payload.append('access_key', accessKey);
        payload.append('subject', `Nouvelle demande de devis — ${nom}`);
        payload.append('from_name', 'Site GT Mécanique Auto');
        payload.append('name', nom);
        payload.append('email', email);
        payload.append('telephone', telephone);
        payload.append('type_vehicule', typeVehicule);
        payload.append('vehicule', vehicule || 'Non précisé');
        payload.append('message', message);

        const response = await fetch(WEB3FORMS_URL, {
          method: 'POST',
          body: payload,
          headers: {
            Accept: 'application/json'
          }
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(result.message || `Erreur HTTP ${response.status}`);
        }

        form.reset();

        showStatus(
          'success',
          `Merci ${nom} ! Votre demande a bien été envoyée à GT Mécanique Auto. Nous vous répondrons rapidement. En cas d'urgence, appelez le 02 31 50 64 03.`
        );

      } catch (error) {
        console.error('Erreur Web3Forms :', error);

        statusBox.hidden = false;
        statusBox.className = 'form-status form-status--error';

        statusBox.textContent =
          `L'envoi a échoué : ${error.message}. Vous pouvez aussi nous contacter par e-mail : `;

        const link = document.createElement('a');
        link.href = mailtoLink;
        link.className = 'form-status__fallback';
        link.textContent = 'Envoyer par votre messagerie';

        statusBox.appendChild(link);

      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

})();
