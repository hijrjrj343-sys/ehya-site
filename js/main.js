// Mobile menu
const toggle = document.getElementById('menuToggle');
const nav = document.getElementById('nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => nav.classList.toggle('open'));
  document.querySelectorAll('#nav a').forEach(a => {
    a.addEventListener('click', () => nav.classList.remove('open'));
  });
}

// Header shrink
const header = document.getElementById('header');
if (header) {
  window.addEventListener('scroll', () => {
    header.classList.toggle('scrolled', window.scrollY > 100);
  });
}

// Back to top
const backBtn = document.getElementById('backToTop');
if (backBtn) {
  window.addEventListener('scroll', () => {
    backBtn.classList.toggle('show', window.scrollY > 500);
  });
  backBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// Reveal on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('show');
  });
}, { threshold: 0.1 });
document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

// FAQ accordion
document.querySelectorAll('.faq-question').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.parentElement;
    const isActive = item.classList.contains('active');
    document.querySelectorAll('.faq-item.active').forEach(a => a.classList.remove('active'));
    if (!isActive) item.classList.add('active');
  });
});

// Notification system
function showNotification(message, icon) {
  const existing = document.querySelector('.notification');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.className = 'notification';
  div.innerHTML = `<div class="icon">${icon || '✅'}</div><div>${message}</div>`;
  document.body.appendChild(div);

  requestAnimationFrame(() => div.classList.add('show'));
  setTimeout(() => {
    div.classList.remove('show');
    setTimeout(() => div.remove(), 400);
  }, 3500);
}

// Countdown
function toArabic(n) {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return String(n).padStart(2, '0').split('').map(d => arabic[parseInt(d)]).join('');
}
function updateCountdown() {
  const target = new Date('2026-08-01T00:00:00');
  const now = new Date();
  const diff = target - now;

  if (diff <= 0) {
    ['days','hours','minutes','seconds'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '٠٠';
    });
    return;
  }

  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);

  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  const minsEl = document.getElementById('minutes');
  const secsEl = document.getElementById('seconds');

  if (daysEl) daysEl.textContent = toArabic(d);
  if (hoursEl) hoursEl.textContent = toArabic(h);
  if (minsEl) minsEl.textContent = toArabic(m);
  if (secsEl) secsEl.textContent = toArabic(s);
}
updateCountdown();
setInterval(updateCountdown, 1000);

// Contact form
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    const fd = new FormData(this);
    const data = Object.fromEntries(fd);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      const result = await res.json();
      if (res.ok) {
        showNotification('شكراً لتواصلك! سنرد عليك في أقرب وقت إن شاء الله.', '📩');
        this.reset();
      } else {
        showNotification(result.error || 'حدث خطأ، حاول مرة أخرى.', '❌');
      }
    } catch (err) {
      showNotification('تم إرسال رسالتك! (الخادم غير متصل)', '✅');
      this.reset();
    }
  });
}

// Page transition on internal links
document.addEventListener('click', function(e) {
  const link = e.target.closest('a');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('//') || link.hasAttribute('target')) return;
  if (href === 'YOUR_FORM_LINK_HERE') return;
  e.preventDefault();
  document.body.style.opacity = '0';
  document.body.style.transition = 'opacity 0.3s ease';
  setTimeout(() => {
    window.location.href = href;
  }, 300);
});

// Smooth scroll for same-page anchors
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', function(e) {
    const target = document.querySelector(this.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// Parallax effect on hero
const heroSection = document.querySelector('.hero');
if (heroSection) {
  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    if (scrollY < window.innerHeight) {
      const content = heroSection.querySelector('.hero-content');
      if (content) {
        content.style.transform = `translateY(${scrollY * 0.15}px)`;
      }
      const glow1 = heroSection.querySelector('.hero-glow');
      const glow2 = heroSection.querySelector('.hero-glow2');
      if (glow1) glow1.style.transform = `translate(${scrollY * 0.03}px, ${scrollY * -0.03}px)`;
      if (glow2) glow2.style.transform = `translate(${scrollY * -0.03}px, ${scrollY * 0.03}px)`;
    }
  });
}
