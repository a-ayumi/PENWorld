import Foundation

public enum PulsarDayPart: String, Sendable, Equatable {
    case morning
    case day
    case evening
    case night

    public static func from(hour: Int) -> PulsarDayPart {
        if hour >= 5, hour < 9 { return .morning }
        if hour >= 9, hour < 16 { return .day }
        if hour >= 16, hour < 19 { return .evening }
        return .night
    }
}

public enum PulsarCreatureActivity: String, Sendable, Equatable {
    case sleep
    case look
    case walk
    case play
    case eat
    case build
    case rest
    case stretch
    case prowl
    case hide

    public var descriptionText: String {
        switch self {
        case .sleep: "すやすや ねている"
        case .look: "よぞらを みている"
        case .walk: "おさんぽ している"
        case .play: "あそんでいる"
        case .eat: "ごはんを たべている"
        case .build: "いえを つくっている"
        case .rest: "ひなたぼっこ している"
        case .stretch: "のびを している"
        case .prowl: "うろうろ している"
        case .hide: "かくれている"
        }
    }

    public var shortLabel: String {
        switch self {
        case .sleep: "ねむり"
        case .look: "よぞら"
        case .walk: "おさんぽ"
        case .play: "あそび"
        case .eat: "ごはん"
        case .build: "けんちく"
        case .rest: "ひなたぼっこ"
        case .stretch: "のび"
        case .prowl: "うろうろ"
        case .hide: "かくれ"
        }
    }

    public var mark: String? {
        switch self {
        case .sleep: "z z"
        case .play: "♪"
        case .eat: "♥"
        case .build: "!"
        case .prowl: "?"
        case .look: "☆"
        case .walk, .rest, .stretch, .hide: nil
        }
    }
}

public struct PlacedCreature: Sendable, Equatable, Identifiable {
    public var id: String { "\(creature.id):\(spot.u):\(spot.v)" }

    public let creature: PulsarCreature
    public let activity: PulsarCreatureActivity
    public let spot: PulsarSpot

    public init(creature: PulsarCreature, activity: PulsarCreatureActivity, spot: PulsarSpot) {
        self.creature = creature
        self.activity = activity
        self.spot = spot
    }
}

public struct SimulatedPoint: Sendable, Equatable {
    public let x: Double
    public let y: Double
    public let size: Double
    public let altColor: Bool

    public init(x: Double, y: Double, size: Double, altColor: Bool = false) {
        self.x = x
        self.y = y
        self.size = size
        self.altColor = altColor
    }
}

public struct PulsarSimulatedScene: Sendable, Equatable {
    public let date: Date
    public let dayPart: PulsarDayPart
    public let placedCreatures: [PlacedCreature]
    public let fireflies: [SimulatedPoint]
    public let weatherParticles: [SimulatedPoint]
    public let statusLine: String
    public let primaryActivity: PulsarCreatureActivity?
    public let primaryPetName: String?
    public let relativeTimeText: String

    public init(
        date: Date,
        dayPart: PulsarDayPart,
        placedCreatures: [PlacedCreature],
        fireflies: [SimulatedPoint],
        weatherParticles: [SimulatedPoint],
        statusLine: String,
        primaryActivity: PulsarCreatureActivity?,
        primaryPetName: String?,
        relativeTimeText: String
    ) {
        self.date = date
        self.dayPart = dayPart
        self.placedCreatures = placedCreatures
        self.fireflies = fireflies
        self.weatherParticles = weatherParticles
        self.statusLine = statusLine
        self.primaryActivity = primaryActivity
        self.primaryPetName = primaryPetName
        self.relativeTimeText = relativeTimeText
    }
}

/// PULSAR.js の 15 分スロット乱数シミュレーションを Swift 6 へ忠実に移植
public struct PulsarWidgetSimulator: Sendable {
    public init() {}

    public func simulate(
        snapshot: PulsarWidgetSnapshot,
        at date: Date,
        calendar: Calendar = .current
    ) -> PulsarSimulatedScene {
        let hour = calendar.component(.hour, from: date)
        let part = PulsarDayPart.from(hour: hour)
        let nowMs = date.timeIntervalSince1970 * 1000.0
        let slot = UInt32(truncatingIfNeeded: Int64(floor(nowMs / (15.0 * 60000.0))))
        let atMod = UInt32(truncatingIfNeeded: Int64(snapshot.at) % 100_000)
        var rng = Mulberry32(seed: slot &* 7919 &+ atMod)

        let fireflies = makeFireflies(dayPart: part, rng: &rng)
        let placed = placeCreatures(snapshot: snapshot, dayPart: part, rng: &rng)
        let particles = makeWeatherParticles(weather: snapshot.weather, rng: &rng)

        let primary = placed.first(where: { $0.creature.team == .pet }) ?? placed.first
        let line = primary.map { "\($0.creature.name)は \($0.activity.descriptionText)" }
            ?? "みんな どこかへ でかけている"

        return PulsarSimulatedScene(
            date: date,
            dayPart: part,
            placedCreatures: placed,
            fireflies: fireflies,
            weatherParticles: particles,
            statusLine: line,
            primaryActivity: primary?.activity,
            primaryPetName: primary?.creature.name,
            relativeTimeText: Self.relativeTime(fromMs: snapshot.at, toMs: nowMs)
        )
    }

