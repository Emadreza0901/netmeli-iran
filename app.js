(() => {
  const pages = ["home", "subscriptions", "about", "player"];
  const navButtons = [...document.querySelectorAll("[data-page]")];
  const video = document.getElementById("video");
  const placeholder = document.getElementById("video-placeholder");
  const playerMessage = document.getElementById("player-message");
  const playerStatus = document.getElementById("player-status");
  const playerDot = document.getElementById("player-status-dot");
  const homeStatus = document.getElementById("home-status");
  const homeDot = document.getElementById("home-status-dot");
  let hls = null;

  function setStatus(message, state = "ready") {
    playerStatus.textContent = message;
    homeStatus.textContent = state === "error" ? "Stream unavailable" : (state === "live" ? "Connected" : "Ready to connect");
    const color = state === "error" ? "#ff7777" : "#65d6b3";
    playerDot.style.background = color;
    homeDot.style.background = color;
  }

  function showPage(name) {
    pages.forEach(page => {
      const section = document.getElementById(`page-${page}`);
      if (section) section.classList.toggle("active", page === name);
    });
    navButtons.forEach(button => {
      if (button.dataset.page) button.classList.toggle("active", button.dataset.page === name);
    });
    if (name !== "player") stopPlayback();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function stopPlayback() {
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute("src");
    video.load();
    placeholder.classList.remove("hidden");
  }

  function startPlayback() {
    showPage("player");
    const url = window.NETMELI_CONFIG && window.NETMELI_CONFIG.streamUrl;
    if (!url || url.includes("YOUR-SUBDOMAIN")) {
      playerMessage.textContent = "The stream proxy has not been configured yet.";
      setStatus("Proxy configuration required", "error");
      return;
    }
    playerMessage.textContent = "Connecting to the stream…";
    setStatus("Connecting…");
    if (window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        placeholder.classList.add("hidden");
        setStatus("Stream connected", "live");
        video.play().catch(() => {
          playerMessage.textContent = "Press play to start watching.";
          placeholder.classList.remove("hidden");
        });
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          playerMessage.textContent = "Unable to load the live stream. Please try again later.";
          setStatus(`Playback error: ${data.details || "network or source error"}`, "error");
          placeholder.classList.remove("hidden");
          hls.destroy(); hls = null;
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      video.addEventListener("loadedmetadata", () => {
        placeholder.classList.add("hidden");
        setStatus("Stream connected", "live");
        video.play().catch(() => {});
      }, { once: true });
      video.addEventListener("error", () => {
        playerMessage.textContent = "Unable to load the live stream.";
        setStatus("Playback error", "error");
      }, { once: true });
    } else {
      playerMessage.textContent = "This browser does not support HLS playback.";
      setStatus("HLS is not supported in this browser", "error");
    }
  }

  navButtons.forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));
  document.getElementById("watch-button").addEventListener("click", startPlayback);
  document.getElementById("back-home").addEventListener("click", () => showPage("home"));
  video.addEventListener("playing", () => {
    placeholder.classList.add("hidden");
    setStatus("Playing live", "live");
  });
  video.addEventListener("waiting", () => setStatus("Buffering…"));
})();
