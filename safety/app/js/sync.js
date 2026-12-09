/* Safety Management — offline queue and conflict rules.
   No network calls. The store asks this module what to send, then applies
   what the server answered. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SM_SYNC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var COLLECTIONS = ["sites", "people", "equipment", "chemicals", "records", "actions", "incidents", "photos"];
  var PROFILE_KEYS = ["name", "address", "phone", "safetyManager", "smEmail", "smPhone", "notes", "logo", "profiles", "intervals"];
  var LOCAL_KEYS = { _ack: 1, _pendingCreate: 1, role: 1, serverUpdatedAt: 1, version: 1, _force: 1 };

  function stable(v) {
    if (Array.isArray(v)) return v.map(stable);
    if (v && typeof v === "object") {
      var o = {};
      Object.keys(v).sort().forEach(function (k) {
        if (LOCAL_KEYS[k] || k.charAt(0) === "_") return;
        o[k] = stable(v[k]);
      });
      return o;
    }
    return v;
  }
  function hash(v) { return JSON.stringify(stable(v)); }

  function profileOf(c) {
    var o = { id: c.id };
    PROFILE_KEYS.forEach(function (k) {
      if (k === "profiles") o[k] = c.profiles && c.profiles.length ? c.profiles.slice() : ["general"];
      else if (k === "intervals") o[k] = c.intervals || {};
      else o[k] = c[k] == null ? "" : c[k];
    });
    return o;
  }

  function ensureAck(c) {
    if (!c._ack) c._ack = {};
    return c._ack;
  }

  /* Operations the device still needs to send. A delete of a row that was
     never synced is dropped. The latest edit to a row replaces the earlier one. */
  function buildOps(company) {
    var ops = [];
    var ack = ensureAck(company);
    var ph = hash(profileOf(company));
    var pa = ack.profile;
    if (!company._pendingCreate && (!pa || pa.hash !== ph)) {
      ops.push({
        kind: "company", op: "upsert", companyId: company.id, entityId: company.id,
        data: profileOf(company), base: pa ? pa.version : null, force: !!company._forceProfile
      });
    }
    COLLECTIONS.forEach(function (col) {
      var items = company[col] || [];
      var seen = {};
      items.forEach(function (item) {
        if (!item || !item.id) return;
        seen[item.id] = true;
        var key = col + ":" + item.id;
        var h = hash(item);
        var a = ack[key];
        if (!a || a.deleted || a.hash !== h) {
          ops.push({
            kind: col, op: "upsert", companyId: company.id, entityId: item.id,
            data: stable(item), base: a && !a.deleted ? a.version : null, force: !!item._force
          });
        }
      });
      Object.keys(ack).forEach(function (key) {
        if (key.indexOf(col + ":") !== 0) return;
        if (ack[key].deleted) return;
        var id = key.slice(col.length + 1);
        if (!seen[id]) {
          ops.push({
            kind: col, op: "delete", companyId: company.id, entityId: id,
            data: {}, base: ack[key].version, force: false
          });
        }
      });
    });
    return ops;
  }

  function noteAck(company, kind, entityId, version, data, deleted) {
    var ack = ensureAck(company);
    var key = kind === "company" ? "profile" : kind + ":" + entityId;
    ack[key] = { version: version, hash: deleted ? "" : hash(kind === "company" ? profileOf(company) : data), deleted: !!deleted };
  }

  function findItem(company, col, id) {
    var list = company[col] || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return { list: list, index: i, item: list[i] };
    return { list: list, index: -1, item: null };
  }

  /* Apply one server row. If this device also changed that row since the
     version the server has moved past, keep the local row and report a conflict.
     Otherwise take the server row. */
  function applyRemoteEntry(company, row) {
    var col = row.collection;
    if (COLLECTIONS.indexOf(col) < 0) return null;
    var ack = ensureAck(company);
    var key = col + ":" + row.id;
    var found = findItem(company, col, row.id);
    var local = found.item;
    var a = ack[key];
    var dirty = !!(local && a && !a.deleted && a.hash !== hash(local));
    var serverMoved = !a || a.version !== row.version;

    if (row.deleted_at) {
      if (dirty && serverMoved) {
        return { kind: col, entityId: row.id, mine: stable(local), server: row.data || {}, serverVersion: row.version, deleted: true };
      }
      if (found.index >= 0) found.list.splice(found.index, 1);
      ack[key] = { version: row.version, hash: "", deleted: true };
      return null;
    }

    if (dirty && serverMoved) {
      return { kind: col, entityId: row.id, mine: stable(local), server: row.data || {}, serverVersion: row.version, deleted: false };
    }
    if (!dirty) {
      var next = stable(row.data || {});
      next.id = row.id;
      if (!company[col]) company[col] = [];
      if (found.index >= 0) company[col][found.index] = next;
      else company[col].push(next);
      ack[key] = { version: row.version, hash: hash(next), deleted: false };
    }
    return null;
  }

  function applyRemoteCompany(company, row) {
    var ack = ensureAck(company);
    var remote = row.data || row;
    var ph = hash(profileOf(company));
    var pa = ack.profile;
    var dirty = !!(pa && pa.hash !== ph);
    var serverMoved = !pa || pa.version !== row.version;
    if (dirty && serverMoved && !company._pendingCreate) {
      return { kind: "company", entityId: company.id, mine: profileOf(company), server: remote, serverVersion: row.version, deleted: false };
    }
    if (!dirty || company._pendingCreate) {
      PROFILE_KEYS.forEach(function (k) {
        if (remote[k] !== undefined) company[k] = remote[k];
      });
      if (row.createdAt && !company.createdAt) company.createdAt = row.createdAt;
      if (remote.createdAt) company.createdAt = remote.createdAt;
      company._pendingCreate = false;
      ack.profile = { version: row.version, hash: hash(profileOf(company)), deleted: false };
    }
    return null;
  }

  /* Put "my copy" back after the user chooses it. The ack matches the server
     version but not the local hash, so the next sync sends one forced write. */
  function stageMine(company, conflict) {
    var ack = ensureAck(company);
    if (conflict.kind === "company") {
      PROFILE_KEYS.forEach(function (k) {
        if (conflict.mine[k] !== undefined) company[k] = conflict.mine[k];
      });
      company._forceProfile = true;
      ack.profile = { version: conflict.serverVersion, hash: hash(conflict.server || {}), deleted: false };
      return;
    }
    var found = findItem(company, conflict.kind, conflict.entityId);
    var mine = stable(conflict.mine || {});
    mine.id = conflict.entityId;
    mine._force = true;
    if (!company[conflict.kind]) company[conflict.kind] = [];
    if (conflict.deleted && found.index < 0) company[conflict.kind].push(mine);
    else if (found.index >= 0) company[conflict.kind][found.index] = mine;
    else company[conflict.kind].push(mine);
    ack[conflict.kind + ":" + conflict.entityId] = {
      version: conflict.serverVersion,
      hash: hash(conflict.server || {}),
      deleted: false
    };
  }

  function emptyLists() {
    var o = {};
    COLLECTIONS.forEach(function (k) { o[k] = []; });
    return o;
  }

  return {
    COLLECTIONS: COLLECTIONS,
    PROFILE_KEYS: PROFILE_KEYS,
    hash: hash,
    stable: stable,
    profileOf: profileOf,
    buildOps: buildOps,
    noteAck: noteAck,
    applyRemoteEntry: applyRemoteEntry,
    applyRemoteCompany: applyRemoteCompany,
    stageMine: stageMine,
    emptyLists: emptyLists
  };
});