    private func makeFireflies(dayPart: PulsarDayPart, rng: inout Mulberry32) -> [SimulatedPoint] {
        guard dayPart == .night || dayPart == .evening else { return [] }
        let count = dayPart == .night ? 12 : 4
        return (0 ..< count).map { _ in
            SimulatedPoint(x: rng.nextUnit(), y: 0.2 + rng.nextUnit() * 0.7, size: 1.0)
        }
    }

    private func placeCreatures(
        snapshot: PulsarWidgetSnapshot,
        dayPart: PulsarDayPart,
        rng: inout Mulberry32
    ) -> [PlacedCreature] {
        var pool = snapshot.spots.isEmpty ? [PulsarSpot(u: 0.5, v: 0.7, k: 0.08)] : snapshot.spots
        var placed: [PlacedCreature] = []

        for creature in snapshot.who {
            let act = activity(for: creature, dayPart: dayPart, rng: &rng)
            if act == .hide { continue }
            guard !pool.isEmpty else { break }

            let index: Int
            if creature.team == .pet {
                var bestIdx = 0
                var bestScore = Double.greatestFiniteMagnitude
                for (idx, spot) in pool.enumerated() {
                    let dist = hypot(spot.u - 0.5, (spot.v - 0.58) * 1.4) * (0.7 + rng.nextUnit() * 0.6)
                    if dist < bestScore {
                        bestScore = dist
                        bestIdx = idx
                    }
                }
                index = bestIdx
            } else {
                index = Int(floor(rng.nextUnit() * Double(pool.count))) % pool.count
            }

            let chosen = pool.remove(at: index)
            placed.append(PlacedCreature(creature: creature, activity: act, spot: chosen))
        }
        placed.sort { $0.spot.v < $1.spot.v }
        return placed
    }

    private func makeWeatherParticles(weather: PulsarWeather, rng: inout Mulberry32) -> [SimulatedPoint] {
        guard weather == .rain || weather == .snow || weather == .ember else { return [] }
        let count = weather == .rain ? 56 : 36
        return (0 ..< count).map { _ in
            SimulatedPoint(
                x: rng.nextUnit(),
                y: rng.nextUnit(),
                size: 1.5 + rng.nextUnit() * 2.0,
                altColor: rng.nextUnit() < 0.5
            )
        }
    }

    private func activity(
        for creature: PulsarCreature,
        dayPart: PulsarDayPart,
        rng: inout Mulberry32
    ) -> PulsarCreatureActivity {
        let awakeAtNight = creature.night || creature.foe
        if dayPart == .night, !awakeAtNight {
            return rng.nextUnit() < 0.85 ? .sleep : .look
        }
        if dayPart != .night, creature.night {
            return .hide
        }
        if creature.foe {
            return rng.nextUnit() < 0.5 ? .prowl : .walk
        }
        let choices: [PulsarCreatureActivity] = switch dayPart {
        case .morning: [.eat, .eat, .walk, .play, .stretch]
        case .evening: [.build, .walk, .eat, .play, .rest]
        case .day, .night: [.build, .build, .walk, .play, .rest, .eat]
        }
        let idx = Int(floor(rng.nextUnit() * Double(choices.count))) % choices.count
        return choices[idx]
    }

    public static func relativeTime(fromMs: Double, toMs: Double) -> String {
        let minutes = Int(floor((toMs - fromMs) / 60000.0))
        if minutes < 60 { return "\(max(1, minutes))ふんまえ" }
        let hours = minutes / 60
        if hours < 48 { return "\(hours)じかんまえ" }
        return "\(hours / 24)にちまえ"
    }
}

private struct Mulberry32: Sendable {
    private var state: UInt32

    init(seed: UInt32) {
        state = seed
    }

    mutating func nextUnit() -> Double {
        state &+= 0x6D2B_79F5
        var mixed = state
        mixed = (mixed ^ (mixed >> 15)) &* (mixed | 1)
        mixed ^= mixed &+ ((mixed ^ (mixed >> 7)) &* (mixed | 61))
        let result = mixed ^ (mixed >> 14)
        return Double(result) / 4_294_967_296.0
    }
}
