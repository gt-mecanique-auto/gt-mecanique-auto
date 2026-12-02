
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
      const isOpen =
        navToggle.getAttribute('aria-expanded') === 'true';

      navToggle.setAttribute('aria-expanded', String(!isOpen));
      mainNav.classList.toggle('is-open', !isOpen);
    });

    mainNav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeNav();
      }
    });
  }

  // 3. Filtres des prestations
  const filterButtons = document.querySelectorAll('.filter-btn');
  const serviceCards = document.querySelectorAll(
    '#services-grid .service-card'
  );

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      const selected = button.dataset.filter;

      filterButtons.forEach(item => {
        const active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });

      serviceCards.forEach(card => {
        card.hidden = !(
          selected === 'all' ||
          card.dataset.category === selected
        );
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
      const element = form.elements.namedItem(id);
      return element && 'value' in element
        ? element.value.trim()
        : '';
    };

    const buildMailto = data => {
      const subject = `Demande de devis — ${
        data.vehicule || data.typeVehicule
      }`;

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

      return `mailto:gt.mecaniqueauto@gmail.com?subject=${
        encodeURIComponent(subject)
      }&body=${encodeURIComponent(body)}`;
    };

    form.addEventListener('submit', async event => {
      event.preventDefault();

      // Récupération de la clé Web3Forms
      const keyField = form.elements.namedItem('access_key');
      const accessKey = keyField
        ? keyField.value.trim()
        : '';

      // Récupération des champs
      const data = {
        nom: getValue('nom'),
        telephone: getValue('telephone'),
        email: getValue('email'),
        typeVehicule: getValue('type-vehicule'),
        vehicule: getValue('vehicule'),
        message: getValue('message')
      };

      const consent = form.elements.namedItem('rgpd');
      const botcheck = form.elements.namedItem('botcheck');

      // Vérification anti-spam
      if (botcheck && botcheck.checked) {
        return;
      }

      // Vérification des champs obligatoires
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
        showStatus(
          'error',
          'Merci de saisir une adresse e-mail valide.'
        );
        return;
      }

      if (!consent || !consent.checked) {
        showStatus(
          'error',
          'Merci de cocher la case de consentement.'
        );
        return;
      }

      // Vérification de la clé
      if (!accessKey || accessKey.includes('COLLEZ_VOTRE')) {
        showStatus(
          'error',
          'La clé Web3Forms est introuvable. Vérifiez le champ access_key dans index.html.'
        );
        console.error(
          'Web3Forms : champ access_key absent ou vide.'
        );
        return;
      }

      const mailtoLink = buildMailto(data);
      const originalText = submitBtn.textContent;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
      statusBox.hidden = true;

      try {
        const payload = new FormData();

        payload.append('access_key', accessKey);
        payload.append(
          'subject',
          `Nouvelle demande de devis — ${data.nom}`
        );
        payload.append('from_name', 'Site GT Mécanique Auto');
        payload.append('name', data.nom);
        payload.append('email', data.email);
        payload.append('telephone', data.telephone);
        payload.append('type_vehicule', data.typeVehicule);
        payload.append(
          'vehicule',
          data.vehicule || 'Non précisé'
        );
        payload.append('message', data.message);

        const response = await fetch(WEB3FORMS_URL, {
          method: 'POST',
          body: payload,
          headers: {
            Accept: 'application/json'
          }
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(
            result.message || `Erreur HTTP ${response.status}`
          );
        }

        form.reset();

        showStatus(
          'success',
          `Merci ${data.nom} ! Votre demande a bien été envoyée à GT Mécanique Auto. Nous vous répondrons rapidement. En cas d'urgence, appelez le 02 31 50 64 03.`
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
