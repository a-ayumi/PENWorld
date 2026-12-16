import Foundation

public enum PulsarConstants {
    public static let appGroupID = "group.com.ayumi.penworld"
    public static let widgetKind = "PulsarDioramaWidget"
    public static let snapshotFileName = "pulsar-widget-snapshot.json"
    public static let careStateFileName = "pulsar-pet-care.json"
    public static let backdropFileName = "pulsar-backdrop.jpg"
    public static let spritesDirectoryName = "pulsar-sprites"
    public static let deepLinkURL = URL(string: "penworld://open")!
}

public enum PulsarWeather: String, Codable, Sendable, CaseIterable {
    case sun
    case cloud
    case rain
    case snow
    case ember

    public var label: String {
        switch self {
        case .sun: "はれ"
        case .cloud: "くもり"
        case .rain: "あめ"
        case .snow: "ゆき"
        case .ember: "ひのこ"
        }
    }

    public var sfSymbol: String {
        switch self {
        case .sun: "sun.max.fill"
        case .cloud: "cloud.fill"
        case .rain: "cloud.rain.fill"
        case .snow: "snowflake"
        case .ember: "flame.fill"
        }
    }
}

public enum PulsarTeam: String, Codable, Sendable {
    case pet
    case friend
    case wild
}

public struct PulsarSpot: Codable, Sendable, Equatable {
    public let u: Double
    public let v: Double
    public let k: Double

    public init(u: Double, v: Double, k: Double) {
        self.u = u
        self.v = v
        self.k = k
    }
}

public struct PulsarCreature: Codable, Sendable, Equatable, Identifiable {
    public var id: String { "\(team.rawValue):\(name):\(sprite)" }

    public let name: String
    public let sprite: String
    public let team: PulsarTeam
    public let foe: Bool
    public let night: Bool
    public let float: Bool
    public let h: Double

    public init(
        name: String,
        sprite: String,
        team: PulsarTeam,
        foe: Bool,
        night: Bool,
        float: Bool,
        h: Double
    ) {
        self.name = name
        self.sprite = sprite
        self.team = team
        self.foe = foe
        self.night = night
        self.float = float
        self.h = h
    }
}

public struct PulsarWidgetSnapshot: Codable, Sendable, Equatable {
    public let v: Int
    public let at: Double
    public let url: String?
    public let stage: String
    public let village: String
    public let weather: PulsarWeather
    public let night: Double
    public let gen: Int
    public let houses: Int
    public let image: String
    public let spots: [PulsarSpot]
    public let who: [PulsarCreature]
    public let sprites: [String: String]
    public let coins: Int?
    public let petState: String?
    public let petSpecies: String?
    public let petHp: Int?

    public init(
        v: Int = 1,
        at: Double,
        url: String? = nil,
        stage: String,
        village: String,
        weather: PulsarWeather,
        night: Double,
        gen: Int,
        houses: Int,
        image: String,
        spots: [PulsarSpot],
        who: [PulsarCreature],
        sprites: [String: String],
        coins: Int? = nil,
        petState: String? = nil,
        petSpecies: String? = nil,
        petHp: Int? = nil
    ) {
        self.v = v
        self.at = at
        self.url = url
        self.stage = stage
        self.village = village
        self.weather = weather
        self.night = night
        self.gen = gen
        self.houses = houses
        self.image = image
        self.spots = spots
        self.who = who
        self.sprites = sprites
        self.coins = coins
        self.petState = petState
        self.petSpecies = petSpecies
        self.petHp = petHp
    }

    public var capturedDate: Date {
        Date(timeIntervalSince1970: at / 1000.0)
    }

    public var primaryPet: PulsarCreature? {
        who.first(where: { $0.team == .pet }) ?? who.first
    }

    public var headerTitle: String {
        village.isEmpty ? stage : "\(stage)・\(village)"
    }

    public static func sample() -> PulsarWidgetSnapshot {
        PulsarWidgetSnapshot(
            at: Date().timeIntervalSince1970 * 1000,
            stage: "はじまりの森",
            village: "パルサーむら",
            weather: .sun,
            night: 0,
            gen: 1,
            houses: 2,
            image: "",
            spots: [
                PulsarSpot(u: 0.5, v: 0.68, k: 0.14),
                PulsarSpot(u: 0.3, v: 0.62, k: 0.12),
                PulsarSpot(u: 0.72, v: 0.64, k: 0.12),
            ],
            who: [
                PulsarCreature(
                    name: "パル",
                    sprite: "pet:0",
                    team: .pet,
                    foe: false,
                    night: false,
                    float: false,
                    h: 1.2
                ),
            ],
            sprites: [:],
            coins: 120,
            petState: "walk",
            petSpecies: "パル",
            petHp: 100
        )
    }
}
