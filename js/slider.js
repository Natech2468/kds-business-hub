/**
 * KD's Business Hub - Moving Pictures Hero Carousel Engine
 * Dynamically loads slides from DB, provides autoplay, touch controls,
 * and allows instant addition/removal of slides from Admin!
 */

window.HeroSlider = {
  slides: [],
  currentIndex: 0,
  autoplayInterval: null,
  isPaused: false,

  async init() {
    this.slides = await window.KD_DB.getBanners();
    this.render();
    this.startAutoplay();

    // Re-render when slides are modified in admin
    window.addEventListener("storage", (e) => {
      if (e.key === "kds_banners") {
        this.reload();
      }
    });
  },

  async reload() {
    this.slides = await window.KD_DB.getBanners();
    this.currentIndex = 0;
    this.render();
  },

  render() {
    const container = document.getElementById("hero-carousel-container");
    const dotsContainer = document.getElementById("carousel-dots");
    if (!container || this.slides.length === 0) return;

    // Render Slides
    container.innerHTML = this.slides.map((slide, index) => `
      <div class="carousel-slide absolute inset-0 w-full h-full transition-all duration-700 ease-in-out ${index === this.currentIndex ? 'opacity-100 z-10 scale-100' : 'opacity-0 z-0 scale-95 pointer-events-none'}" data-slide-index="${index}">
        <!-- Background Image with Gradient Overlay -->
        <div class="absolute inset-0 bg-cover bg-center" style="background-image: url('${slide.image_url}')"></div>
        <div class="absolute inset-0 bg-gradient-to-r from-black via-black/85 to-transparent"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
        
        <!-- Slide Content -->
        <div class="relative z-20 h-full flex flex-col justify-center max-w-2xl px-6 md:px-12 py-8">
          ${slide.badge ? `
            <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 text-xs font-bold uppercase tracking-wider mb-3 w-max">
              <span>${slide.badge}</span>
            </div>
          ` : ''}
          <h1 class="text-2xl sm:text-4xl md:text-5xl font-black text-white font-heading leading-tight mb-3">
            ${slide.title}
          </h1>
          <p class="text-zinc-300 text-sm sm:text-base mb-6 line-clamp-2 max-w-xl">
            ${slide.subtitle}
          </p>
          <div class="flex flex-wrap items-center gap-4">
            <a href="${slide.link_url || '#catalog'}" class="bg-gold-gradient text-black font-extrabold px-6 py-3 rounded-xl shadow-lg shadow-yellow-500/20 hover:scale-105 transition transform flex items-center gap-2">
              <span>${slide.button_text || 'Shop Now'}</span>
              <span>→</span>
            </a>
            <span class="text-xs text-yellow-400/80 font-medium hidden sm:inline-flex items-center gap-1">
              ✓ Direct Hostel Delivery Available
            </span>
          </div>
        </div>
      </div>
    `).join('');

    // Render Pagination Dots
    if (dotsContainer) {
      dotsContainer.innerHTML = this.slides.map((_, index) => `
        <button onclick="HeroSlider.goToSlide(${index})" class="w-2.5 h-2.5 rounded-full transition-all duration-300 ${index === this.currentIndex ? 'w-8 bg-yellow-400' : 'bg-zinc-600 hover:bg-zinc-400'}" aria-label="Slide ${index + 1}"></button>
      `).join('');
    }

    // Attach hover listeners to pause autoplay
    const sliderWrapper = document.getElementById("hero-carousel-wrapper");
    if (sliderWrapper) {
      sliderWrapper.onmouseenter = () => { this.isPaused = true; };
      sliderWrapper.onmouseleave = () => { this.isPaused = false; };
    }
  },

  nextSlide() {
    if (this.slides.length <= 1) return;
    this.currentIndex = (this.currentIndex + 1) % this.slides.length;
    this.updateActiveClasses();
  },

  prevSlide() {
    if (this.slides.length <= 1) return;
    this.currentIndex = (this.currentIndex - 1 + this.slides.length) % this.slides.length;
    this.updateActiveClasses();
  },

  goToSlide(index) {
    this.currentIndex = index;
    this.updateActiveClasses();
  },

  updateActiveClasses() {
    const slideElements = document.querySelectorAll("#hero-carousel-container .carousel-slide");
    slideElements.forEach((el, idx) => {
      if (idx === this.currentIndex) {
        el.classList.remove("opacity-0", "z-0", "scale-95", "pointer-events-none");
        el.classList.add("opacity-100", "z-10", "scale-100");
      } else {
        el.classList.remove("opacity-100", "z-10", "scale-100");
        el.classList.add("opacity-0", "z-0", "scale-95", "pointer-events-none");
      }
    });

    const dots = document.querySelectorAll("#carousel-dots button");
    dots.forEach((dot, idx) => {
      if (idx === this.currentIndex) {
        dot.className = "w-8 h-2.5 rounded-full transition-all duration-300 bg-yellow-400";
      } else {
        dot.className = "w-2.5 h-2.5 rounded-full transition-all duration-300 bg-zinc-600 hover:bg-zinc-400";
      }
    });
  },

  startAutoplay() {
    if (this.autoplayInterval) clearInterval(this.autoplayInterval);
    this.autoplayInterval = setInterval(() => {
      if (!this.isPaused) {
        this.nextSlide();
      }
    }, 4500);
  }
};
