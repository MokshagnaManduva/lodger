import AppKit
import LodgerEngine

/// The menu bar item - the app's only permanent UI.
///
/// The menu's contents are rebuilt in `menuNeedsUpdate`, i.e. when the user opens
/// it, and never on a timer. A status item that refreshes itself on a schedule is
/// the classic way a background app quietly costs power all day; this one costs
/// nothing until clicked.
final class MenuBar: NSObject, NSMenuDelegate {

    private let item: NSStatusItem
    private let app: AppController
    private let updates = UpdateChecker()
    private var onQuit: () -> Void
    private var settings: SettingsWindowController?
    private var isTracking = false

    init(app: AppController, onQuit: @escaping () -> Void) {
        self.app = app
        self.onQuit = onQuit
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        super.init()

        if let image = NSImage(systemSymbolName: "pawprint.fill",
                               accessibilityDescription: "Lodger") {
            image.isTemplate = true
            item.button?.image = image
        } else {
            item.button?.title = "Lodger"
        }
        let menu = NSMenu()
        menu.delegate = self
        item.menu = menu
        // The same menu, by the same rules, on the character itself.
        let onCharacter = NSMenu()
        onCharacter.delegate = self
        app.contextMenu = onCharacter
    }

    /// Never drawn - an accessory app has no menu bar of its own - but key
    /// equivalents are looked up here, so without it the Settings window ignores
    /// Command-W, Command-M, Command-comma and Command-Q.
    func keyboardMenu() -> NSMenu {
        let main = NSMenu(), holder = NSMenuItem(), menu = NSMenu()
        add(menu, "Settings…", #selector(showSettings)).keyEquivalent = ","
        menu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        menu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        add(menu, "Quit Lodger", #selector(quit)).keyEquivalent = "q"
        holder.submenu = menu
        main.addItem(holder)
        return main
    }

    // MARK: building on demand

    func menuNeedsUpdate(_ menu: NSMenu) {
        // AppKit may request another update while the menu is tracking. Replacing
        // its items then invalidates the objects used for hover and selection.
        guard !isTracking else { return }
        app.reload()
        menu.removeAllItems()

        if app.packs.isEmpty {
            let empty = NSMenuItem(title: "No characters installed", action: nil, keyEquivalent: "")
            empty.isEnabled = false
            menu.addItem(empty)
        } else {
            menu.addItem(.sectionHeader(title: "Character"))
            for loaded in app.packs {
                let id = loaded.pack.identity.id
                let mi = NSMenuItem(title: loaded.pack.identity.name,
                                    action: #selector(pick(_:)), keyEquivalent: "")
                mi.target = self
                mi.representedObject = id
                mi.state = id == app.activeID ? .on : .off
                mi.toolTip = "\(id) \(loaded.pack.identity.version) — \(loaded.origin)"
                menu.addItem(mi)
            }
        }

        if !app.packs.isEmpty {
            menu.addItem(.separator())
            let name = app.activePack?.identity.name ?? "Character"
            add(menu, (Preferences.hidden ? "Show " : "Hide ") + name, #selector(toggleHidden))
            let stay = add(menu, "Stay in Place", #selector(toggleStay))
            stay.state = Preferences.stayInPlace ? .on : .off
            if app.activeHasSound {
                add(menu, "Sound", #selector(toggleAudio)).state = Preferences.audioEnabled ? .on : .off
            }
        }

        // Anything that looks like a pack but will not load says why, rather than
        // being silently skipped.
        if !app.failures.isEmpty {
            menu.addItem(.separator())
            menu.addItem(.sectionHeader(title: "Will Not Load"))
            for f in app.failures {
                // A reason can be a paragraph, and a menu is as wide as its widest
                // item. The whole of it is in the tooltip.
                let text = "\(f.url.lastPathComponent): \(f.reason)"
                let mi = NSMenuItem(title: text.count > 60 ? text.prefix(59) + "…" : text,
                                    action: nil, keyEquivalent: "")
                mi.toolTip = text
                mi.isEnabled = false
                menu.addItem(mi)
            }
        }

        menu.addItem(.separator())
        add(menu, "Add Character…", #selector(addCharacter))
        add(menu, "Reveal Characters Folder", #selector(revealFolder))

        menu.addItem(.separator())
        add(menu, "Settings…", #selector(showSettings)).keyEquivalent = ","
        add(menu, "Check for Updates…", #selector(checkForUpdates))
        add(menu, "About Lodger", #selector(showAbout))

        // For whoever is checking the idle-cost rules, not for everyday use.
        if NSEvent.modifierFlags.contains(.option) {
            menu.addItem(.separator())
            menu.addItem(diagnostics())
        }

        menu.addItem(.separator())
        add(menu, "Quit Lodger", #selector(quit)).keyEquivalent = "q"
    }

    func menuWillOpen(_ menu: NSMenu) { isTracking = true }

    func menuDidClose(_ menu: NSMenu) { isTracking = false }

    @discardableResult
    private func add(_ menu: NSMenu, _ title: String, _ action: Selector) -> NSMenuItem {
        let mi = NSMenuItem(title: title, action: action, keyEquivalent: "")
        mi.target = self
        menu.addItem(mi)
        return mi
    }

    /// Sampled when the menu opens, so the invariants are inspectable without
    /// anything running in the background to keep them fresh.
    private func diagnostics() -> NSMenuItem {
        let parent = NSMenuItem(title: "Diagnostics", action: nil, keyEquivalent: "")
        let sub = NSMenu()
        let cpu = ProcessInfo.processInfo
        var lines: [String] = []
        if let pet = app.pet {
            lines.append("state: \(pet.director.current)")
            lines.append("live timers: \(pet.scheduler.liveTimers)")
            lines.append("display link: \(pet.hasDisplayLink ? "running" : "none")")
            lines.append("walking: \(pet.isWalking)")
            lines.append("pointer monitor: \(pet.pointer.installed ? "installed" : "off")")
        } else {
            lines.append(Preferences.hidden ? "character hidden; nothing running" : "no character running")
        }
        lines.append("low power mode: \(cpu.isLowPowerModeEnabled)")
        for l in lines {
            let mi = NSMenuItem(title: l, action: nil, keyEquivalent: "")
            mi.isEnabled = false
            sub.addItem(mi)
        }
        parent.submenu = sub
        return parent
    }

    // MARK: actions

    @objc private func pick(_ sender: NSMenuItem) {
        // Choosing the character already running would only restart it.
        guard let id = sender.representedObject as? String, id != app.activeID else { return }
        app.activate(id: id)
    }

    @objc private func addCharacter() {
        app.chooseAndInstallPacks()
    }

    @objc private func toggleHidden() {
        app.setHidden(!Preferences.hidden)
        settings?.refresh()
    }

    @objc private func toggleStay() {
        app.setStayInPlace(!Preferences.stayInPlace)
        settings?.refresh()
    }

    @objc private func revealFolder() {
        NSWorkspace.shared.activateFileViewerSelecting([app.installationDirectory])
    }

    @objc private func toggleAudio() {
        Preferences.audioEnabled = !Preferences.audioEnabled
        settings?.refresh()
        app.pet?.audio.enabled = Preferences.audioEnabled
            && (app.pet?.loaded.pack.requires.contains("audio") ?? false)
    }

    @objc private func showSettings() {
        if settings == nil { settings = SettingsWindowController(app: app) }
        settings?.show()
    }

    @objc private func showAbout() {
        app.reload()
        let credits = NSAttributedString(string: app.creditsText,
            attributes: [.font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize)])
        NSApp.activate(ignoringOtherApps: true)
        NSApp.orderFrontStandardAboutPanel(options: [
            .credits: credits,
            .applicationIcon: NSImage(named: NSImage.Name("AppIcon")) as Any
        ])
    }

    @objc private func checkForUpdates() { updates.check() }


    @objc private func quit() { onQuit() }
}
