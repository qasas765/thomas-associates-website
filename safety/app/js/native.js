/* Safety Management — native camera, PDF share, and local reminders.
   On the website these calls fall back to the file picker and a download. */
(function () {
  "use strict";

  function cap() { return window.Capacitor || null; }
  function native() {
    return !!(cap() && typeof cap().isNativePlatform === "function" && cap().isNativePlatform());
  }
  function plugin(name) {
    var c = cap();
    if (!c || typeof c.isPluginAvailable !== "function" || !c.isPluginAvailable(name)) return null;
    return c.Plugins ? c.Plugins[name] : null;
  }

  function capturePhoto() {
    var camera = native() ? plugin("Camera") : null;
    if (!camera || typeof camera.getPhoto !== "function") return Promise.resolve("");
    return camera.getPhoto({
      quality: 70,
      allowEditing: false,
      resultType: "dataUrl",
      source: "CAMERA",
      correctOrientation: true,
      width: 1600,
      saveToGallery: false
    }).then(function (photo) { return photo && (photo.dataUrl || "") || ""; });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || "");
        resolve(s.indexOf(",") >= 0 ? s.split(",")[1] : s);
      };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  function deliver(blob, filename) {
    var share = native() ? plugin("Share") : null;
    var fs = native() ? plugin("Filesystem") : null;
    if (share && fs && typeof fs.writeFile === "function" && typeof share.share === "function") {
      return blobToBase64(blob).then(function (data) {
        return fs.writeFile({ path: filename, data: data, directory: "CACHE", recursive: true });
      }).then(function (wrote) {
        return share.share({ title: filename, files: [wrote.uri], dialogTitle: "Share PDF" });
      });
    }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return Promise.resolve();
  }

  function morning(daysAhead) {
    var d = new Date();
    d.setDate(d.getDate() + (daysAhead || 0));
    d.setHours(8, 0, 0, 0);
    if (d.getTime() < Date.now() + 60000) d.setDate(d.getDate() + 1);
    return d;
  }

  /* items: [{ title, label, key }] for overdue (bad) and due soon (warn). */
  function schedule(items, ask) {
    var LN = native() ? plugin("LocalNotifications") : null;
    if (!LN) return Promise.resolve({ granted: false, scheduled: 0 });
    var check = LN.checkPermissions ? LN.checkPermissions() : Promise.resolve({ display: "prompt" });
    return check.then(function (perm) {
      if (perm.display !== "granted") {
        if (!ask || !LN.requestPermissions) return { granted: false, scheduled: 0 };
        return LN.requestPermissions();
      }
      return perm;
    }).then(function (perm) {
      if (!perm || perm.display !== "granted") return { granted: false, scheduled: 0 };
      var notes = (items || []).filter(function (it) { return it.key === "bad" || it.key === "warn"; }).slice(0, 20);
      var notifications = notes.map(function (it, i) {
        return {
          id: 1200 + i,
          title: "Safety Management",
          body: it.title + " — " + it.label,
          schedule: { at: morning(it.key === "bad" ? 0 : 0).toISOString(), allowWhileIdle: true }
        };
      });
      var cancel = LN.getPending ? LN.getPending() : Promise.resolve({ notifications: [] });
      return cancel.then(function (pending) {
        var ids = ((pending && pending.notifications) || []).filter(function (n) { return n.id >= 1200 && n.id < 1300; });
        var done = ids.length && LN.cancel ? LN.cancel({ notifications: ids }) : Promise.resolve();
        return done.then(function () {
          if (!notifications.length || !LN.schedule) return { granted: true, scheduled: 0 };
          return LN.schedule({ notifications: notifications }).then(function () {
            return { granted: true, scheduled: notifications.length };
          });
        });
      });
    }).catch(function () { return { granted: false, scheduled: 0 }; });
  }

  function prepareShell() {
    if (!native()) return;
    document.documentElement.classList.add("native-app");
    var bar = plugin("StatusBar");
    if (bar && bar.setBackgroundColor) bar.setBackgroundColor({ color: "#0A2540" }).catch(function () {});
    if (bar && bar.setStyle) bar.setStyle({ style: "LIGHT" }).catch(function () {});
    var splash = plugin("SplashScreen");
    if (splash && splash.hide) splash.hide().catch(function () {});
  }

  window.SM_NATIVE = {
    native: native,
    capturePhoto: capturePhoto,
    deliver: deliver,
    schedule: schedule,
    prepareShell: prepareShell,
    remindersAvailable: function () { return native() && !!plugin("LocalNotifications"); }
  };
})();
