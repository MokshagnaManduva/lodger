import AppKit
import LodgerEngine

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let fm = FileManager.default
let root = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL
let temporary = root.appendingPathComponent("build/app-checks-" + UUID().uuidString)
try fm.createDirectory(at: temporary, withIntermediateDirectories: true)
let suite = "com.mokshagna.lodger.tests." + UUID().uuidString
Preferences.defaults = UserDefaults(suiteName: suite)!
defer { Preferences.defaults.removePersistentDomain(forName: suite); try? fm.removeItem(at: temporary) }
var count = 0
func check(_ value: @autoclosure () -> Bool, _ name: String) {
    guard value() else { fputs("FAIL: \(name)\n", stderr); exit(1) }
    count += 1; print("PASS: \(name)")
}
let controller = AppController(extraSearchPaths: [root.appendingPathComponent("Packs")],
                               installationDirectory: temporary.appendingPathComponent("Packs"), trash: { source in
    let trash = temporary.appendingPathComponent("Trash")
    try fm.createDirectory(at: trash, withIntermediateDirectories: true)
    try fm.moveItem(at: source, to: trash.appendingPathComponent(source.lastPathComponent))
})
controller.reload()
let menuBar = MenuBar(app: controller, onQuit: {})
let menu = NSMenu()
menuBar.menuNeedsUpdate(menu)
let originalItems = menu.items
check(!originalItems.contains { $0.title == "Sound" }, "no sound switch is offered when nothing can make a sound")
let stayItem = originalItems.first { $0.title == "Stay in Place" }!
let originalStayState = stayItem.state
menuBar.menuWillOpen(menu)
Preferences.stayInPlace.toggle()
for _ in 0..<3 { menuBar.menuNeedsUpdate(menu) }
check(menu.items.count == originalItems.count && zip(menu.items, originalItems).allSatisfy { $0 === $1 },
      "open menu preserves item identities across update requests")
check(stayItem.state == originalStayState, "open menu keeps its displayed snapshot stable")
menuBar.menuDidClose(menu)
menuBar.menuNeedsUpdate(menu)
check(menu.items.first { $0.title == "Stay in Place" }!.state != originalStayState,
      "reopened menu refreshes changed preferences")
