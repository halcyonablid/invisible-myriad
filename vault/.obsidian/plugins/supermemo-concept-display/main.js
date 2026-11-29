const obsidian = require("obsidian");
const { ItemView, Plugin, PluginSettingTab, Setting, setIcon } = obsidian;

const VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY = "supermemo-concept-display-view";
const CONCEPT_TREE_MODEL_FILE = "supermemo-concept-tree-model.sm-dl047.js";
const ANTINET_TREE_MODEL_FILE = "supermemo-antinet-tree-model.sm-dl047.js";
const REQUIRED_CONCEPT_TREE_MODEL_METHODS = [
  "addStableIdToRawConceptRoot",
  "advanceDeleteTransaction",
  "archiveTreeSubtree",
  "assignConcept",
  "collectDescendantIds",
  "createDeleteTransaction",
  "createEmptyTreeStore",
  "createId",
  "createTreeNode",
  "deepClone",
  "getChildren",
  "mergeReservationAuthority",
  "moveTreeNode",
  "normalizeTreeStore",
  "normalizeTreeTransaction",
  "renameTreeNode",
  "reserveConceptStableId",
  "restoreTreeArchiveBatch",
  "unassignConcept",
  "validateTreeStore",
];
const REQUIRED_ANTINET_TREE_MODEL_METHODS = [
  "composeDrawerTree", "composeLazyDrawerTree",
  "attachNodeToDrawer",
  "archiveSubtree",
  "collectDescendantIds",
  "createEmptyAntinetStore",
  "createNode",
  "deepClone",
  "getChildren",
  "moveNode",
  "normalizeAntinetStore",
  "removeMountPresentation",
  "renameNode",
  "setMountPresentation",
  "setMountPresentations",
  "validateAntinetStore",
];

const FRAMEWORK_GROUPS = [
  { id: "soul", label: "生魂重塑" },
  { id: "summit", label: "冲击世界之巅" },
  { id: "reflection", label: "每日反思，时间记录" },
  { id: "rules", label: "系统规则，铁桶合围" },
];
const FRAMEWORK_CHOICES = [{ id: "antinet", label: "Antinet 框架" }, ...FRAMEWORK_GROUPS];
function groupForSurface(surface) {
  return FRAMEWORK_GROUPS.find(({ id }) => surface === id || surface === id + "-meanings");
}

const DEFAULT_SETTINGS = {
  autoOpenOnLoad: false,
};

function normalizeSettings(raw = {}) {
  return { autoOpenOnLoad: raw.autoOpenOnLoad === true };
}

class SuperMemoConceptDisplaySettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "SuperMemo Concept Display" });
    containerEl.createEl("p", { text: "概念、框架和草稿独立保存在当前库；不会读取其他库或旧公共存储。" });
    new Setting(containerEl)
      .setName("Auto open on load")
      .setDesc("Off by default to avoid stealing focus during Obsidian startup.")
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.autoOpenOnLoad)
        .onChange(async (value) => {
          this.plugin.settings.autoOpenOnLoad = value === true;
          await this.plugin.saveSettings();
        }));
    new Setting(containerEl)
      .setName("Open view")
      .addButton((button) => button.setButtonText("Open").setCta().onClick(async () => this.plugin.activateView()));
  }
}

