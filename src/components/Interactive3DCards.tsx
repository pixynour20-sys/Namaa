import { useEffect } from 'react';

const CARD_SELECTOR = [
  'article[class*="rounded-xl"]',
  '[class*="grid"] > div[class*="rounded-xl"][class*="border"]',
  '[class*="grid"] > div[class*="rounded-lg"][class*="border"]',
  '[class*="grid"] > button[class*="rounded-xl"][class*="border"]',
  '[class*="grid"] > button[class*="rounded-lg"][class*="border"]',
  '[class*="space-y-"] > div[class*="rounded-lg"][class*="border"]',
  '.namaa-card',
].join(', ');

interface CardTiltState {
  targetRx: number;
  targetRy: number;
  targetTy: number;
  targetS: number;
  targetGx: number;
  targetGy: number;
  targetGlow: number;
  targetSx: number;
  targetSy: number;
  currentRx: number;
  currentRy: number;
  currentTy: number;
  currentS: number;
  currentGx: number;
  currentGy: number;
  currentGlow: number;
  currentSx: number;
  currentSy: number;
  active: boolean;
}

function isEligibleCard(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  if (el.closest('.fixed')) return false;
  if (el.tagName === 'FORM' || el.tagName === 'TABLE') return false;
  if (el.querySelector('form, table, svg[viewBox="0 0 800 480"]')) return false;
  if (el.matches('[class*="space-y-"] > div[class*="rounded-lg"][class*="border"]') && el.querySelector('[class*="grid"]')) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 60 || rect.height < 36) return false;
  if (rect.width > 920 || rect.height > 680) return false;
  return true;
}

function createInitialState(): CardTiltState {
  return {
    targetRx: 0,
    targetRy: 0,
    targetTy: 0,
    targetS: 1,
    targetGx: 50,
    targetGy: 50,
    targetGlow: 0,
    targetSx: 0,
    targetSy: 0,
    currentRx: 0,
    currentRy: 0,
    currentTy: 0,
    currentS: 1,
    currentGx: 50,
    currentGy: 50,
    currentGlow: 0,
    currentSx: 0,
    currentSy: 0,
    active: false,
  };
}

function applyCardVars(el: HTMLElement, s: CardTiltState) {
  el.style.setProperty('--namaa-rx', `${s.currentRx.toFixed(3)}deg`);
  el.style.setProperty('--namaa-ry', `${s.currentRy.toFixed(3)}deg`);
  el.style.setProperty('--namaa-ty', `${s.currentTy.toFixed(2)}px`);
  el.style.setProperty('--namaa-s', s.currentS.toFixed(4));
  el.style.setProperty('--namaa-gx', `${s.currentGx.toFixed(1)}%`);
  el.style.setProperty('--namaa-gy', `${s.currentGy.toFixed(1)}%`);
  el.style.setProperty('--namaa-glow-o', s.currentGlow.toFixed(3));
  el.style.setProperty('--namaa-sx', `${s.currentSx.toFixed(2)}px`);
  el.style.setProperty('--namaa-sy', `${s.currentSy.toFixed(2)}px`);
}

function clearCardVars(el: HTMLElement) {
  el.removeAttribute('data-namaa-3d-active');
  el.style.removeProperty('--namaa-rx');
  el.style.removeProperty('--namaa-ry');
  el.style.removeProperty('--namaa-ty');
  el.style.removeProperty('--namaa-s');
  el.style.removeProperty('--namaa-gx');
  el.style.removeProperty('--namaa-gy');
  el.style.removeProperty('--namaa-glow-o');
  el.style.removeProperty('--namaa-sx');
  el.style.removeProperty('--namaa-sy');
}