Preferences.stayInPlace.toggle()
check(menu.items.allSatisfy { $0.title.count <= 60 }, "no menu item is wide enough to stretch the menu")
let shortcuts = Set(menuBar.keyboardMenu().items[0].submenu!.items.map(\.keyEquivalent))
check(shortcuts == [",", "w", "m", "q"], "the Settings window answers the standard shortcuts")
let ids = controller.packs.map { $0.pack.identity.id }
check(ids.count >= 2, "both development packs discover")
let first = ids[0], second = ids[1]
controller.activate(id: first)
check(!controller.pet!.panel.canHide, "Hide Others in another app leaves the character on screen")
check(controller.contextMenu != nil && controller.pet!.onSecondaryClick != nil, "right-clicking the character reaches the menu")
menuBar.menuNeedsUpdate(menu)
let firstItem = menu.items.first { $0.representedObject as? String == first }!
let undisturbed = controller.pet!
_ = menuBar.perform(firstItem.action!, with: firstItem)
check(controller.pet === undisturbed, "choosing the running character again does not restart it")
check(menu.items.contains { $0.title == "Hide " + undisturbed.loaded.pack.identity.name }, "the menu names the character it would hide")
let pack = controller.pet!.loaded.pack
let pos = CGPoint(x: controller.pet!.world.left + 60, y: controller.pet!.world.floor)
controller.pet!.place(at: pos)
let alternate = pack.stage.scaleSteps.first { $0 != pack.stage.defaultScale }!
controller.setScale(alternate, for: first)
check(controller.pet!.pointer.scale == CGFloat(alternate), "resize applies")
check(abs(controller.pet!.feet.x - pos.x) < 1, "resize preserves position")
controller.activate(id: second); controller.activate(id: first)
check(controller.pet!.pointer.scale == CGFloat(alternate), "switch preserves per-character size")
let relaunched = AppController(extraSearchPaths: [root.appendingPathComponent("Packs")], installationDirectory: controller.installationDirectory)
relaunched.reload()
check(relaunched.scale(for: first) == alternate, "new controller reads saved size")
Preferences.setScale(99, for: first)
check(controller.scale(for: first) == pack.stage.defaultScale, "obsolete saved scale resolves to default")
controller.reset(id: first)
check(controller.pet!.pointer.scale == CGFloat(pack.stage.defaultScale), "reset restores scale")
check(abs(controller.pet!.feet.x - pos.x) < 1, "reset preserves position")
Preferences.volume = 2
check(Preferences.volume == 1, "volume clamped")
Preferences.volume = 0.3
check(Preferences.volume == 0.3, "volume stored")
if let name = pack.tuning.keys.sorted().first(where: { pack.tuning[$0]?.isToggle == false }), let knob = pack.tuning[name] {
    controller.setTuning(knob.max + 10, name: name, for: first)
    check(controller.pet!.tuning[name] == knob.max, "personality clamped and applied")
    controller.reset(id: first)
    check(controller.pet!.tuning[name] == knob.defaultValue, "reset restores personality")
}
let before = controller.pet!
let invalid = temporary.appendingPathComponent("invalid")
try fm.createDirectory(at: invalid, withIntermediateDirectories: true)
try Data("{}".utf8).write(to: invalid.appendingPathComponent("pack.json"))
check(!controller.installPacks(from: [invalid]).isEmpty, "invalid import reports rejection")
check(controller.pet === before, "invalid import retains running pet")
let source = controller.packs.first { $0.pack.identity.id == second }!.root
check(controller.installPacks(from: [source]).isEmpty, "valid import succeeds")
check(controller.pet === before, "unrelated import retains running pet")
check(controller.removablePack(for: second) != nil, "installed pack removable")
check(controller.removablePack(for: first) == nil, "source pack protected")
let savedBytes = try Data(contentsOf: controller.removablePack(for: second)!.appendingPathComponent("pack.json"))
check(!controller.installPacks(from: [source, source]).isEmpty, "batch duplicate reports rejection")
let afterBytes = try Data(contentsOf: controller.removablePack(for: second)!.appendingPathComponent("pack.json"))
check(afterBytes == savedBytes, "duplicate import preserves valid bytes")
let activeSource = controller.pet!.loaded.root
check(controller.installPacks(from: [activeSource]).isEmpty, "active pack import succeeds")
check(controller.pet !== before && controller.activeID == first, "active replacement reloads selection")
check(abs(controller.pet!.feet.x - pos.x) < 1, "active replacement preserves position")
let settings = SettingsWindowController(app: controller)
check(settings.window != nil, "settings constructs with pack controls")
controller.activate(id: second)
settings.refresh()
// Offscreen renders of each tab, for inspection. Not a substitute for real input.
func renderTabs(_ controller: SettingsWindowController, prefix: String) throws {
    guard let window = controller.window, let view = window.contentView,
          let tabs = view.subviews.compactMap({ $0 as? NSTabView }).first else { return }
    window.appearance = NSAppearance(named: .aqua)
    for item in tabs.tabViewItems {
        tabs.selectTabViewItem(item)
        view.layoutSubtreeIfNeeded()
        guard let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { continue }
        view.cacheDisplay(in: view.bounds, to: bitmap)
        let image = NSImage(size: view.bounds.size)
        image.lockFocus()
        NSColor.windowBackgroundColor.setFill(); view.bounds.fill()
        bitmap.draw(in: view.bounds)
        image.unlockFocus()
        if let tiff = image.tiffRepresentation, let flat = NSBitmapImageRep(data: tiff) {
            try flat.representation(using: .png, properties: [:])?
                .write(to: root.appendingPathComponent("build/settings-\(prefix)-\(item.label.lowercased()).png"))
        }
    }
    tabs.selectTabViewItem(at: 0)
}
let tunable = controller.pet!.loaded.pack
if let name = tunable.tuning.keys.sorted().first(where: { tunable.tuning[$0]?.isToggle == false }), let knob = tunable.tuning[name] {
    controller.setTuning(knob.max + 10, name: name, for: second)
    check(controller.pet!.tuning[name] == knob.max, "personality clamped and applied")
    controller.activate(id: first); controller.activate(id: second)
    check(controller.pet!.tuning[name] == knob.max, "personality survives switching")
    controller.reset(id: second)
    check(controller.pet!.tuning[name] == knob.defaultValue, "reset restores personality")
}
try controller.remove(id: second)
check(controller.activeID == second && controller.removablePack(for: second) == nil, "remove active override falls back to source")
check(fm.fileExists(atPath: temporary.appendingPathComponent("Trash/" + second).path), "removal preserves recoverable bytes")
do { try controller.remove(id: second); check(false, "source removal rejected") }
catch { check(true, "source removal rejected") }
controller.activate(id: first)
try controller.remove(id: first)
check(controller.activeID == first && controller.removablePack(for: first) == nil, "second override removal falls back")
// Pack-declared controls, on a synthetic pack so no character is assumed.
let controlSource = temporary.appendingPathComponent("control-source")
try fm.copyItem(at: root.appendingPathComponent("Tests/Fixtures/test.solidsquare"), to: controlSource)
var controlManifest = try JSONSerialization.jsonObject(with: Data(contentsOf: controlSource.appendingPathComponent("pack.json"))) as! [String: Any]
controlManifest["format"] = 2
var controlIdentity = controlManifest["identity"] as! [String: Any]
controlIdentity["id"] = "test.controls"; controlManifest["identity"] = controlIdentity
controlManifest["tuning"] = [
    "wait": ["label": "Wait", "min": 60, "max": 600, "default": 300, "unit": "seconds", "group": "Rest"],
    "alert": ["type": "toggle", "label": "Alert", "default": true, "description": "Responds to clicks"],
    "unused": ["label": "Unused", "min": 0, "max": 1, "default": 0.5]]
