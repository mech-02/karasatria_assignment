import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

const FALLBACK_AVATAR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="40" fill="#334155"/>
      <circle cx="40" cy="30" r="14" fill="#94a3b8"/>
      <path d="M16 68c4-14 14-20 24-20s20 6 24 20" fill="#94a3b8"/>
    </svg>`
  );

/**
 * Builds a single CSS3DObject profile card using safe DOM methods (textContent).
 * Uses an inner wrapper (.person-card-inner) so CSS hover scale/glow
 * does not conflict with CSS3DRenderer's inline 3D transform on the outer element.
 */
export function createPersonCard(record, onSelect) {
  const card = document.createElement('div');
  card.className = `person-card tier-${record.tier}`;
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute(
    'aria-label',
    `${record.name}, ${record.country}, age ${record.age}, net worth ${record.formattedNetWorth}`
  );
  card.dataset.personId = String(record.id);

  const inner = document.createElement('div');
  inner.className = `person-card-inner tier-${record.tier}`;

  // Top row: Country and Age
  const topBar = document.createElement('div');
  topBar.className = 'card-top';

  const countryEl = document.createElement('span');
  countryEl.className = 'card-country';
  countryEl.textContent = record.country;

  const ageEl = document.createElement('span');
  ageEl.className = 'card-age';
  ageEl.textContent = record.age === 'N/A' ? 'Age: N/A' : `${record.age} yrs`;

  topBar.append(countryEl, ageEl);

  // Center: Photo
  const photoWrap = document.createElement('div');
  photoWrap.className = 'card-photo-wrap';

  const img = document.createElement('img');
  img.className = 'card-photo';
  img.alt = `${record.name} photo`;
  img.loading = 'lazy';
  img.draggable = false;
  img.referrerPolicy = 'no-referrer';
  img.src = record.photoUrl || FALLBACK_AVATAR_SVG;
  img.addEventListener('error', () => {
    if (img.src !== FALLBACK_AVATAR_SVG) {
      img.src = FALLBACK_AVATAR_SVG;
    }
  });
  photoWrap.appendChild(img);

  // Bottom: Name and Interest
  const bottomBar = document.createElement('div');
  bottomBar.className = 'card-bottom';

  const nameEl = document.createElement('div');
  nameEl.className = 'card-name';
  nameEl.textContent = record.name;

  const interestEl = document.createElement('div');
  interestEl.className = 'card-interest';
  interestEl.textContent = record.interest;

  bottomBar.append(nameEl, interestEl);

  inner.append(topBar, photoWrap, bottomBar);
  card.appendChild(inner);

  const cssObject = new CSS3DObject(card);
  // Start dispersed around origin before initial layout transition
  cssObject.position.set(
    (Math.random() - 0.5) * 3200,
    (Math.random() - 0.5) * 2400,
    (Math.random() - 0.5) * 3200
  );

  // Distinguish click from drag using window pointerup so TrackballControls'
  // setPointerCapture on renderer.domElement does not swallow card clicks.
  card.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;

    const handlePointerUp = (upEvent) => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handleCancel);
      const dx = upEvent.clientX - startX;
      const dy = upEvent.clientY - startY;
      if (Math.hypot(dx, dy) <= 6) {
        onSelect(record, card, cssObject);
      }
    };

    const handleCancel = () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handleCancel);
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handleCancel);
  });

  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(record, card, cssObject);
    }
  });

  return { cssObject, element: card, record };
}

export { FALLBACK_AVATAR_SVG };
