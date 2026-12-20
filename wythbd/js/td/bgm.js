/** Per-level background music. Levels without a track stay silent. */

export const BGM_MUTE_KEY = 'xingzhu-wythbd-bgm-muted';

/** Keyed by campaign level number (1..5). Add a track here to give a level music. */
export const LEVEL_BGM = {
  1: {
    type: 'audio',
    src: './audio/level1-childhood.mp3',
    title: 'Scenes from Childhood (Music Box)',
    short: '♪ 童年情景',
    credit: 'Gregor Quendel (CC-BY 4.0)',
  },
  2: {
    type: 'youtube',
    videoId: 'zxgYFKERwl0',
    fallbackVideoId: 'frSrRzEJoE4',
    title: 'ドラえもんのうた',
    short: '♪ 哆啦A梦',
  },
  3: {
    type: 'youtube',
    videoId: 'pMHCp0sg7gg',
    fallbackVideoId: 'RNsyie-_vtw',
    title: "Hedwig's Theme",
    short: '♪ 霍格沃茨',
  },
  4: {
    type: 'youtube',
    videoId: 'qRwuzHcR-wE',
    fallbackVideoId: 'pi3XR70ysko',
    title: 'New Boy — 朴树',
    short: '♪ New Boy',
  },
  5: {
    type: 'youtube',
    videoId: '1CC4ucdhM5c',
    fallbackVideoId: 'ovokkZZzkaw',
    title: 'GTA 6 Theme',
    short: '♪ GTA 6',
  },
};

/** Plays only on the screen after all five birthdays are cleared. */
export const VICTORY_BGM = {
  type: 'youtube',
  videoId: 'eJbAvGXVYwM',
  fallbackVideoId: 'eqpZMW2riJc',
  title: '生日快乐歌',
  short: '♪ 生日快乐',
  label: '♪ 生日快乐',
};

export function trackCredit(track) {
  if (!track) return '';
  if (track.title && track.credit) return track.title + ' — ' + track.credit;
  return track.title || track.credit || '';
}

function readMuted(storage) {
  try {
    return storage?.getItem(BGM_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Playback decisions only. `audio` and `youtube` are tiny players:
 * play(idOrSrc), pause(), stop(). Tests pass fakes; the page passes DOM players.
 */
export function createBgm({
  tracks = LEVEL_BGM,
  victory = VICTORY_BGM,
  storage = null,
  audio = null,
  youtube = null,
} = {}) {
  let muted = readMuted(storage);
  let unlocked = false;
  let hidden = false;
  let track = null;
  let videoId = null;
  let usedFallback = false;
  let failed = false;

  function shouldPlay() {
    return unlocked && !muted && !hidden && !!track && !failed;
  }

  function apply() {
    if (!track) {
      audio?.stop();
      youtube?.stop();
      return;
    }
    if (!shouldPlay()) {
      audio?.pause();
      youtube?.pause();
      return;
    }
    if (track.type === 'audio') {
      youtube?.stop();
      audio?.play(track.src);
      return;
    }
    if (track.type === 'youtube') {
      audio?.stop();
      youtube?.play(videoId);
    }
  }

  return {
    get muted() {
      return muted;
    },
    get unlocked() {
      return unlocked;
    },
    get track() {
      return track;
    },
    get videoId() {
      return videoId;
    },
    /** Start this campaign level. `0` stops both players. `'victory'` is the finale song. */
    setLevel(levelNumber) {
      const next = levelNumber === 'victory' ? victory : (tracks[levelNumber] ?? null);
      const same = next && track && next.type === track.type && (
        (next.type === 'audio' && next.src === track.src)
        || (next.type === 'youtube' && next.videoId === track.videoId)
      );
      if (!same) {
        track = next;
        usedFallback = false;
        videoId = next?.type === 'youtube' ? next.videoId : null;
      }
      failed = false;
      apply();
    },
    /** Stop the level track and play the birthday song. */
    playVictory() {
      this.setLevel('victory');
    },
    /** Call from a tap or click. iOS will not start sound before this. */
    unlock() {
      unlocked = true;
      apply();
    },
    setMuted(value) {
      muted = !!value;
      try {
        storage?.setItem(BGM_MUTE_KEY, muted ? '1' : '0');
      } catch {
        /* private mode */
      }
      apply();
      return !muted;
    },
    toggleMute() {
      return this.setMuted(!muted);
    },
    setHidden(value) {
      hidden = !!value;
      apply();
    },
    /** YouTube `onError`. Switches to fallbackVideoId once, then gives up. */
    onYouTubeError() {
      if (track?.type !== 'youtube') return;
      if (usedFallback || !track.fallbackVideoId || videoId === track.fallbackVideoId) {
        failed = true;
        youtube?.stop();
        return;
      }
      usedFallback = true;
      videoId = track.fallbackVideoId;
      if (shouldPlay()) youtube?.play(videoId);
      else youtube?.stop();
    },
    /** Backup loop if the player's own loop does not fire. */
    onEnded() {
      if (shouldPlay() && track?.type === 'youtube') youtube?.play(videoId);
    },
  };
}

/** Local looping file. `play` is synchronous so a tap can start it. */
export function createHtmlAudio() {
  const el = document.createElement('audio');
  el.loop = true;
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  el.volume = 0.7;
  return {
    play(src) {
      if (el.getAttribute('src') !== src) el.src = src;
      const pending = el.play();
      if (pending && typeof pending.catch === 'function') pending.catch(() => {});
    },
    pause() {
      el.pause();
    },
    stop() {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        /* not loaded yet */
      }
    },
  };
}

let youtubeApi = null;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApi) return youtubeApi;
  youtubeApi = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previous === 'function') previous();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('youtube'));
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      youtubeApi = null;
      reject(new Error('youtube'));
    };
    document.head.appendChild(script);
  });
  return youtubeApi;
}

