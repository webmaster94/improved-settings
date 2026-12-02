/** Run from a GM browser in a local test world. Registers only temporary in-memory menus. */
export async function runLiveVerification(api = game.modules.get("improved-settings").api) {
  const checks = [];
  const check = (condition, message) => {
    if (!condition) throw new Error(message);
    checks.push(message);
  };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const key = "improved-settings.qa";
  class FrameworkTestWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "improved-settings-qa", tag: "form", window: { title: "Improved Settings verification", resizable: true }, position: { width: 420, height: 500 }, form: { handler: () => {} } };
    tabGroups = { primary: "basic", secondary: "alpha" };
    async _renderHTML() {
      return `<nav class="tabs"><button type="button" data-action="tab" data-group="primary" data-tab="basic" class="active">Basic</button><button type="button" data-action="tab" data-group="primary" data-tab="advanced">Advanced</button></nav>
        <section class="tab active" data-group="primary" data-tab="basic"><div class="form-group"><label>Prismatic targeting</label><input name="prismaticTarget" value="original"></div><div class="form-group"><label>Unrelated audio</label><input name="audio" type="checkbox" checked></div></section>
        <section class="tab" data-group="primary" data-tab="advanced"><nav class="tabs"><button type="button" data-action="tab" data-group="secondary" data-tab="alpha" class="active">Alpha</button><button type="button" data-action="tab" data-group="secondary" data-tab="beta">Beta</button></nav>
        <section class="tab active" data-group="secondary" data-tab="alpha"><div class="form-group"><label>Prismatic duration</label><input name="prismaticDuration" value="7"></div></section>
        <section class="tab" data-group="secondary" data-tab="beta"><div class="form-group"><label>Prismatic shape</label><select name="prismaticShape"><option>Round</option></select></div></section></section><footer><button type="submit">Save</button></footer>`;
    }
    _replaceHTML(html, content) { content.innerHTML = html; }
  }
  const settings = game.settings.sheet;
  const originalWidth = settings.options.position.width;
  const originalMode = game.settings.get("improved-settings", "windowPlacement");
  const setPlacement = mode => game.settings.set("improved-settings", "windowPlacement", mode);
  const appId = "improved-settings-qa";
  const bounds = app => {
    const { left, top, width, height } = app.element.getBoundingClientRect();
    return [left, top, width, height];
  };
  const unchanged = (app, position) => bounds(app).every((value, i) => Math.abs(value - position[i]) < 1);
  const launch = async () => {
    settings.element.querySelector(`[data-key="${key}"]`).click();
    await pause(250);
    return foundry.applications.instances.get(appId);
  };
  const gesture = (app, selector, position) => {
    const pointer = { bubbles: true, pointerId: 1, buttons: 1, button: 0, clientX: 10, clientY: 10 };
    const target = app.element.querySelector(selector);
    app.element.addEventListener("pointerdown", event => event.stopPropagation(), { capture: true, once: true });
    target.dispatchEvent(new PointerEvent("pointerdown", pointer));
    window.dispatchEvent(new PointerEvent("pointermove", { ...pointer, clientX: 20 }));
    window.dispatchEvent(new PointerEvent("pointerup", { ...pointer, buttons: 0 }));
    app.setPosition(position);
  };
  let app, nested, documentWindow;
  class NestedWindow extends FrameworkTestWindow {
    static DEFAULT_OPTIONS = { id: "improved-settings-nested-qa", position: { width: 250, height: 280 } };
  }
  class DocumentWindow extends FrameworkTestWindow {
    static DEFAULT_OPTIONS = { id: "improved-settings-document-qa" };
    document = {};
  }
  try {
    await setPlacement("once");
    game.settings.registerMenu("improved-settings", "qa", { name: "Framework verification", label: "Open verification", type: FrameworkTestWindow, restricted: true });
    await settings.render({ force: true, resetTabs: true });
    // Reserve actual space for the fixture beside the wider default Settings window.
    settings.setPosition({ left: 12, top: 30, width: Math.min(780, window.innerWidth - 456) });
    api.search("", "improved");
    check(settings.element.querySelectorAll('aside [data-tab]:not(.improved-hidden)').length === 1, "Module filter narrows the category list");
    app = await launch();
    check(!!app?.rendered, "Unknown registered AppV2 opens through its button");
    const unsaved = app.element.querySelector('[name="prismaticTarget"]');
    unsaved.value = "unsaved edit";
    api.search("prismatic", "improved");
    check(settings.element.querySelector(`[data-key="${key}"]`).classList.contains("improved-match"), "Observed controls make the launcher searchable");
    check(app.element.querySelectorAll('[data-tab].improved-match').length === 4, "Both parent tabs and both nested subtabs are highlighted");
    app.changeTab("advanced", "primary");
    app.changeTab("beta", "secondary");
    check(app.element.querySelector('.tab[data-tab="beta"]').classList.contains("active"), "Highlighted nested tab remains navigable");
    check(app.element.querySelector('[name="audio"]').closest('.form-group').classList.contains("improved-hidden"), "Nonmatching settings are filtered");
    check(unsaved.value === "unsaved edit", "Search preserves unsaved form values");
    const parent = settings.element.getBoundingClientRect();
    const child = app.element.getBoundingClientRect();
    check(child.left >= parent.right, "Once places a new child to the right at its natural width");
    settings.setPosition({ left: window.innerWidth - parent.width - 12 });
    await pause(100);
    check(unchanged(app, [child.left, child.top, child.width, child.height]), "Once leaves the untouched child in place when Settings moves");
    settings.setPosition({ left: 12 });
    await setPlacement("follow");
    await pause(80);
    app.setPosition({ scale: 0.8 });
    await pause(80);
    check(Math.abs(app.element.getBoundingClientRect().left - parent.right - 12) < 2, "Scaled applications preserve the docking gap");
    app.setPosition({ scale: 1 });
    settings.setPosition({ left: window.innerWidth - parent.width - 12 });
    await pause(100);
    check(app.element.dataset.improvedSide === "left", "Follow switches sides when Settings moves");
    gesture(app, ".window-title", { left: 40, top: 100 });
    const dragged = bounds(app);
    settings.setPosition({ left: 12 });
    api.search("prismatic", "improved");
    await app.render({ force: true });
    await pause(100);
    check(unchanged(app, dragged) && !app.element.dataset.improvedSide, "A drag releases Follow through a parent move, search and child re-render");
    api.search("prismatic duration", "improved");
    check(app.element.querySelectorAll('.form-group:not(.improved-hidden)').length === 1, "Live query change narrows every tab to the matching setting");
    api.search("no-such-prismatic-setting", "improved");
    check(settings.element.querySelector('.improved-status').textContent.includes("0 matching"), "Empty results explain how to recover");
    api.search("");
    check(app.element.querySelectorAll('.improved-hidden').length === 0, "Clearing search restores all settings");
    check(unsaved.value === "unsaved edit" && app.element.querySelector('[name="audio"]').checked, "Clearing preserves edited and unchanged controls");
    api.search("prismatic");
    await settings.close();
    check(app.element.querySelectorAll('.improved-hidden, .improved-match, .improved-child-banner').length === 0, "Closing Settings removes filtering from its surviving child");
    const alreadyOpen = bounds(app);
    await settings.render({ force: true, resetTabs: true });
    api.search("prismatic", "improved");
    await pause(100);
    check(unchanged(app, alreadyOpen) && !!app.element.querySelector(".improved-child-banner:not([hidden])"), "A registered window open before Settings keeps its bounds and receives the search");
    await app.close();

    await setPlacement("off");
    settings.setPosition({ left: 12, top: 30 });
    api.search("", "improved");
    app = await launch();
    const off = bounds(app);
    settings.setPosition({ left: window.innerWidth - parent.width - 12 });
    api.search("prismatic", "improved");
    await pause(100);
    check(unchanged(app, off) && !app.element.dataset.improvedSide && app.element.querySelector('[name="audio"]').closest(".form-group").classList.contains("improved-hidden"), "Off leaves a newly opened window where Foundry put it and still filters its rows");
    settings.setPosition({ left: 12 });
    await setPlacement("follow");
    await pause(100);
    check(app.element.dataset.improvedSide === "right", "Changing Off to Follow attaches an open window without reloading");
    gesture(app, ".window-resize-handle", { width: 460, height: 520 });
    const resized = bounds(app);
    settings.setPosition({ left: window.innerWidth - parent.width - 12 });
    await pause(100);
    check(unchanged(app, resized) && !app.element.dataset.improvedSide, "A resize releases Follow and keeps the new dimensions");

    documentWindow = new DocumentWindow();
    await documentWindow.render({ force: true });
    const documentPosition = bounds(documentWindow);
    const noop = document.createElement("button");
    noop.type = "button";
    app.element.querySelector(".form-group").append(noop);
    noop.click();
    await documentWindow.render({ force: true });
    await pause(100);
    check(unchanged(documentWindow, documentPosition) && !documentWindow.element.classList.contains("improved-settings-child"), "A pending click cannot adopt a re-rendered document sheet");

    const openNested = document.createElement("button");
    openNested.type = "button";
    openNested.textContent = "Open nested window";
    app.element.querySelector(".form-group").append(openNested);
    nested = new NestedWindow();
    openNested.addEventListener("click", () => void nested.render({ force: true }));
    await setPlacement("once");
    openNested.click();
    await pause(200);
    const nestedBounds = nested.element.getBoundingClientRect();
    const launcherBounds = app.element.getBoundingClientRect();
    check(nestedBounds.left >= launcherBounds.right || nestedBounds.right <= launcherBounds.left, "A window opened from a child fits beside its own launcher");
    return { version: game.version, passed: checks.length, checks };
  } finally {
    await nested?.close();
    await documentWindow?.close();
    await app?.close();
    game.settings.menus.delete(key);
    await setPlacement(originalMode);
    await settings.render({ force: true, resetTabs: true });
    settings.setPosition({ width: originalWidth });
    api.search("");
  }
}
