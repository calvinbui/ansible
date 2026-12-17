// Fully Kiosk on the three wall tablets. HTTPS clients cannot embed go2rtc.
if (location.protocol === "http:" && /SM-T50[05]\b/.test(navigator.userAgent)) {
  listenForDoorbell();
}

async function listenForDoorbell() {
  const app = document.querySelector("home-assistant");
  if (!app?.hass?.connection) {
    setTimeout(listenForDoorbell, 1000);
    return;
  }

  const id = "automation.doorbell_show_on_tablets";
  let lastShown;
  let preview = false;
  const url = new URL(location.href);
  if (url.pathname.startsWith("/dashboard-main/") && url.searchParams.has("doorbell-preview")) {
    url.searchParams.delete("doorbell-preview");
    history.replaceState(history.state, "", url);
    preview = true;
    showDoorbell();
  }
  // HA sends the initial state on subscription/reconnection, then compact diffs.
  await app.hass.connection.subscribeMessage(message => {
    const attrs = message.a?.[id]?.a ?? message.c?.[id]?.["+"]?.a;
    if (attrs?.current === 0) {
      if (!preview) document.getElementById("wall-tablet-doorbell")?.close();
      return;
    }
    if (!attrs?.current || !location.pathname.startsWith("/dashboard-main/")) return;
    const started = attrs.last_triggered;
    if (!started || lastShown === started) return;
    preview = false;
    lastShown = started;
    showDoorbell();
  }, {type: "subscribe_entities", entity_ids: [id]});
}

function showDoorbell() {
  document.getElementById("wall-tablet-doorbell")?.close();
  const dialog = document.createElement("dialog");
  dialog.id = "wall-tablet-doorbell";
  dialog.setAttribute("aria-label", "Doorbell");
  dialog.innerHTML = `
    <style>
      #wall-tablet-doorbell {
        width: min(90vw, 96vh);
        padding: 0;
        border: 0;
        border-radius: 16px;
        background: #181818;
        color: white;
      }
      #wall-tablet-doorbell::backdrop { background: rgb(0 0 0 / 60%); }
      #wall-tablet-doorbell header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 12px 8px 20px;
        font: 500 20px sans-serif;
      }
      #wall-tablet-doorbell button {
        font: inherit;
        background: #414141;
        color: white;
        border: 0;
        border-radius: 24px;
        min-height: 48px;
        padding: 0 22px;
      }
      #wall-tablet-doorbell iframe {
        display: block;
        width: 100%;
        aspect-ratio: 4 / 3;
        border: 0;
      }
    </style>
    <header>Doorbell <button autofocus>✕ Close</button></header>
    <iframe title="Live doorbell video" allow="autoplay"
      src="http://go2rtc:1984/stream.html?src=reolink_doorbell&amp;mode=webrtc"></iframe>`;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) dialog.close();
  };
  const timeout = setTimeout(() => dialog.close(), 60000);
  dialog.onclose = () => {
    clearTimeout(timeout);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
}