controlManifest["states"] = ["resting": ["clip": "still", "quiescent": true, "interrupts": [
    ["on": "pointer.click", "state": "resting", "when": ["flag": ["name": "alert", "value": true]]],
    ["on": "controls.changed", "state": "dozing", "when": ["flag": ["name": "alert", "value": false]]],
    ["on": ["user.idle": ["knob": "wait"]], "state": "resting"]]],
    "dozing": ["clip": "still", "quiescent": true, "interrupts": [
    ["on": "controls.changed", "state": "resting", "when": ["flag": ["name": "alert", "value": true]]]]]]
try JSONSerialization.data(withJSONObject: controlManifest).write(to: controlSource.appendingPathComponent("pack.json"))
let controlMessages = controller.installPacks(from: [controlSource])
check(controlMessages.isEmpty, "pack with controls installs")
let cid = "test.controls"
controller.activate(id: cid)
let controlled = controller.pet!
check(controlled.flags == ["alert": true] && controlled.tuning["wait"] == 300, "pack defaults apply on first activation")
check(controlled.userIdle.isArmed && controlled.userIdle.threshold == 300, "a tuned threshold arms its watcher at the default")
controller.setTuning(120, name: "wait", for: cid)
check(controller.pet === controlled && controlled.userIdle.threshold == 120, "changing a threshold slider re-arms without restarting")
controller.setFlag(false, name: "alert", for: cid)
check(controller.pet === controlled && controlled.flags["alert"] == false, "toggle applies live without restarting")
check(controlled.director.flags["alert"] == false, "toggle reaches the guard evaluator")
check(controlled.director.current == "dozing", "a pack can respond to the switch itself, even from a quiescent state")
controller.setFlag(false, name: "alert", for: cid)
controller.setFlag(true, name: "alert", for: cid)
check(controlled.director.current == "resting", "and respond again when it is switched back")
controller.setFlag(false, name: "alert", for: cid)
controller.setFlag(true, name: "wait", for: cid); controller.setTuning(1, name: "alert", for: cid)
check(Preferences.flags(for: cid)["wait"] == nil && Preferences.tuning(for: cid)["alert"] == nil, "a control cannot be set as the wrong kind")
let reread = AppController(extraSearchPaths: [], installationDirectory: controller.installationDirectory)
reread.reload()
let rereadPack = reread.packs.first { $0.pack.identity.id == cid }!.pack
check(Preferences.resolvedFlags(for: rereadPack)["alert"] == false && Preferences.resolvedTuning(for: rereadPack)["wait"] == 120,
      "new controller reads saved controls")
