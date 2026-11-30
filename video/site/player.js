const video = document.querySelector('#demo');
const status = document.querySelector('#player-status');
const chapters = [...document.querySelectorAll('[data-seek]')];

for (const button of chapters) {
  button.addEventListener('click', async () => {
    const seconds = Number(button.dataset.seek);
    try {
      if (video.readyState < 1) {
        await new Promise((resolve, reject) => {
          video.addEventListener('loadedmetadata', resolve, { once: true });
          video.addEventListener('error', reject, { once: true });
          video.load();
        });
      }
      video.currentTime = seconds;
      await video.play();
      document.querySelector('#film').scrollIntoView({ block: 'start', behavior: 'instant' });
      video.focus({ preventScroll: true });
      status.textContent = `Memutar bab ${button.querySelector('.chapter-label').firstChild.textContent}.`;
    } catch {
      status.textContent = 'Pemutaran belum dimulai. Tekan tombol putar atau unduh MP4.';
      video.focus();
    }
  });
}

video.addEventListener('timeupdate', () => {
  const current = chapters.findLast((button) => video.currentTime >= Number(button.dataset.seek));
  for (const button of chapters) {
    if (button === current && video.currentTime < 52) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
});
video.addEventListener('error', () => {
  status.textContent = 'Video tidak dapat dimuat. Gunakan tautan Unduh MP4 untuk membuka berkas langsung.';
});
