import AppKit
import LodgerEngine

/// Owns the running character and the list of installed ones.
///
/// Everything host-specific lives here - defaults, the Application Support
/// directory, the menu bar - so `Engine/` stays free of it.
final class AppController {

    private(set) var packs: [PackStore.Loaded] = []
    private(set) var pet: Pet?
    /// The chosen character. Kept apart from `pet` because a hidden character is
    /// still the selection.
    private(set) var selectedID: String?
    private var lastFeet: CGPoint?
    let loginItem: LoginItem
    private(set) var failures: [(url: URL, reason: String)] = []

    let store: PackStore
    let installationDirectory: URL
    var onChange: (() -> Void)?
    /// The menu to show when the character itself is right-clicked.
    var contextMenu: NSMenu?
    private let trash: (URL) throws -> Void
    /// The character to show when nothing has been chosen yet. Supplied by the
    /// bundle's Info.plist, so the build decides it and no pack ID lives in source.
    let defaultPackID: String?

    /// Where a user drops a character. A real, openable directory - not a sandbox
    /// container - which is the whole reason Lodger is distributed with a Developer
    /// ID rather than through the App Store. See CLAUDE.md 2.
    static var packsDirectory: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory,
                                            in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory() + "/Library/Application Support")
        return base.appendingPathComponent("Lodger/Packs", isDirectory: true)
    }

    /// Packs bundled inside the app. Characters ship here so Lodger is never empty on
    /// first run - loaded through the identical code path as anything installed.
    static var bundledPacksDirectory: URL? {
        Bundle.main.resourceURL?.appendingPathComponent("Packs", isDirectory: true)
    }

    init(extraSearchPaths: [URL] = [], installationDirectory: URL = AppController.packsDirectory,
         defaultPackID: String? = Bundle.main.object(forInfoDictionaryKey: "LodgerDefaultPack") as? String,
         loginItem: LoginItem = .system,
         trash: @escaping (URL) throws -> Void = { try FileManager.default.trashItem(at: $0, resultingItemURL: nil) }) {
        self.trash = trash
        self.loginItem = loginItem
        self.defaultPackID = defaultPackID
        self.installationDirectory = installationDirectory
        try? FileManager.default.createDirectory(at: installationDirectory,
                                                 withIntermediateDirectories: true)
        // Order matters: later paths shadow earlier ones, so a user pack replaces a
        // bundled pack with the same id.
        var paths: [URL] = []
        if let b = Self.bundledPacksDirectory { paths.append(b) }
        paths.append(contentsOf: extraSearchPaths)
        paths.append(installationDirectory)
        store = PackStore(searchPaths: paths)
    }

    // MARK: packs

    func reload() {
        let scan = store.scan()
        packs = scan.packs
        failures = scan.failures
        onChange?()
    }

    static func describe(_ error: Error) -> String {
        if let f = error as? PackStore.Failure { return f.description }
        guard let e = error as? DecodingError else { return error.localizedDescription }
        switch e {
        case .keyNotFound(let k, let ctx):
            return "missing '\(k.stringValue)' at \(path(ctx))"
        case .typeMismatch(_, let ctx), .valueNotFound(_, let ctx):
            return "wrong type at \(path(ctx))"
        case .dataCorrupted(let ctx):
            return ctx.debugDescription
        @unknown default:
            return "\(e)"
        }
    }

    private static func path(_ ctx: DecodingError.Context) -> String {
        ctx.codingPath.map(\.stringValue).joined(separator: ".").isEmpty
            ? "the top level" : ctx.codingPath.map(\.stringValue).joined(separator: ".")
    }

    // MARK: the running character

    func activate(id: String?) {
        let previousFeet = pet?.feet ?? lastFeet
        pet?.stop()
        pet = nil
        let chosen = packs.first { $0.pack.identity.id == id }
            ?? packs.first { $0.pack.identity.id == defaultPackID }
            ?? packs.first
        guard let chosen else { selectedID = nil; Preferences.packID = nil; onChange?(); return }
        selectedID = chosen.pack.identity.id
        Preferences.packID = chosen.pack.identity.id
        // Hidden: remember who and where, and run nothing at all.
        if Preferences.hidden { lastFeet = previousFeet; onChange?(); return }

        let allowedScales = chosen.pack.stage.scaleSteps
        let savedScale = Preferences.scale(for: chosen.pack.identity.id,
                                           defaultValue: chosen.pack.stage.defaultScale)
        let scale = allowedScales.contains(savedScale) ? savedScale : chosen.pack.stage.defaultScale
        let p = Pet(loaded: chosen, scale: scale,
                    appearance: Preferences.appearance(for: chosen.pack.identity.id))
        p.tuning = Preferences.resolvedTuning(for: chosen.pack)
        p.flags = Preferences.resolvedFlags(for: chosen.pack)
        p.audio.enabled = Preferences.audioEnabled && chosen.pack.requires.contains("audio")
        p.audio.volume = Preferences.volume
        applyHostOptions(to: p)
        p.onSecondaryClick = { [weak self, weak p] event in
            guard let menu = self?.contextMenu, let view = p?.panel.contentView else { return }
            NSMenu.popUpContextMenu(menu, with: event, for: view)
        }
        if let previousFeet { p.place(at: previousFeet) }
        p.start()
        p.panel.orderFrontRegardless()
        pet = p
        onChange?()
    }

    var activeID: String? { selectedID }
    var activePack: Pack? { packs.first { $0.pack.identity.id == selectedID }?.pack }
    /// Whether the chosen character has anything to play. Sound controls that can
    /// do nothing are not offered.
    var activeHasSound: Bool { activePack.map { $0.requires.contains("audio") && !$0.sounds.isEmpty } ?? false }

    // MARK: app-level options

    private func applyHostOptions(to p: Pet) {
        p.opacity = Preferences.opacity
        p.allowsAutonomousWalking = !Preferences.stayInPlace
        p.batteryPace = Preferences.calmOnBattery ? Preferences.batteryPace : nil
    }

    func setHidden(_ hidden: Bool) {
        guard hidden != Preferences.hidden else { return }
        Preferences.hidden = hidden
        if hidden {
            lastFeet = pet?.feet
            pet?.stop()
            pet = nil
            onChange?()
        } else {
            activate(id: selectedID ?? Preferences.packID)
        }
    }

    func setOpacity(_ value: Double) {
        Preferences.opacity = value
        pet?.opacity = Preferences.opacity
    }

    func setStayInPlace(_ on: Bool) {
        Preferences.stayInPlace = on
        pet?.allowsAutonomousWalking = !on
    }

    func setCalmOnBattery(_ on: Bool) {
        Preferences.calmOnBattery = on
        pet?.batteryPace = on ? Preferences.batteryPace : nil
    }

    /// Returns a message when the system refused, so the caller can say why.
    func setLaunchAtLogin(_ on: Bool) -> String? {
        guard loginItem.isAvailable else { return "Launch at login is available when Lodger runs as an app." }
        do { try loginItem.setEnabled(on); return nil }
        catch { return error.localizedDescription }
    }

    /// One control back to the pack's default, applied to the running character.
    func resetControl(_ name: String, for id: String) {
        Preferences.resetControl(name, for: id)
        applyControls(for: id)
    }

    func resetBehaviour(id: String) {
        Preferences.resetBehaviour(packID: id)
        applyControls(for: id)
    }

    private func applyControls(for id: String) {
        guard activeID == id, let pack = packs.first(where: { $0.pack.identity.id == id })?.pack else { return }
        pet?.tuning = Preferences.resolvedTuning(for: pack)
        pet?.flags = Preferences.resolvedFlags(for: pack)
    }

    // MARK: appearance

    /// The look in force for a character: saved choices, else the pack's defaults.
    func appearance(for id: String) -> [String: String] {
        guard let pack = packs.first(where: { $0.pack.identity.id == id })?.pack else { return [:] }
        return pack.resolvedAppearance(Preferences.appearance(for: id))
    }

    /// Saves the choice and, for the running character, recreates it in place:
    /// the look is baked into the atlases when they load.
    func setAppearance(_ option: String, choice: String, for id: String) {
        guard let pack = packs.first(where: { $0.pack.identity.id == id })?.pack,
              pack.appearance.first(where: { $0.id == choice })?.options.contains(where: { $0.id == option }) == true
        else { return }
        var values = Preferences.appearance(for: id)
        guard pack.resolvedAppearance(values)[choice] != option else { return }
        values[choice] = option
        Preferences.setAppearance(values, for: id)
        if activeID == id, pet != nil { activate(id: id) } else { onChange?() }
    }

    func resetAppearance(id: String) {
        guard !Preferences.appearance(for: id).isEmpty else { return }
        Preferences.setAppearance([:], for: id)
        if activeID == id, pet != nil { activate(id: id) } else { onChange?() }
    }

    /// The pack's preview picture in the chosen look.
    func previewImage(for id: String) -> NSImage? {
        guard let loaded = packs.first(where: { $0.pack.identity.id == id }),
              let data = try? store.previewData(for: loaded),
              let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil),
              let look = Recolor.apply(image, table: loaded.pack.recolorTable(selection: Preferences.appearance(for: id)))
        else { return nil }
        return NSImage(cgImage: look, size: NSSize(width: look.width, height: look.height))
    }

    /// Credits for the About panel, from whatever is installed rather than from a
    /// list in source.
    var creditsText: String {
        (["Lodger engine and app: MIT License"] + packs.prefix(8).map {
            "\($0.pack.identity.name) character pack: \($0.pack.identity.license)"
        }).joined(separator: "\n")
    }

    func scales(for id: String) -> [Int] {
        packs.first { $0.pack.identity.id == id }?.pack.stage.scaleSteps ?? []
    }

    func scale(for id: String) -> Int {
        guard let pack = packs.first(where: { $0.pack.identity.id == id }) else { return 1 }
        let value = Preferences.scale(for: id, defaultValue: pack.pack.stage.defaultScale)
        return pack.pack.stage.scaleSteps.contains(value) ? value : pack.pack.stage.defaultScale
    }

    func setScale(_ scale: Int, for id: String) {
        guard scales(for: id).contains(scale) else { return }
        Preferences.setScale(scale, for: id)
        if activeID == id { activate(id: id) }
    }

    func reset(id: String) {
        Preferences.reset(packID: id)
        if activeID == id { activate(id: id) } else { onChange?() }
    }

    func setTuning(_ value: Double, name: String, for id: String) {
        guard value.isFinite, let pack = packs.first(where: { $0.pack.identity.id == id }),
              let knob = pack.pack.tuning[name], !knob.isToggle else { return }
        var values = Preferences.tuning(for: id)
        values[name] = min(knob.max, max(knob.min, value))
        Preferences.setTuning(values, for: id)
        if activeID == id { pet?.tuning = Preferences.resolvedTuning(for: pack.pack) }
    }

    /// Applies to the running pet at its next event or timeout; it is not restarted.
    func setFlag(_ value: Bool, name: String, for id: String) {
        guard let pack = packs.first(where: { $0.pack.identity.id == id }),
              pack.pack.tuning[name]?.isToggle == true else { return }
        var values = Preferences.flags(for: id)
        values[name] = value
        Preferences.setFlags(values, for: id)
        if activeID == id { pet?.flags = Preferences.resolvedFlags(for: pack.pack) }
    }

    func removablePack(for id: String) -> URL? {
        guard let loaded = packs.first(where: { $0.pack.identity.id == id }),
              loaded.root.deletingLastPathComponent().standardizedFileURL.resolvingSymlinksInPath().path
                == installationDirectory.standardizedFileURL.resolvingSymlinksInPath().path else { return nil }
        return loaded.root
    }

    /// Trash is reversible; bundled and development source packs cannot be removed.
    func remove(id: String) throws {
        guard let root = removablePack(for: id) else {
            throw PackStore.Failure.invalid("Only user-installed characters can be removed.")
        }
        try trash(root)
        let wasActive = activeID == id
        reload()
        if wasActive { activate(id: id) }
    }

    /// Validate into a staging directory before replacing an installed pack.
    /// A failed copy or decode leaves the existing installation untouched.
    @discardableResult
    func installPacks(from sources: [URL]) -> [String] { install(from: sources).messages }

    func install(from sources: [URL]) -> (installed: [String], messages: [String]) {
        var errors: [String] = []
        let selectedID = activeID
        let installer = PackInstaller(directory: installationDirectory)
        var installedIDs = Set<String>()
        var seen = Set<String>()
        for source in sources {
            do {
                let loaded = try store.load(root: source)
                guard seen.insert(loaded.pack.identity.id).inserted else {
                    throw PackStore.Failure.invalid("duplicate ID in this import batch: \(loaded.pack.identity.id)")
                }
                let result = try installer.install(from: source)
                installedIDs.insert(result.installed.pack.identity.id)
                errors += result.warnings
            } catch { errors.append("\(source.lastPathComponent): \(Self.describe(error))") }
        }
        reload()
        if selectedID == nil || installedIDs.contains(selectedID ?? "") { activate(id: selectedID) }
        return (packs.map(\.pack.identity.id).filter(installedIDs.contains), errors)
    }
}
