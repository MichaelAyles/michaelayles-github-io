// Minimal WHEP (WebRTC playback) client for Cloudflare Stream live inputs.
//
// playWhep(video, url, onState) connects, attaches the stream to <video>, and reconnects every few
// seconds if the broadcast is down or the connection drops. Returns stop(), which ends the session
// (DELETE on the WHEP resource) so the viewer stops counting as delivered minutes.

export function playWhep(video, url, onState = () => {}) {
  let pc = null;
  let resource = null;
  let retry = null;
  let stopped = false;

  const teardown = () => {
    if (pc) {
      pc.ontrack = pc.onconnectionstatechange = null;
      pc.close();
      pc = null;
    }
    if (resource) {
      fetch(resource, { method: "DELETE" }).catch(() => {});
      resource = null;
    }
  };

  const again = () => {
    teardown();
    if (!stopped) {
      onState("waiting");
      retry = setTimeout(connect, 5000);
    }
  };

  const connect = async () => {
    if (stopped) return;
    onState("connecting");
    try {
      pc = new RTCPeerConnection({ bundlePolicy: "max-bundle" });
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
      const ms = new MediaStream();
      video.srcObject = ms;
      pc.ontrack = (e) => ms.addTrack(e.track);
      pc.onconnectionstatechange = () => {
        if (!pc) return;
        if (pc.connectionState === "connected") onState("playing");
        if (pc.connectionState === "failed" || pc.connectionState === "closed") again();
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      // wait briefly for ICE gathering so the offer carries candidates
      await new Promise((res) => {
        if (pc.iceGatheringState === "complete") return res();
        const t = setTimeout(res, 1500);
        pc.onicegatheringstatechange = () => {
          if (pc && pc.iceGatheringState === "complete") {
            clearTimeout(t);
            res();
          }
        };
      });
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: pc.localDescription.sdp,
      });
      if (!r.ok) throw new Error(`WHEP ${r.status}`);
      const loc = r.headers.get("Location");
      resource = loc ? new URL(loc, url).toString() : null;
      const answer = await r.text();
      if (stopped || !pc) return;
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
      video.play().catch(() => {});
    } catch (e) {
      again();
    }
  };

  connect();
  return () => {
    stopped = true;
    clearTimeout(retry);
    teardown();
    video.srcObject = null;
  };
}