class SuperMemoConceptDisplayView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.renderSeq = 0;
    this.sessions = new Map();
    this.selectedFramework = "antinet";
    this.openSurface = null;
    this.surface = null;
  }

  getViewType() { return VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY; }
  getDisplayText() { return "SuperMemo Concept Display"; }
  getIcon() { return "network"; }

  getState() { return this.surface ? { surface: this.surface } : {}; }
  async setState(value, result) {
    const surface = value?.surface;
    if (["tree", "capsules", "antinet", "meanings", "overview"].includes(surface) || groupForSurface(surface)) {
      this.surface = surface;
      if (this.openSurface) await this.openSurface(surface);
    }
    await super.setState(value, result);
  }

  async onOpen() {
    this.contentEl.addClass("supermemo-concept-display-host");
    await this.render();
  }

  async onClose() {
    ++this.renderSeq;
    this.cleanupEngine();
    this.contentEl.empty();
  }

  cleanupEngine() {
    this.openSurface = null;
    for (const entry of this.sessions.values()) entry.session?.cleanup();
    this.sessions.clear();
  }

  async render() {
    const seq = ++this.renderSeq;
    this.cleanupEngine();
    this.contentEl.empty();
    try {
      const { conceptTreeModel, runEngine, groupStores } = await this.plugin.loadRuntimeModules();
      if (seq !== this.renderSeq) return;
      let navigation = 0;
      const ensureSession = async (framework) => {
        const group = framework?.id ?? "original";
        let entry = this.sessions.get(group);
        if (!entry) {
          const root = this.contentEl.createDiv({ cls: "supermemo-concept-display-root" });
          root.hidden = true;
          root.dataset.supermemoConceptDisplayPluginHost = "1";
          entry = { root };
          this.sessions.set(group, entry);
          entry.ready = runEngine({
            app: this.app, container: root, sourceLeaf: this.leaf, settings: this.plugin.settings,
            conceptTreeModel, antinetTreeModel: this.plugin.antinetTreeModel, setIcon,
            framework, frameworkChoices: FRAMEWORK_CHOICES,
            overviewGroups: () => FRAMEWORK_CHOICES.map(({ id, label }) => {
              const owner = this.sessions.get(id === "antinet" ? "original" : id)?.session;
              return { id, label, entries: owner?.meaningEntries() ?? [], error: owner?.meaningError() };
            }),
            openMount: (id, nodeId, relationId) => select(id, { nodeId, relationId }).catch(error => new obsidian.Notice(error.message)),
            selectedFramework: () => this.selectedFramework, groupStorage: groupStores.get(group),
            navigate: (target) => select(target).catch(error => new obsidian.Notice(error.message)),
            noteSurface: (target) => {
              if (!root.hidden && this.surface !== target) {
                this.surface = target;
                this.app.workspace.requestSaveLayout?.();
              }
            },
          }).then(session => {
            if (seq !== this.renderSeq) session.cleanup();
            else entry.session = session;
          }).catch(error => {
            if (seq === this.renderSeq) this.sessions.delete(group);
            root.remove();
            throw error;
          });
        }
        await entry.ready;
        return entry;
      };
      const select = async (surface, mount) => {
        const ticket = ++navigation;
        const entry = await ensureSession(groupForSurface(surface));
        if (surface === "overview") {
          for (const framework of FRAMEWORK_GROUPS) {
            if (seq !== this.renderSeq || ticket !== navigation) return;
            if (groupStores.get(framework.id).exists()) await ensureSession(framework);
          }
        }
        if (seq !== this.renderSeq || ticket !== navigation) return;
        if (surface === "antinet" || surface === "meanings") this.selectedFramework = "antinet";
        else if (entry !== this.sessions.get("original")) this.selectedFramework = groupForSurface(surface).id;
        for (const other of this.sessions.values()) other.root.hidden = other !== entry;
        entry.session.showSurface(surface);
        if (mount) entry.session.openMount(mount.nodeId, mount.relationId);
      };
      this.openSurface = select;
      await select(this.surface);
      if (seq !== this.renderSeq) return;
      // Register sources for saved trees even when the workspace opens on another tab.
      await ensureSession();
      for (const framework of FRAMEWORK_GROUPS) {
        if (seq !== this.renderSeq) return;
        if (groupStores.get(framework.id).exists()) await ensureSession(framework);
      }
    } catch (error) {
      console.error("[SuperMemo Concept Display][render-fail]", error);
      if (seq === this.renderSeq) this.contentEl.createDiv({ cls: "supermemo-concept-display-error", text: String(error?.message || error) });
    }
  }
}

