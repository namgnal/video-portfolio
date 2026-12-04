'use strict';
// Keep only one audible process clip playing at a time.
const reviewVideos = Array.from(document.querySelectorAll('.review-page video'));
reviewVideos.forEach(video => video.addEventListener('play', () => {
  reviewVideos.forEach(other => { if (other !== video) other.pause(); });
}));
function revealReviewEvidence() {
  const element = document.getElementById(location.hash.slice(1));
  if (element instanceof HTMLDetailsElement) element.open = true;
}
window.addEventListener('hashchange', revealReviewEvidence);
revealReviewEvidence();
