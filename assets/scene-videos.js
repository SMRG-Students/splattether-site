const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.scene-demo').forEach(section => {
  const picker = section.querySelector('select');
  const camera = section.querySelector('.scene-video');
  const trajectory = section.querySelector('.trajectory-video');
  const comingSoon = section.querySelector('.trajectory-coming-soon');
  const errorMessage = section.querySelector('.scene-error');
  const privacyNote = section.querySelector('.scene-note');
  let autoplayPending = false;
  let autoplayTimer;

  // Trajectory frames were rendered from every second camera frame.
  const syncTrajectory = () => {
    const position = camera.currentTime / 2;
    if (!trajectory.hidden && trajectory.readyState && trajectory.currentTime !== position) {
      trajectory.currentTime = position;
    }
  };

  const cancelAutoplay = () => {
    clearTimeout(autoplayTimer);
    autoplayTimer = undefined;
    autoplayPending = false;
  };

  const canPlay = video => !video.seeking && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;
  const readyForAutoplay = () => canPlay(camera) && (trajectory.hidden || trajectory.error || canPlay(trajectory));

  const startAutoplayCountdown = () => {
    if (!autoplayPending || autoplayTimer !== undefined || !readyForAutoplay()) return;
    autoplayTimer = setTimeout(() => {
      autoplayTimer = undefined;
      if (!readyForAutoplay()) return;
      autoplayPending = false;
      if (reduceMotion.matches) return;
      camera.play().catch(error => {
        if (error.name !== 'AbortError') console.warn('Camera autoplay failed:', error);
      });
    }, 1000);
  };

  const scheduleAutoplay = () => {
    cancelAutoplay();
    if (reduceMotion.matches) return;

    camera.pause();
    camera.preload = 'auto';
    if (!trajectory.hidden) trajectory.preload = 'auto';
    if (camera.currentTime !== 0) camera.currentTime = 0;
    syncTrajectory();
    autoplayPending = true;
    startAutoplayCountdown();
  };

  new IntersectionObserver(entries => {
    if (entries.at(-1).isIntersecting) {
      scheduleAutoplay();
    } else {
      cancelAutoplay();
    }
  }).observe(section.querySelector('.scene-player'));

  const playTrajectory = () => {
    if (trajectory.hidden || !trajectory.readyState) return;
    syncTrajectory();
    trajectory.playbackRate = camera.playbackRate / 2;
    trajectory.play().catch(error => console.warn('Trajectory playback was blocked:', error));
  };

  picker.addEventListener('change', () => {
    const option = picker.selectedOptions[0];
    camera.pause();
    trajectory.pause();
    errorMessage.hidden = true;
    camera.src = picker.value;
    camera.poster = picker.value.replace(/\.mp4$/, '.webp');
    camera.setAttribute('aria-label', `${section.querySelector('h3').textContent} camera: ${option.textContent}`);
    camera.querySelector('a').href = picker.value;
    if (privacyNote) privacyNote.hidden = !picker.value.includes('/parking');

    if (option.dataset.trajectory) {
      trajectory.hidden = false;
      comingSoon.hidden = true;
      trajectory.src = option.dataset.trajectory;
      trajectory.setAttribute('aria-label', `${section.querySelector('h3').textContent} trajectories: ${option.textContent}`);
      trajectory.querySelector('a').href = option.dataset.trajectory;
    } else {
      trajectory.hidden = true;
      comingSoon.hidden = false;
      trajectory.removeAttribute('src');
    }

    camera.load();
    trajectory.load();
    scheduleAutoplay();
  });

  camera.addEventListener('play', () => {
    cancelAutoplay();
    playTrajectory();
  });
  camera.addEventListener('pause', () => trajectory.pause());
  camera.addEventListener('seeking', () => {
    if (camera.currentTime !== 0) cancelAutoplay();
    syncTrajectory();
  });
  for (const video of [camera, trajectory]) {
    video.addEventListener('canplay', startAutoplayCountdown);
    video.addEventListener('seeked', startAutoplayCountdown);
  }
  camera.addEventListener('ratechange', () => {
    trajectory.playbackRate = camera.playbackRate / 2;
  });
  camera.addEventListener('timeupdate', () => {
    if (!trajectory.hidden && Math.abs(trajectory.currentTime - camera.currentTime / 2) > 0.25) {
      syncTrajectory();
    }
  });
  trajectory.addEventListener('loadedmetadata', () => {
    syncTrajectory();
    if (!camera.paused) playTrajectory();
  });

  const showError = () => {
    errorMessage.hidden = false;
  };

  camera.addEventListener('error', () => {
    cancelAutoplay();
    showError();
  });
  trajectory.addEventListener('error', () => {
    showError();
    startAutoplayCountdown();
  });
  camera.addEventListener('loadeddata', () => {
    errorMessage.hidden = true;
  });
});
