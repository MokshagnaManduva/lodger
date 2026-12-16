import AppKit
import QuartzCore

/// The layered character: one `CALayer` per part, in declaration z-order.
///
/// ## The synchronisation problem, and why sockets are still free
///
/// A socket - a rigidly held prop - has to sit on a named anchor that **moves every
/// frame**. But the body's frames are advanced by the render server, so the app
/// process does not know which frame is on screen. Asking would mean sampling the
/// presentation layer every frame, which is exactly the poll Rule 2 forbids.
///
/// The answer is not to ask. The socket gets its *own* discrete keyframe animation
/// on `position`, built from the same `keyTimes` and duration as the parent's
/// `contentsRect` animation, and both are committed in the same transaction. The
/// render server then advances them together. The prop tracks a moving anchor
/// perfectly, and the app still does nothing per frame.
///
/// ## Why a float's target ignores per-frame anchor jitter
///
/// A `float` follower aims at the **mean** of its anchor across the clip, not the
/// per-frame value. If it chased the per-frame anchor, an idle breathing loop would
/// nudge the target a pixel or two forever, the spring would never settle, and the
/// display link would never be torn down - a Rule 2 violation hiding inside a
/// cosmetic detail. Per-frame variation is what the ambient bob is for. The spring
/// wakes when the *clip* changes or the window moves, settles, and sleeps.
public final class Body {

    public struct Part {
        public let decl: Pack.Part
        public let layer: CALayer
        public var spring: Spring?
        public var restCentre: CGPoint = .zero     // layer position when at rest
        /// The clip this part is currently showing, so hit testing knows which
        /// texture and cell to consult.
        public var clip: Pack.Clip?
        public var clipName: String?
    }

    /// One hit-testable piece of the character, as it is on screen right now.
    public struct HitPart {
        public let texture: String
        public let cell: Int
        /// Where this part's cell sits relative to the body's, in cell pixels.
        public let offset: CGPoint
        public let mirrored: Bool
    }

    public private(set) var parts: [Part] = []
    public private(set) var springsSettled = true

    /// Which way the character is currently facing.
    ///
    /// Mirroring is applied to the rig, so the whole character flips together - art,
    /// sockets and floats. A part that declares `mirrorWithBody: false` is
    /// counter-flipped so it keeps its own handedness and stays on the same visual
    /// side, which is what you want for something like a name tag.
    public private(set) var facing: Guard.Side = .left

    /// The layer every part hangs from.
    ///
    /// Locomotion animates *this* across a walk segment, so the whole character
    /// translates with one committed animation and the app does no per-frame work.
    /// It is a layer of our own because animating an `NSView`'s backing layer is
    /// fragile - AppKit manages that one.
    ///
    /// Verified experimentally: a position animation here composes with the
    /// per-frame `position` animations Body installs on socket children. Child
    /// positions are relative, so both run and the absolute position is their sum.
    public let rig = CALayer()

    private let pack: Pack
    private let scale: CGFloat
    private let cell: CGSize
    private let panelSize: CGSize
    private let margin: CGFloat
    private let atlas: (String) -> CGImage?
    private var animationStartedAt: CFTimeInterval = 0
    private var bodyClip: Pack.Clip?

    public var animationElapsed: TimeInterval {
        max(0, rig.convertTime(CACurrentMediaTime(), from: nil) - animationStartedAt)
    }

    public func visibleCell(of clip: Pack.Clip) -> Int {
        clip.frames[ClipTimeline(clip: clip, defaultFrameMs: pack.stage.defaultFrameMs)
            .sample(at: animationElapsed).index].cell
    }

