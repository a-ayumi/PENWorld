import Foundation

/// App Group 共有コンテナにスナップショット JSON とデコード済み画像を保存・読込するストア
public struct PulsarSnapshotStore: Sendable {
    public let baseDirectory: URL

    public init(appGroupID: String = PulsarConstants.appGroupID) {
        if let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID) {
            baseDirectory = container
        } else {
            let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
                ?? URL(fileURLWithPath: NSTemporaryDirectory())
            baseDirectory = caches.appendingPathComponent("PENWorldShared", isDirectory: true)
        }
    }

    public init(baseDirectory: URL) {
        self.baseDirectory = baseDirectory
    }

    public var snapshotURL: URL {
        baseDirectory.appendingPathComponent(PulsarConstants.snapshotFileName)
    }

    public var careStateURL: URL {
        baseDirectory.appendingPathComponent(PulsarConstants.careStateFileName)
    }

    public func loadCareState() -> PulsarPetCareState {
        guard let data = try? Data(contentsOf: careStateURL),
              let state = try? JSONDecoder().decode(PulsarPetCareState.self, from: data)
        else {
            return PulsarPetCareState()
        }
        return state
    }

    public func save(careState: PulsarPetCareState) throws {
        let fileManager = FileManager.default
        try fileManager.createDirectory(at: baseDirectory, withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(careState)
        try data.write(to: careStateURL, options: .atomic)
    }

    @discardableResult
    public func performCareAction(_ action: PulsarCareActionKind, now: Date = Date()) throws -> PulsarPetCareState {
        var state = loadCareState()
        state.apply(action, now: now)
        try save(careState: state)
        return state
    }

    @discardableResult
    public func performButton(_ input: PendulumButtonInput, now: Date = Date()) throws -> PulsarPetCareState {
        var state = loadCareState()
        state.handleButton(input, now: now)
        try save(careState: state)
        return state
    }

    public func drainPendingAppActions() -> [PulsarPendingAction] {
        var state = loadCareState()
        guard !state.pendingAppActions.isEmpty else { return [] }
        let actions = state.pendingAppActions
        state.pendingAppActions = []
        try? save(careState: state)
        return actions
    }

    public var backdropURL: URL {
        baseDirectory.appendingPathComponent(PulsarConstants.backdropFileName)
    }

    public var spritesDirectoryURL: URL {
        baseDirectory.appendingPathComponent(PulsarConstants.spritesDirectoryName, isDirectory: true)
    }

    public func spriteFileURL(for key: String) -> URL {
        let safe = key.replacingOccurrences(of: "[^A-Za-z0-9_-]", with: "_", options: .regularExpression)
        return spritesDirectoryURL.appendingPathComponent("\(safe).png")
    }

    public func save(snapshot: PulsarWidgetSnapshot) throws {
        let fileManager = FileManager.default
        try fileManager.createDirectory(at: baseDirectory, withIntermediateDirectories: true)
        try fileManager.createDirectory(at: spritesDirectoryURL, withIntermediateDirectories: true)

        if let backdropData = Self.decodeDataURL(snapshot.image) {
            try backdropData.write(to: backdropURL, options: .atomic)
        }

        for (key, dataURL) in snapshot.sprites {
            if let spriteData = Self.decodeDataURL(dataURL) {
                try spriteData.write(to: spriteFileURL(for: key), options: .atomic)
            }
        }

        // WidgetKit のメモリ制限対策として、JSON 側には巨大な Base64 画像を残さず軽量保存
        let lightweight = PulsarWidgetSnapshot(
            v: snapshot.v,
            at: snapshot.at,
            url: snapshot.url,
            stage: snapshot.stage,
            village: snapshot.village,
            weather: snapshot.weather,
            night: snapshot.night,
            gen: snapshot.gen,
            houses: snapshot.houses,
            image: "",
            spots: snapshot.spots,
            who: snapshot.who,
            sprites: [:],
            coins: snapshot.coins,
            petState: snapshot.petState,
            petSpecies: snapshot.petSpecies,
            petHp: snapshot.petHp
        )
        let data = try JSONEncoder().encode(lightweight)
        try data.write(to: snapshotURL, options: .atomic)
    }

    public func loadSnapshot() -> PulsarWidgetSnapshot? {
        guard let data = try? Data(contentsOf: snapshotURL) else { return nil }
        return try? JSONDecoder().decode(PulsarWidgetSnapshot.self, from: data)
    }

    public func loadBackdropData() -> Data? {
        try? Data(contentsOf: backdropURL)
    }

    public func loadSpriteData(for key: String) -> Data? {
        try? Data(contentsOf: spriteFileURL(for: key))
    }

    public static func decodeDataURL(_ value: String) -> Data? {
        guard let commaIndex = value.firstIndex(of: ",") else { return nil }
        let base64 = String(value[value.index(after: commaIndex)...])
        return Data(base64Encoded: base64, options: .ignoreUnknownCharacters)
    }
}