export function Interactive3DCards() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    const states = new WeakMap<HTMLElement, CardTiltState>();
    const animatingCards = new Set<HTMLElement>();
    let activeHoverCard: HTMLElement | null = null;
    let activeTouchCard: HTMLElement | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let rafId = 0;

    const getState = (el: HTMLElement) => {
      let state = states.get(el);
      if (!state) {
        state = createInitialState();
        states.set(el, state);
      }
      return state;
    };

    const tick = () => {
      rafId = 0;
      let anyPending = false;

      for (const el of Array.from(animatingCards)) {
        if (!el.isConnected) {
          animatingCards.delete(el);
          continue;
        }

        const st = states.get(el);
        if (!st) {
          animatingCards.delete(el);
          continue;
        }

        const ease = st.active ? 0.24 : 0.14;
        st.currentRx += (st.targetRx - st.currentRx) * ease;
        st.currentRy += (st.targetRy - st.currentRy) * ease;
        st.currentTy += (st.targetTy - st.currentTy) * ease;
        st.currentS += (st.targetS - st.currentS) * ease;
        st.currentGx += (st.targetGx - st.currentGx) * 0.28;
        st.currentGy += (st.targetGy - st.currentGy) * 0.28;
        st.currentGlow += (st.targetGlow - st.currentGlow) * ease;
        st.currentSx += (st.targetSx - st.currentSx) * ease;
        st.currentSy += (st.targetSy - st.currentSy) * ease;

        applyCardVars(el, st);

        const settled =
          !st.active &&
          Math.abs(st.currentRx) < 0.02 &&
          Math.abs(st.currentRy) < 0.02 &&
          Math.abs(st.currentTy) < 0.04 &&
          Math.abs(st.currentS - 1) < 0.0004 &&
          Math.abs(st.currentGlow) < 0.01;

        if (settled) {
          clearCardVars(el);
          states.delete(el);
          animatingCards.delete(el);
        } else {
          anyPending = true;
        }
      }

      if (anyPending) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleLoop = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const releaseCard = (el: HTMLElement | null) => {
      if (!el) return;
      const st = states.get(el);
      if (!st) return;
      st.active = false;
      st.targetRx = 0;
      st.targetRy = 0;
      st.targetTy = 0;
      st.targetS = 1;
      st.targetGlow = 0;
      st.targetSx = 0;
      st.targetSy = 0;
      el.removeAttribute('data-namaa-3d-active');
      animatingCards.add(el);
      scheduleLoop();
    };

    const updateCardFromPointer = (
      el: HTMLElement,
      clientX: number,
      clientY: number,
      isTouch: boolean
    ) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const nx = px * 2 - 1;
      const ny = py * 2 - 1;

      const sizeFactor = 1800 / Math.max(rect.width, rect.height);
      const maxTilt = isTouch
        ? 3.4
        : Math.min(7.5, Math.max(3.6, sizeFactor));

      const st = getState(el);
      if (!st.active && st.currentGlow === 0) {
        st.currentGx = px * 100;
        st.currentGy = py * 100;
      }

      st.active = true;
      st.targetRx = -ny * maxTilt;
      st.targetRy = nx * maxTilt;
      st.targetTy = isTouch ? 1 : -4;
      st.targetS = isTouch ? 0.986 : 1.018;
      st.targetGx = px * 100;
      st.targetGy = py * 100;
      st.targetGlow = isTouch ? 0.85 : 1;
      st.targetSx = -nx * (isTouch ? 4 : 10);
      st.targetSy = -ny * (isTouch ? 4 : 8);

      el.setAttribute('data-namaa-3d-active', '1');
      animatingCards.add(el);
      scheduleLoop();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (motionQuery.matches) return;

      if (e.pointerType === 'touch') {
        if (activeTouchCard) {
          const moved =
            Math.abs(e.clientX - touchStartX) + Math.abs(e.clientY - touchStartY);
          if (moved > 8) {
            releaseCard(activeTouchCard);
            activeTouchCard = null;
          }
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      const candidate = target?.closest?.(CARD_SELECTOR) as HTMLElement | null;
      const card = isEligibleCard(candidate) ? candidate : null;

      if (activeHoverCard && activeHoverCard !== card) {
        releaseCard(activeHoverCard);
      }

      activeHoverCard = card;
      if (card) {
        updateCardFromPointer(card, e.clientX, e.clientY, false);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (motionQuery.matches || e.pointerType !== 'touch') return;
      const target = e.target as HTMLElement | null;
      const candidate = target?.closest?.(CARD_SELECTOR) as HTMLElement | null;
      if (!isEligibleCard(candidate)) return;

      touchStartX = e.clientX;
      touchStartY = e.clientY;
      activeTouchCard = candidate;
      updateCardFromPointer(candidate, e.clientX, e.clientY, true);
    };

    const handleTouchRelease = () => {
      if (activeTouchCard) {
        releaseCard(activeTouchCard);
        activeTouchCard = null;
      }
    };

    const handleWindowLeave = () => {
      if (activeHoverCard) {
        releaseCard(activeHoverCard);
        activeHoverCard = null;
      }
      handleTouchRelease();
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointerup', handleTouchRelease, { passive: true });
    document.addEventListener('pointercancel', handleTouchRelease, { passive: true });
    document.addEventListener('mouseleave', handleWindowLeave, { passive: true });
    window.addEventListener('blur', handleWindowLeave);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerup', handleTouchRelease);
      document.removeEventListener('pointercancel', handleTouchRelease);
      document.removeEventListener('mouseleave', handleWindowLeave);
      window.removeEventListener('blur', handleWindowLeave);

      for (const el of Array.from(animatingCards)) {
        clearCardVars(el);
      }
      animatingCards.clear();
    };
  }, []);

  return null;
}
