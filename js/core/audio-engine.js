/**
 * Mesin audio bersama Al-Kalam.
 * Satu Audio, satu timer, token untuk mencegah loop ganda.
 * Dipakai oleh Repeat, Metode 20×, dan pembaca mushaf.
 */
(function () {
  function create(opts = {}) {
    const o = Object.assign({ url: '', fromMs: 0, toMs: 0, repeat: 0, gapMs: 350 }, opts);
    const a = new Audio();
    a.preload = 'auto';
    let timer = null;
    let token = 0;
    let loops = 0;
    let playing = false;

    function emit(name, arg) { try { o[name] && o[name](arg); } catch (e) { console.warn(e); } }
    function clear() { if (timer) { clearInterval(timer); timer = null; } }
    function atStart() { return Math.max(0, Number(o.fromMs) / 1000 + 0.01); }
    function atEnd(ms) { return Number(ms) >= Number(o.toMs) - 60; }

    function load() {
      return new Promise((resolve) => {
        if (a.src !== o.url) { a.src = o.url; a.load(); }
        if (a.readyState >= 3) return resolve();
        const done = () => resolve();
        a.addEventListener('canplay', done, { once: true });
        setTimeout(done, 8000);
      });
    }

    function seek(ms) {
      return new Promise((resolve) => {
        const target = Math.max(0, Number(ms) / 1000 + 0.01);
        try { a.currentTime = target; } catch { /* abaikan */ }
        const done = () => resolve();
        a.addEventListener('seeked', done, { once: true });
        setTimeout(done, 1200);
      });
    }

    async function play() {
      stop();
      const my = ++token;
      await load();
      await seek(o.fromMs);
      if (my !== token) return;
      try { await a.play(); } catch { emit('onBlocked'); return; }
      playing = true;
      loops = 1;
      emit('onStart', { loops });
      timer = setInterval(() => {
        if (my !== token || !playing) return;
        const ms = a.currentTime * 1000;
        emit('onTick', ms);
        if (atEnd(ms)) finishLoop(my, ms);
      }, 250);
    }

    function finishLoop(my, ms) {
      a.pause();
      clear();
      emit('onTick', ms);
      const infinite = !Number(o.repeat);
      if (!infinite && loops >= Number(o.repeat)) {
        playing = false;
        emit('onEnd', { loops });
        return;
      }
      emit('onLoop', { loops });
      setTimeout(async () => {
        if (my !== token || !playing) return;
        await seek(o.fromMs);
        if (my !== token) return;
        try { await a.play(); } catch { return; }
        loops += 1;
        emit('onStart', { loops });
        timer = setInterval(() => {
          if (my !== token || !playing) return;
          const t = a.currentTime * 1000;
          emit('onTick', t);
          if (atEnd(t)) finishLoop(my, t);
        }, 250);
      }, Number(o.gapMs) || 0);
    }

    function stop() {
      token += 1;
      playing = false;
      clear();
      try { a.pause(); } catch { /* abaikan */ }
    }

    function destroy() { stop(); try { a.src = ''; } catch { /* abaikan */ } }

    return {
      play, stop, destroy, seek,
      pause() { playing = false; clear(); try { a.pause(); } catch { /* abaikan */ } },
      audio: () => a,
      isPlaying: () => playing,
      loops: () => loops,
    };
  }
  window.AlKalamAudioEngine = { create };
})();