    /// Frame deadlines only matter at pixels whose opacity can change. A moving
    /// attachment additionally needs presentation updates while the cursor lies
    /// in its swept cell. Outside these regions there is no routing wake.
    public func routingUpdate(cursor local: CGPoint, masks: [String: HitMask]) -> PointerMonitor.AnimationUpdate {
        guard !isPaused else { return .none }
        var delay: TimeInterval?
        var continuous = false
        var alwaysInside = false
        let elapsed = animationElapsed
        let flipped = rig.transform.m11 < 0
        func boundary(_ clip: Pack.Clip) {
            if let next = ClipTimeline(clip: clip, defaultFrameMs: pack.stage.defaultFrameMs).sample(at: elapsed).nextBoundary {
                delay = min(delay ?? next, next)
            }
        }
        for p in parts where p.decl.hitTest && !p.layer.isHidden {
            guard let clip = p.clip, let mask = masks[clip.texture] else { continue }
            let bind = p.decl.bind
            if bind.mode == "float" {
                let rest = centre(dx: 0, dy: 0)
                let dx = (p.restCentre.x - rest.x) / scale * (flipped && p.decl.mirrorWithBody ? -1 : 1)
                let dy = (rest.y - p.restCentre.y) / scale
                let xTravel = bind.maxOffset / scale + bind.bob.amplitudeX
                let yTravel = bind.maxOffset / scale + bind.bob.amplitudeY
                let swept = CGRect(x: dx - xTravel, y: dy - yTravel,
                                   width: cell.width + 2 * xTravel, height: cell.height + 2 * yTravel)
                guard swept.contains(local) else { continue }
                if !(p.spring?.settled ?? true) || bind.bob.amplitudeX > 0 || bind.bob.amplitudeY > 0 {
                    continuous = true
                    continue
                }
            }
            if bind.mode == "socket", let bodyClip {
                if let name = bind.anchor {
                    let base = baseAnchor(name, on: bodyClip)
                    let offsets = bodyClip.frames.compactMap { $0.anchors[name] }.map {
                        CGPoint(x: ($0.x - base.x + bind.offset.x) * (flipped ? -1 : 1),
                                y: $0.y - base.y + bind.offset.y)
                    }
                    let minX = offsets.map(\.x).min() ?? 0, maxX = offsets.map(\.x).max() ?? 0
                    let minY = offsets.map(\.y).min() ?? 0, maxY = offsets.map(\.y).max() ?? 0
                    guard CGRect(x: minX, y: minY, width: cell.width + maxX - minX,
                                 height: cell.height + maxY - minY).contains(local) else { continue }
                }
                // Its anchor positions use the body's clock, independent of the
                // attachment's own sprite clip. Both deadlines are relevant.
                boundary(bodyClip)
                boundary(clip)
                continue
            }
            let live = p.layer.presentation()?.position ?? p.layer.position
            let rest = centre(dx: 0, dy: 0)
            let dx = (live.x - rest.x) / scale * (flipped ? -1 : 1)
            let dy = (rest.y - live.y) / scale
            let column = Int(floor(local.x - dx)), y = Int(floor(local.y - dy))
            let mirrored = flipped != (p.layer.transform.m11 < 0)
            let x = mirrored ? mask.cellWidth - 1 - column : column
            let values = clip.frames.map { mask.opaque(cell: $0.cell, x: x, y: y) }
            if (bind.mode == "body" || bind.mode == "overlay"), values.allSatisfy({ $0 }) {
                alwaysInside = true
            }
            if let next = ClipTimeline(clip: clip, defaultFrameMs: pack.stage.defaultFrameMs).nextChange(at: elapsed, values: values) {
                delay = min(delay ?? next, next)
            }
        }
        if alwaysInside { return .none }
        if continuous { return .continuous }
        return delay.map { .after($0) } ?? .none
    }

    /// How far outside the cell the art can travel, in cell pixels. A window sized
    /// exactly to the cell clips a drifting float; this is what the panel pads by.
    public static func attachmentMargin(for pack: Pack) -> Int {
        let drift = pack.parts.compactMap { p -> Double? in
            guard p.bind.mode == "float" else { return nil }
            return p.bind.maxOffset + max(abs(p.bind.rest.x), abs(p.bind.rest.y))
        }.max() ?? 0
        return Int((drift + abs(groundShift(for: pack))).rounded(.up))
    }

