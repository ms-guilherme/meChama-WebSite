(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============================================================
     1. MENU MOBILE
     ============================================================ */
  (function initNav() {
    var toggle = document.getElementById('navToggle');
    var links = document.getElementById('navLinks');
    if (!toggle || !links) return;

    function close() {
      links.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menu');
    }

    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    });

    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') close();
    });
  })();

  /* ============================================================
     2. SEÇÃO DE URGÊNCIA — medidor + destaque rotativo
     ============================================================ */
  (function initUrgency() {
    var grid = document.getElementById('urgencyGrid');
    var fill = document.getElementById('gaugeFill');
    var needle = document.getElementById('gaugeNeedle');
    var valueEl = document.getElementById('gaugeValue');
    var labelEl = document.getElementById('gaugeLabel');
    if (!grid || !fill || !needle) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll('.u-card'));
    var buttons = Array.prototype.slice.call(grid.querySelectorAll('.u-details'));

    // Percentual, cor e nome de cada nível (mesma ordem dos cards no HTML)
    var LEVELS = [
      { pct: 25,  color: '#2FBF71', label: 'Estratégica' },
      { pct: 60,  color: '#FDB813', label: 'Prioritária' },
      { pct: 100, color: '#F04E23', label: 'Essencial VIP' }
    ];

    var CYCLE_MS = 3000;
    var current = 0;
    var lockedAt = null;   // índice travado pelo botão "Detalhes", ou null
    var timer = null;
    var visible = true;

    // Comprimento real do arco, para calcular o preenchimento
    var arcLength = fill.getTotalLength ? fill.getTotalLength() : 251.33;
    fill.style.strokeDasharray = arcLength;
    fill.style.strokeDashoffset = arcLength;

    function render(index) {
      current = index;
      var level = LEVELS[index];

      // Medidor: preenchimento + cor + ponteiro
      fill.style.strokeDashoffset = arcLength * (1 - level.pct / 100);
      fill.style.stroke = level.color;
      needle.style.transform = 'rotate(' + (-90 + 1.8 * level.pct) + 'deg)';

      if (valueEl) {
        valueEl.textContent = level.pct + '%';
        valueEl.style.color = level.color;
      }
      if (labelEl) labelEl.textContent = level.label;

      // Cards: apenas um ativo por vez
      cards.forEach(function (card, i) {
        card.classList.toggle('is-active', i === index);
      });
    }

    function start() {
      if (timer || lockedAt !== null || reduceMotion || !visible) return;
      timer = window.setInterval(function () {
        render((current + 1) % LEVELS.length);
      }, CYCLE_MS);
    }

    function stop() {
      window.clearInterval(timer);
      timer = null;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var index = parseInt(btn.getAttribute('data-level'), 10);

        // Clicar no card já travado destrava e retoma o ciclo.
        // Para travar de forma definitiva, apague este bloco if.
        if (lockedAt === index) {
          lockedAt = null;
          buttons.forEach(function (b) {
            b.setAttribute('aria-pressed', 'false');
            b.textContent = 'Detalhes';
          });
          start();
          return;
        }

        lockedAt = index;
        stop();
        render(index);

        buttons.forEach(function (b, i) {
          var isLocked = i === index;
          b.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
          b.textContent = isLocked ? 'Em destaque' : 'Detalhes';
        });
      });
    });

    // Pausa enquanto o usuário interage com os cards
    grid.addEventListener('mouseenter', stop);
    grid.addEventListener('focusin', stop);
    grid.addEventListener('mouseleave', start);
    grid.addEventListener('focusout', start);

    // Não gasta CPU com a seção fora da tela
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) { start(); } else { stop(); }
      }, { threshold: 0.2 }).observe(grid);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stop(); } else { start(); }
    });

    render(0);
    start();
  })();

  /* ============================================================
     3. SLIDER DO APP — somente setas
     ============================================================ */
  (function initAppSlider() {
    var track = document.getElementById('appTrack');
    var prev = document.getElementById('appPrev');
    var next = document.getElementById('appNext');
    var caption = document.getElementById('appCaption');
    var dotsBox = document.getElementById('appDots');
    if (!track || !prev || !next) return;

    var CAPTIONS = [
      'Quão rápido você precisa?',
      'De onde para onde?',
      'Detalhes do item'
    ];

    var dots = dotsBox ? Array.prototype.slice.call(dotsBox.querySelectorAll('.dot')) : [];
    var total = track.querySelectorAll('.phone-slide').length;
    var index = 0;

    function goTo(n) {
      index = (n + total) % total;
      track.style.transform = 'translateX(-' + (index * (100 / total)) + '%)';
      if (caption) caption.textContent = CAPTIONS[index] || '';
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i === index); });
    }

    prev.addEventListener('click', function () { goTo(index - 1); });
    next.addEventListener('click', function () { goTo(index + 1); });

    goTo(0);
  })();

  /* ============================================================
     4. CHECAGEM DE LANÇAMENTO — itens conferidos um a um
     ============================================================ */
  (function initPrelaunch() {
    var board = document.getElementById('prelaunchBoard');
    var fill = document.getElementById('prelaunchFill');
    var count = document.getElementById('prelaunchCount');
    var replay = document.getElementById('prelaunchReplay');
    if (!board || !fill || !count) return;

    // Sem animação (preferência do sistema ou navegador antigo): tudo já aparece pronto
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    var items = Array.prototype.slice.call(board.querySelectorAll('.pl-item'));
    var STEP_MS = 850;
    var CHECK_MS = 550;
    var timers = [];

    function reset(instantaneo) {
      timers.forEach(window.clearTimeout);
      timers = [];
      if (instantaneo) board.classList.add('pl-instantaneo');
      board.classList.add('is-armed');
      board.classList.remove('is-finished');
      items.forEach(function (item) { item.classList.remove('is-checking', 'is-done'); });
      fill.style.width = '0%';
      count.textContent = 'Pronto para checar';
      if (instantaneo) {
        void board.offsetWidth; // aplica o estado inicial sem animar
        board.classList.remove('pl-instantaneo');
      }
    }

    function run() {
      reset(true);
      items.forEach(function (item, i) {
        timers.push(window.setTimeout(function () {
          item.classList.add('is-checking');
          count.textContent = 'Verificando ' + (i + 1) + ' de ' + items.length + '…';
        }, i * STEP_MS));

        timers.push(window.setTimeout(function () {
          item.classList.remove('is-checking');
          item.classList.add('is-done');
          fill.style.width = ((i + 1) / items.length * 100) + '%';
          if (i === items.length - 1) {
            count.textContent = 'Checagem concluída';
            board.classList.add('is-finished');
          }
        }, i * STEP_MS + CHECK_MS));
      });
    }

    reset(true);

    var observer = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        observer.disconnect();
        run();
      }
    }, { threshold: 0.35 });
    observer.observe(board);

    if (replay) replay.addEventListener('click', run);
  })();

})();