controller.activate(id: second); controller.activate(id: cid)
check(controller.pet!.flags["alert"] == false && controller.pet!.tuning["wait"] == 120, "controls survive switching")
let controlSettings = SettingsWindowController(app: controller)
func find(_ view: NSView, _ id: String) -> NSView? {
    if view.identifier?.rawValue == id { return view }
    for child in view.subviews { if let hit = find(child, id) { return hit } }
    return nil
}
let controlRoot = NSView()
for item in (controlSettings.window!.contentView!.subviews.compactMap { $0 as? NSTabView }.first?.tabViewItems ?? []) {
    if let page = item.view { controlRoot.addSubview(page) }
}
check((find(controlRoot, "alert") as? NSButton)?.state == .off, "settings shows a checkbox for a used toggle")
check((find(controlRoot, "wait") as? NSSlider)?.doubleValue == 120, "settings shows a slider for a used knob")
check((find(controlRoot, "readout.wait") as? NSTextField)?.stringValue == "2 min", "slider readout follows the unit hint")
check(find(controlRoot, "unused") == nil, "an unused control is not shown")
check(ControlFormat.string(45, unit: "seconds") == "45 s" && ControlFormat.string(5400, unit: "seconds") == "1 h 30 min"
      && ControlFormat.string(1.5, unit: "percent") == "150%" && ControlFormat.string(1.5, unit: nil) == "1.50", "value formats")
// A value saved under the other kind must not be misread.
Preferences.setTuning(["alert": 0, "wait": 120], for: cid)
Preferences.setFlags(["wait": true], for: cid)
check(Preferences.resolvedFlags(for: rereadPack) == ["alert": true] && Preferences.resolvedTuning(for: rereadPack)["wait"] == 120,
      "a value saved as the wrong kind falls back to the pack default")
controller.reset(id: cid)
check(controller.pet!.flags["alert"] == true && controller.pet!.tuning["wait"] == 300, "reset restores control defaults")
Preferences.packID = nil
let preferred = AppController(extraSearchPaths: [root.appendingPathComponent("Packs")],
                              installationDirectory: temporary.appendingPathComponent("Preferred"), defaultPackID: second)
preferred.reload(); preferred.activate(id: nil)
check(preferred.activeID == second, "first run honours the configured default character")
preferred.pet?.stop()
let fallback = AppController(extraSearchPaths: [root.appendingPathComponent("Packs")],
                             installationDirectory: temporary.appendingPathComponent("Fallback"), defaultPackID: "missing.pack")
fallback.reload(); fallback.activate(id: nil)
check(fallback.activeID == first, "a missing default falls back to the first character")
fallback.pet?.stop()
// App-level options and the tabbed Settings window.
controller.activate(id: cid)
let tabbed = SettingsWindowController(app: controller)
let tabRoot = tabbed.window!.contentView!
func tabView(_ view: NSView) -> NSTabView? {
    if let t = view as? NSTabView { return t }
    for child in view.subviews { if let hit = tabView(child) { return hit } }
    return nil
}
let tabControl = tabView(tabRoot)!
check(tabControl.tabViewItems.map(\.label) == ["Character", "Appearance", "Behaviour", "General"], "settings has four tabs")
func inTabs(_ id: String) -> NSView? {
    for item in tabControl.tabViewItems { if let v = item.view, let hit = find(v, id) { return hit } }
    return nil
}
controller.setTuning(240, name: "wait", for: cid)
tabbed.refresh()
check((inTabs("reset.wait") as? NSButton)?.isEnabled == true, "a changed slider offers its own reset")
(inTabs("reset.wait") as! NSButton).performClick(nil)
check(controller.pet!.tuning["wait"] == 300 && Preferences.tuning(for: cid)["wait"] == nil, "per-control reset restores the pack default live")
check((inTabs("reset.wait") as? NSButton)?.isEnabled == false && (inTabs("wait") as? NSSlider)?.doubleValue == 300,
      "and the control shows the default again")
controller.setFlag(false, name: "alert", for: cid); controller.setScale(controller.scales(for: cid).last!, for: cid)
let sizeBefore = controller.scale(for: cid)
(inTabs("resetBehaviour") as! NSButton).performClick(nil)
check(controller.pet!.flags["alert"] == true && controller.scale(for: cid) == sizeBefore, "reset behaviour restores controls and keeps the size")