    /// How far, in cell pixels, the art moves so that `ground.x` sits on the rig's
    /// centre line. The centre line is the pet's position and the axis it mirrors
    /// about, so without this a character whose feet are not in the middle of its
    /// cell jumps sideways every time it turns round.
    private static func groundShift(for pack: Pack) -> Double {
        Double(pack.stage.cell.w) / 2 - Double(pack.stage.ground.x)
    }

    public init(pack: Pack, host: CALayer, scale: Int? = nil,
                atlas: @escaping (String) -> CGImage?) {
        self.pack = pack
        self.scale = CGFloat(scale ?? pack.stage.defaultScale)
        self.cell = CGSize(width: pack.stage.cell.w, height: pack.stage.cell.h)
        self.margin = CGFloat(Body.attachmentMargin(for: pack))
        let panelWidth = (cell.width + margin * 2) * self.scale
        let panelHeight = (cell.height + margin * 2) * self.scale
        self.panelSize = CGSize(width: panelWidth, height: panelHeight)
        self.atlas = atlas

        rig.frame = CGRect(origin: .zero, size: panelSize)
        host.addSublayer(rig)

        // Declaration order is z-order unless a part overrides it.
        let ordered = pack.parts.enumerated()
            .sorted { ($0.element.z ?? $0.offset, $0.offset) < ($1.element.z ?? $1.offset, $1.offset) }
        for (_, decl) in ordered {
            let layer = CALayer()
            // Each part layer is one cell, centred in the padded panel.
            let origin = margin * self.scale
            let width = cell.width * self.scale
            let height = cell.height * self.scale
            layer.frame = CGRect(x: origin, y: origin, width: width, height: height)
            layer.magnificationFilter = .nearest
            layer.minificationFilter = .nearest
            rig.addSublayer(layer)
            var p = Part(decl: decl, layer: layer)
            if case let b = decl.bind, b.mode == "float" {
                p.spring = Spring(stiffness: b.stiffness, damping: b.damping, mass: b.mass,
                                  maxOffset: b.maxOffset, sleepThreshold: b.sleepThreshold,
                                  lag: b.lag)
            }
            parts.append(p)
        }
    }

    /// Face `side`, mirroring if the clip allows it and the art is drawn the other
    /// way round. A clip marked `mirrorable: false` is never flipped: its author is
    /// saying the art already faces correctly.
    public func setFacing(_ side: Guard.Side, clip: Pack.Clip) {
        applyFacing(side, clip: clip, positionsReset: false)
    }

    private func applyFacing(_ side: Guard.Side, clip: Pack.Clip, positionsReset: Bool) {
        facing = side
        let drawn: Guard.Side = pack.stage.artFacing == "right" ? .right : .left
        let wasFlipped = rig.transform.m11 < 0
        let shouldFlip = clip.mirrorable && side != drawn
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        let shift = CGFloat(Body.groundShift(for: pack)) * scale
        rig.transform = shouldFlip
            ? CATransform3DConcat(CATransform3DMakeScale(-1, 1, 1), CATransform3DMakeTranslation(-shift, 0, 0))
            : CATransform3DMakeTranslation(shift, 0, 0)
        for p in parts {
            guard !p.decl.mirrorWithBody else {
                p.layer.transform = CATransform3DIdentity
                continue
            }
            // Undo the parent's mirror for this one part, and reflect its position
            // back so it does not swap sides either.
            p.layer.transform = shouldFlip ? CATransform3DMakeScale(-1, 1, 1)
                                           : CATransform3DIdentity
            if positionsReset ? shouldFlip : shouldFlip != wasFlipped {
                p.layer.position = CGPoint(x: panelSize.width - p.layer.position.x,
                                           y: p.layer.position.y)
            }
        }
        CATransaction.commit()
    }

    /// The rig's natural size in points. The window may be wider during a walk; the
    /// rig slides inside it.
    public var rigSize: CGSize { panelSize }

