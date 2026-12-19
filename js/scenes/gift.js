/* js/scenes/gift.js · scene 8 `gift`: tap to unwrap, then Play (or Start from the top).
   Last scene in the show, right after `curtain`. Matches the Midnight/Tungsten/
   Surprise/Tape theme with an inline SVG gift box, FX burst, and masking-tape controls. */
(function (BDAY) {
  'use strict';
  var C = null, stage = null, curtains = null, boxBtn = null, noteEl = null, playBtn = null, toEndBtn = null;
  var opened = false, opening = false, fxHandle = null, videoSession = null;
  var ytApiState = 'idle', ytApiWaiters = [], ytSeq = 0;

  function U() { return BDAY.util; }
  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  /* ---- gift SVG art (260 x 260, Midnight/Surprise/Tungsten/Tape palette) ---- */
  var GIFT_SVG =
    '<svg class="gift-svg" viewBox="0 0 260 260" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<filter id="gift-soft" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>' +
        '<radialGradient id="gift-aura-g" cx=".5" cy=".55" r=".52">' +
          '<stop offset="0" stop-color="#FFF1D6" stop-opacity=".85"/>' +
          '<stop offset=".38" stop-color="#FFB25B" stop-opacity=".42"/>' +
          '<stop offset="1" stop-color="#FFB25B" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="gift-rays-g" x1="0" y1="1" x2="0" y2="0">' +
          '<stop offset="0" stop-color="#FFF1D6" stop-opacity=".68"/>' +
          '<stop offset=".45" stop-color="#FFB25B" stop-opacity=".28"/>' +
          '<stop offset="1" stop-color="#FFB25B" stop-opacity="0"/>' +
        '</linearGradient>' +
        '<linearGradient id="gift-body-g" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#7D203C"/>' +
          '<stop offset=".22" stop-color="#B83357"/>' +
          '<stop offset=".52" stop-color="#E8577B"/>' +
          '<stop offset=".8" stop-color="#B83357"/>' +
          '<stop offset="1" stop-color="#6F1B34"/>' +
        '</linearGradient>' +
        '<linearGradient id="gift-body-v" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#0B0D1B" stop-opacity=".28"/>' +
          '<stop offset=".28" stop-color="#FFD9A6" stop-opacity=".14"/>' +
          '<stop offset="1" stop-color="#0B0D1B" stop-opacity=".34"/>' +
        '</linearGradient>' +
        '<linearGradient id="gift-lid-g" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#8C2645"/>' +
          '<stop offset=".22" stop-color="#D24268"/>' +
          '<stop offset=".52" stop-color="#FF789B"/>' +
          '<stop offset=".8" stop-color="#D24268"/>' +
          '<stop offset="1" stop-color="#7C1F3B"/>' +
        '</linearGradient>' +
        '<linearGradient id="gift-ribbon-g" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#C9A86A"/>' +
          '<stop offset=".3" stop-color="#FFF1D6"/>' +
          '<stop offset=".65" stop-color="#ECE1C4"/>' +
          '<stop offset="1" stop-color="#B99252"/>' +
        '</linearGradient>' +
        '<linearGradient id="gift-bow-g" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#FFF7E6"/>' +
          '<stop offset=".55" stop-color="#ECE1C4"/>' +
          '<stop offset="1" stop-color="#C9A05D"/>' +
        '</linearGradient>' +
        '<radialGradient id="gift-inside-g" cx=".5" cy=".35" r=".75">' +
          '<stop offset="0" stop-color="#FFF1D6"/>' +
          '<stop offset=".45" stop-color="#FFB25B"/>' +
          '<stop offset="1" stop-color="#6A1E38"/>' +
        '</radialGradient>' +
      '</defs>' +

      /* floor shadow */
      '<ellipse cx="130" cy="226" rx="84" ry="11" fill="#000" opacity=".62" filter="url(#gift-soft)"/>' +

      /* warm glow & light beams behind/above the open mouth */
      '<circle class="gift-aura" cx="130" cy="116" r="102" fill="url(#gift-aura-g)"/>' +
      '<polygon class="gift-rays" points="64,118 30,22 230,22 196,118" fill="url(#gift-rays-g)"/>' +

      /* main wrapped box group */
      '<g class="gift-wrap">' +
        /* open interior rim (revealed once lid lifts) */
        '<g class="gift-interior">' +
          '<ellipse cx="130" cy="116" rx="70" ry="11" fill="#59182E"/>' +
          '<ellipse cx="130" cy="117" rx="64" ry="8.5" fill="url(#gift-inside-g)"/>' +
        '</g>' +

        /* box body */
        '<rect x="60" y="116" width="140" height="104" rx="7" fill="url(#gift-body-g)"/>' +
        '<rect x="60" y="116" width="140" height="104" rx="7" fill="url(#gift-body-v)"/>' +
        '<path d="M62 117.5 H198" stroke="#FFD9A6" stroke-opacity=".35" stroke-width="1.6"/>' +

        /* vertical ribbon on box front */
        '<rect x="118" y="116" width="24" height="104" fill="url(#gift-ribbon-g)"/>' +
        '<path d="M118 116 V220 M142 116 V220" stroke="#7A5B30" stroke-opacity=".35" stroke-width="1"/>' +

        /* lid + bow (flies off on open) */
        '<g class="gift-lid">' +
          /* lid shadow on box */
          '<rect x="55" y="112" width="150" height="8" rx="3" fill="#0B0D1B" opacity=".32"/>' +
          /* lid base */
          '<rect x="52" y="88" width="156" height="30" rx="6" fill="url(#gift-lid-g)"/>' +
          '<path d="M56 90 H204" stroke="#FFF1D6" stroke-opacity=".45" stroke-width="1.5" stroke-linecap="round"/>' +
          /* lid ribbon */
          '<rect x="117" y="88" width="26" height="30" fill="url(#gift-ribbon-g)"/>' +
          '<path d="M52 101 H208" stroke="#FFF1D6" stroke-opacity=".22" stroke-width="1.2"/>' +
          /* ribbon tails */
          '<path d="M126 88 C114 96 100 108 92 122 L103 119 L106 127 C113 114 121 101 128 92 Z" fill="url(#gift-bow-g)"/>' +
          '<path d="M134 88 C146 96 160 108 168 122 L157 119 L154 127 C147 114 139 101 132 92 Z" fill="url(#gift-bow-g)"/>' +
          /* bow loops */
          '<path d="M128 84 C112 62 78 58 76 76 C74 90 104 92 126 87 Z" fill="url(#gift-bow-g)" stroke="#B99252" stroke-width="1"/>' +
          '<path d="M132 84 C148 62 182 58 184 76 C186 90 156 92 134 87 Z" fill="url(#gift-bow-g)" stroke="#B99252" stroke-width="1"/>' +
          '<path d="M122 83 C108 71 90 70 88 78" fill="none" stroke="#B99252" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/>' +
          '<path d="M138 83 C152 71 170 70 172 78" fill="none" stroke="#B99252" stroke-opacity=".45" stroke-width="1.4" stroke-linecap="round"/>' +
          /* center knot */
          '<rect x="121" y="76" width="18" height="15" rx="6" fill="#FFF1D6" stroke="#B99252" stroke-width="1"/>' +
        '</g>' +
      '</g>' +

      /* twinkling stars above the opened box */
      '<g class="gift-sparkles" fill="#FFF1D6">' +
        '<path class="gift-sparkle" style="--sd:0s" d="M130 48 L132.5 55.5 L140 58 L132.5 60.5 L130 68 L127.5 60.5 L120 58 L127.5 55.5 Z"/>' +
        '<path class="gift-sparkle" style="--sd:.55s" d="M96 66 L98 71.5 L103.5 73.5 L98 75.5 L96 81 L94 75.5 L88.5 73.5 L94 71.5 Z" fill="#FFB25B"/>' +
        '<path class="gift-sparkle" style="--sd:1.1s" d="M164 62 L166 67.5 L171.5 69.5 L166 71.5 L164 77 L162 71.5 L156.5 69.5 L162 67.5 Z" fill="#FFB25B"/>' +
        '<circle class="gift-sparkle" style="--sd:.3s" cx="113" cy="88" r="2.2"/>' +
        '<circle class="gift-sparkle" style="--sd:.9s" cx="149" cy="84" r="2"/>' +
      '</g>' +
    '</svg>';

  var PLAY_ICON =
    '<svg class="gift-play-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
      '<path d="M4 2.5 L13.5 8 L4 13.5 Z"/>' +
    '</svg>';

  function placeSpot() {
    if (!boxBtn || !boxBtn.getClientRects().length) return;
    var r = boxBtn.getBoundingClientRect();
    BDAY.room.place({
      spot: { x: r.left + r.width / 2, y: r.top + r.height * 0.48, r: '54vmin' },
      spill: { x: r.left + r.width / 2, y: r.top + r.height * 0.42, rx: '48vw', ry: '28vh' }
    });
  }

  function parseYouTubeId(raw) {
    var s = typeof raw === 'string' ? raw.trim() : '';
    if (!s) return '';
    try {
      var u = new URL(s, window.location.href);
      var host = (u.hostname || '').toLowerCase();
      var id = '';
      if (host === 'youtu.be') {
        id = (u.pathname || '').replace(/^\/+/, '').split('/')[0] || '';
      } else if (/(?:^|\.)youtube\.com$/.test(host) || /(?:^|\.)youtube-nocookie\.com$/.test(host)) {
        id = u.searchParams.get('v') || '';
        if (!id) {
          var m = (u.pathname || '').match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
          if (m) id = m[1];
        }
      }
      return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : '';
    } catch (e) {
      return '';
    }
  }

  function resolveGiftMedia() {
    var vid = BDAY.cfg.giftVideo;
    if (vid) {
      var vidYt = parseYouTubeId(vid);
      return vidYt ? { type: 'youtube', id: vidYt, href: vid } : { type: 'video', src: vid };
    }
    var href = BDAY.cfg.giftLink;
    if (href) {
      var linkYt = parseYouTubeId(href);
      return linkYt ? { type: 'youtube', id: linkYt, href: href } : { type: 'link', href: href };
    }
    return null;
  }

  function ensureYouTubeApi(cb) {
    if (window.YT && typeof window.YT.Player === 'function') {
      ytApiState = 'ready';
      if (cb) cb(true);
      return;
    }
    if (cb) ytApiWaiters.push(cb);
    if (ytApiState === 'error') {
      while (ytApiWaiters.length) ytApiWaiters.shift()(false);
      return;
    }
    if (ytApiState === 'loading') return;
    ytApiState = 'loading';
    var prevReady = window.onYouTubeIframeAPIReady;
    var flush = function (ok) {
      ytApiState = ok ? 'ready' : 'error';
      var q = ytApiWaiters.splice(0, ytApiWaiters.length);
      for (var i = 0; i < q.length; i++) q[i](ok);
    };
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prevReady === 'function') {
        try { prevReady(); } catch (e) { /* ignore */ }
      }
      flush(!!(window.YT && typeof window.YT.Player === 'function'));
    };
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = function () { flush(false); };
    (document.head || document.documentElement).appendChild(tag);
  }

  function buildPlayButton() {
    var media = resolveGiftMedia();
    var href = media && media.type === 'link' ? media.href : '';
    var b = href
      ? BDAY.ui.linkTape('gift.play', href, 'play-gift')
      : BDAY.ui.tape('gift.play', 'play-gift');
    b.className = 'tape gift-play';
    b.setAttribute('hidden', '');
    var labelText = b.textContent;
    b.textContent = '';
    var ic = document.createElement('span');
    ic.innerHTML = PLAY_ICON;
    b.appendChild(ic.firstChild);
    b.appendChild(document.createTextNode(labelText));
    return b;
  }

  function cleanupVideo() {
    var s = videoSession;
    if (!s) return;
    videoSession = null;
    if (s.playTm) clearTimeout(s.playTm);
    if (s.ytFallbackTm) clearTimeout(s.ytFallbackTm);
    if (s.volRaf) cancelAnimationFrame(s.volRaf);
    if (s.offFs) s.offFs();
    if (s.offEnded) s.offEnded();
    if (s.offMsg) s.offMsg();
    if (s.offOv) s.offOv();
    if (s.ytPlayer) {
      try { s.ytPlayer.destroy(); } catch (e) { /* ignore */ }
    }
    if (s.ytIframe) {
      try { s.ytIframe.removeAttribute('src'); } catch (e) { /* ignore */ }
    }
    if (s.video) {
      try { s.video.pause(); s.video.removeAttribute('src'); s.video.load(); } catch (e) { /* ignore */ }
    }
    if (s.ownFs) {
      try {
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
        else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (e) { /* ignore */ }
    }
  }

  function rampYouTubeVolume(s, durMs) {
    if (videoSession !== s || !s.ytPlayer || BDAY.env.volumeLocked || s.volStarted) return;
    s.volStarted = true;
    var t0 = performance.now(), dur = durMs;
    var step = function (now) {
      if (videoSession !== s || !s.ytPlayer) return;
      var k = dur > 0 ? Math.min(1, (now - t0) / dur) : 1;
      try {
        if (typeof s.ytPlayer.setVolume === 'function') s.ytPlayer.setVolume(Math.round(k * 100));
      } catch (e) { /* ignore */ }
      if (k < 1) s.volRaf = requestAnimationFrame(step);
      else s.volRaf = 0;
    };
    s.volRaf = requestAnimationFrame(step);
  }

  function openVideo(ctx) {
    var media = resolveGiftMedia();
    if (!media || media.type === 'link') return;
    cleanupVideo();
    if (BDAY.audio.state() === 'playing') BDAY.audio.hush(600);

    var alreadyFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    var s = videoSession = {
      video: null, ytPlayer: null, ytIframe: null, ytReady: false, revealed: false, volStarted: false,
      playTm: 0, ytFallbackTm: 0, volRaf: 0, offFs: null, offEnded: null, offMsg: null, offOv: null,
      enteredFs: false, ownFs: !alreadyFs, goEnding: false
    };
    var rd = !!(ctx && ctx.reduced);
    var sc = BDAY.clock ? BDAY.clock.scale : 1;

    BDAY.ui.overlay.open('gift-video', {
      returnTo: playBtn,
      build: function (ov) {
        ov.classList.add('overlay--video');
        var el = U().el;
        var closeBtn = BDAY.ui.ghost('gift.closeVideo', 'close-gift-video', { hidden: false });
        closeBtn.className = 'ghost gift-cinema__close';

        var mediaNode, video = null, ytSlot = null, ytHost = null;
        if (media.type === 'youtube') {
          ytSlot = el('div', { class: 'gift-cinema__yt-slot', id: 'gift-yt-' + (++ytSeq) });
          ytHost = el('div', { class: 'gift-cinema__video gift-cinema__yt' }, ytSlot);
          mediaNode = ytHost;
        } else {
          video = el('video', {
            class: 'gift-cinema__video',
            src: media.src,
            playsinline: true,
            'webkit-playsinline': true,
            controls: true,
            preload: 'auto',
            'aria-label': BDAY.t('gift.play') || 'Play'
          });
          mediaNode = video;
          s.video = video;
        }

        var frame = el('div', { class: 'gift-cinema__frame' }, mediaNode, closeBtn);
        var cinema = el('div', { class: 'gift-cinema' }, frame);
        ov.appendChild(cinema);

        /* unlock <video> inside the tap gesture so delayed play() succeeds on mobile */
        if (video) {
          try {
            video.muted = true;
            var up = video.play();
            video.pause();
            video.currentTime = 0;
            video.muted = false;
            if (up && up.catch) up.catch(function () {});
          } catch (e) { /* ignore */ }
        }

        /* enter native fullscreen only if the site isn't already fullscreen */
        if (s.ownFs) {
          try {
            if (ov.requestFullscreen) ov.requestFullscreen().catch(function () {});
            else if (ov.webkitRequestFullscreen) ov.webkitRequestFullscreen();
          } catch (e) { /* ignore */ }
        }

        requestAnimationFrame(function () {
          if (videoSession !== s) return;
          cinema.classList.add('is-entered');
        });

        var onFs = function () {
          if (!s.ownFs) return;
          var active = !!(document.fullscreenElement || document.webkitFullscreenElement);
          if (active) s.enteredFs = true;
          else if (s.enteredFs && BDAY.ui.overlay.current() === 'gift-video') BDAY.ui.overlay.close();
        };
        document.addEventListener('fullscreenchange', onFs);
        document.addEventListener('webkitfullscreenchange', onFs);
        s.offFs = function () {
          document.removeEventListener('fullscreenchange', onFs);
          document.removeEventListener('webkitfullscreenchange', onFs);
        };

        var onEnded = function () {
          if (videoSession !== s || s.goEnding) return;
          s.goEnding = true;
          BDAY.ui.overlay.close();
        };

        if (video) {
          video.addEventListener('ended', onEnded);
          s.offEnded = function () { video.removeEventListener('ended', onEnded); };
        }

        s.offOv = BDAY.on('overlay', function (d) {
          if (!d || d.name !== 'gift-video') {
            var shouldAdvance = s.goEnding;
            cleanupVideo();
            if (shouldAdvance && ctx.isCurrent()) {
              ctx.after(120, function () {
                if (ctx.isCurrent()) ctx.next({ trigger: 'gift-video-ended' });
              });
            }
          }
        });

        var rampDur = Math.round((rd ? 200 : 1000) * sc);
        var waitMs = Math.round((rd ? 180 : 520) * sc);

        if (media.type === 'youtube') {
          var originOk = /^https?:$/i.test(window.location.protocol) && window.location.origin && window.location.origin !== 'null';
          var ytMountDone = false;
          var showYtFallbackLink = function () {
            if (videoSession !== s || !ytHost) return;
            if (ytHost.querySelector('.gift-cinema__fallback')) return;
            var link = el('a', {
              class: 'tape gift-cinema__fallback-link',
              href: media.href || ('https://www.youtube.com/watch?v=' + media.id),
              target: '_blank',
              rel: 'noopener noreferrer'
            }, BDAY.t('gift.play') || 'Play on YouTube');
            ytHost.appendChild(el('div', { class: 'gift-cinema__fallback' }, link));
          };

          var mountRawIframe = function () {
            if (videoSession !== s || ytMountDone) return;
            ytMountDone = true;
            var qp = [
              'enablejsapi=1',
              'autoplay=1',
              'playsinline=1',
              'rel=0',
              'modestbranding=1',
              'iv_load_policy=3',
              'fs=1',
              'controls=1'
            ];
            if (originOk) qp.push('origin=' + encodeURIComponent(window.location.origin));
            var ifr = el('iframe', {
              class: 'gift-cinema__yt-iframe',
              src: 'https://www.youtube.com/embed/' + encodeURIComponent(media.id) + '?' + qp.join('&'),
              title: BDAY.t('gift.play') || 'Gift video',
              allow: 'autoplay; fullscreen; encrypted-media; gyroscope; picture-in-picture; web-share',
              referrerpolicy: 'strict-origin-when-cross-origin',
              allowfullscreen: true
            });
            s.ytIframe = ifr;
            ytSlot.textContent = '';
            ytSlot.appendChild(ifr);

            var onMsg = function (ev) {
              if (videoSession !== s) return;
              if (!ev || !ev.origin || !/^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com$/i.test(ev.origin)) return;
              var data = ev.data;
              if (typeof data === 'string') {
                try { data = JSON.parse(data); } catch (e) { return; }
              }
              if (!data || typeof data !== 'object') return;
              if ((data.event === 'onStateChange' && data.info === 0) ||
                  (data.event === 'infoDelivery' && data.info && data.info.playerState === 0)) {
                onEnded();
              }
            };
            window.addEventListener('message', onMsg);
            s.offMsg = function () { window.removeEventListener('message', onMsg); };
            ifr.addEventListener('load', function () {
              try {
                if (ifr.contentWindow) {
                  ifr.contentWindow.postMessage(JSON.stringify({ event: 'listening' }), '*');
                }
              } catch (e) { /* ignore */ }
            });
          };

          var mountYtApiPlayer = function () {
            if (videoSession !== s || ytMountDone) return;
            ytMountDone = true;
            if (s.ytFallbackTm) { clearTimeout(s.ytFallbackTm); s.ytFallbackTm = 0; }
            var pVars = {
              autoplay: 1,
              playsinline: 1,
              controls: 1,
              rel: 0,
              modestbranding: 1,
              iv_load_policy: 3,
              fs: 1,
              enablejsapi: 1
            };
            if (originOk) pVars.origin = window.location.origin;
            try {
              s.ytPlayer = new window.YT.Player(ytSlot.id, {
                width: '100%',
                height: '100%',
                videoId: media.id,
                playerVars: pVars,
                events: {
                  onReady: function (ev) {
                    if (videoSession !== s) return;
                    s.ytReady = true;
                    try {
                      var ifr = typeof ev.target.getIframe === 'function' ? ev.target.getIframe() : null;
                      if (ifr) {
                        ifr.classList.add('gift-cinema__yt-iframe');
                        ifr.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; gyroscope; picture-in-picture; web-share');
                        ifr.setAttribute('allowfullscreen', '');
                        s.ytIframe = ifr;
                      }
                    } catch (e) { /* ignore */ }
                    if (!BDAY.env.volumeLocked) {
                      try { ev.target.setVolume(0); } catch (e) { /* ignore */ }
                    }
                    try { ev.target.playVideo(); } catch (e) { /* ignore */ }
                    if (s.revealed) rampYouTubeVolume(s, rampDur);
                  },
                  onStateChange: function (ev) {
                    if (videoSession !== s) return;
                    if (ev && ev.data === 0) onEnded();
                  },
                  onError: function () {
                    showYtFallbackLink();
                  }
                }
              });
            } catch (e) {
              ytMountDone = false;
              mountRawIframe();
            }
          };

          ensureYouTubeApi(function (ok) {
            if (videoSession !== s || ytMountDone) return;
            if (ok) mountYtApiPlayer();
            else mountRawIframe();
          });
          if (!ytMountDone) {
            s.ytFallbackTm = setTimeout(function () {
              s.ytFallbackTm = 0;
              if (videoSession === s && !ytMountDone) mountRawIframe();
            }, 2800);
          }

          s.playTm = setTimeout(function () {
            s.playTm = 0;
            if (videoSession !== s) return;
            s.revealed = true;
            cinema.classList.add('is-playing');
            if (s.ytReady && s.ytPlayer) {
              try {
                if (typeof s.ytPlayer.getPlayerState === 'function' && s.ytPlayer.getPlayerState() !== 1) {
                  s.ytPlayer.playVideo();
                }
              } catch (e) { /* ignore */ }
              rampYouTubeVolume(s, rampDur);
            }
          }, waitMs);
          return;
        }

        /* after fullscreen settles, slowly fade in and start the local video */
        s.playTm = setTimeout(function () {
          s.playTm = 0;
          if (videoSession !== s) return;
          s.revealed = true;
          cinema.classList.add('is-playing');
          try { video.currentTime = 0; } catch (e) { /* ignore */ }
          if (!BDAY.env.volumeLocked) {
            try { video.volume = 0; } catch (e) { /* ignore */ }
          }
          var startRamp = function () {
            if (videoSession !== s || BDAY.env.volumeLocked) return;
            var t0 = performance.now();
            var step = function (now) {
              if (videoSession !== s) return;
              var k = rampDur > 0 ? Math.min(1, (now - t0) / rampDur) : 1;
              try { video.volume = k; } catch (e) { /* ignore */ }
              if (k < 1) s.volRaf = requestAnimationFrame(step);
              else s.volRaf = 0;
            };
            s.volRaf = requestAnimationFrame(step);
          };
          var p;
          try { p = video.play(); } catch (e) { p = null; }
          if (p && typeof p.then === 'function') {
            p.then(startRamp, function () {
              if (videoSession !== s) return;
              try {
                video.muted = true;
                var mp = video.play();
                if (mp && mp.catch) mp.catch(function () {});
              } catch (e2) { /* controls stay visible */ }
            });
          } else {
            startRamp();
          }
        }, waitMs);
      }
    });
  }

  function burst() {
    if (!boxBtn || !boxBtn.getClientRects().length) return;
    var r = boxBtn.getBoundingClientRect();
    var ox = r.left + r.width / 2, oy = r.top + r.height * 0.45;
    BDAY.fx.sparks({ x: ox, y: oy, count: 28, power: 1.05 });
    fxHandle = BDAY.fx.confetti({ origin: { x: ox, y: oy }, count: 60, power: 0.72, seed: 29 });
  }

  function openGift(ctx) {
    if (opened || opening || !ctx.isCurrent()) return;
    opening = true;
    ctx.phase('opening');
    boxBtn.setAttribute('aria-disabled', 'true');
    boxBtn.classList.add('is-opening');

    BDAY.sfx.play('pop');
    U().vibrate([12, 30, 18]);
    burst();
    BDAY.room.set({ moon: 0.14, warm: 0.24, festoon: 0.38, candle: 0, spill: 0.36, spot: 1 }, { ms: ctx.reduced ? 200 : 750 });

    ctx.after(ctx.reduced ? 100 : 250, function () {
      if (!ctx.isCurrent()) return;
      playBtn.removeAttribute('hidden');
      playBtn.classList.add('is-popped');
    });

    var waitMs = ctx.reduced ? 180 : 680;
    ctx.after(waitMs, function () {
      if (!ctx.isCurrent()) return;
      opening = false;
      opened = true;
      ctx.phase('opened');
      boxBtn.classList.remove('is-opening');
      boxBtn.classList.add('is-opened');

      if (BDAY.ui.text(noteEl, 'gift.openedNote', null, { say: true })) BDAY.ui.show(noteEl);
      try { playBtn.focus({ preventScroll: true }); } catch (e) { try { playBtn.focus(); } catch (e2) { /* ignore */ } }
      BDAY.ui.show(toEndBtn);
    });
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;

    stage = el('div', { class: 'gift-stage' });
    boxBtn = el('button', {
      type: 'button',
      class: 'gift-box',
      'data-action': 'open-gift',
      'aria-label': BDAY.t('gift.openAria') || BDAY.t('gift.open') || 'Open your gift'
    });
    boxBtn.innerHTML = GIFT_SVG;
    playBtn = buildPlayButton();
    var hero = el('div', { class: 'gift-hero' }, boxBtn, playBtn);
    stage.appendChild(hero);
    curtains = el('div', { class: 'gift-curtains', 'aria-hidden': 'true' },
      el('div', { class: 'gift-curtain gift-curtain--left' }),
      el('div', { class: 'gift-curtain gift-curtain--right' })
    );
    root.appendChild(stage);
    root.appendChild(curtains);

    noteEl = el('p', { class: 'note', hidden: true });
    toEndBtn = ui.tape('gift.toEnding', 'finish-show', { variant: 'gaffer' });

    var acts = el('div', { class: 'gift-acts' },
      el('div', { class: 'dock__row' }, toEndBtn)
    );
    ctx.dock.appendChild(noteEl);
    ctx.dock.appendChild(acts);

    ctx.action('open-gift', function () { openGift(ctx); });
    ctx.action('play-gift', function () {
      var media = resolveGiftMedia();
      if (media && (media.type === 'youtube' || media.type === 'video')) {
        openVideo(ctx);
        return;
      }
      if (!media) {
        if (BDAY.ui.text(noteEl, 'gift.playMissing', null, { say: true })) BDAY.ui.show(noteEl);
      }
    });
    BDAY.ui.onAction('close-gift-video', function () { BDAY.ui.overlay.close(); });
    ctx.action('finish-show', function () { ctx.next(); });
  }

  function enter(ctx) {
    opened = false;
    opening = false;
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '';
    ctx.dock.style.opacity = '';

    boxBtn.classList.remove('is-opening', 'is-opened');
    boxBtn.removeAttribute('aria-disabled');
    playBtn.classList.remove('is-popped');

    /* start with curtains closed across the stage before unveiling */
    curtains.classList.remove('is-open');
    void curtains.offsetWidth;

    [noteEl, playBtn, toEndBtn].forEach(function (b) { if (b) b.setAttribute('hidden', ''); });

    placeSpot();
    BDAY.room.cue('spot', { ms: ctx.reduced ? 200 : 900 });
    if (BDAY.audio.state() === 'playing') BDAY.audio.duck(0.6, 800);
    BDAY.ui.chrome.mode('on');
    ctx.phase('closed');

    var media = resolveGiftMedia();
    if (media && media.type === 'youtube') ensureYouTubeApi();

    ctx.at(ctx.reduced ? 120 : 320, function () {
      curtains.classList.add('is-open');
      BDAY.sfx.play('flip', { gain: 0.45 });
    });

    ctx.at(ctx.reduced ? 280 : 950, function () {
      placeSpot();
      if (BDAY.ui.text(noteEl, 'gift.closedNote', null, { say: true })) BDAY.ui.show(noteEl);
      if (boxBtn) { try { boxBtn.focus({ preventScroll: true }); } catch (e) { try { boxBtn.focus(); } catch (e2) { /* ignore */ } } }
    });
  }

  function exit(ctx) {
    cleanupVideo();
    if (fxHandle) { fxHandle.stop(300); fxHandle = null; }
    var o = { ms: ctx.reduced ? 200 : 300, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return Promise.all([
      U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o),
      U().animate(ctx.dock, [{ opacity: 1 }, { opacity: 0 }], o)
    ]);
  }

  function reset(ctx) {
    cleanupVideo();
    opened = false;
    opening = false;
    if (fxHandle) { fxHandle.stop(0); fxHandle = null; }
    still(stage);
    still(ctx.dock);
    if (stage) stage.style.opacity = '';
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    if (boxBtn) {
      boxBtn.classList.remove('is-opening', 'is-opened');
      boxBtn.removeAttribute('aria-disabled');
    }
    if (playBtn) playBtn.classList.remove('is-popped');
    if (curtains) curtains.classList.remove('is-open');
    [noteEl, playBtn, toEndBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('gift', {
    phases: ['closed', 'opening', 'opened'],
    entry: { action: 'to-gift', label: 'sleigh.toGift', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset,
    resize: placeSpot
  });
})(window.BDAY = window.BDAY || {});
