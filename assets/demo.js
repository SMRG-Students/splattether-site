const demo = document.querySelector('#video video');
let autoplayTimer;

function playAfterPause() {
  autoplayTimer = setTimeout(() => {
    demo.play().catch(error => console.warn('Demo autoplay was blocked:', error));
  }, 3000);
}

demo.addEventListener('play', () => clearTimeout(autoplayTimer));
demo.addEventListener('ended', () => {
  demo.currentTime = 0;
  playAfterPause();
});
playAfterPause();
