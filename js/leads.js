/* Saves contact form submissions to the Supabase "leads" table, then lets the
   normal Web3Forms submission (email to Darrell) go ahead. If Supabase is not
   configured, slow, or fails, the form still submits exactly as before. */
(function () {
  var form = document.getElementById("contact-form");
  var cfg = window.TA_LEADS || {};
  if (!form || !cfg.supabaseUrl || !cfg.supabaseKey) return;

  var sending = false;

  function val(name) {
    var el = form.elements[name];
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }

  form.addEventListener("submit", function (event) {
    if (sending) { event.preventDefault(); return; }
    var bot = form.elements["botcheck"];
    if (bot && bot.checked) return;            // spam trap: do not store
    sending = true;
    event.preventDefault();

    var lead = {
      name: val("name"),
      email: val("email"),
      company: val("company"),
      phone: val("phone"),
      cage_code: val("cage"),
      service_interest: val("service"),
      message: val("message"),
      source_page: window.location.pathname + window.location.search
    };

    var done = false;
    function finish() {
      if (done) return;
      done = true;
      form.submit();                           // native submit to Web3Forms (skips this handler)
    }

    var headers = {
      "Content-Type": "application/json",
      "apikey": cfg.supabaseKey,
      "Prefer": "return=minimal"
    };
    if (cfg.supabaseKey.indexOf("eyJ") === 0) headers["Authorization"] = "Bearer " + cfg.supabaseKey;

    var timer = setTimeout(finish, 3000);      // never hold the visitor more than 3 seconds
    try {
      fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/leads", {
        method: "POST",
        headers: headers,
        body: JSON.stringify(lead),
        keepalive: true
      }).then(function () { clearTimeout(timer); finish(); },
              function () { clearTimeout(timer); finish(); });
    } catch (e) {
      clearTimeout(timer);
      finish();
    }
  });
})();
