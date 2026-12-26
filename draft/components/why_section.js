(() => {
  'use strict';

  function initWhy() {
    const section = document.getElementById('why-4d-agent');
    const matrix = section?.querySelector('.why-matrix');
    if (!matrix || matrix.dataset.ready) return;
    matrix.dataset.ready = 'true';

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visible = new Set();
    const rows = Array.from(matrix.querySelectorAll('tbody tr'));
    const cells = Array.from(matrix.querySelectorAll('.why-cell'));
    const columns = cells.length / rows.length;
    const note = matrix.querySelector('.why-note');
    const step = matrix.querySelector('input');
    const toggle = matrix.querySelector('.why-toggle');
    let selected = 0;
    let cycling = !motion.matches;
    let timer;
    let expanded;

    function inView(node) {
      const focus = document.fullscreenElement || expanded;
      return !document.hidden && visible.has(node) && (!focus || focus.contains(node));
    }

    function setButton(button, playing, label) {
      button.classList.toggle('is-playing', playing);
      button.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + label);
    }

    function select(index) {
      cells[selected].setAttribute('aria-pressed', 'false');
      selected = index;
      const cell = cells[index];
      const row = cell.closest('tr');
      cell.setAttribute('aria-pressed', 'true');
      step.value = rows.indexOf(row) + 1;
      step.setAttribute('aria-valuetext', row.querySelector('th').textContent);
      const scene = document.createElement('b');
      scene.textContent = row.dataset.scene;
      note.replaceChildren(scene, ' ' + row.dataset.note);
    }

    function schedule() {
      clearTimeout(timer);
      const active = cycling && inView(matrix);
      setButton(toggle, active, 'diagnostics');
      note.setAttribute('aria-live', active ? 'off' : 'polite');
      if (active) {
        timer = setTimeout(() => {
          select((selected + columns) % cells.length);
          schedule();
        }, 4500);
      }
    }

    function inspect(index) {
      cycling = false;
      schedule();
      select(index);
    }

    cells.forEach((cell, index) => cell.addEventListener('click', () => inspect(index)));
    step.addEventListener('input', () => {
      inspect((step.valueAsNumber - 1) * columns + selected % columns);
    });
    toggle.addEventListener('click', () => {
      cycling = !cycling;
      schedule();
    });

    // Both clips share a clock. Only a visible, playing clip drives it.
    function makePair(panel) {
      const videos = Array.from(panel.querySelectorAll('video'));
      const controls = [];
      let wanted = !motion.matches;
      let leader;
      let position = 0;

      function align(video, force = false) {
        if (!video.duration || !inView(video)) return;
        const target = position * video.duration;
        if (force || Math.abs(video.currentTime - target) > 0.09) {
          video.currentTime = target;
        }
      }

      function tick(video) {
        if (video !== leader || !inView(video) || !video.duration) return;
        position = video.currentTime / video.duration;
        controls.forEach(({ seek }) => { seek.value = position; });
        if (!video.paused) {
          videos.forEach(other => {
            if (other !== video && !other.seeking) align(other);
          });
        }
      }

      function refresh() {
        // Sample the current time before a scroll or fullscreen change hands off playback.
        if (leader?.duration && !leader.paused && !leader.seeking) {
          position = leader.currentTime / leader.duration;
        }
        leader = videos.find(inView);
        videos.forEach((video, index) => {
          const play = wanted && inView(video);
          setButton(controls[index].button, play, 'comparison');
          if (!play) video.pause();
          if (!inView(video)) return;
          align(video);
          if (play && video.paused) {
            video.play().catch(error => {
              if (error.name === 'AbortError' || !inView(video)) return;
              wanted = false;
              refresh();
            });
          }
        });
      }

      videos.forEach(video => {
        const bar = document.createElement('div');
        bar.className = 'card-controls';
        bar.innerHTML = `
          <button type="button" class="why-toggle" aria-label="Play comparison"></button>
          <input class="card-seek" type="range" min="0" max="1" step="0.001" value="0" aria-label="Seek both videos">
          <button type="button" class="why-expand" aria-label="Enlarge video"></button>`;
        video.parentElement.append(bar);
        const button = bar.querySelector('button');
        const seek = bar.querySelector('input');
        controls.push({ button, seek });
        button.addEventListener('click', () => {
          wanted = !wanted;
          refresh();
        });
        seek.addEventListener('input', () => {
          position = seek.valueAsNumber;
          controls.forEach(control => { control.seek.value = position; });
          videos.forEach(clip => {
            if (inView(clip) && !clip.readyState) clip.preload = 'metadata';
            align(clip, true);
          });
        });
        video.addEventListener('loadedmetadata', () => align(video));
        video.addEventListener('timeupdate', () => tick(video));
        video.addEventListener('play', () => {
          if (!wanted || !inView(video)) video.pause();
        });
        video.disablePictureInPicture = true;
      });

      return {
        refresh,
        stop() { wanted = false; refresh(); }
      };
    }

    const pairs = Array.from(section.querySelectorAll('.why-pair'), makePair);
    function update() {
      const target = document.fullscreenElement || expanded;
      section.querySelectorAll('.why-expand').forEach(button => {
        const name = matrix.contains(button) ? 'score matrix' : 'video';
        button.setAttribute('aria-label', target?.contains(button) ? 'Exit fullscreen' : 'Enlarge ' + name);
      });
      schedule();
      pairs.forEach(pair => pair.refresh());
    }

    // Keep the controls inside the enlarged card, including on mobile Safari.
    function fallback(target) {
      expanded?.classList.remove('why-expanded');
      expanded = target;
      expanded?.classList.add('why-expanded');
      update();
    }

    section.querySelectorAll('.why-expand').forEach(button => {
      const target = button.closest('.why-media, .why-matrix');
      button.addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (expanded) fallback(null);
        else if (target.requestFullscreen) Promise.resolve(target.requestFullscreen()).catch(() => fallback(target));
        else fallback(target);
      });
    });
    document.addEventListener('keydown', event => {
      if (expanded && event.key === 'Escape') fallback(null);
    });
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', () => {
      if (motion.matches) {
        cycling = false;
        schedule();
        pairs.forEach(pair => pair.stop());
      }
    });

    select(0);
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      update();
    }, { threshold: [0, 0.001] });
    observer.observe(matrix);
    section.querySelectorAll('video').forEach(video => observer.observe(video));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initWhy, { once: true });
  else initWhy();
})();
