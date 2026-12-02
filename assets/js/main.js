
(() => {
  'use strict';

  const CONTACT_ENDPOINT = 'https://api.web3forms.com/submit';

  // 1. Année dynamique
  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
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
  const serviceCards = document.querySelectorAll('#services-grid .service-card');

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

  // 4. Visionneuse photos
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
      if (event.target === lightbox) closeLightbox();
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

    const buildMailtoLink = data => {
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

      const nom = form.elements.nom.value.trim();
      const telephone = form.elements.telephone.value.trim();
      const email = form.elements.email.value.trim();
      const typeVehicule = form.elements['type-vehicule'].value;
      const vehicule = form.elements.vehicule.value.trim();
      const message = form.elements.message.value.trim();
      const consent = form.elements.rgpd.checked;

      const accessKey = form.elements.access_key
        ? form.elements.access_key.value.trim()
        : '';

      // Protection anti-spam
      const botcheck = form.elements.botcheck;
      const honey = form.elements._honey;

      if ((botcheck && botcheck.checked) || (honey && honey.value.trim())) {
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

      if (!accessKey || accessKey.includes('COLLEZ_VOTRE_ACCESS_KEY')) {
        showStatus('error', 'La clé Web3Forms est absente. Vérifiez votre fichier index.html.');
        return;
      }

      const mailtoHref = buildMailtoLink({
        nom,
        telephone,
        email,
        typeVehicule,
        vehicule,
        message
      });

      const originalText = submitBtn.textContent;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
      statusBox.hidden = true;

      try {
        const payload = {
          access_key: accessKey,
          subject: `Nouvelle demande de devis — ${nom}`,
          from_name: 'Site GT Mécanique Auto',
          name: nom,
          email: email,
          telephone: telephone,
          type_vehicule: typeVehicule,
          vehicule: vehicule || 'Non précisé',
          message: message
        };

        const response = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error(result.message || 'Erreur lors de l’envoi.');
        }

        form.reset();

        showStatus(
          'success',
          `Merci ${nom} ! Votre demande a bien été envoyée à GT Mécanique Auto. Nous vous répondrons rapidement. En cas d’urgence, appelez le 02 31 50 64 03.`
        );

      } catch (error) {
        console.error('Erreur Web3Forms :', error);

        statusBox.hidden = false;
        statusBox.className = 'form-status form-status--error';
        statusBox.textContent =
          `L'envoi a échoué : ${error.message}. Vous pouvez aussi nous contacter au 02 31 50 64 03. `;

        const link = document.createElement('a');
        link.className = 'form-status__fallback';
        link.href = mailtoHref;
        link.textContent = 'Envoyer via votre messagerie';

        statusBox.appendChild(link);

      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

})();
