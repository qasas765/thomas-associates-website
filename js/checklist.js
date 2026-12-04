/* Free Safety Checklist download.
   1) Saves the lead to the Supabase "leads" table (same settings as the contact form).
   2) Emails Darrell a notice through Web3Forms.
   3) Reveals and starts the PDF download.
   If either step fails or is slow, the visitor still gets the PDF. */
(function () {
  var form = document.getElementById("checklist-form");
  if (!form) return;
  var cfg = window.TA_LEADS || {};
  var status = document.getElementById("cl-status");
  var wrap = document.getElementById("checklist-form-wrap");
  var result = document.getElementById("checklist-result");
  var link = document.getElementById("cl-download");
  var WEB3 = { url: "https://api.web3forms.com/submit", key: "60d30626-3213-429a-abdd-1ac0f5467a29" };
  var busy = false;

  function val(name) {
    var el = form.elements[name];
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  function reveal() {
    wrap.hidden = true;
    result.hidden = false;
    result.focus();
    try {
      var a = document.createElement("a");
      a.href = link.getAttribute("href");
      a.download = "";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) { /* the visible button still works */ }
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve) {
      var t = setTimeout(resolve, ms);
      promise.then(function () { clearTimeout(t); resolve(); },
                   function () { clearTimeout(t); resolve(); });
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (busy) return;
    var bot = form.elements["botcheck"];
    if (bot && bot.checked) return;                 // spam trap: do nothing
    var name = val("name"), email = val("email"), company = val("company");
    if (!name) { status.textContent = "Please enter your name."; form.elements["name"].focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = "Please enter a valid email address."; form.elements["email"].focus(); return; }
    busy = true;
    status.textContent = "One moment...";
    form.querySelector("button[type=submit]").disabled = true;

    var jobs = [];
    var msg = "Requested the Small Business Safety Compliance Checklist (PDF).";
    var page = window.location.pathname + window.location.search;

    if (cfg.supabaseUrl && cfg.supabaseKey) {
      try {
        jobs.push(withTimeout(fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/leads", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": cfg.supabaseKey,
            "Authorization": "Bearer " + cfg.supabaseKey,
            "Prefer": "return=minimal"
          },
          body: JSON.stringify({
            name: name,
            email: email,
            company: company,
            service_interest: "Free Safety Checklist download",
            message: msg,
            source_page: page
          }),
          keepalive: true
        }), 4000));
      } catch (e) {}
    }

    try {
      jobs.push(withTimeout(fetch(WEB3.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          access_key: WEB3.key,
          subject: "New checklist download",
          from_name: "Thomas Associates LLC website",
          name: name,
          email: email,
          company: company,
          message: msg + " Page: " + page,
          botcheck: ""
        }),
        keepalive: true
      }), 4000));
    } catch (e) {}

    Promise.all(jobs).then(function () { reveal(); }, function () { reveal(); });
  });
})();