module.exports = class SuperMemoConceptDisplayPlugin extends Plugin {
  async onload() {
    await this.loadSettings();
    this.registerView(VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY, (leaf) => new SuperMemoConceptDisplayView(leaf, this));
    this.addRibbonIcon("network", "Open SuperMemo Concept Display", async () => this.activateView());
    this.addCommand({ id: "open-supermemo-concept-display", name: "Open SuperMemo Concept Display", callback: async () => this.activateView() });
    this.addCommand({ id: "reload-supermemo-concept-display", name: "Reload SuperMemo Concept Display", callback: async () => this.reloadOpenViews() });
    this.addSettingTab(new SuperMemoConceptDisplaySettingTab(this.app, this));
    if (this.settings.autoOpenOnLoad) {
      this.app.workspace.onLayoutReady(() => { void this.activateView(); });
    }
    console.info("[SuperMemo Concept Display][load]", { status: "OK", version: this.manifest.version });
  }

  onunload() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY);
  }

  async loadSettings() {
    this.settings = normalizeSettings(Object.assign({}, DEFAULT_SETTINGS, await this.loadData()));
  }

  async saveSettings() {
    this.settings = normalizeSettings(this.settings);
    await this.saveData(this.settings);
  }

  getPluginDataDir() {
    return this.manifest.dir || `.obsidian/plugins/${this.manifest.id}`;
  }

  async loadConceptTreeModel() {
    const candidatePaths = Array.from(new Set([
      `${this.getPluginDataDir()}/${CONCEPT_TREE_MODEL_FILE}`,
      `.obsidian/plugins/${this.manifest.id}/${CONCEPT_TREE_MODEL_FILE}`,
    ]));
    const candidateErrors = [];
    for (const candidatePath of candidatePaths) {
      let exists = false;
      try {
        exists = await this.app.vault.adapter.exists(candidatePath);
      } catch (error) {
        const message = error?.message || String(error);
        candidateErrors.push({ path: candidatePath, stage: "exists", message });
        console.warn("[SuperMemo Concept Display][model-load-candidate-fail]", { path: candidatePath, stage: "exists", message });
        continue;
      }
      if (!exists) continue;

      let code = "";
      try {
        code = await this.app.vault.adapter.read(candidatePath);
      } catch (error) {
        const message = error?.message || String(error);
        candidateErrors.push({ path: candidatePath, stage: "read", message });
        console.warn("[SuperMemo Concept Display][model-load-candidate-fail]", { path: candidatePath, stage: "read", message });
        continue;
      }

      const module = { exports: {} };
      const blockedRequire = (request) => {
        throw Object.assign(new Error(`Model module require is blocked: ${String(request || "unknown")}`), {
          code: "MODEL_REQUIRE_BLOCKED",
        });
      };
      let model;
      try {
        const factory = new Function("module", "exports", "require", `"use strict";\n${code}\n;return module.exports;`);
        model = factory(module, module.exports, blockedRequire);
      } catch (error) {
        const wrapped = Object.assign(new Error(`Cannot evaluate ${CONCEPT_TREE_MODEL_FILE}: ${error?.message || String(error)}`), {
          code: error?.code || "MODEL_EVAL_FAILED",
          cause: error,
          path: candidatePath,
        });
        console.error("[SuperMemo Concept Display][model-eval-fail]", { path: candidatePath, code: wrapped.code, message: wrapped.message });
        throw wrapped;
      }

      const missingMethods = REQUIRED_CONCEPT_TREE_MODEL_METHODS.filter((method) => typeof model?.[method] !== "function");
      if (missingMethods.length) {
        const error = Object.assign(new Error(`Concept tree model export is invalid; missing methods: ${missingMethods.join(", ")}`), {
          code: "MODEL_EXPORT_INVALID",
          path: candidatePath,
          missingMethods,
        });
        console.error("[SuperMemo Concept Display][model-export-invalid]", { path: candidatePath, missingMethods });
        throw error;
      }
      console.info("[SuperMemo Concept Display][model-load]", { status: "OK", path: candidatePath, chars: code.length });
      return model;
    }

    const error = Object.assign(new Error(`Cannot load ${CONCEPT_TREE_MODEL_FILE} from: ${candidatePaths.join(", ")}`), {
      code: candidateErrors.length ? "MODEL_FILE_UNREADABLE" : "MODEL_FILE_NOT_FOUND",
      candidatePaths,
      candidateErrors,
    });
    console.error("[SuperMemo Concept Display][model-load-fail]", {
      code: error.code,
      candidatePaths,
      candidateErrors,
    });
    throw error;
  }

  async loadRuntimeModules() {
    const conceptTreeModel = await this.loadConceptTreeModel();
    this.antinetTreeModel = await this.loadAntinetTreeModel();
    const storageModule = await this.loadVaultStorageModule();
    const location = { basePath: this.app.vault.adapter.getBasePath(), pluginDir: this.getPluginDataDir() };
    const runEngine = await this.loadEngineRunner(storageModule.createStorage(location));
    const groupStores = new Map(FRAMEWORK_GROUPS.map(({ id }) => [id, storageModule.createGroupStorage(location, id)]));
    return { conceptTreeModel, antinetTreeModel: this.antinetTreeModel, runEngine, groupStores };
  }

  async loadAntinetTreeModel() {
    const candidatePaths = Array.from(new Set([
      `${this.getPluginDataDir()}/${ANTINET_TREE_MODEL_FILE}`,
      `.obsidian/plugins/${this.manifest.id}/${ANTINET_TREE_MODEL_FILE}`,
    ]));
    for (const candidatePath of candidatePaths) {
      try {
        if (!(await this.app.vault.adapter.exists(candidatePath))) continue;
        const code = await this.app.vault.adapter.read(candidatePath);
        const module = { exports: {} };
        const blockedRequire = (request) => {
          throw Object.assign(new Error(`Antinet model module require is blocked: ${String(request || "unknown")}`), {
            code: "ANTINET_MODEL_REQUIRE_BLOCKED",
          });
        };
        const factory = new Function("module", "exports", "require", `"use strict";\n${code}\n;return module.exports;`);
        const model = factory(module, module.exports, blockedRequire);
        const missingMethods = REQUIRED_ANTINET_TREE_MODEL_METHODS.filter((method) => typeof model?.[method] !== "function");
        if (missingMethods.length) {
          throw Object.assign(new Error(`Antinet tree model export is invalid; missing methods: ${missingMethods.join(", ")}`), {
            code: "ANTINET_MODEL_EXPORT_INVALID",
            missingMethods,
          });
        }
        console.info("[SuperMemo Concept Display][antinet-model-load]", { status: "OK", path: candidatePath, chars: code.length });
        return model;
      } catch (error) {
        console.error("[SuperMemo Concept Display][antinet-model-load-fail]", {
          path: candidatePath,
          code: error?.code || "ANTINET_MODEL_LOAD_FAILED",
          message: error?.message || String(error),
        });
        throw error;
      }
    }
    throw Object.assign(new Error(`Cannot load ${ANTINET_TREE_MODEL_FILE} from: ${candidatePaths.join(", ")}`), {
      code: "ANTINET_MODEL_FILE_NOT_FOUND",
      candidatePaths,
    });
  }

  async loadVaultStorageModule() {
    const code = await this.app.vault.adapter.read(`${this.getPluginDataDir()}/vault-concept-storage.sm-dl0411.cjs`);
    const module = {exports:{}};
    new Function("module", "exports", "require", code)(module, module.exports, require);
    if (typeof module.exports.createStorage !== "function") throw new Error("独立存储模块不可用");
    return module.exports;
  }

  async loadEngineRunner(storage) {
    if (!storage || typeof storage.getItem !== "function") throw new Error("当前库独立存储尚未就绪");
    const candidatePaths = [
      `${this.getPluginDataDir()}/supermemo-concept-display-engine.sm-dl0417.js`,
      `.obsidian/plugins/${this.manifest.id}/supermemo-concept-display-engine.sm-dl0417.js`,
    ];
    let code = "";
    let loadedPath = "";
    for (const candidatePath of candidatePaths) {
      try {
        if (!(await this.app.vault.adapter.exists(candidatePath))) continue;
        code = await this.app.vault.adapter.read(candidatePath);
        loadedPath = candidatePath;
        break;
      } catch (error) {
        console.warn("[SuperMemo Concept Display][engine-load-candidate-fail]", { path: candidatePath, message: error?.message || String(error) });
      }
    }
    if (!code) throw new Error(`Cannot load supermemo-concept-display-engine.sm-dl0417.js from: ${candidatePaths.join(", ")}`);
    const module = { exports: {} };
    const factory = new Function("module", "exports", "require", "localStorage", `${code}\n;return module.exports;`);
    const runner = factory(module, module.exports, require, storage);
    if (typeof runner !== "function") throw new Error(`supermemo-concept-display-engine.sm-dl0417.js did not export a runner: ${loadedPath}`);
    console.info("[SuperMemo Concept Display][engine-load]", { status: "OK", path: loadedPath, chars: code.length });
    return runner;
  }

  async activateView() {
    let leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY)[0];
    if (!leaf) {
      leaf = this.app.workspace.getLeaf(false);
      await leaf.setViewState({ type: VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY, active: true });
    }
    this.app.workspace.revealLeaf(leaf);
    if (leaf.view instanceof SuperMemoConceptDisplayView) await leaf.view.render();
    return leaf;
  }

  async reloadOpenViews() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_SUPERMEMO_CONCEPT_DISPLAY);
    await Promise.all(leaves.map(async (leaf) => {
      if (leaf.view instanceof SuperMemoConceptDisplayView) await leaf.view.render();
    }));
  }
};
