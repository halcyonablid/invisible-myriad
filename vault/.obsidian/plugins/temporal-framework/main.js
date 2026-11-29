var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.mjs
var main_exports = {};
__export(main_exports, {
  default: () => TemporalFrameworkPlugin
});
module.exports = __toCommonJS(main_exports);

// src/drawer-view.mjs
var KeywordDrawers = class {
  constructor(screen) {
    this.screen = screen;
    this.pages = /* @__PURE__ */ new Map();
    this.offsets = /* @__PURE__ */ new Map();
    this.queue = Promise.resolve();
    this.waiting = /* @__PURE__ */ new Map();
    this.epoch = 0;
  }
  detach() {
    this.epoch++;
    this.observer?.disconnect();
    this.waiting.clear();
  }
  reset() {
    this.pages.clear();
    this.offsets.clear();
  }
  attach(canvas) {
    this.detach();
    this.observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const load = this.waiting.get(entry.target);
        if (load && entry.isIntersecting) {
          this.observer.unobserve(entry.target);
          this.waiting.delete(entry.target);
          this.queue = this.queue.then(load, load).catch((error) => console.warn("[TemporalFramework][drawer.page]", error.message));
        }
      }
    }, { root: canvas, rootMargin: "100px" });
  }
  button(parent, label, onClick, cls, title = label) {
    const b = parent.ownerDocument.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.className = cls;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.onclick = onClick;
    parent.append(b);
    return b;
  }
  mount(parent, mount, name) {
    if (!mount.isKeyword) return;
    const host = parent.ownerDocument.createElement("div");
    host.className = "tft-drawers";
    parent.append(host);
    this.source(host, mount.relationId, mount.targetNodeKey, name, [], true);
  }
  source(host, relation, key, label, parents, root) {
    const pref = "drawer:" + JSON.stringify([relation, ...parents, key]);
    const epoch = this.epoch;
    const active2 = () => epoch === this.epoch && host.isConnected;
    const folded = this.screen.plugin.uiState?.treeFoldedById?.[pref] ?? !root;
    const toggle = (state) => {
      this.screen.plugin.setTreeFolded(pref, state).catch((error) => this.message(host, error.message));
      render();
    };
    const showToggle = (closed) => {
      const text2 = (closed ? "\u5C55\u5F00" : "\u6298\u53E0") + "\u62BD\u5C49 \xB7 " + label;
      const b = this.button(host, closed ? "\uFF0B" : "\u2212", () => toggle(!closed), "tft-drawer-toggle", text2);
      b.setAttribute("aria-expanded", String(!closed));
    };
    const render = () => {
      this.observer.unobserve(host);
      this.waiting.delete(host);
      host.replaceChildren();
      const closed = this.screen.plugin.uiState?.treeFoldedById?.[pref] ?? folded;
      if (closed) {
        showToggle(true);
        return;
      }
      const load = async () => {
        if (!active2()) return;
        const api = host.ownerDocument.defaultView.__keywordIndexPluginApi || window.__keywordIndexPluginApi;
        const drawError = (label2) => {
          if (!active2()) return;
          host.replaceChildren();
          this.button(host, label2 + " \xB7 \u91CD\u8BD5", render, "tft-drawer-retry");
        };
        try {
          if (!api?.getDrawerProjectionPage || !api.getDrawerProjectionGeneration) {
            drawError("\u62BD\u5C49\u6765\u6E90\u672A\u5C31\u7EEA");
            return;
          }
          const stamp = api.getDrawerProjectionGeneration({ nodeKey: key });
          if (stamp?.status !== "ready") {
            drawError("\u62BD\u5C49\u6765\u6E90\u6682\u4E0D\u53EF\u7528");
            return;
          }
          const offset = this.offsets.get(pref) || 0;
          const slot = JSON.stringify([key, offset]);
          const cache = this.pages.get(slot);
          let page;
          if (cache?.api === api && cache.page.generation === stamp.generation) page = cache.page;
          else page = await api.getDrawerProjectionPage({ nodeKey: key, offset, limit: 50, generation: stamp.generation });
          if (!active2()) return;
          const currentApi = host.ownerDocument.defaultView.__keywordIndexPluginApi || window.__keywordIndexPluginApi;
          if (currentApi !== api || page?.status !== "ready" || api.getDrawerProjectionGeneration({ nodeKey: key })?.generation !== page.generation) {
            drawError(page?.status === "identity-incomplete" ? "\u90E8\u5206\u62BD\u5C49\u8EAB\u4EFD\u5C1A\u672A\u5C31\u7EEA" : "\u62BD\u5C49\u6765\u6E90\u5DF2\u53D8\u5316");
            return;
          }
          this.pages.delete(slot);
          this.pages.set(slot, { api, page });
          if (this.pages.size > 40) this.pages.delete(this.pages.keys().next().value);
          host.replaceChildren();
          if (!page.nodes.length) return;
          showToggle(false);
          const nextParents = [...parents, key];
          for (const child of page.nodes) {
            const row = host.ownerDocument.createElement("div");
            row.className = "tft-drawer-row";
            host.append(row);
            this.button(row, child.label, () => this.screen.plugin.openMountedKeyword({ targetNodeKey: child.nodeKey }), "tft-drawer-label", "\u6253\u5F00\u6765\u6E90 \xB7 " + child.label);
            if (child.hasChildren && !nextParents.includes(child.nodeKey)) {
              const group = host.ownerDocument.createElement("div");
              group.className = "tft-drawer-children";
              row.append(group);
              this.source(group, relation, child.nodeKey, child.label, nextParents, false);
            }
          }
          const turn = (next) => {
            this.offsets.set(pref, next);
            render();
          };
          if (page.offset > 0) this.button(host, "\u4E0A\u4E00\u9875", () => turn(Math.max(0, page.offset - 50)), "tft-drawer-page");
          if (page.hasMore) this.button(host, "\u4E0B\u4E00\u9875", () => turn(page.nextOffset), "tft-drawer-page");
        } catch (error) {
          drawError("\u8BFB\u53D6\u62BD\u5C49\u5931\u8D25");
        }
      };
      this.waiting.set(host, load);
      this.observer.observe(host);
    };
    render();
  }
  message(host, message) {
    if (host.isConnected) host.append(host.ownerDocument.createTextNode(message));
  }
};

// src/tree-view.mjs
var import_obsidian = require("obsidian");

// src/tree-model.mjs
var treeKey = (kind, id) => kind + ":" + id;
var aliasPattern = /^[A-Z][\p{Script=Han}A-Za-z0-9]+$/u;
var active = (map) => Object.values(map || {}).filter((row) => row.status === "active");
var isoDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
var inclusive = (exclusive) => exclusive ? new Date(Date.parse(exclusive) - 864e5).toISOString().slice(0, 10) : "";
function checkDates(start, end) {
  if (start !== "" && !isoDay(start) || end !== "" && !isoDay(end)) throw Error("\u8BF7\u586B\u5199\u6709\u6548\u7684\u81EA\u7136\u65E5");
  if (start && end && start > end) throw Error("\u7ED3\u675F\u65E5\u671F\u987B\u4E0E\u5F00\u59CB\u540C\u65E5\u6216\u66F4\u665A");
}
function dayPointer(start, end, today) {
  if (!start || !end) return { ratio: null, label: start ? "\u672A\u5B9A\u7ED3\u675F\u65E5" : end ? "\u672A\u5B9A\u5F00\u59CB\u65E5" : "\u672A\u5B9A\u65E5\u671F" };
  if (today < start) return { ratio: 0, label: "\u5C1A\u672A\u5F00\u59CB" };
  if (today > end) return { ratio: 1, label: "\u5DF2\u8FC7\u7ED3\u675F\u65E5" };
  if (start === end) return { ratio: 0.5, label: "\u5C31\u5728\u4ECA\u5929" };
  const ratio = (Date.parse(today) - Date.parse(start)) / (Date.parse(end) - Date.parse(start));
  return { ratio, label: today === start ? "\u4ECA\u65E5\u5F00\u59CB" : today === end ? "\u4ECA\u65E5\u7ED3\u675F" : "\u4ECA\u5929 \xB7 " + Math.round(100 * ratio) + "%" };
}
function ancestors(nodes, id) {
  const path5 = [], seen = /* @__PURE__ */ new Set();
  while (id && nodes.has(id)) {
    if (seen.has(id)) throw Error("\u8282\u70B9\u4E0D\u80FD\u79FB\u5230\u81EA\u8EAB\u6216\u540E\u4EE3\u4E0B\u9762");
    seen.add(id);
    const n = nodes.get(id);
    path5.unshift(n);
    id = n.parent;
  }
  return path5;
}
function treeModel(store, p) {
  const nodes = /* @__PURE__ */ new Map(), flags = /* @__PURE__ */ new Map(), aliases = /* @__PURE__ */ new Map();
  const add = (kind, x, parent, start = "", end = "", title = x.title) => {
    const id = treeKey(kind, x.id);
    nodes.set(id, { id, kind, source: x.id, framework: x.frameworkId || x.id, originalParent: parent, references: [], parent, title, start: start || "", end: inclusive(end), description: x.description || x.acceptance || "" });
  };
  for (const x of active(p.frameworksById)) add("framework", x, "", x.startDate, x.endDateExclusive);
  const inFrame = (x) => nodes.has(treeKey("framework", x.frameworkId));
  for (const x of active(p.frameworkItemsById).filter(inFrame)) add("item", x, treeKey("framework", x.frameworkId));
  for (const x of active(p.membershipsById).filter(inFrame)) add("direction", x, x.frameworkItemId ? treeKey("item", x.frameworkItemId) : treeKey("framework", x.frameworkId), x.planningStart, x.planningEndDateExclusive, x.lastKnownLabel);
  const placements = new Map(active(p.placementsById).map((x) => [x.outcomeId, x]));
  for (const x of active(p.outcomesById).filter(inFrame)) {
    const pl = placements.get(x.id);
    add("outcome", x, x.outlineParentId && p.outcomesById[x.outlineParentId]?.status === "active" ? treeKey("outcome", x.outlineParentId) : treeKey("direction", x.membershipId), pl?.startDate, pl?.endDateExclusive);
  }
  for (const x of active(p.outcomesById)) {
    const n = nodes.get(treeKey("outcome", x.id)), direction = treeKey("direction", x.membershipId);
    if (n && direction !== n.originalParent && nodes.has(direction)) n.references.push(direction);
  }
  for (const rel of active(p.relationsById)) {
    const a = nodes.get(treeKey("outcome", rel.sourceOutcomeId)), b = nodes.get(treeKey("outcome", rel.targetOutcomeId));
    if (a && b) {
      a.references.push(b.id);
      b.references.push(a.id);
    }
  }
  for (const x of active(p.frameworkMilestonesById).filter(inFrame)) {
    const id = treeKey("milestone", x.id);
    flags.set(id, { id, source: x.id, framework: x.frameworkId, title: x.achievement, date: x.targetDate, targets: [] });
  }
  for (const b of active(p.frameworkMilestoneBindingsById)) {
    flags.get(treeKey("milestone", b.milestoneId))?.targets.push(treeKey(b.targetType === "membership" ? "direction" : "outcome", b.targetId));
  }
  const extras = /* @__PURE__ */ new Map();
  const archivedRoots = /* @__PURE__ */ new Set();
  const events = Object.values(store.frameworkEventsById || {}).filter((e) => e.type.startsWith("tree-")).sort((a, b) => a.ordinal - b.ordinal);
  if (events.length && ![6, 7].includes(store.schemaVersion)) throw Error("\u7EDF\u4E00\u6811\u4E8B\u4EF6\u9700\u8981\u65B0\u7248\u65F6\u95F4\u6846\u67B6");
  for (const e of events) {
    if (typeof e.key !== "string" || !e.key) throw Error("\u7EDF\u4E00\u6811\u4E8B\u4EF6\u7F3A\u5C11\u8EAB\u4EFD");
    switch (e.type) {
      case "tree-branch-archive": {
        if (store.schemaVersion !== 7 || typeof e.fields?.archived !== "boolean") throw Error("\u5F52\u6863\u5206\u652F\u4E8B\u4EF6\u65E0\u6548");
        if (e.fields.archived) archivedRoots.add(e.key);
        else archivedRoots.delete(e.key);
        break;
      }
      case "tree-node": {
        const x = e.fields;
        if (!x || !Object.keys(x).every((k) => ["title", "parent", "start", "end", "description", "owner"].includes(k)) || Object.values(x).some((v) => typeof v !== "string")) throw Error("\u8282\u70B9\u5B57\u6BB5\u65E0\u6548");
        if ("title" in x && !x.title.trim()) throw Error("\u8282\u70B9\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
        if ("start" in x !== "end" in x) throw Error("\u65E5\u671F\u5B57\u6BB5\u4E0D\u5B8C\u6574");
        if ("start" in x) checkDates(x.start, x.end);
        if (!nodes.has(e.key) && e.key.startsWith("node:")) {
          if (!x.title || !Object.hasOwn(x, "parent")) throw Error("\u65B0\u8282\u70B9\u4FE1\u606F\u4E0D\u5B8C\u6574");
          nodes.set(e.key, { id: e.key, kind: "node", source: e.key, framework: x.owner || "", title: "", parent: "", description: "", start: "", end: "" });
        }
        const n = nodes.get(e.key);
        if (n) Object.assign(n, x);
        break;
      }
      case "tree-partial-clear": {
        const n = nodes.get(e.key);
        if (n && n.kind === "outcome") {
          const pl = placements.get(n.source);
          n.start = pl?.startDate || "";
          n.end = inclusive(pl?.endDateExclusive);
        }
        break;
      }
      case "tree-flag-extra":
        if (!Array.isArray(e.fields?.targets) || e.fields.targets.some((k) => typeof k !== "string")) throw Error("\u65E7\u91CC\u7A0B\u7891\u4F4D\u7F6E\u65E0\u6548");
        extras.set(e.key, e.fields.targets);
        break;
      case "tree-alias":
        if (typeof e.value !== "string" || e.value && !aliasPattern.test(e.value)) throw Error("\u4E49\u540D\u683C\u5F0F\u65E0\u6548");
        aliases.set(e.key, e.value);
        break;
      case "tree-flag": {
        const f = e.fields;
        if (!f || typeof f.title !== "string" || !f.title.trim() || !Array.isArray(f.targets) || f.targets.some((k) => typeof k !== "string" || !k) || new Set(f.targets).size !== f.targets.length) throw Error("\u91CC\u7A0B\u7891\u724C\u5185\u5BB9\u65E0\u6548");
        checkDates("", f.date);
        if (e.key.startsWith("flag:")) flags.set(e.key, { id: e.key, ...f });
        else if (flags.has(e.key)) Object.assign(flags.get(e.key), f);
        break;
      }
      default:
        throw Error("\u672A\u77E5\u7684\u65F6\u95F4\u6846\u67B6\u6811\u4E8B\u4EF6");
    }
  }
  for (const [key, ids] of extras) if (flags.has(key)) flags.get(key).targets.push(...ids.filter((id) => nodes.has(id)));
  for (const n of nodes.values()) {
    if (n.kind === "outcome" && placements.has(n.source)) {
      const pl = placements.get(n.source);
      n.start = pl.startDate;
      n.end = inclusive(pl.endDateExclusive);
    }
    if (n.parent && !nodes.has(n.parent)) n.parent = nodes.has(treeKey("framework", n.framework)) ? treeKey("framework", n.framework) : "";
  }
  for (const n of nodes.values()) {
    const branch = ancestors(nodes, n.id);
    n.archivedBy = branch.find((a) => archivedRoots.has(a.id))?.id || "";
  }
  return { nodes, flags, aliases };
}

// src/temporal-engine.mjs
var import_node_crypto = require("node:crypto");
var STORE_SCHEMA_VERSION = 2;
var LOCAL_DIRECTION_SCHEMA_VERSION = 3;
var CUSTOM_FRAME_SCHEMA_VERSION = 4;
var RETAINED_DIRECTION_HISTORY_SCHEMA_VERSION = 5;
var LEGACY_STORE_SCHEMA_VERSION = 1;
var EVENT_BUCKETS = [
  "frameworkEventsById",
  "membershipEventsById",
  "outcomeEventsById",
  "placementEventsById",
  "relationEventsById",
  "gatePolicyEventsById",
  "completionEventsById",
  "coverageEventsById"
];
var TIME_SCALES = ["year", "quarter", "month", "week"];
var RELATION_TYPES = ["precedes", "requires", "contributes_to"];
var EVENT_PREFIX = {
  frameworkEventsById: "fw_evt",
  membershipEventsById: "member_evt",
  outcomeEventsById: "outcome_evt",
  placementEventsById: "place_evt",
  relationEventsById: "relation_evt",
  gatePolicyEventsById: "gate_evt",
  completionEventsById: "complete_evt",
  coverageEventsById: "coverage_evt"
};
function stableId(prefix) {
  return `${prefix}_${(0, import_node_crypto.randomUUID)().replaceAll("-", "")}`;
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function hashValue(value) {
  return (0, import_node_crypto.createHash)("sha256").update(JSON.stringify(value)).digest("hex").toUpperCase();
}
function localDate(date = /* @__PURE__ */ new Date()) {
  const offset = date.getTimezoneOffset() * 6e4;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}
function createEmptyStore(createdAt = nowIso()) {
  return {
    schemaVersion: STORE_SCHEMA_VERSION,
    storeId: stableId("temporal_store"),
    revision: 0,
    nextEventOrdinal: 1,
    createdAt,
    updatedAt: createdAt,
    timezone: "Asia/Shanghai",
    calendar: "iso8601",
    policyVersion: 1,
    frameworkEventsById: {},
    membershipEventsById: {},
    outcomeEventsById: {},
    placementEventsById: {},
    relationEventsById: {},
    gatePolicyEventsById: {},
    completionEventsById: {},
    coverageEventsById: {}
  };
}
function baseSchema(store) {
  return [6, 7].includes(store.schemaVersion) ? store.treeBaseVersion : store.schemaVersion;
}
function setBaseSchema(store, version) {
  if ([6, 7].includes(store.schemaVersion)) store.treeBaseVersion = version;
  else store.schemaVersion = version;
}
function enableTreeSchema(store) {
  if (![6, 7].includes(store.schemaVersion)) {
    store.treeBaseVersion = store.schemaVersion;
    store.schemaVersion = 6;
  }
}
function ensureFrameworkItemSchema(store) {
  if (baseSchema(store) === LEGACY_STORE_SCHEMA_VERSION) setBaseSchema(store, STORE_SCHEMA_VERSION);
  if (![STORE_SCHEMA_VERSION, LOCAL_DIRECTION_SCHEMA_VERSION, CUSTOM_FRAME_SCHEMA_VERSION, RETAINED_DIRECTION_HISTORY_SCHEMA_VERSION].includes(baseSchema(store))) throw new Error("\u65F6\u95F4\u6846\u67B6 Store \u7248\u672C\u4E0D\u652F\u6301\u6846\u67B6\u6761\u76EE\u80FD\u529B");
}
function text(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}
function assertIsoDate(value, field) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) throw new Error(`${field} \u5FC5\u987B\u662F YYYY-MM-DD`);
  const parsed = /* @__PURE__ */ new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`${field} \u4E0D\u662F\u6709\u6548\u65E5\u671F`);
  return value;
}
function utcDate(value) {
  return /* @__PURE__ */ new Date(`${assertIsoDate(value, "date")}T00:00:00Z`);
}
function isoFromUtc(value) {
  return value.toISOString().slice(0, 10);
}
function addDays(value, days) {
  const date = utcDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return isoFromUtc(date);
}
function compareDate(left, right) {
  return String(left).localeCompare(String(right));
}
function daysBetween(startDate, endDateExclusive) {
  return Math.round((utcDate(endDateExclusive) - utcDate(startDate)) / 864e5);
}
function dateInTimezone(value, timezone) {
  const instant = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(instant.getTime())) throw new Error("invalid instant");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(instant);
  const read = (type) => parts.find((part) => part.type === type)?.value;
  return assertIsoDate(`${read("year")}-${read("month")}-${read("day")}`, "zoned date");
}
function milestoneProgress(milestone, options2 = {}) {
  try {
    const timezone = text(options2.timezone, "Asia/Shanghai");
    const startDate = dateInTimezone(milestone?.createdAt, timezone);
    const targetDate = assertIsoDate(milestone?.targetDate, "targetDate");
    const today = typeof options2.today === "string" ? assertIsoDate(options2.today, "today") : dateInTimezone(options2.today || /* @__PURE__ */ new Date(), timezone);
    if (compareDate(targetDate, startDate) < 0) return {
      available: true,
      state: "invalid-range",
      label: "\u786E\u7ACB\u65F6\u5DF2\u903E\u671F",
      startDate,
      targetDate,
      today,
      ratio: null,
      percent: null
    };
    const totalDays = daysBetween(startDate, targetDate);
    if (compareDate(today, startDate) < 0) return { available: true, state: "upcoming", label: "\u5C1A\u672A\u5F00\u59CB", startDate, targetDate, today, totalDays, elapsedDays: 0, ratio: 0, percent: 0 };
    if (compareDate(today, targetDate) > 0) return { available: true, state: "overdue", label: "\u5DF2\u5230\u671F\uFF0C\u5C1A\u672A\u81EA\u52A8\u5B8C\u6210", startDate, targetDate, today, totalDays, elapsedDays: totalDays, ratio: 1, percent: 100 };
    if (compareDate(today, targetDate) === 0) return { available: true, state: "due", label: "\u4ECA\u65E5\u5230\u671F", startDate, targetDate, today, totalDays, elapsedDays: totalDays, ratio: 1, percent: 100 };
    const elapsedDays = Math.max(0, Math.min(totalDays, daysBetween(startDate, today)));
    const ratio = totalDays > 0 ? elapsedDays / totalDays : 1;
    return { available: true, state: "active", label: "\u63A8\u8FDB\u4E2D", startDate, targetDate, today, totalDays, elapsedDays, ratio, percent: Math.round(ratio * 100) };
  } catch {
    return { available: false, state: "unavailable", label: "\u8FDB\u5EA6\u4E0D\u53EF\u7528", ratio: null, percent: null };
  }
}
function effectiveDueOn(placement) {
  return placement?.dueOn || (placement?.endDateExclusive ? addDays(placement.endDateExclusive, -1) : null);
}
function startOfScale(value, scale) {
  const date = utcDate(value);
  if (scale === "year") return `${date.getUTCFullYear()}-01-01`;
  if (scale === "quarter") {
    const month = Math.floor(date.getUTCMonth() / 3) * 3;
    return `${date.getUTCFullYear()}-${String(month + 1).padStart(2, "0")}-01`;
  }
  if (scale === "month") return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-01`;
  if (scale === "week") {
    const weekday = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() - weekday + 1);
    return isoFromUtc(date);
  }
  throw new Error(`\u4E0D\u652F\u6301\u7684\u65F6\u95F4\u5C3A\u5EA6\uFF1A${scale}`);
}
function advanceScale(value, scale) {
  const date = utcDate(value);
  if (scale === "year") date.setUTCFullYear(date.getUTCFullYear() + 1, 0, 1);
  else if (scale === "quarter") date.setUTCMonth(date.getUTCMonth() + 3, 1);
  else if (scale === "month") date.setUTCMonth(date.getUTCMonth() + 1, 1);
  else if (scale === "week") date.setUTCDate(date.getUTCDate() + 7);
  else throw new Error(`\u4E0D\u652F\u6301\u7684\u65F6\u95F4\u5C3A\u5EA6\uFF1A${scale}`);
  return isoFromUtc(date);
}
function isoWeekParts(value) {
  const date = utcDate(value);
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date - yearStart) / 864e5 + 1) / 7);
  return { year: date.getUTCFullYear(), week };
}
function timeBoxLabel(scale, startDate) {
  const date = utcDate(startDate);
  if (scale === "year") return `${date.getUTCFullYear()}\u5E74`;
  if (scale === "quarter") return `${date.getUTCFullYear()} Q${Math.floor(date.getUTCMonth() / 3) + 1}`;
  if (scale === "month") return `${date.getUTCFullYear()}\u5E74${date.getUTCMonth() + 1}\u6708`;
  const week = isoWeekParts(startDate);
  return `${week.year} W${String(week.week).padStart(2, "0")}`;
}
function canonicalTimeBox(scale, date, options2 = {}) {
  if (!TIME_SCALES.includes(scale)) throw new Error(`\u4E0D\u652F\u6301\u7684\u65F6\u95F4\u5C3A\u5EA6\uFF1A${scale}`);
  const startDate = startOfScale(date, scale);
  const endDateExclusive = advanceScale(startDate, scale);
  const timezone = text(options2.timezone, "Asia/Shanghai");
  const calendar = text(options2.calendar, "iso8601");
  const policyVersion = Number(options2.policyVersion || 1);
  return {
    id: `${timezone}|${calendar}|v${policyVersion}|${scale}|${startDate}|${endDateExclusive}`,
    scale,
    startDate,
    endDateExclusive,
    timezone,
    calendar,
    policyVersion,
    label: timeBoxLabel(scale, startDate)
  };
}
function buildTimeBoxes(startDate, endDateExclusive, scale, options2 = {}) {
  assertIsoDate(startDate, "startDate");
  assertIsoDate(endDateExclusive, "endDateExclusive");
  if (compareDate(startDate, endDateExclusive) >= 0) throw new Error("\u65F6\u95F4\u8303\u56F4\u5FC5\u987B\u5411\u672A\u6765\u5C55\u5F00");
  const boxes = [];
  let cursor = startOfScale(startDate, scale);
  let guard = 0;
  while (compareDate(cursor, endDateExclusive) < 0) {
    const box = canonicalTimeBox(scale, cursor, options2);
    if (compareDate(box.endDateExclusive, startDate) > 0) {
      boxes.push({
        ...box,
        visibleStartDate: compareDate(box.startDate, startDate) < 0 ? startDate : box.startDate,
        visibleEndDateExclusive: compareDate(box.endDateExclusive, endDateExclusive) > 0 ? endDateExclusive : box.endDateExclusive
      });
    }
    cursor = box.endDateExclusive;
    guard += 1;
    if (guard > 600) throw new Error("\u65F6\u95F4\u76D2\u6570\u91CF\u8D85\u8FC7\u5B89\u5168\u4E0A\u9650");
  }
  return boxes;
}
function nextFinerScale(scale) {
  const index = TIME_SCALES.indexOf(scale);
  return index < 0 || index === TIME_SCALES.length - 1 ? scale : TIME_SCALES[index + 1];
}
function intervalsOverlap(leftStart, leftEnd, rightStart, rightEnd) {
  return compareDate(leftStart, rightEnd) < 0 && compareDate(rightStart, leftEnd) < 0;
}
function intervalContains(parent, child) {
  return Boolean(parent && child) && compareDate(parent.startDate, child.startDate) <= 0 && compareDate(child.endDateExclusive, parent.endDateExclusive) <= 0;
}
function projectPlacementOnRail(parentPlacement, childPlacement) {
  const totalDays = Math.max(1, daysBetween(parentPlacement.startDate, parentPlacement.endDateExclusive));
  const rawStart = daysBetween(parentPlacement.startDate, childPlacement.startDate);
  const rawEnd = daysBetween(parentPlacement.startDate, childPlacement.endDateExclusive);
  const rawDue = daysBetween(parentPlacement.startDate, effectiveDueOn(childPlacement));
  const clampedStart = Math.max(0, Math.min(totalDays, rawStart));
  const clampedEnd = Math.max(0, Math.min(totalDays, rawEnd));
  const fullyLeft = rawEnd <= 0;
  const fullyRight = rawStart >= totalDays;
  let visibleStart = clampedStart;
  let visibleEnd = clampedEnd;
  if (fullyLeft) visibleEnd = Math.min(totalDays, 1);
  if (fullyRight) visibleStart = Math.max(0, totalDays - 1);
  if (visibleEnd <= visibleStart) visibleEnd = Math.min(totalDays, visibleStart + 1);
  return {
    totalDays,
    startRatio: visibleStart / totalDays,
    endRatio: visibleEnd / totalDays,
    dueRatio: Math.max(0, Math.min(totalDays, rawDue)) / totalDays,
    overflowLeft: rawStart < 0,
    overflowRight: rawEnd > totalDays,
    fullyOutside: fullyLeft || fullyRight,
    contained: rawStart >= 0 && rawEnd <= totalDays
  };
}
function fitPlacementWithinParent(parentPlacement, childPlacement) {
  const parentDays = daysBetween(parentPlacement.startDate, parentPlacement.endDateExclusive);
  const childDays = daysBetween(childPlacement.startDate, childPlacement.endDateExclusive);
  const duration = Math.max(1, Math.min(parentDays, childDays));
  let startDate = childPlacement.startDate;
  if (childDays >= parentDays) startDate = parentPlacement.startDate;
  else if (compareDate(startDate, parentPlacement.startDate) < 0) startDate = parentPlacement.startDate;
  else if (compareDate(addDays(startDate, duration), parentPlacement.endDateExclusive) > 0) startDate = addDays(parentPlacement.endDateExclusive, -duration);
  const endDateExclusive = addDays(startDate, duration);
  let dueOn = effectiveDueOn(childPlacement) || addDays(endDateExclusive, -1);
  if (compareDate(dueOn, startDate) < 0) dueOn = startDate;
  if (compareDate(dueOn, endDateExclusive) >= 0) dueOn = addDays(endDateExclusive, -1);
  return { ...childPlacement, startDate, endDateExclusive, dueOn };
}
function appendDomainEvent(store, bucket, type, payload = {}, options2 = {}) {
  if (!EVENT_BUCKETS.includes(bucket)) throw new Error(`\u672A\u77E5\u4E8B\u4EF6\u6876\uFF1A${bucket}`);
  if (!store[bucket] || typeof store[bucket] !== "object") throw new Error(`${bucket} \u4E0D\u5B58\u5728`);
  const createId = options2.createId || stableId;
  const eventId = options2.eventId || createId(EVENT_PREFIX[bucket]);
  if (store[bucket][eventId]) throw new Error(`\u4E8B\u4EF6 ID \u5DF2\u5B58\u5728\uFF1A${eventId}`);
  const clonedPayload = structuredClone(payload);
  if (options2.omitReason === true) delete clonedPayload.reason;
  const event2 = {
    id: eventId,
    type,
    commitRevision: Number(options2.commitRevision || store.revision + 1),
    ordinal: Number(store.nextEventOrdinal || 1),
    createdAt: options2.createdAt || nowIso(),
    ...options2.omitReason === true ? {} : { reason: text(payload.reason) },
    ...clonedPayload
  };
  store.nextEventOrdinal = event2.ordinal + 1;
  store[bucket][eventId] = event2;
  return event2;
}
function orderedEvents(store, bucket) {
  return Object.values(store[bucket] || {}).sort(
    (left, right) => Number(left.commitRevision) - Number(right.commitRevision) || Number(left.ordinal) - Number(right.ordinal) || String(left.id).localeCompare(String(right.id))
  );
}
function applyPatch(target, patch, allowed) {
  for (const key of allowed) if (Object.prototype.hasOwnProperty.call(patch || {}, key)) target[key] = structuredClone(patch[key]);
}
function reduceTemporalStore(store) {
  const projection = {
    localDirectionModel: baseSchema(store) >= LOCAL_DIRECTION_SCHEMA_VERSION,
    retainedDirectionHistory: baseSchema(store) >= RETAINED_DIRECTION_HISTORY_SCHEMA_VERSION,
    frameworksById: {},
    frameworkItemsById: {},
    frameworkMilestonesById: {},
    frameworkMilestoneBindingsById: {},
    membershipsById: {},
    outcomesById: {},
    placementsById: {},
    relationsById: {},
    gatePoliciesByOutcomeId: {},
    completionByOutcomeId: {},
    outcomeEffectivenessByOutcomeId: {},
    coverageById: {},
    diagnostics: []
  };
  const frameworkEvents = orderedEvents(store, "frameworkEventsById");
  for (const event2 of frameworkEvents) {
    if (event2.type === "create") {
      projection.frameworksById[event2.frameworkId] = {
        id: event2.frameworkId,
        title: event2.title,
        startDate: event2.startDate,
        endDateExclusive: event2.endDateExclusive,
        timezone: event2.timezone,
        calendar: event2.calendar,
        policyVersion: event2.policyVersion,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
    } else if (["revise", "archive", "restore"].includes(event2.type)) {
      const current = projection.frameworksById[event2.frameworkId];
      if (!current) continue;
      if (event2.type === "revise") applyPatch(current, event2.patch, ["title", "startDate", "endDateExclusive", "policyVersion"]);
      if (event2.type === "archive") current.status = "archived";
      if (event2.type === "restore") current.status = "active";
      current.updatedAt = event2.createdAt;
    } else if (event2.type === "item-create") {
      projection.frameworkItemsById[event2.frameworkItemId] = {
        id: event2.frameworkItemId,
        frameworkId: event2.frameworkId,
        title: event2.title,
        description: event2.description || "",
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
    } else if (["item-revise", "item-archive", "item-restore"].includes(event2.type)) {
      const current = projection.frameworkItemsById[event2.frameworkItemId];
      if (!current) continue;
      if (event2.type === "item-revise") applyPatch(current, event2.patch, ["title", "description"]);
      if (event2.type === "item-archive") current.status = "archived";
      if (event2.type === "item-restore") current.status = "active";
      current.updatedAt = event2.createdAt;
    } else if (event2.type === "milestone-create") {
      projection.frameworkMilestonesById[event2.milestoneId] = {
        id: event2.milestoneId,
        frameworkId: event2.frameworkId,
        frameworkItemId: event2.frameworkItemId,
        targetDate: event2.targetDate,
        achievement: event2.achievement,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
    } else if (["milestone-revise", "milestone-archive", "milestone-restore"].includes(event2.type)) {
      const current = projection.frameworkMilestonesById[event2.milestoneId];
      if (!current) continue;
      if (event2.type === "milestone-revise") applyPatch(current, event2.patch, ["targetDate", "achievement"]);
      if (event2.type === "milestone-archive") current.status = "archived";
      if (event2.type === "milestone-restore") current.status = "active";
      current.updatedAt = event2.createdAt;
    } else if (event2.type === "milestone-bind") {
      projection.frameworkMilestoneBindingsById[event2.bindingId] = {
        id: event2.bindingId,
        frameworkId: event2.frameworkId,
        milestoneId: event2.milestoneId,
        targetType: event2.targetType,
        targetId: event2.targetId,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
    } else if (event2.type === "milestone-unbind") {
      const current = projection.frameworkMilestoneBindingsById[event2.bindingId];
      if (!current) continue;
      current.status = "unbound";
      current.updatedAt = event2.createdAt;
    }
  }
  for (const event2 of orderedEvents(store, "membershipEventsById")) {
    if (event2.type === "admit" || event2.type === "direction-create") {
      projection.membershipsById[event2.membershipId] = {
        id: event2.membershipId,
        frameworkId: event2.frameworkId,
        primaryRef: event2.type === "direction-create" ? null : structuredClone(event2.primaryRef),
        localDirection: event2.type === "direction-create",
        description: event2.description || "",
        labelAtCreation: event2.labelAtCreation,
        lastKnownLabel: event2.lastKnownLabel || event2.labelAtCreation,
        planningStart: event2.planningStart,
        planningEndDateExclusive: event2.planningEndDateExclusive,
        status: "active",
        sourceState: "fresh",
        frameworkItemId: event2.frameworkItemId || null,
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
      continue;
    }
    const current = projection.membershipsById[event2.membershipId];
    if (!current) continue;
    if (event2.type === "direction-localize") {
      current.primaryRef = null;
      current.localDirection = true;
      current.sourceState = "local";
    }
    if (event2.type === "direction-revise") applyPatch(current, event2.patch, ["lastKnownLabel", "description"]);
    if (event2.type === "revise-window") applyPatch(current, event2.patch, ["planningStart", "planningEndDateExclusive"]);
    if (event2.type === "refresh-label") applyPatch(current, event2.patch, ["lastKnownLabel", "sourceState"]);
    if (event2.type === "mark-source-unknown") current.sourceState = "unknown";
    if (event2.type === "assign-framework-item") current.frameworkItemId = event2.frameworkItemId || null;
    if (event2.type === "exit") {
      current.status = "exited";
      current.exitReason = event2.reason;
      current.exitedAt = event2.createdAt;
    }
    if (event2.type === "reinstate") {
      current.status = "active";
      current.exitReason = "";
      current.exitedAt = null;
      applyPatch(current, event2.patch, ["lastKnownLabel", "sourceState", "planningStart", "planningEndDateExclusive"]);
    }
    current.updatedAt = event2.createdAt;
  }
  for (const event2 of orderedEvents(store, "outcomeEventsById")) {
    if (event2.type === "create") {
      projection.outcomesById[event2.outcomeId] = {
        id: event2.outcomeId,
        frameworkId: event2.frameworkId,
        membershipId: event2.membershipId,
        title: event2.title,
        acceptance: event2.acceptance || "",
        outcomeKind: event2.outcomeKind || "outcome",
        outlineParentId: event2.outlineParentId || null,
        supersedesOutcomeId: event2.supersedesOutcomeId || null,
        status: "active",
        labelAtCreation: event2.labelAtCreation || event2.title,
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
      continue;
    }
    if (event2.type === "effect-set") {
      const current2 = projection.outcomesById[event2.outcomeId];
      if (!current2) {
        projection.diagnostics.push(`${event2.id}: outcome effectiveness target missing`);
        continue;
      }
      if (typeof event2.effective !== "boolean") {
        projection.diagnostics.push(`${event2.id}: outcome effectiveness must be boolean`);
        continue;
      }
      projection.outcomeEffectivenessByOutcomeId[event2.outcomeId] = {
        effective: event2.effective,
        eventId: event2.id,
        updatedAt: event2.createdAt
      };
      continue;
    }
    const current = projection.outcomesById[event2.outcomeId];
    if (!current) continue;
    let recognized = true;
    if (event2.type === "revise") applyPatch(current, event2.patch, ["title", "acceptance"]);
    else if (event2.type === "link-parent") current.outlineParentId = event2.outlineParentId || null;
    else if (event2.type === "archive") current.status = "archived";
    else if (event2.type === "restore") current.status = "active";
    else recognized = false;
    if (recognized) current.updatedAt = event2.createdAt;
  }
  for (const event2 of orderedEvents(store, "placementEventsById")) {
    if (event2.type === "place") {
      projection.placementsById[event2.placementId] = {
        id: event2.placementId,
        frameworkId: event2.frameworkId,
        outcomeId: event2.outcomeId,
        mode: event2.mode || "interval",
        startDate: event2.startDate,
        endDateExclusive: event2.endDateExclusive,
        dueOn: event2.dueOn || null,
        declaredScale: event2.declaredScale,
        homeTimeBoxRef: structuredClone(event2.homeTimeBoxRef),
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
      continue;
    }
    const current = projection.placementsById[event2.placementId];
    if (!current) continue;
    if (event2.type === "move" || event2.type === "resize") applyPatch(current, event2.patch, ["mode", "startDate", "endDateExclusive", "dueOn", "declaredScale", "homeTimeBoxRef"]);
    if (event2.type === "unassign") current.status = "unassigned";
    if (event2.type === "restore") current.status = "active";
    current.updatedAt = event2.createdAt;
  }
  for (const event2 of orderedEvents(store, "relationEventsById")) {
    if (event2.type === "add") {
      if (event2.supersedesRelationId && projection.relationsById[event2.supersedesRelationId]) {
        projection.relationsById[event2.supersedesRelationId].status = "superseded";
      }
      projection.relationsById[event2.relationId] = {
        id: event2.relationId,
        frameworkId: event2.frameworkId,
        sourceOutcomeId: event2.sourceOutcomeId,
        targetOutcomeId: event2.targetOutcomeId,
        relationType: event2.relationType,
        supersedesRelationId: event2.supersedesRelationId || null,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
      continue;
    }
    const current = projection.relationsById[event2.relationId];
    if (!current) continue;
    if (event2.type === "revoke") current.status = "revoked";
    current.updatedAt = event2.createdAt;
  }
  for (const event2 of orderedEvents(store, "gatePolicyEventsById")) {
    if (event2.type !== "set" || baseSchema(store) >= LOCAL_DIRECTION_SCHEMA_VERSION) continue;
    projection.gatePoliciesByOutcomeId[event2.outcomeId] = {
      outcomeId: event2.outcomeId,
      mode: event2.mode,
      threshold: event2.mode === "threshold_count" ? Number(event2.threshold) : null,
      eventId: event2.id,
      updatedAt: event2.createdAt
    };
  }
  for (const event2 of orderedEvents(store, "completionEventsById")) {
    if (event2.type === "paint") {
      projection.completionByOutcomeId[event2.outcomeId] = {
        painted: true,
        completedOn: event2.completedOn,
        evidence: event2.evidence || "",
        note: event2.note || "",
        eventId: event2.id,
        updatedAt: event2.createdAt
      };
    }
    if (event2.type === "unpaint") {
      projection.completionByOutcomeId[event2.outcomeId] = {
        painted: false,
        reason: event2.reason,
        eventId: event2.id,
        updatedAt: event2.createdAt
      };
    }
  }
  for (const event2 of orderedEvents(store, "coverageEventsById")) {
    if (event2.type === "decide") {
      if (event2.supersedesCoverageId && projection.coverageById[event2.supersedesCoverageId]) {
        projection.coverageById[event2.supersedesCoverageId].status = "superseded";
      }
      projection.coverageById[event2.coverageId] = {
        id: event2.coverageId,
        frameworkId: event2.frameworkId,
        membershipId: event2.membershipId,
        timeBoxRef: structuredClone(event2.timeBoxRef),
        policyVersion: event2.policyVersion,
        decision: event2.decision,
        reason: event2.reason,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
      continue;
    }
    const current = projection.coverageById[event2.coverageId];
    if (!current) continue;
    if (event2.type === "revoke") current.status = "revoked";
    current.updatedAt = event2.createdAt;
  }
  reduceCustomFrames(projection, frameworkEvents);
  projection.diagnostics = [...projection.diagnostics, ...validateProjection(projection)];
  return projection;
}
function activeValues(map) {
  return Object.values(map || {}).filter((item) => item.status === "active");
}
function hasCycle(nodes, edges) {
  const adjacency = new Map(nodes.map((node) => [node, []]));
  for (const [source, target] of edges) {
    if (!adjacency.has(source)) adjacency.set(source, []);
    adjacency.get(source).push(target);
  }
  const visiting = /* @__PURE__ */ new Set();
  const visited = /* @__PURE__ */ new Set();
  const visit = (node) => {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;
    visiting.add(node);
    for (const target of adjacency.get(node) || []) if (visit(target)) return true;
    visiting.delete(node);
    visited.add(node);
    return false;
  };
  return [...adjacency.keys()].some((node) => visit(node));
}
function validateProjection(projection) {
  const errors = [];
  const outcomes = projection.outcomesById || {};
  const activeOutcomes = activeValues(outcomes);
  const frameworkIds = new Set(Object.keys(projection.frameworksById || {}));
  const membershipIds = new Set(Object.keys(projection.membershipsById || {}));
  const itemIds = new Set(Object.keys(projection.frameworkItemsById || {}));
  const membershipIdentityOwners = /* @__PURE__ */ new Map();
  for (const membership of Object.values(projection.membershipsById || {})) {
    let identityKey = null;
    try {
      identityKey = membership.localDirection === true && membership.primaryRef === null ? `${membership.frameworkId}|local|${membership.id}` : `${membership.frameworkId}|${primaryRefKey(membership.primaryRef)}`;
    } catch {
      errors.push(`${membership.id}: invalid primary reference`);
    }
    const existing = identityKey ? membershipIdentityOwners.get(identityKey) : null;
    if (existing) errors.push(`${membership.id}: duplicate lifetime membership identity (${existing})`);
    else if (identityKey) membershipIdentityOwners.set(identityKey, membership.id);
    const ownedOutcomes = Object.values(outcomes).filter((outcome) => outcome.membershipId === membership.id);
    const activeCoverage = activeValues(projection.coverageById).filter((coverage) => coverage.membershipId === membership.id);
    if (membership.status === "exited" && ownedOutcomes.some((outcome) => !projection.retainedDirectionHistory || outcome.status !== "archived")) errors.push(`${membership.id}: exited membership has outcomes`);
    if (membership.status === "exited" && activeCoverage.length) errors.push(`${membership.id}: exited membership has active coverage`);
    if (membership.status === "active" && membership.frameworkItemId) {
      const item = projection.frameworkItemsById[membership.frameworkItemId];
      if (!item || item.status !== "active" || item.frameworkId !== membership.frameworkId) errors.push(`${membership.id}: invalid framework item assignment`);
    }
  }
  for (const item of Object.values(projection.frameworkItemsById || {})) {
    if (!frameworkIds.has(item.frameworkId)) errors.push(`${item.id}: framework item framework missing`);
  }
  for (const milestone of Object.values(projection.frameworkMilestonesById || {})) {
    const item = projection.frameworkItemsById[milestone.frameworkItemId];
    const framework = projection.frameworksById[milestone.frameworkId];
    if (!item || item.frameworkId !== milestone.frameworkId) errors.push(`${milestone.id}: milestone framework item mismatch`);
    if (!framework) errors.push(`${milestone.id}: milestone framework missing`);
    if (milestone.status === "active" && framework && (compareDate(milestone.targetDate, framework.startDate) < 0 || compareDate(milestone.targetDate, framework.endDateExclusive) >= 0)) {
      errors.push(`${milestone.id}: active milestone outside framework boundary`);
    }
  }
  for (const binding of Object.values(projection.frameworkMilestoneBindingsById || {})) {
    const milestone = projection.frameworkMilestonesById[binding.milestoneId];
    const target = binding.targetType === "membership" ? projection.membershipsById[binding.targetId] : projection.outcomesById[binding.targetId];
    if (!["membership", "outcome"].includes(binding.targetType)) errors.push(`${binding.id}: milestone binding target type invalid`);
    if (!milestone || milestone.frameworkId !== binding.frameworkId) errors.push(`${binding.id}: milestone binding history milestone invalid`);
    if (!target || target.frameworkId !== binding.frameworkId) errors.push(`${binding.id}: milestone binding history target invalid`);
  }
  const bindingTuples = /* @__PURE__ */ new Set();
  const bindingTargets = /* @__PURE__ */ new Map();
  for (const binding of activeValues(projection.frameworkMilestoneBindingsById)) {
    const milestone = projection.frameworkMilestonesById[binding.milestoneId];
    if (!milestone || milestone.status !== "active" || milestone.frameworkId !== binding.frameworkId) errors.push(`${binding.id}: invalid active milestone binding`);
    const target = binding.targetType === "membership" ? projection.membershipsById[binding.targetId] : projection.outcomesById[binding.targetId];
    if (!target || target.status !== "active" || target.frameworkId !== binding.frameworkId) errors.push(`${binding.id}: active binding target invalid`);
    const membership = binding.targetType === "membership" ? target : projection.membershipsById[target?.membershipId];
    if (membership && milestone && membership.frameworkItemId !== milestone.frameworkItemId) errors.push(`${binding.id}: binding target belongs to another framework item`);
    const tuple = `${binding.milestoneId}|${binding.targetType}|${binding.targetId}`;
    if (bindingTuples.has(tuple)) errors.push(`${binding.id}: duplicate active milestone binding`);
    bindingTuples.add(tuple);
    const targetKey = `${binding.targetType}|${binding.targetId}`;
    const existingTargetBinding = bindingTargets.get(targetKey);
    if (existingTargetBinding) errors.push(`${binding.id}: target has multiple active milestone bindings (${existingTargetBinding})`);
    else bindingTargets.set(targetKey, binding.id);
  }
  for (const outcome of Object.values(outcomes)) {
    if (!frameworkIds.has(outcome.frameworkId)) errors.push(`${outcome.id}: framework missing`);
    if (!membershipIds.has(outcome.membershipId)) errors.push(`${outcome.id}: membership missing`);
    if (!["outcome", "stage_gate"].includes(outcome.outcomeKind)) errors.push(`${outcome.id}: invalid outcomeKind`);
    if (outcome.outlineParentId) {
      const parent = outcomes[outcome.outlineParentId];
      if (!parent) errors.push(`${outcome.id}: outline parent missing`);
      else if (parent.frameworkId !== outcome.frameworkId) errors.push(`${outcome.id}: outline parent belongs to another framework`);
      else if (parent.id === outcome.id) errors.push(`${outcome.id}: self parent`);
    }
  }
  const parentEdges = activeOutcomes.filter((outcome) => outcome.outlineParentId).map((outcome) => [outcome.outlineParentId, outcome.id]);
  if (hasCycle(activeOutcomes.map((outcome) => outcome.id), parentEdges)) errors.push("outcome outline contains a cycle");
  const activePlacements = activeValues(projection.placementsById);
  const placementOwner = /* @__PURE__ */ new Map();
  for (const placement of activePlacements) {
    const outcome = outcomes[placement.outcomeId];
    if (!outcome) errors.push(`${placement.id}: outcome missing`);
    else if (outcome.frameworkId !== placement.frameworkId) errors.push(`${placement.id}: framework mismatch`);
    if (!TIME_SCALES.includes(placement.declaredScale)) errors.push(`${placement.id}: invalid declaredScale`);
    if (!placement.homeTimeBoxRef?.id || placement.homeTimeBoxRef.scale !== placement.declaredScale) errors.push(`${placement.id}: invalid homeTimeBoxRef`);
    if (compareDate(placement.startDate, placement.endDateExclusive) >= 0) errors.push(`${placement.id}: invalid date range`);
    const existing = placementOwner.get(placement.outcomeId);
    if (existing) errors.push(`${placement.outcomeId}: multiple active placements (${existing}, ${placement.id})`);
    placementOwner.set(placement.outcomeId, placement.id);
  }
  const relationEdgesByType = new Map(RELATION_TYPES.map((type) => [type, []]));
  for (const relation of activeValues(projection.relationsById)) {
    const source = outcomes[relation.sourceOutcomeId];
    const target = outcomes[relation.targetOutcomeId];
    if (!RELATION_TYPES.includes(relation.relationType)) errors.push(`${relation.id}: invalid relation type`);
    if (!source || !target) errors.push(`${relation.id}: relation endpoint missing`);
    else {
      if (source.id === target.id) errors.push(`${relation.id}: self relation`);
      if (source.frameworkId !== relation.frameworkId || target.frameworkId !== relation.frameworkId) errors.push(`${relation.id}: cross-framework relation`);
      if (relation.relationType === "contributes_to" && target.outcomeKind !== "stage_gate") errors.push(`${relation.id}: contributes_to target must be a stage gate`);
    }
    if (relationEdgesByType.has(relation.relationType)) relationEdgesByType.get(relation.relationType).push([relation.sourceOutcomeId, relation.targetOutcomeId]);
  }
  for (const [relationType, edges] of relationEdgesByType) {
    if (hasCycle(activeOutcomes.map((outcome) => outcome.id), edges)) errors.push(`${relationType} relations contain a cycle`);
  }
  for (const [outcomeId, policy] of Object.entries(projection.gatePoliciesByOutcomeId || {})) {
    const outcome = outcomes[outcomeId];
    if (!outcome || outcome.outcomeKind !== "stage_gate") errors.push(`${outcomeId}: gate policy target is not a stage gate`);
    if (!["all", "threshold_count"].includes(policy.mode)) errors.push(`${outcomeId}: invalid gate policy`);
    const contributorCount = activeValues(projection.relationsById).filter((relation) => relation.relationType === "contributes_to" && relation.targetOutcomeId === outcomeId).length;
    if (contributorCount === 0) errors.push(`${outcomeId}: stage gate has no contributors`);
    if (policy.mode === "threshold_count" && (!Number.isInteger(policy.threshold) || policy.threshold < 1 || policy.threshold > contributorCount)) {
      errors.push(`${outcomeId}: invalid threshold`);
    }
  }
  const coverageKeys = /* @__PURE__ */ new Set();
  for (const coverage of activeValues(projection.coverageById)) {
    const membership = projection.membershipsById[coverage.membershipId];
    if (!membership || membership.frameworkId !== coverage.frameworkId) errors.push(`${coverage.id}: coverage membership mismatch`);
    const box = coverage.timeBoxRef;
    if (!box?.id || !box.startDate || !box.endDateExclusive || !TIME_SCALES.includes(box.scale)) errors.push(`${coverage.id}: invalid coverage TimeBox`);
    const key = `${coverage.frameworkId}|${coverage.membershipId}|${box?.id}`;
    if (coverageKeys.has(key)) errors.push(`${coverage.id}: duplicate active coverage decision`);
    coverageKeys.add(key);
    const conflict = activePlacements.some((placement) => {
      const outcome = outcomes[placement.outcomeId];
      return outcome?.membershipId === coverage.membershipId && placement.frameworkId === coverage.frameworkId && box?.startDate && intervalsOverlap(placement.startDate, placement.endDateExclusive, box.startDate, box.endDateExclusive);
    });
    if (conflict) errors.push(`${coverage.id}: no-deployment conflicts with an active placement`);
  }
  return errors;
}
function assertValidStore(store) {
  if (!store || ![LEGACY_STORE_SCHEMA_VERSION, STORE_SCHEMA_VERSION, LOCAL_DIRECTION_SCHEMA_VERSION, CUSTOM_FRAME_SCHEMA_VERSION, RETAINED_DIRECTION_HISTORY_SCHEMA_VERSION].includes(baseSchema(store))) throw new Error("Temporal Framework store schema \u4E0D\u517C\u5BB9");
  if (baseSchema(store) < LOCAL_DIRECTION_SCHEMA_VERSION && Object.values(store.membershipEventsById || {}).some((event2) => event2.type.startsWith("direction-"))) throw new Error("\u81EA\u6CBB\u65B9\u5411\u4E8B\u4EF6\u9700\u8981 v3 Store");
  if (baseSchema(store) === LEGACY_STORE_SCHEMA_VERSION) {
    const v2FrameworkEvents = Object.values(store.frameworkEventsById || {}).some((event2) => String(event2.type).startsWith("item-") || String(event2.type).startsWith("milestone-"));
    const v2MembershipEvents = Object.values(store.membershipEventsById || {}).some((event2) => event2.type === "assign-framework-item" || event2.frameworkItemId);
    const v2OutcomeEvents = Object.values(store.outcomeEventsById || {}).some((event2) => event2.type === "effect-set");
    if (v2FrameworkEvents || v2MembershipEvents || v2OutcomeEvents) throw new Error("v1 Store \u4E0D\u5141\u8BB8\u5305\u542B\u6846\u67B6\u6761\u76EE\u6216\u6B63\u5728\u751F\u6548\u4E8B\u4EF6");
  }
  if (baseSchema(store) < CUSTOM_FRAME_SCHEMA_VERSION && Object.values(store.frameworkEventsById || {}).some((event2) => String(event2.type).startsWith("custom-frame-"))) throw new Error("\u81EA\u5B9A\u4E49\u65F6\u95F4\u5E27\u4E8B\u4EF6\u9700\u8981 v4 Store");
  if (!Number.isInteger(store.revision) || store.revision < 0) throw new Error("store revision \u65E0\u6548");
  if (!Number.isInteger(store.nextEventOrdinal) || store.nextEventOrdinal < 1) throw new Error("event ordinal \u65E0\u6548");
  for (const bucket of EVENT_BUCKETS) if (!store[bucket] || typeof store[bucket] !== "object" || Array.isArray(store[bucket])) throw new Error(`${bucket} \u65E0\u6548`);
  const projection = reduceTemporalStore(store);
  if (projection.diagnostics.length) throw new Error(projection.diagnostics.slice(0, 8).join("; "));
  if (baseSchema(store) >= LOCAL_DIRECTION_SCHEMA_VERSION) {
    if (Object.values(projection.membershipsById).some((item) => item.localDirection !== true || item.primaryRef !== null || !text(item.lastKnownLabel))) throw new Error("v3 \u4E0A\u5C42\u7EA7\u65B9\u5411\u8EAB\u4EFD\u65E0\u6548");
    if (activeValues(projection.relationsById).length) throw new Error("v3 \u4E0D\u652F\u6301\u6210\u679C\u95F4\u5148\u540E\u6216\u524D\u7F6E\u5173\u7CFB");
  }
  if ([6, 7].includes(store.schemaVersion) || Object.values(store.frameworkEventsById).some((e) => e.type.startsWith("tree-"))) treeModel(store, projection);
  return store;
}
function projectLocalDirections(store) {
  const projection = reduceTemporalStore(store);
  projection.localDirectionModel = true;
  for (const direction of Object.values(projection.membershipsById)) {
    direction.primaryRef = null;
    direction.localDirection = true;
    direction.sourceState = "local";
  }
  for (const relation of Object.values(projection.relationsById)) if (relation.status === "active") relation.status = "retired";
  projection.gatePoliciesByOutcomeId = {};
  return projection;
}
function migrateLocalDirections(store, options2 = {}) {
  assertValidStore(store);
  if (baseSchema(store) >= LOCAL_DIRECTION_SCHEMA_VERSION) return false;
  const projection = reduceTemporalStore(store);
  setBaseSchema(store, LOCAL_DIRECTION_SCHEMA_VERSION);
  for (const direction of Object.values(projection.membershipsById)) appendDomainEvent(store, "membershipEventsById", "direction-localize", { membershipId: direction.id }, options2);
  for (const relation of activeValues(projection.relationsById)) revokeOutcomeRelation(store, { relationId: relation.id, reason: "\u65F6\u95F4\u6846\u67B6\u7B80\u5316\uFF1A\u9000\u5F79\u6210\u679C\u95F4\u5173\u7CFB" }, options2);
  return true;
}
function createDirection(store, input, options2 = {}) {
  const title = text(input.title);
  if (!title) throw new Error("\u8BF7\u586B\u5199\u4E0A\u5C42\u7EA7\u65B9\u5411\u540D\u79F0");
  const projection = reduceTemporalStore(store);
  const framework = projection.frameworksById[input.frameworkId];
  if (!framework || framework.status !== "active") throw new Error("\u65F6\u95F4\u6846\u67B6\u4E0D\u53EF\u7528");
  const membershipId = options2.membershipId || stableId("direction");
  if (projection.membershipsById[membershipId]) throw new Error("\u65B9\u5411 ID \u5DF2\u4F7F\u7528");
  if (input.frameworkItemId && projection.frameworkItemsById[input.frameworkItemId]?.frameworkId !== framework.id) throw new Error("\u6846\u67B6\u6761\u76EE\u4E0D\u5C5E\u4E8E\u5F53\u524D\u6846\u67B6");
  migrateLocalDirections(store, options2);
  appendDomainEvent(store, "membershipEventsById", "direction-create", {
    membershipId,
    frameworkId: framework.id,
    labelAtCreation: title,
    lastKnownLabel: title,
    description: text(input.description),
    frameworkItemId: input.frameworkItemId || null,
    planningStart: framework.startDate,
    planningEndDateExclusive: framework.endDateExclusive
  }, options2);
  return membershipId;
}
function reviseDirection(store, input, options2 = {}) {
  const direction = reduceTemporalStore(store).membershipsById[input.membershipId];
  if (!direction || direction.status !== "active") throw new Error("\u4E0A\u5C42\u7EA7\u65B9\u5411\u4E0D\u5B58\u5728");
  const title = text(input.title);
  if (!title) throw new Error("\u8BF7\u586B\u5199\u4E0A\u5C42\u7EA7\u65B9\u5411\u540D\u79F0");
  migrateLocalDirections(store, options2);
  appendDomainEvent(store, "membershipEventsById", "direction-revise", { membershipId: direction.id, patch: { lastKnownLabel: title, description: text(input.description) } }, options2);
}
function completeAndRemoveOutcome(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const outcome = projection.outcomesById[input.outcomeId];
  if (!outcome || outcome.status !== "active") throw new Error("\u6210\u679C\u5DF2\u7ECF\u79FB\u9664\u6216\u4E0D\u5B58\u5728");
  migrateLocalDirections(store, options2);
  const parent = projection.outcomesById[outcome.outlineParentId];
  for (const child of activeValues(projection.outcomesById).filter((item) => item.outlineParentId === outcome.id)) {
    const parentId = parent?.status === "active" && parent.membershipId === child.membershipId ? parent.id : null;
    appendDomainEvent(store, "outcomeEventsById", "link-parent", { outcomeId: child.id, outlineParentId: parentId, reason: "\u7236\u6210\u679C\u5B8C\u6210\uFF0C\u4FDD\u7559\u5B50\u6210\u679C" }, options2);
  }
  for (const binding of activeValues(projection.frameworkMilestoneBindingsById).filter((item) => item.targetType === "outcome" && item.targetId === outcome.id)) unbindFrameworkMilestone(store, { bindingId: binding.id, reason: "\u6210\u679C\u5B8C\u6210\u79FB\u9664" }, options2);
  archiveOutcome(store, { outcomeId: outcome.id, reason: "\u5B8C\u6210\u5E76\u79FB\u9664" }, options2);
}
function restoreRemovedOutcome(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const outcome = projection.outcomesById[input.outcomeId];
  if (!outcome || outcome.status !== "archived") throw new Error("\u6210\u679C\u672A\u88AB\u79FB\u9664");
  if (projection.membershipsById[outcome.membershipId]?.status !== "active") throw new Error("\u8BF7\u5148\u4ECE\u201C\u5DF2\u79FB\u51FA\u65B9\u5411\u201D\u6062\u590D\u8BE5\u6210\u679C\u6240\u5C5E\u65B9\u5411\uFF0C\u518D\u6062\u590D\u6210\u679C");
  migrateLocalDirections(store, options2);
  if (outcome.outlineParentId && projection.outcomesById[outcome.outlineParentId]?.status !== "active") {
    appendDomainEvent(store, "outcomeEventsById", "link-parent", { outcomeId: outcome.id, outlineParentId: null, reason: "\u6062\u590D\u6210\u679C\uFF1A\u539F\u7236\u6210\u679C\u4E0D\u53EF\u7528\uFF0C\u4FDD\u7559\u5728\u539F\u65B9\u5411\u4E0B" }, options2);
  }
  appendDomainEvent(store, "outcomeEventsById", "restore", { outcomeId: outcome.id, reason: "\u6062\u590D\u79FB\u9664\u7684\u6210\u679C\uFF08\u65F6\u95F4\u53EF\u91CD\u65B0\u5B89\u6392\uFF09" }, options2);
}
function normalizePrimaryRef(value = {}) {
  const providerId = text(value.providerId || value.sourcePlugin);
  const domain = text(value.domain || value.sourceType);
  const sourceScope = text(value.sourceScope || value.sourceNotePath);
  const sourceKey = text(value.sourceKey || value.sourceId || value.nodeId);
  const identityVersion = Number(value.identityVersion || 1);
  if (!providerId || !domain || !sourceScope || !sourceKey || !Number.isInteger(identityVersion) || identityVersion < 1) {
    throw new Error("\u4E3B\u952E\u8EAB\u4EFD\u7F3A\u5C11 provider/domain/sourceScope/sourceKey/identityVersion");
  }
  return { providerId, domain, sourceScope, sourceKey, identityVersion };
}
function primaryRefKey(primaryRef) {
  const normalized = normalizePrimaryRef(primaryRef);
  return `${normalized.providerId}|${normalized.domain}|${normalized.sourceScope}|${normalized.sourceKey}|v${normalized.identityVersion}`;
}
function activeTemporalRelations(projection) {
  return activeValues(projection.relationsById).filter((relation) => {
    const source = projection.outcomesById[relation.sourceOutcomeId];
    const target = projection.outcomesById[relation.targetOutcomeId];
    return source?.status === "active" && target?.status === "active";
  });
}
function compareVisiblePlacements(projection, left, right) {
  const leftOutcome = projection.outcomesById[left.outcomeId];
  const rightOutcome = projection.outcomesById[right.outcomeId];
  return compareDate(left.startDate, right.startDate) || compareDate(left.endDateExclusive, right.endDateExclusive) || (leftOutcome?.title || "").localeCompare(rightOutcome?.title || "", "zh-CN") || left.outcomeId.localeCompare(right.outcomeId);
}
function compareMilestoneEntries(left, right) {
  return compareDate(left.targetDate, right.targetDate) || left.achievement.localeCompare(right.achievement, "zh-CN") || left.milestoneId.localeCompare(right.milestoneId);
}
function buildMembershipMilestoneOrderIndex(projection) {
  const memberships = projection.membershipsById || {};
  const outcomes = projection.outcomesById || {};
  const milestones = projection.frameworkMilestonesById || {};
  const milestonesByMembershipId = /* @__PURE__ */ new Map();
  for (const binding of activeValues(projection.frameworkMilestoneBindingsById)) {
    const milestone = milestones[binding.milestoneId];
    if (!milestone || milestone.id !== binding.milestoneId || milestone.status !== "active" || milestone.frameworkId !== binding.frameworkId) continue;
    let membership = null;
    if (binding.targetType === "membership") {
      membership = memberships[binding.targetId];
      if (!membership || membership.id !== binding.targetId) continue;
    } else if (binding.targetType === "outcome") {
      const outcome = outcomes[binding.targetId];
      if (!outcome || outcome.status !== "active" || outcome.id !== binding.targetId) continue;
      membership = memberships[outcome.membershipId];
      if (!membership || membership.id !== outcome.membershipId || outcome.frameworkId !== membership.frameworkId) continue;
    } else {
      continue;
    }
    const frameworkItem = projection.frameworkItemsById?.[membership.frameworkItemId];
    if (membership.status !== "active" || membership.frameworkId !== binding.frameworkId || !membership.frameworkItemId || !frameworkItem || frameworkItem.id !== membership.frameworkItemId || frameworkItem.status !== "active" || frameworkItem.frameworkId !== membership.frameworkId || membership.frameworkItemId !== milestone.frameworkItemId) continue;
    if (!milestonesByMembershipId.has(membership.id)) milestonesByMembershipId.set(membership.id, /* @__PURE__ */ new Map());
    milestonesByMembershipId.get(membership.id).set(milestone.id, {
      milestoneId: milestone.id,
      targetDate: milestone.targetDate,
      achievement: milestone.achievement || ""
    });
  }
  const index = {};
  for (const membership of activeValues(memberships)) {
    index[membership.id] = [...milestonesByMembershipId.get(membership.id)?.values() || []].sort(compareMilestoneEntries);
  }
  return index;
}
function compareMembershipsByMilestoneOrder(milestoneOrderIndex, leftMembershipId, rightMembershipId, fallback = () => 0) {
  const leftSequence = milestoneOrderIndex?.[leftMembershipId] || [];
  const rightSequence = milestoneOrderIndex?.[rightMembershipId] || [];
  const sharedLength = Math.min(leftSequence.length, rightSequence.length);
  for (let index = 0; index < sharedLength; index += 1) {
    const comparison = compareDate(leftSequence[index].targetDate, rightSequence[index].targetDate);
    if (comparison) return comparison;
  }
  if (leftSequence.length !== rightSequence.length) {
    if (!leftSequence.length) return 1;
    if (!rightSequence.length) return -1;
    return leftSequence.length - rightSequence.length;
  }
  return typeof fallback === "function" ? fallback() : 0;
}
function buildFrameworkItemMilestoneOrderIndex(projection) {
  const index = {};
  const items = projection.frameworkItemsById || {};
  for (const item of activeValues(items)) index[item.id] = [];
  for (const milestone of activeValues(projection.frameworkMilestonesById)) {
    const item = items[milestone.frameworkItemId];
    if (!item || item.status !== "active" || item.frameworkId !== milestone.frameworkId) continue;
    index[item.id].push({
      milestoneId: milestone.id,
      targetDate: milestone.targetDate,
      achievement: milestone.achievement || ""
    });
  }
  for (const sequence of Object.values(index)) sequence.sort(compareMilestoneEntries);
  return index;
}
function buildTimeOutcomeStructureGroups(projection, placements, milestoneOrderIndex = null) {
  const grouped = /* @__PURE__ */ new Map();
  for (const placement of placements || []) {
    const outcome = projection.outcomesById[placement.outcomeId];
    if (!outcome || outcome.id !== placement.outcomeId || outcome.status !== "active") continue;
    const membership = projection.membershipsById[outcome.membershipId];
    if (!membership || membership.id !== outcome.membershipId || membership.status !== "active" || membership.frameworkId !== outcome.frameworkId) continue;
    if (membership.frameworkItemId) {
      const item = projection.frameworkItemsById?.[membership.frameworkItemId];
      if (!item || item.id !== membership.frameworkItemId || item.status !== "active" || item.frameworkId !== membership.frameworkId) continue;
    }
    if (!grouped.has(outcome.membershipId)) grouped.set(outcome.membershipId, []);
    grouped.get(outcome.membershipId).push(placement);
  }
  const groups = [...grouped.entries()].map(([membershipId, groupPlacements]) => {
    const membership = projection.membershipsById[membershipId];
    groupPlacements.sort((left, right) => compareVisiblePlacements(projection, left, right));
    return {
      membershipId,
      domain: membership?.primaryRef?.domain || "unknown",
      label: membership?.lastKnownLabel || membership?.labelAtCreation || "\u5931\u8054\u4E3B\u952E",
      firstStartDate: groupPlacements[0]?.startDate || "9999-12-31",
      placements: groupPlacements
    };
  });
  const orderIndex = milestoneOrderIndex || buildMembershipMilestoneOrderIndex(projection);
  groups.sort((left, right) => compareMembershipsByMilestoneOrder(orderIndex, left.membershipId, right.membershipId, () => compareDate(left.firstStartDate, right.firstStartDate) || left.label.localeCompare(right.label, "zh-CN") || left.membershipId.localeCompare(right.membershipId)));
  return groups;
}
function buildTimeFrameworkItemGroups(projection, placements) {
  const itemGroups = /* @__PURE__ */ new Map();
  const membershipOrderIndex = buildMembershipMilestoneOrderIndex(projection);
  const itemOrderIndex = buildFrameworkItemMilestoneOrderIndex(projection);
  for (const placement of placements || []) {
    const outcome = projection.outcomesById?.[placement.outcomeId];
    if (!outcome || outcome.id !== placement.outcomeId || outcome.status !== "active") continue;
    const membership = projection.membershipsById?.[outcome.membershipId];
    if (!membership || membership.id !== outcome.membershipId || membership.status !== "active" || membership.frameworkId !== outcome.frameworkId) continue;
    if (membership.frameworkItemId) {
      const item = projection.frameworkItemsById?.[membership.frameworkItemId];
      if (!item || item.id !== membership.frameworkItemId || item.status !== "active" || item.frameworkId !== membership.frameworkId) continue;
    }
    const key = membership.frameworkItemId || "__unassigned__";
    if (!itemGroups.has(key)) itemGroups.set(key, {
      key,
      frameworkItemId: membership.frameworkItemId || null,
      item: membership.frameworkItemId ? projection.frameworkItemsById?.[membership.frameworkItemId] || null : null,
      placements: []
    });
    itemGroups.get(key).placements.push(placement);
  }
  const groups = [...itemGroups.values()].map((group) => {
    const firstStartDate = group.placements.reduce((earliest, placement) => compareDate(placement.startDate, earliest) < 0 ? placement.startDate : earliest, "9999-12-31");
    return {
      ...group,
      firstStartDate,
      firstMilestoneDate: group.item?.status === "active" ? itemOrderIndex[group.item.id]?.[0]?.targetDate || null : null,
      memberships: buildTimeOutcomeStructureGroups(projection, group.placements, membershipOrderIndex)
    };
  });
  groups.sort((left, right) => {
    if (!left.frameworkItemId && !right.frameworkItemId) return 0;
    if (!left.frameworkItemId) return 1;
    if (!right.frameworkItemId) return -1;
    if (left.firstMilestoneDate && !right.firstMilestoneDate) return -1;
    if (!left.firstMilestoneDate && right.firstMilestoneDate) return 1;
    return (left.firstMilestoneDate && right.firstMilestoneDate ? compareDate(left.firstMilestoneDate, right.firstMilestoneDate) : 0) || compareDate(left.firstStartDate, right.firstStartDate) || (left.item?.title || "").localeCompare(right.item?.title || "", "zh-CN") || left.key.localeCompare(right.key);
  });
  return groups;
}
function buildLocalOutcomeForest(projection, placements, membershipId = null) {
  const placementByOutcomeId = {};
  for (const placement of placements || []) {
    if (projection.outcomesById[placement.outcomeId]?.status === "active") placementByOutcomeId[placement.outcomeId] = placement;
  }
  const visibleIds = new Set(Object.keys(placementByOutcomeId));
  const childrenByParentId = {};
  for (const outcomeId of visibleIds) {
    const outcome = projection.outcomesById[outcomeId];
    const parent = projection.outcomesById[outcome.outlineParentId];
    const parentId = visibleIds.has(outcome.outlineParentId) && (!membershipId || parent?.membershipId === membershipId) ? outcome.outlineParentId : null;
    const key = parentId || "__root__";
    if (!childrenByParentId[key]) childrenByParentId[key] = [];
    childrenByParentId[key].push(outcomeId);
  }
  const compareOutcomeIds = (leftId, rightId) => compareVisiblePlacements(projection, placementByOutcomeId[leftId], placementByOutcomeId[rightId]);
  for (const childIds of Object.values(childrenByParentId)) childIds.sort(compareOutcomeIds);
  return { placementByOutcomeId, childrenByParentId, visibleOutcomeIds: [...visibleIds] };
}
function buildMembershipOutcomeTree(projection, membershipId, options2 = {}) {
  const diagnostics = [];
  const diagnosticKeys = /* @__PURE__ */ new Set();
  const addDiagnostic = (diagnostic) => {
    const key = `${diagnostic.code}:${diagnostic.outcomeId || ""}:${diagnostic.parentId || ""}:${(diagnostic.outcomeIds || []).join(",")}`;
    if (diagnosticKeys.has(key)) return;
    diagnosticKeys.add(key);
    if (diagnostics.length < 100) diagnostics.push(diagnostic);
    else if (!diagnosticKeys.has("OUTCOME_TREE_DIAGNOSTICS_TRUNCATED")) {
      diagnosticKeys.add("OUTCOME_TREE_DIAGNOSTICS_TRUNCATED");
      diagnostics.push({ code: "OUTCOME_TREE_DIAGNOSTICS_TRUNCATED", message: "\u6210\u679C\u6811\u8BCA\u65AD\u8D85\u8FC7 100 \u6761\uFF0C\u5DF2\u622A\u65AD\u663E\u793A\u3002" });
    }
  };
  const empty = () => ({
    membershipId,
    nodesById: {},
    childrenByParentId: { __root__: [] },
    visibleOutcomeIds: [],
    selectedOutcomeIds: [],
    contextOutcomeIds: [],
    externalParentsByOutcomeId: {},
    diagnostics
  });
  const membership = projection?.membershipsById?.[membershipId];
  if (!membership || membership.id !== membershipId || membership.status !== "active" || !membership.frameworkId) {
    addDiagnostic({ code: "OUTCOME_TREE_MEMBERSHIP_INVALID", outcomeId: null, membershipId, message: "\u4E3B\u952E\u8EAB\u4EFD\u65E0\u6548\uFF0C\u6210\u679C\u6811\u5DF2\u505C\u6B62\u6295\u5F71\u3002" });
    return empty();
  }
  const framework = projection?.frameworksById?.[membership.frameworkId];
  if (!framework || framework.id !== membership.frameworkId || framework.status !== "active") {
    addDiagnostic({ code: "OUTCOME_TREE_FRAMEWORK_INVALID", outcomeId: null, membershipId, frameworkId: membership.frameworkId, message: "\u65F6\u95F4\u6846\u67B6\u8EAB\u4EFD\u65E0\u6548\uFF0C\u6210\u679C\u6811\u5DF2\u505C\u6B62\u6295\u5F71\u3002" });
    return empty();
  }
  const nodesById = {};
  for (const [dictionaryId, outcome] of Object.entries(projection?.outcomesById || {})) {
    if (!outcome || outcome.membershipId !== membershipId || outcome.status !== "active") continue;
    if (!outcome.id || dictionaryId !== outcome.id) {
      addDiagnostic({ code: "OUTCOME_TREE_IDENTITY_INVALID", outcomeId: outcome.id || dictionaryId, membershipId, message: "\u6210\u679C\u5B57\u5178\u8EAB\u4EFD\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u4ECE\u6811\u6295\u5F71\u6392\u9664\u3002" });
      continue;
    }
    if (outcome.frameworkId !== membership.frameworkId) {
      addDiagnostic({ code: "OUTCOME_TREE_FRAMEWORK_MISMATCH", outcomeId: outcome.id, membershipId, message: "\u6210\u679C\u4E0E\u4E3B\u952E\u4E0D\u5C5E\u4E8E\u540C\u4E00\u65F6\u95F4\u6846\u67B6\uFF0C\u5DF2\u4ECE\u6811\u6295\u5F71\u6392\u9664\u3002" });
      continue;
    }
    nodesById[outcome.id] = outcome;
  }
  const compareOutcomeIds = (leftId, rightId) => {
    const leftTitle = String(nodesById[leftId]?.title || "").normalize("NFKC").trim();
    const rightTitle = String(nodesById[rightId]?.title || "").normalize("NFKC").trim();
    return leftTitle.localeCompare(rightTitle, "zh-CN", { numeric: true, sensitivity: "base" }) || leftId.localeCompare(rightId, "en");
  };
  const requestedSelection = Array.isArray(options2.selectedOutcomeIds) ? [...new Set(options2.selectedOutcomeIds.filter((id) => typeof id === "string"))] : null;
  const selectedIds = (requestedSelection || Object.keys(nodesById)).filter((id) => Boolean(nodesById[id])).sort(compareOutcomeIds);
  const selectedSet = new Set(selectedIds);
  const visibleSet = new Set(selectedIds);
  const closureResolved = /* @__PURE__ */ new Set();
  if (requestedSelection) {
    for (const selectedId of selectedIds) {
      let cursor = nodesById[selectedId];
      const localPath = [];
      const localSeen = /* @__PURE__ */ new Set();
      while (cursor && !closureResolved.has(cursor.id)) {
        if (localSeen.has(cursor.id)) break;
        localSeen.add(cursor.id);
        localPath.push(cursor.id);
        const parentId = cursor.outlineParentId;
        if (!parentId) break;
        const parent = nodesById[parentId];
        if (!parent) break;
        visibleSet.add(parentId);
        cursor = parent;
      }
      for (const id of localPath) closureResolved.add(id);
    }
  }
  const externalParentsByOutcomeId = {};
  const parentById = /* @__PURE__ */ new Map();
  const sortedVisibleIds = [...visibleSet].sort(compareOutcomeIds);
  for (const outcomeId of sortedVisibleIds) {
    const outcome = nodesById[outcomeId];
    const parentId = outcome?.outlineParentId || null;
    if (!parentId) {
      parentById.set(outcomeId, null);
      continue;
    }
    if (visibleSet.has(parentId) && nodesById[parentId]) {
      parentById.set(outcomeId, parentId);
      continue;
    }
    parentById.set(outcomeId, null);
    const rawParent = projection?.outcomesById?.[parentId] || null;
    let reason = "missing";
    if (!rawParent) reason = "missing";
    else if (rawParent.status !== "active") reason = "archived";
    else if (rawParent?.membershipId !== membershipId) reason = "cross-membership";
    else if (rawParent?.frameworkId !== membership.frameworkId) reason = "cross-framework";
    else if (rawParent?.id !== parentId) reason = "identity-invalid";
    externalParentsByOutcomeId[outcomeId] = { reason, parentId, parent: rawParent };
    addDiagnostic({
      code: `OUTCOME_TREE_PARENT_${reason.toUpperCase().replace(/-/g, "_")}`,
      outcomeId,
      parentId,
      message: reason === "cross-membership" ? "\u7236\u6210\u679C\u4F4D\u4E8E\u5176\u4ED6\u4E3B\u952E\uFF0C\u5F53\u524D\u6210\u679C\u4F5C\u4E3A\u672C\u5730\u4E3B\u6839\u663E\u793A\u3002" : "\u7236\u6210\u679C\u4E0D\u53EF\u7528\u4E8E\u5F53\u524D\u6811\uFF0C\u5F53\u524D\u6210\u679C\u4F5C\u4E3A\u672C\u5730\u4E3B\u6839\u663E\u793A\u3002"
    });
  }
  const findCycle = () => {
    const resolved = /* @__PURE__ */ new Set();
    for (const startId of [...sortedVisibleIds].sort((left, right) => left.localeCompare(right, "en"))) {
      if (resolved.has(startId)) continue;
      const path5 = [];
      const position = /* @__PURE__ */ new Map();
      let cursorId = startId;
      while (cursorId && !resolved.has(cursorId)) {
        if (position.has(cursorId)) return path5.slice(position.get(cursorId));
        position.set(cursorId, path5.length);
        path5.push(cursorId);
        cursorId = parentById.get(cursorId) || null;
      }
      for (const id of path5) resolved.add(id);
    }
    return null;
  };
  let cycle = findCycle();
  while (cycle?.length) {
    const cutId = [...cycle].sort((left, right) => left.localeCompare(right, "en"))[0];
    const parentId = parentById.get(cutId) || null;
    parentById.set(cutId, null);
    externalParentsByOutcomeId[cutId] = { reason: "cycle-cut", parentId, parent: projection?.outcomesById?.[parentId] || null };
    addDiagnostic({ code: "OUTCOME_TREE_CYCLE", outcomeId: cutId, parentId, outcomeIds: [...cycle].sort((left, right) => left.localeCompare(right, "en")), message: "\u68C0\u6D4B\u5230\u6210\u679C\u7236\u5B50\u5FAA\u73AF\uFF0C\u5DF2\u5728\u53EA\u8BFB\u6295\u5F71\u4E2D\u786E\u5B9A\u6027\u5207\u65AD\u3002" });
    cycle = findCycle();
  }
  const childrenByParentId = { __root__: [] };
  for (const outcomeId of sortedVisibleIds) {
    const parentId = parentById.get(outcomeId) || null;
    const key = parentId || "__root__";
    if (!childrenByParentId[key]) childrenByParentId[key] = [];
    childrenByParentId[key].push(outcomeId);
  }
  for (const childIds of Object.values(childrenByParentId)) childIds.sort(compareOutcomeIds);
  const contextOutcomeIds = sortedVisibleIds.filter((id) => !selectedSet.has(id));
  return {
    membershipId,
    nodesById: Object.fromEntries(sortedVisibleIds.map((id) => [id, nodesById[id]])),
    childrenByParentId,
    visibleOutcomeIds: sortedVisibleIds,
    selectedOutcomeIds: selectedIds,
    contextOutcomeIds,
    externalParentsByOutcomeId,
    diagnostics
  };
}
function membershipOutcomeIdsOverlappingTimeBox(projection, membershipId, timeBox) {
  const membership = projection?.membershipsById?.[membershipId];
  if (!membership || membership.id !== membershipId || membership.status !== "active" || !membership.frameworkId || !timeBox?.id) return [];
  const framework = projection?.frameworksById?.[membership.frameworkId];
  if (!framework || framework.id !== membership.frameworkId || framework.status !== "active") return [];
  try {
    assertIsoDate(timeBox.startDate, "timeBox.startDate");
    assertIsoDate(timeBox.endDateExclusive, "timeBox.endDateExclusive");
    if (compareDate(timeBox.startDate, timeBox.endDateExclusive) >= 0) return [];
  } catch {
    return [];
  }
  const eligibleOutcomeIds = new Set(Object.entries(projection?.outcomesById || {}).flatMap(([dictionaryId, outcome]) => {
    if (!outcome || dictionaryId !== outcome.id || outcome.status !== "active") return [];
    if (outcome.membershipId !== membershipId || outcome.frameworkId !== membership.frameworkId) return [];
    return [outcome.id];
  }));
  const placementsByOutcomeId = /* @__PURE__ */ new Map();
  const invalidOutcomeIds = /* @__PURE__ */ new Set();
  for (const [dictionaryId, placement] of Object.entries(projection?.placementsById || {})) {
    if (!placement || dictionaryId !== placement.id || placement.status !== "active" || !eligibleOutcomeIds.has(placement.outcomeId)) continue;
    if (placement.frameworkId !== membership.frameworkId) continue;
    try {
      assertIsoDate(placement.startDate, "placement.startDate");
      assertIsoDate(placement.endDateExclusive, "placement.endDateExclusive");
      if (compareDate(placement.startDate, placement.endDateExclusive) >= 0) continue;
    } catch {
      continue;
    }
    if (placementsByOutcomeId.has(placement.outcomeId)) {
      invalidOutcomeIds.add(placement.outcomeId);
      continue;
    }
    placementsByOutcomeId.set(placement.outcomeId, placement);
  }
  return [...eligibleOutcomeIds].filter((outcomeId) => !invalidOutcomeIds.has(outcomeId) && placementOverlapsBox(placementsByOutcomeId.get(outcomeId), timeBox)).sort((left, right) => left.localeCompare(right, "en"));
}
function buildTimeBoxPlacementSelection(projection, frameworkId, timeBox, options2 = {}) {
  const empty = () => ({
    frameworkId,
    timeBoxId: timeBox?.id || null,
    placements: [],
    placementByOutcomeId: {},
    selectedOutcomeIds: [],
    invalidOutcomeIds: []
  });
  const framework = projection?.frameworksById?.[frameworkId];
  if (!framework || framework.id !== frameworkId || framework.status !== "active" || !timeBox?.id) return empty();
  try {
    assertIsoDate(timeBox.startDate, "timeBox.startDate");
    assertIsoDate(timeBox.endDateExclusive, "timeBox.endDateExclusive");
    if (compareDate(timeBox.startDate, timeBox.endDateExclusive) >= 0) return empty();
  } catch {
    return empty();
  }
  const allowedOutcomeIds = options2.allowedOutcomeIds == null ? null : new Set(options2.allowedOutcomeIds);
  const eligibleOutcomesById = /* @__PURE__ */ new Map();
  for (const [dictionaryId, outcome] of Object.entries(projection?.outcomesById || {})) {
    if (!outcome || dictionaryId !== outcome.id || outcome.status !== "active" || outcome.frameworkId !== frameworkId) continue;
    const membership = projection?.membershipsById?.[outcome.membershipId];
    if (!membership || membership.id !== outcome.membershipId || membership.status !== "active" || membership.frameworkId !== frameworkId) continue;
    eligibleOutcomesById.set(outcome.id, outcome);
  }
  const placementByOutcomeId = /* @__PURE__ */ new Map();
  const seenActiveOutcomeIds = /* @__PURE__ */ new Set();
  const invalidOutcomeIds = /* @__PURE__ */ new Set();
  for (const [dictionaryId, placement] of Object.entries(projection?.placementsById || {})) {
    if (!placement || placement.status !== "active" || !eligibleOutcomesById.has(placement.outcomeId)) continue;
    if (seenActiveOutcomeIds.has(placement.outcomeId)) invalidOutcomeIds.add(placement.outcomeId);
    seenActiveOutcomeIds.add(placement.outcomeId);
    if (dictionaryId !== placement.id || placement.frameworkId !== frameworkId) {
      invalidOutcomeIds.add(placement.outcomeId);
      continue;
    }
    try {
      assertIsoDate(placement.startDate, "placement.startDate");
      assertIsoDate(placement.endDateExclusive, "placement.endDateExclusive");
      if (compareDate(placement.startDate, placement.endDateExclusive) >= 0) {
        invalidOutcomeIds.add(placement.outcomeId);
        continue;
      }
    } catch {
      invalidOutcomeIds.add(placement.outcomeId);
      continue;
    }
    placementByOutcomeId.set(placement.outcomeId, placement);
  }
  const placements = [...eligibleOutcomesById.keys()].filter((outcomeId) => !invalidOutcomeIds.has(outcomeId)).filter((outcomeId) => allowedOutcomeIds == null || allowedOutcomeIds.has(outcomeId)).map((outcomeId) => placementByOutcomeId.get(outcomeId)).filter((placement) => placementOverlapsBox(placement, timeBox)).sort((left, right) => compareDate(left.startDate, right.startDate) || compareDate(left.endDateExclusive, right.endDateExclusive) || left.outcomeId.localeCompare(right.outcomeId, "en") || left.id.localeCompare(right.id, "en"));
  const selectedPlacementByOutcomeId = Object.fromEntries(placements.map((placement) => [placement.outcomeId, placement]));
  return {
    frameworkId,
    timeBoxId: timeBox.id,
    placements,
    placementByOutcomeId: selectedPlacementByOutcomeId,
    selectedOutcomeIds: placements.map((placement) => placement.outcomeId),
    invalidOutcomeIds: [...invalidOutcomeIds].sort((left, right) => left.localeCompare(right, "en"))
  };
}
function collectOutcomeTreeDescendantIds(childrenByParentId, outcomeId) {
  const ordered = [];
  const visited = /* @__PURE__ */ new Set([outcomeId]);
  const pending = [...childrenByParentId?.[outcomeId] || []].reverse();
  while (pending.length) {
    const childId = pending.pop();
    if (!childId || visited.has(childId)) continue;
    visited.add(childId);
    ordered.push(childId);
    const children = childrenByParentId?.[childId] || [];
    for (let index = children.length - 1; index >= 0; index -= 1) pending.push(children[index]);
  }
  return ordered;
}
function placementForCandidate(projection, outcomeId, candidate) {
  return candidate?.outcomeId === outcomeId ? candidate : outcomePlacement(projection, outcomeId);
}
function diagnosticKey(diagnostic) {
  return diagnostic.constraintId || [diagnostic.code, ...(diagnostic.outcomeIds || []).slice().sort(), diagnostic.relationId || ""].join("|");
}
function uniqueConstraintDiagnostics(diagnostics) {
  const unique = /* @__PURE__ */ new Map();
  for (const diagnostic of diagnostics) {
    const key = diagnosticKey(diagnostic);
    const current = unique.get(key);
    if (!current) {
      unique.set(key, {
        ...diagnostic,
        outcomeIds: [...new Set(diagnostic.outcomeIds || [])],
        adjustableOutcomeIds: [...new Set(diagnostic.adjustableOutcomeIds || [])]
      });
      continue;
    }
    current.outcomeIds = [.../* @__PURE__ */ new Set([...current.outcomeIds, ...diagnostic.outcomeIds || []])];
    current.adjustableOutcomeIds = [.../* @__PURE__ */ new Set([...current.adjustableOutcomeIds, ...diagnostic.adjustableOutcomeIds || []])];
    current.blocker = current.blocker || diagnostic.blocker;
  }
  return [...unique.values()];
}
function projectionWithPlacementCandidates(projection, candidates) {
  const jointProjection = structuredClone(projection);
  for (const candidate of candidates) {
    const current = outcomePlacement(jointProjection, candidate.outcomeId);
    const placementId = current?.id || candidate.id || `candidate_placement_${candidate.outcomeId}`;
    if (current && current.id !== placementId) delete jointProjection.placementsById[current.id];
    jointProjection.placementsById[placementId] = {
      ...structuredClone(current || {}),
      ...structuredClone(candidate),
      id: placementId,
      placementId,
      outcomeId: candidate.outcomeId,
      status: "active"
    };
  }
  return jointProjection;
}
function placementConstraintDiagnostics(projection, outcomeIds, options2 = {}) {
  const selected = new Set(outcomeIds || []);
  const includeUnavailableConstraints = options2.includeUnavailableConstraints !== false;
  const diagnostics = [];
  for (const outcomeId of selected) {
    const outcome = projection.outcomesById[outcomeId];
    const candidate = outcomePlacement(projection, outcomeId);
    if (!outcome || outcome.status !== "active" || !candidate) {
      diagnostics.push({
        code: "OUTCOME_OR_PLACEMENT_UNAVAILABLE",
        constraintType: "identity",
        constraintId: `identity:${outcomeId}`,
        outcomeIds: [outcomeId],
        adjustableOutcomeIds: [],
        blocker: true,
        message: "\u627E\u4E0D\u5230\u53EF\u8054\u5408\u8C03\u6574\u7684\u9636\u6BB5\u6210\u679C\u6216\u6709\u6548\u65F6\u95F4\u5B89\u6392"
      });
      continue;
    }
    if (outcome.outlineParentId) {
      const parent = projection.outcomesById[outcome.outlineParentId];
      const parentPlacement = outcomePlacement(projection, outcome.outlineParentId);
      if (!parent || parent.status !== "active") {
        diagnostics.push({
          code: "PARENT_UNAVAILABLE",
          constraintType: "containment",
          constraintId: `parent-unavailable:${outcome.id}:${outcome.outlineParentId}`,
          outcomeIds: [outcome.id, outcome.outlineParentId],
          adjustableOutcomeIds: [],
          blocker: true,
          message: "\u4E0A\u7EA7\u6210\u679C\u5DF2\u505C\u7528\u6216\u5931\u8054\uFF0C\u8BF7\u5148\u8C03\u6574\u6210\u679C\u5C42\u7EA7"
        });
      } else if (!parentPlacement) {
        diagnostics.push({
          code: "PARENT_PLACEMENT_MISSING",
          constraintType: "containment",
          constraintId: `parent-placement-missing:${parent.id}:${outcome.id}`,
          outcomeIds: [parent.id, outcome.id],
          adjustableOutcomeIds: [outcome.id],
          blocker: true,
          message: `\u4E0A\u7EA7\u6210\u679C\u201C${parent.title}\u201D\u5C1A\u672A\u5B89\u6392\u65F6\u95F4\uFF0C\u65E0\u6CD5\u52A0\u5165\u6ED1\u8F68`
        });
      } else if (!intervalContains(parentPlacement, candidate)) {
        diagnostics.push({
          code: "OUTCOME_CONTAINMENT",
          constraintType: "containment",
          constraintId: `containment:${parent.id}:${outcome.id}`,
          outcomeIds: [parent.id, outcome.id],
          adjustableOutcomeIds: [parent.id, outcome.id],
          blocker: false,
          message: `\u4E0A\u7EA7\u6210\u679C\u201C${parent.title}\u201D\u5FC5\u987B\u5B8C\u6574\u5305\u542B\u5B50\u6210\u679C\u201C${outcome.title}\u201D\u7684\u65F6\u95F4\u533A\u95F4`
        });
      }
    }
    const children = activeValues(projection.outcomesById).filter((item) => item.outlineParentId === outcome.id);
    for (const child of children) {
      const childPlacement = outcomePlacement(projection, child.id);
      if (!childPlacement) {
        if (includeUnavailableConstraints) {
          diagnostics.push({
            code: "CHILD_PLACEMENT_MISSING",
            constraintType: "containment",
            constraintId: `child-placement-missing:${outcome.id}:${child.id}`,
            outcomeIds: [outcome.id, child.id],
            adjustableOutcomeIds: [outcome.id],
            blocker: true,
            message: `\u5B50\u6210\u679C\u201C${child.title}\u201D\u5C1A\u672A\u5B89\u6392\u65F6\u95F4\uFF0C\u65E0\u6CD5\u52A0\u5165\u6ED1\u8F68`
          });
        }
        continue;
      }
      if (!intervalContains(candidate, childPlacement)) {
        diagnostics.push({
          code: "OUTCOME_CONTAINMENT",
          constraintType: "containment",
          constraintId: `containment:${outcome.id}:${child.id}`,
          outcomeIds: [outcome.id, child.id],
          adjustableOutcomeIds: [outcome.id, child.id],
          blocker: false,
          message: `\u4E0A\u7EA7\u6210\u679C\u201C${outcome.title}\u201D\u5FC5\u987B\u5B8C\u6574\u5305\u542B\u5B50\u6210\u679C\u201C${child.title}\u201D\u7684\u65F6\u95F4\u533A\u95F4`
        });
      }
    }
  }
  for (const relation of activeValues(projection.relationsById)) {
    if (!selected.has(relation.sourceOutcomeId) && !selected.has(relation.targetOutcomeId)) continue;
    const source = projection.outcomesById[relation.sourceOutcomeId];
    const target = projection.outcomesById[relation.targetOutcomeId];
    const unavailable = [source, target].filter((outcome) => !outcome || outcome.status !== "active");
    if (unavailable.length && includeUnavailableConstraints) {
      diagnostics.push({
        code: "RELATION_ENDPOINT_UNAVAILABLE",
        constraintType: "relation",
        constraintId: `relation-endpoint-unavailable:${relation.id}`,
        relationId: relation.id,
        outcomeIds: [relation.sourceOutcomeId, relation.targetOutcomeId],
        adjustableOutcomeIds: [],
        blocker: true,
        message: `\u5173\u7CFB\u201C${relation.id}\u201D\u8FDE\u63A5\u7684\u9636\u6BB5\u6210\u679C\u5DF2\u505C\u7528\u6216\u5931\u8054\uFF0C\u8BF7\u5148\u4FEE\u590D\u6216\u89E3\u9664\u8BE5\u5173\u7CFB`
      });
      continue;
    }
    const sourcePlacement = outcomePlacement(projection, relation.sourceOutcomeId);
    const targetPlacement = outcomePlacement(projection, relation.targetOutcomeId);
    if ((!sourcePlacement || !targetPlacement) && includeUnavailableConstraints) {
      const missingTitles = [sourcePlacement ? null : source.title, targetPlacement ? null : target.title].filter(Boolean);
      diagnostics.push({
        code: "RELATION_PLACEMENT_MISSING",
        constraintType: "relation",
        constraintId: `relation-placement-missing:${relation.id}`,
        relationId: relation.id,
        outcomeIds: [relation.sourceOutcomeId, relation.targetOutcomeId],
        adjustableOutcomeIds: [sourcePlacement ? relation.sourceOutcomeId : null, targetPlacement ? relation.targetOutcomeId : null].filter(Boolean),
        blocker: true,
        message: `\u5173\u7CFB\u7AEF\u70B9\u201C${missingTitles.join("\u3001")}\u201D\u5C1A\u672A\u5B89\u6392\u65F6\u95F4\uFF0C\u65E0\u6CD5\u52A0\u5165\u6ED1\u8F68`
      });
      continue;
    }
    if (!sourcePlacement || !targetPlacement) continue;
    const violation = temporalRelationViolationForPlacements(projection, relation, sourcePlacement, targetPlacement);
    if (!violation) continue;
    diagnostics.push({
      code: "TEMPORAL_RELATION",
      constraintType: "relation",
      constraintId: `relation:${relation.id}`,
      relationId: relation.id,
      outcomeIds: [relation.sourceOutcomeId, relation.targetOutcomeId],
      adjustableOutcomeIds: [sourcePlacement ? relation.sourceOutcomeId : null, targetPlacement ? relation.targetOutcomeId : null].filter(Boolean),
      blocker: false,
      message: violation
    });
  }
  return uniqueConstraintDiagnostics(diagnostics);
}
function temporalRelationViolation(projection, relation, candidate = null) {
  const source = projection.outcomesById[relation.sourceOutcomeId];
  const target = projection.outcomesById[relation.targetOutcomeId];
  if (source?.status !== "active" || target?.status !== "active") return null;
  const sourcePlacement = placementForCandidate(projection, relation.sourceOutcomeId, candidate);
  const targetPlacement = placementForCandidate(projection, relation.targetOutcomeId, candidate);
  return temporalRelationViolationForPlacements(projection, relation, sourcePlacement, targetPlacement);
}
function temporalRelationViolationForPlacements(projection, relation, sourcePlacement, targetPlacement) {
  const source = projection.outcomesById[relation.sourceOutcomeId];
  const target = projection.outcomesById[relation.targetOutcomeId];
  if (source?.status !== "active" || target?.status !== "active") return null;
  if (!sourcePlacement || !targetPlacement) return null;
  if (relation.relationType === "precedes" && compareDate(sourcePlacement.endDateExclusive, targetPlacement.startDate) > 0) {
    return `\u201C${source.title}\u201D\u5FC5\u987B\u5728\u201C${target.title}\u201D\u5F00\u59CB\u524D\u7ED3\u675F`;
  }
  if (relation.relationType === "requires" && compareDate(effectiveDueOn(sourcePlacement), targetPlacement.startDate) >= 0) {
    return `\u524D\u7F6E\u6210\u679C\u201C${source.title}\u201D\u7684\u76EE\u6807\u5B8C\u6210\u65E5\u5FC5\u987B\u65E9\u4E8E\u201C${target.title}\u201D\u5F00\u59CB\u65E5`;
  }
  if (relation.relationType === "contributes_to" && compareDate(effectiveDueOn(sourcePlacement), effectiveDueOn(targetPlacement)) > 0) {
    return `\u6C47\u805A\u6210\u679C\u201C${source.title}\u201D\u7684\u76EE\u6807\u5B8C\u6210\u65E5\u4E0D\u80FD\u665A\u4E8E\u5173\u53E3\u201C${target.title}\u201D`;
  }
  return null;
}
function assertPlacementShape(input) {
  assertIsoDate(input.startDate, "startDate");
  assertIsoDate(input.endDateExclusive, "endDateExclusive");
  if (compareDate(input.startDate, input.endDateExclusive) >= 0) throw new Error("\u7ED3\u675F\u8FB9\u754C\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65E5\u671F");
  if (input.dueOn) {
    assertIsoDate(input.dueOn, "dueOn");
    if (compareDate(input.dueOn, input.startDate) < 0 || compareDate(input.dueOn, input.endDateExclusive) >= 0) {
      throw new Error("\u76EE\u6807\u5B8C\u6210\u65E5\u5FC5\u987B\u4F4D\u4E8E\u6210\u679C\u65F6\u95F4\u533A\u95F4\u5185");
    }
  }
  if (!TIME_SCALES.includes(input.declaredScale)) throw new Error("\u5B9A\u951A\u5C3A\u5EA6\u65E0\u6548");
}
function placementAdmissionViolations(projection, input) {
  const outcome = projection.outcomesById[input.outcomeId];
  if (!outcome || outcome.status !== "active") return ["\u627E\u4E0D\u5230\u53EF\u5B89\u6392\u7684\u9636\u6BB5\u6210\u679C"];
  const candidate = {
    ...outcomePlacement(projection, input.outcomeId),
    ...input,
    status: "active"
  };
  return placementConstraintDiagnostics(projectionWithPlacementCandidates(projection, [candidate]), [outcome.id], {
    includeUnavailableConstraints: false
  }).map((item) => item.message);
}
function placementConstraintSummary(projection, outcomeId) {
  const outcome = projection.outcomesById[outcomeId];
  if (!outcome) return [];
  const constraints = [];
  const parentPlacement = outcome.outlineParentId ? outcomePlacement(projection, outcome.outlineParentId) : null;
  if (parentPlacement) constraints.push(`\u4E0A\u7EA7\u8FB9\u754C ${parentPlacement.startDate} - ${addDays(parentPlacement.endDateExclusive, -1)}`);
  for (const relation of activeTemporalRelations(projection)) {
    const sourcePlacement = outcomePlacement(projection, relation.sourceOutcomeId);
    const targetPlacement = outcomePlacement(projection, relation.targetOutcomeId);
    if (relation.targetOutcomeId === outcomeId && sourcePlacement) {
      if (relation.relationType === "precedes") constraints.push(`\u4E0D\u5F97\u65E9\u4E8E ${sourcePlacement.endDateExclusive} \u5F00\u59CB\uFF08\u5148\u540E\uFF09`);
      if (relation.relationType === "requires") constraints.push(`\u4E0D\u5F97\u65E9\u4E8E ${addDays(effectiveDueOn(sourcePlacement), 1)} \u5F00\u59CB\uFF08\u524D\u7F6E\uFF09`);
      if (relation.relationType === "contributes_to") constraints.push(`\u76EE\u6807\u5B8C\u6210\u65E5\u4E0D\u5F97\u65E9\u4E8E ${effectiveDueOn(sourcePlacement)}\uFF08\u6C47\u805A\uFF09`);
    }
    if (relation.sourceOutcomeId === outcomeId && targetPlacement) {
      if (relation.relationType === "precedes") constraints.push(`\u4E0D\u5F97\u665A\u4E8E ${targetPlacement.startDate} \u7ED3\u675F\uFF08\u5148\u540E\uFF09`);
      if (relation.relationType === "requires") constraints.push(`\u76EE\u6807\u5B8C\u6210\u65E5\u987B\u65E9\u4E8E ${targetPlacement.startDate}\uFF08\u524D\u7F6E\uFF09`);
      if (relation.relationType === "contributes_to") constraints.push(`\u76EE\u6807\u5B8C\u6210\u65E5\u4E0D\u5F97\u665A\u4E8E ${effectiveDueOn(targetPlacement)}\uFF08\u6C47\u805A\uFF09`);
    }
  }
  return constraints;
}
function createFramework(store, input, options2 = {}) {
  const frameworkId = options2.frameworkId || stableId("framework");
  const title = text(input.title);
  if (!title) throw new Error("\u6846\u67B6\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  assertIsoDate(input.startDate, "startDate");
  assertIsoDate(input.endDateExclusive, "endDateExclusive");
  if (compareDate(input.startDate, input.endDateExclusive) >= 0) throw new Error("\u6846\u67B6\u7ED3\u675F\u65E5\u671F\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65E5\u671F");
  appendDomainEvent(store, "frameworkEventsById", "create", {
    frameworkId,
    title,
    startDate: input.startDate,
    endDateExclusive: input.endDateExclusive,
    timezone: text(input.timezone, store.timezone || "Asia/Shanghai"),
    calendar: text(input.calendar, store.calendar || "iso8601"),
    policyVersion: Number(input.policyVersion || store.policyVersion || 1)
  }, options2);
  return frameworkId;
}
function sameCanonicalTimeBox(left, right) {
  return ["id", "scale", "startDate", "endDateExclusive", "timezone", "calendar", "policyVersion"].every((key) => left?.[key] === right?.[key]);
}
function frameworkBoundaryConflicts(projection, frameworkId, input = {}) {
  const framework = projection.frameworksById?.[frameworkId];
  if (!framework || framework.status !== "active") throw new Error("\u627E\u4E0D\u5230\u53EF\u8C03\u6574\u7684\u65F6\u95F4\u6846\u67B6");
  assertIsoDate(input.startDate, "startDate");
  assertIsoDate(input.endDateExclusive, "endDateExclusive");
  if (compareDate(input.startDate, input.endDateExclusive) >= 0) throw new Error("\u6846\u67B6\u7ED3\u675F\u8FB9\u754C\u5FC5\u987B\u665A\u4E8E\u5F00\u59CB\u65E5\u671F");
  const conflicts = [];
  for (const milestone of activeValues(projection.frameworkMilestonesById).filter((item) => item.frameworkId === frameworkId)) {
    if (compareDate(milestone.targetDate, input.startDate) < 0 || compareDate(milestone.targetDate, input.endDateExclusive) >= 0) {
      conflicts.push({ type: "milestone_outside", milestoneId: milestone.id, label: milestone.achievement, targetDate: milestone.targetDate });
    }
  }
  for (const placement of activeValues(projection.placementsById).filter((item) => item.frameworkId === frameworkId)) {
    const left = compareDate(placement.startDate, input.startDate) < 0;
    const right = compareDate(placement.endDateExclusive, input.endDateExclusive) > 0;
    if (!left && !right) continue;
    const outcome = projection.outcomesById?.[placement.outcomeId];
    conflicts.push({
      type: "placement_outside",
      placementId: placement.id,
      outcomeId: placement.outcomeId,
      label: outcome?.title || placement.outcomeId,
      startDate: placement.startDate,
      endDateExclusive: placement.endDateExclusive,
      direction: left && right ? "both" : left ? "left" : "right"
    });
  }
  for (const coverage of activeValues(projection.coverageById).filter((item) => item.frameworkId === frameworkId)) {
    const box = coverage.timeBoxRef;
    let canonical = null;
    try {
      canonical = canonicalTimeBox(box?.scale, box?.startDate, framework);
    } catch {
      canonical = null;
    }
    if (!canonical || !sameCanonicalTimeBox(box, canonical) || Number(coverage.policyVersion) !== Number(framework.policyVersion)) {
      const membership2 = projection.membershipsById?.[coverage.membershipId];
      conflicts.push({
        type: "coverage_address_anomaly",
        coverageId: coverage.id,
        membershipId: coverage.membershipId,
        label: membership2?.lastKnownLabel || membership2?.labelAtCreation || coverage.membershipId,
        startDate: box?.startDate || "",
        endDateExclusive: box?.endDateExclusive || ""
      });
      continue;
    }
    if (intervalsOverlap(box.startDate, box.endDateExclusive, input.startDate, input.endDateExclusive)) continue;
    const membership = projection.membershipsById?.[coverage.membershipId];
    conflicts.push({
      type: "coverage_excluded",
      coverageId: coverage.id,
      membershipId: coverage.membershipId,
      label: membership?.lastKnownLabel || membership?.labelAtCreation || coverage.membershipId,
      startDate: box.startDate,
      endDateExclusive: box.endDateExclusive,
      direction: compareDate(box.endDateExclusive, input.startDate) <= 0 ? "left" : "right"
    });
  }
  return conflicts;
}
function reviseFrameworkBoundary(store, input = {}, options2 = {}) {
  const allowed = /* @__PURE__ */ new Set(["frameworkId", "startDate", "endDateExclusive", "reason"]);
  const unexpected = Object.keys(input).filter((key) => !allowed.has(key));
  if (unexpected.length) throw new Error(`\u65F6\u95F4\u6846\u67B6\u8FB9\u754C\u63A5\u53E3\u4E0D\u63A5\u53D7\u5B57\u6BB5\uFF1A${unexpected.join("\u3001")}`);
  const reason = text(input.reason);
  if (!reason) throw new Error("\u8BF7\u586B\u5199\u8C03\u6574\u65F6\u95F4\u6846\u67B6\u8FB9\u754C\u7684\u539F\u56E0");
  const projection = reduceTemporalStore(store);
  const framework = projection.frameworksById?.[input.frameworkId];
  if (!framework || framework.status !== "active") throw new Error("\u627E\u4E0D\u5230\u53EF\u8C03\u6574\u7684\u65F6\u95F4\u6846\u67B6");
  if (framework.startDate === input.startDate && framework.endDateExclusive === input.endDateExclusive) {
    throw new Error("\u65F6\u95F4\u6846\u67B6\u8FB9\u754C\u6CA1\u6709\u53D8\u5316");
  }
  const conflicts = frameworkBoundaryConflicts(projection, input.frameworkId, input);
  if (conflicts.length) {
    const error = new Error(`${conflicts.length} \u9879\u5DF2\u6709\u65F6\u95F4\u5185\u5BB9\u4E0E\u65B0\u8FB9\u754C\u51B2\u7A81`);
    error.code = "FRAMEWORK_BOUNDARY_CONFLICT";
    error.conflicts = conflicts;
    throw error;
  }
  appendDomainEvent(store, "frameworkEventsById", "revise", {
    frameworkId: input.frameworkId,
    patch: { startDate: input.startDate, endDateExclusive: input.endDateExclusive },
    reason
  }, options2);
  return input.frameworkId;
}
function membershipExitBlockers(projection, membershipId) {
  const membership = projection.membershipsById?.[membershipId];
  if (!membership) return [{ code: "membership_not_found", message: "\u627E\u4E0D\u5230\u8981\u79FB\u51FA\u7684\u4E0A\u5C42\u7EA7\u65B9\u5411" }];
  if (membership.status !== "active") return [{ code: "membership_not_active", message: "\u8BE5\u65B9\u5411\u5DF2\u4E0D\u5728\u65F6\u95F4\u6846\u67B6\u4E2D" }];
  const blockers = [];
  const outcomes = activeValues(projection.outcomesById).filter((outcome) => outcome.membershipId === membershipId);
  if (outcomes.length) blockers.push({ code: "membership_has_outcomes", message: `\u8BE5\u65B9\u5411\u4ECD\u6709 ${outcomes.length} \u4E2A\u672A\u79FB\u9664\u7684\u6210\u679C\uFF0C\u8BF7\u5148\u5904\u7406\u8FD9\u4E9B\u6210\u679C` });
  const coverage = activeValues(projection.coverageById).filter((item) => item.membershipId === membershipId);
  if (coverage.length) blockers.push({ code: "membership_has_active_coverage", message: `\u8BE5\u65B9\u5411\u4ECD\u6709 ${coverage.length} \u9879\u201C\u672C\u9636\u6BB5\u65E0\u90E8\u7F72\u201D\u8BB0\u5F55\uFF0C\u8BF7\u5148\u64A4\u9500` });
  const boundTargetIds = /* @__PURE__ */ new Set([membershipId, ...Object.values(projection.outcomesById || {}).filter((outcome) => outcome.membershipId === membershipId).map((outcome) => outcome.id)]);
  const bindings = activeValues(projection.frameworkMilestoneBindingsById).filter((binding) => boundTargetIds.has(binding.targetId));
  if (bindings.length) blockers.push({ code: "membership_has_milestone_bindings", message: `\u8BE5\u65B9\u5411\u4ECD\u6709 ${bindings.length} \u9879\u6846\u67B6\u91CC\u7A0B\u7891\u5173\u8054\uFF0C\u8BF7\u5148\u89E3\u9664` });
  return blockers;
}
function exitMembership(store, input, options2 = {}) {
  const reason = text(input.reason, "\u7528\u6237\u786E\u8BA4\u79FB\u51FA\u65F6\u95F4\u6846\u67B6");
  const projection = reduceTemporalStore(store);
  const blockers = membershipExitBlockers(projection, input.membershipId);
  if (blockers.length) {
    const error = new Error(blockers.map((blocker) => blocker.message).join("\uFF1B"));
    error.code = "MEMBERSHIP_EXIT_BLOCKED";
    error.blockers = blockers;
    throw error;
  }
  if (Object.values(projection.outcomesById).some((outcome) => outcome.membershipId === input.membershipId)) {
    migrateLocalDirections(store, options2);
    setBaseSchema(store, Math.max(baseSchema(store), RETAINED_DIRECTION_HISTORY_SCHEMA_VERSION));
  }
  appendDomainEvent(store, "membershipEventsById", "exit", {
    membershipId: input.membershipId,
    reason
  }, options2);
  return input.membershipId;
}
function reinstateMembership(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const membership = projection.membershipsById?.[input.membershipId];
  if (!membership) throw new Error("\u627E\u4E0D\u5230\u8981\u6062\u590D\u7684\u76EE\u6807\u6216\u9879\u76EE\u4E3B\u952E");
  if (membership.status !== "exited") throw new Error("\u8BE5\u76EE\u6807\u6216\u9879\u76EE\u5DF2\u7ECF\u5728\u65F6\u95F4\u6846\u67B6\u4E2D");
  if (projection.frameworksById[membership.frameworkId]?.status !== "active") throw new Error("\u65F6\u95F4\u6846\u67B6\u5DF2\u505C\u7528\uFF0C\u65E0\u6CD5\u6062\u590D\u65B9\u5411");
  const lastKnownLabel = text(input.lastKnownLabel, membership.lastKnownLabel);
  if (!lastKnownLabel) throw new Error("\u4E3B\u952E\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  appendDomainEvent(store, "membershipEventsById", "reinstate", {
    membershipId: membership.id,
    patch: {
      lastKnownLabel,
      sourceState: text(input.sourceState, "fresh"),
      planningStart: input.planningStart ?? membership.planningStart,
      planningEndDateExclusive: input.planningEndDateExclusive ?? membership.planningEndDateExclusive
    }
  }, options2);
  if (membership.frameworkItemId && projection.frameworkItemsById[membership.frameworkItemId]?.status !== "active") {
    appendDomainEvent(store, "membershipEventsById", "assign-framework-item", { membershipId: membership.id, frameworkItemId: null }, options2);
  }
  return membership.id;
}
function frameworkItemBindingBlockers(projection, membershipId) {
  const targetIds = /* @__PURE__ */ new Set([membershipId, ...Object.values(projection.outcomesById || {}).filter((outcome) => outcome.membershipId === membershipId).map((outcome) => outcome.id)]);
  return activeValues(projection.frameworkMilestoneBindingsById).filter((binding) => targetIds.has(binding.targetId));
}
function createFrameworkItem(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const framework = projection.frameworksById[input.frameworkId];
  const title = text(input.title);
  if (!framework || framework.status !== "active") throw new Error("\u627E\u4E0D\u5230\u5F53\u524D\u65F6\u95F4\u6846\u67B6");
  if (!title) throw new Error("\u6846\u67B6\u6761\u76EE\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  const frameworkItemId = options2.frameworkItemId || stableId("framework_item");
  appendDomainEvent(store, "frameworkEventsById", "item-create", {
    frameworkItemId,
    frameworkId: input.frameworkId,
    title,
    description: text(input.description)
  }, options2);
  return frameworkItemId;
}
function reviseFrameworkItem(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const item = reduceTemporalStore(store).frameworkItemsById[input.frameworkItemId];
  const title = text(input.title);
  if (!item || item.status !== "active") throw new Error("\u6846\u67B6\u6761\u76EE\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  if (!title) throw new Error("\u6846\u67B6\u6761\u76EE\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A");
  appendDomainEvent(store, "frameworkEventsById", "item-revise", { frameworkItemId: item.id, patch: { title, description: text(input.description) } }, options2);
  return item.id;
}
function archiveFrameworkItem(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const item = projection.frameworkItemsById[input.frameworkItemId];
  if (!item || item.status !== "active") throw new Error("\u6846\u67B6\u6761\u76EE\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  if (activeValues(projection.membershipsById).some((membership) => membership.frameworkItemId === item.id)) throw new Error("\u6846\u67B6\u6761\u76EE\u4ECD\u5305\u542B\u76EE\u6807\u6216\u9879\u76EE\uFF0C\u4E0D\u80FD\u505C\u7528");
  if (activeValues(projection.frameworkMilestonesById).some((milestone) => milestone.frameworkItemId === item.id)) throw new Error("\u6846\u67B6\u6761\u76EE\u4ECD\u6709\u6709\u6548\u91CC\u7A0B\u7891\uFF0C\u4E0D\u80FD\u505C\u7528");
  appendDomainEvent(store, "frameworkEventsById", "item-archive", { frameworkItemId: item.id, reason: text(input.reason, "\u6846\u67B6\u6761\u76EE\u505C\u7528") }, options2);
}
function assignMembershipFrameworkItem(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const membership = projection.membershipsById[input.membershipId];
  if (!membership || membership.status !== "active") throw new Error("\u76EE\u6807\u6216\u9879\u76EE\u4E0D\u5728\u5F53\u524D\u65F6\u95F4\u6846\u67B6\u4E2D");
  const frameworkItemId = input.frameworkItemId || null;
  const item = frameworkItemId ? projection.frameworkItemsById[frameworkItemId] : null;
  if (frameworkItemId && (!item || item.status !== "active" || item.frameworkId !== membership.frameworkId)) throw new Error("\u76EE\u6807\u6846\u67B6\u6761\u76EE\u65E0\u6548");
  if (membership.frameworkItemId === frameworkItemId) throw new Error("\u5F52\u5C5E\u6CA1\u6709\u53D8\u5316");
  const blockers = frameworkItemBindingBlockers(projection, membership.id);
  if (blockers.length) throw new Error(`\u8BE5\u4E3B\u952E\u53CA\u5176\u6210\u679C\u4ECD\u6709 ${blockers.length} \u9879\u6846\u67B6\u91CC\u7A0B\u7891\u5173\u8054\uFF0C\u8BF7\u5148\u89E3\u9664`);
  appendDomainEvent(store, "membershipEventsById", "assign-framework-item", { membershipId: membership.id, frameworkItemId }, options2);
  return membership.id;
}
function createFrameworkMilestone(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const item = projection.frameworkItemsById[input.frameworkItemId];
  const achievement = text(input.achievement);
  assertIsoDate(input.targetDate, "targetDate");
  if (!item || item.status !== "active") throw new Error("\u6846\u67B6\u6761\u76EE\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  const framework = projection.frameworksById[item.frameworkId];
  if (compareDate(input.targetDate, framework.startDate) < 0 || compareDate(input.targetDate, framework.endDateExclusive) >= 0) throw new Error("\u91CC\u7A0B\u7891\u65E5\u671F\u5FC5\u987B\u4F4D\u4E8E\u65F6\u95F4\u6846\u67B6\u8FB9\u754C\u5185");
  if (!achievement) throw new Error("\u91CC\u7A0B\u7891\u8FBE\u6210\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  const milestoneId = options2.milestoneId || stableId("framework_milestone");
  appendDomainEvent(store, "frameworkEventsById", "milestone-create", { milestoneId, frameworkId: item.frameworkId, frameworkItemId: item.id, targetDate: input.targetDate, achievement }, options2);
  return milestoneId;
}
function reviseFrameworkMilestone(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const milestone = projection.frameworkMilestonesById[input.milestoneId];
  if (!milestone || milestone.status !== "active") throw new Error("\u6846\u67B6\u91CC\u7A0B\u7891\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  assertIsoDate(input.targetDate, "targetDate");
  const framework = projection.frameworksById[milestone.frameworkId];
  if (compareDate(input.targetDate, framework.startDate) < 0 || compareDate(input.targetDate, framework.endDateExclusive) >= 0) throw new Error("\u91CC\u7A0B\u7891\u65E5\u671F\u5FC5\u987B\u4F4D\u4E8E\u65F6\u95F4\u6846\u67B6\u8FB9\u754C\u5185");
  const achievement = text(input.achievement);
  if (!achievement) throw new Error("\u91CC\u7A0B\u7891\u8FBE\u6210\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
  appendDomainEvent(store, "frameworkEventsById", "milestone-revise", { milestoneId: milestone.id, patch: { targetDate: input.targetDate, achievement } }, options2);
  return milestone.id;
}
function archiveFrameworkMilestone(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const milestone = projection.frameworkMilestonesById[input.milestoneId];
  if (!milestone || milestone.status !== "active") throw new Error("\u6846\u67B6\u91CC\u7A0B\u7891\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  if (activeValues(projection.frameworkMilestoneBindingsById).some((binding) => binding.milestoneId === milestone.id)) throw new Error("\u6846\u67B6\u91CC\u7A0B\u7891\u4ECD\u6709\u5173\u8054\u8282\u70B9\uFF0C\u8BF7\u5148\u89E3\u9664");
  appendDomainEvent(store, "frameworkEventsById", "milestone-archive", { milestoneId: milestone.id, reason: text(input.reason, "\u6846\u67B6\u91CC\u7A0B\u7891\u505C\u7528") }, options2);
}
function bindFrameworkMilestone(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const projection = reduceTemporalStore(store);
  const milestone = projection.frameworkMilestonesById[input.milestoneId];
  if (!milestone || milestone.status !== "active") throw new Error("\u6846\u67B6\u91CC\u7A0B\u7891\u4E0D\u5B58\u5728\u6216\u5DF2\u505C\u7528");
  if (!["membership", "outcome"].includes(input.targetType)) throw new Error("\u91CC\u7A0B\u7891\u5173\u8054\u76EE\u6807\u7C7B\u578B\u65E0\u6548");
  const target = input.targetType === "membership" ? projection.membershipsById[input.targetId] : projection.outcomesById[input.targetId];
  if (!target || target.status !== "active" || target.frameworkId !== milestone.frameworkId) throw new Error("\u91CC\u7A0B\u7891\u5173\u8054\u76EE\u6807\u65E0\u6548");
  const membership = input.targetType === "membership" ? target : projection.membershipsById[target.membershipId];
  if (membership?.frameworkItemId !== milestone.frameworkItemId) throw new Error("\u5173\u8054\u8282\u70B9\u4E0D\u5C5E\u4E8E\u8BE5\u6846\u67B6\u6761\u76EE");
  if (activeValues(projection.frameworkMilestoneBindingsById).some((binding) => binding.targetType === input.targetType && binding.targetId === input.targetId)) {
    throw new Error("\u8BE5\u8282\u70B9\u5DF2\u6709\u6709\u6548\u6846\u67B6\u91CC\u7A0B\u7891\u4F4D\u7F6E\uFF0C\u8BF7\u5148\u89E3\u9664\u539F\u5173\u8054");
  }
  const bindingId = options2.bindingId || stableId("milestone_binding");
  appendDomainEvent(store, "frameworkEventsById", "milestone-bind", { bindingId, frameworkId: milestone.frameworkId, milestoneId: milestone.id, targetType: input.targetType, targetId: input.targetId }, options2);
  return bindingId;
}
function unbindFrameworkMilestone(store, input, options2 = {}) {
  ensureFrameworkItemSchema(store);
  const binding = reduceTemporalStore(store).frameworkMilestoneBindingsById[input.bindingId];
  if (!binding || binding.status !== "active") throw new Error("\u6846\u67B6\u91CC\u7A0B\u7891\u5173\u8054\u4E0D\u5B58\u5728\u6216\u5DF2\u89E3\u9664");
  appendDomainEvent(store, "frameworkEventsById", "milestone-unbind", { bindingId: binding.id, reason: text(input.reason, "\u89E3\u9664\u6846\u67B6\u91CC\u7A0B\u7891\u5173\u8054") }, options2);
}
function frameworkMilestoneSentence(milestone) {
  return `${milestone.targetDate}\uFF0C\u6211\u5E94\u8BE5\u80FD\u591F\u8FBE\u6210 ${milestone.achievement}`;
}
function activeMilestoneBindingFor(projection, targetType, targetId) {
  return activeValues(projection.frameworkMilestoneBindingsById).find((binding) => binding.targetType === targetType && binding.targetId === targetId) || null;
}
function effectiveMembershipFrameworkLocation(projection, membershipId) {
  const membership = projection.membershipsById?.[membershipId];
  if (!membership || membership.status !== "active") return null;
  const binding = activeMilestoneBindingFor(projection, "membership", membership.id);
  if (binding) {
    const milestone = projection.frameworkMilestonesById?.[binding.milestoneId];
    if (milestone?.status === "active") return {
      frameworkItemId: milestone.frameworkItemId,
      milestoneId: milestone.id,
      source: "membership-milestone",
      binding
    };
  }
  if (membership.frameworkItemId) return {
    frameworkItemId: membership.frameworkItemId,
    milestoneId: null,
    source: "membership-item",
    binding: null
  };
  return { frameworkItemId: null, milestoneId: null, source: "unassigned", binding: null };
}
function effectiveOutcomeFrameworkLocation(projection, outcomeId) {
  const outcome = projection.outcomesById?.[outcomeId];
  if (!outcome || outcome.status !== "active") return null;
  const directBinding = activeMilestoneBindingFor(projection, "outcome", outcome.id);
  if (directBinding) {
    const milestone = projection.frameworkMilestonesById?.[directBinding.milestoneId];
    if (milestone?.status === "active") return {
      frameworkItemId: milestone.frameworkItemId,
      milestoneId: milestone.id,
      source: "outcome-milestone",
      binding: directBinding
    };
  }
  const membership = projection.membershipsById?.[outcome.membershipId];
  if (membership?.status === "active" && membership.frameworkItemId) return {
    frameworkItemId: membership.frameworkItemId,
    milestoneId: null,
    source: "membership-item",
    binding: null
  };
  return { frameworkItemId: null, milestoneId: null, source: "unassigned", binding: null };
}
function compareEffectGroups(left, right) {
  if (!left.frameworkItemId && right.frameworkItemId) return 1;
  if (left.frameworkItemId && !right.frameworkItemId) return -1;
  return (left.firstMilestoneDate && right.firstMilestoneDate ? compareDate(left.firstMilestoneDate, right.firstMilestoneDate) : left.firstMilestoneDate ? -1 : right.firstMilestoneDate ? 1 : 0) || left.label.localeCompare(right.label, "zh-CN") || left.key.localeCompare(right.key);
}
function directOutcomeMilestoneContext(projection, outcome, frameworkId) {
  const binding = activeMilestoneBindingFor(projection, "outcome", outcome.id);
  const milestone = binding ? projection.frameworkMilestonesById?.[binding.milestoneId] : null;
  if (!milestone || milestone.status !== "active" || milestone.frameworkId !== frameworkId) {
    return { binding: null, milestone: null };
  }
  return { binding, milestone };
}
function outcomeAncestorBranch(projection, outcome, maximumDepth, boundary) {
  const reversed = [];
  const diagnostics = [];
  const visited = /* @__PURE__ */ new Set();
  let cursor = outcome;
  while (cursor) {
    if (visited.has(cursor.id)) {
      diagnostics.push({ code: "OUTCOME_ANCESTOR_CYCLE", outcomeId: outcome.id, atOutcomeId: cursor.id, message: `\u6210\u679C\u201C${outcome.title}\u201D\u7684\u7956\u5148\u94FE\u5B58\u5728\u5FAA\u73AF` });
      break;
    }
    if (reversed.length >= maximumDepth) {
      diagnostics.push({ code: "OUTCOME_ANCESTOR_DEPTH_LIMIT", outcomeId: outcome.id, atOutcomeId: cursor.id, message: `\u6210\u679C\u201C${outcome.title}\u201D\u7684\u7956\u5148\u94FE\u8D85\u8FC7 ${maximumDepth} \u5C42` });
      break;
    }
    visited.add(cursor.id);
    const membership = projection.membershipsById?.[cursor.membershipId] || null;
    const location = effectiveOutcomeFrameworkLocation(projection, cursor.id);
    const frameworkItemId = location?.frameworkItemId || membership?.frameworkItemId || null;
    if (cursor.id !== outcome.id && (cursor.membershipId !== boundary.membershipId || frameworkItemId !== boundary.frameworkItemId)) {
      return {
        nodes: reversed.reverse(),
        diagnostics,
        externalParent: {
          outcome: cursor,
          membership,
          frameworkItemId,
          item: frameworkItemId ? projection.frameworkItemsById?.[frameworkItemId] || null : null,
          crossMembershipBoundary: cursor.membershipId !== boundary.membershipId,
          crossFrameworkItemBoundary: frameworkItemId !== boundary.frameworkItemId
        }
      };
    }
    const directMilestone = directOutcomeMilestoneContext(projection, cursor, cursor.frameworkId);
    reversed.push({
      outcome: cursor,
      membership,
      frameworkItemId,
      directMilestoneId: directMilestone.milestone?.id || null,
      directMilestone: directMilestone.milestone,
      directMilestoneBinding: directMilestone.binding,
      archivedContext: cursor.status !== "active"
    });
    if (!cursor.outlineParentId) break;
    const missingParentId = cursor.outlineParentId;
    cursor = projection.outcomesById?.[cursor.outlineParentId] || null;
    if (!cursor) diagnostics.push({ code: "OUTCOME_ANCESTOR_MISSING", outcomeId: outcome.id, atOutcomeId: missingParentId, message: `\u6210\u679C\u201C${outcome.title}\u201D\u7684\u4E0A\u7EA7\u6210\u679C\u5DF2\u5931\u8054` });
  }
  return { nodes: reversed.reverse(), diagnostics, externalParent: null };
}
function buildEffectiveOutcomeGroups(projection, frameworkId, options2 = {}) {
  const maximumDepth = Number.isInteger(options2.maximumDepth) && options2.maximumDepth > 0 ? options2.maximumDepth : 64;
  const framework = projection.frameworksById?.[frameworkId];
  if (!framework || framework.status !== "active") return {
    groups: [],
    effectiveOutcomeIds: [],
    diagnostics: [{ code: "EFFECT_FRAMEWORK_INACTIVE", frameworkId, message: "\u6B63\u5728\u751F\u6548\u89C6\u56FE\u8981\u6C42\u6709\u6548\u65F6\u95F4\u6846\u67B6" }]
  };
  const groupsByKey = /* @__PURE__ */ new Map();
  const diagnostics = [];
  const effectiveOutcomes = activeValues(projection.outcomesById).filter((outcome) => outcome.frameworkId === frameworkId && projection.outcomeEffectivenessByOutcomeId?.[outcome.id]?.effective === true).sort((left, right) => left.id.localeCompare(right.id));
  for (const outcome of effectiveOutcomes) {
    const membership = projection.membershipsById?.[outcome.membershipId] || null;
    const { milestone } = directOutcomeMilestoneContext(projection, outcome, frameworkId);
    const frameworkItemId = milestone?.frameworkItemId || membership?.frameworkItemId || null;
    const item = frameworkItemId ? projection.frameworkItemsById?.[frameworkItemId] || null : null;
    const groupKey = frameworkItemId || "__unassigned__";
    if (!groupsByKey.has(groupKey)) groupsByKey.set(groupKey, {
      key: groupKey,
      frameworkItemId,
      item,
      label: item?.title || "\u672A\u5F52\u5C5E\u6846\u67B6\u6761\u76EE",
      firstMilestoneDate: milestone?.targetDate || null,
      membershipsById: /* @__PURE__ */ new Map(),
      selectedOutcomeIds: [],
      diagnostics: []
    });
    const group = groupsByKey.get(groupKey);
    if (milestone?.targetDate && (!group.firstMilestoneDate || compareDate(milestone.targetDate, group.firstMilestoneDate) < 0)) {
      group.firstMilestoneDate = milestone.targetDate;
    }
    const membershipKey = membership?.id || `__missing__:${outcome.membershipId}`;
    if (!group.membershipsById.has(membershipKey)) group.membershipsById.set(membershipKey, {
      membershipId: membership?.id || outcome.membershipId,
      membership,
      nodesById: /* @__PURE__ */ new Map(),
      externalParentsByOutcomeId: /* @__PURE__ */ new Map()
    });
    const membershipGroup = group.membershipsById.get(membershipKey);
    const branch = outcomeAncestorBranch(projection, outcome, maximumDepth, {
      membershipId: membership?.id || outcome.membershipId,
      frameworkItemId
    });
    group.selectedOutcomeIds.push(outcome.id);
    group.diagnostics.push(...branch.diagnostics);
    diagnostics.push(...branch.diagnostics);
    for (let index = 0; index < branch.nodes.length; index += 1) {
      const context = branch.nodes[index];
      const parentId = index ? branch.nodes[index - 1].outcome.id : null;
      const current = membershipGroup.nodesById.get(context.outcome.id);
      if (current) {
        if (context.outcome.id === outcome.id) current.effectiveTarget = true;
        continue;
      }
      membershipGroup.nodesById.set(context.outcome.id, {
        ...context,
        parentId,
        effectiveTarget: context.outcome.id === outcome.id
      });
    }
    const branchRootId = branch.nodes[0]?.outcome?.id || null;
    if (branchRootId && branch.externalParent) membershipGroup.externalParentsByOutcomeId.set(branchRootId, branch.externalParent);
  }
  const groups = [...groupsByKey.values()].map((group) => ({
    ...group,
    selectedOutcomeIds: [...new Set(group.selectedOutcomeIds)],
    memberships: [...group.membershipsById.values()].map((membershipGroup) => {
      const childrenByParentId = {};
      for (const node of membershipGroup.nodesById.values()) {
        const key = node.parentId && membershipGroup.nodesById.has(node.parentId) ? node.parentId : "__root__";
        if (!childrenByParentId[key]) childrenByParentId[key] = [];
        childrenByParentId[key].push(node.outcome.id);
      }
      for (const ids of Object.values(childrenByParentId)) ids.sort((leftId, rightId) => {
        const left = membershipGroup.nodesById.get(leftId)?.outcome;
        const right = membershipGroup.nodesById.get(rightId)?.outcome;
        return (left?.title || "").localeCompare(right?.title || "", "zh-CN") || leftId.localeCompare(rightId);
      });
      return {
        ...membershipGroup,
        nodesById: Object.fromEntries(membershipGroup.nodesById),
        childrenByParentId,
        externalParentsByOutcomeId: Object.fromEntries(membershipGroup.externalParentsByOutcomeId)
      };
    }).sort((left, right) => (left.membership?.lastKnownLabel || "").localeCompare(right.membership?.lastKnownLabel || "", "zh-CN") || left.membershipId.localeCompare(right.membershipId)),
    membershipsById: void 0
  })).sort(compareEffectGroups);
  return { groups, effectiveOutcomeIds: effectiveOutcomes.map((outcome) => outcome.id), diagnostics };
}
function buildMilestoneBindingContextGroups(projection, milestoneId) {
  const groupsByMembership = /* @__PURE__ */ new Map();
  const ensureGroup = (membershipId) => {
    if (!groupsByMembership.has(membershipId)) {
      const membership = projection.membershipsById?.[membershipId] || null;
      groupsByMembership.set(membershipId, {
        membershipId,
        membership,
        membershipBinding: null,
        nodesById: /* @__PURE__ */ new Map(),
        externalParentsByOutcomeId: /* @__PURE__ */ new Map()
      });
    }
    return groupsByMembership.get(membershipId);
  };
  const bindings = activeValues(projection.frameworkMilestoneBindingsById).filter((binding) => binding.milestoneId === milestoneId);
  for (const binding of bindings) {
    if (binding.targetType === "membership") {
      const membership = projection.membershipsById?.[binding.targetId];
      if (membership) ensureGroup(membership.id).membershipBinding = binding;
      continue;
    }
    const outcome = projection.outcomesById?.[binding.targetId];
    if (!outcome) continue;
    const group = ensureGroup(outcome.membershipId);
    const chain = [];
    const visited = /* @__PURE__ */ new Set();
    let cursor = outcome;
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (cursor.membershipId !== outcome.membershipId) {
        group.externalParentsByOutcomeId.set(chain[0]?.id || outcome.id, cursor);
        break;
      }
      chain.unshift(cursor);
      cursor = cursor.outlineParentId ? projection.outcomesById?.[cursor.outlineParentId] : null;
    }
    for (let index = 0; index < chain.length; index += 1) {
      const nodeOutcome = chain[index];
      if (!group.nodesById.has(nodeOutcome.id)) group.nodesById.set(nodeOutcome.id, {
        outcome: nodeOutcome,
        parentId: index ? chain[index - 1].id : null,
        directlyBound: false,
        binding: null
      });
    }
    const targetNode = group.nodesById.get(outcome.id);
    targetNode.directlyBound = true;
    targetNode.binding = binding;
  }
  return [...groupsByMembership.values()].map((group) => {
    const childrenByParentId = {};
    for (const node of group.nodesById.values()) {
      const parentKey = node.parentId || "__root__";
      if (!childrenByParentId[parentKey]) childrenByParentId[parentKey] = [];
      childrenByParentId[parentKey].push(node.outcome.id);
    }
    for (const childIds of Object.values(childrenByParentId)) {
      childIds.sort((leftId, rightId) => {
        const left = group.nodesById.get(leftId)?.outcome;
        const right = group.nodesById.get(rightId)?.outcome;
        return (left?.title || "").localeCompare(right?.title || "", "zh-CN") || leftId.localeCompare(rightId);
      });
    }
    return {
      membershipId: group.membershipId,
      membership: group.membership,
      membershipBinding: group.membershipBinding,
      nodesById: Object.fromEntries(group.nodesById),
      childrenByParentId,
      externalParentsByOutcomeId: Object.fromEntries(group.externalParentsByOutcomeId)
    };
  }).sort((left, right) => {
    const leftDomain = left.membership?.primaryRef?.domain || "unknown";
    const rightDomain = right.membership?.primaryRef?.domain || "unknown";
    return leftDomain.localeCompare(rightDomain) || (left.membership?.lastKnownLabel || "").localeCompare(right.membership?.lastKnownLabel || "", "zh-CN") || left.membershipId.localeCompare(right.membershipId);
  });
}
function createOutcome(store, input, options2 = {}) {
  const outcomeId = options2.outcomeId || stableId("outcome");
  const title = text(input.title);
  if (!title) throw new Error("\u9636\u6BB5\u6210\u679C\u4E0D\u80FD\u4E3A\u7A7A");
  const membership = reduceTemporalStore(store).membershipsById[input.membershipId];
  if (!membership || membership.status !== "active" || membership.frameworkId !== input.frameworkId) throw new Error("\u6240\u5C5E\u76EE\u6807\u6216\u9879\u76EE\u4E0D\u5728\u5F53\u524D\u65F6\u95F4\u6846\u67B6\u4E2D");
  appendDomainEvent(store, "outcomeEventsById", "create", {
    outcomeId,
    frameworkId: input.frameworkId,
    membershipId: input.membershipId,
    title,
    acceptance: text(input.acceptance),
    outcomeKind: input.outcomeKind === "stage_gate" ? "stage_gate" : "outcome",
    outlineParentId: input.outlineParentId || null,
    supersedesOutcomeId: input.supersedesOutcomeId || null,
    labelAtCreation: title
  }, options2);
  return outcomeId;
}
function placeOutcome(store, input, options2 = {}) {
  assertPlacementShape(input);
  const projection = reduceTemporalStore(store);
  if (outcomePlacement(projection, input.outcomeId)) throw new Error("\u8BE5\u6210\u679C\u5DF2\u6709\u6709\u6548\u65F6\u95F4\u5B89\u6392");
  const violations = placementAdmissionViolations(projection, input);
  if (violations.length) throw new Error(violations.join("\uFF1B"));
  const placementId = options2.placementId || stableId("placement");
  const homeTimeBoxRef = structuredClone(input.homeTimeBoxRef);
  appendDomainEvent(store, "placementEventsById", "place", {
    placementId,
    frameworkId: input.frameworkId,
    outcomeId: input.outcomeId,
    mode: input.mode === "point" ? "point" : "interval",
    startDate: input.startDate,
    endDateExclusive: input.endDateExclusive,
    dueOn: input.dueOn || null,
    declaredScale: input.declaredScale,
    homeTimeBoxRef
  }, options2);
  return placementId;
}
function reviseOutcome(store, input, options2 = {}) {
  const patch = {};
  if (Object.prototype.hasOwnProperty.call(input, "title")) {
    patch.title = text(input.title);
    if (!patch.title) throw new Error("\u9636\u6BB5\u6210\u679C\u4E0D\u80FD\u4E3A\u7A7A");
  }
  if (Object.prototype.hasOwnProperty.call(input, "acceptance")) patch.acceptance = text(input.acceptance);
  if (!Object.keys(patch).length) throw new Error("\u6CA1\u6709\u9700\u8981\u4FEE\u6539\u7684\u6210\u679C\u5B57\u6BB5");
  appendDomainEvent(store, "outcomeEventsById", "revise", { outcomeId: input.outcomeId, patch, reason: text(input.reason) }, options2);
}
function setOutcomeEffective(store, input, options2 = {}) {
  if (typeof input.effective !== "boolean") throw new Error("\u6B63\u5728\u751F\u6548\u72B6\u6001\u5FC5\u987B\u662F\u5E03\u5C14\u503C");
  const projection = reduceTemporalStore(store);
  const outcome = projection.outcomesById[input.outcomeId];
  if (!outcome || input.effective && outcome.status !== "active") throw new Error("\u8BE5\u9636\u6BB5\u6210\u679C\u5DF2\u7ECF\u505C\u7528\u6216\u4E0D\u5B58\u5728");
  const current = projection.outcomeEffectivenessByOutcomeId[input.outcomeId]?.effective === true;
  if (current === input.effective) throw new Error(input.effective ? "\u8BE5\u6210\u679C\u5DF2\u7ECF\u5904\u4E8E\u6B63\u5728\u751F\u6548\u72B6\u6001" : "\u8BE5\u6210\u679C\u5DF2\u7ECF\u4E0D\u5728\u6B63\u5728\u751F\u6548\u4E2D");
  ensureFrameworkItemSchema(store);
  return appendDomainEvent(store, "outcomeEventsById", "effect-set", {
    outcomeId: input.outcomeId,
    effective: input.effective
  }, { ...options2, omitReason: true });
}
function moveOutcomePlacement(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const current = outcomePlacement(projection, input.outcomeId);
  if (!current) throw new Error("\u8BE5\u6210\u679C\u5C1A\u672A\u5B89\u6392\u65F6\u95F4");
  assertPlacementShape(input);
  const violations = placementAdmissionViolations(projection, input);
  if (violations.length) throw new Error(violations.join("\uFF1B"));
  appendDomainEvent(store, "placementEventsById", "move", {
    placementId: current.id,
    patch: {
      mode: input.mode === "point" ? "point" : "interval",
      startDate: input.startDate,
      endDateExclusive: input.endDateExclusive,
      dueOn: input.dueOn || null,
      declaredScale: input.declaredScale,
      homeTimeBoxRef: structuredClone(input.homeTimeBoxRef)
    },
    reason: text(input.reason)
  }, options2);
}
function archiveOutcome(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const outcome = projection.outcomesById[input.outcomeId];
  if (!outcome || outcome.status !== "active") throw new Error("\u8BE5\u9636\u6BB5\u6210\u679C\u5DF2\u7ECF\u505C\u7528\u6216\u4E0D\u5B58\u5728");
  const placement = outcomePlacement(projection, input.outcomeId);
  if (placement) appendDomainEvent(store, "placementEventsById", "unassign", {
    placementId: placement.id,
    reason: text(input.reason, "\u9636\u6BB5\u6210\u679C\u505C\u7528")
  }, options2);
  appendDomainEvent(store, "outcomeEventsById", "archive", {
    outcomeId: input.outcomeId,
    reason: text(input.reason, "\u9636\u6BB5\u6210\u679C\u505C\u7528")
  }, options2);
}
function unassignOutcomePlacement(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store);
  const current = outcomePlacement(projection, input.outcomeId);
  if (!current) throw new Error("\u8BE5\u6210\u679C\u5C1A\u672A\u5B89\u6392\u65F6\u95F4");
  appendDomainEvent(store, "placementEventsById", "unassign", {
    placementId: current.id,
    reason: text(input.reason)
  }, options2);
}
function revokeOutcomeRelation(store, input, options2 = {}) {
  const reason = text(input.reason);
  if (!reason) throw new Error("\u64A4\u9500\u5173\u7CFB\u9700\u8981\u539F\u56E0");
  appendDomainEvent(store, "relationEventsById", "revoke", { relationId: input.relationId, reason }, options2);
}
function decideNoDeployment(store, input, options2 = {}) {
  const coverageId = options2.coverageId || stableId("coverage");
  const reason = text(input.reason);
  if (!reason) throw new Error("\u8BF7\u8BF4\u660E\u672C\u9636\u6BB5\u65E0\u90E8\u7F72\u7684\u539F\u56E0");
  const membership = reduceTemporalStore(store).membershipsById[input.membershipId];
  if (!membership || membership.status !== "active" || membership.frameworkId !== input.frameworkId) throw new Error("\u6240\u5C5E\u76EE\u6807\u6216\u9879\u76EE\u4E0D\u5728\u5F53\u524D\u65F6\u95F4\u6846\u67B6\u4E2D");
  appendDomainEvent(store, "coverageEventsById", "decide", {
    coverageId,
    frameworkId: input.frameworkId,
    membershipId: input.membershipId,
    timeBoxRef: structuredClone(input.timeBoxRef),
    policyVersion: Number(input.policyVersion),
    decision: "no_deployment",
    reason,
    supersedesCoverageId: input.supersedesCoverageId || null
  }, options2);
  return coverageId;
}
function revokeCoverageDecision(store, input, options2 = {}) {
  const reason = text(input.reason);
  if (!reason) throw new Error("\u64A4\u9500\u65E0\u90E8\u7F72\u51B3\u5B9A\u9700\u8981\u539F\u56E0");
  appendDomainEvent(store, "coverageEventsById", "revoke", { coverageId: input.coverageId, reason }, options2);
}
function outcomePlacement(projection, outcomeId) {
  return activeValues(projection.placementsById).find((placement) => placement.outcomeId === outcomeId) || null;
}
function outcomeRelationSummary(projection, outcomeId) {
  const relations = activeTemporalRelations(projection);
  const incomingPrecedes = relations.filter((relation) => relation.relationType === "precedes" && relation.targetOutcomeId === outcomeId);
  const incomingRequires = relations.filter((relation) => relation.relationType === "requires" && relation.targetOutcomeId === outcomeId);
  const contributors = relations.filter((relation) => relation.relationType === "contributes_to" && relation.targetOutcomeId === outcomeId);
  const children = activeValues(projection.outcomesById).filter((outcome) => outcome.outlineParentId === outcomeId);
  return { incomingPrecedes, incomingRequires, contributors, children };
}
function outcomeReadiness(projection, outcomeId) {
  const outcome = projection.outcomesById[outcomeId];
  if (!outcome || outcome.status !== "active") return { ready: false, reason: "outcome-unavailable", completed: 0, total: 0 };
  const summary = outcomeRelationSummary(projection, outcomeId);
  const painted = (id) => projection.completionByOutcomeId[id]?.painted === true;
  const requiredReady = summary.incomingRequires.every((relation) => painted(relation.sourceOutcomeId));
  if (outcome.outcomeKind !== "stage_gate") {
    return { ready: requiredReady, reason: requiredReady ? "ready" : "requirements-incomplete", completed: summary.incomingRequires.filter((relation) => painted(relation.sourceOutcomeId)).length, total: summary.incomingRequires.length };
  }
  const policy = projection.gatePoliciesByOutcomeId[outcomeId] || { mode: "all", threshold: null };
  const completed = summary.contributors.filter((relation) => painted(relation.sourceOutcomeId)).length;
  const total = summary.contributors.length;
  const gateReady = total > 0 && (policy.mode === "threshold_count" ? completed >= policy.threshold : completed === total);
  return { ready: requiredReady && gateReady, reason: gateReady ? requiredReady ? "ready" : "requirements-incomplete" : "contributors-incomplete", completed, total, policy };
}
function placementMatchesBoxDirectly(placement, timeBox) {
  return placement?.status === "active" && placement.declaredScale === timeBox.scale && placement.homeTimeBoxRef?.id === timeBox.id;
}
function placementOverlapsBox(placement, timeBox) {
  return placement?.status === "active" && intervalsOverlap(placement.startDate, placement.endDateExclusive, timeBox.startDate, timeBox.endDateExclusive);
}
function coverageDecisionFor(projection, frameworkId, membershipId, timeBox) {
  return activeValues(projection.coverageById).find(
    (coverage) => coverage.frameworkId === frameworkId && coverage.membershipId === membershipId && coverage.policyVersion === timeBox.policyVersion && coverage.timeBoxRef?.id === timeBox.id
  ) || null;
}
function buildFrameworkDiagnostics(projection, frameworkId, today = localDate()) {
  const diagnostics = [];
  const activeMemberships = activeValues(projection.membershipsById).filter((membership) => membership.frameworkId === frameworkId);
  const activeOutcomes = activeValues(projection.outcomesById).filter((outcome) => outcome.frameworkId === frameworkId);
  for (const membership of activeMemberships) {
    if (membership.sourceState === "unknown") diagnostics.push({ type: "provider_degraded", membershipId: membership.id, label: membership.lastKnownLabel });
    if (!activeOutcomes.some((outcome) => outcome.membershipId === membership.id)) diagnostics.push({ type: "membership_without_outcome", membershipId: membership.id, label: membership.lastKnownLabel });
  }
  for (const outcome of activeOutcomes) {
    const placement = outcomePlacement(projection, outcome.id);
    if (!placement) diagnostics.push({ type: "outcome_unscheduled", outcomeId: outcome.id, title: outcome.title });
    else if (compareDate(placement.endDateExclusive, addDays(today, 1)) <= 0 && (projection.localDirectionModel || projection.completionByOutcomeId[outcome.id]?.painted !== true)) {
      diagnostics.push({ type: projection.localDirectionModel ? "past_due" : "past_unpainted", outcomeId: outcome.id, title: outcome.title, dueOn: placement.dueOn || addDays(placement.endDateExclusive, -1) });
    }
    if (!projection.localDirectionModel && outcome.outcomeKind === "stage_gate") {
      const readiness = outcomeReadiness(projection, outcome.id);
      if (!readiness.ready) diagnostics.push({ type: "gate_not_ready", outcomeId: outcome.id, title: outcome.title, ...readiness });
    }
  }
  for (const relation of activeTemporalRelations(projection).filter((item) => item.frameworkId === frameworkId)) {
    const message = temporalRelationViolation(projection, relation);
    if (message) diagnostics.push({
      type: "temporal_relation_conflict",
      relationId: relation.id,
      sourceOutcomeId: relation.sourceOutcomeId,
      targetOutcomeId: relation.targetOutcomeId,
      relationType: relation.relationType,
      message
    });
  }
  return diagnostics;
}
function reduceCustomFrames(projection, events) {
  const frames = projection.customFramesById = {};
  const bindings = projection.customFrameBindingsById = {};
  const activePairs = /* @__PURE__ */ new Set();
  const fail = (message) => projection.diagnostics.push(`\u81EA\u5B9A\u4E49\u65F6\u95F4\u5E27\uFF1A${message}`);
  const validId = (id) => typeof id === "string" && id.trim().length > 0 && !["__proto__", "constructor", "prototype"].includes(id);
  const validOrder = (value) => Number.isSafeInteger(value) && value >= 0;
  const validField = (key, value) => key === "order" ? validOrder(value) : typeof value === "string" && (key !== "title" || value.trim().length > 0);
  for (const event2 of events.filter((event3) => String(event3.type).startsWith("custom-frame-"))) {
    const type = event2.type.slice("custom-frame-".length);
    if (!validId(event2.frameId)) {
      fail("\u5E27 ID \u65E0\u6548");
      continue;
    }
    const frame = frames[event2.frameId];
    if (type === "create") {
      if (frame || !validId(event2.frameworkId) || !projection.frameworksById[event2.frameworkId] || !validField("title", event2.title) || !validField("order", event2.order) || typeof event2.timeDescription !== "string" || typeof event2.description !== "string") {
        fail("\u521B\u5EFA\u4E8B\u4EF6\u5B57\u6BB5\u65E0\u6548\u6216\u5E27 ID \u5DF2\u4F7F\u7528");
        continue;
      }
      frames[event2.frameId] = {
        id: event2.frameId,
        frameworkId: event2.frameworkId,
        title: event2.title,
        timeDescription: event2.timeDescription,
        description: event2.description,
        order: event2.order,
        status: "active",
        createdAt: event2.createdAt,
        updatedAt: event2.createdAt
      };
    } else if (["revise", "archive", "restore"].includes(type)) {
      const expected = type === "restore" ? "archived" : "active";
      if (!frame || frame.status !== expected) {
        fail("\u5E27\u751F\u547D\u5468\u671F\u65E0\u6548");
        continue;
      }
      if (type === "revise") {
        const patch = event2.patch;
        if (!patch || typeof patch !== "object" || Array.isArray(patch) || !Object.keys(patch).length || Object.entries(patch).some(([key, value]) => !["title", "timeDescription", "description", "order"].includes(key) || !validField(key, value))) {
          fail("\u4FEE\u6539\u4E8B\u4EF6\u5B57\u6BB5\u65E0\u6548");
          continue;
        }
        applyPatch(frame, patch, ["title", "timeDescription", "description", "order"]);
      } else frame.status = type === "archive" ? "archived" : "active";
      frame.updatedAt = event2.createdAt;
    } else if (type === "bind") {
      if (!frame || frame.status !== "active" || !validId(event2.bindingId) || !validId(event2.outcomeId) || bindings[event2.bindingId] || !projection.outcomesById[event2.outcomeId] || projection.outcomesById[event2.outcomeId].frameworkId !== frame.frameworkId) {
        fail("\u5173\u8054\u4E8B\u4EF6\u8EAB\u4EFD\u6216\u751F\u547D\u5468\u671F\u65E0\u6548");
        continue;
      }
      const pair = JSON.stringify([event2.frameId, event2.outcomeId]);
      if (activePairs.has(pair)) {
        fail("\u91CD\u590D\u7684\u6D3B\u8DC3\u5173\u8054\u4E8B\u4EF6");
        continue;
      }
      activePairs.add(pair);
      bindings[event2.bindingId] = { id: event2.bindingId, frameId: event2.frameId, outcomeId: event2.outcomeId, status: "active" };
    } else if (type === "unbind") {
      const binding = validId(event2.bindingId) ? bindings[event2.bindingId] : null;
      if (!frame || frame.status !== "active" || !binding || binding.status !== "active" || binding.frameId !== event2.frameId) {
        fail("\u89E3\u9664\u5173\u8054\u76EE\u6807\u6216\u751F\u547D\u5468\u671F\u65E0\u6548");
        continue;
      }
      activePairs.delete(JSON.stringify([binding.frameId, binding.outcomeId]));
      binding.status = "unbound";
    } else fail(`\u672A\u77E5\u4E8B\u4EF6 ${type}`);
  }
  for (const frame of Object.values(frames)) {
    if (!projection.frameworksById[frame.frameworkId] || !text(frame.title) || !Number.isFinite(frame.order) || typeof frame.timeDescription !== "string" || typeof frame.description !== "string") fail("\u5E27\u5185\u5BB9\u65E0\u6548");
  }
  const pairs = /* @__PURE__ */ new Set();
  for (const binding of Object.values(bindings)) {
    const frame = frames[binding.frameId], outcome = projection.outcomesById[binding.outcomeId];
    if (!frame || !outcome || outcome.frameworkId !== frame.frameworkId) fail("\u8DE8\u6846\u67B6\u6216\u7F3A\u5931\u6210\u679C\u5173\u8054");
    if (binding.status === "active") {
      const key = JSON.stringify([binding.frameId, binding.outcomeId]);
      if (pairs.has(key)) fail("\u91CD\u590D\u7684\u6D3B\u8DC3\u5173\u8054");
      pairs.add(key);
    }
  }
}
function customFrameForWrite(store, frameId, allowArchived = false) {
  const projection = reduceTemporalStore(store), frame = projection.customFramesById[frameId];
  if (!frame || !allowArchived && frame.status !== "active" || projection.frameworksById[frame.frameworkId]?.status !== "active") throw new Error("\u65F6\u95F4\u5E27\u5DF2\u5F52\u6863\u6216\u4E0D\u5B58\u5728");
  return { frame, projection };
}
function createCustomFrame(store, input, options2 = {}) {
  const projection = reduceTemporalStore(store), title = text(input.title);
  if (!title) throw new Error("\u8BF7\u586B\u5199\u65F6\u95F4\u5E27\u540D\u79F0");
  if (projection.frameworksById[input.frameworkId]?.status !== "active") throw new Error("\u65F6\u95F4\u6846\u67B6\u4E0D\u5B58\u5728");
  const frameId = options2.frameId || stableId("custom_frame");
  if (projection.customFramesById[frameId]) throw new Error("\u65F6\u95F4\u5E27 ID \u5DF2\u4F7F\u7528");
  migrateLocalDirections(store, options2);
  setBaseSchema(store, Math.max(baseSchema(store), CUSTOM_FRAME_SCHEMA_VERSION));
  const order = Math.max(-1, ...Object.values(projection.customFramesById).filter((f) => f.frameworkId === input.frameworkId).map((f) => f.order)) + 1;
  appendDomainEvent(store, "frameworkEventsById", "custom-frame-create", {
    frameId,
    frameworkId: input.frameworkId,
    title,
    timeDescription: text(input.timeDescription),
    description: text(input.description),
    order
  }, options2);
  return frameId;
}
function reviseCustomFrame(store, input, options2 = {}) {
  customFrameForWrite(store, input.frameId);
  const title = text(input.title);
  if (!title) throw new Error("\u8BF7\u586B\u5199\u65F6\u95F4\u5E27\u540D\u79F0");
  appendDomainEvent(store, "frameworkEventsById", "custom-frame-revise", {
    frameId: input.frameId,
    patch: { title, timeDescription: text(input.timeDescription), description: text(input.description) }
  }, options2);
}
function setCustomFrameArchived(store, frameId, archived, options2 = {}) {
  const { frame } = customFrameForWrite(store, frameId, true);
  if (frame.status === (archived ? "archived" : "active")) return;
  appendDomainEvent(store, "frameworkEventsById", archived ? "custom-frame-archive" : "custom-frame-restore", { frameId }, options2);
}
function orderedCustomFrames(projection, frameworkId, archived = false) {
  return Object.values(projection.customFramesById || {}).filter((f) => f.frameworkId === frameworkId && f.status === (archived ? "archived" : "active")).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}
function moveCustomFrame(store, frameId, delta, options2 = {}) {
  const { frame, projection } = customFrameForWrite(store, frameId);
  if (delta !== -1 && delta !== 1) throw new Error("\u6392\u5E8F\u65B9\u5411\u65E0\u6548");
  const frames = orderedCustomFrames(projection, frame.frameworkId), at = frames.findIndex((f) => f.id === frameId), other = at + delta;
  if (other < 0 || other >= frames.length) return;
  [frames[at], frames[other]] = [frames[other], frames[at]];
  frames.forEach((f, index) => {
    if (f.order !== index) appendDomainEvent(store, "frameworkEventsById", "custom-frame-revise", { frameId: f.id, patch: { order: index } }, options2);
  });
}
function customFrameBindingIndex(projection) {
  const index = /* @__PURE__ */ new Map();
  for (const b of Object.values(projection.customFrameBindingsById || {})) {
    if (b.status !== "active") continue;
    if (!index.has(b.frameId)) index.set(b.frameId, []);
    index.get(b.frameId).push(b);
  }
  return index;
}
function expandCustomFrameSelection(projection, frameworkId, outcomeIds, includeDescendants = false) {
  const selected = new Set(outcomeIds);
  for (const id of selected) {
    const outcome = projection.outcomesById[id];
    if (!outcome || outcome.status !== "active" || outcome.frameworkId !== frameworkId || projection.membershipsById[outcome.membershipId]?.status !== "active") throw new Error("\u9009\u4E2D\u7684\u6210\u679C\u4E0D\u5728\u5F53\u524D\u6846\u67B6\u6216\u5DF2\u79FB\u9664\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
  }
  if (includeDescendants) {
    const children = /* @__PURE__ */ new Map();
    for (const outcome of Object.values(projection.outcomesById)) {
      if (outcome.status !== "active" || outcome.frameworkId !== frameworkId || projection.membershipsById[outcome.membershipId]?.status !== "active") continue;
      if (!children.has(outcome.outlineParentId)) children.set(outcome.outlineParentId, []);
      children.get(outcome.outlineParentId).push(outcome.id);
    }
    const queue = [...selected];
    for (let i = 0; i < queue.length; i++) for (const child of children.get(queue[i]) || []) {
      if (!selected.has(child)) {
        selected.add(child);
        queue.push(child);
      }
    }
  }
  return [...selected];
}
function bindCustomFrameOutcomes(store, input, options2 = {}) {
  const { frame, projection } = customFrameForWrite(store, input.frameId);
  const ids = expandCustomFrameSelection(projection, frame.frameworkId, input.outcomeIds || [], input.includeDescendants === true);
  if (!ids.length) throw new Error("\u8BF7\u9009\u62E9\u8981\u5173\u8054\u7684\u6210\u679C");
  const existing = new Set((customFrameBindingIndex(projection).get(frame.id) || []).map((b) => b.outcomeId));
  for (const outcomeId of ids) if (!existing.has(outcomeId)) {
    appendDomainEvent(store, "frameworkEventsById", "custom-frame-bind", { frameId: frame.id, outcomeId, bindingId: stableId("frame_binding") }, options2);
  }
  return ids;
}
function unbindCustomFrameOutcome(store, frameId, outcomeId, options2 = {}) {
  const { projection } = customFrameForWrite(store, frameId);
  for (const binding of customFrameBindingIndex(projection).get(frameId) || []) if (binding.outcomeId === outcomeId) {
    appendDomainEvent(store, "frameworkEventsById", "custom-frame-unbind", { frameId, bindingId: binding.id }, options2);
  }
}

// src/tree-actions.mjs
function event(store, type, key, fields) {
  enableTreeSchema(store);
  return appendDomainEvent(store, "frameworkEventsById", type, { key, fields });
}
function setBranchArchived(store, id, archived) {
  const { nodes } = treeModel(store, reduceTemporalStore(store));
  const node = nodes.get(id);
  if (!node || typeof archived !== "boolean") throw Error("\u627E\u4E0D\u5230\u8981\u5904\u7406\u7684\u5206\u652F");
  if (archived ? !!node.archivedBy : node.archivedBy !== id) throw Error("\u5206\u652F\u5F52\u6863\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
  enableTreeSchema(store);
  store.schemaVersion = 7;
  event(store, "tree-branch-archive", id, { archived });
}
function setTreeAlias(store, id, value) {
  const alias = value.trim();
  if (!id || alias && !aliasPattern.test(alias)) throw Error("\u4E49\u540D\u987B\u4EE5\u5927\u5199\u5B57\u6BCD\u5F00\u5934\uFF0C\u540E\u63A5\u6C49\u5B57\u3001\u5B57\u6BCD\u6216\u6570\u5B57");
  enableTreeSchema(store);
  appendDomainEvent(store, "frameworkEventsById", "tree-alias", { key: id, value: alias });
}
function writeNode(store, id, parent, values) {
  const title = values.title.trim(), start = values.start || "", end = values.end || "", description = (values.description || "").trim();
  if (!title) throw Error("\u8BF7\u8F93\u5165\u8282\u70B9\u540D\u79F0");
  checkDates(start, end);
  const p = reduceTemporalStore(store), { nodes } = treeModel(store, p);
  const owner = parent ? nodes.get(parent) : null;
  if (owner?.archivedBy || nodes.get(id)?.archivedBy) throw Error("\u8BF7\u5148\u6062\u590D\u5F52\u6863\u5206\u652F");
  if (parent && !owner) throw Error("\u76EE\u6807\u4E0A\u7EA7\u5DF2\u53D8\u5316");
  if (!id) {
    id = treeKey("node", stableId("node"));
    event(store, "tree-node", id, { title, start, end, description, parent, owner: owner?.framework || "" });
    return id;
  }
  const n = nodes.get(id);
  if (!n) throw Error("\u5F53\u524D\u8282\u70B9\u5DF2\u7ECF\u5931\u6548");
  const patch = {};
  if (parent !== n.parent) {
    if (n.kind === "framework" && parent) throw Error("\u65F6\u95F4\u6846\u67B6\u5B9E\u4F8B\u4F4D\u4E8E\u9876\u5C42");
    if (parent && ancestors(nodes, parent).some((x) => x.id === id)) throw Error("\u4E0D\u80FD\u79FB\u5165\u81EA\u8EAB\u6216\u5B50\u6811");
    if (n.framework && owner?.framework && owner.framework !== n.framework) throw Error("\u5DF2\u6709\u6846\u67B6\u5F52\u5C5E\u7684\u8282\u70B9\u4E0D\u80FD\u8DE8\u539F\u6846\u67B6\u79FB\u52A8");
    patch.parent = parent;
  }
  if (title !== n.title) {
    if (n.kind === "outcome") reviseOutcome(store, { outcomeId: n.source, title });
    else if (n.kind === "framework") appendDomainEvent(store, "frameworkEventsById", "revise", { frameworkId: n.source, patch: { title } });
    else if (n.kind === "item") appendDomainEvent(store, "frameworkEventsById", "item-revise", { frameworkItemId: n.source, patch: { title } });
    else if (n.kind === "direction") appendDomainEvent(store, "membershipEventsById", "refresh-label", { membershipId: n.source, patch: { lastKnownLabel: title } });
    else patch.title = title;
  }
  if (description !== n.description) patch.description = description;
  if (start !== n.start || end !== n.end) {
    const framework = p.frameworksById[n.framework];
    if (n.kind !== "framework" && framework && (start && start < framework.startDate || end && end >= framework.endDateExclusive)) throw Error("\u65E5\u671F\u8D85\u51FA\u6240\u5C5E\u65F6\u95F4\u6846\u67B6");
    if (n.kind === "framework") {
      if (!start || !end) throw Error("\u5DF2\u6709\u6846\u67B6\u7684\u65E5\u5386\u8FB9\u754C\u9700\u8981\u4E24\u4E2A\u65E5\u671F");
      reviseFrameworkBoundary(store, { frameworkId: n.source, startDate: start, endDateExclusive: addDays(end, 1), reason: "\u7F16\u8F91\u6811\u8282\u70B9\u8D77\u6B62\u65E5\u671F" });
    } else if (n.kind === "direction") {
      appendDomainEvent(store, "membershipEventsById", "revise-window", { membershipId: n.source, patch: { planningStart: start || null, planningEndDateExclusive: end ? addDays(end, 1) : null } });
    } else if (n.kind === "outcome") {
      const pl = outcomePlacement(p, n.source);
      if (start && end) {
        if (pl?.dueOn && (pl.dueOn < start || pl.dueOn > end)) throw Error("\u539F\u76EE\u6807\u5B8C\u6210\u65E5\u8D85\u51FA\u65B0\u533A\u95F4\uFF0C\u8BF7\u5148\u5728\u539F\u6392\u671F\u4E2D\u6838\u5BF9");
        const scale = pl?.declaredScale || "year";
        const v = { frameworkId: n.framework, outcomeId: n.source, mode: start === end ? "point" : "interval", startDate: start, endDateExclusive: addDays(end, 1), dueOn: pl?.dueOn || null, declaredScale: scale, homeTimeBoxRef: canonicalTimeBox(scale, start, framework) };
        (pl ? moveOutcomePlacement : placeOutcome)(store, v);
        event(store, "tree-partial-clear", id, {});
      } else {
        if (pl?.dueOn) throw Error("\u539F\u6392\u671F\u542B\u76EE\u6807\u5B8C\u6210\u65E5\uFF0C\u8BF7\u5148\u5728\u539F\u6392\u671F\u4E2D\u6838\u5BF9\u540E\u518D\u89E3\u9664\u6392\u671F");
        if (pl) unassignOutcomePlacement(store, { outcomeId: n.source, reason: "\u8282\u70B9\u8C03\u6574\u4E3A\u672A\u5B8C\u6574\u6392\u671F" });
        patch.start = start;
        patch.end = end;
      }
    } else {
      patch.start = start;
      patch.end = end;
    }
  }
  if (Object.keys(patch).length) event(store, "tree-node", id, patch);
  return id;
}
function writeFlag(store, id, values) {
  const title = values.title.trim(), date = values.date || "", targets = [...new Set(values.targets || [])];
  if (!title) throw Error("\u8BF7\u586B\u5199\u91CC\u7A0B\u7891\u540D\u79F0");
  checkDates("", date);
  const p = reduceTemporalStore(store), { nodes, flags } = treeModel(store, p);
  for (const key2 of targets) {
    if (!nodes.has(key2)) throw Error("\u76EE\u6807\u8282\u70B9\u5DF2\u53D8\u5316");
    if ([...flags.values()].some((f) => f.id !== id && f.targets.includes(key2))) throw Error("\u8BE5\u8282\u70B9\u5DF2\u6709\u91CC\u7A0B\u7891\u724C\uFF0C\u8BF7\u5148\u8C03\u6574\u539F\u724C");
  }
  const old = id ? flags.get(id) : null;
  for (const key2 of /* @__PURE__ */ new Set([...old?.targets || [], ...targets])) {
    if (nodes.get(key2)?.archivedBy && Boolean(old?.targets.includes(key2)) !== targets.includes(key2))
      throw Error("\u8BF7\u5148\u6062\u590D\u5F52\u6863\u5206\u652F\uFF0C\u518D\u4FEE\u6539\u5B83\u7684\u91CC\u7A0B\u7891\u6307\u5411");
  }
  if (id && !old) throw Error("\u8BE5\u724C\u5DF2\u505C\u7528");
  if (old?.source) {
    if (!date) throw Error("\u5386\u53F2\u91CC\u7A0B\u7891\u9700\u8981\u4FDD\u7559\u76EE\u6807\u65E5\u671F");
    if (title !== old.title || date !== old.date) reviseFrameworkMilestone(store, { milestoneId: old.source, targetDate: date, achievement: title });
    const original = Object.values(p.frameworkMilestoneBindingsById).filter((b) => b.status === "active" && b.milestoneId === old.source);
    const keyOf = (b) => treeKey(b.targetType === "membership" ? "direction" : "outcome", b.targetId);
    for (const b of original) if (!targets.includes(keyOf(b))) unbindFrameworkMilestone(store, { bindingId: b.id });
    const extra = [];
    for (const key2 of targets) {
      if (original.some((b) => keyOf(b) === key2)) continue;
      const n = nodes.get(key2);
      if (n.framework !== old.framework) throw Error("\u539F\u91CC\u7A0B\u7891\u53EA\u80FD\u6307\u5411\u672C\u6846\u67B6\u5185\u7684\u4F4D\u7F6E");
      if (n.kind === "direction" || n.kind === "outcome") bindFrameworkMilestone(store, { milestoneId: old.source, targetType: n.kind === "direction" ? "membership" : "outcome", targetId: n.source });
      else extra.push(key2);
    }
    event(store, "tree-flag-extra", id, { targets: extra });
    return id;
  }
  const key = id || treeKey("flag", stableId("flag"));
  event(store, "tree-flag", key, { title, date, targets });
  return key;
}

// src/tree-view.mjs
function el(parent, tag, text2 = "", cls = "") {
  const e = parent.ownerDocument.createElement(tag);
  e.textContent = text2;
  if (cls) e.className = cls;
  parent.appendChild(e);
  return e;
}
function action(parent, text2, fn, cls = "") {
  const b = el(parent, "button", text2, cls);
  b.type = "button";
  b.onclick = () => Promise.resolve().then(fn).catch((err) => new import_obsidian.Notice(err.message, 8e3));
  return b;
}
function iconAction(parent, label, icon, run, showLabel = false) {
  const b = action(parent, "", run, showLabel ? "tft-icon-label" : "tft-icon");
  b.setAttribute("aria-label", label);
  b.title = label;
  const glyph = el(b, "span", "", "tft-glyph");
  glyph.setAttribute("aria-hidden", "true");
  (0, import_obsidian.setIcon)(glyph, icon);
  if (showLabel) el(b, "span", label);
  return b;
}
var path = (model, id) => ancestors(model.nodes, id).map((x) => x.title).join(" \u203A ");
var labelOf = (model, m) => model.aliases.get(m.relationId) || m.label;
var options = (nodes) => Array.from(nodes.values(), (n) => [n.id, ancestors(nodes, n.id).map((x) => x.title).join(" \u203A ")]);
var dateField = (key, label) => ({ key, label, type: "date" });
var TreeScreen = class {
  constructor(view, Form, Confirm) {
    this.Confirm = Confirm;
    this.showArchived = false;
    this.view = view;
    this.Form = Form;
    this.plugin = view.plugin;
    this.tab = "tree";
    this.selected = "";
    this.query = "";
    this.drawers = new KeywordDrawers(this);
    this.folded = /* @__PURE__ */ new Set();
    this.knownNodes = /* @__PURE__ */ new Set();
    this.timer = null;
    this.position = [0, 0];
  }
  stop() {
    this.drawers.detach();
    this.resize?.disconnect();
    clearTimeout(this.timer);
    this.timer = null;
    this.host = null;
  }
  capture() {
    if (this.canvas?.isConnected) this.position = [this.canvas.scrollLeft, this.canvas.scrollTop];
  }
  mount(host, store, projection) {
    this.stop();
    this.host = host;
    this.model = treeModel(store, projection);
    this.revision = store.revision;
    this.timezone = store.timezone || "Asia/Shanghai";
    this.today = dateInTimezone(/* @__PURE__ */ new Date(), this.timezone);
    const nodes = this.model.nodes;
    for (const n of nodes.values()) {
      if (this.knownNodes.has(n.id)) continue;
      this.knownNodes.add(n.id);
      const saved = this.plugin.uiState?.treeFoldedById?.[n.id];
      if (saved ?? ancestors(nodes, n.id).length >= 3) this.folded.add(n.id);
    }
    this.activeNodes = new Map([...nodes].filter(([, n]) => !n.archivedBy));
    this.ensureVisibleSelection();
    this.children = /* @__PURE__ */ new Map();
    this.flagsByTarget = /* @__PURE__ */ new Map();
    this.mountCache = /* @__PURE__ */ new Map();
    for (const n of nodes.values()) {
      if (!this.children.has(n.parent)) this.children.set(n.parent, []);
      this.children.get(n.parent).push(n);
    }
    for (const f of this.model.flags.values()) for (const id of f.targets) this.flagsByTarget.set(id, f);
    const pending = this.afterCommit;
    this.afterCommit = "";
    if (pending && nodes.has(pending)) this.reveal(pending);
    else this.paint();
    this.refreshDay();
    let width = host.clientWidth;
    this.resize = new ResizeObserver(() => {
      const current = host.clientWidth;
      if (width !== current && this.tab === "tree") this.nodeCard(this.selected)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      width = current;
    });
    this.resize.observe(host);
  }
  applyFoldPreference(id, folded) {
    if (!this.knownNodes.has(id) || this.folded.has(id) === folded) return;
    if (folded) this.folded.add(id);
    else this.folded.delete(id);
    if (this.host && this.tab === "tree") {
      this.capture();
      this.paint();
    }
  }
  ensureVisibleSelection() {
    const nodes = this.showArchived ? this.model.nodes : this.activeNodes;
    if (!nodes.has(this.selected)) {
      const branch = ancestors(this.model.nodes, this.selected);
      this.selected = branch.reverse().find((n) => nodes.has(n.id))?.id || nodes.keys().next().value || "";
    }
  }
  confirmArchive(n, archived) {
    const expectedRevision = this.revision;
    const count = [...this.model.nodes.values()].filter((item) => ancestors(this.model.nodes, item.id).some((a) => a.id === n.id)).length;
    const title = archived ? "\u5F52\u6863\u6846\u67B6\u5206\u652F" : "\u6062\u590D\u6846\u67B6\u5206\u652F";
    const message = archived ? "\u5F52\u6863\u300C" + n.title + "\u300D\u53CA\u5176\u5B50\u6811\uFF08\u5171 " + count + " \u4E2A\u8282\u70B9\uFF09\uFF1F\u65E5\u671F\u3001\u5173\u952E\u8BCD\u548C\u91CC\u7A0B\u7891\u4F1A\u968F\u5206\u652F\u4FDD\u7559\u3002" : "\u6062\u590D\u300C" + n.title + "\u300D\u5230\u539F\u4F4D\u7F6E\uFF1F\u6B64\u524D\u5355\u72EC\u5F52\u6863\u7684\u5B50\u5206\u652F\u4ECD\u4FDD\u7559\u5728\u5F52\u6863\u4E2D\u3002";
    new this.Confirm(this.plugin, title, message, async () => {
      await this.plugin.store.save((d) => setBranchArchived(d, n.id, archived), archived ? "tree-branch-archive" : "tree-branch-restore", { expectedRevision });
      if (!archived && this.host && this.tab === "tree") {
        this.afterCommit = n.id;
        await this.view.render();
      }
    }).open();
  }
  nodeCard(id) {
    return this.canvas?.querySelector('[data-node-id="' + CSS.escape(id) + '"].tft-face');
  }
  refreshDay() {
    if (!this.host) return;
    const now = Date.now(), day = (t) => dateInTimezone(new Date(t), this.timezone);
    this.today = day(now);
    this.updatePointers();
    const summary = this.side?.querySelector(".tft-summary"), n = this.model.nodes.get(this.selected);
    if (summary && n) summary.textContent = "\u65E5\u671F\u8FDB\u5EA6 \xB7 " + dayPointer(n.start, n.end, this.today).label;
    let lo = now, hi = now + 36 * 36e5;
    while (hi - lo > 500) {
      const mid = Math.floor((hi + lo) / 2);
      if (day(mid) === this.today) lo = mid;
      else hi = mid;
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refreshDay(), Math.max(500, hi - Date.now() + 100));
  }
  mounts(n) {
    if (!this.mountCache.has(n.id)) {
      const other = n.kind !== "outcome";
      this.mountCache.set(n.id, this.plugin.keywordBridge?.mounts(other ? n.id : n.source, other) || []);
    }
    return this.mountCache.get(n.id);
  }
  updatePointers() {
    if (!this.host) return;
    for (const bar of this.host.querySelectorAll(".tft-time")) {
      const n = this.model.nodes.get(bar.dataset.nodeId);
      if (!n) continue;
      const { ratio, label } = dayPointer(n.start, n.end, this.today || dateInTimezone(/* @__PURE__ */ new Date(), this.timezone));
      bar.title = "\u4ECA\u5929 " + this.today + " \xB7 " + label;
      bar.parentElement.title = bar.title;
      bar.setAttribute("aria-label", bar.title);
      bar.classList.toggle("is-undated", ratio === null);
      const marker = bar.firstElementChild;
      marker.hidden = ratio === null;
      if (ratio !== null) marker.style.left = ratio * 100 + "%";
    }
  }
  form(title, type, recordId, initial, fields, save) {
    const expectedRevision = this.revision;
    new this.Form(this.plugin, {
      title,
      recordType: "tree-" + type,
      recordId: recordId || null,
      baseRevision: expectedRevision,
      initial,
      fields,
      onSubmit: async (v, session) => {
        let target;
        await this.plugin.store.save((draft) => {
          target = save(draft, v);
        }, "tree-" + type, { expectedRevision: session.identity.baseRevision });
        if (target && ["edit", "create", "move"].includes(type) && this.host) {
          this.afterCommit = target;
          await this.view.render();
        }
      }
    }).open();
  }
  edit(n, parent) {
    const initial = n ? { title: n.title, description: n.description, start: n.start, end: n.end } : { title: "", description: "", start: "", end: "" };
    this.form(
      n ? "\u7F16\u8F91\u8282\u70B9" : "\u65B0\u589E\u8282\u70B9",
      n ? "edit" : "create",
      n?.id || parent || "root",
      initial,
      [{ key: "title", label: "\u8282\u70B9\u540D\u79F0" }, dateField("start", "\u5F00\u59CB\u65E5\u671F"), dateField("end", "\u7ED3\u675F\u65E5\u671F\uFF08\u542B\u5F53\u5929\uFF09"), { key: "description", label: "\u8282\u70B9\u8BF4\u660E", type: "textarea" }],
      (d, v) => writeNode(d, n?.id, parent, v)
    );
  }
  move(n) {
    const choices = options(this.activeNodes).filter(([id]) => !ancestors(this.model.nodes, id).some((x) => x.id === n.id));
    this.form(
      "\u79FB\u52A8\u8282\u70B9",
      "move",
      n.id,
      { parent: n.parent },
      [{ key: "parent", label: "\u65B0\u7684\u4E0A\u4E00\u7EA7", type: "select", options: [["", "\u6811\u6839"], ...choices] }],
      (d, v) => writeNode(d, n.id, v.parent, n)
    );
  }
  alias(n, m) {
    this.form(
      "\u7F16\u8F91\u672C\u5730\u4E49\u540D",
      "alias",
      m.relationId,
      { alias: this.model.aliases.get(m.relationId) || "" },
      [{ key: "alias", label: "\u4E49\u540D\uFF08\u5927\u5199\u5B57\u6BCD\u5F00\u5934\uFF0C\u7559\u7A7A\u4E3A\u5F85\u5B9A\u4E49\uFF09", placeholder: m.label }],
      (d, v) => {
        this.mountCache.delete(n.id);
        if (!this.mounts(n).some((x) => x.relationId === m.relationId)) throw Error("\u8BE5\u5173\u952E\u8BCD\u6302\u8F7D\u5DF2\u53D8\u5316");
        setTreeAlias(d, m.relationId, v.alias);
      }
    );
  }
  editFlag(f, target) {
    const initial = f ? { title: f.title, date: f.date, targets: [...f.targets] } : { title: "", date: "", targets: target ? [target] : [] };
    const targets = { key: "targets", label: "\u6307\u5411\u4F4D\u7F6E", wide: true, render: (value, changed) => {
      const wrap = this.host.ownerDocument.createElement("div");
      wrap.className = "tft-targets";
      const chosen = new Set(value);
      const search = el(wrap, "input");
      search.type = "search";
      search.placeholder = "\u67E5\u627E\u8282\u70B9\u8DEF\u5F84";
      const rows = [];
      for (const [id, title] of options(this.model.nodes)) {
        const row = el(wrap, "label");
        const box = el(row, "input");
        box.type = "checkbox";
        box.checked = chosen.has(id);
        const used = this.flagsByTarget.get(id);
        const archived = !!this.model.nodes.get(id)?.archivedBy;
        if (archived && !box.checked) {
          row.remove();
          continue;
        }
        box.disabled = archived || !!used && used.id !== f?.id;
        el(row, "span", title + (archived ? " \xB7 \u5DF2\u5F52\u6863" : box.disabled ? " \xB7 \u5DF2\u6709\u724C" : ""));
        box.onchange = () => {
          if (box.checked) chosen.add(id);
          else chosen.delete(id);
          changed([...chosen]);
        };
        rows.push([row, title]);
      }
      search.oninput = () => {
        for (const [row, title] of rows) row.hidden = !title.toLowerCase().includes(search.value.trim().toLowerCase());
      };
      return wrap;
    } };
    this.form(
      f ? "\u7F16\u8F91\u91CC\u7A0B\u7891\u724C" : "\u65B0\u589E\u91CC\u7A0B\u7891\u724C",
      f ? "flag-edit" : "flag-create",
      f?.id || target || "root",
      initial,
      [{ key: "title", label: "\u724C\u5B50\u540D\u79F0" }, dateField("date", "\u91CC\u7A0B\u7891\u65E5\u671F"), targets],
      (d, v) => writeFlag(d, f?.id, v)
    );
  }
  reveal(id, relation) {
    if (!this.model?.nodes.has(id)) return false;
    if (this.model.nodes.get(id).archivedBy) this.showArchived = true;
    this.selected = id;
    this.tab = "tree";
    this.query = "";
    for (const a of ancestors(this.model.nodes, this.model.nodes.get(id).parent)) this.folded.delete(a.id);
    this.paint();
    const card = this.canvas.querySelector('[data-node-id="' + CSS.escape(id) + '"].tft-face');
    const chip = relation && this.canvas.querySelector('[data-relation-id="' + CSS.escape(relation) + '"]');
    const focus = chip || card?.querySelector("button");
    (chip || card)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    focus?.focus({ preventScroll: true });
    focus?.classList.add("tft-highlight");
    return true;
  }
  paint() {
    const root = this.host;
    if (!root) return;
    root.replaceChildren();
    root.classList.add("tft-shell");
    const heading = el(root, "header", "", "tft-head");
    el(heading, "h2", "\u65F6\u95F4\u6846\u67B6");
    const nav = el(heading, "nav", "", "tft-nav");
    nav.setAttribute("aria-label", "\u65F6\u95F4\u6846\u67B6\u89C6\u56FE");
    for (const [id, label, icon] of [["tree", "\u6846\u67B6\u6811", "git-fork"], ["caps", "\u4E49\u80F6\u56CA", "tags"], ["flags", "\u91CC\u7A0B\u7891\u724C", "flag"]]) {
      const b = iconAction(nav, label, icon, () => {
        this.tab = id;
        this.query = "";
        this.position = [0, 0];
        this.paint();
      }, true);
      b.setAttribute("aria-pressed", String(this.tab === id));
    }
    action(heading, "\u539F\u6709\u89C6\u56FE", () => {
      this.view.environment.mode = "time";
      this.view.render();
    }, "tft-legacy-view");
    const tools = el(root, "div", "", "tft-tools");
    if (this.tab === "tree") action(tools, "\uFF0B \u9876\u5C42\u8282\u70B9", () => this.edit(null, ""));
    if (this.tab === "tree" && this.activeNodes.size < this.model.nodes.size) {
      const toggle = action(tools, this.showArchived ? "\u9690\u85CF\u5DF2\u5F52\u6863" : "\u663E\u793A\u5DF2\u5F52\u6863", () => {
        this.capture();
        this.showArchived = !this.showArchived;
        if (this.showArchived) {
          for (const n of this.model.nodes.values()) if (n.archivedBy === n.id) {
            for (const parent of ancestors(this.model.nodes, n.parent)) this.folded.delete(parent.id);
          }
        }
        this.ensureVisibleSelection();
        this.paint();
      });
      toggle.setAttribute("aria-pressed", String(this.showArchived));
    }
    if (this.tab === "flags") action(tools, "\uFF0B \u65B0\u5EFA\u91CC\u7A0B\u7891\u724C", () => this.editFlag(null, ""));
    const input = el(tools, "input");
    input.type = "search";
    input.placeholder = this.tab === "caps" ? "\u641C\u7D22\u4E49\u540D\u3001\u539F\u5173\u952E\u8BCD\u6216\u8282\u70B9\u8DEF\u5F84" : "\u641C\u7D22\u8282\u70B9\u3001\u5173\u952E\u8BCD\u3001\u91CC\u7A0B\u7891";
    input.setAttribute("aria-label", input.placeholder);
    input.value = this.query;
    const matches = el(root, "div", "", "tft-matches");
    const layout = el(root, "div", "", "tft-layout");
    this.canvas = el(layout, "div", "", "tft-canvas");
    this.drawers.attach(this.canvas);
    this.side = el(layout, "aside", "", "tft-detail");
    const search = () => {
      this.query = input.value;
      if (this.tab === "tree") {
        matches.replaceChildren();
        const q = this.query.trim().toLowerCase();
        if (q) {
          const hits = [...(this.showArchived ? this.model.nodes : this.activeNodes).values()].filter((n) => [n.title, path(this.model, n.id), this.flagsByTarget.get(n.id)?.title, ...this.mounts(n).flatMap((m) => [m.label, labelOf(this.model, m)])].some((v) => v?.toLowerCase().includes(q)));
          for (const n of hits) action(matches, path(this.model, n.id), () => this.reveal(n.id));
          if (!hits.length) el(matches, "small", "\u6CA1\u6709\u5339\u914D\u9879");
        }
      } else this.index();
    };
    if (this.tab === "tree") {
      const forest = el(this.canvas, "div", "", "tft-forest");
      for (const n of this.children.get("") || []) if (this.showArchived || !n.archivedBy) this.branch(forest, n);
      if (!this.model.nodes.size) el(forest, "p", "\u4ECE\u300C\uFF0B \u9876\u5C42\u8282\u70B9\u300D\u5F00\u59CB\u3002");
      else if (!this.activeNodes.size && !this.showArchived) el(forest, "p", "\u6240\u6709\u5206\u652F\u5747\u5DF2\u5F52\u6863\uFF0C\u53EF\u70B9\u51FB\u300C\u663E\u793A\u5DF2\u5F52\u6863\u300D\u67E5\u770B\u3002");
      this.details();
      this.updatePointers();
    }
    search();
    input.oninput = search;
    this.canvas.scrollLeft = this.position[0];
    this.canvas.scrollTop = this.position[1];
  }
  switchNode(n) {
    this.selected = n.id;
    for (const c of this.canvas.querySelectorAll(".tft-face")) c.classList.toggle("is-selected", c.dataset.nodeId === n.id);
    this.details();
  }
  branch(parent, n) {
    const children = (this.children.get(n.id) || []).filter((child) => this.showArchived || !child.archivedBy), expanded = children.length && !this.folded.has(n.id);
    const line = el(parent, "div", "", "tft-branch" + (expanded ? " has-children" : "")), unit = el(line, "div", "", "tft-unit");
    const flag = this.flagsByTarget.get(n.id);
    if (flag && !n.archivedBy) action(unit, "\u2691 " + flag.title, () => this.editFlag(flag), "tft-flag").title = flag.date || "\u672A\u5B9A\u65E5\u671F";
    const card = el(unit, "div", "", "tft-face" + (n.id === this.selected ? " is-selected" : ""));
    card.dataset.nodeId = n.id;
    if (n.archivedBy) {
      card.classList.add("is-archived");
      card.setAttribute("aria-label", n.title + " \xB7 \u5DF2\u5F52\u6863");
    }
    const pick = action(card, n.title, () => this.switchNode(n), "tft-pick");
    el(pick, "small", n.start && n.end ? n.start + " \u2014 " + n.end : n.start ? "\u59CB " + n.start : n.end ? "\u81F3 " + n.end : "\u672A\u5B9A\u65E5\u671F");
    if (n.archivedBy) el(pick, "small", "\u5DF2\u5F52\u6863", "tft-archived-label");
    if (children.length) {
      const b = action(card, expanded ? "\u2212" : "+", async () => {
        const folded = !this.folded.has(n.id);
        this.applyFoldPreference(n.id, folded);
        await this.plugin.setTreeFolded(n.id, folded);
      }, "tft-toggle");
      b.setAttribute("aria-label", (expanded ? "\u6298\u53E0" : "\u5C55\u5F00") + n.title);
      b.setAttribute("aria-expanded", String(Boolean(expanded)));
    }
    const bar = el(card, "div", "", "tft-time");
    bar.dataset.nodeId = n.id;
    el(bar, "i", "", "tft-pointer");
    for (const m of this.mounts(n)) {
      const b = action(unit, "\u2301 " + labelOf(this.model, m), () => this.plugin.openMountedKeyword(m), "tft-key");
      b.dataset.relationId = m.relationId;
      b.title = m.label;
      this.drawers.mount(unit, m, labelOf(this.model, m));
    }
    if (expanded) {
      const group = el(line, "div", "", "tft-children");
      for (const c of children) this.branch(group, c);
    }
  }
  details() {
    const d = this.side, n = this.model.nodes.get(this.selected);
    d.replaceChildren();
    if (!n) return;
    const mounts = this.mounts(n);
    const header = el(d, "header", "", "tft-node-header");
    el(header, "small", path(this.model, n.id), "tft-breadcrumb");
    el(header, "h3", n.title);
    el(header, "div", (n.start || "\u672A\u5B9A\u5F00\u59CB\u65E5") + " \u2014 " + (n.end || "\u672A\u5B9A\u7ED3\u675F\u65E5"), "tft-dates");
    el(header, "small", "\u65E5\u671F\u8FDB\u5EA6 \xB7 " + dayPointer(n.start, n.end, this.today).label, "tft-summary");
    if (n.archivedBy) {
      const branch = this.model.nodes.get(n.archivedBy);
      el(d, "h4", "\u5DF2\u5F52\u6863 \xB7 " + branch.title);
      if (n.description) el(d, "p", n.description);
      iconAction(d, "\u6062\u590D\u6846\u67B6\u5206\u652F", "archive-restore", () => this.confirmArchive(branch, false), true);
      el(d, "h4", "\u5DF2\u6302\u8F7D\u5173\u952E\u8BCD " + mounts.length);
      for (const m of mounts) action(d, labelOf(this.model, m), () => this.plugin.openMountedKeyword(m));
      const flag2 = this.flagsByTarget.get(n.id);
      if (flag2) el(d, "p", "\u2691 " + flag2.title);
      return;
    }
    const note = el(d, "section", "", "tft-node-note");
    const noteHead = el(note, "div", "", "tft-note-head");
    el(noteHead, "h4", "\u8282\u70B9\u8BF4\u660E");
    const editNote = n.description ? "\u7F16\u8F91\u8BF4\u660E" : "\u6DFB\u52A0\u8BF4\u660E";
    iconAction(noteHead, editNote, "message-square", () => {
      this.form(editNote, "description", n.id, { description: n.description }, [
        { key: "description", label: "\u8282\u70B9\u8BF4\u660E", type: "textarea" }
      ], (draft, values) => writeNode(draft, n.id, n.parent, { ...n, description: values.description }));
    }, true);
    if (n.description) el(note, "p", n.description);
    const tools = el(d, "div", "", "tft-node-actions");
    iconAction(tools, "\u65B0\u589E\u5B50\u8282\u70B9", "plus", () => this.edit(null, n.id));
    iconAction(tools, "\u7F16\u8F91\u8282\u70B9", "pencil", () => this.edit(n, n.parent));
    iconAction(tools, "\u79FB\u52A8\u8282\u70B9", "move", () => this.move(n));
    iconAction(tools, "\u5F52\u6863\u6846\u67B6\u5206\u652F", "archive", () => this.confirmArchive(n, true));
    const bridge = this.plugin.keywordBridge;
    const legacy = n.kind === "outcome";
    const sourceId = legacy ? n.source : n.id;
    const sourceKey = bridge?.nodeKey?.(sourceId, !legacy);
    const capture = () => bridge?.getEva?.()?.getMetaCaptureState?.();
    const ownsCapture = () => {
      const meta = capture();
      return !!sourceKey && meta?.active && meta.sourceNodeKey === sourceKey;
    };
    if (ownsCapture()) {
      iconAction(tools, "\u7ED3\u675F\u6302\u8F7D", "unlink", () => {
        if (ownsCapture()) bridge.getEva().stopMetaCapture?.("temporal-user");
      }, true);
      el(d, "small", "\u5DF2\u9009\u4E2D\u6B64\u8282\u70B9\uFF0C\u8BF7\u5728 Keyword Index \u9009\u62E9\u8981\u6302\u8F7D\u7684\u5173\u952E\u8BCD\u3002", "tft-capture-status");
    } else {
      iconAction(tools, "\u6302\u8F7D\u5173\u952E\u8BCD", "link-2", async () => {
        if (!bridge) throw Error("EVA \u5C1A\u672A\u5C31\u7EEA");
        await bridge.startMount(sourceId, !legacy);
        new import_obsidian.Notice("\u5DF2\u9009\u4E2D\u6B64\u8282\u70B9\uFF0C\u8BF7\u5728 Keyword Index \u9009\u62E9\u8981\u6302\u8F7D\u7684\u5173\u952E\u8BCD");
        if (this.host && this.tab === "tree" && this.selected === n.id) this.details();
      }, true);
    }
    const list = el(d, "section", "", "tft-mounted");
    el(list, "h4", "\u5DF2\u6302\u8F7D\u5173\u952E\u8BCD " + mounts.length);
    for (const m of mounts) {
      const row = el(list, "div", "", "tft-mount-row");
      const name = el(row, "div", "", "tft-mount-name");
      el(name, "strong", labelOf(this.model, m));
      el(name, "small", m.label + (m.isKeyword ? " \xB7 Keyword Index" : ""));
      const actions = el(row, "div", "", "tft-mount-actions");
      iconAction(actions, "\u7F16\u8F91\u4E49\u540D", "pencil", () => this.alias(n, m));
      iconAction(actions, "\u6253\u5F00\u6765\u6E90", "external-link", () => this.plugin.openMountedKeyword(m));
      if (m.isKeyword) iconAction(actions, "\u67E5\u770B Note", "files", () => this.plugin.openMountedNotes(m, this.view.leaf));
      iconAction(actions, "\u89E3\u7ED1", "unlink", () => this.view.confirmTreeUnlink(m));
    }
    const related = /* @__PURE__ */ new Set([n.originalParent, ...n.references || []]);
    related.delete(n.parent);
    const footer = el(d, "div", "", "tft-node-links");
    for (const id of related) if (this.model.nodes.has(id)) action(footer, "\u5173\u8054\u4F4D\u7F6E \xB7 " + path(this.model, id), () => this.reveal(id));
    const flag = this.flagsByTarget.get(n.id);
    iconAction(footer, flag ? flag.title : "\u6DFB\u52A0\u91CC\u7A0B\u7891\u724C", "flag", () => this.editFlag(flag || null, n.id), true);
  }
  index() {
    const c = this.canvas, side = this.side;
    c.replaceChildren();
    side.replaceChildren();
    c.classList.add("tft-index");
    const q = this.query.trim().toLowerCase();
    if (this.tab === "flags") {
      const list = [...this.model.flags.values()].filter((f) => !f.targets.length || f.targets.some((id) => !this.model.nodes.get(id)?.archivedBy)).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
      let count = 0;
      for (const f of list) {
        if (![f.title, f.date, ...f.targets.map((id) => path(this.model, id))].some((v) => v.toLowerCase().includes(q))) continue;
        count++;
        const row = el(c, "section");
        el(row, "strong", "\u2691 " + f.title);
        el(row, "small", f.date || "\u672A\u5B9A\u65E5\u671F");
        for (const id of f.targets) if (this.model.nodes.has(id)) action(row, path(this.model, id) + (this.model.nodes.get(id).archivedBy ? " \xB7 \u5DF2\u5F52\u6863" : ""), () => this.reveal(id));
        if (!f.targets.length) el(row, "small", "\u5F85\u5B9A\u4F4D");
        action(row, "\u7F16\u8F91\u724C\u5B50", () => this.editFlag(f));
      }
      el(side, "h4", "\u91CC\u7A0B\u7891\u724C \xB7 " + count);
      if (!count) el(c, "p", "\u6682\u65E0\u5339\u914D\u91CC\u7A0B\u7891\u724C");
      return;
    }
    const entries = [];
    for (const n of this.activeNodes.values()) for (const m of this.mounts(n)) {
      const label = labelOf(this.model, m), location = path(this.model, n.id), alias = this.model.aliases.get(m.relationId);
      if ([label, location, m.label].some((v) => v.toLowerCase().includes(q))) entries.push({ n, m, label, location, letter: aliasPattern.test(alias || "") ? alias[0] : "#" });
    }
    entries.sort((a, b) => a.letter.localeCompare(b.letter, "en") || a.label.localeCompare(b.label, "zh-CN", { numeric: true }));
    el(side, "h4", "\u4E49\u80F6\u56CA \xB7 " + entries.length);
    const nav = el(side, "div", "", "tft-tools");
    let group, wrap;
    for (const x of entries) {
      if (group !== x.letter) {
        group = x.letter;
        const header = el(c, "h4", group === "#" ? "# \xB7 \u5F85\u5B9A\u4E49\u4E49\u540D" : group);
        action(nav, group, () => header.scrollIntoView({ block: "nearest" }));
        wrap = el(c, "div", "", "tft-caps");
      }
      const row = el(wrap, "div", "", "tft-cap");
      action(row, x.label, () => this.reveal(x.n.id, x.m.relationId)).title = x.location + " \xB7 " + x.m.label;
      action(row, "\u270E", () => this.alias(x.n, x.m)).setAttribute("aria-label", "\u7F16\u8F91\u4E49\u540D \xB7 " + x.label);
      action(row, "\u2197", () => this.plugin.openMountedKeyword(x.m)).setAttribute("aria-label", "\u67E5\u770B\u539F\u5173\u952E\u8BCD \xB7 " + x.m.label);
    }
    if (!entries.length) el(c, "p", q ? "\u6CA1\u6709\u5339\u914D\u7684\u4E49\u80F6\u56CA" : "\u5F53\u524D\u6CA1\u6709\u53EF\u663E\u793A\u7684\u5173\u952E\u8BCD\u6302\u8F7D");
  }
};

// src/main.mjs
var import_obsidian2 = require("obsidian");
var import_node_path3 = __toESM(require("node:path"), 1);

// src/draft-store.mjs
var import_node_crypto2 = require("node:crypto");
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
function hashText(value) {
  return (0, import_node_crypto2.createHash)("sha256").update(value, "utf8").digest("hex").toUpperCase();
}
function emptyFile() {
  return { schemaVersion: 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString(), draftsBySessionId: {} };
}
function atomicWriteSync(target, value) {
  const temp = `${target}.tmp`;
  const body = JSON.stringify(value, null, 2) + "\n";
  const handle = import_node_fs.default.openSync(temp, "w");
  try {
    import_node_fs.default.writeFileSync(handle, body, "utf8");
    import_node_fs.default.fsyncSync(handle);
  } finally {
    import_node_fs.default.closeSync(handle);
  }
  import_node_fs.default.renameSync(temp, target);
  if (hashText(import_node_fs.default.readFileSync(target, "utf8")) !== hashText(body)) throw new Error("\u8349\u7A3F\u5199\u5165\u56DE\u8BFB\u6821\u9A8C\u5931\u8D25");
}
var DraftStore = class {
  constructor(directory, options2 = {}) {
    this.file = import_node_path.default.join(directory, "Temporal_Framework_Drafts.json");
    this.sessions = /* @__PURE__ */ new Map();
    this.pluginGeneration = 1;
    this.admissionOpen = true;
    this.debounceMs = options2.debounceMs ?? 350;
    import_node_fs.default.mkdirSync(directory, { recursive: true });
  }
  readFile() {
    if (!import_node_fs.default.existsSync(this.file)) return emptyFile();
    const value = JSON.parse(import_node_fs.default.readFileSync(this.file, "utf8"));
    if (value.schemaVersion !== 1 || !value.draftsBySessionId || typeof value.draftsBySessionId !== "object") {
      throw new Error("\u65F6\u95F4\u6846\u67B6\u8349\u7A3F\u6587\u4EF6\u7ED3\u6784\u4E0D\u517C\u5BB9");
    }
    return value;
  }
  findRecoverable(identity) {
    return Object.values(this.readFile().draftsBySessionId).find(
      (draft) => draft.recordType === identity.recordType && draft.recordId === (identity.recordId ?? null) && draft.baseRevision === (identity.baseRevision ?? null) && draft.baseHash === (identity.baseHash ?? null)
    ) ?? null;
  }
  openSession(identity, initialValue = {}) {
    if (!this.admissionOpen) throw new Error("\u8349\u7A3F\u5165\u53E3\u5DF2\u7ECF\u5173\u95ED");
    const recovered = this.findRecoverable(identity);
    const sessionId = recovered?.sessionId ?? `temporal_editor_${(0, import_node_crypto2.randomUUID)().replaceAll("-", "")}`;
    const session = {
      sessionId,
      pluginGeneration: this.pluginGeneration,
      generation: 1,
      state: "clean",
      dirty: false,
      timer: null,
      identity: {
        recordType: identity.recordType,
        recordId: identity.recordId ?? null,
        baseRevision: identity.baseRevision ?? null,
        baseHash: identity.baseHash ?? null
      },
      value: structuredClone(recovered?.value ?? initialValue)
    };
    this.sessions.set(sessionId, session);
    return session;
  }
  assertWritable(session) {
    if (!this.admissionOpen || session.pluginGeneration !== this.pluginGeneration) throw new Error("\u8349\u7A3F\u5C5E\u4E8E\u5DF2\u5173\u95ED\u7684\u63D2\u4EF6\u5B9E\u4F8B");
    if (!["clean", "dirty"].includes(session.state)) throw new Error(`\u8349\u7A3F\u5F53\u524D\u72B6\u6001\u4E3A ${session.state}`);
  }
  update(session, value) {
    this.assertWritable(session);
    session.value = structuredClone(value);
    session.dirty = true;
    session.state = "dirty";
    session.generation += 1;
    const generation = session.generation;
    if (session.timer) clearTimeout(session.timer);
    session.timer = setTimeout(() => {
      session.timer = null;
      if (this.admissionOpen && session.generation === generation && session.state === "dirty") this.writeSession(session);
    }, this.debounceMs);
  }
  writeSession(session) {
    const file = this.readFile();
    file.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    file.draftsBySessionId[session.sessionId] = {
      sessionId: session.sessionId,
      ...session.identity,
      generation: session.generation,
      value: structuredClone(session.value),
      savedAt: file.updatedAt
    };
    atomicWriteSync(this.file, file);
    session.dirty = false;
    session.state = "clean";
  }
  flushSync(session) {
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    if (!session.dirty) return false;
    session.generation += 1;
    this.writeSession(session);
    return true;
  }
  beginCommit(session) {
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    if (session.dirty) this.writeSession(session);
    session.state = "committing";
  }
  deferCommit(session) {
    if (session.state !== "committing") throw new Error("\u8349\u7A3F\u672A\u8FDB\u5165\u63D0\u4EA4\u72B6\u6001");
    session.state = "clean";
    session.dirty = false;
  }
  deleteDraft(session) {
    const file = this.readFile();
    delete file.draftsBySessionId[session.sessionId];
    file.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    atomicWriteSync(this.file, file);
  }
  completeCommit(session) {
    if (session.state !== "committing") throw new Error("\u8349\u7A3F\u672A\u8FDB\u5165\u63D0\u4EA4\u72B6\u6001");
    this.deleteDraft(session);
    session.state = "committed";
    session.dirty = false;
  }
  failCommit(session) {
    session.state = "dirty";
    session.dirty = true;
    this.writeSession(session);
  }
  discard(session) {
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    this.deleteDraft(session);
    session.state = "discarded";
    session.dirty = false;
  }
  closeSession(session) {
    if (session.dirty) this.flushSync(session);
    session.state = "closed";
    this.sessions.delete(session.sessionId);
  }
  unloadSync() {
    this.admissionOpen = false;
    this.pluginGeneration += 1;
    const errors = [];
    for (const session of this.sessions.values()) {
      if (session.timer) clearTimeout(session.timer);
      session.timer = null;
      if (!session.dirty) continue;
      try {
        const file = this.readFile();
        file.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        file.draftsBySessionId[session.sessionId] = {
          sessionId: session.sessionId,
          ...session.identity,
          generation: session.generation + 1,
          value: structuredClone(session.value),
          savedAt: file.updatedAt
        };
        atomicWriteSync(this.file, file);
      } catch (error) {
        errors.push(error);
      }
    }
    this.sessions.clear();
    if (errors.length) throw new AggregateError(errors, "\u65F6\u95F4\u6846\u67B6\u8349\u7A3F\u672A\u5168\u90E8\u5199\u76D8");
  }
};

// src/keyword-bridge.mjs
var OUTCOME_MOUNT_TYPE = "temporal-outcome-keyword-mount";
var OUTCOME_VIEW_TYPE = "temporal-framework-view";
function keywordMounts(eva, sourceNodeKey) {
  if (!eva?.getNodeRelationSnapshot) return [];
  const snapshot = eva.getNodeRelationSnapshot(sourceNodeKey);
  return (snapshot?.outgoing || []).filter((relation) => relation.relationType === OUTCOME_MOUNT_TYPE).map((relation) => {
    const target = relation.target || eva.getNodeRecord?.(relation.targetNodeKey);
    const identity = eva.parseJumpNodeKey?.(relation.targetNodeKey);
    const isKeyword = identity?.viewType === "keyword-index-plugin";
    return {
      relationId: relation.id,
      targetNodeKey: relation.targetNodeKey,
      isKeyword,
      label: target?.label || "\u6302\u8F7D\u6765\u6E90\u6682\u4E0D\u53EF\u7528",
      unavailable: !target
    };
  });
}
function uniqueKeywordNotes(result) {
  if (!Array.isArray(result)) throw new Error("Keyword Index \u8FD4\u56DE\u7684 Note \u6E05\u5355\u65E0\u6548");
  return [...new Map(result.filter((note) => typeof note?.path === "string" && note.path.trim()).map((note) => [note.path, note])).values()];
}
var TemporalKeywordBridge = class {
  constructor({ store, notePath, getEva, reveal, report = () => {
  } }) {
    Object.assign(this, { store, notePath, getEva, reveal, report });
    this.adapterId = "temporal-framework:outcomes";
    this.owner = {};
    this.items = [];
    this.archivedKeys = /* @__PURE__ */ new Set();
    this.eva = null;
    this.signature = null;
    this.disposed = false;
    this.queue = Promise.resolve();
    this.requested = false;
  }
  nodeKey(id, tree = false) {
    return `jump:v1:${[OUTCOME_VIEW_TYPE, this.notePath, tree ? "node" : "outcome", id, tree ? "node" : "outcome"].map(encodeURIComponent).join("|")}`;
  }
  release(eva) {
    if (eva?.releaseAdapterRegistration) eva.releaseAdapterRegistration(this.adapterId, this.owner);
    else eva?.unregisterAdapter?.(this.adapterId);
  }
  refresh() {
    if (this.disposed) return Promise.resolve(false);
    this.requested = true;
    const run = async () => {
      if (this.disposed) return false;
      if (!this.requested) return !!this.signature && this.eva === this.getEva();
      this.requested = false;
      const eva = this.getEva();
      if (!eva?.registerAdapter || !eva?.refreshAdapter) return false;
      const store = await this.store.read();
      if (this.disposed || eva !== this.getEva()) return false;
      const { nodes } = treeModel(store, reduceTemporalStore(store));
      const items = Array.from(nodes.values(), (n) => ({
        nodeKey: this.nodeKey(n.kind === "outcome" ? n.source : n.id, n.kind !== "outcome"),
        label: n.title,
        pathLabel: ancestors(nodes, n.id).map((x) => x.title).join(" / "),
        searchText: n.title,
        metaFields: [{ label: "\u7C7B\u578B", value: "\u65F6\u95F4\u6846\u67B6\u8282\u70B9" }]
      }));
      const signature = JSON.stringify(items);
      this.archivedKeys = new Set(Array.from(nodes.values()).filter((n) => n.archivedBy).map((n) => this.nodeKey(n.kind === "outcome" ? n.source : n.id, n.kind !== "outcome")));
      const capture = eva.getMetaCaptureState?.();
      if (capture?.active && this.archivedKeys.has(capture.sourceNodeKey)) eva.stopMetaCapture?.("temporal-branch-archived");
      if (this.eva === eva && signature === this.signature) return true;
      const meta = eva.getMetaCaptureState?.();
      if (meta?.sourceNodeKey && this.items.some((item) => item.nodeKey === meta.sourceNodeKey) && !items.some((item) => item.nodeKey === meta.sourceNodeKey)) eva.stopMetaCapture?.("temporal-outcome-removed");
      this.items = items;
      if (this.eva !== eva) {
        this.release(this.eva);
        this.eva = eva;
        const accepted = await eva.registerAdapter({
          adapterId: this.adapterId,
          registrationOwner: this.owner,
          viewType: OUTCOME_VIEW_TYPE,
          notePath: this.notePath,
          viewLabel: "\u65F6\u95F4\u6846\u67B6\u6210\u679C",
          listItems: () => this.disposed ? [] : this.items,
          openNode: async (key) => {
            if (this.disposed) return false;
            const identity = eva.parseJumpNodeKey?.(key);
            if (identity?.viewType !== OUTCOME_VIEW_TYPE || identity.notePath !== this.notePath || !["node", "outcome"].includes(identity.scopeType) || identity.itemId !== identity.scopeType || !this.items.some((x) => x.nodeKey === key)) return false;
            return this.reveal(identity.scopeId, identity.scopeType);
          }
        });
        if (!accepted) {
          this.eva = null;
          throw new Error("EVA \u672A\u63A5\u53D7\u6210\u679C\u5165\u53E3");
        }
      } else await eva.refreshAdapter(this.adapterId);
      if (this.disposed || eva !== this.getEva()) {
        this.release(eva);
        if (this.eva === eva) this.eva = null;
        return false;
      }
      this.signature = signature;
      this.report("adapter-ready", { count: items.length, revision: store.revision });
      return true;
    };
    const pending = this.queue.then(run, run);
    this.queue = pending.catch((error) => {
      this.release(this.eva);
      this.eva = null;
      this.signature = null;
      this.report("adapter-failed", { message: error.message });
    });
    return pending;
  }
  async startMount(outcomeId, tree = false) {
    if (!await this.refresh()) throw new Error("\u8BF7\u5148\u542F\u7528 EVA Cross Relations");
    const eva = this.getEva();
    const key = this.nodeKey(outcomeId, tree);
    const item = this.items.find((x) => x.nodeKey === key);
    if (this.disposed || eva !== this.eva || !item) throw new Error("\u8282\u70B9\u6216 EVA \u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u8BD5");
    if (this.archivedKeys.has(key)) throw new Error("\u8BF7\u5148\u6062\u590D\u5F52\u6863\u5206\u652F\uFF0C\u518D\u6302\u8F7D\u5173\u952E\u8BCD");
    if (!eva.startMetaCapture || !eva.captureMetaNode) throw new Error("EVA Meta \u63A5\u53E3\u5C1A\u672A\u5C31\u7EEA");
    const previous = eva.getMetaCaptureState?.();
    if (previous?.active && previous.relationType !== OUTCOME_MOUNT_TYPE) throw new Error("\u8BF7\u5148\u7ED3\u675F\u5F53\u524D\u7684 EVA Meta \u4F1A\u8BDD\uFF0C\u518D\u6302\u8F7D\u5230\u65F6\u95F4\u6846\u67B6");
    await eva.startMetaCapture({ reason: "temporal-outcome-mount", relationType: OUTCOME_MOUNT_TYPE });
    if (this.disposed || eva !== this.getEva()) throw new Error("EVA \u5DF2\u91CD\u65B0\u52A0\u8F7D");
    await eva.captureMetaNode({ nodeKey: key, label: item.label, sourcePlugin: OUTCOME_VIEW_TYPE });
  }
  mounts(outcomeId, tree = false) {
    try {
      return keywordMounts(this.getEva(), this.nodeKey(outcomeId, tree));
    } catch (error) {
      this.report("snapshot-failed", { message: error.message });
      return [];
    }
  }
  dispose() {
    this.disposed = true;
    this.requested = false;
    const meta = this.eva?.getMetaCaptureState?.();
    if (meta?.sourceNodeKey && this.items.some((item) => item.nodeKey === meta.sourceNodeKey)) this.eva.stopMetaCapture?.("temporal-unload");
    this.release(this.eva);
    this.items = [];
  }
};

// src/outcome-search.mjs
var MAX_OUTCOME_SEARCH_PATH_DEPTH = 32;
var DEFAULT_OUTCOME_SEARCH_LIMIT = 20;
function compareText(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const parsed = /* @__PURE__ */ new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function validMembership(projection, membershipId, frameworkId) {
  const membership = projection.membershipsById?.[membershipId];
  return membership && membership.id === membershipId && membership.status === "active" && membership.frameworkId === frameworkId && (membership.localDirection === true || ["goal", "project"].includes(membership.primaryRef?.domain)) ? membership : null;
}
function normalizeOutcomeSearchText(value) {
  return String(value || "").normalize("NFKC").toLocaleLowerCase("zh-CN").replace(/\s+/gu, " ").trim();
}
function activePlacementIndex(projection, frameworkId) {
  const byOutcomeId = /* @__PURE__ */ new Map();
  for (const [placementKey, placement] of Object.entries(projection.placementsById || {})) {
    if (!placement || placementKey !== placement.id || placement.status !== "active" || placement.frameworkId !== frameworkId) continue;
    if (!placement.outcomeId || !isValidIsoDate(placement.startDate) || !isValidIsoDate(placement.endDateExclusive)) continue;
    if (placement.startDate >= placement.endDateExclusive) continue;
    const outcome = projection.outcomesById?.[placement.outcomeId];
    if (!outcome || outcome.id !== placement.outcomeId || outcome.status !== "active" || outcome.frameworkId !== frameworkId) continue;
    const bucket = byOutcomeId.get(placement.outcomeId) || [];
    bucket.push(placement);
    byOutcomeId.set(placement.outcomeId, bucket);
  }
  for (const bucket of byOutcomeId.values()) {
    bucket.sort((left, right) => compareText(left.startDate, right.startDate) || compareText(left.endDateExclusive, right.endDateExclusive) || compareText(left.id, right.id));
  }
  return byOutcomeId;
}
function outcomePath(projection, outcome, frameworkId) {
  const path5 = [];
  const visited = /* @__PURE__ */ new Set();
  let cursor = outcome;
  let pathStatus = "complete";
  while (cursor) {
    if (visited.has(cursor.id)) {
      pathStatus = "cycle";
      break;
    }
    if (path5.length >= MAX_OUTCOME_SEARCH_PATH_DEPTH) {
      pathStatus = "truncated";
      break;
    }
    if (projection.outcomesById?.[cursor.id] !== cursor || cursor.status !== "active" || cursor.frameworkId !== frameworkId) return null;
    if (!validMembership(projection, cursor.membershipId, frameworkId)) return null;
    visited.add(cursor.id);
    path5.push(cursor);
    if (!cursor.outlineParentId) break;
    const parent = projection.outcomesById?.[cursor.outlineParentId];
    if (!parent || parent.id !== cursor.outlineParentId || parent.status !== "active" || parent.frameworkId !== frameworkId) return null;
    cursor = parent;
  }
  path5.reverse();
  return {
    pathOutcomeIds: path5.map((item) => item.id),
    pathTitles: path5.map((item) => item.title),
    pathStatus
  };
}
function buildOutcomeSearchEntries(projection, frameworkId) {
  const entries = [];
  const placements = activePlacementIndex(projection, frameworkId);
  for (const [outcomeKey, outcome] of Object.entries(projection.outcomesById || {})) {
    if (!outcome || outcomeKey !== outcome.id || outcome.status !== "active" || outcome.frameworkId !== frameworkId) continue;
    if (!normalizeOutcomeSearchText(outcome.title)) continue;
    const membership = validMembership(projection, outcome.membershipId, frameworkId);
    if (!membership) continue;
    let frameworkItem = null;
    if (membership.frameworkItemId) {
      frameworkItem = projection.frameworkItemsById?.[membership.frameworkItemId];
      if (!frameworkItem || frameworkItem.id !== membership.frameworkItemId || frameworkItem.status !== "active" || frameworkItem.frameworkId !== frameworkId) continue;
    }
    const path5 = outcomePath(projection, outcome, frameworkId);
    if (!path5) continue;
    const placement = placements.get(outcome.id)?.[0] || null;
    const frameworkItemTitle = frameworkItem?.title || "\u672A\u5F52\u5C5E\u6846\u67B6\u6761\u76EE";
    const membershipLabel = membership.lastKnownLabel || membership.labelAtCreation || membership.id;
    const pathLabel = path5.pathTitles.join(" / ");
    entries.push({
      outcomeId: outcome.id,
      title: outcome.title,
      outcomeKind: outcome.outcomeKind === "stage_gate" ? "stage_gate" : "outcome",
      membershipId: membership.id,
      membershipDomain: membership.localDirection ? "direction" : membership.primaryRef?.domain,
      membershipLabel,
      frameworkItemId: frameworkItem?.id || null,
      frameworkItemTitle,
      pathOutcomeIds: path5.pathOutcomeIds,
      pathTitles: path5.pathTitles,
      pathLabel,
      pathStatus: path5.pathStatus,
      placement: placement ? {
        id: placement.id,
        startDate: placement.startDate,
        endDateExclusive: placement.endDateExclusive
      } : null,
      normalizedTitle: normalizeOutcomeSearchText(outcome.title),
      normalizedMembership: normalizeOutcomeSearchText(membershipLabel),
      normalizedFrameworkItem: normalizeOutcomeSearchText(frameworkItemTitle),
      normalizedPath: normalizeOutcomeSearchText(pathLabel)
    });
  }
  return entries.sort((left, right) => compareText(left.normalizedTitle, right.normalizedTitle) || compareText(left.normalizedPath, right.normalizedPath) || compareText(left.normalizedMembership, right.normalizedMembership) || compareText(left.normalizedFrameworkItem, right.normalizedFrameworkItem) || compareText(left.outcomeId, right.outcomeId));
}
function matchRank(entry, query, tokens) {
  if (entry.normalizedTitle === query) return 0;
  if (entry.normalizedTitle.startsWith(query)) return 1;
  if (entry.normalizedTitle.includes(query)) return 2;
  if (entry.normalizedPath.includes(query)) return 3;
  if (entry.normalizedMembership.includes(query)) return 4;
  if (entry.normalizedFrameworkItem.includes(query)) return 5;
  const combined = `${entry.normalizedTitle} ${entry.normalizedPath} ${entry.normalizedMembership} ${entry.normalizedFrameworkItem}`;
  return tokens.every((token) => combined.includes(token)) ? 6 : null;
}
function searchOutcomeEntries(entries, queryValue, limitValue = DEFAULT_OUTCOME_SEARCH_LIMIT) {
  const query = normalizeOutcomeSearchText(queryValue);
  if (!query) return [];
  const tokens = query.split(" ").filter(Boolean);
  const limit = Math.max(1, Math.min(DEFAULT_OUTCOME_SEARCH_LIMIT, Number.isFinite(Number(limitValue)) ? Math.floor(Number(limitValue)) : DEFAULT_OUTCOME_SEARCH_LIMIT));
  return entries.map((entry) => ({ entry, rank: matchRank(entry, query, tokens) })).filter((candidate) => candidate.rank !== null).sort((left, right) => left.rank - right.rank || compareText(left.entry.normalizedTitle, right.entry.normalizedTitle) || compareText(left.entry.normalizedPath, right.entry.normalizedPath) || compareText(left.entry.normalizedMembership, right.entry.normalizedMembership) || compareText(left.entry.normalizedFrameworkItem, right.entry.normalizedFrameworkItem) || compareText(left.entry.outcomeId, right.entry.outcomeId)).slice(0, limit).map((candidate) => candidate.entry);
}

// src/outcome-overview-navigation.mjs
var OutcomeOverviewReturnQueue = class {
  constructor() {
    this.sequence = 0;
    this.pending = null;
  }
  queue(projection, frameworkId, outcomeId) {
    const token = ++this.sequence;
    this.pending = null;
    const outcome = projection?.outcomesById?.[outcomeId];
    const membership = outcome ? projection?.membershipsById?.[outcome.membershipId] : null;
    if (outcome?.status !== "active" || membership?.status !== "active") return null;
    if (outcome.id !== outcomeId || membership.id !== outcome.membershipId) return null;
    if (outcome.frameworkId !== frameworkId || membership.frameworkId !== frameworkId) return null;
    this.pending = { token, frameworkId, membershipId: membership.id, outcomeId: outcome.id };
    return this.pending;
  }
  current() {
    return this.pending;
  }
  consume(token, frameworkId) {
    const intent = this.pending;
    if (!intent || intent.token !== token) return null;
    this.pending = null;
    return intent.frameworkId === frameworkId ? intent : null;
  }
  clear() {
    this.sequence += 1;
    this.pending = null;
  }
};

// src/temporal-store.mjs
var import_node_crypto3 = require("node:crypto");
var import_promises = __toESM(require("node:fs/promises"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
function hashText2(value) {
  return (0, import_node_crypto3.createHash)("sha256").update(value, "utf8").digest("hex").toUpperCase();
}
function serialize(value) {
  return JSON.stringify(value, null, 2) + "\n";
}
async function exists(target) {
  try {
    await import_promises.default.access(target);
    return true;
  } catch {
    return false;
  }
}
async function writeFileSynced(target, value) {
  const handle = await import_promises.default.open(target, "w");
  try {
    await handle.writeFile(value, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }
}
async function validatedFile(target, context) {
  const text2 = await import_promises.default.readFile(target, "utf8");
  let value;
  try {
    value = JSON.parse(text2);
  } catch (error) {
    throw new Error(`${context} JSON \u89E3\u6790\u5931\u8D25\uFF1A${error.message}`);
  }
  assertValidStore(value);
  return { value, text: text2, hash: hashText2(text2) };
}
function assertAppendOnlyHistory(current, draft) {
  if (draft.nextEventOrdinal < current.nextEventOrdinal) throw new Error("event ordinal \u4E0D\u5141\u8BB8\u56DE\u9000");
  const newOrdinals = /* @__PURE__ */ new Set();
  for (const bucket of EVENT_BUCKETS) {
    for (const [eventId, event2] of Object.entries(current[bucket] || {})) {
      if (!Object.prototype.hasOwnProperty.call(draft[bucket] || {}, eventId)) throw new Error(`${bucket}/${eventId} \u5386\u53F2\u4E8B\u4EF6\u4E0D\u5141\u8BB8\u5220\u9664`);
      if (JSON.stringify(draft[bucket][eventId]) !== JSON.stringify(event2)) throw new Error(`${bucket}/${eventId} \u5386\u53F2\u4E8B\u4EF6\u4E0D\u5141\u8BB8\u8986\u76D6`);
    }
    for (const [eventId, event2] of Object.entries(draft[bucket] || {})) {
      if (Object.prototype.hasOwnProperty.call(current[bucket] || {}, eventId)) continue;
      if (Number(event2.commitRevision) !== current.revision + 1) throw new Error(`${bucket}/${eventId} commitRevision \u65E0\u6548`);
      if (!Number.isInteger(event2.ordinal) || event2.ordinal < current.nextEventOrdinal || event2.ordinal >= draft.nextEventOrdinal) throw new Error(`${bucket}/${eventId} ordinal \u65E0\u6548`);
      if (newOrdinals.has(event2.ordinal)) throw new Error(`\u65B0\u4E8B\u4EF6 ordinal \u91CD\u590D\uFF1A${event2.ordinal}`);
      newOrdinals.add(event2.ordinal);
    }
  }
}
var TemporalStore = class {
  constructor(directory, options2 = {}) {
    this.directory = directory;
    this.paths = {
      current: import_node_path2.default.join(directory, "Temporal_Framework.json"),
      candidate: import_node_path2.default.join(directory, "Temporal_Framework.json.candidate"),
      previous: import_node_path2.default.join(directory, "Temporal_Framework.json.previous"),
      journal: import_node_path2.default.join(directory, "Temporal_Framework.json.journal.json"),
      journalTemp: import_node_path2.default.join(directory, "Temporal_Framework.json.journal.tmp"),
      lock: import_node_path2.default.join(directory, "temporal-framework.writer.lock"),
      recovery: import_node_path2.default.join(directory, "temporal-framework-recovery")
    };
    this.profile = "read-only";
    this.readOnlyReason = "\u5C1A\u672A\u521D\u59CB\u5316";
    this.ownerToken = `owner_${(0, import_node_crypto3.randomUUID)().replaceAll("-", "")}`;
    this.queue = Promise.resolve();
    this.listeners = /* @__PURE__ */ new Set();
    this.hook = options2.hook || (() => {
    });
  }
  onDirty(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  emitDirty(payload) {
    for (const listener of this.listeners) listener(payload);
  }
  async init() {
    await import_promises.default.mkdir(this.directory, { recursive: true });
    const capability = await this.probeCapabilities();
    this.profile = capability.profile;
    this.readOnlyReason = capability.reason;
    if (this.profile === "read-only") return capability;
    try {
      await this.withLock(async () => await this.recover());
    } catch (error) {
      this.profile = "read-only";
      this.readOnlyReason = error.message;
      if (await exists(this.paths.current)) await validatedFile(this.paths.current, "\u53EA\u8BFB\u6062\u590D\u6587\u4EF6");
    }
    return { profile: this.profile, reason: this.readOnlyReason };
  }
  async probeCapabilities() {
    const probe = import_node_path2.default.join(this.directory, `.temporal-probe-${(0, import_node_crypto3.randomUUID)()}`);
    try {
      await import_promises.default.mkdir(probe);
      const first = import_node_path2.default.join(probe, "first");
      const second = import_node_path2.default.join(probe, "second");
      await writeFileSynced(first, "probe");
      await import_promises.default.rename(first, second);
      return { profile: "verified-recoverable", reason: "\u6587\u4EF6\u540C\u6B65\u3001\u9501\u548C rename \u80FD\u529B\u53EF\u7528" };
    } catch (error) {
      return { profile: "read-only", reason: `\u80FD\u529B\u63A2\u6D4B\u5931\u8D25\uFF1A${error.message}` };
    } finally {
      await import_promises.default.rm(probe, { recursive: true, force: true }).catch(() => {
      });
    }
  }
  async withLock(action2) {
    try {
      await import_promises.default.mkdir(this.paths.lock);
    } catch (error) {
      if (error.code === "EEXIST") {
        const reclaimed = await this.reclaimStaleLock();
        if (!reclaimed) throw new Error("\u53E6\u4E00\u4E2A\u65F6\u95F4\u6846\u67B6\u5199\u5165\u5668\u6B63\u5728\u5DE5\u4F5C");
        await import_promises.default.mkdir(this.paths.lock);
      } else {
        throw error;
      }
    }
    try {
      await writeFileSynced(import_node_path2.default.join(this.paths.lock, "owner.json"), serialize({ ownerToken: this.ownerToken, acquiredAt: nowIso(), pid: process.pid }));
      return await action2();
    } finally {
      await import_promises.default.rm(this.paths.lock, { recursive: true, force: true });
    }
  }
  async reclaimStaleLock() {
    const ownerPath = import_node_path2.default.join(this.paths.lock, "owner.json");
    let owner;
    try {
      owner = JSON.parse(await import_promises.default.readFile(ownerPath, "utf8"));
    } catch {
      return false;
    }
    const pid = Number(owner.pid);
    let processAlive = false;
    if (Number.isInteger(pid) && pid > 0) {
      try {
        process.kill(pid, 0);
        processAlive = true;
      } catch (error) {
        if (error.code === "EPERM") processAlive = true;
        else if (error.code !== "ESRCH") return false;
      }
    }
    const ageMs = Date.now() - new Date(owner.acquiredAt || 0).getTime();
    const stale = !processAlive || owner.ownerToken !== this.ownerToken && Number.isFinite(ageMs) && ageMs > 12e4;
    if (!stale) return false;
    const quarantine = import_node_path2.default.join(this.paths.recovery, `${Date.now()}-stale-writer-lock`);
    await import_promises.default.mkdir(this.paths.recovery, { recursive: true });
    await import_promises.default.rename(this.paths.lock, quarantine);
    return true;
  }
  async persistJournal(value) {
    await import_promises.default.rm(this.paths.journalTemp, { force: true });
    await writeFileSynced(this.paths.journalTemp, serialize(value));
    await import_promises.default.rename(this.paths.journalTemp, this.paths.journal);
  }
  async recover() {
    if (!await exists(this.paths.journal)) {
      if (await exists(this.paths.candidate)) await this.quarantine(this.paths.candidate, "orphan-candidate");
      return;
    }
    const journal = JSON.parse(await import_promises.default.readFile(this.paths.journal, "utf8"));
    const current = await exists(this.paths.current) ? await validatedFile(this.paths.current, "\u6062\u590D current") : null;
    if (current && current.hash === journal.afterHash) {
      await import_promises.default.rm(this.paths.candidate, { force: true });
      await import_promises.default.rm(this.paths.journal, { force: true });
      return;
    }
    if (await exists(this.paths.candidate)) {
      const candidate = await validatedFile(this.paths.candidate, "\u6062\u590D candidate");
      if (candidate.hash === journal.afterHash) {
        if (await exists(this.paths.current)) await this.quarantine(this.paths.current, "replaced-current");
        await import_promises.default.rename(this.paths.candidate, this.paths.current);
        await import_promises.default.rm(this.paths.journal, { force: true });
        return;
      }
    }
    if (!current && await exists(this.paths.previous)) {
      const previous = await validatedFile(this.paths.previous, "\u6062\u590D previous");
      if (!journal.beforeHash || previous.hash !== journal.beforeHash) throw new Error("previous \u4E0E journal.beforeHash \u4E0D\u4E00\u81F4\uFF0C\u62D2\u7EDD\u6062\u590D");
      await import_promises.default.rename(this.paths.previous, this.paths.current);
      await import_promises.default.rm(this.paths.journal, { force: true });
      return;
    }
    if (current && current.hash === journal.beforeHash) {
      await import_promises.default.rm(this.paths.candidate, { force: true });
      await import_promises.default.rm(this.paths.journal, { force: true });
      return;
    }
    throw new Error("\u5B58\u5728\u65E0\u6CD5\u81EA\u52A8\u88C1\u51B3\u7684\u65F6\u95F4\u6846\u67B6\u6062\u590D\u8BC1\u636E\uFF0C\u5DF2\u8FDB\u5165\u53EA\u8BFB\u6A21\u5F0F");
  }
  async quarantine(source, label) {
    const bucket = import_node_path2.default.join(this.paths.recovery, `${Date.now()}-${label}`);
    await import_promises.default.mkdir(bucket, { recursive: true });
    await import_promises.default.rename(source, import_node_path2.default.join(bucket, import_node_path2.default.basename(source)));
  }
  async read() {
    if (!await exists(this.paths.current)) return createEmptyStore();
    return structuredClone((await validatedFile(this.paths.current, "\u8BFB\u53D6\u65F6\u95F4\u6846\u67B6")).value);
  }
  save(mutator, reason = "owner-mutation", options2 = {}) {
    const run = async () => {
      if (this.profile === "read-only") throw new Error(`\u65F6\u95F4\u6846\u67B6\u5904\u4E8E\u53EA\u8BFB\u6A21\u5F0F\uFF1A${this.readOnlyReason}`);
      return await this.withLock(async () => {
        await this.recover();
        const hasCurrent = await exists(this.paths.current);
        const currentFile = hasCurrent ? await validatedFile(this.paths.current, "\u5199\u5165\u524D current") : null;
        const current = currentFile?.value || createEmptyStore();
        if (Number.isInteger(options2.expectedRevision) && current.revision !== options2.expectedRevision) {
          throw new Error(`\u6570\u636E\u5DF2\u53D8\u5316\uFF1A\u671F\u671B revision ${options2.expectedRevision}\uFF0C\u5F53\u524D\u4E3A ${current.revision}`);
        }
        const draft = structuredClone(current);
        this.hook("before-mutator", { reason, revision: current.revision });
        await mutator(draft, structuredClone(current));
        assertAppendOnlyHistory(current, draft);
        draft.revision = current.revision + 1;
        draft.updatedAt = nowIso();
        assertValidStore(draft);
        const body = serialize(draft);
        const afterHash = hashText2(body);
        await import_promises.default.rm(this.paths.candidate, { force: true });
        await writeFileSynced(this.paths.candidate, body);
        const candidate = await validatedFile(this.paths.candidate, "candidate readback");
        if (candidate.hash !== afterHash) throw new Error("candidate hash readback mismatch");
        const journal = {
          schemaVersion: 1,
          transactionId: `tx_${(0, import_node_crypto3.randomUUID)().replaceAll("-", "")}`,
          reason,
          beforeHash: currentFile?.hash || null,
          afterHash,
          startedAt: nowIso(),
          phase: "candidate-ready"
        };
        await this.persistJournal(journal);
        await import_promises.default.rm(this.paths.previous, { force: true });
        if (hasCurrent) await import_promises.default.rename(this.paths.current, this.paths.previous);
        journal.phase = "current-moved";
        await this.persistJournal(journal);
        try {
          await import_promises.default.rename(this.paths.candidate, this.paths.current);
          const installed = await validatedFile(this.paths.current, "installed current");
          if (installed.hash !== afterHash) throw new Error("installed hash mismatch");
        } catch (error) {
          if (!await exists(this.paths.current) && await exists(this.paths.previous)) await import_promises.default.rename(this.paths.previous, this.paths.current);
          throw error;
        }
        journal.phase = "committed";
        await this.persistJournal(journal);
        await import_promises.default.rm(this.paths.journal, { force: true });
        this.hook("after-commit", { reason, revision: draft.revision, hash: afterHash });
        this.emitDirty({ reason, revision: draft.revision, hash: afterHash });
        return structuredClone(draft);
      });
    };
    const pending = this.queue.then(run, run);
    this.queue = pending.catch(() => {
    });
    return pending;
  }
};

// src/time-toc.mjs
function boundedTimeTocWindow(total, currentIndex, radius = 3) {
  const count = Math.max(0, Number.isInteger(total) ? total : 0);
  if (!count) return [];
  const boundedRadius = Math.max(0, Number.isInteger(radius) ? radius : 3);
  const windowSize = Math.min(count, boundedRadius * 2 + 1);
  const current = Math.max(0, Math.min(count - 1, Number.isInteger(currentIndex) ? currentIndex : 0));
  let start = Math.max(0, current - boundedRadius);
  let end = Math.min(count, start + windowSize);
  start = Math.max(0, end - windowSize);
  return Array.from({ length: end - start }, (_, offset) => start + offset);
}
function timeTocCurrentIndex(metrics, readingY) {
  if (!Array.isArray(metrics) || !metrics.length) return -1;
  const point = Number(readingY);
  if (!Number.isFinite(point)) return 0;
  for (let index = 0; index < metrics.length; index += 1) {
    const item = metrics[index];
    if (point >= item.top && point < item.bottom) return index;
    if (point < item.top) return index;
  }
  return metrics.length - 1;
}
function resolveCurrentTimeFocus(options2 = {}) {
  if (options2.armed !== true) return { consumed: false, index: -1, reason: "not-armed" };
  if (options2.hasManualPath === true) return { consumed: true, index: -1, reason: "manual-path" };
  if (options2.hasExplicitAnchor === true) return { consumed: true, index: -1, reason: "explicit-anchor" };
  const boxes = Array.isArray(options2.boxes) ? options2.boxes : [];
  const targetBoxId = typeof options2.targetBoxId === "string" ? options2.targetBoxId : "";
  const index = boxes.findIndex((box) => box?.id === targetBoxId);
  return { consumed: true, index, reason: index >= 0 ? "current-period" : "out-of-range" };
}
function timeTreeInstanceIdentity(frameworkId, timeBoxId, membershipId) {
  return `time:${JSON.stringify([String(frameworkId), String(timeBoxId), String(membershipId)])}`;
}
function timeTreeBranchIdentity(treeInstanceKey, outcomeId) {
  return `branch:${JSON.stringify([String(treeInstanceKey), String(outcomeId)])}`;
}

// src/main.mjs
var VIEW_TYPE = "temporal-framework-view";
var API_KEY = "__temporalFrameworkPluginApi";
var SCALE_LABELS = { year: "\u5E74", quarter: "\u5B63\u5EA6", month: "\u6708", week: "\u5468" };
var MAX_OUTCOME_EXPANSION_DEPTH = 32;
var nextTemporalViewInstanceId = 0;
function el2(tag, className = "", textValue) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textValue !== void 0) node.textContent = String(textValue);
  return node;
}
function button(label, icon, handler, className = "") {
  const node = el2("button", `tf-button ${className}`.trim());
  node.type = "button";
  node.title = label;
  if (icon) {
    const iconNode = el2("span", "tf-button__icon");
    (0, import_obsidian2.setIcon)(iconNode, icon);
    node.append(iconNode);
  }
  if (label) node.append(el2("span", "tf-button__label", label));
  node.addEventListener("click", handler);
  return node;
}
function iconButton(label, icon, handler, className = "") {
  const node = button("", icon, handler, `tf-icon-button ${className}`.trim());
  node.setAttribute("aria-label", label);
  node.title = label;
  return node;
}
function dateRange(startDate, endDateExclusive) {
  return `${startDate} - ${addDays(endDateExclusive, -1)}`;
}
function placementDatesEqual(left, right) {
  return left?.startDate === right?.startDate && left?.endDateExclusive === right?.endDateExclusive && effectiveDueOn(left) === effectiveDueOn(right);
}
function activeValues2(map) {
  return Object.values(map || {}).filter((item) => item.status === "active");
}
function defaultFrameworkDates() {
  const today = localDate();
  return { startDate: `${today.slice(0, 4)}-01-01`, endDateExclusive: `${Number(today.slice(0, 4)) + 3}-01-01` };
}
function appendFieldControl(field, value, onChange) {
  if (field.render) return field.render(value, onChange);
  let control;
  if (field.type === "textarea") {
    control = el2("textarea", "tf-textarea");
    control.rows = field.rows || 4;
  } else if (field.type === "select") {
    control = el2("select", "tf-input");
    const appendOptions = (parent, options2) => {
      for (const optionValue of options2 || []) {
        const [key, label] = Array.isArray(optionValue) ? optionValue : [optionValue.value, optionValue.label];
        const option = el2("option", "", label);
        option.value = key;
        parent.append(option);
      }
    };
    if (field.groups?.length) {
      for (const groupValue of field.groups) {
        const group = el2("optgroup");
        group.label = groupValue.label;
        appendOptions(group, groupValue.options);
        control.append(group);
      }
    } else {
      appendOptions(control, field.options);
    }
  } else {
    control = el2("input", "tf-input");
    control.type = field.type || "text";
    if (field.min !== void 0) control.min = String(field.min);
    if (field.max !== void 0) control.max = String(field.max);
  }
  control.value = value ?? "";
  control.addEventListener("input", () => onChange(control.value));
  return control;
}
var TemporalFormModal = class extends import_obsidian2.Modal {
  constructor(plugin, options2) {
    super(plugin.app);
    this.plugin = plugin;
    this.options = options2;
    this.allowClose = false;
    this.submitting = false;
    this.session = plugin.drafts.openSession({
      recordType: options2.recordType,
      recordId: options2.recordId || null,
      baseRevision: options2.baseRevision ?? null,
      baseHash: options2.baseHash ?? null
    }, options2.initial || {});
    this.value = structuredClone(this.session.value);
  }
  onOpen() {
    this.modalEl.addClass("tf-modal");
    for (const className of String(this.options.modalClass || "").split(/\s+/).filter(Boolean)) this.modalEl.addClass(className);
    this.titleEl.setText(this.options.title);
    if (this.options.message) this.contentEl.append(el2("p", "tf-modal__message", this.options.message));
    const form = el2("form", "tf-form");
    let refreshValidation = () => {
    };
    for (const field of this.options.fields || []) {
      const wrap = el2(field.render ? "div" : "label", `tf-field ${field.wide ? "is-wide" : ""}`);
      wrap.append(el2("span", "tf-field__label", field.label));
      const control = appendFieldControl(field, this.value[field.key], (value) => {
        this.value[field.key] = value;
        this.plugin.drafts.update(this.session, this.value);
        refreshValidation();
      });
      if (!field.render) control.setAttribute("aria-label", field.label);
      if (field.placeholder) control.placeholder = field.placeholder;
      wrap.append(control);
      form.append(wrap);
    }
    const validation = this.options.validate ? el2("div", "tf-form-validation") : null;
    if (validation) {
      validation.setAttribute("aria-live", "polite");
      validation.setAttribute("role", "status");
      form.append(validation);
    }
    const actions = el2("div", "tf-form__actions");
    for (const action2 of this.options.leadingActions || []) {
      actions.append(button(action2.label, action2.icon, () => action2.onClick(this), action2.className || "is-quiet"));
    }
    actions.append(button("\u653E\u5F03\u672C\u6B21\u4FEE\u6539", "trash-2", () => {
      if (!window.confirm("\u53EA\u653E\u5F03\u672C\u7A97\u53E3\u5C1A\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\uFF0C\u4E0D\u5F71\u54CD\u5DF2\u7ECF\u4FDD\u5B58\u7684\u9636\u6BB5\u6210\u679C\u3002\u786E\u8BA4\u7EE7\u7EED\uFF1F")) return;
      this.plugin.drafts.discard(this.session);
      this.allowClose = true;
      super.close();
    }, "is-quiet"));
    actions.append(button("\u53D6\u6D88", "x", () => this.close(), "is-quiet"));
    const save = button(this.options.submitLabel || "\u4FDD\u5B58", this.options.submitIcon || "check", () => form.requestSubmit(), "is-primary");
    save.type = "submit";
    actions.append(save);
    form.append(actions);
    let validationResult = { valid: true, message: "" };
    refreshValidation = () => {
      validationResult = this.options.validate ? this.options.validate(structuredClone(this.value)) : { valid: true, message: "" };
      if (validation) {
        validation.className = `tf-form-validation ${validationResult.valid ? "is-valid" : "is-invalid"}`;
        validation.empty();
        if (this.options.renderValidation) this.options.renderValidation(validation, validationResult);
        else validation.append(el2("span", "", validationResult.message || (validationResult.valid ? "\u53EF\u4EE5\u4FDD\u5B58" : "\u8BF7\u68C0\u67E5\u8F93\u5165")));
      }
      save.disabled = this.submitting || validationResult.valid === false;
    };
    refreshValidation();
    form.addEventListener("submit", async (event2) => {
      event2.preventDefault();
      if (this.submitting) return;
      refreshValidation();
      if (validationResult.valid === false) return;
      this.submitting = true;
      save.disabled = true;
      try {
        this.plugin.drafts.beginCommit(this.session);
        const result = await this.options.onSubmit(structuredClone(this.value), this.session, this);
        if (result?.keepOpen) {
          this.plugin.drafts.deferCommit(this.session);
          return;
        }
        this.plugin.drafts.completeCommit(this.session);
        this.allowClose = true;
        super.close();
      } catch (error) {
        try {
          this.plugin.drafts.failCommit(this.session);
        } catch (draftError) {
          console.error("[TemporalFramework][draft.recovery-failed]", draftError);
        }
        new import_obsidian2.Notice(error.message, 9e3);
      } finally {
        this.submitting = false;
        refreshValidation();
      }
    });
    this.contentEl.append(form);
  }
  completeExternalCommit() {
    if (this.allowClose) {
      this.plugin.drafts.discard(this.session);
      return;
    }
    this.plugin.drafts.beginCommit(this.session);
    this.plugin.drafts.completeCommit(this.session);
    this.allowClose = true;
    super.close();
  }
  close() {
    if (this.allowClose) return super.close();
    try {
      this.plugin.drafts.flushSync(this.session);
      this.allowClose = true;
      super.close();
    } catch (error) {
      new import_obsidian2.Notice(`\u8349\u7A3F\u672A\u80FD\u5199\u76D8\uFF0C\u7A97\u53E3\u4FDD\u6301\u6253\u5F00\uFF1A${error.message}`, 1e4);
    }
  }
  onClose() {
    try {
      this.plugin.drafts.closeSession(this.session);
    } catch (error) {
      console.error("[TemporalFramework][draft.close-failed]", error);
    }
    this.contentEl.empty();
  }
};
var ConfirmationModal = class extends import_obsidian2.Modal {
  constructor(plugin, title, message, action2) {
    super(plugin.app);
    Object.assign(this, { title, message, action: action2 });
  }
  onOpen() {
    this.modalEl.addClass("tf-modal", "is-confirmation-modal");
    this.contentEl.append(el2("h2", "", this.title), el2("p", "", this.message));
    const actions = el2("div", "tf-form-actions");
    const cancel = button("\u53D6\u6D88", "", () => {
      if (!this.busy) this.close();
    });
    const confirm = button("\u786E\u8BA4", "check", async () => {
      if (this.busy) return;
      this.busy = true;
      confirm.disabled = true;
      cancel.disabled = true;
      try {
        await this.action();
        this.busy = false;
        this.close();
      } catch (error) {
        new import_obsidian2.Notice(error.message, 9e3);
      } finally {
        this.busy = false;
        confirm.disabled = false;
        cancel.disabled = false;
      }
    }, "is-primary");
    actions.append(cancel, confirm);
    this.contentEl.append(actions);
  }
  close() {
    if (!this.busy) super.close();
    else this.closeAfterCommit = true;
  }
};
var ReadOnlyListModal = class extends import_obsidian2.Modal {
  constructor(plugin, title, render) {
    super(plugin.app);
    this.title = title;
    this.renderBody = render;
  }
  onOpen() {
    this.alive = true;
    this.modalEl.addClass("tf-modal");
    this.contentEl.append(el2("h2", "", this.title));
    this.renderBody(this);
  }
  onClose() {
    this.alive = false;
    this.contentEl.empty();
  }
};
var TemporalFrameworkView = class extends import_obsidian2.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.treeScreen = new TreeScreen(this, TemporalFormModal, ConfirmationModal);
    this.environment = {
      version: 1,
      mode: "tree",
      frameworkId: null,
      scale: "year",
      timePath: [],
      outcomePath: [],
      timeProjection: "structure",
      relationLens: "none"
    };
    this.customTimeMode = "frames";
    this.customFrameSelection = /* @__PURE__ */ new Map();
    this.customFrameCollapsed = /* @__PURE__ */ new Set();
    this.renderGeneration = 0;
    this.renderRevision = 0;
    this.activeRailInteraction = null;
    this.timeToc = null;
    this.outcomeToc = null;
    this.pendingExplicitTimeAnchor = null;
    this.explicitTimeAnchorTimer = null;
    this.outcomeSearchQuery = "";
    this.pendingOutcomeHighlight = null;
    this.outcomeHighlightTimer = null;
    this.outcomeOverviewReturnQueue = new OutcomeOverviewReturnQueue();
    this.outcomeOverviewHighlightTimer = null;
    this.outcomeOverviewCollapsedIds = /* @__PURE__ */ new Set();
    this.timeTreeCollapsedKeys = /* @__PURE__ */ new Set();
    this.pendingCurrentTimeFocus = true;
    this.outcomeOverviewTreeInstanceId = ++nextTemporalViewInstanceId;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "\u65F6\u95F4\u6846\u67B6";
  }
  getIcon() {
    return "calendar-range";
  }
  async onOpen() {
    this.customFramesClosed = false;
    this.contentEl.addClass("tf-view");
    this.unsubscribe = this.plugin.store.onDirty(() => this.renderPreservingView());
    this.plugin.refreshKeywordProvider?.();
    await this.render();
  }
  async onClose() {
    this.treeScreen.stop();
    this.customFramesClosed = true;
    this.cancelRailInteraction();
    this.disposeTimeToc({ clearExplicit: true });
    this.disposeOutcomeToc();
    this.clearPendingOutcomeHighlight();
    this.outcomeOverviewReturnQueue.clear();
    this.clearOutcomeOverviewReturnHighlight();
    this.outcomeOverviewCollapsedIds.clear();
    this.timeTreeCollapsedKeys.clear();
    this.customFrameCollapsed.clear();
    this.customFrameSelection.clear();
    this.pendingCurrentTimeFocus = false;
    this.unsubscribe?.();
  }
  getEnvironmentState() {
    const state = structuredClone(this.environment);
    if (state.mode === "tree") Object.assign(state, { treeTab: this.treeScreen.tab, treeSelection: this.treeScreen.selected, showArchived: this.treeScreen.showArchived });
    return state;
  }
  async applyEnvironmentState(value = {}) {
    this.outcomeOverviewReturnQueue.clear();
    this.clearOutcomeOverviewReturnHighlight();
    this.customTimeMode = "frames";
    this.environment = {
      version: 1,
      mode: ["tree", "time", "outcome", "effect"].includes(value.mode) ? value.mode : value.timePath?.length || value.outcomePath?.length ? "time" : "tree",
      frameworkId: value.frameworkId || null,
      scale: TIME_SCALES.includes(value.scale) ? value.scale : "year",
      timePath: Array.isArray(value.timePath) ? value.timePath.filter((item) => item?.id && TIME_SCALES.includes(item.scale)) : [],
      outcomePath: Array.isArray(value.outcomePath) ? value.outcomePath.filter(Boolean) : [],
      timeProjection: "structure",
      relationLens: "none"
    };
    if (this.environment.mode === "tree") {
      this.treeScreen.showArchived = value.showArchived === true;
      this.treeScreen.tab = ["tree", "caps", "flags"].includes(value.treeTab) ? value.treeTab : "tree";
      this.treeScreen.selected = typeof value.treeSelection === "string" ? value.treeSelection : "";
      this.treeScreen.afterCommit = this.treeScreen.tab === "tree" ? this.treeScreen.selected : "";
    }
    this.customTimeMode = this.environment.timePath.length || this.environment.outcomePath.length ? "calendar" : "frames";
    this.pendingCurrentTimeFocus = this.customTimeMode === "calendar" && this.environment.mode === "time" && this.environment.timePath.length === 0 && !this.pendingExplicitTimeAnchor;
    await this.render();
  }
  async renderPreservingView() {
    const outcomeOverviewReturn = this.outcomeOverviewReturnQueue.current();
    if (outcomeOverviewReturn) {
      await this.render();
      const intent = this.outcomeOverviewReturnQueue.consume(outcomeOverviewReturn.token, this.environment.frameworkId);
      if (!intent || this.environment.mode !== "outcome" || this.environment.outcomePath.length) return false;
      const target = this.contentEl.querySelector(`.tf-membership-card[data-membership-id="${CSS.escape(intent.membershipId)}"]`);
      if (!target) return false;
      this.scrollToOutcomeMembershipCard(target, "auto");
      this.applyOutcomeOverviewReturnHighlight(target);
      return true;
    }
    const explicitAnchor = this.pendingExplicitTimeAnchor;
    if (explicitAnchor) {
      const highlightRequired = Boolean(this.pendingOutcomeHighlight);
      await this.render();
      const target = this.contentEl.querySelector(`.tf-timebox[data-anchor-key="${CSS.escape(explicitAnchor)}"]`);
      let highlighted = false;
      if (target) {
        this.scrollToTimeBox(target, "auto");
        highlighted = this.applyPendingOutcomeHighlight(target);
      }
      this.clearPendingExplicitTimeAnchor(explicitAnchor);
      return Boolean(target && (!highlightRequired || highlighted));
    }
    const scroll = this.contentEl.scrollTop;
    const anchor = [...this.contentEl.querySelectorAll("[data-anchor-key]")].find((node) => node.getBoundingClientRect().bottom > this.contentEl.getBoundingClientRect().top);
    const anchorKey = anchor?.dataset.anchorKey;
    const relativeTop = anchor ? anchor.getBoundingClientRect().top - this.contentEl.getBoundingClientRect().top : 0;
    await this.render();
    const nextAnchor = anchorKey ? this.contentEl.querySelector(`[data-anchor-key="${CSS.escape(anchorKey)}"]`) : null;
    if (nextAnchor) this.contentEl.scrollTop += nextAnchor.getBoundingClientRect().top - this.contentEl.getBoundingClientRect().top - relativeTop;
    else this.contentEl.scrollTop = scroll;
  }
  async render() {
    this.cancelRailInteraction();
    this.disposeTimeToc();
    this.disposeOutcomeToc();
    const generation = ++this.renderGeneration;
    const store = await this.plugin.store.read();
    if (generation !== this.renderGeneration) return;
    this.renderRevision = store.revision;
    this.renderTimezone = store.timezone || "Asia/Shanghai";
    const projection = projectLocalDirections(store);
    this.environment.outcomePath = this.environment.outcomePath.filter((id) => projection.outcomesById[id]?.status === "active");
    const frameworks = activeValues2(projection.frameworksById);
    if (!frameworks.some((item) => item.id === this.environment.frameworkId)) this.environment.frameworkId = frameworks[0]?.id || null;
    this.treeScreen.capture();
    this.contentEl.empty();
    const shell = el2("div", "tf-shell");
    if (this.environment.mode === "tree") {
      this.contentEl.append(shell);
      this.treeScreen.mount(shell, store, projection);
      return;
    }
    this.treeScreen.stop();
    shell.append(this.renderTopbar(frameworks));
    if (!frameworks.length) shell.append(this.renderWelcome());
    else {
      const framework = projection.frameworksById[this.environment.frameworkId];
      shell.append(this.renderContextbar(framework, projection));
      shell.append(this.environment.mode === "time" ? this.renderTimeView(framework, projection) : this.environment.mode === "effect" ? this.renderEffectView(framework, projection) : this.renderOutcomeView(framework, projection));
    }
    this.contentEl.append(shell);
    if (this.environment.mode === "time" && this.customTimeMode !== "frames") {
      this.setupTimeToc();
      this.focusCurrentTimePeriod(frameworks.find((item) => item.id === this.environment.frameworkId) || null);
    } else if (this.environment.mode === "outcome" && !this.environment.outcomePath.length || this.environment.mode === "time" && this.customTimeMode === "frames") this.setupOutcomeToc();
  }
  renderTopbar(frameworks) {
    const bar = el2("header", "tf-topbar");
    const identity = el2("div", "tf-identity");
    identity.append(el2("h2", "tf-title", "\u65F6\u95F4\u6846\u67B6"), el2("span", "tf-subtitle", "\u672A\u6765\u9636\u6BB5\u6210\u679C\u90E8\u7F72"));
    bar.append(identity);
    if (frameworks.length) {
      const selector = el2("select", "tf-framework-select");
      for (const framework of frameworks) {
        const option = el2("option", "", framework.title);
        option.value = framework.id;
        option.selected = framework.id === this.environment.frameworkId;
        selector.append(option);
      }
      selector.addEventListener("change", () => {
        this.outcomeOverviewReturnQueue.clear();
        this.clearOutcomeOverviewReturnHighlight();
        this.environment.frameworkId = selector.value;
        this.environment.timePath = [];
        this.environment.outcomePath = [];
        if (this.environment.mode === "time") this.pendingCurrentTimeFocus = true;
        this.render();
      });
      bar.append(selector);
    }
    const modes = el2("div", "tf-segmented");
    for (const [mode, label, icon] of [["time", "\u65F6\u95F4", "calendar-range"], ["outcome", "\u6210\u679C", "network"], ["effect", "\u6B63\u5728\u751F\u6548", "activity"]]) {
      modes.append(button(label, icon, () => {
        this.outcomeOverviewReturnQueue.clear();
        this.clearOutcomeOverviewReturnHighlight();
        const previousMode = this.environment.mode;
        this.environment.mode = mode;
        if (mode === "time" && previousMode !== "time" && this.environment.timePath.length === 0) this.pendingCurrentTimeFocus = true;
        this.render();
      }, this.environment.mode === mode ? "is-active" : ""));
    }
    modes.prepend(button("\u6846\u67B6\u6811", "network", () => {
      this.environment.mode = "tree";
      this.treeScreen.tab = "tree";
      this.render();
    }));
    bar.append(modes);
    const actions = el2("div", "tf-topbar__actions");
    actions.append(iconButton("\u65B0\u5EFA\u65F6\u95F4\u6846\u67B6", "plus", () => this.plugin.openFrameworkModal()));
    if (frameworks.length) {
      actions.append(iconButton("\u8C03\u6574\u65F6\u95F4\u6846\u67B6\u8FB9\u754C", "calendar-range", () => this.plugin.openFrameworkBoundaryModal(this.environment.frameworkId)));
      actions.append(iconButton("\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411", "plus", () => this.plugin.openDirectionModal(this.environment.frameworkId)));
    }
    actions.append(iconButton("\u5237\u65B0", "refresh-cw", () => this.renderPreservingView()));
    bar.append(actions);
    return bar;
  }
  confirmTreeUnlink(mount) {
    new ConfirmationModal(this.plugin, "\u89E3\u9664\u5173\u952E\u8BCD\u6302\u8F7D", "\u89E3\u9664\u8FD9\u6B21\u6302\u8F7D\uFF1F\u539F\u5173\u952E\u8BCD\u4E0E\u7B14\u8BB0\u4F1A\u4FDD\u7559\u3002", async () => {
      const eva = window.evaCrossViewRelations;
      if (!eva?.deleteRelation) throw Error("EVA \u5C1A\u672A\u5C31\u7EEA");
      await eva.deleteRelation(mount.relationId);
      await this.renderPreservingView();
    }).open();
  }
  renderWelcome() {
    const empty = el2("section", "tf-welcome");
    empty.append(el2("h3", "", "\u5148\u5EFA\u7ACB\u4E00\u4E2A\u672A\u6765\u65F6\u95F4\u6846\u67B6"));
    empty.append(el2("p", "", "\u786E\u5B9A\u65F6\u95F4\u8FB9\u754C\uFF0C\u6DFB\u52A0\u4E0A\u5C42\u7EA7\u65B9\u5411\uFF0C\u518D\u9010\u5C42\u5E03\u7F6E\u9636\u6BB5\u6210\u679C\u3002"));
    empty.append(button("\u5EFA\u7ACB\u65F6\u95F4\u6846\u67B6", "plus", () => this.plugin.openFrameworkModal(), "is-primary"));
    return empty;
  }
  renderContextbar(framework, projection) {
    const bar = el2("section", "tf-contextbar");
    const timeCrumbs = el2("div", "tf-breadcrumbs");
    timeCrumbs.append(el2("span", "tf-breadcrumbs__label", "\u65F6\u95F4"));
    const root = button(framework.title, "calendar", () => {
      this.environment.timePath = [];
      this.environment.scale = "year";
      this.render();
    }, "is-crumb");
    timeCrumbs.append(root);
    (this.environment.mode === "time" && this.customTimeMode === "frames" ? [] : this.environment.timePath).forEach((box, index) => {
      timeCrumbs.append(el2("span", "tf-crumb-separator", "/"));
      timeCrumbs.append(button(box.label, "", () => {
        this.environment.timePath = this.environment.timePath.slice(0, index + 1);
        this.environment.scale = nextFinerScale(box.scale);
        this.render();
      }, "is-crumb"));
    });
    const outcomeCrumbs = el2("div", "tf-breadcrumbs");
    outcomeCrumbs.append(el2("span", "tf-breadcrumbs__label", "\u6210\u679C"));
    outcomeCrumbs.append(button("\u5168\u90E8\u65B9\u5411", "layers-3", () => this.returnToOutcomeOverview(framework, projection), "is-crumb"));
    (this.environment.mode === "time" && this.customTimeMode === "frames" ? [] : this.environment.outcomePath).forEach((outcomeId, index) => {
      const outcome = projection.outcomesById[outcomeId];
      if (!outcome) return;
      outcomeCrumbs.append(el2("span", "tf-crumb-separator", "/"));
      outcomeCrumbs.append(button(outcome.title, "", () => {
        this.environment.outcomePath = this.environment.outcomePath.slice(0, index + 1);
        this.render();
      }, "is-crumb"));
    });
    bar.append(timeCrumbs, outcomeCrumbs);
    return bar;
  }
  currentTimeRange(framework) {
    const current = this.environment.timePath.at(-1);
    return current ? { startDate: current.startDate, endDateExclusive: current.endDateExclusive } : framework;
  }
  renderCustomFrames(framework, projection) {
    const section = el2("main", "tf-main tf-custom-frames");
    const layout = el2("div", "tf-custom-layout");
    const sidebar = el2("aside", "tf-custom-sidebar"), main = el2("div", "tf-custom-main");
    const toc = el2("nav", "tf-outcome-toc tf-custom-toc");
    toc.setAttribute("aria-label", "\u5F53\u524D\u65F6\u95F4\u5E27\u6846\u67B6\u6761\u76EE\u4E0E\u4E0A\u5C42\u7EA7\u65B9\u5411\u5BFC\u822A");
    toc.append(el2("div", "tf-outcome-toc__eyebrow", "\u6846\u67B6\u6761\u76EE \xB7 \u4E0A\u5C42\u7EA7\u65B9\u5411"), el2("div", "tf-outcome-toc__items"));
    const index = customFrameBindingIndex(projection), revision = this.renderRevision;
    const data = (frame) => (index.get(frame.id) || []).map((b) => projection.outcomesById[b.outcomeId]).filter(Boolean);
    const isVisible = (o) => o.status === "active" && projection.membershipsById[o.membershipId]?.status === "active";
    let archived = false, query = "";
    const header = el2("div", "tf-custom-sidebar-head");
    header.append(el2("strong", "", "\u65F6\u95F4\u5E27"), button("\u65B0\u5EFA", "plus", () => this.plugin.openCustomFrameModal(framework.id, null, this), "is-primary"));
    const search = el2("input", "tf-input");
    search.placeholder = "\u641C\u7D22\u5E27\u540D\u79F0\u6216\u65F6\u95F4\u63CF\u8FF0";
    search.setAttribute("aria-label", search.placeholder);
    const archivedToggle = button("\u67E5\u770B\u5DF2\u5F52\u6863", "archive", () => {
      archived = !archived;
      archivedToggle.textContent = archived ? "\u8FD4\u56DE\u5F53\u524D\u65F6\u95F4\u5E27" : "\u67E5\u770B\u5DF2\u5F52\u6863";
      draw();
    }, "is-quiet");
    const list = el2("nav", "tf-custom-list");
    list.setAttribute("aria-label", "\u81EA\u5B9A\u4E49\u65F6\u95F4\u5E27");
    sidebar.append(header, search, archivedToggle, list);
    layout.append(sidebar, main, toc);
    section.append(layout);
    const commit = (reason, fn) => this.plugin.mutate(reason, fn, { expectedRevision: revision });
    const run = (reason, fn) => commit(reason, fn).catch((error) => new import_obsidian2.Notice(error.message, 9e3));
    const drawMain = (frame) => {
      this.disposeOutcomeToc();
      main.replaceChildren();
      delete main.dataset.anchorKey;
      toc.querySelector(".tf-outcome-toc__items").replaceChildren();
      toc.hidden = true;
      layout.classList.remove("has-toc");
      const tocEntries = [];
      if (!frame) {
        main.append(el2("div", "tf-inline-empty", archived ? "\u6682\u65E0\u5DF2\u5F52\u6863\u7684\u65F6\u95F4\u5E27\u3002" : "\u5EFA\u7ACB\u4E00\u4E2A\u65F6\u95F4\u5E27\uFF0C\u628A\u8FD9\u6BB5\u9636\u6BB5\u8981\u63A8\u8FDB\u7684\u6210\u679C\u653E\u5728\u4E00\u8D77\u3002\u65F6\u95F4\u8303\u56F4\u53EF\u4EE5\u7528\u81EA\u5DF1\u7684\u8BDD\u63CF\u8FF0\u3002"));
        return;
      }
      main.dataset.anchorKey = `custom-frame:${frame.id}`;
      const heading = el2("header", "tf-custom-heading");
      heading.append(el2("h2", "", frame.title), el2("div", "tf-custom-time-description", frame.timeDescription || "\u672A\u586B\u5199\u65F6\u95F4\u63CF\u8FF0"));
      if (frame.description) heading.append(el2("p", "tf-custom-description", frame.description));
      const rows = data(frame), active2 = rows.filter(isVisible), retained = rows.filter((o) => !isVisible(o));
      heading.append(el2("div", "tf-custom-summary", `\u5173\u8054\u6210\u679C ${active2.length}${retained.length ? ` \xB7 \u5DF2\u79FB\u9664\u6216\u65B9\u5411\u505C\u7528 ${retained.length}` : ""}${archived ? " \xB7 \u6B64\u5E27\u5DF2\u5F52\u6863" : ""}`));
      const actions = el2("div", "tf-custom-actions");
      if (!archived) {
        actions.append(button("\u5173\u8054\u5DF2\u6709\u6210\u679C", "link", () => this.plugin.openCustomFrameBindingModal(frame.id, this), "is-primary"));
        actions.append(button("\u65B0\u5EFA\u6210\u679C", "plus", () => this.plugin.openCustomFrameOutcomeModal(frame.id)));
        actions.append(button("\u7F16\u8F91\u5E27", "pencil", () => this.plugin.openCustomFrameModal(framework.id, frame, this)));
        actions.append(button("\u5F52\u6863", "archive", () => new ConfirmationModal(this.plugin, "\u5F52\u6863\u65F6\u95F4\u5E27", `\u5F52\u6863\u201C${frame.title}\u201D\uFF0C\u4FDD\u7559\u5E27\u5185\u5BB9\u3001\u5173\u8054\u548C\u6210\u679C\uFF0C\u53EF\u4ECE\u5DF2\u5F52\u6863\u5217\u8868\u6062\u590D\u3002`, () => commit("custom-frame-archive", (draft) => setCustomFrameArchived(draft, frame.id, true))).open(), "is-quiet"));
      } else actions.append(button("\u6062\u590D\u65F6\u95F4\u5E27", "archive-restore", () => run("custom-frame-restore", (draft) => setCustomFrameArchived(draft, frame.id, false)), "is-primary"));
      heading.append(actions);
      main.append(heading);
      const groups = /* @__PURE__ */ new Map();
      for (const outcome of active2) {
        if (!groups.has(outcome.membershipId)) groups.set(outcome.membershipId, []);
        groups.get(outcome.membershipId).push(outcome.id);
      }
      const itemGroups = /* @__PURE__ */ new Map();
      for (const [id, ids] of groups) {
        const direction = projection.membershipsById[id], item = projection.frameworkItemsById[direction.frameworkItemId];
        const key = item?.id || "unassigned";
        if (!itemGroups.has(key)) itemGroups.set(key, { item, directions: [] });
        itemGroups.get(key).directions.push({ direction, ids });
      }
      for (const { item, directions } of itemGroups.values()) {
        const group = el2("section", "tf-custom-item");
        group.append(el2("h3", "", item?.title || "\u672A\u5F52\u5C5E\u6846\u67B6\u6761\u76EE"));
        group.dataset.anchorKey = `custom-frame:${frame.id}:item:${item?.id || "unassigned"}`;
        tocEntries.push({
          id: item?.id || "unassigned",
          label: item?.title || "\u672A\u5F52\u5C5E\u6846\u67B6\u6761\u76EE",
          membershipCount: directions.length,
          target: group,
          kind: "framework"
        });
        for (const { direction, ids } of directions) {
          const card = el2("section", "tf-custom-direction");
          card.dataset.anchorKey = `custom-frame:${frame.id}:direction:${direction.id}`;
          tocEntries.push({
            id: direction.id,
            label: direction.lastKnownLabel || direction.id,
            target: card,
            kind: "membership",
            domain: "direction"
          });
          card.append(el2("h4", "", `${direction.lastKnownLabel} \xB7 ${ids.length} \u4E2A\u5173\u8054\u6210\u679C`));
          const tree = this.renderMembershipOutcomeTree(projection, direction, null, {
            selectedOutcomeIds: ids,
            rootLabel: "\u5E27\u5185\u6210\u679C",
            rootSummary: `${ids.length} \u4E2A\u5173\u8054\u6210\u679C`,
            collapsedKeys: this.customFrameCollapsed,
            collapseKeyForOutcome: (id) => `${frame.id}:${id}`,
            treeInstanceKey: `frame:${frame.id}:${direction.id}`,
            decorateCard: (node, outcome, isContext) => {
              node.prepend(el2("span", "tf-custom-node-label", isContext ? "\u7ED3\u6784\u4E0A\u4E0B\u6587 \xB7 \u672A\u5173\u8054\u6B64\u5E27" : "\u5DF2\u5173\u8054\u6B64\u5E27"));
              if (!archived && !isContext) node.append(button("\u79FB\u51FA\u6B64\u5E27", "unlink", () => new ConfirmationModal(
                this.plugin,
                "\u89E3\u9664\u6210\u679C\u5173\u8054",
                `\u4EC5\u628A\u201C${outcome.title}\u201D\u79FB\u51FA\u6B64\u5E27\uFF0C\u4FDD\u7559\u6210\u679C\u53CA\u5176\u4ED6\u5E27\u7684\u5173\u8054\u3002`,
                () => commit("custom-frame-unbind", (draft) => unbindCustomFrameOutcome(draft, frame.id, outcome.id))
              ).open(), "is-quiet tf-custom-unbind"));
            }
          });
          if (tree) card.append(tree);
          group.append(card);
        }
        main.append(group);
      }
      if (!active2.length) main.append(el2("div", "tf-inline-empty", "\u6B64\u5E27\u5C1A\u65E0\u6D3B\u8DC3\u6210\u679C\uFF0C\u53EF\u4EE5\u5173\u8054\u5DF2\u6709\u6210\u679C\u6216\u65B0\u5EFA\u6210\u679C\u3002"));
      if (retained.length) {
        const details = el2("details", "tf-custom-retained");
        details.append(el2("summary", "", `\u67E5\u770B\u4FDD\u7559\u7684\u5386\u53F2\u5173\u8054 \xB7 ${retained.length}`));
        for (const outcome of retained) {
          const row = el2("div", "tf-custom-actions");
          row.append(el2("span", "", `${outcome.title} \xB7 ${outcome.status === "active" ? "\u65B9\u5411\u5DF2\u505C\u7528" : "\u6210\u679C\u5DF2\u79FB\u9664"}`));
          if (!archived) row.append(button("\u89E3\u9664\u5173\u8054", "unlink", () => run("custom-frame-unbind", (draft) => unbindCustomFrameOutcome(draft, frame.id, outcome.id)), "is-quiet"));
          details.append(row);
        }
        main.append(details);
      }
      heading.append(this.renderFrameOutcomeSearch(main, projection));
      if (tocEntries.length) {
        toc.hidden = false;
        layout.classList.add("has-toc");
        this.outcomeToc = {
          entries: tocEntries,
          toc,
          content: main,
          currentIndex: -1,
          metrics: null,
          scrollHandler: null,
          resizeObserver: null,
          rafId: null
        };
        if (toc.isConnected) this.setupOutcomeToc();
      }
    };
    const draw = (refreshMain = true) => {
      list.replaceChildren();
      const frames = orderedCustomFrames(projection, framework.id, archived);
      const previous = this.customFrameSelection.get(framework.id);
      const current = frames.find((f) => f.id === previous) || frames[0];
      if (current) this.customFrameSelection.set(framework.id, current.id);
      for (const frame of frames.filter((f) => `${f.title} ${f.timeDescription}`.toLocaleLowerCase().includes(query))) {
        const row = el2("div", "tf-custom-list-row");
        const select = button("", "", () => {
          this.customFrameSelection.set(framework.id, frame.id);
          draw();
        }, frame.id === current?.id ? "is-active" : "");
        select.setAttribute("aria-pressed", String(frame.id === current?.id));
        select.append(el2("strong", "", frame.title), el2("small", "", frame.timeDescription || "\u81EA\u7531\u65F6\u95F4\u5E27"), el2("span", "tf-custom-count", data(frame).filter(isVisible).length));
        row.append(select);
        if (!archived) {
          const ordering = el2("div", "tf-custom-order");
          for (const [delta, label, icon] of [[-1, "\u4E0A\u79FB", "chevron-up"], [1, "\u4E0B\u79FB", "chevron-down"]]) {
            const move = iconButton(`${label}\uFF1A${frame.title}`, icon, () => run("custom-frame-order", (draft) => moveCustomFrame(draft, frame.id, delta)));
            move.disabled = frames.indexOf(frame) + delta < 0 || frames.indexOf(frame) + delta >= frames.length;
            ordering.append(move);
          }
          row.append(ordering);
        }
        list.append(row);
      }
      if (!list.children.length) list.append(el2("p", "", query ? "\u6CA1\u6709\u5339\u914D\u7684\u65F6\u95F4\u5E27" : "\u6682\u65E0\u65F6\u95F4\u5E27"));
      if (refreshMain) drawMain(current);
    };
    search.addEventListener("input", () => {
      query = search.value.trim().toLocaleLowerCase();
      draw(false);
    });
    draw();
    return section;
  }
  renderFrameOutcomeSearch(main, projection) {
    const normalize = (value) => String(value || "").normalize("NFKC").toLocaleLowerCase("zh-CN").replace(/\s+/gu, " ").trim();
    const entries = [...main.querySelectorAll(".tf-outcome-card[data-outcome-id], .tf-overview-tree-continuation__list [data-outcome-id]")].map((target) => {
      const outcome = projection.outcomesById[target.dataset.outcomeId];
      if (!outcome) return null;
      const direction = projection.membershipsById[outcome.membershipId];
      const item = projection.frameworkItemsById[direction?.frameworkItemId];
      const context = `${item?.title || "\u672A\u5F52\u5C5E\u6846\u67B6\u6761\u76EE"} \xB7 ${direction?.lastKnownLabel || ""}`;
      return { target, title: outcome.title, context, text: normalize(`${outcome.title} ${context}`) };
    }).filter(Boolean);
    const wrap = el2("div", "tf-outcome-search tf-frame-outcome-search");
    const field = el2("div", "tf-outcome-search__field");
    const input = el2("input", "tf-outcome-search__input");
    input.type = "search";
    input.placeholder = "\u641C\u7D22\u5E27\u5185\u6210\u679C\uFF0C\u5B9A\u4F4D\u5230\u539F\u4F4D\u7F6E";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "\u641C\u7D22\u5E27\u5185\u6210\u679C");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    const panel = el2("div", "tf-outcome-search__panel");
    const list = el2("div", "tf-outcome-search__listbox");
    list.id = `tf-frame-search-${this.outcomeOverviewTreeInstanceId}-${this.renderGeneration}`;
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "\u5E27\u5185\u6210\u679C\u641C\u7D22\u7ED3\u679C");
    input.setAttribute("aria-controls", list.id);
    const footer = el2("div", "tf-outcome-search__actions");
    const status = el2("span", "tf-frame-search-status");
    status.setAttribute("aria-live", "polite");
    let matches = [], shown = 30, active2 = 0, composing = false;
    const clearHighlight = () => main.querySelectorAll(".is-frame-search-target").forEach((node) => node.classList.remove("is-frame-search-target"));
    const close = () => {
      panel.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    };
    const selectActive = () => {
      [...list.children].forEach((node, index) => {
        node.classList.toggle("is-active", index === active2);
        if (node.getAttribute("role") === "option") node.setAttribute("aria-selected", String(index === active2));
      });
      const option = list.children[active2];
      if (option?.getAttribute("role") === "option") {
        input.setAttribute("aria-activedescendant", option.id);
        const delta = option.getBoundingClientRect().top - list.getBoundingClientRect().top;
        if (delta < 0) list.scrollTop += delta;
        else if (delta + option.offsetHeight > list.clientHeight) list.scrollTop += delta + option.offsetHeight - list.clientHeight;
      } else input.removeAttribute("aria-activedescendant");
    };
    const locate = (entry) => {
      if (!entry?.target.isConnected || !main.contains(entry.target)) return;
      close();
      clearHighlight();
      const ancestors2 = [];
      let branch = entry.target.parentElement?.closest(".tf-overview-tree-branch");
      if (entry.target.matches(".tf-outcome-card")) branch = branch?.parentElement?.closest(".tf-overview-tree-branch");
      while (branch && main.contains(branch)) {
        ancestors2.unshift(branch);
        branch = branch.parentElement?.closest(".tf-overview-tree-branch");
      }
      for (const ancestor of ancestors2) {
        if (ancestor.classList.contains("is-collapsed")) ancestor.querySelector(":scope > .tf-overview-tree-node-wrap > .tf-overview-tree-toggle")?.click();
      }
      const target = entry.target, viewport = target.closest(".tf-overview-tree-viewport");
      target.classList.add("is-frame-search-target");
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      if (viewport) {
        const rect2 = target.getBoundingClientRect(), box = viewport.getBoundingClientRect();
        viewport.scrollTo({ left: Math.max(0, viewport.scrollLeft + rect2.left - box.left - Math.max(16, (viewport.clientWidth - rect2.width) / 2)), behavior: "smooth" });
      }
      const rect = target.getBoundingClientRect(), root = this.contentEl.getBoundingClientRect();
      this.contentEl.scrollTo({ top: Math.max(0, this.contentEl.scrollTop + rect.top - root.top - this.timeTocOcclusionHeight() - 28), behavior: "smooth" });
      if (this.outcomeToc) this.outcomeToc.metrics = null;
      this.scheduleOutcomeTocUpdate();
    };
    const draw = () => {
      list.replaceChildren();
      footer.replaceChildren();
      const visible = matches.slice(0, shown);
      for (const [index, entry] of visible.entries()) {
        const option = el2("div", "tf-outcome-search__option");
        option.id = `${list.id}-${index}`;
        option.setAttribute("role", "option");
        option.append(el2("strong", "tf-outcome-search__title", entry.title), el2("div", "tf-outcome-search__context", entry.context));
        option.addEventListener("pointerdown", (event2) => event2.preventDefault());
        option.addEventListener("click", () => locate(entry));
        option.addEventListener("mouseenter", () => {
          active2 = index;
          selectActive();
        });
        list.append(option);
      }
      if (!visible.length) list.append(el2("div", "tf-outcome-search__empty", "\u5F53\u524D\u65F6\u95F4\u5E27\u5185\u6CA1\u6709\u5339\u914D\u6210\u679C"));
      status.textContent = `${matches.length} \u4E2A\u5339\u914D \xB7 \u9009\u62E9\u540E\u5B9A\u4F4D\uFF0C\u4FDD\u7559\u5B8C\u6574\u6210\u679C\u56FE`;
      footer.append(status);
      if (matches.length > shown) footer.append(button("\u663E\u793A\u66F4\u591A", "chevron-down", () => {
        shown += 30;
        draw();
      }, "is-quiet"));
      selectActive();
    };
    const update = () => {
      const tokens = normalize(input.value).split(" ").filter(Boolean);
      clearHighlight();
      active2 = 0;
      shown = 30;
      clear.hidden = !input.value;
      if (!tokens.length) {
        matches = [];
        close();
        return;
      }
      matches = entries.filter((entry) => tokens.every((token) => entry.text.includes(token)));
      panel.hidden = false;
      input.setAttribute("aria-expanded", "true");
      draw();
    };
    const clear = iconButton("\u6E05\u7A7A\u5E27\u5185\u6210\u679C\u641C\u7D22", "x", () => {
      input.value = "";
      update();
      input.focus();
    }, "tf-outcome-search__clear");
    const searchIcon = el2("span", "tf-outcome-search__icon");
    (0, import_obsidian2.setIcon)(searchIcon, "search");
    clear.hidden = true;
    field.append(searchIcon, input, clear);
    panel.append(list, footer);
    wrap.append(field, panel);
    close();
    input.addEventListener("compositionstart", () => {
      composing = true;
    });
    input.addEventListener("compositionend", () => {
      composing = false;
      update();
    });
    input.addEventListener("input", (event2) => {
      if (!composing && !event2.isComposing) update();
    });
    input.addEventListener("focus", () => {
      if (!composing && input.value.trim()) update();
    });
    input.addEventListener("keydown", (event2) => {
      if (composing || event2.isComposing) return;
      if (event2.key === "Escape") {
        event2.preventDefault();
        event2.stopPropagation();
        close();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Enter"].includes(event2.key)) return;
      event2.preventDefault();
      if (panel.hidden) {
        update();
        if (panel.hidden) return;
      }
      if (event2.key === "Enter") {
        locate(matches[active2]);
        return;
      }
      const count = Math.min(shown, matches.length);
      if (count) active2 = (active2 + (event2.key === "ArrowDown" ? 1 : -1) + count) % count;
      selectActive();
    });
    wrap.addEventListener("focusout", (event2) => {
      if (!wrap.contains(event2.relatedTarget)) close();
    });
    return wrap;
  }
  renderTimeView(framework, projection) {
    const tabs = el2("div", "tf-custom-time-tabs tf-segmented");
    for (const [key, label] of [["calendar", "\u65E5\u5386\u5C3A\u5EA6"], ["frames", "\u81EA\u5B9A\u4E49\u65F6\u95F4\u5E27"]]) {
      tabs.append(button(label, key === "frames" ? "panels-left-bottom" : "calendar", () => {
        this.customTimeMode = key;
        if (key === "frames") {
          this.environment.timePath = [];
          this.environment.outcomePath = [];
          this.outcomeOverviewReturnQueue.clear();
          this.clearOutcomeOverviewReturnHighlight();
        }
        this.clearPendingExplicitTimeAnchor();
        this.clearPendingOutcomeHighlight();
        this.pendingCurrentTimeFocus = key === "calendar";
        this.render();
      }, this.customTimeMode === key ? "is-active" : ""));
    }
    if (this.customTimeMode === "frames") {
      const section2 = this.renderCustomFrames(framework, projection);
      section2.prepend(tabs);
      return section2;
    }
    const section = el2("main", "tf-main tf-time-view");
    section.append(tabs);
    const range = this.currentTimeRange(framework);
    const toolbar = el2("div", "tf-view-toolbar");
    toolbar.append(el2("div", "tf-range-title", `${SCALE_LABELS[this.environment.scale]}\u5C3A\u5EA6 \xB7 ${dateRange(range.startDate, range.endDateExclusive)}`));
    const scales = el2("div", "tf-scale-control");
    for (const scale of TIME_SCALES) {
      scales.append(button(SCALE_LABELS[scale], "", () => {
        this.environment.scale = scale;
        this.environment.timePath = [];
        this.pendingCurrentTimeFocus = true;
        this.render();
      }, this.environment.scale === scale ? "is-active" : ""));
    }
    toolbar.append(scales);
    const allowedOutcomeIds = this.focusedOutcomeIds(projection);
    const tools = el2("div", "tf-view-toolbar__tools");
    tools.append(this.renderOutcomeSearch(framework, projection));
    if (allowedOutcomeIds) {
      const focused = projection.outcomesById[this.environment.outcomePath.at(-1)];
      tools.append(el2("span", "tf-focus-chip", `\u6210\u679C\u7126\u70B9 \xB7 ${focused?.title || "\u5DF2\u5931\u8054"}`));
    }
    toolbar.append(tools);
    section.append(toolbar);
    const diagnostics = buildFrameworkDiagnostics(projection, framework.id);
    if (diagnostics.length) section.append(this.renderDiagnostics(framework, projection, diagnostics));
    const structured = true;
    const layout = el2("div", "tf-time-layout");
    const grid = el2("div", `tf-time-grid is-${this.environment.scale}${structured ? " is-structured" : ""}${allowedOutcomeIds ? " has-outcome-focus" : ""}`);
    const relationsByOutcomeId = {};
    const timeContext = { ...framework, timezone: this.renderTimezone || framework.timezone || "Asia/Shanghai" };
    const boxes = buildTimeBoxes(range.startDate, range.endDateExclusive, this.environment.scale, timeContext);
    boxes.forEach((box, index) => {
      const card = this.renderTimeBox(framework, projection, box, allowedOutcomeIds, relationsByOutcomeId);
      card.dataset.timeboxIndex = String(index);
      grid.append(card);
    });
    const toc = el2("nav", "tf-time-toc");
    toc.setAttribute("aria-label", `${SCALE_LABELS[this.environment.scale]}\u5C3A\u5EA6\u5C40\u90E8\u65F6\u95F4\u5BFC\u822A`);
    toc.append(el2("div", "tf-time-toc__eyebrow", `${SCALE_LABELS[this.environment.scale]}\u5BFC\u822A`), el2("div", "tf-time-toc__items"));
    layout.append(grid, toc);
    section.append(layout);
    this.timeToc = { boxes, toc, grid, currentIndex: -1, windowKey: "", metrics: null, scrollHandler: null, resizeObserver: null, rafId: null };
    return section;
  }
  renderOutcomeSearch(framework, projection) {
    const entries = buildOutcomeSearchEntries(projection, framework.id);
    const wrap = el2("div", "tf-outcome-search");
    const field = el2("div", "tf-outcome-search__field");
    const searchIcon = el2("span", "tf-outcome-search__icon");
    (0, import_obsidian2.setIcon)(searchIcon, "search");
    const input = el2("input", "tf-outcome-search__input");
    input.type = "search";
    input.placeholder = "\u641C\u7D22\u6210\u679C";
    input.value = this.outcomeSearchQuery;
    input.autocomplete = "off";
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-label", "\u641C\u7D22\u5F53\u524D\u65F6\u95F4\u6846\u67B6\u7684\u6210\u679C");
    const clear = iconButton("\u6E05\u7A7A\u6210\u679C\u641C\u7D22", "x", () => {
      input.value = "";
      this.outcomeSearchQuery = "";
      input.focus();
      updateResults(true);
    }, "tf-outcome-search__clear");
    field.append(searchIcon, input, clear);
    const panel = el2("div", "tf-outcome-search__panel");
    const listbox = el2("div", "tf-outcome-search__listbox");
    const listboxId = `tf-outcome-search-list-${this.renderGeneration}`;
    listbox.id = listboxId;
    listbox.setAttribute("role", "listbox");
    listbox.setAttribute("aria-label", "\u6210\u679C\u641C\u7D22\u7ED3\u679C");
    input.setAttribute("aria-controls", listboxId);
    const actions = el2("div", "tf-outcome-search__actions");
    const live = el2("div", "tf-visually-hidden");
    live.setAttribute("aria-live", "polite");
    panel.append(listbox, actions, live);
    wrap.append(field, panel);
    let results = [];
    let activeIndex = -1;
    let open = false;
    let composing = false;
    const selectedEntry = () => results[activeIndex] || results[0] || null;
    const setOpen = (value) => {
      open = Boolean(value && this.outcomeSearchQuery.trim());
      panel.hidden = !open;
      input.setAttribute("aria-expanded", String(open));
      if (!open) input.removeAttribute("aria-activedescendant");
    };
    const syncActiveOption = () => {
      const options2 = [...listbox.querySelectorAll('[role="option"]')];
      options2.forEach((option, index) => {
        const active3 = index === activeIndex;
        option.classList.toggle("is-active", active3);
        option.setAttribute("aria-selected", String(active3));
      });
      const active2 = options2[activeIndex];
      if (active2) {
        input.setAttribute("aria-activedescendant", active2.id);
        active2.scrollIntoView({ block: "nearest" });
      } else input.removeAttribute("aria-activedescendant");
    };
    const activate = async (entry) => {
      setOpen(false);
      await this.locateOutcomeSearchEntry(entry, projection, framework);
    };
    const renderResults = () => {
      listbox.empty();
      actions.empty();
      if (!results.length) {
        listbox.append(el2("div", "tf-outcome-search__empty", "\u6CA1\u6709\u627E\u5230\u5339\u914D\u6210\u679C"));
        live.textContent = "\u6CA1\u6709\u627E\u5230\u5339\u914D\u6210\u679C";
        input.removeAttribute("aria-activedescendant");
        return;
      }
      results.forEach((entry, index) => {
        const option = el2("div", "tf-outcome-search__option");
        option.id = `${listboxId}-option-${index}`;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(index === activeIndex));
        const title = el2("div", "tf-outcome-search__title");
        title.append(el2("strong", "", entry.title));
        const ownerKind = "\u4E0A\u5C42\u7EA7\u65B9\u5411";
        option.append(title);
        option.append(el2("div", "tf-outcome-search__context", `${entry.frameworkItemTitle} \xB7 ${ownerKind}\uFF1A${entry.membershipLabel}`));
        const pathLabel = entry.pathStatus === "complete" ? `\u5C42\u7EA7\uFF1A${entry.pathLabel}` : entry.pathStatus === "cycle" ? `\u5C42\u7EA7\u5F02\u5E38\uFF1A${entry.pathLabel}` : `\u8DEF\u5F84\u622A\u65AD\uFF1A${entry.pathLabel}`;
        option.append(el2("div", `tf-outcome-search__path ${entry.pathStatus === "complete" ? "" : "is-warning"}`.trim(), pathLabel));
        option.append(el2("div", "tf-outcome-search__date", entry.placement ? `\u65F6\u95F4\uFF1A${dateRange(entry.placement.startDate, entry.placement.endDateExclusive)}` : "\u65F6\u95F4\uFF1A\u5C1A\u672A\u5B89\u6392\uFF0C\u5C06\u6253\u5F00\u6210\u679C\u8BE6\u60C5"));
        option.addEventListener("pointerdown", (event2) => event2.preventDefault());
        option.addEventListener("mouseenter", () => {
          activeIndex = index;
          syncActiveOption();
        });
        option.addEventListener("click", () => activate(entry));
        listbox.append(option);
      });
      const detail = button("\u6253\u5F00\u5F53\u524D\u6210\u679C\u8BE6\u60C5", "arrow-right", () => {
        const entry = selectedEntry();
        if (entry) this.openOutcome(entry.outcomeId, projection);
      }, "is-quiet tf-outcome-search__detail");
      actions.append(detail);
      live.textContent = `\u627E\u5230 ${results.length} \u4E2A\u6210\u679C`;
      syncActiveOption();
    };
    const updateResults = (shouldOpen) => {
      this.outcomeSearchQuery = input.value;
      results = searchOutcomeEntries(entries, input.value);
      activeIndex = results.length ? 0 : -1;
      clear.hidden = !input.value;
      renderResults();
      setOpen(shouldOpen);
    };
    input.addEventListener("compositionstart", () => {
      composing = true;
    });
    input.addEventListener("compositionend", () => {
      composing = false;
      updateResults(true);
    });
    input.addEventListener("input", (event2) => {
      if (composing || event2.isComposing) return;
      updateResults(true);
    });
    input.addEventListener("focus", () => updateResults(true));
    input.addEventListener("keydown", (event2) => {
      if (composing || event2.isComposing) return;
      if (event2.key === "Escape") {
        event2.preventDefault();
        setOpen(false);
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Enter"].includes(event2.key)) return;
      if (!results.length) return;
      event2.preventDefault();
      setOpen(true);
      if (event2.key === "ArrowDown") activeIndex = (activeIndex + 1) % results.length;
      if (event2.key === "ArrowUp") activeIndex = (activeIndex - 1 + results.length) % results.length;
      if (event2.key === "Enter") return void activate(selectedEntry());
      syncActiveOption();
    });
    wrap.addEventListener("focusout", () => {
      setTimeout(() => {
        if (!wrap.contains(document.activeElement)) setOpen(false);
      }, 0);
    });
    updateResults(false);
    return wrap;
  }
  async locateOutcomeSearchEntry(entry, projection, framework) {
    if (!entry?.placement) return this.openOutcome(entry?.outcomeId, projection);
    this.clearPendingOutcomeHighlight();
    this.pendingCurrentTimeFocus = false;
    this.environment.mode = "time";
    this.customTimeMode = "calendar";
    this.environment.timePath = [];
    this.environment.outcomePath = [...entry.pathOutcomeIds];
    this.outcomeSearchQuery = entry.title;
    const timeBox = canonicalTimeBox(this.environment.scale, entry.placement.startDate, framework);
    this.pendingOutcomeHighlight = { outcomeId: entry.outcomeId, timeBoxId: timeBox.id };
    this.pendingExplicitTimeAnchor = timeBox.id;
    const located = await this.renderPreservingView();
    if (!located) {
      this.clearPendingOutcomeHighlight();
      this.openOutcome(entry.outcomeId, projection);
    }
  }
  applyPendingOutcomeHighlight(timeBox) {
    const pending = this.pendingOutcomeHighlight;
    if (!pending || pending.timeBoxId !== timeBox.dataset.anchorKey) return false;
    const card = timeBox.querySelector(`.tf-outcome-card[data-outcome-id="${CSS.escape(pending.outcomeId)}"]`);
    if (!card) return false;
    card.classList.add("is-search-target");
    const titleLine = card.querySelector(".tf-outcome-card__title-line");
    if (titleLine && !titleLine.querySelector(".tf-search-target-badge")) titleLine.append(el2("span", "tf-search-target-badge", "\u641C\u7D22\u5B9A\u4F4D"));
    card.querySelector(".tf-outcome-card__main")?.focus({ preventScroll: true });
    if (this.outcomeHighlightTimer) clearTimeout(this.outcomeHighlightTimer);
    this.outcomeHighlightTimer = setTimeout(() => this.clearPendingOutcomeHighlight(), 2800);
    return true;
  }
  clearPendingOutcomeHighlight() {
    if (this.outcomeHighlightTimer) clearTimeout(this.outcomeHighlightTimer);
    this.outcomeHighlightTimer = null;
    this.contentEl.querySelectorAll(".tf-outcome-card.is-search-target").forEach((card) => {
      card.classList.remove("is-search-target");
      card.querySelector(".tf-search-target-badge")?.remove();
    });
    this.pendingOutcomeHighlight = null;
  }
  async returnToOutcomeOverview(framework, projection) {
    const currentOutcomeId = this.environment.outcomePath.at(-1);
    this.clearPendingOutcomeHighlight();
    this.clearPendingExplicitTimeAnchor(this.pendingExplicitTimeAnchor);
    this.clearOutcomeOverviewReturnHighlight();
    const intent = this.outcomeOverviewReturnQueue.queue(projection, framework.id, currentOutcomeId);
    this.environment.mode = "outcome";
    this.environment.outcomePath = [];
    if (intent) await this.renderPreservingView();
    else await this.render();
  }
  scrollToOutcomeMembershipCard(card, behavior = "smooth") {
    const root = this.contentEl.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    const top = rect.top - root.top + this.contentEl.scrollTop - this.timeTocOcclusionHeight() - 12;
    this.contentEl.scrollTo({ top: Math.max(0, top), behavior });
  }
  applyOutcomeOverviewReturnHighlight(card) {
    this.clearOutcomeOverviewReturnHighlight();
    card.classList.add("is-navigation-target");
    this.outcomeOverviewHighlightTimer = setTimeout(() => this.clearOutcomeOverviewReturnHighlight(), 2400);
  }
  clearOutcomeOverviewReturnHighlight() {
    if (this.outcomeOverviewHighlightTimer) clearTimeout(this.outcomeOverviewHighlightTimer);
    this.outcomeOverviewHighlightTimer = null;
    this.contentEl.querySelectorAll(".tf-membership-card.is-navigation-target").forEach((card) => card.classList.remove("is-navigation-target"));
  }
  disposeTimeToc(options2 = {}) {
    const state = this.timeToc;
    if (state?.scrollHandler) this.contentEl.removeEventListener("scroll", state.scrollHandler);
    if (state?.resizeObserver) state.resizeObserver.disconnect();
    if (state?.rafId) cancelAnimationFrame(state.rafId);
    this.timeToc = null;
    if (options2.clearExplicit) {
      if (this.explicitTimeAnchorTimer) clearTimeout(this.explicitTimeAnchorTimer);
      this.explicitTimeAnchorTimer = null;
      this.pendingExplicitTimeAnchor = null;
    }
  }
  timeTocOcclusionHeight() {
    const topbar = this.contentEl.querySelector(".tf-topbar")?.getBoundingClientRect().height || 0;
    const contextbar = this.contentEl.querySelector(".tf-contextbar")?.getBoundingClientRect().height || 0;
    return Math.ceil(topbar + contextbar + 12);
  }
  setupTimeToc() {
    const state = this.timeToc;
    if (!state?.toc?.isConnected) return;
    const cards = [...state.grid.querySelectorAll(":scope > .tf-timebox[data-timebox-index]")];
    if (!cards.length) {
      state.toc.hidden = true;
      return;
    }
    const invalidate = () => {
      state.metrics = null;
      this.scheduleTimeTocUpdate();
    };
    state.scrollHandler = () => this.scheduleTimeTocUpdate();
    this.contentEl.addEventListener("scroll", state.scrollHandler, { passive: true });
    if (typeof ResizeObserver === "function") {
      state.resizeObserver = new ResizeObserver(invalidate);
      state.resizeObserver.observe(this.contentEl);
      state.resizeObserver.observe(state.grid);
    }
    const occlusion = this.timeTocOcclusionHeight();
    state.toc.style.setProperty("--tf-time-toc-top", `${occlusion}px`);
    for (const card of cards) card.style.scrollMarginTop = `${occlusion + 12}px`;
    this.updateTimeToc(true);
  }
  scheduleTimeTocUpdate() {
    const state = this.timeToc;
    if (!state || state.rafId) return;
    state.rafId = requestAnimationFrame(() => {
      if (!this.timeToc || this.timeToc !== state) return;
      state.rafId = null;
      this.updateTimeToc();
    });
  }
  timeTocMetrics() {
    const state = this.timeToc;
    if (!state) return [];
    if (state.metrics) return state.metrics;
    const root = this.contentEl.getBoundingClientRect();
    state.metrics = [...state.grid.querySelectorAll(":scope > .tf-timebox[data-timebox-index]")].map((card) => {
      const rect = card.getBoundingClientRect();
      return { card, top: rect.top - root.top + this.contentEl.scrollTop, bottom: rect.bottom - root.top + this.contentEl.scrollTop };
    });
    return state.metrics;
  }
  updateTimeToc(force = false) {
    const state = this.timeToc;
    if (!state) return;
    const metrics = this.timeTocMetrics();
    const readingY = this.contentEl.scrollTop + this.timeTocOcclusionHeight() + 24;
    const currentIndex = timeTocCurrentIndex(metrics, readingY);
    const indices = boundedTimeTocWindow(state.boxes.length, currentIndex, 3);
    const windowKey = `${currentIndex}:${indices.join(",")}`;
    if (!force && windowKey === state.windowKey) return;
    state.currentIndex = currentIndex;
    state.windowKey = windowKey;
    const list = state.toc.querySelector(".tf-time-toc__items");
    list.empty();
    for (const index of indices) {
      const box = state.boxes[index];
      const active2 = index === currentIndex;
      const item = el2("button", `tf-time-toc__item ${active2 ? "is-current" : ""}`);
      item.type = "button";
      item.dataset.timeboxIndex = String(index);
      item.setAttribute("aria-label", `\u8F6C\u5230 ${box.label}\uFF0C${dateRange(box.visibleStartDate, box.visibleEndDateExclusive)}`);
      if (active2) item.setAttribute("aria-current", "location");
      item.append(el2("span", "tf-time-toc__marker", active2 ? "\u25CF" : "\u25CB"), el2("span", "tf-time-toc__label", box.label));
      if (active2) item.append(el2("span", "tf-time-toc__current", "\u5F53\u524D"));
      item.addEventListener("click", () => this.focusTimeBoxFromToc(box.id, metrics[index]?.card));
      list.append(item);
    }
  }
  focusTimeBoxFromToc(boxId, card) {
    if (!card) return;
    this.pendingCurrentTimeFocus = false;
    this.pendingExplicitTimeAnchor = boxId;
    if (this.explicitTimeAnchorTimer) clearTimeout(this.explicitTimeAnchorTimer);
    this.scrollToTimeBox(card, "smooth");
    this.explicitTimeAnchorTimer = setTimeout(() => this.clearPendingExplicitTimeAnchor(boxId), 900);
  }
  clearPendingExplicitTimeAnchor(boxId) {
    if (this.pendingExplicitTimeAnchor === boxId) this.pendingExplicitTimeAnchor = null;
    if (this.explicitTimeAnchorTimer) clearTimeout(this.explicitTimeAnchorTimer);
    this.explicitTimeAnchorTimer = null;
  }
  scrollToTimeBox(card, behavior = "smooth") {
    const root = this.contentEl.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    const top = rect.top - root.top + this.contentEl.scrollTop - this.timeTocOcclusionHeight() - 12;
    this.contentEl.scrollTo({ top: Math.max(0, top), behavior });
  }
  focusCurrentTimePeriod(framework) {
    if (!framework || this.environment.mode !== "time") return false;
    const timeContext = { ...framework, timezone: this.renderTimezone || framework.timezone || "Asia/Shanghai" };
    const targetBox = canonicalTimeBox(this.environment.scale, dateInTimezone(/* @__PURE__ */ new Date(), timeContext.timezone), timeContext);
    const resolution = resolveCurrentTimeFocus({
      armed: this.pendingCurrentTimeFocus,
      boxes: this.timeToc?.boxes,
      targetBoxId: targetBox.id,
      hasManualPath: this.environment.timePath.length > 0,
      hasExplicitAnchor: Boolean(this.pendingExplicitTimeAnchor)
    });
    if (!resolution.consumed) return false;
    this.pendingCurrentTimeFocus = false;
    if (resolution.index < 0) return false;
    const target = this.timeToc?.grid?.querySelector(`:scope > .tf-timebox[data-timebox-index="${resolution.index}"]`);
    if (!target) return false;
    this.scrollToTimeBox(target, "auto");
    this.updateTimeToc(true);
    return true;
  }
  focusedOutcomeIds(projection) {
    const rootId = this.environment.outcomePath.at(-1);
    if (!rootId || !projection.outcomesById[rootId]) return null;
    const ids = /* @__PURE__ */ new Set([rootId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const outcome of activeValues2(projection.outcomesById)) {
        if (outcome.outlineParentId && ids.has(outcome.outlineParentId) && !ids.has(outcome.id)) {
          ids.add(outcome.id);
          changed = true;
        }
      }
    }
    return ids;
  }
  outcomeIntersectsTimeBox(projection, outcomeId, box) {
    const ids = /* @__PURE__ */ new Set([outcomeId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const outcome of activeValues2(projection.outcomesById)) {
        if (outcome.outlineParentId && ids.has(outcome.outlineParentId) && !ids.has(outcome.id)) {
          ids.add(outcome.id);
          changed = true;
        }
      }
    }
    return activeValues2(projection.placementsById).some((placement) => ids.has(placement.outcomeId) && placementOverlapsBox(placement, box));
  }
  renderDiagnostics(framework, projection, diagnostics) {
    const bar = el2("div", "tf-diagnostics");
    const overdue = diagnostics.filter((item) => item.type === "past_due").length;
    const unscheduled = diagnostics.filter((item) => item.type === "outcome_unscheduled").length;
    const missing = diagnostics.filter((item) => item.type === "membership_without_outcome").length;
    bar.append(el2("span", "tf-diagnostics__title", "\u5F85\u8C03\u6574"));
    if (overdue) bar.append(el2("span", "tf-diagnostic-chip is-overdue", `\u8FC7\u53BB\u672A\u5B8C\u6210 ${overdue}`));
    if (unscheduled) bar.append(el2("span", "tf-diagnostic-chip", `\u672A\u5B89\u6392 ${unscheduled}`));
    if (missing) bar.append(el2("span", "tf-diagnostic-chip", `\u5C1A\u65E0\u6210\u679C ${missing}`));
    return bar;
  }
  renderTimeBox(framework, projection, box, allowedOutcomeIds = null, relationsByOutcomeId = {}) {
    const card = el2("article", "tf-timebox");
    card.dataset.anchorKey = box.id;
    const header = el2("header", "tf-timebox__header");
    const zoomable = box.scale !== "week";
    const heading = button(box.label, zoomable ? "maximize-2" : "calendar-days", () => {
      if (!zoomable) return;
      this.pendingCurrentTimeFocus = false;
      this.environment.timePath.push(box);
      this.environment.scale = nextFinerScale(box.scale);
      this.render();
    }, "tf-timebox__zoom");
    header.append(heading, el2("span", "tf-timebox__dates", dateRange(box.visibleStartDate, box.visibleEndDateExclusive)));
    const actions = el2("div", "tf-timebox__actions");
    actions.append(iconButton("\u5728\u672C\u9636\u6BB5\u65B0\u5EFA\u6210\u679C", "plus", () => this.plugin.openOutcomeModal(framework.id, { box })));
    actions.append(iconButton("\u628A\u5DF2\u6709\u6210\u679C\u5B89\u6392\u5230\u672C\u9636\u6BB5", "calendar-plus", () => this.plugin.openPlacementModal(framework.id, { box })));
    actions.append(iconButton("\u58F0\u660E\u672C\u9636\u6BB5\u65E0\u90E8\u7F72", "circle-slash-2", () => this.plugin.openCoverageModal(framework.id, box)));
    header.append(actions);
    card.append(header);
    const selection = buildTimeBoxPlacementSelection(projection, framework.id, box, { allowedOutcomeIds });
    const placements = selection.placements;
    const body = el2("div", "tf-timebox__body");
    if (!placements.length) body.append(el2("div", "tf-timebox__empty", "\u5C1A\u672A\u90E8\u7F72\u9636\u6BB5\u6210\u679C"));
    body.append(this.renderGlobalTimeStructure(projection, placements, box, relationsByOutcomeId));
    const coverages = activeValues2(projection.coverageById).filter((coverage) => coverage.frameworkId === framework.id && coverage.timeBoxRef?.id === box.id);
    for (const coverage of coverages) {
      const membership = projection.membershipsById[coverage.membershipId];
      const row = el2("div", "tf-coverage");
      row.append(el2("span", "", `${membership?.lastKnownLabel || "\u672A\u77E5\u65B9\u5411"} \xB7 \u672C\u9636\u6BB5\u65E0\u90E8\u7F72 \xB7 ${coverage.reason}`));
      row.append(iconButton("\u64A4\u9500\u65E0\u90E8\u7F72\u51B3\u5B9A", "rotate-ccw", () => this.plugin.openRevokeCoverageModal(coverage)));
      body.append(row);
    }
    card.append(body);
    return card;
  }
  outcomePathLabel(projection, outcomeId) {
    const labels = [];
    const guard = /* @__PURE__ */ new Set();
    let cursor = projection.outcomesById[outcomeId];
    while (cursor && !guard.has(cursor.id) && labels.length < 32) {
      guard.add(cursor.id);
      labels.unshift(cursor.title);
      cursor = cursor.outlineParentId ? projection.outcomesById[cursor.outlineParentId] : null;
    }
    if (cursor) labels.unshift("\u5C42\u7EA7\u5F02\u5E38");
    return labels.join(" \u203A ");
  }
  renderGlobalTimeStructure(projection, placements, box, relationsByOutcomeId) {
    const structure = el2("div", "tf-time-framework-structure");
    const outerGroups = buildTimeFrameworkItemGroups(projection, placements);
    for (const outer of outerGroups) {
      const itemSection = el2("section", `tf-time-framework-item-group ${outer.item ? "" : "is-unassigned"}`.trim());
      itemSection.dataset.frameworkItemId = outer.item?.id || "unassigned";
      const itemHeader = el2("header", "tf-time-framework-item-group__header");
      itemHeader.append(el2("span", "tf-framework-item-badge", outer.item ? "\u6846\u67B6\u6761\u76EE" : "\u672A\u5F52\u5C5E"));
      itemHeader.append(el2("h3", "tf-time-framework-item-group__title", outer.item?.title || "\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411"));
      const membershipIds = new Set(outer.memberships.map((group) => group.membershipId));
      const outcomeCount = outer.placements.length;
      itemHeader.append(el2("span", "tf-time-framework-item-group__count", `${membershipIds.size} \u4E2A\u65B9\u5411 \xB7 ${outcomeCount} \u4E2A\u6210\u679C`));
      itemSection.append(itemHeader);
      const membershipBody = el2("div", "tf-time-framework-item-group__memberships");
      for (const group of outer.memberships) membershipBody.append(this.renderTimeMembershipGroup(projection, group, box, relationsByOutcomeId));
      itemSection.append(membershipBody);
      structure.append(itemSection);
    }
    return structure;
  }
  renderTimeMembershipGroup(projection, group, box, relationsByOutcomeId) {
    const section = el2("section", "tf-time-membership-group");
    section.dataset.membershipId = group.membershipId;
    section.dataset.membershipDomain = group.domain;
    section.setAttribute("aria-label", `\u4E0A\u5C42\u7EA7\u65B9\u5411\uFF1A${group.label}`);
    const header = el2("header", "tf-time-membership-group__header");
    header.append(el2("span", "tf-source-badge is-direction", "\u4E0A\u5C42\u7EA7\u65B9\u5411"));
    header.append(el2("h3", "tf-time-membership-group__title", group.label));
    header.append(el2("span", "tf-time-membership-group__count", `${group.placements.length} \u4E2A\u6210\u679C`));
    const body = el2("div", "tf-time-membership-group__outcomes");
    const membership = projection.membershipsById[group.membershipId];
    const treeInstanceKey = timeTreeInstanceIdentity(membership?.frameworkId || "missing", box.id, group.membershipId);
    const tree = membership?.id === group.membershipId ? this.renderMembershipOutcomeTree(projection, membership, null, {
      selectedOutcomeIds: group.placements.map((placement) => placement.outcomeId),
      placementByOutcomeId: Object.fromEntries(group.placements.map((placement) => [placement.outcomeId, placement])),
      collapsedKeys: this.timeTreeCollapsedKeys,
      collapseKeyForOutcome: (outcomeId) => timeTreeBranchIdentity(treeInstanceKey, outcomeId),
      treeInstanceKey,
      rootLabel: "\u672C\u9636\u6BB5\u6210\u679C",
      ariaLabel: `${group.label}\u5728${box.label}\u7684\u6210\u679C\u6811`,
      viewportClass: "is-time-tree",
      relationsByOutcomeId
    }) : null;
    if (tree) body.append(tree);
    else body.append(el2("div", "tf-inline-empty", "\u672C\u9636\u6BB5\u6CA1\u6709\u53EF\u9A8C\u8BC1\u7684\u6210\u679C\u6811"));
    section.append(header, body);
    return section;
  }
  renderTimeOutcomeForest(projection, placements, box, relationsByOutcomeId, membershipId = null) {
    const forest = el2("div", "tf-time-outcome-forest");
    const localForest = buildLocalOutcomeForest(projection, placements, membershipId);
    const placementByOutcome = new Map(Object.entries(localForest.placementByOutcomeId));
    const visibleIds = new Set(localForest.visibleOutcomeIds);
    const childrenByParent = new Map(Object.entries(localForest.childrenByParentId).map(([parentId, childIds]) => [parentId === "__root__" ? null : parentId, childIds.map((id) => projection.outcomesById[id])]));
    const visited = /* @__PURE__ */ new Set();
    const markDescendantsVisited = (outcomeId) => {
      const pending = [...childrenByParent.get(outcomeId) || []];
      const guard = /* @__PURE__ */ new Set();
      while (pending.length) {
        const child = pending.pop();
        if (!child || guard.has(child.id)) continue;
        guard.add(child.id);
        visited.add(child.id);
        pending.push(...childrenByParent.get(child.id) || []);
      }
    };
    const descendantCount = (outcomeId) => {
      const pending = [...childrenByParent.get(outcomeId) || []];
      const guard = /* @__PURE__ */ new Set();
      while (pending.length) {
        const child = pending.pop();
        if (!child || guard.has(child.id)) continue;
        guard.add(child.id);
        pending.push(...childrenByParent.get(child.id) || []);
      }
      return guard.size;
    };
    const renderNode = (outcome, depth, inheritedBudget = null) => {
      if (!outcome || visited.has(outcome.id)) return null;
      visited.add(outcome.id);
      const placement = placementByOutcome.get(outcome.id);
      const children = childrenByParent.get(outcome.id) || [];
      const explicitDepth = this.plugin.outcomeExpansionDepth(outcome.frameworkId, outcome.id);
      const expansionDepth = explicitDepth ?? inheritedBudget ?? 1;
      const collapsed = children.length > 0 && expansionDepth === 0;
      const node = el2("section", `tf-time-outcome-node ${depth === 0 ? "is-root" : "is-descendant"} ${children.length ? "has-children" : "is-leaf"} ${collapsed ? "is-collapsed" : ""}`);
      node.dataset.depth = String(depth);
      if (outcome.outlineParentId && (!visibleIds.has(outcome.outlineParentId) || membershipId && projection.outcomesById[outcome.outlineParentId]?.membershipId !== membershipId)) {
        const path5 = el2("div", "tf-time-outcome-path");
        path5.append(el2("span", "", this.outcomePathLabel(projection, outcome.id)));
        if (membershipId && projection.outcomesById[outcome.outlineParentId]?.membershipId !== membershipId) {
          path5.append(button("\u7236\u6210\u679C\u4F4D\u4E8E\u5176\u4ED6\u65B9\u5411", "external-link", () => this.openOutcome(outcome.outlineParentId, projection), "is-link tf-cross-membership-parent"));
        }
        node.append(path5);
      }
      node.append(this.renderOutcomeCard(projection, outcome, placement, placementMatchesBoxDirectly(placement, box) ? "direct" : "spanning", children.length ? {
        anchorKey: `${box.id}|${membershipId || outcome.membershipId}|${outcome.id}`,
        expansionDepth,
        onDecrease: () => this.setOutcomeExpansionDepth(outcome, Math.max(0, expansionDepth - 1)),
        onIncrease: () => this.setOutcomeExpansionDepth(outcome, Math.min(MAX_OUTCOME_EXPANSION_DEPTH, expansionDepth + 1))
      } : { anchorKey: `${box.id}|${membershipId || outcome.membershipId}|${outcome.id}` }));
      if (children.length) {
        if (expansionDepth <= 0) {
          const hiddenCount = descendantCount(outcome.id);
          const collapsedNotice = el2("button", "tf-outcome-collapsed-notice");
          collapsedNotice.type = "button";
          collapsedNotice.setAttribute("aria-label", `\u201C${outcome.title}\u201D\u5DF2\u6536\u62E2\uFF0C\u9690\u85CF ${hiddenCount} \u4E2A\u540E\u4EE3\uFF0C\u70B9\u51FB\u5C55\u5F00\u4E00\u5C42`);
          (0, import_obsidian2.setIcon)(collapsedNotice, "plus");
          collapsedNotice.append(el2("span", "", `\u5DF2\u6536\u62E2 \xB7 \u9690\u85CF ${hiddenCount} \u4E2A\u540E\u4EE3`));
          collapsedNotice.addEventListener("click", () => this.setOutcomeExpansionDepth(outcome, 1));
          node.append(collapsedNotice);
          markDescendantsVisited(outcome.id);
        } else {
          const childWrap = el2("div", "tf-time-outcome-children");
          if (depth >= 32) {
            const limit = el2("div", "tf-time-outcome-depth-limit");
            limit.append(el2("strong", "", "\u5C42\u7EA7\u8D85\u8FC7 32 \u5C42\uFF0C\u5DF2\u505C\u6B62\u5C55\u5F00"));
            limit.append(el2("span", "", "\u4EE5\u4E0B\u5B50\u6210\u679C\u4ECD\u5B8C\u6574\u4FDD\u7559\uFF0C\u8BF7\u70B9\u51FB\u7EE7\u7EED\u67E5\u770B\uFF1A"));
            for (const child of children) {
              limit.append(button(child.title, "arrow-right", () => this.openOutcome(child.id, projection), "is-link"));
              visited.add(child.id);
              markDescendantsVisited(child.id);
            }
            childWrap.append(limit);
          } else {
            for (const child of children) {
              const childNode = renderNode(child, depth + 1, expansionDepth - 1);
              if (childNode) childWrap.append(childNode);
            }
          }
          node.append(childWrap);
        }
      }
      return node;
    };
    for (const root of childrenByParent.get(null) || []) {
      const node = renderNode(root, 0);
      if (node) forest.append(node);
    }
    for (const outcomeId of visibleIds) {
      if (visited.has(outcomeId)) continue;
      const node = renderNode(projection.outcomesById[outcomeId], 0);
      if (node) forest.append(node);
    }
    return forest;
  }
  async setOutcomeExpansionDepth(outcome, depth) {
    await this.plugin.setOutcomeExpansionDepth(outcome.frameworkId, outcome.id, depth);
    await this.renderPreservingView();
  }
  renderCardMilestone(projection, location) {
    const milestone = location?.milestoneId ? projection.frameworkMilestonesById?.[location.milestoneId] : null;
    if (milestone?.status !== "active") return null;
    const block = el2("div", "tf-card-milestone");
    block.dataset.milestoneId = milestone.id;
    block.append(el2("span", "tf-card-milestone__badge", "\u91CC\u7A0B\u7891"), el2("strong", "tf-card-milestone__text", frameworkMilestoneSentence(milestone)));
    return block;
  }
  renderOutcomeCard(projection, outcome, placement = null, placementMode = "", options2 = {}) {
    const completion = projection.completionByOutcomeId[outcome.id];
    const effective = projection.outcomeEffectivenessByOutcomeId?.[outcome.id]?.effective === true;
    const painted = false;
    const overdue = placement && compareDate(placement.endDateExclusive, addDays(localDate(), 1)) <= 0 && !painted;
    const membership = projection.membershipsById[outcome.membershipId];
    const card = el2("article", `tf-outcome-card ${painted ? "is-painted" : ""} ${effective ? "is-effective" : ""} ${overdue ? "is-overdue" : ""} ${placementMode === "spanning" ? "is-spanning" : ""}`.trim());
    card.dataset.anchorKey = options2.anchorKey || outcome.id;
    card.dataset.outcomeId = outcome.id;
    const main = el2("button", "tf-outcome-card__main");
    main.type = "button";
    main.addEventListener("click", () => this.openOutcome(outcome.id, projection));
    const titleLine = el2("div", "tf-outcome-card__title-line");
    titleLine.append(el2("strong", "tf-outcome-card__title", outcome.title));
    if (effective) titleLine.append(el2("span", "tf-effect-badge", "\u6B63\u5728\u751F\u6548"));
    if (outcome.outlineParentId && projection.outcomesById[outcome.outlineParentId]?.status !== "active") titleLine.append(el2("span", "tf-kind-badge is-warning", "\u4E0A\u7EA7\u5DF2\u505C\u7528"));
    main.append(titleLine);
    const location = effectiveOutcomeFrameworkLocation(projection, outcome.id);
    const milestoneBlock = this.renderCardMilestone(projection, location);
    if (milestoneBlock) main.append(milestoneBlock);
    if (placement) main.append(el2("div", "tf-outcome-card__date", dateRange(placement.startDate, placement.endDateExclusive)));
    if (overdue) main.append(el2("div", "tf-overdue-label", "\u65F6\u95F4\u5DF2\u5230\uFF0C\u5C1A\u672A\u79FB\u9664"));
    card.append(main);
    const actions = el2("div", "tf-outcome-card__actions");
    if (Number.isInteger(options2.expansionDepth)) {
      const decrease = iconButton(`\u5C06\u201C${outcome.title}\u201D\u5C55\u5F00\u6DF1\u5EA6\u51CF\u81F3 ${Math.max(0, options2.expansionDepth - 1)} \u5C42`, "minus", options2.onDecrease);
      decrease.disabled = options2.expansionDepth <= 0;
      const depth = el2("span", "tf-expansion-depth", `${options2.expansionDepth}/${MAX_OUTCOME_EXPANSION_DEPTH}`);
      depth.setAttribute("aria-label", `\u5F53\u524D\u5C55\u5F00 ${options2.expansionDepth} \u5C42\uFF0C\u6700\u591A ${MAX_OUTCOME_EXPANSION_DEPTH} \u5C42`);
      const increase = iconButton(`\u5C06\u201C${outcome.title}\u201D\u5C55\u5F00\u6DF1\u5EA6\u589E\u81F3 ${Math.min(MAX_OUTCOME_EXPANSION_DEPTH, options2.expansionDepth + 1)} \u5C42`, "plus", options2.onIncrease);
      increase.disabled = options2.expansionDepth >= MAX_OUTCOME_EXPANSION_DEPTH;
      actions.append(decrease, depth, increase);
    }
    actions.append(iconButton(effective ? "\u9000\u51FA\u6B63\u5728\u751F\u6548" : "\u6807\u8BB0\u4E3A\u6B63\u5728\u751F\u6548", effective ? "circle-check-big" : "activity", () => this.plugin.toggleOutcomeEffectiveness(outcome, !effective, this.renderRevision)));
    actions.append(iconButton("\u5B8C\u6210\u5E76\u79FB\u9664", "check", () => this.plugin.confirmCompleteOutcome(outcome, this.renderRevision)));
    actions.append(iconButton("\u8C03\u6574\u65F6\u95F4\u5B89\u6392", "calendar-clock", () => this.plugin.openPlacementModal(outcome.frameworkId, { outcomeId: outcome.id })));
    card.append(actions);
    const mounts = this.renderOutcomeKeywords(outcome, true);
    if (mounts) card.append(mounts);
    return card;
  }
  renderOutcomeKeywords(outcome, compact = false) {
    const bridge = this.plugin.keywordBridge;
    const mounts = bridge?.mounts(outcome.id) || [];
    if (compact && !mounts.length) return null;
    const area = el2("section", "tf-outcome-keywords");
    if (!compact) {
      const heading = el2("div", "tf-keyword-heading");
      heading.append(el2("strong", "", "\u6302\u8F7D\u5173\u952E\u8BCD"), button("\u5F00\u542F EVA Meta \u6302\u8F7D", "link", () => this.plugin.startKeywordMount(outcome)));
      const eva = window.evaCrossViewRelations;
      const meta = eva?.getMetaCaptureState?.();
      if (meta?.active && meta.sourceNodeKey === bridge?.nodeKey(outcome.id)) heading.append(button("\u7ED3\u675F\u6302\u8F7D", "x", () => eva.stopMetaCapture?.("temporal-user")));
      area.append(heading);
      if (!mounts.length) area.append(el2("span", "tf-inline-empty", "\u5C1A\u672A\u6302\u8F7D\u5173\u952E\u8BCD"));
    }
    for (const mount of mounts) {
      const row = el2("div", "tf-keyword-mount");
      row.append(el2("span", "tf-keyword-label", mount.label));
      if (!mount.isKeyword) row.append(el2("span", "is-warning", "\u6302\u8F7D\u76EE\u6807\u4E0D\u662F Keyword Index"));
      if (mount.unavailable) row.append(el2("span", "is-warning", "\u6765\u6E90\u6682\u4E0D\u53EF\u7528"));
      row.append(button(mount.isKeyword ? "Keyword Index" : "\u6253\u5F00\u6765\u6E90", "external-link", () => this.plugin.openMountedKeyword(mount)));
      if (mount.isKeyword) row.append(button("Note", "file-text", () => this.plugin.openMountedNotes(mount, this.leaf)));
      if (!compact || !mount.isKeyword) row.append(iconButton("\u89E3\u9664\u6302\u8F7D", "unlink", () => {
        new ConfirmationModal(this.plugin, "\u89E3\u9664\u5173\u952E\u8BCD\u6302\u8F7D", "\u4EC5\u89E3\u9664\u6B64\u6302\u8F7D\uFF0C\u5173\u952E\u8BCD\u4E0E\u7B14\u8BB0\u4F1A\u4FDD\u7559\u3002", async () => {
          const eva = window.evaCrossViewRelations;
          if (!eva?.deleteRelation) throw new Error("EVA \u5C1A\u672A\u5C31\u7EEA");
          await eva.deleteRelation(mount.relationId);
        }).open();
      }));
      area.append(row);
    }
    return area;
  }
  openOutcome(outcomeId, projection) {
    this.outcomeOverviewReturnQueue.clear();
    this.clearOutcomeOverviewReturnHighlight();
    this.clearPendingOutcomeHighlight();
    const path5 = [];
    let cursor = projection.outcomesById[outcomeId];
    const guard = /* @__PURE__ */ new Set();
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      path5.unshift(cursor.id);
      cursor = cursor.outlineParentId ? projection.outcomesById[cursor.outlineParentId] : null;
    }
    this.environment.outcomePath = path5;
    this.environment.mode = "outcome";
    this.render();
  }
  renderOutcomeView(framework, projection) {
    const section = el2("main", "tf-main tf-outcome-view");
    const timeFocus = this.environment.timePath.at(-1) || null;
    if (timeFocus) section.append(el2("div", "tf-time-focus", `\u65F6\u95F4\u7126\u70B9 \xB7 ${timeFocus.label} \xB7 ${dateRange(timeFocus.startDate, timeFocus.endDateExclusive)}`));
    const currentId = this.environment.outcomePath.at(-1);
    if (!currentId || !projection.outcomesById[currentId]) {
      const memberships = activeValues2(projection.membershipsById).filter((item) => item.frameworkId === framework.id);
      const membershipProjectionIndex = new Map(memberships.map((membership, index) => [membership.id, index]));
      const milestoneOrderIndex = buildMembershipMilestoneOrderIndex(projection);
      const compareMemberships = (left, right) => compareMembershipsByMilestoneOrder(milestoneOrderIndex, left.id, right.id, () => (membershipProjectionIndex.get(left.id) ?? Number.MAX_SAFE_INTEGER) - (membershipProjectionIndex.get(right.id) ?? Number.MAX_SAFE_INTEGER) || left.lastKnownLabel.localeCompare(right.lastKnownLabel, "zh-CN") || left.id.localeCompare(right.id));
      const itemToolbar = el2("div", "tf-framework-item-toolbar");
      itemToolbar.append(el2("div", "tf-range-title", "\u6846\u67B6\u6761\u76EE\u4E0E\u4E0A\u5C42\u7EA7\u65B9\u5411"), button("\u65B0\u5EFA\u6846\u67B6\u6761\u76EE", "plus", () => this.plugin.openFrameworkItemModal(framework.id), "is-primary"));
      itemToolbar.append(button("\u5DF2\u79FB\u51FA\u65B9\u5411", "archive-restore", () => this.plugin.openExitedDirections(framework.id), "is-quiet"));
      section.append(itemToolbar);
      const layout = el2("div", "tf-outcome-layout");
      const content = el2("div", "tf-outcome-framework-list");
      const tocEntries = [];
      const addTocGroup = (target, id, label, groupMemberships) => {
        target.setAttribute("data-outcome-toc-index", String(tocEntries.length));
        tocEntries.push({ id, label, membershipCount: groupMemberships.length, target, kind: "framework" });
        const cards = new Map([...target.querySelectorAll(".tf-membership-card[data-membership-id]")].map((card) => [card.dataset.membershipId, card]));
        for (const membership of groupMemberships) {
          const card = cards.get(membership.id);
          if (!card) continue;
          card.dataset.outcomeTocIndex = String(tocEntries.length);
          tocEntries.push({
            id: membership.id,
            label: membership.lastKnownLabel || membership.id,
            target: card,
            kind: "membership",
            domain: "direction"
          });
        }
      };
      const items = activeValues2(projection.frameworkItemsById).filter((item) => item.frameworkId === framework.id);
      for (const item of items) {
        const itemMemberships = memberships.filter((membership) => membership.frameworkItemId === item.id).sort(compareMemberships);
        const itemSection = this.renderFrameworkItemSection(framework, projection, item, itemMemberships, timeFocus);
        itemSection.dataset.outcomeTocIndex = String(tocEntries.length);
        itemSection.dataset.anchorKey = `framework-item:${item.id}`;
        content.append(itemSection);
        addTocGroup(itemSection, item.id, item.title, itemMemberships);
      }
      const unassigned = memberships.filter((membership) => !membership.frameworkItemId).sort(compareMemberships);
      if (unassigned.length || !items.length) {
        const unassignedSection = this.renderFrameworkItemSection(framework, projection, null, unassigned, timeFocus);
        unassignedSection.dataset.outcomeTocIndex = String(tocEntries.length);
        unassignedSection.dataset.anchorKey = "framework-item:unassigned";
        content.append(unassignedSection);
        addTocGroup(unassignedSection, "unassigned", "\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411", unassigned);
      }
      if (!memberships.length) {
        const empty = el2("section", "tf-inline-empty");
        empty.append(el2("p", "", "\u5F53\u524D\u6846\u67B6\u5C1A\u65E0\u4E0A\u5C42\u7EA7\u65B9\u5411\u3002"));
        empty.append(button("\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411", "import", () => this.plugin.openDirectionModal(framework.id), "is-primary"));
        content.append(empty);
      }
      const toc = el2("nav", "tf-outcome-toc");
      toc.setAttribute("aria-label", "\u6210\u679C\u603B\u89C8\u6846\u67B6\u6761\u76EE\u5BFC\u822A");
      toc.append(el2("div", "tf-outcome-toc__eyebrow", "\u6846\u67B6\u6761\u76EE \xB7 \u4E0A\u5C42\u7EA7\u65B9\u5411"), el2("div", "tf-outcome-toc__items"));
      layout.append(content, toc);
      section.append(layout);
      this.outcomeToc = { entries: tocEntries, toc, content, currentIndex: -1, metrics: null, scrollHandler: null, resizeObserver: null, rafId: null };
      return section;
    }
    const outcome = projection.outcomesById[currentId];
    section.append(this.renderOutcomeDetail(framework, projection, outcome));
    return section;
  }
  renderEffectView(framework, projection) {
    const section = el2("main", "tf-main tf-effect-view");
    const model = buildEffectiveOutcomeGroups(projection, framework.id);
    const toolbar = el2("div", "tf-view-toolbar tf-effect-toolbar");
    const identity = el2("div");
    identity.append(el2("div", "tf-range-title", "\u6B63\u5728\u751F\u6548\u7684\u6210\u679C"));
    identity.append(el2("div", "tf-effect-toolbar__summary", `${model.effectiveOutcomeIds.length} \u4E2A\u7531\u4F60\u624B\u52A8\u786E\u8BA4\u7684\u7A81\u7834\u70B9`));
    toolbar.append(identity);
    section.append(toolbar);
    if (!model.groups.length) {
      const empty = el2("section", "tf-effect-empty");
      empty.append(el2("h3", "", "\u8FD8\u6CA1\u6709\u6B63\u5728\u751F\u6548\u7684\u6210\u679C"));
      empty.append(el2("p", "", "\u5728\u6210\u679C\u5361\u6216\u6210\u679C\u8BE6\u60C5\u4E2D\u70B9\u9009\u201C\u8FDB\u5165\u6B63\u5728\u751F\u6548\u201D\uFF0C\u8FD9\u91CC\u5C31\u4F1A\u6309\u5B83\u5F53\u524D\u6240\u5C5E\u7684\u6846\u67B6\u4E0E\u6210\u679C\u5206\u652F\u6C47\u96C6\u3002"));
      section.append(empty);
      return section;
    }
    const list = el2("div", "tf-effect-framework-list");
    for (const group of model.groups) list.append(this.renderEffectFrameworkGroup(projection, group));
    section.append(list);
    if (model.diagnostics.length) console.warn("[TemporalFramework][effect-view.ancestor-diagnostics]", model.diagnostics);
    return section;
  }
  renderEffectFrameworkGroup(projection, group) {
    const panel = el2("section", `tf-effect-framework ${group.item ? "" : "is-unassigned"}`.trim());
    const header = el2("header", "tf-effect-framework__header");
    header.append(el2("span", "tf-framework-item-badge", group.item ? "\u6846\u67B6\u6761\u76EE" : "\u672A\u5F52\u5C5E"));
    header.append(el2("h2", "tf-effect-framework__title", group.label));
    panel.append(header);
    const memberships = el2("div", "tf-effect-memberships");
    for (const membershipGroup of group.memberships) memberships.append(this.renderEffectMembershipBranch(projection, membershipGroup));
    panel.append(memberships);
    return panel;
  }
  renderEffectMembershipBranch(projection, group) {
    const section = el2("section", "tf-effect-membership");
    const membership = group.membership;
    const header = el2("header", "tf-effect-membership__header");
    header.append(el2("span", `tf-source-badge is-${"direction"}`, "\u4E0A\u5C42\u7EA7\u65B9\u5411"));
    header.append(el2("strong", "", membership?.lastKnownLabel || "\u672A\u77E5\u65B9\u5411"));
    section.append(header);
    const forest = el2("div", "tf-effect-forest");
    const renderNode = (outcomeId, depth = 0) => {
      const node = group.nodesById[outcomeId];
      if (!node) return null;
      const wrap = el2("div", `tf-effect-node ${node.effectiveTarget ? "is-effective-target" : "is-context"} ${node.archivedContext ? "is-archived-context" : ""}`.trim());
      wrap.style.setProperty("--tf-effect-depth", String(Math.min(depth, 16)));
      const externalParent = group.externalParentsByOutcomeId?.[outcomeId] || null;
      if (externalParent) {
        const reference = el2("div", "tf-effect-external-parent");
        if (externalParent.crossMembershipBoundary) {
          reference.append(el2("span", "tf-effect-boundary", `\u4E0A\u7EA7\u4F4D\u4E8E\u5176\u4ED6\u65B9\u5411 \xB7 ${externalParent.membership?.lastKnownLabel || externalParent.outcome.membershipId}`));
        }
        if (externalParent.crossFrameworkItemBoundary) {
          reference.append(el2("span", "tf-effect-boundary", `\u4E0A\u7EA7\u4F4D\u4E8E\u5176\u4ED6\u6846\u67B6\u6761\u76EE \xB7 ${externalParent.item?.title || "\u672A\u5F52\u5C5E"}`));
        }
        const parentButton = button(externalParent.outcome.title, "git-branch", () => {
          if (externalParent.outcome.status === "active") this.openOutcome(externalParent.outcome.id, projection);
        }, "tf-effect-external-parent__target");
        if (externalParent.outcome.status !== "active") parentButton.disabled = true;
        reference.append(parentButton);
        wrap.append(reference);
      }
      const line = el2("div", "tf-effect-node__line");
      const target = button(node.outcome.title, node.effectiveTarget ? "activity" : "git-branch", () => {
        if (node.outcome.status === "active") this.openOutcome(node.outcome.id, projection);
      }, "tf-effect-node__target");
      if (node.outcome.status !== "active") target.disabled = true;
      line.append(target);
      if (node.effectiveTarget) line.append(el2("span", "tf-effect-badge", "\u6B63\u5728\u751F\u6548"));
      if (node.archivedContext) line.append(el2("span", "tf-kind-badge is-warning", "\u5386\u53F2\u4E0A\u7EA7"));
      const milestone = el2("span", `tf-effect-node__milestone ${node.directMilestone ? "" : "is-unbound"}`.trim());
      if (node.directMilestone) {
        milestone.append(el2("span", "tf-effect-node__milestone-badge", "\u76F4\u63A5\u91CC\u7A0B\u7891"));
        milestone.append(el2("span", "tf-effect-node__milestone-sentence", frameworkMilestoneSentence(node.directMilestone)));
      } else if (node.effectiveTarget) {
        milestone.append(el2("span", "tf-effect-node__milestone-badge is-unbound", "\u672A\u5173\u8054\u76F4\u63A5\u91CC\u7A0B\u7891"));
      }
      if (milestone.childElementCount) line.append(milestone);
      wrap.append(line);
      const children = el2("div", "tf-effect-node__children");
      for (const childId of group.childrenByParentId[outcomeId] || []) {
        const child = renderNode(childId, depth + 1);
        if (child) children.append(child);
      }
      if (children.childElementCount) wrap.append(children);
      return wrap;
    };
    for (const rootId of group.childrenByParentId.__root__ || []) {
      const root = renderNode(rootId);
      if (root) forest.append(root);
    }
    section.append(forest);
    return section;
  }
  renderMembershipCard(framework, projection, membership, timeFocus = null) {
    const card = el2("article", "tf-membership-card");
    card.draggable = true;
    card.addEventListener("dragstart", (event2) => {
      event2.dataTransfer?.setData("application/x-temporal-membership", membership.id);
      if (event2.dataTransfer) event2.dataTransfer.effectAllowed = "move";
      card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("is-dragging"));
    card.dataset.anchorKey = membership.id;
    card.dataset.membershipId = membership.id;
    const header = el2("header", "tf-membership-card__header");
    header.append(el2("span", `tf-source-badge is-${"direction"}`, "\u4E0A\u5C42\u7EA7\u65B9\u5411"));
    header.append(el2("h3", "tf-membership-card__title", membership.lastKnownLabel));
    const headerActions = el2("div", "tf-membership-card__actions");
    headerActions.append(iconButton("\u7F16\u8F91\u4E0A\u5C42\u7EA7\u65B9\u5411", "pencil", () => this.plugin.openDirectionModal(framework.id, membership)));
    headerActions.append(iconButton("\u8C03\u6574\u6846\u67B6\u6761\u76EE\u5F52\u5C5E", "folder-input", () => this.plugin.openMembershipAssignmentModal(framework.id, membership.id)));
    if (membership.frameworkItemId) headerActions.append(iconButton("\u5173\u8054\u6846\u67B6\u91CC\u7A0B\u7891", "flag", () => this.plugin.openMilestoneBindingModal(framework.id, "membership", membership.id)));
    const exitBlockers = membershipExitBlockers(projection, membership.id);
    const remove = iconButton("\u79FB\u51FA\u65F6\u95F4\u6846\u67B6", "trash-2", () => this.plugin.openMembershipExitModal(framework.id, membership.id));
    if (exitBlockers.length) remove.title = `\u79FB\u51FA\u65F6\u95F4\u6846\u67B6\uFF1A${exitBlockers.map((blocker) => blocker.message).join("\uFF1B")}`;
    headerActions.append(remove);
    headerActions.append(iconButton("\u65B0\u589E\u9996\u5C42\u9636\u6BB5\u6210\u679C", "plus", () => this.plugin.openOutcomeModal(framework.id, { membershipId: membership.id })));
    header.append(headerActions);
    card.append(header);
    const location = effectiveMembershipFrameworkLocation(projection, membership.id);
    const milestoneBlock = this.renderCardMilestone(projection, location);
    if (milestoneBlock) card.append(milestoneBlock);
    if (membership.description) card.append(el2("p", "tf-direction-description", membership.description));
    const tree = this.renderMembershipOutcomeTree(projection, membership, timeFocus);
    if (tree) card.append(tree);
    else card.append(el2("div", "tf-membership-card__empty", timeFocus ? "\u5F53\u524D\u65F6\u95F4\u7126\u70B9\u4E0B\u6CA1\u6709\u90E8\u7F72\u6210\u679C" : "\u5C1A\u672A\u5F62\u6210\u9636\u6BB5\u6210\u679C\u7ED3\u6784"));
    return card;
  }
  renderMembershipOutcomeTree(projection, membership, timeFocus = null, options2 = {}) {
    const selectedOutcomeIds = options2.selectedOutcomeIds == null ? timeFocus ? membershipOutcomeIdsOverlappingTimeBox(projection, membership.id, timeFocus) : null : [...new Set(options2.selectedOutcomeIds)];
    const model = buildMembershipOutcomeTree(projection, membership.id, { selectedOutcomeIds });
    if (!model.visibleOutcomeIds.length) return null;
    const collapsedKeys = options2.collapsedKeys || this.outcomeOverviewCollapsedIds;
    const collapseKeyForOutcome = options2.collapseKeyForOutcome || ((outcomeId) => outcomeId);
    const treeInstanceKey = options2.treeInstanceKey || `outcome:${membership.frameworkId}:${membership.id}`;
    const viewport = el2("div", `tf-overview-tree-viewport ${options2.viewportClass || ""}`.trim());
    viewport.setAttribute("role", "region");
    viewport.setAttribute("aria-label", options2.ariaLabel || `${membership.lastKnownLabel}\u7684\u5B8C\u6574\u6210\u679C\u6811`);
    const canvas = el2("div", "tf-overview-tree-canvas");
    const virtualRoot = el2("div", "tf-overview-tree-virtual-root");
    const rootLabel = el2("div", "tf-overview-tree-root-label");
    rootLabel.append(el2("strong", "", options2.rootLabel || "\u6210\u679C\u7ED3\u6784"), el2("span", "", options2.rootSummary ?? `${model.selectedOutcomeIds.length}/${model.visibleOutcomeIds.length}`));
    const roots = el2("div", "tf-overview-tree-roots");
    virtualRoot.append(rootLabel, roots);
    canvas.append(virtualRoot);
    viewport.append(canvas);
    const selectedSet = new Set(model.selectedOutcomeIds);
    const contextSet = new Set(model.contextOutcomeIds);
    const visibleSet = new Set(model.visibleOutcomeIds);
    const placementByOutcomeId = new Map(Object.entries(options2.placementByOutcomeId || {}));
    if (!options2.placementByOutcomeId) {
      for (const placement of activeValues2(projection.placementsById)) {
        if (visibleSet.has(placement.outcomeId) && !placementByOutcomeId.has(placement.outcomeId)) placementByOutcomeId.set(placement.outcomeId, placement);
      }
    }
    const descendantCounts = /* @__PURE__ */ new Map();
    const countStack = [...model.childrenByParentId.__root__ || []].reverse().map((id) => [id, false]);
    while (countStack.length) {
      const [outcomeId, resolved] = countStack.pop();
      const childIds = model.childrenByParentId[outcomeId] || [];
      if (!resolved) {
        countStack.push([outcomeId, true]);
        for (let index = childIds.length - 1; index >= 0; index -= 1) countStack.push([childIds[index], false]);
      } else {
        descendantCounts.set(outcomeId, childIds.reduce((sum, childId) => sum + 1 + (descendantCounts.get(childId) || 0), 0));
      }
    }
    const visited = /* @__PURE__ */ new Set();
    const renderedCardIds = /* @__PURE__ */ new Set();
    const continuationEvidence = /* @__PURE__ */ new Set();
    const renderNode = (outcomeId, depth = 0) => {
      const outcome = model.nodesById[outcomeId];
      if (!outcome || visited.has(outcomeId)) return null;
      visited.add(outcomeId);
      renderedCardIds.add(outcomeId);
      const childIds = model.childrenByParentId[outcomeId] || [];
      const collapseKey = collapseKeyForOutcome(outcomeId);
      const collapsed = childIds.length > 0 && collapsedKeys.has(collapseKey);
      const branch = el2("section", `tf-overview-tree-branch ${childIds.length ? "has-children" : "is-leaf"} ${collapsed ? "is-collapsed" : ""} ${contextSet.has(outcomeId) ? "is-time-context" : ""}`.trim());
      branch.dataset.outcomeId = outcomeId;
      const nodeWrap = el2("div", "tf-overview-tree-node-wrap");
      const boundary = model.externalParentsByOutcomeId[outcomeId];
      if (boundary) {
        const evidence = el2("div", `tf-overview-tree-boundary is-${boundary.reason}`);
        const labels = {
          "cross-membership": "\u4E0A\u7EA7\u4F4D\u4E8E\u5176\u4ED6\u65B9\u5411",
          "cross-framework": "\u4E0A\u7EA7\u4F4D\u4E8E\u5176\u4ED6\u6846\u67B6",
          archived: "\u4E0A\u7EA7\u5DF2\u505C\u7528",
          missing: "\u4E0A\u7EA7\u7F3A\u5931",
          "identity-invalid": "\u4E0A\u7EA7\u8EAB\u4EFD\u5F02\u5E38",
          "cycle-cut": "\u5386\u53F2\u5FAA\u73AF\u5728\u6B64\u5904\u65AD\u5F00\u663E\u793A"
        };
        evidence.append(el2("span", "", labels[boundary.reason] || "\u4E0A\u7EA7\u4E0D\u53EF\u7528\u4E8E\u5F53\u524D\u6811"));
        if (boundary.parent?.status === "active" && boundary.parent.id === boundary.parentId) {
          evidence.append(button(boundary.parent.title || "\u6253\u5F00\u4E0A\u7EA7\u6210\u679C", "external-link", () => this.openOutcome(boundary.parentId, projection), "is-link"));
        }
        nodeWrap.append(evidence);
      }
      const outcomeCard = this.renderOutcomeCard(projection, outcome, placementByOutcomeId.get(outcomeId) || null, "", {
        anchorKey: `${treeInstanceKey}:${outcomeId}`
      });
      options2.decorateCard?.(outcomeCard, outcome, contextSet.has(outcomeId));
      nodeWrap.append(outcomeCard);
      branch.append(nodeWrap);
      if (childIds.length) {
        const children = el2("div", "tf-overview-tree-children");
        const controlsId = `tf-overview-children-${this.outcomeOverviewTreeInstanceId}-${hashValue({ treeInstanceKey, outcomeId }).slice(0, 16)}`;
        children.id = controlsId;
        if (depth >= MAX_OUTCOME_EXPANSION_DEPTH) {
          const continuation = el2("div", "tf-overview-tree-continuation");
          const descendantIds = collectOutcomeTreeDescendantIds(model.childrenByParentId, outcomeId).filter((id) => !visited.has(id));
          continuation.append(el2("strong", "", `\u5C42\u7EA7\u8D85\u8FC7 ${MAX_OUTCOME_EXPANSION_DEPTH} \u5C42`));
          continuation.append(el2("span", "", `\u4EE5\u4E0B ${descendantIds.length} \u4E2A\u6210\u679C\u4FDD\u7559\u4E3A\u53EF\u7EE7\u7EED\u63ED\u793A\u7684\u5B8C\u6574\u8BC1\u636E\uFF1A`));
          const continuationList = el2("div", "tf-overview-tree-continuation__list");
          for (const descendantId of descendantIds) {
            const descendant = model.nodesById[descendantId];
            if (!descendant) continue;
            visited.add(descendantId);
            continuationEvidence.add(descendantId);
            const evidenceLink = button(this.outcomePathLabel(projection, descendantId), "arrow-right", () => this.openOutcome(descendantId, projection), "is-link");
            evidenceLink.dataset.outcomeId = descendantId;
            continuationList.append(evidenceLink);
          }
          continuation.append(continuationList);
          children.append(continuation);
        } else {
          for (const childId of childIds) {
            const child = renderNode(childId, depth + 1);
            if (child) children.append(child);
          }
        }
        children.hidden = collapsed;
        branch.append(children);
        const hiddenCount = descendantCounts.get(outcomeId) || childIds.length;
        const toggle = iconButton("", collapsed ? "plus" : "minus", () => {
          this.toggleOutcomeOverviewBranch({ outcome, branch, outcomeCard, children, toggle, viewport, hiddenCount, collapsedKeys, collapseKey });
        }, "tf-overview-tree-toggle");
        toggle.setAttribute("aria-controls", controlsId);
        this.updateOutcomeOverviewToggle(toggle, outcome, collapsed, hiddenCount);
        nodeWrap.append(toggle);
      }
      return branch;
    };
    for (const rootId of model.childrenByParentId.__root__ || []) {
      const root = renderNode(rootId);
      if (root) roots.append(root);
    }
    const unaccounted = model.visibleOutcomeIds.filter((id) => !visited.has(id) && !continuationEvidence.has(id));
    if (unaccounted.length || model.diagnostics.length) {
      console.warn("[TemporalFramework][outcome-overview-tree.diagnostics]", {
        membershipId: membership.id,
        selectedCount: selectedSet.size,
        visibleCount: model.visibleOutcomeIds.length,
        renderedCount: renderedCardIds.size,
        continuationCount: continuationEvidence.size,
        unaccountedOutcomeIds: unaccounted,
        diagnostics: model.diagnostics
      });
    }
    return viewport;
  }
  updateOutcomeOverviewToggle(toggle, outcome, collapsed, hiddenCount) {
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? `\u5C55\u5F00\u201C${outcome.title}\u201D\u7684\u5206\u652F\uFF0C\u5F53\u524D\u9690\u85CF ${hiddenCount} \u4E2A\u540E\u4EE3` : `\u6298\u53E0\u201C${outcome.title}\u201D\u7684\u5206\u652F\uFF0C\u5171 ${hiddenCount} \u4E2A\u540E\u4EE3`);
    toggle.dataset.collapsedCount = collapsed ? String(hiddenCount) : "";
    toggle.title = toggle.getAttribute("aria-label") || "";
    (0, import_obsidian2.setIcon)(toggle, collapsed ? "plus" : "minus");
  }
  toggleOutcomeOverviewBranch({ outcome, branch, outcomeCard, children, toggle, viewport, hiddenCount, collapsedKeys = this.outcomeOverviewCollapsedIds, collapseKey = outcome.id }) {
    const rootRect = this.contentEl.getBoundingClientRect();
    const viewportRect = viewport.getBoundingClientRect();
    const cardRect = outcomeCard.getBoundingClientRect();
    const pageRelativeTop = cardRect.top - rootRect.top;
    const localRelativeTop = cardRect.top - viewportRect.top;
    const collapsed = !collapsedKeys.has(collapseKey);
    if (collapsed) collapsedKeys.add(collapseKey);
    else collapsedKeys.delete(collapseKey);
    children.hidden = collapsed;
    branch.classList.toggle("is-collapsed", collapsed);
    this.updateOutcomeOverviewToggle(toggle, outcome, collapsed, hiddenCount);
    const localDelta = outcomeCard.getBoundingClientRect().top - viewport.getBoundingClientRect().top - localRelativeTop;
    if (Math.abs(localDelta) > 0.5 && viewport.scrollHeight > viewport.clientHeight) viewport.scrollTop += localDelta;
    const pageDelta = outcomeCard.getBoundingClientRect().top - this.contentEl.getBoundingClientRect().top - pageRelativeTop;
    if (Math.abs(pageDelta) > 0.5) this.contentEl.scrollTop += pageDelta;
  }
  renderFrameworkItemSection(framework, projection, item, memberships, timeFocus) {
    const section = el2("section", `tf-framework-item-section ${item ? "" : "is-unassigned"}`.trim());
    section.dataset.frameworkItemId = item?.id || "unassigned";
    section.setAttribute("aria-label", item ? `\u6846\u67B6\u6761\u76EE\uFF1A${item.title}` : "\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411");
    const header = el2("header", "tf-framework-item-section__header");
    const identity = el2("div", "tf-framework-item-section__identity");
    identity.append(el2("span", "tf-framework-item-badge", item ? "\u6846\u67B6\u6761\u76EE" : "\u672A\u5F52\u5C5E"), el2("h2", "tf-framework-item-section__title", item?.title || "\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411"));
    if (item?.description) identity.append(el2("p", "tf-framework-item-section__description", item.description));
    header.append(identity);
    if (item) {
      const actions = el2("div", "tf-framework-item-section__actions");
      actions.append(button("\u65B0\u589E\u91CC\u7A0B\u7891", "flag", () => this.plugin.openFrameworkMilestoneModal(item.id), "is-primary"));
      actions.append(iconButton("\u7F16\u8F91\u6846\u67B6\u6761\u76EE", "pencil", () => this.plugin.openFrameworkItemModal(framework.id, item)));
      actions.append(iconButton("\u505C\u7528\u6846\u67B6\u6761\u76EE", "archive", () => this.plugin.openArchiveFrameworkItemModal(item)));
      header.append(actions);
    }
    header.append(button("\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411", "plus", () => this.plugin.openDirectionModal(framework.id, null, item?.id || null)));
    section.append(header);
    if (item) {
      const milestones = activeValues2(projection.frameworkMilestonesById).filter((milestone) => milestone.frameworkItemId === item.id).sort((a, b) => compareDate(a.targetDate, b.targetDate));
      const milestoneList = el2("div", "tf-framework-milestone-list");
      if (!milestones.length) milestoneList.append(el2("div", "tf-inline-empty", "\u8FD8\u6CA1\u6709\u6846\u67B6\u91CC\u7A0B\u7891"));
      for (const milestone of milestones) milestoneList.append(this.renderFrameworkMilestoneLine(projection, milestone));
      section.append(milestoneList);
    }
    const dropzone = el2("div", "tf-framework-item-dropzone");
    dropzone.tabIndex = 0;
    dropzone.setAttribute("aria-label", `\u628A\u4E0A\u5C42\u7EA7\u65B9\u5411\u5F52\u5C5E\u5230${item?.title || "\u672A\u5F52\u5C5E\u533A"}`);
    dropzone.addEventListener("dragover", (event2) => {
      event2.preventDefault();
      dropzone.classList.add("is-drag-over");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-drag-over"));
    dropzone.addEventListener("drop", (event2) => {
      event2.preventDefault();
      dropzone.classList.remove("is-drag-over");
      const membershipId = event2.dataTransfer?.getData("application/x-temporal-membership");
      if (membershipId) this.plugin.commitMembershipAssignment(framework.id, membershipId, item?.id || null, this.renderRevision).catch(() => {
      });
    });
    const grid = el2("div", "tf-membership-grid");
    for (const membership of memberships) grid.append(this.renderMembershipCard(framework, projection, membership, timeFocus));
    if (!memberships.length) grid.append(el2("div", "tf-framework-item-drop-hint", item ? "\u62D6\u5165\u4E0A\u5C42\u7EA7\u65B9\u5411\uFF0C\u6216\u4F7F\u7528\u65B9\u5411\u4E0A\u7684\u201C\u8C03\u6574\u5F52\u5C5E\u201D" : "\u5C1A\u65E0\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411"));
    dropzone.append(grid);
    section.append(dropzone);
    return section;
  }
  disposeOutcomeToc() {
    const state = this.outcomeToc;
    if (state?.scrollHandler) this.contentEl.removeEventListener("scroll", state.scrollHandler);
    if (state?.resizeObserver) state.resizeObserver.disconnect();
    if (state?.rafId) cancelAnimationFrame(state.rafId);
    this.outcomeToc = null;
  }
  setupOutcomeToc() {
    const state = this.outcomeToc;
    if (!state?.toc?.isConnected || state.scrollHandler) return;
    const sections = state.entries.map((entry) => entry.target);
    if (!sections.length) {
      state.toc.hidden = true;
      return;
    }
    const invalidate = () => {
      state.metrics = null;
      this.scheduleOutcomeTocUpdate();
    };
    state.scrollHandler = () => this.scheduleOutcomeTocUpdate();
    this.contentEl.addEventListener("scroll", state.scrollHandler, { passive: true });
    if (typeof ResizeObserver === "function") {
      state.resizeObserver = new ResizeObserver(invalidate);
      state.resizeObserver.observe(this.contentEl);
      state.resizeObserver.observe(state.content);
    }
    const occlusion = this.timeTocOcclusionHeight();
    state.toc.style.setProperty("--tf-outcome-toc-top", `${occlusion}px`);
    for (const itemSection of sections) itemSection.style.scrollMarginTop = `${occlusion + 12}px`;
    this.updateOutcomeToc(true);
  }
  scheduleOutcomeTocUpdate() {
    const state = this.outcomeToc;
    if (!state || state.rafId) return;
    state.rafId = requestAnimationFrame(() => {
      if (!this.outcomeToc || this.outcomeToc !== state) return;
      state.rafId = null;
      this.updateOutcomeToc();
    });
  }
  outcomeTocMetrics() {
    const state = this.outcomeToc;
    if (!state) return [];
    if (state.metrics) return state.metrics;
    const root = this.contentEl.getBoundingClientRect();
    state.metrics = state.entries.map((entry) => {
      const rect = entry.target.getBoundingClientRect();
      return { itemSection: entry.target, top: rect.top - root.top + this.contentEl.scrollTop, bottom: rect.bottom - root.top + this.contentEl.scrollTop };
    });
    state.metrics.forEach((metric, index) => {
      if (state.metrics[index + 1]) metric.bottom = Math.min(metric.bottom, state.metrics[index + 1].top);
    });
    return state.metrics;
  }
  updateOutcomeToc(force = false) {
    const state = this.outcomeToc;
    if (!state) return;
    const occlusion = this.timeTocOcclusionHeight();
    state.toc.style.setProperty("--tf-outcome-toc-top", `${occlusion}px`);
    state.toc.style.setProperty("--tf-outcome-toc-height", `${Math.max(120, this.contentEl.clientHeight - occlusion - 28)}px`);
    const metrics = this.outcomeTocMetrics();
    const currentIndex = timeTocCurrentIndex(metrics, this.contentEl.scrollTop + occlusion + 24);
    if (!force && currentIndex === state.currentIndex) return;
    state.currentIndex = currentIndex;
    const list = state.toc.querySelector(".tf-outcome-toc__items");
    if (force || !state.buttons) {
      list.empty();
      state.buttons = state.entries.map((entry) => {
        const child = entry.kind === "membership";
        const item = el2("button", `tf-outcome-toc__item ${child ? "is-membership" : "is-framework"}`);
        item.type = "button";
        item.title = entry.label;
        item.setAttribute("aria-label", child ? `\u8F6C\u5230\u4E0A\u5C42\u7EA7\u65B9\u5411\u201C${entry.label}\u201D` : `\u8F6C\u5230\u6846\u67B6\u6761\u76EE\u201C${entry.label}\u201D\uFF0C${entry.membershipCount} \u4E2A\u65B9\u5411`);
        item.append(el2("span", "tf-outcome-toc__marker", "\u25CB"), el2("span", "tf-outcome-toc__label", entry.label));
        item.append(el2("span", "tf-outcome-toc__count", child ? "\u65B9\u5411" : String(entry.membershipCount)));
        item.addEventListener("click", () => {
          if (!entry.target.isConnected) return;
          const root = this.contentEl.getBoundingClientRect();
          const rect = entry.target.getBoundingClientRect();
          const top = rect.top - root.top + this.contentEl.scrollTop - this.timeTocOcclusionHeight() - 12;
          this.contentEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        });
        list.append(item);
        return item;
      });
    }
    state.buttons.forEach((item, index) => {
      const active2 = index === currentIndex;
      item.classList.toggle("is-current", active2);
      if (active2) item.setAttribute("aria-current", "location");
      else item.removeAttribute("aria-current");
      item.querySelector(".tf-outcome-toc__marker").textContent = active2 ? "\u25CF" : "\u25CB";
    });
  }
  renderMilestoneProgress(milestone) {
    const progress = milestoneProgress(milestone, { timezone: this.renderTimezone });
    const wrap = el2("div", `tf-milestone-progress is-${progress.state}`);
    const meta = el2("div", "tf-milestone-progress__meta");
    meta.append(el2("span", "tf-milestone-progress__dates", progress.available ? `\u786E\u7ACB ${progress.startDate} \u2192 \u9884\u8BA1 ${progress.targetDate}` : "\u786E\u7ACB\u65E5\u671F\u6216\u65F6\u533A\u65E0\u6CD5\u89E3\u6790"));
    meta.append(el2("strong", "tf-milestone-progress__state", progress.percent === null ? progress.label : `${progress.label} \xB7 ${progress.percent}%`));
    wrap.append(meta);
    const track = el2("div", "tf-milestone-progress__track");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `\u6846\u67B6\u91CC\u7A0B\u7891\u65F6\u95F4\u8FDB\u5EA6\uFF1A${progress.label}`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    if (progress.percent !== null) track.setAttribute("aria-valuenow", String(progress.percent));
    const fill = el2("span", "tf-milestone-progress__fill");
    fill.style.width = `${progress.percent ?? 0}%`;
    track.append(fill);
    wrap.append(track);
    return wrap;
  }
  renderFrameworkMilestoneLine(projection, milestone, options2 = {}) {
    const row = el2("article", `tf-framework-milestone ${options2.compact ? "is-compact" : ""}`.trim());
    row.dataset.milestoneId = milestone.id;
    row.append(el2("div", "tf-framework-milestone__sentence", frameworkMilestoneSentence(milestone)));
    row.append(this.renderMilestoneProgress(milestone));
    const contextGroups = buildMilestoneBindingContextGroups(projection, milestone.id);
    if (contextGroups.length) {
      const linked = el2("div", "tf-framework-milestone__bindings");
      for (const group of contextGroups) {
        const membership = group.membership;
        const membershipGroup = el2("section", "tf-milestone-context-group");
        const membershipHeader = el2("div", "tf-milestone-context-group__header");
        membershipHeader.append(el2("span", `tf-source-badge is-${"direction"}`, "\u4E0A\u5C42\u7EA7\u65B9\u5411"));
        membershipHeader.append(el2("strong", "", membership?.lastKnownLabel || "\u672A\u77E5\u65B9\u5411"));
        if (group.membershipBinding) membershipHeader.append(el2("span", "tf-kind-badge", "\u65B9\u5411\u76F4\u63A5\u5B9A\u4F4D"));
        if (!options2.compact && group.membershipBinding) membershipHeader.append(iconButton("\u89E3\u9664\u65B9\u5411\u91CC\u7A0B\u7891\u5173\u8054", "unlink", () => this.plugin.openUnbindMilestoneModal(group.membershipBinding)));
        membershipGroup.append(membershipHeader);
        const forest = el2("div", "tf-milestone-context-forest");
        const renderContextNode = (outcomeId, depth = 0) => {
          const node = group.nodesById[outcomeId];
          if (!node) return null;
          const wrap = el2("div", `tf-milestone-context-node ${node.directlyBound ? "is-bound" : "is-context"}`);
          wrap.style.setProperty("--tf-context-depth", String(Math.min(depth, 12)));
          const target = button(node.outcome.title, node.directlyBound ? "arrow-right" : "git-branch", () => this.openOutcome(node.outcome.id, projection), "tf-milestone-context-node__target");
          target.setAttribute("aria-label", `${node.directlyBound ? "\u76F4\u63A5\u5173\u8054\u6210\u679C" : "\u4E0A\u4E0B\u6587\u6210\u679C"}\uFF1A${node.outcome.title}\uFF1B\u70B9\u51FB\u5728\u6210\u679C\u6811\u4E2D\u6253\u5F00`);
          wrap.append(target);
          const externalParent = group.externalParentsByOutcomeId[outcomeId];
          if (externalParent) wrap.append(button("\u7236\u6210\u679C\u4F4D\u4E8E\u5176\u4ED6\u65B9\u5411", "external-link", () => this.openOutcome(externalParent.id, projection), "is-link tf-milestone-external-parent"));
          if (node.directlyBound) {
            wrap.append(el2("span", "tf-milestone-context-node__badge", "\u76F4\u63A5\u5173\u8054"));
            if (!options2.compact && node.binding) wrap.append(iconButton(`\u89E3\u9664\u6210\u679C\u201C${node.outcome.title}\u201D\u7684\u91CC\u7A0B\u7891\u5173\u8054`, "unlink", () => this.plugin.openUnbindMilestoneModal(node.binding)));
          }
          const children = el2("div", "tf-milestone-context-node__children");
          for (const childId of group.childrenByParentId[outcomeId] || []) {
            const child = renderContextNode(childId, depth + 1);
            if (child) children.append(child);
          }
          if (children.childElementCount) wrap.append(children);
          return wrap;
        };
        for (const rootId of group.childrenByParentId.__root__ || []) {
          const root = renderContextNode(rootId);
          if (root) forest.append(root);
        }
        if (forest.childElementCount) membershipGroup.append(forest);
        linked.append(membershipGroup);
      }
      row.append(linked);
    }
    if (!options2.compact) {
      const actions = el2("div", "tf-framework-milestone__actions");
      actions.append(iconButton("\u5173\u8054\u65B9\u5411\u6216\u6210\u679C", "link-2", () => this.plugin.openMilestoneBindingModal(milestone.frameworkId, null, null, milestone.id)));
      actions.append(iconButton("\u7F16\u8F91\u6846\u67B6\u91CC\u7A0B\u7891", "pencil", () => this.plugin.openFrameworkMilestoneModal(milestone.frameworkItemId, milestone)));
      actions.append(iconButton("\u505C\u7528\u6846\u67B6\u91CC\u7A0B\u7891", "archive", () => this.plugin.openArchiveFrameworkMilestoneModal(milestone)));
      row.append(actions);
    }
    return row;
  }
  renderFrameworkMeaning(projection, targetType, targetId, options2 = {}) {
    const location = targetType === "outcome" ? effectiveOutcomeFrameworkLocation(projection, targetId) : effectiveMembershipFrameworkLocation(projection, targetId);
    if (!location?.frameworkItemId) return null;
    const item = projection.frameworkItemsById[location.frameworkItemId];
    if (!item) return null;
    const isDirectOutcomeMilestone = targetType === "outcome" && location.source === "outcome-milestone";
    const wrap = el2("div", `tf-framework-meaning ${options2.compact ? "is-compact" : ""} ${isDirectOutcomeMilestone ? "is-direct-milestone" : ""}`.trim());
    if (!options2.compact) wrap.append(el2("h3", "tf-section-title", "\u5728\u6574\u4F53\u6846\u67B6\u4E2D\u7684\u610F\u4E49"));
    const milestone = location.milestoneId ? projection.frameworkMilestonesById[location.milestoneId] : null;
    if (isDirectOutcomeMilestone && milestone) {
      const line = el2("div", "tf-framework-meaning__line is-direct-milestone");
      line.append(el2("span", "tf-framework-meaning__badge", "\u91CC\u7A0B\u7891"));
      line.append(el2("span", "tf-framework-meaning__item", item.title));
      line.append(el2("strong", "tf-framework-meaning__milestone", frameworkMilestoneSentence(milestone)));
      wrap.setAttribute("aria-label", `\u6210\u679C\u76F4\u63A5\u5173\u8054\u91CC\u7A0B\u7891\uFF1A${item.title}\uFF1B${frameworkMilestoneSentence(milestone)}`);
      wrap.append(line);
      return wrap;
    }
    const sourceLabel = location.source === "outcome-milestone" ? "\u6210\u679C\u76F4\u63A5\u5B9A\u4F4D" : location.source === "membership-milestone" ? "\u65B9\u5411\u76F4\u63A5\u5B9A\u4F4D" : "\u6846\u67B6\u6761\u76EE\u5F52\u5C5E";
    wrap.append(el2("div", "tf-framework-meaning__line", milestone ? `${sourceLabel} \xB7 ${item.title} \u2192 ${frameworkMilestoneSentence(milestone)}` : `${sourceLabel} \xB7 ${item.title}`));
    return wrap;
  }
  cancelRailInteraction() {
    const current = this.activeRailInteraction;
    this.activeRailInteraction = null;
    current?.cancel?.();
  }
  railTicks(placement) {
    const totalDays = Math.max(1, daysBetween(placement.startDate, placement.endDateExclusive));
    const count = Math.min(7, Math.max(2, Math.ceil(totalDays / 14) + 1));
    return [...new Set(Array.from({ length: count }, (_, index) => {
      const offset = Math.round((totalDays - 1) * index / Math.max(1, count - 1));
      return addDays(placement.startDate, offset);
    }))];
  }
  renderChildRail(framework, projection, parent, parentPlacement, children) {
    const rail = el2("div", "tf-placement-rail");
    const header = el2("div", "tf-placement-rail__header");
    header.append(el2("strong", "", "\u7236\u6210\u679C\u65F6\u95F4\u8F68\u9053"), el2("span", "", dateRange(parentPlacement.startDate, parentPlacement.endDateExclusive)));
    rail.append(header);
    const axis = el2("div", "tf-rail-axis");
    for (const tickDate of this.railTicks(parentPlacement)) {
      const ratio = daysBetween(parentPlacement.startDate, tickDate) / Math.max(1, daysBetween(parentPlacement.startDate, parentPlacement.endDateExclusive));
      const tick = el2("span", "tf-rail-tick");
      tick.style.left = `${ratio * 100}%`;
      tick.append(el2("span", "tf-rail-tick__line"), el2("span", "tf-rail-tick__label", tickDate.slice(5)));
      axis.append(tick);
    }
    rail.append(axis);
    if (!children.length) rail.append(el2("div", "tf-inline-empty", "\u8FD8\u6CA1\u6709\u66F4\u7EC6\u4E00\u5C42\u7684\u9636\u6BB5\u6210\u679C"));
    for (const child of children) rail.append(this.renderChildRailRow(framework, projection, parentPlacement, child));
    return rail;
  }
  renderChildRailRow(framework, projection, parentPlacement, child) {
    const row = el2("div", "tf-child-rail-row");
    row.dataset.anchorKey = child.id;
    const heading = el2("div", "tf-child-rail-row__heading");
    heading.append(button(child.title, "", () => this.openOutcome(child.id, projection), "is-link"));
    const placement = outcomePlacement(projection, child.id);
    if (!placement) {
      heading.append(button("\u5B89\u6392", "calendar-plus", () => this.plugin.openPlacementModal(framework.id, { outcomeId: child.id }), "is-quiet"));
      row.append(heading, el2("div", "tf-child-rail-row__empty", "\u5C1A\u672A\u5B89\u6392\u65F6\u95F4"));
      return row;
    }
    const dates = el2("span", "tf-child-rail-row__dates");
    heading.append(dates, iconButton("\u7CBE\u786E\u8BBE\u7F6E\u65E5\u671F", "calendar-clock", () => this.plugin.openPlacementModal(framework.id, { outcomeId: child.id })));
    row.append(heading);
    const track = el2("div", "tf-child-rail-track");
    const segment = el2("div", "tf-child-rail-segment");
    const leftHandle = el2("button", "tf-child-rail-handle is-left");
    const rightHandle = el2("button", "tf-child-rail-handle is-right");
    const due = el2("button", "tf-child-rail-due");
    for (const [control, label] of [[segment, "\u79FB\u52A8\u6574\u4E2A\u533A\u95F4"], [leftHandle, "\u8C03\u6574\u5F00\u59CB\u65E5\u671F"], [rightHandle, "\u8C03\u6574\u7ED3\u675F\u8FB9\u754C"], [due, "\u8C03\u6574\u76EE\u6807\u5B8C\u6210\u65E5"]]) {
      control.type = "button";
      control.title = label;
      control.setAttribute("role", "slider");
      control.tabIndex = 0;
    }
    track.append(segment, leftHandle, rightHandle, due);
    row.append(track);
    const meta = el2("div", "tf-child-rail-row__meta");
    const constraints = placementConstraintSummary(projection, child.id);
    if (constraints.length) meta.append(el2("span", "tf-rail-constraints", constraints.join(" \xB7 ")));
    row.append(meta);
    const applyLayout = (candidate) => {
      const projected = projectPlacementOnRail(parentPlacement, candidate);
      segment.style.left = `${projected.startRatio * 100}%`;
      segment.style.width = `${Math.min(100 - projected.startRatio * 100, Math.max(1, (projected.endRatio - projected.startRatio) * 100))}%`;
      leftHandle.style.left = `${projected.startRatio * 100}%`;
      rightHandle.style.left = `${projected.endRatio * 100}%`;
      due.style.left = `${projected.dueRatio * 100}%`;
      row.classList.toggle("has-overflow-left", projected.overflowLeft);
      row.classList.toggle("has-overflow-right", projected.overflowRight);
      row.classList.toggle("is-contained", projected.contained);
      dates.textContent = `${dateRange(candidate.startDate, candidate.endDateExclusive)} \xB7 \u76EE\u6807 ${effectiveDueOn(candidate)}`;
      const startOffset = daysBetween(parentPlacement.startDate, candidate.startDate);
      const endOffset = daysBetween(parentPlacement.startDate, candidate.endDateExclusive);
      const dueOffset = daysBetween(parentPlacement.startDate, effectiveDueOn(candidate));
      const aria = [
        [segment, startOffset, projected.totalDays, `${dateRange(candidate.startDate, candidate.endDateExclusive)}\uFF0C\u79FB\u52A8\u6574\u4E2A\u533A\u95F4`],
        [leftHandle, startOffset, projected.totalDays - 1, `\u5F00\u59CB\u65E5\u671F ${candidate.startDate}`],
        [rightHandle, endOffset, projected.totalDays, `\u7ED3\u675F\u8FB9\u754C ${candidate.endDateExclusive}`],
        [due, dueOffset, projected.totalDays - 1, `\u76EE\u6807\u5B8C\u6210\u65E5 ${effectiveDueOn(candidate)}`]
      ];
      for (const [control, value, maximum, textValue] of aria) {
        const boundedMaximum = Math.max(0, maximum);
        control.setAttribute("aria-valuemin", "0");
        control.setAttribute("aria-valuemax", String(boundedMaximum));
        control.setAttribute("aria-valuenow", String(Math.max(0, Math.min(boundedMaximum, value))));
        control.setAttribute("aria-valuetext", textValue);
      }
      const existingFit = meta.querySelector(".tf-rail-fit");
      if (existingFit) existingFit.remove();
      if (!projected.contained) {
        const fit = button("\u6536\u7EB3\u5230\u7236\u533A\u95F4", "shrink", () => {
          const candidate2 = fitPlacementWithinParent(parentPlacement, placement);
          this.plugin.commitRailPlacement(framework, child.id, candidate2, this.renderRevision);
        }, "tf-rail-fit is-quiet");
        meta.prepend(fit);
      }
    };
    applyLayout(placement);
    const deriveCandidate = (mode, dayOffset, origin, pointerStartDay = null) => {
      const totalDays = daysBetween(parentPlacement.startDate, parentPlacement.endDateExclusive);
      const next = { ...origin };
      if (mode === "move") {
        const duration = daysBetween(origin.startDate, origin.endDateExclusive);
        const originStart = daysBetween(parentPlacement.startDate, origin.startDate);
        const delta = dayOffset - pointerStartDay;
        const nextStart = Math.max(0, Math.min(totalDays - duration, originStart + delta));
        next.startDate = addDays(parentPlacement.startDate, nextStart);
        next.endDateExclusive = addDays(next.startDate, duration);
        next.dueOn = addDays(effectiveDueOn(origin), nextStart - originStart);
      } else if (mode === "start") {
        next.startDate = addDays(parentPlacement.startDate, Math.min(dayOffset, daysBetween(parentPlacement.startDate, origin.endDateExclusive) - 1));
        if (compareDate(effectiveDueOn(next), next.startDate) < 0) next.dueOn = next.startDate;
      } else if (mode === "end") {
        const minimumEnd = daysBetween(parentPlacement.startDate, origin.startDate) + 1;
        next.endDateExclusive = addDays(parentPlacement.startDate, Math.max(minimumEnd, Math.min(totalDays, dayOffset + 1)));
        if (compareDate(effectiveDueOn(next), next.endDateExclusive) >= 0) next.dueOn = addDays(next.endDateExclusive, -1);
      } else {
        const minimum = daysBetween(parentPlacement.startDate, origin.startDate);
        const maximum = daysBetween(parentPlacement.startDate, origin.endDateExclusive) - 1;
        next.dueOn = addDays(parentPlacement.startDate, Math.max(minimum, Math.min(maximum, dayOffset)));
      }
      return next;
    };
    const bindControl = (control, mode) => {
      control.addEventListener("pointerdown", (event2) => {
        if (event2.button !== 0) return;
        event2.preventDefault();
        event2.stopPropagation();
        this.cancelRailInteraction();
        const rect = track.getBoundingClientRect();
        const totalDays = daysBetween(parentPlacement.startDate, parentPlacement.endDateExclusive);
        const dayAt = (clientX) => Math.max(0, Math.min(totalDays - 1, Math.floor((clientX - rect.left) / Math.max(1, rect.width) * totalDays)));
        const origin = structuredClone(placement);
        const pointerStartDay = dayAt(event2.clientX);
        const baseRevision = this.renderRevision;
        let candidate = origin;
        let settled = false;
        const cleanup = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("keydown", keydown);
        };
        const finish = (commit) => {
          if (settled) return;
          settled = true;
          cleanup();
          this.activeRailInteraction = null;
          if (commit && !placementDatesEqual(candidate, origin)) this.plugin.commitRailPlacement(framework, child.id, candidate, baseRevision);
          else applyLayout(origin);
        };
        const move = (moveEvent) => {
          candidate = deriveCandidate(mode, dayAt(moveEvent.clientX), origin, pointerStartDay);
          applyLayout(candidate);
        };
        const up = () => finish(true);
        const keydown = (keyEvent) => {
          if (keyEvent.key === "Escape") finish(false);
        };
        this.activeRailInteraction = { cancel: () => finish(false) };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up, { once: true });
        window.addEventListener("keydown", keydown);
        control.addEventListener("pointercancel", () => finish(false), { once: true });
        control.addEventListener("lostpointercapture", () => finish(false), { once: true });
        try {
          control.setPointerCapture(event2.pointerId);
        } catch {
        }
      });
      control.addEventListener("keydown", (event2) => {
        if (!["ArrowLeft", "ArrowRight"].includes(event2.key)) return;
        event2.preventDefault();
        event2.stopPropagation();
        const delta = event2.key === "ArrowRight" ? 1 : -1;
        const originOffset = mode === "end" ? daysBetween(parentPlacement.startDate, placement.endDateExclusive) - 1 : mode === "due" ? daysBetween(parentPlacement.startDate, effectiveDueOn(placement)) : daysBetween(parentPlacement.startDate, placement.startDate);
        const candidate = mode === "move" ? fitPlacementWithinParent(parentPlacement, { ...placement, startDate: addDays(placement.startDate, delta), endDateExclusive: addDays(placement.endDateExclusive, delta), dueOn: addDays(effectiveDueOn(placement), delta) }) : deriveCandidate(mode, originOffset + delta, placement, originOffset);
        if (!placementDatesEqual(candidate, placement)) this.plugin.commitRailPlacement(framework, child.id, candidate, this.renderRevision);
      });
    };
    bindControl(segment, "move");
    bindControl(leftHandle, "start");
    bindControl(rightHandle, "end");
    bindControl(due, "due");
    return row;
  }
  renderOutcomeDetail(framework, projection, outcome) {
    const wrap = el2("div", "tf-outcome-detail");
    const placement = outcomePlacement(projection, outcome.id);
    const completion = projection.completionByOutcomeId[outcome.id];
    const effective = projection.outcomeEffectivenessByOutcomeId?.[outcome.id]?.effective === true;
    const membership = projection.membershipsById[outcome.membershipId];
    const heading = el2("header", "tf-outcome-detail__header");
    const title = el2("div", "tf-outcome-detail__identity");
    title.append(el2("span", "tf-eyebrow", "\u9636\u6BB5\u6210\u679C"));
    title.append(el2("h2", "", outcome.title));
    if (outcome.acceptance) title.append(el2("p", "", outcome.acceptance));
    heading.append(title);
    const actions = el2("div", "tf-outcome-detail__actions");
    actions.append(button("\u5B50\u6210\u679C", "git-branch-plus", () => this.plugin.openOutcomeModal(framework.id, { membershipId: outcome.membershipId, parentId: outcome.id }), "is-primary"));
    actions.append(button(placement ? "\u8C03\u6574\u5B89\u6392" : "\u5B89\u6392\u65F6\u95F4", "calendar-clock", () => this.plugin.openPlacementModal(framework.id, { outcomeId: outcome.id })));
    actions.append(button(effective ? "\u9000\u51FA\u6B63\u5728\u751F\u6548" : "\u8FDB\u5165\u6B63\u5728\u751F\u6548", effective ? "circle-check-big" : "activity", () => this.plugin.toggleOutcomeEffectiveness(outcome, !effective, this.renderRevision), effective ? "is-effective" : ""));
    actions.append(button("\u5B8C\u6210\u5E76\u79FB\u9664", "check", () => this.plugin.confirmCompleteOutcome(outcome, this.renderRevision)));
    actions.append(iconButton("\u7F16\u8F91\u6210\u679C", "pencil", () => this.plugin.openReviseOutcomeModal(outcome)));
    heading.append(actions);
    wrap.append(heading);
    const facts = el2("div", "tf-fact-strip");
    facts.append(el2("span", "tf-fact", placement ? dateRange(placement.startDate, placement.endDateExclusive) : "\u5C1A\u672A\u5B89\u6392\u65F6\u95F4"));
    facts.append(el2("span", `tf-fact ${effective ? "is-effective" : ""}`, effective ? "\u4EBA\u5DE5\u786E\u8BA4\uFF1A\u6B63\u5728\u751F\u6548" : "\u672A\u8FDB\u5165\u6B63\u5728\u751F\u6548"));
    const timeFocus = this.environment.timePath.at(-1);
    if (timeFocus) {
      const inScope = placement ? placementOverlapsBox(placement, timeFocus) : false;
      facts.append(el2("span", `tf-fact ${inScope ? "is-in-scope" : "is-out-of-scope"}`, inScope ? `\u4F4D\u4E8E ${timeFocus.label}` : `\u4E0D\u5728 ${timeFocus.label} \u5185`));
    }
    wrap.append(facts);
    const frameworkMeaning = this.renderFrameworkMeaning(projection, "outcome", outcome.id, { includeMembership: true });
    if (frameworkMeaning) wrap.append(frameworkMeaning);
    if (membership?.frameworkItemId) wrap.append(button("\u5173\u8054\u6846\u67B6\u91CC\u7A0B\u7891", "flag", () => this.plugin.openMilestoneBindingModal(framework.id, "outcome", outcome.id)));
    wrap.append(this.renderOutcomeKeywords(outcome));
    const allChildren = outcomeRelationSummary(projection, outcome.id).children;
    const children = timeFocus ? allChildren.filter((child) => this.outcomeIntersectsTimeBox(projection, child.id, timeFocus)) : allChildren;
    const childSection = el2("section", "tf-child-section");
    childSection.append(el2("h3", "tf-section-title", "\u5411\u4E0B\u5206\u89E3"));
    if (placement) childSection.append(this.renderChildRail(framework, projection, outcome, placement, allChildren));
    else {
      if (!children.length) childSection.append(el2("div", "tf-inline-empty", timeFocus ? "\u5F53\u524D\u65F6\u95F4\u7126\u70B9\u4E0B\u6CA1\u6709\u66F4\u7EC6\u4E00\u5C42\u6210\u679C" : "\u8FD8\u6CA1\u6709\u66F4\u7EC6\u4E00\u5C42\u7684\u9636\u6BB5\u6210\u679C"));
      const childGrid = el2("div", "tf-child-grid");
      for (const child of children) childGrid.append(this.renderOutcomeCard(projection, child, outcomePlacement(projection, child.id)));
      childSection.append(childGrid);
    }
    wrap.append(childSection);
    return wrap;
  }
};
var TemporalFrameworkPlugin = class extends import_obsidian2.Plugin {
  async onload() {
    this.disposed = false;
    const adapter = this.app.vault.adapter;
    if (typeof adapter.getBasePath !== "function") throw new Error("\u65F6\u95F4\u6846\u67B6\u9700\u8981\u684C\u9762\u6587\u4EF6\u7CFB\u7EDF\u9002\u914D\u5668");
    this.directory = import_node_path3.default.join(adapter.getBasePath(), this.app.vault.configDir, "plugins", this.manifest.id);
    this.store = new TemporalStore(this.directory);
    const status = await this.store.init();
    await this.loadUiState();
    this.drafts = new DraftStore(this.directory);
    this.registerView(VIEW_TYPE, (leaf) => new TemporalFrameworkView(leaf, this));
    this.addRibbonIcon("calendar-range", "\u6253\u5F00\u65F6\u95F4\u6846\u67B6", () => this.activateView());
    this.addCommand({ id: "open-temporal-framework", name: "\u6253\u5F00\u65F6\u95F4\u6846\u67B6", callback: () => this.activateView() });
    this.installPublicApi();
    this.keywordBridge = new TemporalKeywordBridge({
      store: this.store,
      notePath: `${this.app.vault.configDir}/plugins/${this.manifest.id}/Temporal_Framework.json`,
      getEva: () => window.evaCrossViewRelations,
      reveal: async (id, scope) => {
        const store = await this.store.read();
        const key = scope === "node" ? id : treeKey("outcome", id);
        if (this.disposed || !treeModel(store, projectLocalDirections(store)).nodes.has(key)) return false;
        const view = await this.activateView();
        if (this.disposed) return false;
        view.environment.mode = "tree";
        await view.render();
        return view.treeScreen.reveal(key);
      },
      report: (event2, fields) => {
        if (event2.endsWith("-failed")) console.warn(`[TemporalFramework][keywords.${event2}]`, fields);
      }
    });
    this.register(this.store.onDirty(() => {
      void this.keywordBridge.refresh().catch((error) => console.warn("[TemporalFramework][keywords.refresh-failed]", error.message));
    }));
    this.app.workspace.onLayoutReady(() => {
      if (!this.disposed) void this.keywordBridge.refresh().catch((error) => console.warn("[TemporalFramework][keywords.register-failed]", error.message));
    });
    const refreshViews = () => {
      this.refreshKeywordProvider();
      if (this.disposed || this.keywordRenderPending) return;
      this.keywordRenderPending = true;
      requestAnimationFrame(() => {
        this.keywordRenderPending = false;
        if (!this.disposed) for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) void leaf.view.renderPreservingView?.();
      });
    };
    this.registerDomEvent(window, "eva-cross-view-relations:changed", refreshViews);
    this.registerDomEvent(window, "eva-cross-view-relations:meta-capture-changed", (event2) => {
      const { reason, state } = event2.detail || {};
      if (state?.relationType === OUTCOME_MOUNT_TYPE && !state.sourceNodeKey && ["capture-target", "capture-duplicate"].includes(reason)) {
        const eva = window.evaCrossViewRelations;
        queueMicrotask(() => {
          const current = eva?.getMetaCaptureState?.();
          if (!this.disposed && eva === window.evaCrossViewRelations && current?.active && current.relationType === OUTCOME_MOUNT_TYPE && current.sessionId === state.sessionId && !current.sourceNodeKey) eva.stopMetaCapture?.("temporal-mount-complete");
        });
      }
      refreshViews();
    });
    this.registerDomEvent(window, "keyword-index:drawer-projection-changed", () => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
        const screen = leaf.view.treeScreen;
        screen?.drawers.reset();
        if (screen?.host && screen.tab === "tree") {
          screen.capture();
          screen.paint();
        }
      }
    });
    this.registerDomEvent(window, "focus", () => this.refreshKeywordProvider());
    this.registerEvent(this.app.workspace.on("layout-change", () => this.refreshKeywordProvider()));
    this.addCommand({ id: "view-retained-drafts", name: "\u67E5\u770B\u4FDD\u7559\u7684\u8F93\u5165\u8349\u7A3F", callback: () => this.openRetainedDrafts() });
    this.addCommand({ id: "view-removed-outcomes", name: "\u67E5\u770B\u4E0E\u6062\u590D\u5DF2\u79FB\u9664\u6210\u679C", callback: () => this.openRemovedOutcomes() });
    this.addCommand({ id: "view-exited-directions", name: "\u67E5\u770B\u4E0E\u6062\u590D\u5DF2\u79FB\u51FA\u65B9\u5411", callback: () => this.openExitedDirections() });
    this.addCommand({ id: "migrate-local-directions", name: "\u5C06\u73B0\u6709\u76EE\u6807\u4E0E\u9879\u76EE\u8FC1\u4E3A\u4E0A\u5C42\u7EA7\u65B9\u5411", callback: async () => {
      const store = await this.store.read();
      if (baseSchema(store) >= 3) return new import_obsidian2.Notice("\u5DF2\u7ECF\u4F7F\u7528\u4E0A\u5C42\u7EA7\u65B9\u5411");
      new ConfirmationModal(this, "\u8FC1\u4E3A\u4E0A\u5C42\u7EA7\u65B9\u5411", "\u4FDD\u7559\u6240\u6709\u6210\u679C\u3001\u5B50\u6210\u679C\u3001\u65F6\u95F4\u548C\u91CC\u7A0B\u7891\uFF0C\u89E3\u9664\u5BF9\u5916\u90E8\u4E3B\u952E\u7684\u4F9D\u8D56\u3002", () => this.mutate("direction-migration", () => {
      }, { expectedRevision: store.revision })).open();
    } });
    if (status.profile === "read-only") new import_obsidian2.Notice(`\u65F6\u95F4\u6846\u67B6\u4EE5\u53EA\u8BFB\u6062\u590D\u6A21\u5F0F\u542F\u52A8\uFF1A${status.reason}`, 1e4);
  }
  async onunload() {
    this.disposed = true;
    this.keywordBridge?.dispose();
    try {
      this.drafts?.unloadSync();
    } catch (error) {
      console.error("[TemporalFramework][draft.unload-failed]", error);
    }
    if (typeof window !== "undefined" && window[API_KEY]?.generation === this.apiGeneration) delete window[API_KEY];
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
    await this.uiStateSaveQueue;
  }
  outcomeExpansionKey(frameworkId, outcomeId) {
    return `${frameworkId}::${outcomeId}`;
  }
  async loadUiState() {
    const data = await this.loadData() || {};
    const projection = projectLocalDirections(await this.store.read());
    const valid = {};
    for (const [key, value] of Object.entries(data.uiState?.outcomeExpansionDepthById || {})) {
      if (!Number.isInteger(value) || value < 0 || value > MAX_OUTCOME_EXPANSION_DEPTH) continue;
      const separator = key.indexOf("::");
      if (separator < 1) continue;
      const frameworkId = key.slice(0, separator);
      const outcomeId = key.slice(separator + 2);
      if (projection.outcomesById[outcomeId]?.frameworkId !== frameworkId) continue;
      valid[key] = value;
    }
    const treeFoldedById = /* @__PURE__ */ Object.create(null);
    for (const [id, folded] of Object.entries(data.uiState?.treeFoldedById || {})) {
      if (/^(framework|item|direction|outcome|node|drawer):.+$/.test(id) && typeof folded === "boolean") {
        treeFoldedById[id] = folded;
      }
    }
    this.uiState = { outcomeExpansionDepthById: valid, treeFoldedById };
    this.uiStateSaveQueue = Promise.resolve();
  }
  outcomeExpansionDepth(frameworkId, outcomeId) {
    const value = this.uiState?.outcomeExpansionDepthById?.[this.outcomeExpansionKey(frameworkId, outcomeId)];
    return Number.isInteger(value) ? value : null;
  }
  setOutcomeExpansionDepth(frameworkId, outcomeId, depth) {
    const nextDepth = Math.max(0, Math.min(MAX_OUTCOME_EXPANSION_DEPTH, Number(depth)));
    if (!Number.isInteger(nextDepth)) return Promise.reject(new Error("\u5C55\u5F00\u5C42\u6570\u65E0\u6548"));
    this.uiState.outcomeExpansionDepthById[this.outcomeExpansionKey(frameworkId, outcomeId)] = nextDepth;
    return this.queueUiStateSave(() => ({
      outcomeExpansionDepthById: { ...this.uiState.outcomeExpansionDepthById }
    }));
  }
  setTreeFolded(id, folded) {
    this.uiState.treeFoldedById[id] = folded;
    const saved = this.queueUiStateSave((current) => ({
      treeFoldedById: { ...current.treeFoldedById || {}, [id]: folded }
    }));
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      leaf.view.treeScreen?.applyFoldPreference(id, folded);
    }
    return saved;
  }
  queueUiStateSave(patch) {
    const persist = async () => {
      const current = await this.loadData() || {};
      await this.saveData({
        ...current,
        uiState: {
          ...current.uiState || {},
          ...patch(current.uiState || {})
        }
      });
    };
    const pending = this.uiStateSaveQueue.then(persist, persist);
    this.uiStateSaveQueue = pending.catch((error) => console.error("[TemporalFramework][ui-state.save-failed]", error));
    return pending;
  }
  installPublicApi() {
    this.apiGeneration = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const api = {
      apiVersion: 2,
      pluginId: this.manifest.id,
      generation: this.apiGeneration,
      open: async (options2 = {}) => {
        const view = await this.activateView();
        if (options2.environmentState) await view.applyEnvironmentState(options2.environmentState);
        return { ok: true };
      },
      captureEnvironmentState: () => this.getActiveView()?.getEnvironmentState() || null,
      restoreEnvironmentState: async (state) => {
        const view = await this.activateView();
        await view.applyEnvironmentState(state || {});
        return { ok: true, contentWrite: false };
      },
      getFrameworkSnapshot: async (options2 = {}) => {
        const store = await this.store.read();
        const projection = projectLocalDirections(store);
        const frameworkId = options2.frameworkId || Object.keys(projection.frameworksById)[0] || null;
        return { ok: true, schemaVersion: Math.max(3, store.schemaVersion), storedSchemaVersion: store.schemaVersion, revision: store.revision, frameworkId, projection: structuredClone(projection) };
      }
    };
    if (typeof window !== "undefined") window[API_KEY] = api;
    this.api = api;
  }
  getActiveView() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).map((leaf) => leaf.view).find((view) => view instanceof TemporalFrameworkView) || null;
  }
  async activateView() {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    this.app.workspace.revealLeaf(leaf);
    return leaf.view;
  }
  async openDirectionModal(frameworkId, direction = null, frameworkItemId = null) {
    const { store, projection } = await this.projectionFor(frameworkId);
    if (direction) direction = projection.membershipsById[direction.id];
    const items = activeValues2(projection.frameworkItemsById).filter((item) => item.frameworkId === frameworkId);
    new TemporalFormModal(this, {
      title: direction ? "\u7F16\u8F91\u4E0A\u5C42\u7EA7\u65B9\u5411" : "\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411",
      message: "\u5728\u8FD9\u91CC\u63CF\u8FF0\u613F\u666F\u3001\u5B97\u65E8\u6216\u957F\u671F\u65B9\u5411\u3002",
      recordType: direction ? "direction-revise" : "direction-create",
      recordId: direction?.id || `${frameworkId}:${frameworkItemId || "unassigned"}`,
      baseRevision: store.revision,
      baseHash: hashValue(direction || { frameworkId, frameworkItemId }),
      initial: { title: direction?.lastKnownLabel || "", description: direction?.description || "", frameworkItemId: direction?.frameworkItemId || frameworkItemId || "" },
      fields: [
        { key: "title", label: "\u4E0A\u5C42\u7EA7\u65B9\u5411", wide: true },
        { key: "description", label: "\u8BF4\u660E", type: "textarea", rows: 4, wide: true },
        { key: "frameworkItemId", label: "\u6846\u67B6\u6761\u76EE", type: "select", wide: true, options: [["", "\u6682\u4E0D\u5F52\u5C5E"], ...items.map((item) => [item.id, item.title])] }
      ],
      validate: (value) => ({ valid: Boolean(value.title.trim()), message: value.title.trim() ? "\u53EF\u4EE5\u4FDD\u5B58" : "\u8BF7\u586B\u5199\u4E0A\u5C42\u7EA7\u65B9\u5411\u540D\u79F0" }),
      onSubmit: (value, session) => this.mutate(direction ? "direction-revise" : "direction-create", (draft) => {
        if (!direction) createDirection(draft, { frameworkId, ...value, frameworkItemId: value.frameworkItemId || null });
        else {
          reviseDirection(draft, { membershipId: direction.id, ...value });
          if ((value.frameworkItemId || null) !== (direction.frameworkItemId || null)) assignMembershipFrameworkItem(draft, { membershipId: direction.id, frameworkItemId: value.frameworkItemId || null });
        }
      }, { expectedRevision: session.identity.baseRevision })
    }).open();
  }
  async confirmCompleteOutcome(outcome, expectedRevision) {
    const projection = projectLocalDirections(await this.store.read());
    const count = activeValues2(projection.outcomesById).filter((item) => item.outlineParentId === outcome.id).length;
    new ConfirmationModal(this, "\u5B8C\u6210\u5E76\u79FB\u9664\u6210\u679C", `\u786E\u8BA4\u5B8C\u6210\u5E76\u79FB\u9664\u201C${outcome.title}\u201D\uFF1F${count ? ` ${count} \u4E2A\u5B50\u6210\u679C\u4F1A\u4FDD\u7559\u3002` : ""}`, async () => {
      await this.mutate("outcome-complete-remove", (draft) => completeAndRemoveOutcome(draft, { outcomeId: outcome.id }), { expectedRevision });
      new import_obsidian2.Notice("\u6210\u679C\u5DF2\u79FB\u9664");
    }).open();
  }
  async openExitedDirections(frameworkId = null) {
    const store = await this.store.read(), projection = projectLocalDirections(store);
    new ReadOnlyListModal(this, "\u5DF2\u79FB\u51FA\u65B9\u5411", (modal) => {
      const items = Object.values(projection.membershipsById).filter((item) => item.status === "exited" && (!frameworkId || item.frameworkId === frameworkId));
      if (!items.length) modal.contentEl.append(el2("p", "", "\u6CA1\u6709\u5DF2\u79FB\u51FA\u7684\u65B9\u5411"));
      for (const direction of items) {
        const row = el2("div", "tf-recovery-row");
        row.append(el2("strong", "", direction.lastKnownLabel), el2("small", "", projection.frameworksById[direction.frameworkId]?.title || ""));
        const restore = button("\u6062\u590D\u65B9\u5411", "undo-2", async () => {
          restore.disabled = true;
          try {
            await this.mutate("direction-reinstate", (draft) => reinstateMembership(draft, { membershipId: direction.id }), { expectedRevision: store.revision });
            modal.close();
          } catch (error) {
            new import_obsidian2.Notice(error.message, 9e3);
            restore.disabled = false;
          }
        });
        row.append(restore);
        modal.contentEl.append(row);
      }
    }).open();
  }
  async openRemovedOutcomes() {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    new ReadOnlyListModal(this, "\u5DF2\u79FB\u9664\u6210\u679C", (modal) => {
      modal.contentEl.append(el2("p", "", "\u6062\u590D\u540E\u53EF\u91CD\u65B0\u5B89\u6392\u65F6\u95F4\u3002\u5B50\u6210\u679C\u3001\u5173\u952E\u8BCD\u548C\u7B14\u8BB0\u4E0D\u4F1A\u88AB\u5220\u9664\u3002"));
      const items = Object.values(projection.outcomesById).filter((item) => item.status === "archived");
      if (!items.length) modal.contentEl.append(el2("p", "", "\u6CA1\u6709\u5DF2\u79FB\u9664\u6210\u679C"));
      for (const outcome of items) {
        const row = el2("div", "tf-recovery-row");
        row.append(el2("strong", "", outcome.title), el2("small", "", projection.membershipsById[outcome.membershipId]?.lastKnownLabel || ""));
        if (outcome.acceptance) row.append(el2("p", "", outcome.acceptance));
        const restore = button("\u6062\u590D\u6210\u679C", "undo-2", async () => {
          restore.disabled = true;
          try {
            await this.mutate("outcome-restore", (draft) => restoreRemovedOutcome(draft, { outcomeId: outcome.id }), { expectedRevision: store.revision });
            modal.close();
          } catch (error) {
            new import_obsidian2.Notice(error.message, 9e3);
            restore.disabled = false;
          }
        });
        row.append(restore);
        modal.contentEl.append(row);
      }
    }).open();
  }
  openRetainedDrafts() {
    try {
      const drafts = Object.values(this.drafts.readFile().draftsBySessionId);
      new ReadOnlyListModal(this, "\u4FDD\u7559\u7684\u8F93\u5165\u8349\u7A3F", (modal) => {
        modal.contentEl.append(el2("p", "", "\u65E7\u8349\u7A3F\u539F\u6587\u4FDD\u7559\u5728\u8FD9\u91CC\u3002\u53EF\u4EE5\u590D\u5236\u5185\u5BB9\uFF0C\u5728\u5F53\u524D\u7F16\u8F91\u7A97\u53E3\u6062\u590D\uFF1B\u65E7\u5173\u7CFB\u8349\u7A3F\u4E0D\u4F1A\u518D\u63D0\u4EA4\u5173\u7CFB\u3002"));
        if (!drafts.length) modal.contentEl.append(el2("p", "", "\u6CA1\u6709\u4FDD\u7559\u7684\u8349\u7A3F"));
        for (const draft of drafts) {
          const row = el2("details", "tf-recovery-row");
          row.append(el2("summary", "", `${draft.value?.title || draft.recordType} \xB7 ${draft.savedAt || ""}`));
          const content = el2("textarea", "tf-retained-draft");
          content.readOnly = true;
          content.value = JSON.stringify(draft.value, null, 2);
          row.append(content, button("\u590D\u5236\u8349\u7A3F", "copy", () => navigator.clipboard.writeText(content.value).catch((error) => new import_obsidian2.Notice(error.message))));
          modal.contentEl.append(row);
        }
      }).open();
    } catch (error) {
      new import_obsidian2.Notice(`\u8349\u7A3F\u8BFB\u53D6\u5931\u8D25\uFF1A${error.message}`, 9e3);
    }
  }
  async startKeywordMount(outcome) {
    try {
      await this.keywordBridge.startMount(outcome.id);
      new import_obsidian2.Notice("\u5DF2\u9009\u4E2D\u6210\u679C\uFF0C\u8BF7\u5728 Keyword Index \u70B9\u51FB\u8981\u6302\u8F7D\u7684\u5173\u952E\u8BCD");
    } catch (error) {
      new import_obsidian2.Notice(error.message, 9e3);
    }
  }
  refreshKeywordProvider() {
    if (this.disposed || !this.keywordBridge || !window.evaCrossViewRelations || this.keywordBridge.eva === window.evaCrossViewRelations) return;
    void this.keywordBridge.refresh().catch((error) => console.warn("[TemporalFramework][keywords.provider-failed]", error.message));
  }
  async openMountedKeyword(mount) {
    try {
      const api = window.evaCrossViewRelations;
      if (!api?.openNode) throw new Error("\u8BF7\u5148\u542F\u7528 EVA Cross Relations");
      if (await api.openNode(mount.targetNodeKey) === false) throw new Error("\u6765\u6E90\u6682\u4E0D\u53EF\u7528");
    } catch (error) {
      new import_obsidian2.Notice(error.message, 9e3);
    }
  }
  openMountedNotes(mount, sourceLeaf) {
    const api = window.__keywordIndexPluginApi;
    if (!api?.getKeywordNotesForNode || !api?.openKeywordNoteAtTabEnd) return new import_obsidian2.Notice("Keyword Index \u7684 Note \u63A5\u53E3\u5C1A\u672A\u5C31\u7EEA");
    new ReadOnlyListModal(this, "\u6253\u5F00\u5BF9\u5E94 Note", (modal) => {
      const status = el2("p", "", "\u6B63\u5728\u8BFB\u53D6\u5BF9\u5E94\u7B14\u8BB0\u2026");
      modal.contentEl.append(status);
      const current = () => modal.alive && !this.disposed && window.__keywordIndexPluginApi === api;
      const open = async (note) => {
        if (!current()) return;
        try {
          const result = await api.openKeywordNoteAtTabEnd(note.path, sourceLeaf);
          if (!current()) return;
          if (result !== true) throw new Error("Note \u5DF2\u79FB\u52A8\u6216\u6682\u65F6\u65E0\u6CD5\u6253\u5F00");
          modal.close();
        } catch (error) {
          if (current()) new import_obsidian2.Notice(error.message, 9e3);
        }
      };
      Promise.resolve().then(() => api.getKeywordNotesForNode(mount.targetNodeKey)).then((result) => {
        if (!current()) return;
        const notes = uniqueKeywordNotes(result);
        status.textContent = notes.length ? "\u8BF7\u9009\u62E9\u8981\u6253\u5F00\u7684 Note" : "\u8FD9\u4E2A\u5173\u952E\u8BCD\u6682\u65E0\u5BF9\u5E94 Note";
        if (notes.length === 1) return open(notes[0]);
        for (const note of notes) modal.contentEl.append(button(`${note.name || note.basename || note.path} \u2014 ${note.path}`, "file-text", () => open(note)));
      }).catch((error) => {
        if (current()) status.textContent = `\u8BFB\u53D6\u5931\u8D25\uFF1A${error.message}`;
      });
    }).open();
  }
  async toggleOutcomeEffectiveness(outcome, effective, expectedRevision) {
    const verb = effective ? "\u8FDB\u5165" : "\u9000\u51FA";
    if (!window.confirm(`\u786E\u8BA4\u8BA9\u201C${outcome.title}\u201D${verb}\u6B63\u5728\u751F\u6548\uFF1F

\u8FD9\u662F\u4E00\u4E2A\u4EBA\u5DE5\u72B6\u6001\u5224\u5B9A\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u6210\u679C\u65E5\u671F\u3001\u91CC\u7A0B\u7891\u6216\u5C42\u7EA7\u5173\u7CFB\u3002`)) return;
    try {
      await this.mutate("outcome-effect-set", (draft) => setOutcomeEffective(draft, {
        outcomeId: outcome.id,
        effective
      }), { expectedRevision });
    } catch (error) {
      new import_obsidian2.Notice(error.message, 9e3);
    }
  }
  async mutate(reason, mutator, options2 = {}) {
    try {
      return await this.store.save((draft) => {
        migrateLocalDirections(draft);
        return mutator(draft);
      }, reason, options2);
    } catch (error) {
      console.error("[TemporalFramework][mutation.rejected]", { reason, message: error.message, stack: error.stack });
      throw error;
    }
  }
  async commitRailPlacement(framework, outcomeId, candidate, expectedRevision) {
    try {
      await this.mutate("placement-rail-adjust", (draft) => moveOutcomePlacement(draft, {
        frameworkId: framework.id,
        outcomeId,
        mode: "interval",
        startDate: candidate.startDate,
        endDateExclusive: candidate.endDateExclusive,
        dueOn: effectiveDueOn(candidate),
        declaredScale: candidate.declaredScale,
        homeTimeBoxRef: canonicalTimeBox(candidate.declaredScale, candidate.startDate, framework)
      }), { expectedRevision });
    } catch (error) {
      new import_obsidian2.Notice(error.message === "\u6570\u636E\u5DF2\u53D8\u5316" ? "\u6570\u636E\u5DF2\u53D8\u5316\uFF0C\u5DF2\u53D6\u6D88\u672C\u6B21\u62D6\u52A8" : error.message, 9e3);
      await this.getActiveView()?.renderPreservingView();
    }
  }
  async openFrameworkModal() {
    const dates = defaultFrameworkDates();
    const current = await this.store.read();
    new TemporalFormModal(this, {
      title: "\u5EFA\u7ACB\u672A\u6765\u65F6\u95F4\u6846\u67B6",
      recordType: "framework-create",
      baseRevision: current.revision,
      initial: { title: `${dates.startDate.slice(0, 4)}-${Number(dates.endDateExclusive.slice(0, 4)) - 1} \u6574\u4F53\u65F6\u95F4\u6846\u67B6`, ...dates },
      fields: [
        { key: "title", label: "\u6846\u67B6\u540D\u79F0", wide: true },
        { key: "startDate", label: "\u5F00\u59CB\u65E5\u671F", type: "date" },
        { key: "endDateExclusive", label: "\u7ED3\u675F\u8FB9\u754C\uFF08\u4E0D\u542B\u5F53\u5929\uFF09", type: "date" }
      ],
      onSubmit: async (value, session) => {
        let frameworkId;
        await this.mutate("framework-create", (draft) => {
          frameworkId = createFramework(draft, value);
        }, { expectedRevision: session.identity.baseRevision });
        const view = await this.activateView();
        view.environment.frameworkId = frameworkId;
        await view.render();
      }
    }).open();
  }
  boundaryValidation(projection, framework, value) {
    if (!value.reason?.trim()) return { valid: false, message: "\u8BF7\u586B\u5199\u8C03\u6574\u539F\u56E0\u3002", conflicts: [] };
    if (framework.startDate === value.startDate && framework.endDateExclusive === value.endDateExclusive) {
      return { valid: false, message: "\u5F00\u59CB\u548C\u7ED3\u675F\u8FB9\u754C\u5747\u672A\u53D8\u5316\u3002", conflicts: [] };
    }
    try {
      const conflicts = frameworkBoundaryConflicts(projection, framework.id, value);
      if (!conflicts.length) return { valid: true, message: "\u672A\u53D1\u73B0\u4E0E\u5DF2\u6709\u65F6\u95F4\u5185\u5BB9\u7684\u51B2\u7A81\u3002", conflicts: [] };
      return { valid: false, message: `${conflicts.length} \u9879\u5DF2\u6709\u65F6\u95F4\u5185\u5BB9\u8D85\u51FA\u5019\u9009\u8FB9\u754C\u3002`, conflicts };
    } catch (error) {
      return { valid: false, message: error.message, conflicts: [] };
    }
  }
  renderBoundaryValidation(container, result) {
    container.append(el2("strong", "tf-form-validation__summary", result.message));
    const groups = [
      ["milestone_outside", "\u6846\u67B6\u91CC\u7A0B\u7891\u8D8A\u754C"],
      ["placement_outside", "\u9636\u6BB5\u6210\u679C\u8D8A\u754C"],
      ["coverage_excluded", "\u65E0\u90E8\u7F72\u8986\u76D6\u88AB\u5B8C\u5168\u6392\u9664"],
      ["coverage_address_anomaly", "\u8986\u76D6\u5730\u5740\u5F02\u5E38"]
    ];
    for (const [type, title] of groups) {
      const items = (result.conflicts || []).filter((item) => item.type === type);
      if (!items.length) continue;
      const group = el2("section", "tf-boundary-conflict-group");
      group.append(el2("h4", "tf-boundary-conflict-group__title", `${title} \xB7 ${items.length}`));
      for (const item of items) {
        const row = el2("div", "tf-boundary-conflict-item");
        const direction = item.type === "milestone_outside" ? `\u91CC\u7A0B\u7891\u65E5\u671F ${item.targetDate} \u4E0D\u5728\u65B0\u8FB9\u754C\u5185` : item.direction === "left" ? "\u65E9\u4E8E\u65B0\u8D77\u70B9" : item.direction === "right" ? "\u665A\u4E8E\u65B0\u7EC8\u70B9" : item.direction === "both" ? "\u8DE8\u8D8A\u4E24\u4FA7\u8FB9\u754C" : "\u5730\u5740\u65E0\u6CD5\u89C4\u8303\u89E3\u6790";
        row.append(
          el2("strong", "tf-boundary-conflict-item__label", item.label),
          el2("span", "tf-boundary-conflict-item__range", item.startDate && item.endDateExclusive ? `${dateRange(item.startDate, item.endDateExclusive)} \xB7 ${direction}` : direction)
        );
        group.append(row);
      }
      container.append(group);
    }
  }
  async openFrameworkBoundaryModal(frameworkId) {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    const framework = projection.frameworksById[frameworkId];
    if (!framework || framework.status !== "active") return new import_obsidian2.Notice("\u627E\u4E0D\u5230\u53EF\u8C03\u6574\u7684\u65F6\u95F4\u6846\u67B6", 9e3);
    new TemporalFormModal(this, {
      title: "\u8C03\u6574\u65F6\u95F4\u6846\u67B6\u8FB9\u754C",
      message: "\u975E\u7834\u574F\u6027\u8C03\u6574\uFF1A\u53EA\u6539\u53D8\u6846\u67B6\u9996\u672B\u8FB9\u754C\uFF0C\u4E0D\u79FB\u52A8\u3001\u4E0D\u88C1\u526A\u3001\u4E0D\u5220\u9664\u5DF2\u6709\u6210\u679C\u6216\u5386\u53F2\u8BB0\u5F55\u3002\u5DF2\u6709\u65F6\u95F4\u5185\u5BB9\u4E00\u65E6\u843D\u5230\u65B0\u8FB9\u754C\u4E4B\u5916\uFF0C\u672C\u6B21\u4FDD\u5B58\u4F1A\u88AB\u963B\u6B62\u3002",
      recordType: "framework-boundary-revise",
      recordId: framework.id,
      baseRevision: store.revision,
      initial: { startDate: framework.startDate, endDateExclusive: framework.endDateExclusive, reason: "" },
      fields: [
        { key: "startDate", label: "\u5F00\u59CB\u65E5\u671F", type: "date" },
        { key: "endDateExclusive", label: "\u7ED3\u675F\u8FB9\u754C\uFF08\u4E0D\u542B\u5F53\u5929\uFF09", type: "date" },
        { key: "reason", label: "\u8C03\u6574\u539F\u56E0", type: "textarea", rows: 3, wide: true, placeholder: "\u8BF4\u660E\u4E3A\u4EC0\u4E48\u8981\u6269\u5927\u6216\u6536\u7F29\u6574\u4F53\u65F6\u95F4\u6846\u67B6" }
      ],
      validate: (value) => this.boundaryValidation(projection, framework, value),
      renderValidation: (container, result) => this.renderBoundaryValidation(container, result),
      submitLabel: "\u4FDD\u5B58\u65B0\u8FB9\u754C",
      onSubmit: async (value, session) => {
        await this.mutate("framework-boundary-revise", (draft) => reviseFrameworkBoundary(draft, { frameworkId, ...value }), { expectedRevision: session.identity.baseRevision });
        const view = this.getActiveView();
        if (view?.environment.frameworkId === frameworkId) view.environment.timePath = [];
        await view?.renderPreservingView();
      }
    }).open();
  }
  async openMembershipExitModal(frameworkId, membershipId) {
    const { store, projection } = await this.projectionFor(frameworkId);
    const membership = projection.membershipsById[membershipId];
    const blockers = membershipExitBlockers(projection, membershipId);
    if (blockers.length) return new import_obsidian2.Notice(blockers.map((blocker) => blocker.message).join("\uFF1B"), 9e3);
    new ConfirmationModal(
      this,
      "\u79FB\u51FA\u65F6\u95F4\u6846\u67B6",
      `\u786E\u8BA4\u79FB\u51FA\u201C${membership.lastKnownLabel}\u201D\uFF1F\u53EF\u4ECE\u201C\u5DF2\u79FB\u51FA\u65B9\u5411\u201D\u6062\u590D\u3002`,
      () => this.mutate("membership-exit", (draft) => exitMembership(draft, { membershipId }), { expectedRevision: store.revision })
    ).open();
  }
  async openFrameworkItemModal(frameworkId, item = null) {
    const { store, projection, framework } = await this.projectionFor(frameworkId);
    if (!framework || framework.status !== "active") return new import_obsidian2.Notice("\u627E\u4E0D\u5230\u5F53\u524D\u65F6\u95F4\u6846\u67B6", 9e3);
    if (item && projection.frameworkItemsById[item.id]?.status !== "active") return new import_obsidian2.Notice("\u6846\u67B6\u6761\u76EE\u5DF2\u7ECF\u505C\u7528\u6216\u4E0D\u5B58\u5728", 9e3);
    new TemporalFormModal(this, {
      title: item ? "\u7F16\u8F91\u6846\u67B6\u6761\u76EE" : "\u65B0\u5EFA\u6846\u67B6\u6761\u76EE",
      message: "\u6846\u67B6\u6761\u76EE\u4E0D\u8BBE\u7C7B\u578B\uFF0C\u7528\u540D\u79F0\u548C\u8BF4\u660E\u8868\u8FBE\u4F60\u7684\u4E0A\u5C42\u610F\u56FE\u3002",
      recordType: item ? "framework-item-revise" : "framework-item-create",
      recordId: item?.id || frameworkId,
      baseRevision: store.revision,
      baseHash: hashValue(item || { frameworkId }),
      initial: { title: item?.title || "", description: item?.description || "" },
      fields: [
        { key: "title", label: "\u6846\u67B6\u6761\u76EE", wide: true, placeholder: "\u4F8B\u5982\uFF1A\u5EFA\u7ACB\u67D0\u9879\u957F\u671F\u80FD\u529B" },
        { key: "description", label: "\u6574\u4F53\u610F\u4E49", type: "textarea", rows: 4, wide: true, placeholder: "\u8BF4\u660E\u5B83\u4E3A\u4EC0\u4E48\u5B58\u5728\uFF0C\u4EE5\u53CA\u5E0C\u671B\u5F62\u6210\u4EC0\u4E48\u6574\u4F53\u5C40\u9762" }
      ],
      validate: (value) => ({ valid: Boolean(String(value.title || "").trim()), message: String(value.title || "").trim() ? "\u53EF\u4EE5\u4FDD\u5B58" : "\u8BF7\u586B\u5199\u6846\u67B6\u6761\u76EE\u540D\u79F0" }),
      onSubmit: async (value, session) => {
        await this.mutate(item ? "framework-item-revise" : "framework-item-create", (draft) => {
          if (item) reviseFrameworkItem(draft, { frameworkItemId: item.id, ...value });
          else createFrameworkItem(draft, { frameworkId, ...value });
        }, { expectedRevision: session.identity.baseRevision });
        await this.getActiveView()?.renderPreservingView();
      }
    }).open();
  }
  async openArchiveFrameworkItemModal(item) {
    const store = await this.store.read();
    new ConfirmationModal(
      this,
      "\u505C\u7528\u6846\u67B6\u6761\u76EE",
      `\u786E\u8BA4\u505C\u7528\u201C${item.title}\u201D\uFF1F`,
      () => this.mutate("framework-item-archive", (draft) => archiveFrameworkItem(draft, { frameworkItemId: item.id }), { expectedRevision: store.revision })
    ).open();
  }
  async openFrameworkMilestoneModal(frameworkItemId, milestone = null) {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    const item = projection.frameworkItemsById[frameworkItemId];
    if (!item || item.status !== "active") return new import_obsidian2.Notice("\u6846\u67B6\u6761\u76EE\u5DF2\u7ECF\u505C\u7528\u6216\u4E0D\u5B58\u5728", 9e3);
    const framework = projection.frameworksById[item.frameworkId];
    new TemporalFormModal(this, {
      title: milestone ? "\u7F16\u8F91\u6846\u67B6\u91CC\u7A0B\u7891" : "\u65B0\u589E\u6846\u67B6\u91CC\u7A0B\u7891",
      message: `\u53E5\u5F0F\u56FA\u5B9A\u4E3A\u201C\u65E5\u671F\uFF0C\u6211\u5E94\u8BE5\u80FD\u591F\u8FBE\u6210\u2026\u2026\u201D\u3002\u65E5\u671F\u5FC5\u987B\u5728 ${framework.startDate} \u81F3 ${addDays(framework.endDateExclusive, -1)} \u5185\u3002`,
      recordType: milestone ? "framework-milestone-revise" : "framework-milestone-create",
      recordId: milestone?.id || item.id,
      baseRevision: store.revision,
      baseHash: hashValue(milestone || item),
      initial: { targetDate: milestone?.targetDate || localDate(), achievement: milestone?.achievement || "" },
      fields: [
        { key: "targetDate", label: "\u76EE\u6807\u65E5\u671F", type: "date" },
        { key: "achievement", label: "\u6211\u5E94\u8BE5\u80FD\u591F\u8FBE\u6210", type: "textarea", rows: 4, wide: true, placeholder: "\u586B\u5199\u53EF\u5224\u65AD\u7684\u9636\u6BB5\u6027\u5C40\u9762\u6216\u80FD\u529B" }
      ],
      validate: (value) => {
        const achievement = String(value.achievement || "").trim();
        const inside = compareDate(value.targetDate, framework.startDate) >= 0 && compareDate(value.targetDate, framework.endDateExclusive) < 0;
        return { valid: Boolean(achievement && inside), message: !achievement ? "\u8BF7\u586B\u5199\u8FBE\u6210\u5185\u5BB9" : inside ? "\u53EF\u4EE5\u4FDD\u5B58" : "\u65E5\u671F\u8D85\u51FA\u65F6\u95F4\u6846\u67B6\u8FB9\u754C" };
      },
      onSubmit: async (value, session) => {
        await this.mutate(milestone ? "framework-milestone-revise" : "framework-milestone-create", (draft) => {
          if (milestone) reviseFrameworkMilestone(draft, { milestoneId: milestone.id, ...value });
          else createFrameworkMilestone(draft, { frameworkItemId: item.id, ...value });
        }, { expectedRevision: session.identity.baseRevision });
        await this.getActiveView()?.renderPreservingView();
      }
    }).open();
  }
  async openArchiveFrameworkMilestoneModal(milestone) {
    const store = await this.store.read();
    new ConfirmationModal(
      this,
      "\u505C\u7528\u6846\u67B6\u91CC\u7A0B\u7891",
      `\u786E\u8BA4\u505C\u7528\u201C${frameworkMilestoneSentence(milestone)}\u201D\uFF1F`,
      () => this.mutate("framework-milestone-archive", (draft) => archiveFrameworkMilestone(draft, { milestoneId: milestone.id }), { expectedRevision: store.revision })
    ).open();
  }
  async openMembershipAssignmentModal(frameworkId, membershipId) {
    const { store, projection } = await this.projectionFor(frameworkId);
    const membership = projection.membershipsById[membershipId];
    if (!membership || membership.status !== "active") return new import_obsidian2.Notice("\u4E0A\u5C42\u7EA7\u65B9\u5411\u4E0D\u5728\u5F53\u524D\u65F6\u95F4\u6846\u67B6\u4E2D", 9e3);
    const items = activeValues2(projection.frameworkItemsById).filter((item) => item.frameworkId === frameworkId);
    new TemporalFormModal(this, {
      title: "\u8C03\u6574\u6846\u67B6\u6761\u76EE\u5F52\u5C5E",
      message: "\u5F52\u5C5E\u6539\u53D8\u4E0D\u4F1A\u79FB\u52A8\u6216\u590D\u5236\u6210\u679C\u3002\u82E5\u65B9\u5411\u6216\u5176\u6210\u679C\u4ECD\u6709\u5173\u8054\u7684\u6846\u67B6\u91CC\u7A0B\u7891\uFF0C\u5FC5\u987B\u5148\u89E3\u9664\uFF0C\u907F\u514D\u4EA7\u751F\u8DE8\u6846\u67B6\u542B\u4E49\u3002",
      recordType: "membership-framework-item-assign",
      recordId: membership.id,
      baseRevision: store.revision,
      baseHash: hashValue(membership),
      initial: { frameworkItemId: membership.frameworkItemId || "" },
      fields: [{ key: "frameworkItemId", label: "\u6846\u67B6\u6761\u76EE", type: "select", wide: true, options: [["", "\u672A\u5F52\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411"], ...items.map((item) => [item.id, item.title])] }],
      validate: (value) => ({ valid: (value.frameworkItemId || null) !== (membership.frameworkItemId || null), message: (value.frameworkItemId || null) !== (membership.frameworkItemId || null) ? "\u53EF\u4EE5\u8C03\u6574" : "\u5F52\u5C5E\u6CA1\u6709\u53D8\u5316" }),
      onSubmit: async (value, session) => this.commitMembershipAssignment(frameworkId, membership.id, value.frameworkItemId || null, session.identity.baseRevision)
    }).open();
  }
  async commitMembershipAssignment(frameworkId, membershipId, frameworkItemId, expectedRevision) {
    try {
      await this.mutate("membership-framework-item-assign", (draft) => assignMembershipFrameworkItem(draft, { membershipId, frameworkItemId }), { expectedRevision });
      await this.getActiveView()?.renderPreservingView();
    } catch (error) {
      new import_obsidian2.Notice(error.message, 9e3);
      await this.getActiveView()?.renderPreservingView();
      throw error;
    }
  }
  bindingTargetLabel(projection, targetType, targetId) {
    if (targetType === "outcome") return `\u6210\u679C \xB7 ${projection.outcomesById[targetId]?.title || "\u5931\u8054\u6210\u679C"}`;
    const membership = projection.membershipsById[targetId];
    return `${"\u4E0A\u5C42\u7EA7\u65B9\u5411"} \xB7 ${membership?.lastKnownLabel || "\u672A\u77E5\u65B9\u5411"}`;
  }
  async openMilestoneBindingModal(frameworkId, fixedTargetType = null, fixedTargetId = null, fixedMilestoneId = null) {
    const { store, projection } = await this.projectionFor(frameworkId);
    const fixedMilestone = fixedMilestoneId ? projection.frameworkMilestonesById[fixedMilestoneId] : null;
    const fixedTarget = fixedTargetType === "outcome" ? projection.outcomesById[fixedTargetId] : fixedTargetType === "membership" ? projection.membershipsById[fixedTargetId] : null;
    const membership = fixedTargetType === "outcome" ? projection.membershipsById[fixedTarget?.membershipId] : fixedTargetType === "membership" ? fixedTarget : null;
    const frameworkItemId = fixedMilestone?.frameworkItemId || membership?.frameworkItemId || null;
    if (!frameworkItemId) return new import_obsidian2.Notice("\u8BF7\u5148\u628A\u6240\u5C5E\u4E0A\u5C42\u7EA7\u65B9\u5411\u5F52\u5230\u4E00\u4E2A\u6846\u67B6\u6761\u76EE\uFF0C\u518D\u5173\u8054\u91CC\u7A0B\u7891", 9e3);
    const milestones = activeValues2(projection.frameworkMilestonesById).filter((item) => item.frameworkItemId === frameworkItemId);
    if (!milestones.length) return new import_obsidian2.Notice("\u8BE5\u6846\u67B6\u6761\u76EE\u8FD8\u6CA1\u6709\u53EF\u5173\u8054\u7684\u91CC\u7A0B\u7891", 9e3);
    const assignedMemberships = activeValues2(projection.membershipsById).filter((item) => item.frameworkId === frameworkId && item.frameworkItemId === frameworkItemId);
    const targetOptions = [];
    for (const item of assignedMemberships) {
      targetOptions.push([`membership:${item.id}`, `${"\u4E0A\u5C42\u7EA7\u65B9\u5411"} \xB7 ${item.lastKnownLabel}`]);
      for (const outcome of activeValues2(projection.outcomesById).filter((candidate) => candidate.membershipId === item.id)) targetOptions.push([`outcome:${outcome.id}`, `  \u6210\u679C \xB7 ${outcome.title}`]);
    }
    const initialTargetKey = fixedTargetType && fixedTargetId ? `${fixedTargetType}:${fixedTargetId}` : targetOptions[0]?.[0] || "";
    new TemporalFormModal(this, {
      title: "\u5173\u8054\u6846\u67B6\u91CC\u7A0B\u7891",
      message: "\u6BCF\u4E2A\u65B9\u5411\u6216\u6210\u679C\u6700\u591A\u53EA\u6709\u4E00\u5219\u6709\u6548\u91CC\u7A0B\u7891\u4F4D\u7F6E\u3002\u6210\u679C\u4E0D\u590D\u5236\uFF0C\u6267\u884C\u7236\u5B50\u6811\u4E5F\u4E0D\u4F1A\u6539\u53D8\u3002",
      recordType: "framework-milestone-bind",
      recordId: fixedTargetId || fixedMilestoneId || frameworkItemId,
      baseRevision: store.revision,
      baseHash: hashValue({ frameworkItemId, fixedTargetType, fixedTargetId, fixedMilestoneId }),
      initial: { milestoneId: fixedMilestoneId || milestones[0].id, targetKey: initialTargetKey },
      fields: [
        ...fixedMilestoneId ? [] : [{ key: "milestoneId", label: "\u6846\u67B6\u91CC\u7A0B\u7891", type: "select", wide: true, options: milestones.map((item) => [item.id, frameworkMilestoneSentence(item)]) }],
        ...fixedTargetType ? [] : [{ key: "targetKey", label: "\u5173\u8054\u8282\u70B9", type: "select", wide: true, options: targetOptions }]
      ],
      validate: (value) => ({ valid: Boolean(value.milestoneId && value.targetKey), message: value.milestoneId && value.targetKey ? "\u53EF\u4EE5\u5173\u8054" : "\u8BF7\u9009\u62E9\u91CC\u7A0B\u7891\u548C\u5173\u8054\u8282\u70B9" }),
      submitLabel: "\u5EFA\u7ACB\u5173\u8054",
      submitIcon: "link-2",
      onSubmit: async (value, session) => {
        const [targetType, targetId] = String(value.targetKey).split(":", 2);
        await this.mutate("framework-milestone-bind", (draft) => bindFrameworkMilestone(draft, { milestoneId: value.milestoneId, targetType, targetId }), { expectedRevision: session.identity.baseRevision });
        await this.getActiveView()?.renderPreservingView();
      }
    }).open();
  }
  async openUnbindMilestoneModal(binding) {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    const milestone = projection.frameworkMilestonesById[binding.milestoneId];
    new TemporalFormModal(this, {
      title: "\u89E3\u9664\u6846\u67B6\u91CC\u7A0B\u7891\u5173\u8054",
      message: `${this.bindingTargetLabel(projection, binding.targetType, binding.targetId)} \u5C06\u4E0D\u518D\u5B9A\u4F4D\u5230\u201C${milestone ? frameworkMilestoneSentence(milestone) : "\u5931\u8054\u91CC\u7A0B\u7891"}\u201D\u3002\u6210\u679C\u548C\u5386\u53F2\u8BB0\u5F55\u4E0D\u4F1A\u5220\u9664\u3002`,
      recordType: "framework-milestone-unbind",
      recordId: binding.id,
      baseRevision: store.revision,
      baseHash: hashValue(binding),
      initial: { reason: "" },
      fields: [{ key: "reason", label: "\u89E3\u9664\u539F\u56E0", type: "textarea", rows: 3, wide: true }],
      submitLabel: "\u89E3\u9664\u5173\u8054",
      submitIcon: "unlink",
      validate: (value) => ({ valid: Boolean(String(value.reason || "").trim()), message: String(value.reason || "").trim() ? "\u53EF\u4EE5\u89E3\u9664" : "\u8BF7\u586B\u5199\u89E3\u9664\u539F\u56E0" }),
      onSubmit: async (value, session) => {
        await this.mutate("framework-milestone-unbind", (draft) => unbindFrameworkMilestone(draft, { bindingId: binding.id, reason: value.reason }), { expectedRevision: session.identity.baseRevision });
        await this.getActiveView()?.renderPreservingView();
      }
    }).open();
  }
  async projectionFor(frameworkId) {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    return { store, projection, framework: projection.frameworksById[frameworkId] };
  }
  async openCustomFrameModal(frameworkId, frame = null, sourceView = null) {
    const { store, projection } = await this.projectionFor(frameworkId);
    if (frame) {
      frame = projection.customFramesById[frame.id];
      if (!frame || frame.status !== "active") return new import_obsidian2.Notice("\u65F6\u95F4\u5E27\u5DF2\u5F52\u6863\u6216\u4E0D\u5B58\u5728");
    }
    new TemporalFormModal(this, {
      title: frame ? "\u7F16\u8F91\u65F6\u95F4\u5E27" : "\u65B0\u5EFA\u65F6\u95F4\u5E27",
      modalClass: "is-custom-frame-modal",
      message: "\u65F6\u95F4\u63CF\u8FF0\u53EF\u4EE5\u586B\u5199\u201C11\u670815\u65E5\u523012\u6708\u521D\u201D\u6216\u201C\u9A8C\u6536\u51C6\u5907\u9636\u6BB5\u201D\uFF0C\u65E0\u9700\u7CBE\u786E\u65E5\u671F\u3002",
      recordType: "custom-frame-edit",
      recordId: frame?.id || frameworkId,
      baseRevision: store.revision,
      baseHash: hashValue(frame || { frameworkId }),
      initial: { title: frame?.title || "", timeDescription: frame?.timeDescription || "", description: frame?.description || "" },
      fields: [
        { key: "title", label: "\u5E27\u540D\u79F0", wide: true },
        { key: "timeDescription", label: "\u65F6\u95F4\u63CF\u8FF0\uFF08\u53EF\u9009\uFF09", wide: true, placeholder: "11\u670815\u65E5\u523012\u6708\u521D" },
        { key: "description", label: "\u9636\u6BB5\u8BF4\u660E\uFF08\u53EF\u9009\uFF09", type: "textarea", rows: 4, wide: true }
      ],
      validate: (value) => ({ valid: Boolean(value.title.trim()), message: value.title.trim() ? "\u4FDD\u5B58\u540E\u53EF\u5173\u8054\u6210\u679C" : "\u8BF7\u586B\u5199\u5E27\u540D\u79F0" }),
      onSubmit: async (value, session) => {
        let id = frame?.id;
        await this.mutate(frame ? "custom-frame-revise" : "custom-frame-create", (draft) => {
          if (frame) reviseCustomFrame(draft, { frameId: frame.id, ...value });
          else id = createCustomFrame(draft, { frameworkId, ...value });
        }, { expectedRevision: session.identity.baseRevision });
        if (sourceView && !sourceView.customFramesClosed && id) {
          sourceView.customFrameSelection.set(frameworkId, id);
          try {
            await sourceView.renderPreservingView();
          } catch (error) {
            console.warn("[TemporalFramework][custom-frame.refresh-failed]", { frameId: id, message: error.message });
            new import_obsidian2.Notice("\u65F6\u95F4\u5E27\u5DF2\u4FDD\u5B58\uFF0C\u754C\u9762\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u70B9\u51FB\u5237\u65B0\u3002", 9e3);
          }
        }
      }
    }).open();
  }
  async openCustomFrameBindingModal(frameId, sourceView) {
    const store = await this.store.read(), projection = projectLocalDirections(store), frame = projection.customFramesById[frameId];
    if (!frame || frame.status !== "active") return new import_obsidian2.Notice("\u65F6\u95F4\u5E27\u5DF2\u5F52\u6863\u6216\u4E0D\u5B58\u5728");
    const linked = new Set((customFrameBindingIndex(projection).get(frameId) || []).map((b) => b.outcomeId));
    const entries = activeValues2(projection.outcomesById).filter((o) => o.frameworkId === frame.frameworkId && projection.membershipsById[o.membershipId]?.status === "active").map((o) => ({ id: o.id, label: `${projection.membershipsById[o.membershipId]?.lastKnownLabel || ""} / ${sourceView.outcomePathLabel(projection, o.id)}`, linked: linked.has(o.id) })).sort((a, b) => a.label.localeCompare(b.label, "zh-CN") || a.id.localeCompare(b.id));
    new TemporalFormModal(this, {
      title: `\u5173\u8054\u6210\u679C \xB7 ${frame.title}`,
      modalClass: "is-custom-frame-modal",
      recordType: "custom-frame-bind",
      recordId: frameId,
      baseRevision: store.revision,
      baseHash: hashValue({ frame, revision: store.revision }),
      initial: { outcomeIds: [], scope: "self" },
      message: "\u5173\u8054\u540C\u4E00\u4EFD\u6210\u679C\uFF0C\u4E0D\u590D\u5236\u6B63\u6587\u3002\u5DF2\u5173\u8054\u7684\u7236\u6210\u679C\u4ECD\u53EF\u9009\uFF0C\u7528\u4E8E\u8865\u5145\u5176\u5F53\u524D\u5B50\u6210\u679C\u3002",
      fields: [{ key: "outcomeIds", label: "\u9009\u62E9\u6210\u679C\uFF08\u53EF\u591A\u9009\uFF09", wide: true, render: (value, onChange) => {
        const root = el2("div", "tf-custom-picker"), selected = new Set(value || []);
        const input = el2("input", "tf-input");
        input.placeholder = "\u641C\u7D22\u6210\u679C\u540D\u79F0\u3001\u65B9\u5411\u6216\u4E0A\u7EA7\u8DEF\u5F84";
        input.setAttribute("aria-label", input.placeholder);
        const summary = el2("div", "tf-custom-summary"), list = el2("div", "tf-custom-picker-list"), pager = el2("div", "tf-custom-actions");
        let page = 0;
        const draw = () => {
          const query = input.value.trim().toLocaleLowerCase(), matches = entries.filter((o) => o.label.toLocaleLowerCase().includes(query));
          page = Math.max(0, Math.min(page, Math.ceil(matches.length / 60) - 1));
          list.replaceChildren();
          pager.replaceChildren();
          summary.textContent = `\u5DF2\u9009 ${selected.size} \xB7 \u5339\u914D ${matches.length} \u4E2A\u6210\u679C`;
          for (const entry of matches.slice(page * 60, (page + 1) * 60)) {
            const row = el2("label", "tf-custom-picker-row"), check = el2("input");
            check.type = "checkbox";
            check.checked = selected.has(entry.id);
            check.addEventListener("change", () => {
              check.checked ? selected.add(entry.id) : selected.delete(entry.id);
              onChange([...selected]);
              summary.textContent = `\u5DF2\u9009 ${selected.size} \xB7 \u5339\u914D ${matches.length} \u4E2A\u6210\u679C`;
            });
            row.append(check, el2("span", "", entry.label));
            if (entry.linked) row.append(el2("small", "", "\u5DF2\u5173\u8054"));
            list.append(row);
          }
          for (const [delta, label] of [[-1, "\u4E0A\u4E00\u9875"], [1, "\u4E0B\u4E00\u9875"]]) {
            const b = button(label, "", () => {
              page += delta;
              draw();
            });
            b.disabled = page + delta < 0 || (page + delta) * 60 >= matches.length;
            pager.append(b);
          }
          pager.append(el2("span", "", `${page + 1} / ${Math.max(1, Math.ceil(matches.length / 60))}`));
        };
        input.addEventListener("input", () => {
          page = 0;
          draw();
        });
        root.append(input, summary, list, pager);
        draw();
        return root;
      } }, { key: "scope", label: "\u5173\u8054\u8303\u56F4", type: "select", wide: true, options: [["self", "\u4EC5\u9009\u4E2D\u7684\u6210\u679C"], ["subtree", "\u9009\u4E2D\u6210\u679C\u53CA\u5176\u5F53\u524D\u5B50\u6210\u679C"]] }],
      validate: (value) => {
        try {
          const ids = expandCustomFrameSelection(projection, frame.frameworkId, value.outcomeIds, value.scope === "subtree");
          const count = ids.filter((id) => !linked.has(id)).length;
          return { valid: count > 0, message: count ? `\u5C06\u65B0\u589E ${count} \u4E2A\u5173\u8054\uFF1B\u4EE5\u540E\u65B0\u5EFA\u7684\u5B50\u6210\u679C\u4E0D\u4F1A\u81EA\u52A8\u52A0\u5165\u3002` : "\u8BF7\u9009\u62E9\u5C1A\u672A\u5173\u8054\u7684\u6210\u679C\uFF0C\u6216\u9009\u62E9\u7236\u6210\u679C\u5E76\u5305\u542B\u5F53\u524D\u5B50\u6210\u679C\u3002" };
        } catch (error) {
          return { valid: false, message: error.message };
        }
      },
      onSubmit: (value, session) => this.mutate("custom-frame-bind", (draft) => bindCustomFrameOutcomes(draft, { frameId, outcomeIds: value.outcomeIds, includeDescendants: value.scope === "subtree" }), { expectedRevision: session.identity.baseRevision })
    }).open();
  }
  async openCustomFrameOutcomeModal(frameId) {
    const store = await this.store.read(), projection = projectLocalDirections(store), frame = projection.customFramesById[frameId];
    if (!frame || frame.status !== "active") return new import_obsidian2.Notice("\u65F6\u95F4\u5E27\u5DF2\u5F52\u6863\u6216\u4E0D\u5B58\u5728");
    const directions = activeValues2(projection.membershipsById).filter((d) => d.frameworkId === frame.frameworkId);
    if (!directions.length) return new import_obsidian2.Notice("\u8BF7\u5148\u5728\u9876\u90E8\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411\uFF0C\u518D\u4E3A\u65F6\u95F4\u5E27\u521B\u5EFA\u6210\u679C\u3002");
    new TemporalFormModal(this, {
      title: `\u65B0\u5EFA\u6210\u679C \xB7 ${frame.title}`,
      modalClass: "is-custom-frame-modal",
      message: "\u521B\u5EFA\u540E\u52A0\u5165\u5F53\u524D\u5E27\uFF0C\u6682\u4E0D\u5B89\u6392\u7CBE\u786E\u65E5\u671F\u3002\u9700\u8981\u65F6\u53EF\u5728\u6210\u679C\u5361\u7247\u4E0A\u8BBE\u7F6E\u6392\u671F\u3002",
      recordType: "custom-frame-outcome",
      recordId: frameId,
      baseRevision: store.revision,
      baseHash: hashValue(frame),
      initial: { membershipId: directions[0].id, title: "", acceptance: "" },
      fields: [
        { key: "membershipId", label: "\u6240\u5C5E\u65B9\u5411", type: "select", wide: true, options: directions.map((d) => [d.id, d.lastKnownLabel]) },
        { key: "title", label: "\u6210\u679C\u540D\u79F0", wide: true },
        { key: "acceptance", label: "\u9A8C\u6536\u6761\u4EF6", type: "textarea", rows: 3, wide: true }
      ],
      validate: (value) => ({ valid: Boolean(value.title.trim()), message: value.title.trim() ? "\u521B\u5EFA\u6210\u679C\u5E76\u5173\u8054\u5230\u5F53\u524D\u5E27" : "\u8BF7\u586B\u5199\u6210\u679C\u540D\u79F0" }),
      onSubmit: (value, session) => this.mutate("custom-frame-outcome-create", (draft) => {
        const id = createOutcome(draft, { frameworkId: frame.frameworkId, ...value });
        bindCustomFrameOutcomes(draft, { frameId, outcomeIds: [id] });
      }, { expectedRevision: session.identity.baseRevision })
    }).open();
  }
  async openOutcomeModal(frameworkId, context = {}) {
    const { store, projection, framework } = await this.projectionFor(frameworkId);
    const memberships = activeValues2(projection.membershipsById).filter((item) => item.frameworkId === frameworkId);
    if (!memberships.length) return new import_obsidian2.Notice("\u8BF7\u5148\u5728\u5F53\u524D\u6846\u67B6\u65B0\u589E\u4E0A\u5C42\u7EA7\u65B9\u5411");
    const membershipId = context.membershipId || memberships[0].id;
    const box = context.box || null;
    const parent = context.parentId ? projection.outcomesById[context.parentId] : null;
    const parentPlacement = parent ? outcomePlacement(projection, parent.id) : null;
    if (context.parentId && !parentPlacement) return new import_obsidian2.Notice("\u8BF7\u5148\u7ED9\u4E0A\u7EA7\u6210\u679C\u5B89\u6392\u65F6\u95F4\uFF0C\u518D\u5411\u4E0B\u5206\u89E3");
    const initial = {
      membershipId,
      title: "",
      acceptance: "",
      outcomeKind: "outcome",
      declaredScale: parentPlacement ? nextFinerScale(parentPlacement.declaredScale) : box?.scale || "quarter",
      startDate: parentPlacement?.startDate || box?.startDate || framework.startDate,
      endDateExclusive: parentPlacement?.endDateExclusive || box?.endDateExclusive || framework.endDateExclusive,
      dueOn: parentPlacement ? addDays(parentPlacement.endDateExclusive, -1) : box ? addDays(box.endDateExclusive, -1) : ""
    };
    new TemporalFormModal(this, {
      title: context.parentId ? "\u65B0\u589E\u4E0B\u4E00\u5C42\u9636\u6BB5\u6210\u679C" : "\u65B0\u589E\u9636\u6BB5\u6210\u679C",
      modalClass: "is-outcome-modal",
      message: context.parentId ? `\u65B0\u6210\u679C\u5148\u7EE7\u627F\u4E0A\u7EA7\u201C${parent.title}\u201D\u7684\u5B8C\u6574\u65F6\u95F4\u533A\u95F4\uFF0C\u4FDD\u5B58\u540E\u53EF\u76F4\u63A5\u5728\u7236\u8F68\u9053\u4E0A\u62D6\u52A8\u7EC6\u5206\u3002` : "",
      recordType: "outcome-create",
      recordId: context.parentId || box?.id || frameworkId,
      baseRevision: store.revision,
      baseHash: hashValue({ frameworkId, membershipId, parentId: context.parentId || null, boxId: box?.id || null }),
      initial,
      fields: [
        ...context.membershipId ? [] : [{ key: "membershipId", label: "\u6240\u5C5E\u65B9\u5411", type: "select", wide: true, options: memberships.map((item) => [item.id, `${"\u4E0A\u5C42\u7EA7\u65B9\u5411"} \xB7 ${item.lastKnownLabel}`]) }],
        { key: "title", label: "\u9636\u6BB5\u6210\u679C", wide: true, placeholder: "\u7528\u53EF\u9A8C\u6536\u7684\u7ED3\u679C\u63CF\u8FF0" },
        { key: "acceptance", label: "\u9A8C\u6536\u6761\u4EF6", type: "textarea", rows: 3, wide: true },
        ...context.parentId ? [] : [
          { key: "declaredScale", label: "\u5B9A\u951A\u5C3A\u5EA6", type: "select", options: TIME_SCALES.map((scale) => [scale, SCALE_LABELS[scale]]) },
          { key: "startDate", label: "\u5F00\u59CB\u65E5\u671F", type: "date" },
          { key: "endDateExclusive", label: "\u7ED3\u675F\u8FB9\u754C\uFF08\u4E0D\u542B\u5F53\u5929\uFF09", type: "date" },
          { key: "dueOn", label: "\u76EE\u6807\u5B8C\u6210\u65E5", type: "date" }
        ]
      ],
      onSubmit: async (value, session) => {
        await this.mutate("outcome-create-and-place", (draft) => {
          const outcomeId = createOutcome(draft, {
            frameworkId,
            membershipId: context.membershipId || value.membershipId,
            title: value.title,
            acceptance: value.acceptance,
            outcomeKind: value.outcomeKind,
            outlineParentId: context.parentId || null
          });
          placeOutcome(draft, {
            frameworkId,
            outcomeId,
            mode: "interval",
            startDate: value.startDate,
            endDateExclusive: value.endDateExclusive,
            dueOn: value.dueOn || null,
            declaredScale: value.declaredScale,
            homeTimeBoxRef: canonicalTimeBox(value.declaredScale, value.startDate, framework)
          });
        }, { expectedRevision: session.identity.baseRevision });
      }
    }).open();
  }
  async openPlacementModal(frameworkId, context = {}) {
    const { store, projection, framework } = await this.projectionFor(frameworkId);
    const outcomes = activeValues2(projection.outcomesById).filter((item) => item.frameworkId === frameworkId);
    const eligible = context.outcomeId ? outcomes.filter((item) => item.id === context.outcomeId) : outcomes.filter((item) => !outcomePlacement(projection, item.id));
    if (!eligible.length) return new import_obsidian2.Notice(context.outcomeId ? "\u627E\u4E0D\u5230\u8FD9\u4E2A\u6210\u679C" : "\u6CA1\u6709\u5C1A\u672A\u5B89\u6392\u7684\u6210\u679C");
    const existing = context.outcomeId ? outcomePlacement(projection, context.outcomeId) : null;
    const box = context.box;
    const initial = {
      outcomeId: context.outcomeId || eligible[0].id,
      declaredScale: box?.scale || existing?.declaredScale || "quarter",
      startDate: box?.startDate || existing?.startDate || framework.startDate,
      endDateExclusive: box?.endDateExclusive || existing?.endDateExclusive || framework.endDateExclusive,
      dueOn: existing?.dueOn || (box ? addDays(box.endDateExclusive, -1) : "")
    };
    new TemporalFormModal(this, {
      title: existing ? "\u8C03\u6574\u9636\u6BB5\u6210\u679C\u5B89\u6392" : "\u5B89\u6392\u5DF2\u6709\u9636\u6BB5\u6210\u679C",
      recordType: existing ? "placement-move" : "placement-create",
      recordId: context.outcomeId || box?.id || frameworkId,
      baseRevision: store.revision,
      baseHash: hashValue(existing || { frameworkId, outcomeId: context.outcomeId || null, boxId: box?.id || null }),
      initial,
      fields: [
        ...context.outcomeId ? [] : [{ key: "outcomeId", label: "\u9636\u6BB5\u6210\u679C", type: "select", wide: true, options: eligible.map((item) => [item.id, item.title]) }],
        { key: "declaredScale", label: "\u5B9A\u951A\u5C3A\u5EA6", type: "select", options: TIME_SCALES.map((scale) => [scale, SCALE_LABELS[scale]]) },
        { key: "startDate", label: "\u5F00\u59CB\u65E5\u671F", type: "date" },
        { key: "endDateExclusive", label: "\u7ED3\u675F\u8FB9\u754C\uFF08\u4E0D\u542B\u5F53\u5929\uFF09", type: "date" },
        { key: "dueOn", label: "\u76EE\u6807\u5B8C\u6210\u65E5", type: "date" }
      ],
      onSubmit: async (value, session) => {
        await this.mutate(existing ? "placement-move" : "placement-create", (draft) => {
          const input = {
            frameworkId,
            outcomeId: context.outcomeId || value.outcomeId,
            mode: "interval",
            startDate: value.startDate,
            endDateExclusive: value.endDateExclusive,
            dueOn: value.dueOn || null,
            declaredScale: value.declaredScale,
            homeTimeBoxRef: canonicalTimeBox(value.declaredScale, value.startDate, framework)
          };
          if (existing) moveOutcomePlacement(draft, input);
          else placeOutcome(draft, input);
        }, { expectedRevision: session.identity.baseRevision });
      }
    }).open();
  }
  async openCoverageModal(frameworkId, box) {
    const { store, projection } = await this.projectionFor(frameworkId);
    const memberships = activeValues2(projection.membershipsById).filter((item) => {
      if (item.frameworkId !== frameworkId || coverageDecisionFor(projection, frameworkId, item.id, box)) return false;
      return !activeValues2(projection.placementsById).some((placement) => projection.outcomesById[placement.outcomeId]?.membershipId === item.id && placementOverlapsBox(placement, box));
    });
    if (!memberships.length) return new import_obsidian2.Notice("\u6240\u6709\u65B9\u5411\u90FD\u5DF2\u6709\u672C\u9636\u6BB5\u8986\u76D6\u51B3\u5B9A");
    new TemporalFormModal(this, {
      title: "\u58F0\u660E\u672C\u9636\u6BB5\u65E0\u90E8\u7F72",
      message: `${box.label} \xB7 \u8FD9\u662F\u663E\u5F0F\u8986\u76D6\u51B3\u5B9A\uFF0C\u4E0D\u4F1A\u5220\u9664\u4EFB\u4F55\u6210\u679C\u3002`,
      recordType: "coverage-decision",
      recordId: box.id,
      baseRevision: store.revision,
      baseHash: hashValue({ frameworkId, boxId: box.id, membershipIds: memberships.map((item) => item.id) }),
      initial: { membershipId: memberships[0].id, reason: "" },
      fields: [
        { key: "membershipId", label: "\u4E0A\u5C42\u7EA7\u65B9\u5411", type: "select", wide: true, options: memberships.map((item) => [item.id, item.lastKnownLabel]) },
        { key: "reason", label: "\u65E0\u90E8\u7F72\u539F\u56E0", type: "textarea", rows: 3, wide: true }
      ],
      onSubmit: async (value, session) => this.mutate("coverage-no-deployment", (draft) => decideNoDeployment(draft, {
        frameworkId,
        membershipId: value.membershipId,
        timeBoxRef: box,
        policyVersion: box.policyVersion,
        reason: value.reason
      }), { expectedRevision: session.identity.baseRevision })
    }).open();
  }
  async openRevokeCoverageModal(coverage) {
    const store = await this.store.read();
    new TemporalFormModal(this, {
      title: "\u64A4\u9500\u672C\u9636\u6BB5\u65E0\u90E8\u7F72\u51B3\u5B9A",
      message: "\u539F\u51B3\u5B9A\u4F1A\u4FDD\u7559\uFF0C\u672C\u64CD\u4F5C\u8FFD\u52A0\u4E00\u6761\u64A4\u9500\u4E8B\u4EF6\u3002\u64A4\u9500\u540E\u624D\u53EF\u5728\u8BE5\u9636\u6BB5\u5B89\u6392\u6210\u679C\u3002",
      recordType: "coverage-revoke",
      recordId: coverage.id,
      baseRevision: store.revision,
      baseHash: hashValue(coverage),
      initial: { reason: "" },
      fields: [{ key: "reason", label: "\u64A4\u9500\u539F\u56E0", type: "textarea", wide: true }],
      onSubmit: async (value, session) => this.mutate("coverage-revoke", (draft) => revokeCoverageDecision(draft, {
        coverageId: coverage.id,
        reason: value.reason
      }), { expectedRevision: session.identity.baseRevision })
    }).open();
  }
  async openReviseOutcomeModal(outcome) {
    const store = await this.store.read();
    const projection = projectLocalDirections(store);
    outcome = projection.outcomesById[outcome.id] || outcome;
    const membership = projection.membershipsById[outcome.membershipId];
    new TemporalFormModal(this, {
      title: "\u4FEE\u8BA2\u9636\u6BB5\u6210\u679C",
      modalClass: "is-outcome-modal",
      recordType: "outcome-revise",
      recordId: outcome.id,
      baseRevision: store.revision,
      baseHash: hashValue(outcome),
      initial: { title: outcome.title, acceptance: outcome.acceptance || "", reason: "" },
      fields: [
        { key: "title", label: "\u9636\u6BB5\u6210\u679C", wide: true },
        { key: "acceptance", label: "\u9A8C\u6536\u6761\u4EF6", type: "textarea", wide: true },
        { key: "reason", label: "\u4FEE\u8BA2\u8BF4\u660E", wide: true }
      ],
      onSubmit: async (value, session) => this.mutate("outcome-revise", (draft) => reviseOutcome(draft, { outcomeId: outcome.id, ...value }), { expectedRevision: session.identity.baseRevision })
    }).open();
  }
};