/**
 * Official IFrame player. The host stays in the DOM at 1px: iOS will not
 * play an iframe with display:none. The API script loads on first use.
 */
export function createYouTubePlayer({ onError, onEnded } = {}) {
  let player = null;
  let ready = false;
  let currentId = null;
  let generation = 0;
  let autostart = false;

  function host() {
    let el = document.getElementById('yt-bgm');
    if (!el) {
      el = document.createElement('div');
      el.id = 'yt-bgm';
      el.className = 'yt-bgm';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }

  function playNow() {
    try {
      player.playVideo();
    } catch {
      /* player went away */
    }
  }

  function open(videoId) {
    const token = ++generation;
    return loadYouTubeApi().then((YT) => new Promise((resolve) => {
      if (token !== generation) {
        resolve();
        return;
      }
      if (player && ready && currentId === videoId) {
        playNow();
        resolve();
        return;
      }
      if (player) {
        try {
          player.destroy();
        } catch {
          /* already gone */
        }
        player = null;
        ready = false;
      }
      const slot = document.createElement('div');
      host().replaceChildren(slot);
      player = new YT.Player(slot, {
        width: 1,
        height: 1,
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          loop: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          playlist: videoId,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (token !== generation) return;
            ready = true;
            currentId = videoId;
            if (autostart) playNow();
            resolve();
          },
          onError: () => {
            if (token !== generation) return;
            onError?.();
          },
          onStateChange: (event) => {
            if (token !== generation) return;
            if (event.data === YT.PlayerState.ENDED) onEnded?.();
          },
        },
      });
    })).catch(() => {});
  }

  return {
    /**
     * Same-video playback is synchronous, so a tap can call playVideo().
     * A different id rebuilds the player, including `playlist`, so ENDED
     * loops that id and not whichever video created the first iframe.
     */
    play(videoId) {
      autostart = true;
      if (player && ready && currentId === videoId) {
        playNow();
        return;
      }
      open(videoId);
    },
    pause() {
      autostart = false;
      try {
        player?.pauseVideo();
      } catch {
        /* not ready */
      }
    },
    stop() {
      autostart = false;
      generation += 1;
      try {
        player?.stopVideo();
      } catch {
        /* not ready */
      }
    },
  };
}
