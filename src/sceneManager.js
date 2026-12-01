import * as THREE from 'three';
import { CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import { createPersonCard } from './cardFactory.js';
import { sortRecords } from './dataValidator.js';
import { computeAllLayouts, LAYOUT_CAMERA_DEFAULTS } from './layouts.js';
import { fitLayout } from './cameraFit.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Manages the Three.js CSS3D scene, camera, TrackballControls,
 * card transitions, search highlighting, and view resets.
 */
export class DirectorySceneManager {
  constructor(container, onSelectPerson) {
    this.container = container;
    this.onSelectPerson = onSelectPerson;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      1,
      10000
    );
    this.camera.position.set(0, 0, LAYOUT_CAMERA_DEFAULTS.table.z);

    this.renderer = new CSS3DRenderer();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.inset = '0';
    container.appendChild(this.renderer.domElement);

    this.controls = new TrackballControls(this.camera, this.renderer.domElement);
    this.controls.minDistance = 500;
    this.controls.maxDistance = 6500;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.1;
    this.controls.panSpeed = 0.7;

    this.cards = [];
    this.originalCards = [];
    this.sortBy = 'default';
    this.targets = { table: [], sphere: [], helix: [], grid: [] };
    this.currentLayout = 'table';
    this.activeTransition = null;
    this.activeCameraTransition = null;
    this.animationFrameId = null;

    this.handleResize = this.handleResize.bind(this);
    this.animate = this.animate.bind(this);

    window.addEventListener('resize', this.handleResize);
    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(container);
    this.controls.addEventListener('start', () => { this.activeCameraTransition = null; });
    this.animate();
  }

  setRecords(records) {
    this.clearCards();

    this.originalCards = records.map((record) => {
      const cardEntry = createPersonCard(record, this.onSelectPerson);
      this.scene.add(cardEntry.cssObject);
      return cardEntry;
    });

    this.applyCardOrder();
    this.targets = computeAllLayouts(records.length);
    this.transformTo(this.currentLayout, 1400);
  }

  applyCardOrder() {
    if (this.sortBy === 'default') {
      this.cards = [...this.originalCards];
      return;
    }
    const sortedRecords = sortRecords(
      this.originalCards.map((c) => c.record),
      this.sortBy
    );
    const cardById = new Map(this.originalCards.map((c) => [c.record.id, c]));
    this.cards = sortedRecords.map((r) => cardById.get(r.id));
  }

  setSortMode(sortBy) {
    this.sortBy = sortBy || 'default';
    if (this.originalCards.length === 0) return;
    this.applyCardOrder();
    this.transformTo(this.currentLayout, 1100);
  }

  clearCards() {
    this.activeTransition = null;
    this.activeCameraTransition = null;
    for (const card of this.originalCards) {
      this.scene.remove(card.cssObject);
      if (card.element.parentNode) {
        card.element.parentNode.removeChild(card.element);
      }
    }
    this.cards = [];
    this.originalCards = [];
  }

  transformTo(layoutName, duration = 1400) {
    const targetList = this.targets[layoutName];
    if (!targetList || this.cards.length === 0) {
      this.currentLayout = layoutName;
      return;
    }

    this.currentLayout = layoutName;

    this.resetView();

    if (prefersReducedMotion() || duration <= 0) {
      this.activeTransition = null;
      this.cards.forEach((card, i) => {
        const target = targetList[i];
        if (!target) return;
        card.cssObject.position.copy(target.position);
        card.cssObject.quaternion.copy(target.quaternion);
      });
      this.render();
      return;
    }

    const startTransforms = this.cards.map((card) => ({
      startPos: card.cssObject.position.clone(),
      startQuat: card.cssObject.quaternion.clone(),
    }));

    this.activeTransition = {
      startTime: performance.now(),
      duration,
      startTransforms,
      targetList,
    };
  }

  focusOnCard(cssObject, distance = 680) {
    if (!cssObject) return;
    const targetPos = cssObject.position.clone();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(cssObject.quaternion).normalize();
    const endPos = targetPos.clone().addScaledVector(forward, distance);
    const endUp = new THREE.Vector3(0, 1, 0);

    if (prefersReducedMotion()) {
      this.activeCameraTransition = null;
      this.camera.position.copy(endPos);
      this.camera.up.copy(endUp);
      this.controls.target.copy(targetPos);
      this.controls.update();
      this.render();
      return;
    }

    this.activeCameraTransition = {
      startTime: performance.now(),
      duration: 650,
      startPos: this.camera.position.clone(),
      endPos,
      startUp: this.camera.up.clone(),
      endUp,
      startTarget: this.controls.target.clone(),
      endTarget: targetPos,
    };
  }

  resetView() {
    const card = this.cards[0]?.element;
    const fit = fitLayout(this.targets[this.currentLayout] || [], this.camera.aspect,
      this.camera.fov, this.currentLayout, card?.offsetWidth || 140, card?.offsetHeight || 184);
    const endPos = fit.position;
    const endUp = new THREE.Vector3(0, 1, 0);
    const endTarget = fit.center;
    this.controls.maxDistance = Math.max(6500, fit.distance * 3);
    this.camera.far = this.controls.maxDistance + 10000;
    this.camera.updateProjectionMatrix();
    this.controls.reset();

    if (prefersReducedMotion()) {
      this.activeCameraTransition = null;
      this.camera.position.copy(endPos);
      this.camera.up.copy(endUp);
      this.controls.target.copy(endTarget);
      this.controls.update();
      this.render();
      return;
    }

    this.activeCameraTransition = {
      startTime: performance.now(),
      duration: 700,
      startPos: this.camera.position.clone(),
      endPos,
      startUp: this.camera.up.clone(),
      endUp,
      startTarget: this.controls.target.clone(),
      endTarget,
    };
  }

  applySearchHighlight(query) {
    const trimmed = (query || '').trim().toLowerCase();
    if (!trimmed) {
      this.cards.forEach((card) => {
        card.element.classList.remove('is-search-match', 'is-search-dimmed');
      });
      return { total: this.cards.length, matches: this.cards.length, active: false };
    }

    let matches = 0;
    this.cards.forEach((card) => {
      const isMatch = card.record.name.toLowerCase().includes(trimmed);
      card.element.classList.toggle('is-search-match', isMatch);
      card.element.classList.toggle('is-search-dimmed', !isMatch);
      if (isMatch) matches += 1;
    });

    return { total: this.cards.length, matches, active: true };
  }

  handleResize() {
    const width = this.container.clientWidth;
    const height = Math.max(1, this.container.clientHeight);
    if (!width || !this.container.clientHeight) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.controls.handleResize();
    if (this.cards.length) this.resetView();
    this.render();
  }

  animate(now = performance.now()) {
    this.animationFrameId = requestAnimationFrame(this.animate);

    if (this.activeTransition) {
      const { startTime, duration, startTransforms, targetList } = this.activeTransition;
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      const t = easeInOutCubic(rawT);

      this.cards.forEach((card, i) => {
        const start = startTransforms[i];
        const target = targetList[i];
        if (!start || !target) return;
        card.cssObject.position.lerpVectors(start.startPos, target.position, t);
        card.cssObject.quaternion.slerpQuaternions(start.startQuat, target.quaternion, t);
      });

      if (rawT >= 1) {
        this.activeTransition = null;
      }
    }

    if (this.activeCameraTransition) {
      const camTx = this.activeCameraTransition;
      const elapsed = now - camTx.startTime;
      const rawT = Math.min(1, elapsed / camTx.duration);
      const t = easeInOutCubic(rawT);

      this.camera.position.lerpVectors(camTx.startPos, camTx.endPos, t);
      this.camera.up.lerpVectors(camTx.startUp, camTx.endUp, t).normalize();
      this.controls.target.lerpVectors(camTx.startTarget, camTx.endTarget, t);

      if (rawT >= 1) {
        this.activeCameraTransition = null;
      }
    }

    this.controls.update();
    this.render();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.controls.dispose();
    this.clearCards();
  }
}
