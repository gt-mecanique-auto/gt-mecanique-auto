(() => {
  'use strict';

  const FORMSUBMIT_ENDPOINT = 'https://formsubmit.co/ajax/gt.mecaniqueauto@gmail.com';
  // Si vous hébergez le site sur un serveur PHP (OVH, o2switch, Ionos...) et préférez
  // envoyer les e-mails via votre propre domaine, remplacez l'URL ci-dessus par :
  // const CONTACT_ENDPOINT = 'contact.php';
  const CONTACT_ENDPOINT = FORMSUBMIT_ENDPOINT;

  // 1. Année dynamique dans le pied de page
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

    mainNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeNav);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mainNav.classList.contains('is-open')) {
        closeNav();
        navToggle.focus();
      }
    });
  }

  // 3. Filtrage des fiches prestations
  const filterButtons = document.querySelectorAll('.filter-btn');
  const serviceCards = document.querySelectorAll('#services-grid .service-card');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-filter');

      filterButtons.forEach((item) => {
        const isCurrent = item === btn;
        item.classList.toggle('is-active', isCurrent);
        item.setAttribute('aria-selected', String(isCurrent));
      });

      serviceCards.forEach((card) => {
        const category = card.getAttribute('data-category');
        const visible = selected === 'all' || category === selected;
        card.hidden = !visible;
      });
    });
  });

  // 4. Agrandissement des photos de l'atelier (lightbox)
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

    document.querySelectorAll('[data-lightbox-src]').forEach((trigger) => {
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

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !lightbox.hidden) {
        closeLightbox();
      }
    });
  }

  // 5. Envoi du formulaire par e-mail depuis le site
  const form = document.getElementById('devis-form');
  const statusBox = document.getElementById('form-status');
  const submitBtn = document.getElementById('submit-btn');

  if (form && statusBox && submitBtn) {
    const showStatus = (type, html) => {
      statusBox.hidden = false;
      statusBox.className = `form-status form-status--${type}`;
      statusBox.innerHTML = html;
    };

    const escapeHtml = (str) =>
      str.replace(/[&<>"']/g, (char) => {
        const map = {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        };
        return map[char];
      });

    const buildMailtoLink = (data) => {
      const subject = `Demande de devis — ${data.vehicule || data.typeVehicule}`;
      const bodyLines = [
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
      ];
      return `mailto:gt.mecaniqueauto@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      const nom = form.elements.nom.value.trim();
      const telephone = form.elements.telephone.value.trim();
      const email = form.elements.email.value.trim();
      const typeVehicule = form.elements['type-vehicule'].value;
      const vehicule = form.elements.vehicule.value.trim();
      const message = form.elements.message.value.trim();
      const consent = form.elements.rgpd.checked;
      const honeypot = form.elements._honey ? form.elements._honey.value : '';

      if (honeypot) {
        return;
      }

      if (!nom || !telephone || !email || !message) {
        showStatus('error', 'Merci de remplir tous les champs obligatoires marqués d’un astérisque (*).');
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showStatus('error', 'Merci de saisir une adresse e-mail valide.');
        return;
      }

      if (!consent) {
        showStatus('error', 'Merci de cocher la case de consentement avant l’envoi.');
        return;
      }

      const payload = {
        nom,
        telephone,
        email,
        typeVehicule,
        vehicule,
        message
      };

      const mailtoHref = buildMailtoLink(payload);

      // En ouverture locale directe (file://), FormSubmit bloque les requêtes sans domaine HTTP(S)
      if (window.location.protocol === 'file:' && CONTACT_ENDPOINT.startsWith('https://formsubmit.co')) {
        showStatus(
          'error',
          `L’envoi automatique nécessite que le site soit hébergé en ligne (http/https). ` +
            `<br><a class="form-status__fallback" href="${escapeHtml(mailtoHref)}">Ouvrir la demande pré-remplie dans votre messagerie →</a>`
        );
        return;
      }

      const defaultBtnText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Envoi en cours...';
      statusBox.hidden = true;

      try {
        const response = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            Nom: nom,
            Téléphone: telephone,
            Email: email,
            'Type de véhicule': typeVehicule,
            Véhicule: vehicule || 'Non précisé',
            Message: message,
            _replyto: email,
            _subject: `Devis site web — ${nom} (${vehicule || typeVehicule})`,
            _template: 'table',
            _captcha: 'false'
          })
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success === false || result.success === 'false') {
          throw new Error(result.message || 'Erreur lors de l’envoi');
        }

        form.reset();
        showStatus(
          'success',
          `Merci ${escapeHtml(nom)}. Votre demande a bien été transmise par e-mail à GT Mécanique Auto. ` +
            `En cas d’urgence, appelez directement le <strong>02 31 50 64 03</strong> ou le <strong>06 19 85 22 33</strong>.`
        );
      } catch (_err) {
        showStatus(
          'error',
          `L’envoi automatique n’a pas pu aboutir pour le moment. Vous pouvez appeler le ` +
            `<strong>02 31 50 64 03</strong> ou envoyer directement votre message : ` +
            `<br><a class="form-status__fallback" href="${escapeHtml(mailtoHref)}">Envoyer via votre messagerie (gt.mecaniqueauto@gmail.com) →</a>`
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultBtnText;
      }
    });
  }
})();