    /// Convert a cell-space offset (y down) into a layer centre (y up).
    private func centre(dx: Double, dy: Double) -> CGPoint {
        CGPoint(x: panelSize.width / 2 + CGFloat(dx) * scale,
                y: panelSize.height / 2 - CGFloat(dy) * scale)
    }

    private func anchor(_ name: String, on clip: Pack.Clip, frame i: Int) -> CGPoint? {
        guard i < clip.frames.count, let p = clip.frames[i].anchors[name] else { return nil }
        return CGPoint(x: p.x, y: p.y)
    }

    /// An attachment is authored **in place**: drawn in a cell the same size as the
    /// body's, already where it belongs at the clip's first frame. The anchor then
    /// supplies *motion* only - the part moves by `anchor[i] - anchor[0]`.
    ///
    /// The alternative (place the part's pivot onto the parent's absolute anchor)
    /// was tried first and is worse: it needs a pivot declared on every attachment,
    /// it is easy to get wrong by tens of pixels, and getting it wrong pushes the
    /// art outside the window where it is silently clipped.
    private func baseAnchor(_ name: String, on clip: Pack.Clip) -> CGPoint {
        anchor(name, on: clip, frame: 0)
            ?? CGPoint(x: pack.stage.ground.x, y: pack.stage.ground.y)
    }

    // MARK: applying a state

    public func apply(state: String, bodyClip: Pack.Clip) {
        self.bodyClip = bodyClip
        animationStartedAt = rig.convertTime(CACurrentMediaTime(), from: nil)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }
        let bodyMs = bodyClip.durations(default: pack.stage.defaultFrameMs)
        let bodyKeyTimes = SpriteLayer.keyTimes(durationsMs: bodyMs)
        let bodyDuration = Double(bodyMs.reduce(0, +)) / 1000
        let repeats = bodyClip.loop != .none
        let autoreverse = bodyClip.loop == .pingpong