let running = controller.pet!
controller.setOpacity(0.1)
check(Preferences.opacity == 0.3 && abs(running.panel.alphaValue - 0.3) < 0.001, "opacity is clamped and applied to the window")
controller.setOpacity(0.6)
controller.setStayInPlace(true)
check(running.allowsAutonomousWalking == false && running.director.allowsAutonomousWalking == false, "stay in place reaches the running character")
controller.setCalmOnBattery(true)
check(running.batteryPace == Preferences.batteryPace, "calmer on battery reaches the running character")
check(controller.pet === running, "app-level options do not restart the character")
controller.activate(id: second)
check(abs(controller.pet!.panel.alphaValue - 0.6) < 0.001 && controller.pet!.allowsAutonomousWalking == false
      && controller.pet!.batteryPace == Preferences.batteryPace, "app-level options apply to the next character too")
controller.setCalmOnBattery(false); controller.setStayInPlace(false)
check(controller.pet!.batteryPace == nil && controller.pet!.allowsAutonomousWalking, "and switch back off")

let spot = CGPoint(x: controller.pet!.world.left + 90, y: controller.pet!.world.floor)
controller.pet!.place(at: spot)
controller.setHidden(true)
check(controller.pet == nil && controller.activeID == second && Preferences.hidden, "hiding stops the character and keeps the selection")
tabbed.refresh()
check((inTabs("general.shown") as? NSButton)?.state == .off, "settings reflects a hidden character")
controller.activate(id: first)
check(controller.pet == nil && controller.activeID == first, "choosing a character while hidden does not start it")
let hiddenRelaunch = AppController(extraSearchPaths: [root.appendingPathComponent("Packs")], installationDirectory: controller.installationDirectory)
hiddenRelaunch.reload(); hiddenRelaunch.activate(id: Preferences.packID)
check(hiddenRelaunch.pet == nil && hiddenRelaunch.activeID == first, "a relaunch stays hidden")
controller.setHidden(false)
check(controller.pet != nil && controller.activeID == first && abs(controller.pet!.feet.x - spot.x) < 1, "showing restores the chosen character where it was")
controller.setOpacity(1)

var registered = false, refuse = false
struct Refused: Error {}
let fakeLogin = LoginItem(isAvailable: true, isEnabled: { registered },
                          setEnabled: { on in if refuse { throw Refused() }; registered = on })
let loginController = AppController(installationDirectory: temporary.appendingPathComponent("Login"), loginItem: fakeLogin)
check(loginController.setLaunchAtLogin(true) == nil && registered, "launch at login registers through the service")
refuse = true
check(loginController.setLaunchAtLogin(false) != nil && registered, "a refusal is reported and the state is unchanged")
let noLogin = AppController(installationDirectory: temporary.appendingPathComponent("NoLogin"),
                            loginItem: LoginItem(isAvailable: false, isEnabled: { false }, setEnabled: { _ in }))
check(noLogin.setLaunchAtLogin(true) != nil, "launch at login explains when it is unavailable")
let noLoginSettings = SettingsWindowController(app: noLogin)
check((find(tabView(noLoginSettings.window!.contentView!)!.tabViewItems[3].view!, "general.login") as? NSButton)?.isEnabled == false,
      "the login checkbox is disabled when unavailable")
let credits = controller.creditsText
check(credits.contains("MIT License") && controller.packs.allSatisfy { credits.contains($0.pack.identity.name) },
      "about credits list the installed characters")
// Appearance, on a synthetic pack whose single texture colour is known.
let lookSource = temporary.appendingPathComponent("look-source")
try fm.copyItem(at: root.appendingPathComponent("Tests/Fixtures/test.solidsquare"), to: lookSource)
var lookManifest = try JSONSerialization.jsonObject(with: Data(contentsOf: lookSource.appendingPathComponent("pack.json"))) as! [String: Any]
func opaqueColours(_ image: CGImage) -> Set<UInt32> {
    var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
    bytes.withUnsafeMutableBytes {
        let c = CGContext(data: $0.baseAddress, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue)!
        c.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
    }
    var out = Set<UInt32>()
    for i in stride(from: 0, to: bytes.count, by: 4) where bytes[i + 3] == 255 {
        out.insert(UInt32(bytes[i]) << 16 | UInt32(bytes[i + 1]) << 8 | UInt32(bytes[i + 2]))
    }
    return out
}
let squareFile = ((lookManifest["textures"] as! [String: [String: Any]]).values.first!["file"] as! String)
let squareImage = CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(lookSource.appendingPathComponent(squareFile) as CFURL, nil)!, 0, nil)!
let drawn = opaqueColours(squareImage).first!
let drawnHex = String(format: "#%06x", drawn)
lookManifest["format"] = 2
var lookIdentity = lookManifest["identity"] as! [String: Any]
lookIdentity["id"] = "test.looks"; lookIdentity["preview"] = squareFile; lookManifest["identity"] = lookIdentity
lookManifest["appearance"] = [["id": "paint", "label": "Paint", "default": "plain", "options": [
    ["id": "plain", "label": "Plain"], ["id": "teal", "label": "Teal", "recolor": [drawnHex: "#008080"]]]]]
