(() => {
  const lightbox = document.getElementById('lightbox');
  const stage = document.getElementById('lightbox-stage');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const closeBtn = document.getElementById('lightbox-close');
  const zoomBtn = document.getElementById('lightbox-zoom');
  const zoomLabel = document.getElementById('lightbox-zoom-label');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');

  const allItems = Array.from(document.querySelectorAll('[data-lightbox]'));
  let activeItems = allItems;
  let currentIndex = 0;
  let isZoomed = false;
  let suppressNextImgClick = false;

  const resetZoom = () => {
    isZoomed = false;
    if (lightbox) lightbox.classList.remove('zoomed');
    if (lightboxImg) lightboxImg.style.width = '';
    if (stage) {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
    if (zoomLabel) zoomLabel.textContent = 'Увеличить';
  };

  const enterZoom = (clientX, clientY) => {
    if (!lightbox || !stage || !lightboxImg) return;
    const rect = lightboxImg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const relX = typeof clientX === 'number'
      ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      : 0.5;
    const relY = typeof clientY === 'number'
      ? Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
      : 0.5;

    const naturalW = lightboxImg.naturalWidth || rect.width;
    const naturalH = lightboxImg.naturalHeight || rect.height;
    const isLandscape = naturalW > naturalH;
    const targetWidth = isLandscape
      ? Math.max(Math.round(rect.width * 2.4), Math.min(naturalW, 1100))
      : Math.max(Math.round(rect.width * 2.0), Math.min(naturalW, 680));

    isZoomed = true;
    lightbox.classList.add('zoomed');
    lightboxImg.style.width = `${targetWidth}px`;
    if (zoomLabel) zoomLabel.textContent = '1×';

    requestAnimationFrame(() => {
      const targetHeight = lightboxImg.offsetHeight || targetWidth * (naturalH / naturalW);
      stage.scrollLeft = Math.max(0, relX * targetWidth - stage.clientWidth / 2);
      stage.scrollTop = Math.max(0, relY * targetHeight - stage.clientHeight / 2);
    });
  };

  const updateNavVisibility = () => {
    const hasMultiple = activeItems.length > 1;
    if (prevBtn) prevBtn.style.display = hasMultiple ? '' : 'none';
    if (nextBtn) nextBtn.style.display = hasMultiple ? '' : 'none';
    if (lightboxCounter) lightboxCounter.style.visibility = hasMultiple ? 'visible' : 'hidden';
  };

  const showSlide = (index) => {
    if (!activeItems.length || !lightboxImg || !lightboxCaption) return;
    currentIndex = (index + activeItems.length) % activeItems.length;
    const el = activeItems[currentIndex];
    resetZoom();
    lightboxImg.src = el.getAttribute('src') || '';
    lightboxImg.alt = el.getAttribute('alt') || '';
    lightboxCaption.textContent = el.getAttribute('data-caption') || el.getAttribute('alt') || '';
    if (lightboxCounter) {
      lightboxCounter.textContent = `${currentIndex + 1} / ${activeItems.length}`;
    }
    updateNavVisibility();
  };

  if (lightbox && stage && lightboxImg && lightboxCaption && closeBtn) {
    const openLightbox = (imgEl) => {
      const group = imgEl.closest('.comparison-card, .screens-grid, .hero-visual') || imgEl.closest('section');
      activeItems = group ? Array.from(group.querySelectorAll('[data-lightbox]')) : [imgEl];
      const idx = Math.max(0, activeItems.indexOf(imgEl));
      showSlide(idx);
      lightbox.classList.add('open');
      document.body.style.overflow = 'hidden';
    };

    const closeLightbox = () => {
      resetZoom();
      lightbox.classList.remove('open');
      lightboxImg.src = '';
      document.body.style.overflow = '';
    };

    allItems.forEach((img) => {
      img.addEventListener('click', () => openLightbox(img));
    });

    closeBtn.addEventListener('click', closeLightbox);

    if (zoomBtn) {
      zoomBtn.addEventListener('click', () => {
        if (isZoomed) {
          resetZoom();
        } else {
          enterZoom();
        }
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(currentIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showSlide(currentIndex + 1);
      });
    }

    lightboxImg.addEventListener('click', (e) => {
      e.stopPropagation();
      if (suppressNextImgClick) {
        suppressNextImgClick = false;
        return;
      }
      if (isZoomed) {
        resetZoom();
      } else {
        enterZoom(e.clientX, e.clientY);
      }
    });

    stage.addEventListener('click', (e) => {
      if (e.target === stage && !isZoomed) closeLightbox();
    });

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox && !isZoomed) closeLightbox();
    });

    // Touch swipe navigation (when not zoomed)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchTracking = false;

    stage.addEventListener('touchstart', (e) => {
      if (isZoomed || e.touches.length !== 1) {
        touchTracking = false;
        return;
      }
      touchTracking = true;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });

    stage.addEventListener('touchend', (e) => {
      if (!touchTracking || isZoomed || e.changedTouches.length !== 1) return;
      touchTracking = false;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;

      if (activeItems.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        showSlide(currentIndex + (dx < 0 ? 1 : -1));
      } else if (dy > 90 && dy > Math.abs(dx) * 1.5) {
        closeLightbox();
      }
    }, { passive: true });

    // Desktop drag-to-pan when zoomed
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragScrollLeft = 0;
    let dragScrollTop = 0;

    stage.addEventListener('mousedown', (e) => {
      if (!isZoomed || e.button !== 0) return;
      isDragging = true;
      suppressNextImgClick = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragScrollLeft = stage.scrollLeft;
      dragScrollTop = stage.scrollTop;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        suppressNextImgClick = true;
      }
      stage.scrollLeft = dragScrollLeft - dx;
      stage.scrollTop = dragScrollTop - dy;
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      setTimeout(() => {
        suppressNextImgClick = false;
      }, 0);
    });

    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft' && activeItems.length > 1) {
        showSlide(currentIndex - 1);
      } else if (e.key === 'ArrowRight' && activeItems.length > 1) {
        showSlide(currentIndex + 1);
      }
    });
  }

  const scrollTopBtn = document.getElementById('scroll-top');
  if (scrollTopBtn) {
    const toggleScrollTop = () => {
      if (window.scrollY > 400) {
        scrollTopBtn.classList.add('visible');
      } else {
        scrollTopBtn.classList.remove('visible');
      }
    };

    window.addEventListener('scroll', toggleScrollTop, { passive: true });
    toggleScrollTop();

    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const mobileFormatQuery = window.matchMedia('(max-width: 640px)');
  document.querySelectorAll('.format-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (!mobileFormatQuery.matches) return;
      const expanded = card.classList.toggle('expanded');
      card.setAttribute('aria-expanded', String(expanded));
    });
  });
})();
