---
layout: layout.njk
title: Home
pageStyles: /css/home.css
---

# Darpan Choudhary
<video id="cat-banner" width="360" height="250" style="display: block; width: 100%; height: 250px; object-fit: fill;" poster="/images/cat-banner-hq-poster.webp" data-src="/images/cat-banner-hq.mp4" preload="none" autoplay muted loop playsinline role="img" aria-label="Cat banner"></video>

<section class="meowl-pet" aria-label="Pet Meowl">
  <div class="meowl-pet__stage">
    <img
      id="meowl-image"
      class="meowl-pet__image"
      src="/images/meowl-rest.webp"
      data-rest-src="/images/meowl-rest.webp"
      data-petting-src="/images/meowl-petting.webp"
      width="88"
      height="88"
      alt="Meowl perched on a branch"
      decoding="async"
      draggable="false"
    />
    <button id="meowl-pet-button" class="meowl-pet__button" type="button" aria-describedby="meowl-pet-status">
      Hold to pet
    </button>
    <span id="meowl-pet-status" class="meowl-pet__status" aria-live="polite">Meowl is waiting for pets.</span>
  </div>
  <div class="meowl-pet__cats" role="img" aria-label="Four kittens with different expressions">
    <span></span>
    <span></span>
    <span></span>
    <span></span>
  </div>
</section>

<script>
(() => {
  const banner = document.getElementById("cat-banner");
  const useAnimatedImage = () => {
    if (!banner.isConnected) return;
    const fallback = document.createElement("img");
    fallback.id = banner.id;
    fallback.src = "/images/cat-banner-hq-fallback.webp";
    fallback.alt = "Cat banner";
    fallback.width = 360;
    fallback.height = 250;
    fallback.style.cssText = banner.style.cssText;
    banner.replaceWith(fallback);
  };
  const startBanner = () => {
    if (!banner) return;
    banner.muted = true;
    if (!banner.getAttribute("src")) banner.src = banner.dataset.src;
    banner.play().catch(useAnimatedImage);
  };
  banner.addEventListener("error", useAnimatedImage, { once: true });
  // Paint the lightweight poster before downloading the looping animation.
  const scheduleBanner = () => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(startBanner));
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleBanner, { once: true });
  } else {
    scheduleBanner();
  }

  const image = document.getElementById("meowl-image");
  const button = document.getElementById("meowl-pet-button");
  const status = document.getElementById("meowl-pet-status");

  if (!image || !button || !status) return;

  const restSrc = image.dataset.restSrc;
  const pettingSrc = image.dataset.pettingSrc;
  let isPetting = false;
  let isPrimed = false;

  const primePettingImage = () => {
    if (isPrimed) return;
    isPrimed = true;
    const preload = new Image();
    preload.src = pettingSrc;
  };

  const startPetting = () => {
    if (isPetting) return;
    primePettingImage();
    isPetting = true;
    image.src = pettingSrc;
    image.alt = "Meowl being gently petted";
    button.classList.add("is-petting");
    button.setAttribute("aria-pressed", "true");
    status.textContent = "Meowl is being petted.";
  };

  const stopPetting = () => {
    if (!isPetting) return;
    isPetting = false;
    image.src = restSrc;
    image.alt = "Meowl perched on a branch";
    button.classList.remove("is-petting");
    button.setAttribute("aria-pressed", "false");
    status.textContent = "Meowl is waiting for pets.";
  };

  button.setAttribute("aria-pressed", "false");
  button.addEventListener("pointerenter", primePettingImage, { once: true });
  button.addEventListener("focus", primePettingImage, { once: true });
  button.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    startPetting();
  });
  button.addEventListener("pointerup", stopPetting);
  button.addEventListener("pointercancel", stopPetting);
  button.addEventListener("lostpointercapture", stopPetting);
  button.addEventListener("keydown", (event) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      startPetting();
    }
  });
  button.addEventListener("keyup", (event) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      stopPetting();
    }
  });
  button.addEventListener("blur", stopPetting);
  window.addEventListener("pointerup", stopPetting);
  window.addEventListener("blur", stopPetting);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPetting();
  });

})();
</script>