        for i in parts.indices {
            let p = parts[i]
            let decl = p.decl
            let visible = decl.visible(in: state)
            p.layer.isHidden = !visible
            guard visible else {
                p.layer.removeAllAnimations()
                continue
            }

            switch decl.bind.mode {
            case "body":
                install(clip: bodyClip, on: p.layer)
                parts[i].clip = bodyClip
                p.layer.position = centre(dx: 0, dy: 0)
                parts[i].restCentre = p.layer.position

            case "overlay":
                if let name = decl.bind.clip, let c = pack.clips[name] {
                    install(clip: c, on: p.layer)
                    parts[i].clip = c
                }
                p.layer.position = centre(dx: 0, dy: 0)
                parts[i].restCentre = p.layer.position

            case "socket":
                applySocket(&parts[i], bodyClip: bodyClip, keyTimes: bodyKeyTimes,
                            duration: bodyDuration, repeats: repeats, autoreverse: autoreverse)

            case "float":
                applyFloat(&parts[i], bodyClip: bodyClip)

            default:
                p.layer.isHidden = true
            }
        }
        refreshSettled()
        // Layers were just rebuilt, so re-apply the mirror.
        applyFacing(facing, clip: bodyClip, positionsReset: true)
    }

    /// Everything the pointer could be over, with each piece's current offset.
    ///
    /// Discrete sockets share the sprite clock; continuously moving parts use
    /// presentation geometry. Called on pointer events and scoped routing wakes.
    public func hitParts(visibleCell: (Pack.Clip) -> Int) -> [HitPart] {
        var out: [HitPart] = []
        for p in parts {
            guard p.decl.hitTest, !p.layer.isHidden, let clip = p.clip else { continue }
            var live = p.layer.presentation()?.position ?? p.layer.position
            if p.decl.bind.mode == "socket", let bodyClip, bodyClip.frames.count > 1,
               let name = p.decl.bind.anchor {
                // At a scheduled boundary the presentation tree may still be the
                // previous compositor frame. Resolve discrete anchors with the
                // same explicit clock as the sprite instead of keeping that hit.
                let index = ClipTimeline(clip: bodyClip, defaultFrameMs: pack.stage.defaultFrameMs)
                    .sample(at: animationElapsed).index
                let base = baseAnchor(name, on: bodyClip)
                let point = anchor(name, on: bodyClip, frame: index) ?? base
                live = centre(dx: point.x - base.x + p.decl.bind.offset.x,
                              dy: point.y - base.y + p.decl.bind.offset.y)
            }
            let rest = centre(dx: 0, dy: 0)
            let rigFlipped = rig.transform.m11 < 0
            let offset = CGPoint(x: (live.x - rest.x) / scale * (rigFlipped ? -1 : 1),
                                 y: (rest.y - live.y) / scale)   // layer y is up
            out.append(HitPart(texture: clip.texture,
                               cell: visibleCell(clip),
                               offset: offset,
                               mirrored: rigFlipped != (p.layer.transform.m11 < 0)))
        }
        return out
    }

    private func install(clip: Pack.Clip, on layer: CALayer) {
        guard let tex = pack.textures[clip.texture], let image = atlas(clip.texture) else { return }
        if layer.contents as AnyObject? !== image { layer.contents = image }
        SpriteLayer.install(clip: clip, texture: tex,
                            defaultFrameMs: pack.stage.defaultFrameMs, into: layer,
                            beginTime: layer.convertTime(animationStartedAt, from: rig))
    }

    private func applySocket(_ p: inout Part, bodyClip: Pack.Clip, keyTimes: [NSNumber],
                             duration: Double, repeats: Bool, autoreverse: Bool) {
        let bind = p.decl.bind
        let ownClip = bind.clip.flatMap { pack.clips[$0] }
        let clip = bind.frames == "clip" ? (ownClip ?? bodyClip) : bodyClip
        install(clip: clip, on: p.layer)
        p.clip = clip

        let off = bind.offset
        guard let anchorName = bind.anchor else { return }
        let base = baseAnchor(anchorName, on: bodyClip)

        // One position per body frame, animated on the body's own timeline so the
        // render server keeps them in lockstep. No per-frame work in this process.
        var centres: [CGPoint] = []
        for i in bodyClip.frames.indices {
            let a = anchor(anchorName, on: bodyClip, frame: i) ?? base
            centres.append(centre(dx: a.x - base.x + off.x, dy: a.y - base.y + off.y))
        }
        p.layer.removeAnimation(forKey: "socket")
        guard let first = centres.first else { return }
        p.layer.position = first
        p.restCentre = first
        guard centres.count > 1, duration > 0 else { return }

        let move = CAKeyframeAnimation(keyPath: "position")
        move.values = centres.map { NSValue(point: $0) }
        move.keyTimes = keyTimes
        move.calculationMode = .discrete
        move.duration = duration
        move.beginTime = p.layer.convertTime(animationStartedAt, from: rig)
        move.repeatCount = repeats ? .infinity : 1
        move.autoreverses = autoreverse
        move.isRemovedOnCompletion = false
        move.fillMode = .forwards
        p.layer.add(move, forKey: "socket")
    }

    private func applyFloat(_ p: inout Part, bodyClip: Pack.Clip) {
        let bind = p.decl.bind
        if let name = bind.clip, let c = pack.clips[name] {
            install(clip: c, on: p.layer)
            p.clip = c
        }

        // Mean anchor across the clip - deliberately not the per-frame value.
        var sum = CGPoint.zero, n = 0
        if let anchorName = bind.anchor {
            for i in bodyClip.frames.indices {
                if let a = anchor(anchorName, on: bodyClip, frame: i) {
                    sum.x += a.x; sum.y += a.y; n += 1
                }
            }
        }
        let base = bind.anchor.map { baseAnchor($0, on: bodyClip) }
            ?? CGPoint(x: pack.stage.ground.x, y: pack.stage.ground.y)
        let mean = n > 0 ? CGPoint(x: sum.x / Double(n), y: sum.y / Double(n)) : base
        let target = centre(dx: mean.x - base.x + bind.rest.x,
                            dy: mean.y - base.y + bind.rest.y)

        if p.restCentre != target {
            // The clip changed the target: let the follower drift over rather than
            // teleport, which is the whole point of a float.
            if p.restCentre != .zero {
                p.spring?.displace(by: CGVector(dx: p.restCentre.x - target.x,
                                                dy: p.restCentre.y - target.y))
            }
            p.restCentre = target
        }
        p.layer.position = target
        installBob(on: p.layer, bind: bind, centre: target)
    }

    /// The ambient bob is a plain `CABasicAnimation`: committed once, run by the
    /// render server, no CPU. It is what a settled float does instead of ticking.
    private func installBob(on layer: CALayer, bind: Pack.Bind, centre: CGPoint) {
        layer.removeAnimation(forKey: "bob")
        let bob = bind.bob
        guard bob.amplitudeX > 0 || bob.amplitudeY > 0, bob.periodMs > 0 else { return }
        let a = CAKeyframeAnimation(keyPath: "position")
        a.values = [
            NSValue(point: centre),
            NSValue(point: CGPoint(x: centre.x + CGFloat(bob.amplitudeX) * scale,
                                   y: centre.y - CGFloat(bob.amplitudeY) * scale)),
            NSValue(point: centre),
            NSValue(point: CGPoint(x: centre.x - CGFloat(bob.amplitudeX) * scale,
                                   y: centre.y + CGFloat(bob.amplitudeY) * scale)),
            NSValue(point: centre),
        ]
        a.calculationMode = .cubicPaced
        a.duration = Double(bob.periodMs) / 1000
        a.repeatCount = .infinity
        a.timeOffset = a.duration * bob.phase
        a.isRemovedOnCompletion = false
        layer.add(a, forKey: "bob")
    }

    /// Freeze or resume every animation under the rig.
    ///
    /// Used when the pet is fully covered by another window. Animating behind a
    /// full-screen editor is work nobody can see, and the render server still
    /// composites it - so occlusion should stop the animation, not merely tell the
    /// pack about it.
    public func setPaused(_ paused: Bool) {
        if paused {
            guard rig.speed != 0 else { return }
            let t = rig.convertTime(CACurrentMediaTime(), from: nil)
            rig.speed = 0
            rig.timeOffset = t
        } else {
            guard rig.speed == 0 else { return }
            let paused = rig.timeOffset
            rig.speed = 1
            rig.timeOffset = 0
            rig.beginTime = 0
            rig.beginTime = rig.convertTime(CACurrentMediaTime(), from: nil) - paused
        }
    }

    public var isPaused: Bool { rig.speed == 0 }

    // MARK: springs

    /// Nudge every float, e.g. because the window moved.
    public func displaceFloats(by d: CGVector) {
        for i in parts.indices where parts[i].spring != nil {
            parts[i].spring?.displace(by: d)
        }
        refreshSettled()
    }

    /// Integrate. Returns true once every spring is at rest, which is the engine's
    /// signal to tear the display link down.
    @discardableResult
    public func stepSprings(_ dt: TimeInterval) -> Bool {
        // Early out before touching Core Animation at all. A transaction commit per
        // tick for zero unsettled springs is pure waste, and the locomotion tick
        // calls this every frame.
        guard parts.contains(where: { !($0.spring?.settled ?? true) }) else {
            springsSettled = true
            return true
        }
        var all = true
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for i in parts.indices {
            guard var s = parts[i].spring, !s.settled else { continue }
            s.step(dt)
            parts[i].spring = s
            let c = parts[i].restCentre
            parts[i].layer.position = CGPoint(x: c.x + s.offset.x, y: c.y + s.offset.y)
            if s.settled {
                // Back to rest: hand motion back to the render server.
                installBob(on: parts[i].layer, bind: parts[i].decl.bind, centre: c)
            } else {
                all = false
            }
        }
        CATransaction.commit()
        springsSettled = all
        return all
    }

    private func refreshSettled() {
        springsSettled = parts.allSatisfy { $0.spring?.settled ?? true }
    }
}
