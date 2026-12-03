(function () {
  var service = document.getElementById("service");
  var intentNote = document.getElementById("intent-note");
  if (!service) return;
  var intent = new URLSearchParams(window.location.search).get("intent");
  var map = {
    registration: "Getting available (SAM.gov, UEI, CAGE, DIBBS)",
    bid: "Bid support (I have a CAGE code)",
    safety: "Safety",
    safetyapp: "Safety Management app setup",
    videos: "Safety training videos"
  };
  if (intent && map[intent]) {
    service.value = map[intent];
    if (intentNote) intentNote.hidden = false;
  }
})();