try JSONSerialization.data(withJSONObject: lookManifest).write(to: lookSource.appendingPathComponent("pack.json"))
check(controller.installPacks(from: [lookSource]).isEmpty, "pack with looks installs")
let lid = "test.looks"
controller.activate(id: lid)
controller.pet!.place(at: spot)
let plainPet = controller.pet!
check(plainPet.appearance == ["paint": "plain"] && controller.appearance(for: lid) == ["paint": "plain"], "a character starts in its default look")
controller.setAppearance("teal", choice: "paint", for: lid)
check(controller.pet !== plainPet && controller.pet!.appearance == ["paint": "teal"], "choosing a look recreates the character with it")
check(abs(controller.pet!.feet.x - spot.x) < 1, "and keeps it where it stood")
let tealPet = controller.pet!
controller.setAppearance("teal", choice: "paint", for: lid)
controller.setAppearance("plaid", choice: "paint", for: lid); controller.setAppearance("teal", choice: "hat", for: lid)
check(controller.pet === tealPet && Preferences.appearance(for: lid) == ["paint": "teal"], "re-choosing the same look or an unknown one changes nothing")
func previewColours(_ id: String) -> Set<UInt32> {
    guard let cg = controller.previewImage(for: id)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return [] }
    return opaqueColours(cg)
}
check(previewColours(lid) == [0x008080], "the preview shows the chosen look")
controller.activate(id: second); controller.activate(id: lid)
check(controller.pet!.appearance == ["paint": "teal"], "the look survives switching characters")
let lookSettings = SettingsWindowController(app: controller)
let lookTabs = tabView(lookSettings.window!.contentView!)!
let lookMenu = find(lookTabs.tabViewItems[1].view!, "look.paint") as? NSPopUpButton
let picker = find(lookTabs.tabViewItems[0].view!, "characters") as? NSPopUpButton
check(picker?.numberOfItems == controller.packs.count && picker?.selectedItem?.representedObject as? String == lid,
      "characters that share a display name each keep their own entry")
check(lookMenu?.itemTitles == ["Plain", "Teal"] && lookMenu?.titleOfSelectedItem == "Teal", "settings offers the pack's looks in order with the current one selected")
check((find(lookTabs.tabViewItems[1].view!, "resetAppearance") as? NSButton)?.isEnabled == true, "reset appearance is offered when the look is not the default")
Preferences.setAppearance(["paint": "gone", "old": "x"], for: lid)
check(controller.appearance(for: lid) == ["paint": "plain"], "a saved look the pack no longer offers falls back to the default")
Preferences.setAppearance(["paint": "teal"], for: lid)
controller.resetAppearance(id: lid)
check(controller.pet!.appearance == ["paint": "plain"] && previewColours(lid) == [drawn], "reset appearance restores the art as drawn")
controller.setAppearance("teal", choice: "paint", for: lid); controller.reset(id: lid)
check(controller.pet!.appearance == ["paint": "plain"], "reset character settings also restores the look")

for id in [first, second] {
    controller.activate(id: id)
    try renderTabs(SettingsWindowController(app: controller), prefix: controller.packs.first { $0.pack.identity.id == id }!.root.lastPathComponent.lowercased())
}
let empty = AppController(installationDirectory: temporary.appendingPathComponent("Empty"))
empty.reload(); empty.activate(id: nil)
let emptySettings = SettingsWindowController(app: empty)
check(empty.pet == nil && emptySettings.window != nil, "zero-pack settings supported")
controller.pet?.stop()
print("\(count)/\(count) app checks passed")
