// ==UserScript==
// @name         TikTok - Không tạm dừng khi chuyển tab
// @namespace    tiktok-no-pause
// @version      2.1
// @description  Ngăn TikTok tạm dừng video khi tab/cửa sổ mất focus, kèm nút bật/tắt nhỏ, kéo thả được
// @match        https://www.tiktok.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STORAGE_KEY = 'ttnp_enabled';
  const POS_KEY = 'ttnp_pos';

  let enabled = localStorage.getItem(STORAGE_KEY) !== 'off';

  // Lưu getter gốc để trả về giá trị thật khi tắt
  const nativeHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  const nativeVisState = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  const origHasFocus = Document.prototype.hasFocus;

  // 1. Giả lập tab luôn hiển thị (chỉ khi đang bật)
  Object.defineProperty(document, 'hidden', {
    get() { return enabled ? false : nativeHidden.get.call(this); },
    configurable: true
  });
  Object.defineProperty(document, 'visibilityState', {
    get() { return enabled ? 'visible' : nativeVisState.get.call(this); },
    configurable: true
  });
  Object.defineProperty(document, 'webkitHidden', {
    get() { return enabled ? false : nativeHidden.get.call(this); },
    configurable: true
  });
  Document.prototype.hasFocus = function () {
    return enabled ? true : origHasFocus.call(this);
  };

  // 2. Chặn sự kiện mất focus (chỉ khi đang bật)
  const blockedEvents = ['visibilitychange', 'webkitvisibilitychange', 'blur', 'pagehide', 'freeze'];
  const blocker = (e) => { if (enabled) e.stopImmediatePropagation(); };

  for (const eventName of blockedEvents) {
    window.addEventListener(eventName, blocker, true);
    document.addEventListener(eventName, blocker, true);
  }

  // 3. Nút bật/tắt nhỏ, kéo thả được
  function createButton() {
    const SIZE = 22;
    const btn = document.createElement('div');
    btn.id = 'ttnp-toggle';
    btn.title = 'Chống tạm dừng khi chuyển tab — click để bật/tắt, kéo để di chuyển';

    Object.assign(btn.style, {
      position: 'fixed',
      width: SIZE + 'px',
      height: SIZE + 'px',
      borderRadius: '50%',
      cursor: 'pointer',
      zIndex: '2147483647',
      userSelect: 'none',
      boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
      opacity: '0.6',
      transition: 'opacity 0.2s, background-color 0.2s'
    });

    btn.addEventListener('mouseenter', () => (btn.style.opacity = '1'));
    btn.addEventListener('mouseleave', () => (btn.style.opacity = '0.6'));

    function render() {
      btn.style.background = enabled ? '#fe2c55' : '#666';
    }
    render();

    // Vị trí đã lưu (mặc định: góc dưới bên phải)
    let pos = { x: window.innerWidth - SIZE - 16, y: window.innerHeight - SIZE - 100 };
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY));
      if (saved && typeof saved.x === 'number') pos = saved;
    } catch (e) { /* bỏ qua */ }

    function applyPos() {
      // Giữ nút trong màn hình
      pos.x = Math.min(Math.max(0, pos.x), window.innerWidth - SIZE);
      pos.y = Math.min(Math.max(0, pos.y), window.innerHeight - SIZE);
      btn.style.left = pos.x + 'px';
      btn.style.top = pos.y + 'px';
    }
    applyPos();
    window.addEventListener('resize', applyPos);

    // Kéo thả — chỉ tính là kéo khi di chuyển quá 5px, còn lại là click
    const DRAG_THRESHOLD = 5;
    let dragging = false;
    let moved = false;
    let start = { x: 0, y: 0 };
    let startPos = { x: 0, y: 0 };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      moved = false;
      start = { x: e.clientX, y: e.clientY };
      startPos = { ...pos };
      btn.setPointerCapture(e.pointerId);
    });

    btn.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      moved = true;
      pos = { x: startPos.x + dx, y: startPos.y + dy };
      applyPos();
    });

    btn.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      btn.releasePointerCapture(e.pointerId);

      if (moved) {
        // Kết thúc kéo: lưu vị trí
        localStorage.setItem(POS_KEY, JSON.stringify(pos));
      } else {
        // Là click: bật/tắt
        enabled = !enabled;
        localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
        render();
      }
    });

    document.body.appendChild(btn);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createButton);
  } else {
    createButton();
  }
})();
