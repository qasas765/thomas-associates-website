/* Safety Management — sign-in, company sync, and on-device files.
   Uses the anon key only. Service keys never belong in this file. */
(function () {
  "use strict";

  var SYNC = window.SM_SYNC;
  var cfg = window.SM_CONFIG || {};
  var client = null;
  var userId = null;
  var email = "";
  var recovery = typeof location !== "undefined" && /type=recovery/.test(location.hash || "");
  var state = null;
  var listeners = [];
  var syncing = false;
  var syncTimer = null;
  var online = typeof navigator === "undefined" || navigator.onLine !== false;
  var lastError = "";
  var started = false;
  var dbp = null;

  function cloudOn() {
    return !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase && typeof window.supabase.createClient === "function");
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  function emit() { listeners.forEach(function (fn) { try { fn(); } catch (e) { /* listener */ } }); }
  function onChange(fn) { listeners.push(fn); }

  function db() {
    if (!dbp) dbp = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("no indexeddb")); return; }
      var req = indexedDB.open("safetyManagementFiles", 2);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains("files")) req.result.createObjectStore("files");
        if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbp;
  }
  function idb(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction(store, mode);
        var out = fn(tx.objectStore(store));
        tx.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function putFile(id, obj) {
    obj = obj || {};
    if (obj.uploaded !== true) obj.uploaded = false;
    return idb("files", "readwrite", function (s) { return s.put(obj, id); });
  }
  function getFile(id) { return idb("files", "readonly", function (s) { return s.get(id); }); }
  function delFile(id) { return idb("files", "readwrite", function (s) { return s.delete(id); }); }
  function allFiles() {
    return db().then(function (d) {
      return new Promise(function (resolve) {
        var out = [];
        var tx = d.transaction("files", "readonly");
        var cur = tx.objectStore("files").openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (c) { out.push({ id: c.key, file: c.value }); c.continue(); }
        };
        tx.oncomplete = function () { resolve(out); };
      });
    }).catch(function () { return []; });
  }
  function clearFiles() { return idb("files", "readwrite", function (s) { s.clear(); }).catch(function () {}); }
  function kvGet(key) { return idb("kv", "readonly", function (s) { return s.get(key); }).catch(function () { return null; }); }
  function kvSet(key, value) { return idb("kv", "readwrite", function (s) { return s.put(value, key); }); }
  function kvDel(key) { return idb("kv", "readwrite", function (s) { return s.delete(key); }).catch(function () {}); }

  function stateKey() { return "safetyManagement.user." + (userId || "none"); }
  function blankState() { return { version: 2, companies: [], activeId: null, conflicts: [] }; }
  function ensureCompany(c) {
    SYNC.COLLECTIONS.forEach(function (k) { if (!Array.isArray(c[k])) c[k] = []; });
    if (!Array.isArray(c.profiles) || !c.profiles.length) c.profiles = ["general"];
    if (!c.intervals) c.intervals = {};
    if (!c._ack) c._ack = {};
    return c;
  }

  function api() {
    if (!client) {
      client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        db: { schema: "safety" },
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: "safety-management-auth"
        }
      });
      client.auth.onAuthStateChange(function (event, session) {
        if (event === "PASSWORD_RECOVERY") recovery = true;
        if (event === "SIGNED_OUT") { userId = null; email = ""; }
        else if (session && session.user) { userId = session.user.id; email = session.user.email || ""; }
        emit();
      });
    }
    return client;
  }

  function appUrl() {
    if (window.SM_NATIVE && SM_NATIVE.native()) return "https://thomasassociatesllc.com/safety/app/";
    return location.origin + location.pathname;
  }

  function session() {
    return userId ? { id: userId, email: email, recovery: recovery } : null;
  }

  function status() {
    var pending = 0;
    (state && state.companies || []).forEach(function (c) {
      if (c._pendingCreate) pending++;
      pending += SYNC.buildOps(c).length;
    });
    return {
      configured: cloudOn(),
      online: online,
      syncing: syncing,
      pending: pending,
      conflicts: (state && state.conflicts || []).length,
      email: email,
      lastError: lastError
    };
  }

  function persist(s) {
    state = s;
    if (!userId) return true;
    kvSet(stateKey(), s).catch(function () { lastError = "This device could not save a local copy."; emit(); });
    scheduleSync();
    return true;
  }

  function scheduleSync() {
    if (!cloudOn() || !userId) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { syncNow(); }, 500);
  }

  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl || "").split(",");
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || "application/octet-stream";
    var bin = atob(parts[1] || "");
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  function uploadFile(companyId, path, fileId) {
    return getFile(fileId).then(function (f) {
      if (!f || !f.data) return false;
      if (f.uploaded && f.path === path) return true;
      var blob = dataUrlToBlob(f.data);
      return api().storage.from("safety-files").upload(path, blob, {
        upsert: true,
        contentType: f.type || blob.type || "application/octet-stream"
      }).then(function (res) {
        if (res.error) throw res.error;
        f.uploaded = true;
        f.path = path;
        return putFile(fileId, f).then(function () { return true; });
      });
    });
  }

  function ensureFile(companyId, kind, fileId) {
    return getFile(fileId).then(function (f) {
      if (f && f.data) return f;
      if (!cloudOn() || !online) return null;
      var path = companyId + "/" + kind + "/" + fileId + (kind === "photos" ? ".jpg" : "");
      return api().storage.from("safety-files").download(path).then(function (res) {
        if (res.error || !res.data) return null;
        return blobToDataUrl(res.data).then(function (url) {
          var obj = { data: url, type: res.data.type || "application/octet-stream", uploaded: true, path: path };
          return putFile(fileId, obj).then(function () { return obj; });
        });
      }).catch(function () { return null; });
    });
  }

  function companyFromRow(row) {
    var mine = (row.members || []).filter(function (m) { return m.user_id === userId; })[0];
    return ensureCompany({
      id: row.id,
      name: row.name || "",
      address: row.address || "",
      phone: row.phone || "",
      safetyManager: row.safety_manager || "",
      smEmail: row.sm_email || "",
      smPhone: row.sm_phone || "",
      notes: row.notes || "",
      logo: row.logo || "",
      profiles: row.profiles || ["general"],
      intervals: row.intervals || {},
      createdAt: row.created_at ? String(row.created_at).slice(0, 10) : "",
      role: mine ? mine.role : "viewer",
      _ack: {},
      _pendingCreate: false
    });
  }

  function addConflict(cfl) {
    if (!state.conflicts) state.conflicts = [];
    var dup = state.conflicts.some(function (x) {
      return x.companyId === cfl.companyId && x.kind === cfl.kind && x.entityId === cfl.entityId;
    });
    if (!dup) state.conflicts.push(cfl);
  }

  function takeServer(company, kind, data, version, deleted) {
    if (kind === "company") {
      SYNC.PROFILE_KEYS.forEach(function (k) { if (data && data[k] !== undefined) company[k] = data[k]; });
      company._forceProfile = false;
      SYNC.noteAck(company, "company", company.id, version, company, false);
      return;
    }
    var list = company[kind] || (company[kind] = []);
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === (data && data.id)) idx = i;
    if (deleted) {
      if (idx >= 0) list.splice(idx, 1);
      SYNC.noteAck(company, kind, data.id, version, {}, true);
      return;
    }
    var next = SYNC.stable(data || {});
    delete next._force;
    if (idx >= 0) list[idx] = next;
    else list.push(next);
    SYNC.noteAck(company, kind, next.id, version, next, false);
  }

  function pullAll() {
    var c = api();
    return c.rpc("accept_my_invites").then(function () {
      return c.from("companies").select("id,name,address,phone,safety_manager,sm_email,sm_phone,notes,logo,profiles,intervals,version,created_at,members(user_id,role)");
    }).then(function (res) {
      if (res.error) throw res.error;
      var remote = res.data || [];
      var byId = {};
      (state.companies || []).forEach(function (co) { byId[co.id] = co; });
      var next = [];
      remote.forEach(function (row) {
        var local = byId[row.id];
        var shell = local || companyFromRow(row);
        if (local) {
          shell.role = companyFromRow(row).role;
          var conflict = SYNC.applyRemoteCompany(shell, {
            version: row.version,
            createdAt: row.created_at ? String(row.created_at).slice(0, 10) : "",
            data: {
              name: row.name || "", address: row.address || "", phone: row.phone || "",
              safetyManager: row.safety_manager || "", smEmail: row.sm_email || "", smPhone: row.sm_phone || "",
              notes: row.notes || "", logo: row.logo || "", profiles: row.profiles || ["general"], intervals: row.intervals || {}
            }
          });
          if (conflict) addConflict(Object.assign({ id: uuid(), companyId: shell.id }, conflict));
        }
        next.push(shell);
        delete byId[row.id];
      });
      Object.keys(byId).forEach(function (id) {
        if (byId[id]._pendingCreate) next.push(byId[id]);
      });
      state.companies = next;
      if (!next.some(function (co) { return co.id === state.activeId; })) state.activeId = next[0] ? next[0].id : null;
      return Promise.all(next.filter(function (co) { return !co._pendingCreate; }).map(pullEntries));
    });
  }

  function pullEntries(company) {
    var all = [];
    function page(from) {
      return api().from("entries").select("collection,id,data,version,deleted_at").eq("company_id", company.id).order("id", { ascending: true }).range(from, from + 999).then(function (res) {
        if (res.error) throw res.error;
        var rows = res.data || [];
        all = all.concat(rows);
        if (rows.length === 1000) return page(from + 1000);
      });
    }
    return page(0).then(function () {
      all.forEach(function (row) {
        var conflict = SYNC.applyRemoteEntry(company, row);
        if (conflict) addConflict(Object.assign({ id: uuid(), companyId: company.id }, conflict));
      });
    });
  }

  function pushCompany(company) {
    var ops = SYNC.buildOps(company);
    var chain = Promise.resolve();
    if (company._pendingCreate) {
      chain = chain.then(function () {
        return api().rpc("create_company", { p_id: company.id, p_data: SYNC.profileOf(company) }).then(function (res) {
          if (res.error) throw res.error;
          var body = res.data || {};
          if (body.status === "error") throw new Error(body.message || "Could not create the company.");
          company._pendingCreate = false;
          SYNC.noteAck(company, "company", company.id, body.version, company, false);
        });
      });
    }
    ops.forEach(function (op) {
      chain = chain.then(function () { return pushOp(company, op); });
    });
    return chain;
  }

  function pushOp(company, op) {
    var prep = Promise.resolve();
    if (op.kind === "photos" && op.op === "upsert") {
      var path = company.id + "/photos/" + op.entityId + ".jpg";
      prep = uploadFile(company.id, path, op.entityId).then(function (ok) {
        if (!ok) return;
        op.data.storagePath = path;
        var list = company.photos || [];
        for (var i = 0; i < list.length; i++) if (list[i].id === op.entityId) list[i].storagePath = path;
      }).catch(function (e) {
        lastError = "A photo is still waiting to upload. " + (e.message || "");
        op._skip = true;
      });
    }
    if (op.kind === "chemicals" && op.op === "upsert" && op.data.fileId) {
      var sdsPath = company.id + "/sds/" + op.data.fileId;
      prep = uploadFile(company.id, sdsPath, op.data.fileId).catch(function (e) {
        lastError = "An SDS file is still waiting to upload. " + (e.message || "");
        op._skip = true;
      });
    }
    return prep.then(function () {
      if (op._skip) return;
      return api().rpc("apply_change", {
        p_kind: op.kind,
        p_id: op.entityId,
        p_company_id: op.companyId,
        p_data: op.data || {},
        p_base: op.base,
        p_op: op.op,
        p_force: !!op.force
      }).then(function (res) {
        if (res.error) throw res.error;
        var body = res.data || {};
        if (body.status === "conflict") {
          addConflict({
            id: uuid(), companyId: company.id, kind: op.kind, entityId: op.entityId,
            mine: op.data, server: body.data || {}, serverVersion: body.version, deleted: !!body.deleted_at
          });
          takeServer(company, op.kind, Object.assign({ id: op.entityId }, body.data || {}), body.version, !!body.deleted_at);
          return;
        }
        if (body.status === "error") throw new Error(body.message || "Sync was rejected.");
        if (op.kind === "company") company._forceProfile = false;
        else {
          var list = company[op.kind] || [];
          for (var i = 0; i < list.length; i++) if (list[i].id === op.entityId) delete list[i]._force;
        }
        var deleted = op.op === "delete";
        SYNC.noteAck(company, op.kind, op.entityId, body.version, op.kind === "company" ? company : op.data, deleted);
      });
    });
  }

  function syncNow() {
    if (!cloudOn() || !userId || !state || syncing || !online) { emit(); return Promise.resolve(status()); }
    syncing = true;
    lastError = "";
    emit();
    var chain = Promise.resolve();
    (state.companies || []).forEach(function (co) {
      chain = chain.then(function () { return pushCompany(co); });
    });
    return chain.then(function () { return pullAll(); }).catch(function (e) {
      lastError = e && e.message ? e.message : "Sync failed.";
    }).then(function () {
      syncing = false;
      if (userId) kvSet(stateKey(), state).catch(function () {});
      emit();
      return status();
    });
  }

  function loadState() {
    return kvGet(stateKey()).then(function (saved) {
      if (!saved || !Array.isArray(saved.companies)) return blankState();
      saved.companies = saved.companies.filter(function (c) { return !c.isExample; }).map(ensureCompany);
      if (!Array.isArray(saved.conflicts)) saved.conflicts = [];
      return saved;
    });
  }

  function boot() {
    if (!cloudOn()) return Promise.resolve(null);
    if (window.SM_NATIVE) SM_NATIVE.prepareShell();
    return api().auth.getSession().then(function (res) {
      var s = res.data && res.data.session;
      if (s && s.user) { userId = s.user.id; email = s.user.email || ""; }
      return loadState();
    }).then(function (loaded) {
      state = loaded;
      started = true;
      if (userId && online) return syncNow().then(function () { return state; });
      return state;
    }).catch(function (e) {
      lastError = e && e.message ? e.message : "Could not reach the account service.";
      state = state || blankState();
      started = true;
      emit();
      return state;
    });
  }

  function current() { return state; }

  function signUp(addr, password) {
    return api().auth.signUp({
      email: String(addr || "").trim(),
      password: password,
      options: { emailRedirectTo: appUrl() }
    }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      if (!res.data.session) return { ok: true, confirm: true, message: "Check your email to confirm the account, then sign in." };
      userId = res.data.user.id;
      email = res.data.user.email || addr;
      return loadState().then(function (loaded) { state = loaded; return syncNow(); }).then(function () {
        return { ok: true };
      });
    });
  }
  function signIn(addr, password) {
    return api().auth.signInWithPassword({ email: String(addr || "").trim(), password: password }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      userId = res.data.user.id;
      email = res.data.user.email || addr;
      return loadState().then(function (loaded) { state = loaded; return syncNow(); }).then(function () { return { ok: true }; });
    });
  }
  function signOut() {
    var p = client ? client.auth.signOut() : Promise.resolve();
    return p.catch(function () {}).then(function () {
      userId = null;
      email = "";
      recovery = false;
      state = blankState();
      emit();
    });
  }
  function requestReset(addr) {
    return api().auth.resetPasswordForEmail(String(addr || "").trim(), { redirectTo: appUrl() + "#/recovery" }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      return { ok: true, message: "If that email has an account, a reset link is on its way." };
    });
  }
  function updatePassword(password) {
    return api().auth.updateUser({ password: password }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      recovery = false;
      return { ok: true, message: "Password updated." };
    });
  }
  /* Hosted Supabase rejects DELETE on storage.objects from SQL. Files are
     removed here with the signed-in session, which the bucket policies allow
     for an admin or inspector of that company. */
  function storageMissing(err) {
    var msg = (err && (err.message || err.error)) || "";
    return /not found|does not exist|No such/i.test(String(msg));
  }
  function listFolder(prefix) {
    var files = [];
    function page(folder, offset, depth) {
      return api().storage.from("safety-files").list(folder, {
        limit: 1000,
        offset: offset,
        sortBy: { column: "name", order: "asc" }
      }).then(function (res) {
        if (res.error) {
          if (storageMissing(res.error)) return;
          throw res.error;
        }
        var items = res.data || [];
        var chain = Promise.resolve();
        items.forEach(function (item) {
          if (!item || !item.name) return;
          var child = folder ? folder + "/" + item.name : item.name;
          if (item.id == null && depth < 6) {
            chain = chain.then(function () { return page(child, 0, depth + 1); });
          } else {
            files.push(child);
          }
        });
        return chain.then(function () {
          if (items.length === 1000) return page(folder, offset + 1000, depth);
        });
      });
    }
    return page(prefix, 0, 0).then(function () { return files; });
  }
  function knownFilePaths(companyId) {
    var company = null;
    (state && state.companies || []).forEach(function (c) { if (c.id === companyId) company = c; });
    var paths = [];
    if (!company) return paths;
    (company.photos || []).forEach(function (p) {
      paths.push(p.storagePath || (companyId + "/photos/" + p.id + ".jpg"));
    });
    (company.chemicals || []).forEach(function (ch) {
      if (ch.fileId) paths.push(companyId + "/sds/" + ch.fileId);
    });
    return paths;
  }
  function removeCompanyFiles(companyId) {
    return listFolder(companyId).then(function (listed) {
      var seen = {};
      var paths = [];
      listed.concat(knownFilePaths(companyId)).forEach(function (p) {
        if (p && !seen[p]) { seen[p] = true; paths.push(p); }
      });
      var i = 0;
      function next() {
        if (i >= paths.length) return;
        var batch = paths.slice(i, i + 100);
        i += 100;
        return api().storage.from("safety-files").remove(batch).then(function (res) {
          if (res.error && !storageMissing(res.error)) throw res.error;
          return next();
        });
      }
      return next();
    });
  }
  function soleCompanyIds() {
    return api().from("companies").select("id, members(user_id)").then(function (res) {
      if (res.error) throw res.error;
      return (res.data || []).filter(function (row) {
        var members = row.members || [];
        return members.length === 1 && members[0].user_id === userId;
      }).map(function (row) { return row.id; });
    });
  }
  function deleteAccount() {
    return soleCompanyIds().then(function (ids) {
      return ids.reduce(function (chain, id) {
        return chain.then(function () { return removeCompanyFiles(id); });
      }, Promise.resolve());
    }).then(function () {
      return api().rpc("delete_my_account");
    }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      if (res.data && res.data.status === "error") return { ok: false, message: res.data.message };
      var key = stateKey();
      return kvDel(key).then(function () { return signOut(); }).then(function () { return { ok: true }; });
    }).catch(function (e) {
      return { ok: false, message: (e && e.message) || "Could not delete the account." };
    });
  }
  function deleteCompany(id) {
    return removeCompanyFiles(id).then(function () {
      return api().rpc("delete_company", { p_id: id });
    }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      if (res.data && res.data.status === "error") return { ok: false, message: res.data.message };
      state.companies = state.companies.filter(function (c) { return c.id !== id; });
      if (state.activeId === id) state.activeId = state.companies[0] ? state.companies[0].id : null;
      persist(state);
      emit();
      return { ok: true };
    }).catch(function (e) {
      return { ok: false, message: (e && e.message) || "Could not delete the company." };
    });
  }
  function invite(companyId, addr, role) {
    return api().rpc("invite_member", { p_company: companyId, p_email: addr, p_role: role }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      var body = res.data || {};
      if (body.status === "error") return { ok: false, message: body.message };
      return { ok: true, pending: !!body.pending };
    });
  }
  function listMembers(companyId) {
    return Promise.all([
      api().rpc("list_members", { p_company: companyId }),
      api().rpc("list_invites", { p_company: companyId })
    ]).then(function (both) {
      if (both[0].error) throw both[0].error;
      return { members: both[0].data || [], invites: both[1].error ? [] : (both[1].data || []) };
    });
  }
  function setRole(companyId, memberId, role) {
    return api().rpc("set_member_role", { p_company: companyId, p_user: memberId, p_role: role }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      if (res.data && res.data.status === "error") return { ok: false, message: res.data.message };
      return { ok: true };
    });
  }
  function removeMember(companyId, memberId) {
    return api().rpc("remove_member", { p_company: companyId, p_user: memberId }).then(function (res) {
      if (res.error) return { ok: false, message: res.error.message };
      if (res.data && res.data.status === "error") return { ok: false, message: res.data.message };
      return { ok: true };
    });
  }
  function resolveConflict(id, choice) {
    if (!state) return;
    var idx = -1;
    for (var i = 0; i < state.conflicts.length; i++) if (state.conflicts[i].id === id) idx = i;
    if (idx < 0) return;
    var cfl = state.conflicts[idx];
    var company = null;
    for (var j = 0; j < state.companies.length; j++) if (state.companies[j].id === cfl.companyId) company = state.companies[j];
    if (choice === "mine" && company) SYNC.stageMine(company, cfl);
    state.conflicts.splice(idx, 1);
    persist(state);
    emit();
  }

  function deviceCompanies() {
    try {
      var raw = JSON.parse(localStorage.getItem("safetyManagement.v1") || "null");
      if (!raw || !Array.isArray(raw.companies)) return [];
      return raw.companies.filter(function (c) { return c && !c.isExample; });
    } catch (e) { return []; }
  }
  function importDeviceCopy() {
    var list = deviceCompanies();
    if (!state) state = blankState();
    list.forEach(function (raw) {
      var map = {};
      function nid(old) { if (!old) return ""; if (!map[old]) map[old] = uuid(); return map[old]; }
      var c = ensureCompany({
        id: uuid(), role: "admin", _pendingCreate: true, _ack: {},
        createdAt: raw.createdAt || "",
        name: raw.name || "", address: raw.address || "", phone: raw.phone || "",
        safetyManager: raw.safetyManager || "", smEmail: raw.smEmail || "", smPhone: raw.smPhone || "",
        notes: raw.notes || "", logo: raw.logo || "",
        profiles: raw.profiles && raw.profiles.length ? raw.profiles.slice() : ["general"],
        intervals: raw.intervals || {}
      });
      ["sites", "people", "equipment", "chemicals", "records", "actions", "incidents"].forEach(function (col) {
        (raw[col] || []).forEach(function (item) {
          var copy = JSON.parse(JSON.stringify(item));
          copy.id = nid(item.id);
          if (copy.siteId) copy.siteId = nid(copy.siteId);
          if (copy.equipmentId) copy.equipmentId = nid(copy.equipmentId);
          if (copy.recordId) copy.recordId = nid(copy.recordId);
          if (copy.fileId) copy.fileId = nid(copy.fileId);
          c[col].push(copy);
        });
      });
      state.companies.push(c);
    });
    if (!state.activeId && state.companies[0]) state.activeId = state.companies[0].id;
    try { localStorage.removeItem("safetyManagement.v1"); } catch (e) { /* ignore */ }
    persist(state);
    emit();
    return list.length;
  }

  if (typeof window !== "undefined") {
    window.addEventListener("online", function () { online = true; syncNow(); });
    window.addEventListener("offline", function () { online = false; emit(); });
    setInterval(function () { if (started && online && userId && document.visibilityState !== "hidden") syncNow(); }, 30000);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && started && online && userId) syncNow();
    });
  }

  window.SM_STORE = {
    cloudOn: cloudOn,
    boot: boot,
    current: current,
    persist: persist,
    syncNow: syncNow,
    status: status,
    onChange: onChange,
    session: session,
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    requestReset: requestReset,
    updatePassword: updatePassword,
    deleteAccount: deleteAccount,
    deleteCompany: deleteCompany,
    invite: invite,
    listMembers: listMembers,
    setRole: setRole,
    removeMember: removeMember,
    resolveConflict: resolveConflict,
    putFile: putFile,
    getFile: getFile,
    delFile: delFile,
    allFiles: allFiles,
    clearFiles: clearFiles,
    ensureFile: ensureFile,
    deviceCompanies: deviceCompanies,
    importDeviceCopy: importDeviceCopy,
    appUrl: appUrl
  };
})();
