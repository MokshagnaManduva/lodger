import AppKit
import LodgerEngine

/// A whole `Pet` - panel, scheduler, drag callbacks - driven by synthetic packs.
/// The pure parts have their own checks; these cover what only exists once the
/// parts are joined, which is where every defect here was found.
private func livePack(_ states: String, initial: String, ground: String = #"{"x":8,"y":16}"#,
                      parts: String = #"[{"name":"body","bind":{"mode":"body"}}]"#,
                      clips: String = "") throws -> PackStore.Loaded {
    let root = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("lodger-live-\(UUID().uuidString)")
    try FileManager.default.copyItem(at: fixtures.appendingPathComponent("test.solidsquare"), to: root)
    let json = #"""
    {"format":2,
     "identity":{"id":"test.live","name":"L","version":"1.0.0","author":"t","license":"CC0-1.0"},
     "stage":{"cell":{"w":16,"h":16},"bodyHeight":16,"ground":\#(ground),"defaultScale":2},
     "textures":{"sq":{"file":"atlas/sq.png","columns":1,"rows":1}},
     "clips":{"still":{"texture":"sq","loop":"forever","frames":[{"cell":0,"ms":1000}]},
              "brief":{"texture":"sq","loop":"none","frames":[{"cell":0,"ms":150}]}\#(clips)},
     "parts":\#(parts),
     "initialState":"\#(initial)","states":\#(states)}
    """#
    try Data(json.utf8).write(to: root.appendingPathComponent("pack.json"))
    return try PackStore(searchPaths: []).load(root: root)
}

private func spin(_ seconds: Double, until done: () -> Bool = { false }) {
    let end = Date().addingTimeInterval(seconds)
    while Date() < end && !done() { RunLoop.main.run(until: Date().addingTimeInterval(0.01)) }
}

func runLivePetChecks() throws {
    section("live pet — drag, walk, edges and recovery")
    let held = #""held":{"clip":"still","motion":{"type":"drag"},"interrupts":[{"on":"pointer.release","state":"rest"}]}"#
    func view(_ p: Pet) -> ClickForwardingView { p.panel.contentView as! ClickForwardingView }

    // Grabbing mid-walk: the walk is animated by the render server, so the pet is
    // not where the stretch began. The drag must start from where it visibly is.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":100,"direction":"right"},"duration":{"minMs":4000,"maxMs":4000},
           "next":[{"state":"rest","weight":1}],"interrupts":[{"on":"pointer.grab","state":"held"}]},\#(held)}
        """#, initial: "stroll"))
        p.place(at: CGPoint(x: (p.world.left + p.world.right) / 2, y: p.world.floor))
        p.start(); defer { p.stop() }
        spin(0.5)
        let at = p.feet
        view(p).onDragBegin?(at); view(p).onDrag?(at)
        check(p.director.current == "held" && abs(p.feet.x - at.x) < 12,
              "grabbing mid-walk keeps the visible position", "walked to \(at.x), dragged at \(p.feet.x)")
    }

    // A pack draws at its own scale; "logical px per second" must follow it.
    do {
        let pack = try livePack(#"""
        {"rest":{"clip":"still","quiescent":true},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":20,"direction":"right"},"duration":{"minMs":4000,"maxMs":4000},"next":[{"state":"rest","weight":1}]}}
        """#, initial: "stroll")
        var travelled: [Double] = []
        for scale in [1, 3] {
            let p = Pet(loaded: pack, scale: scale)
            p.place(at: CGPoint(x: (p.world.left + p.world.right) / 2, y: p.world.floor))
            let from = p.feet.x
            p.start(); let began = Date(); spin(0.6)
            travelled.append((p.feet.x - from) / Date().timeIntervalSince(began)); p.stop()
        }
        check(near(travelled[0], 20, 2) && near(travelled[1], 60, 5), "walking speed scales with the display size, so feet do not slide", "\(travelled)")
    }

    // Picked up during an action that does not listen for a grab: the drag takes
    // hold as soon as a state that does listen is entered, mouse still down.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"busy":{"clip":"brief","duration":"clip","next":[{"state":"rest","weight":1}]},
         "rest":{"clip":"still","quiescent":true,"interrupts":[{"on":"pointer.grab","state":"held"}]},\#(held)}
        """#, initial: "busy"))
        p.start(); defer { p.stop() }
        let at = p.feet
        view(p).onDragBegin?(at); view(p).onDrag?(CGPoint(x: at.x + 5, y: at.y))
        check(p.director.current == "busy", "a state that ignores a grab is not interrupted")
        spin(1) { p.director.current != "busy" }
        view(p).onDrag?(CGPoint(x: at.x + 40, y: at.y + 30))
        check(p.director.current == "held", "a drag still in progress takes hold once the state allows it", p.director.current)
        view(p).onDragEnd?()
        check(p.director.current == "rest", "and releases normally")
    }

    // Walking into an edge that the pack says nothing about must not strand it.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":200,"direction":"right"},"duration":{"minMs":4000,"maxMs":4000},"next":[{"state":"rest","weight":1}]}}
        """#, initial: "stroll"))
        p.place(at: CGPoint(x: p.world.right - 30, y: p.world.floor))
        p.start(); defer { p.stop() }
        spin(1.5) { p.director.current == "rest" }
        check(p.director.current == "rest", "an unhandled edge ends the walk instead of stranding the pet", p.director.current)
        let q = Pet(loaded: p.loaded)
        q.place(at: CGPoint(x: q.world.right, y: q.world.floor)); q.start(); defer { q.stop() }
        check(q.director.current == "rest", "so does starting against the edge", q.director.current)
    }

    // Landing that the pack ignores must not leave a 60 Hz link running forever.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"drop":{"clip":"still","motion":{"type":"fall","gravity":9000,"terminal":7000}},"rest":{"clip":"still","quiescent":true}}
        """#, initial: "drop"))
        p.start(); defer { p.stop() }
        p.panel.orderFrontRegardless()
        spin(1.5) { p.springTicks > 2 && !p.hasDisplayLink }
        check(p.springTicks > 0 && !p.hasDisplayLink, "an unhandled landing still stops the display link", "ticks \(p.springTicks)")
    }

    // stateAge is part of the published guard vocabulary.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true,"interrupts":[{"on":"pointer.click","state":"old","when":{"stateAge":{"op":"gte","sec":0.3}}}]},
         "old":{"clip":"still","quiescent":true}}
        """#, initial: "rest"))
        p.start(); defer { p.stop() }
        view(p).onClick?(1)
        check(p.director.current == "rest", "stateAge blocks a young state")
        spin(0.4); view(p).onClick?(1)
        check(p.director.current == "old", "stateAge advances while the pet runs", p.director.current)
    }

    // The display arrangement or Dock can change under any pack.
    do {
        let p = Pet(loaded: try livePack(#"{"rest":{"clip":"still","quiescent":true}}"#, initial: "rest"))
        p.start(); defer { p.stop() }
        check(p.systemEvents.installed.contains(.displays), "display changes are watched for every pack")
        p.place(at: CGPoint(x: p.world.left + 80, y: p.world.floor + 500))
        check(p.feet.y == CGFloat(p.world.floor), "placing a pet stands it on the floor, never mid-air", "y \(p.feet.y) floor \(p.world.floor)")
    }

    // Events that carry a direction or a boolean match it exactly.
    do {
        let pack = try livePack(#"""
        {"a":{"clip":"still","quiescent":true,"interrupts":[
            {"on":{"edge.reached":"left"},"state":"l"},{"on":{"edge.reached":"right"},"state":"r"},
            {"on":{"power.onBattery":false},"state":"mains"},{"on":{"power.onBattery":true},"state":"battery"}]},
         "l":{"clip":"still","quiescent":true},"r":{"clip":"still","quiescent":true},
         "mains":{"clip":"still","quiescent":true},"battery":{"clip":"still","quiescent":true}}
        """#, initial: "a").pack
        func go(_ e: String, _ v: Double) -> String? { Director(pack: pack).deliver(event: e, value: v, Guard.Context())?.state }
        check(go("edge.reached", 0) == "l" && go("edge.reached", 1) == "r", "each edge reaches its own interrupt", "\(go("edge.reached", 0) ?? "-") \(go("edge.reached", 1) ?? "-")")
        check(go("power.onBattery", 1) == "battery" && go("power.onBattery", 0) == "mains", "a false event is not fired by true", "\(go("power.onBattery", 1) ?? "-")")
    }

    // Where the art really is on screen, from the layer tree rather than from the
    // engine's own bookkeeping.
    func rig(_ p: Pet) -> CALayer { p.panel.contentView!.layer!.sublayers!.first { $0.sublayers != nil }! }
    func drawnX(_ p: Pet) -> CGFloat { p.panel.frame.minX + rig(p).position.x }

    // A walk that runs to completion must leave the window as it found it.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true,"interrupts":[{"on":"pointer.grab","state":"held"}]},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":100,"direction":"right"},"duration":{"minMs":600,"maxMs":600},"next":[{"state":"rest","weight":1}]},\#(held)}
        """#, initial: "stroll"))
        p.place(at: CGPoint(x: (p.world.left + p.world.right) / 2, y: p.world.floor))
        let width = p.panel.frame.width
        p.start(); defer { p.stop() }
        spin(2) { p.director.current == "rest" }
        check(p.director.current == "rest" && p.panel.frame.width == width, "a finished walk returns the window to its own size", "\(p.panel.frame.width) vs \(width)")
        let at = p.feet
        view(p).onDragBegin?(at); view(p).onDrag?(CGPoint(x: at.x + 10, y: at.y + 10))
        check(abs(drawnX(p) - (at.x + 10)) <= 1, "dragging after a walk keeps the character under the cursor", "drawn \(drawnX(p)), cursor \(at.x + 10)")
    }

    // A display change mid-walk carries on walking from the same place.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":50,"direction":"right"},"duration":{"minMs":1000,"maxMs":1000},"next":[{"state":"rest","weight":1}]}}
        """#, initial: "stroll"))
        p.place(at: CGPoint(x: (p.world.left + p.world.right) / 2, y: p.world.floor))
        p.start(); defer { p.stop() }
        spin(0.3)
        let before = p.feet.x
        p.systemEvents.onEvent?("display.changed", nil)
        check(p.isWalking && abs(p.feet.x - before) < 5, "a display change mid-walk does not move or strand the pet")
        spin(2) { p.director.current == "rest" }
        check(p.director.current == "rest" && !p.isWalking, "and the walk still ends on time")
    }

    // Covered by another window mid-walk: the art freezes but the walk's clock does
    // not, so uncovering must put the art back where the walk has got to.
    do {
        let p = Pet(loaded: try livePack(#"""
        {"rest":{"clip":"still","quiescent":true},
         "stroll":{"clip":"still","motion":{"type":"walk","speed":50,"direction":"right"},"duration":{"minMs":2000,"maxMs":2000},"next":[{"state":"rest","weight":1}]}}
        """#, initial: "stroll"))
        p.place(at: CGPoint(x: (p.world.left + p.world.right) / 2, y: p.world.floor))
        p.start(); defer { p.stop() }
        p.systemEvents.onOcclusionChanged?(true); spin(0.8); p.systemEvents.onOcclusionChanged?(false)
        let slide = rig(p).animation(forKey: "walk") as? CABasicAnimation
        let from = (slide?.fromValue as? NSValue)?.pointValue.x ?? -1
        check(slide != nil && abs(p.panel.frame.minX + from - p.feet.x) < 6 && slide!.duration < 1.3,
              "uncovering mid-walk resumes from the walk's real position", "from \(p.panel.frame.minX + from), feet \(p.feet.x), \(slide?.duration ?? 0)s left")
    }

    // Art whose feet are not in the middle of its cell must turn around its feet.
    do {
        let pack = try livePack(#"{"rest":{"clip":"still","quiescent":true,"facing":"left"},"turned":{"clip":"still","quiescent":true,"facing":"right"}}"#,
                                initial: "rest", ground: #"{"x":12,"y":16}"#)
        func feetOnScreen(_ state: String) -> CGFloat {
            let p = Pet(loaded: pack, scale: 2)
            _ = p.director.enter(state, reason: "test")
            p.place(at: CGPoint(x: 400, y: 0)); p.start(); defer { p.stop() }
            let r = rig(p), body = r.sublayers![0]
            // ground.x = 12 of 16 across the body layer, through the rig's transform
            let local = CGPoint(x: body.frame.minX + 12 * 2, y: body.frame.midY)
            return p.panel.frame.minX + r.convert(local, to: p.panel.contentView!.layer).x
        }
        let l = feetOnScreen("rest"), r = feetOnScreen("turned")
        check(near(l, r, 0.01) && near(l, 400, 1), "turning pivots on the feet, not the middle of the cell", "left \(l), right \(r)")
    }

    // Two launches should not be the same day twice.
    do {
        let pack = try livePack(#"""
        {"a":{"clip":"brief","duration":"clip","next":[{"state":"a","weight":1},{"state":"b","weight":1}]},
         "b":{"clip":"brief","duration":"clip","next":[{"state":"a","weight":1},{"state":"b","weight":1}]}}
        """#, initial: "a")
        func day() -> [String] { let p = Pet(loaded: pack); return (0..<64).compactMap { _ in p.director.timeout(Guard.Context())?.state } }
        check(day() != day(), "each run makes its own choices")
    }

    // A hand is never perfectly still: a click with a pixel of travel is a click.
    do {
        let v = ClickForwardingView(frame: CGRect(x: 0, y: 0, width: 10, height: 10))
        var log: [String] = [], at = CGPoint(x: 100, y: 100)
        v.cursorLocation = { at }
        v.onClick = { log.append("click\($0)") }; v.onDragBegin = { _ in log.append("begin") }
        v.onDrag = { _ in log.append("drag") }; v.onDragEnd = { log.append("end") }
        v.onSecondaryClick = { _ in log.append("menu") }
        func event(_ t: NSEvent.EventType) -> NSEvent {
            NSEvent.mouseEvent(with: t, location: .zero, modifierFlags: [], timestamp: 0, windowNumber: 0, context: nil, eventNumber: 0, clickCount: 1, pressure: 0)!
        }
        v.mouseDown(with: event(.leftMouseDown)); at.x += 2; v.mouseDragged(with: event(.leftMouseDragged)); v.mouseUp(with: event(.leftMouseUp))
        check(log == ["click1"], "a click that wobbles is still a click", "\(log)")
        log = []
        v.mouseDown(with: event(.leftMouseDown)); at.x += 9; v.mouseDragged(with: event(.leftMouseDragged)); v.mouseUp(with: event(.leftMouseUp))
        check(log == ["begin", "drag", "end"], "a real drag is not a click", "\(log)")
        log = []
        v.rightMouseDown(with: event(.rightMouseDown))
        check(log == ["menu"], "a secondary click reaches the host", "\(log)")
    }
}
