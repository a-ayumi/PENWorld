import Foundation

/// すける ウィジェット：何も ない ホーム画面の 写真を、ウィジェットの 場所だけ 切りとって うしろに しく。
/// 場所は、ウィジェットを いちど ピンク 1 色に して 写真を とってもらい、ピンクの 四角を さがして きめる（機種の 表が いらない）
public struct VPetGlass: Codable, Sendable, Equatable {
    /// 大きさ → 切りとった 絵の ファイル名
    public var walls: [String: String] = [:]
    /// この 時刻まで ピンクに する
    public var markUntil: Date?

    /// ピンクの ままに しない ための 時間
    public static let markTime: TimeInterval = 600

    public init() {}

    public func isMarking(at now: Date) -> Bool {
        markUntil.map { now < $0 && $0.timeIntervalSince(now) <= Self.markTime } ?? false
    }

    /// 写真の 中の 四角（ピクセル）
    public struct Spot: Sendable, Equatable {
        public let x: Int
        public let y: Int
        public let width: Int
        public let height: Int

        public init(x: Int, y: Int, width: Int, height: Int) {
            self.x = x
            self.y = y
            self.width = width
            self.height = height
        }

        /// ウィジェットの 大きさ（写真の はばと、たてよこの 比で わかる）
        public func size(in screen: Int) -> String {
            if width * 10 < screen * 6 { return "small" }
            return height * 10 < width * 7 ? "medium" : "large"
        }
    }

    /// ピンクの 四角を さがす。`pixels` は RGBA が 上の 左から ならんだ 物
    public static func spots(in pixels: [UInt8], width: Int, height: Int) -> [Spot] {
        let step = 4
        let columns = width / step
        let rows = height / step
        guard columns > 0, rows > 0, pixels.count >= width * height * 4 else { return [] }
        func isMark(_ x: Int, _ y: Int, loose: Bool = false) -> Bool {
            guard x >= 0, y >= 0, x < width, y < height else { return false }
            let index = (y * width + x) * 4
            let (red, green, blue) = (Int(pixels[index]), Int(pixels[index + 1]), Int(pixels[index + 2]))
            return loose ? min(red, blue) > green + 80 : red > 190 && green < 110 && blue > 190
        }
        // まんなかから はしまで 1 ピクセルずつ。ふちの 光（うすい 1 ピクセル）も 中に 入れる
        func reach(_ x: Int, _ y: Int, _ stepX: Int, _ stepY: Int) -> Int {
            var far = 0
            while isMark(x + stepX * (far + 1), y + stepY * (far + 1)) { far += 1 }
            var rim = 0
            while rim < 1, isMark(x + stepX * (far + 1), y + stepY * (far + 1), loose: true) { far += 1; rim += 1 }
            return far
        }
        var seen = [Bool](repeating: false, count: columns * rows)
        var out: [Spot] = []
        for start in seen.indices where !seen[start] && isMark(start % columns * step, start / columns * step) {
            var stack = [start]
            seen[start] = true
            var (left, right, top, bottom) = (columns, 0, rows, 0)
            while let cell = stack.popLast() {
                let (x, y) = (cell % columns, cell / columns)
                (left, right, top, bottom) = (min(left, x), max(right, x), min(top, y), max(bottom, y))
                for (nextX, nextY) in [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)]
                    where nextX >= 0 && nextY >= 0 && nextX < columns && nextY < rows && !seen[nextY * columns + nextX] && isMark(
                        nextX * step,
                        nextY * step
                    )
                {
                    seen[nextY * columns + nextX] = true
                    stack.append(nextY * columns + nextX)
                }
            }
            let (x, y) = ((left + right) / 2 * step, (top + bottom) / 2 * step)
            guard right - left > columns / 5, bottom - top > columns / 5, isMark(x, y) else { continue }
            let (west, north) = (reach(x, y, -1, 0), reach(x, y, 0, -1))
            out.append(Spot(
                x: x - west, y: y - north,
                width: west + reach(x, y, 1, 0) + 1, height: north + reach(x, y, 0, 1) + 1
            ))
        }
        return out
    }
}

/// すける 設定の 置き場所（App Group）
public extension VPetStore {
    private var glassURL: URL { baseDirectory.appendingPathComponent("pulsar-glass.json") }

    func loadGlass() -> VPetGlass {
        (try? Data(contentsOf: glassURL)).flatMap { try? JSONDecoder().decode(VPetGlass.self, from: $0) } ?? VPetGlass()
    }

    func wallURL(_ size: String) -> URL? {
        // ファイル名は 自分で つけた 形だけ
        guard let name = loadGlass().walls[size], name.hasPrefix("pulsar-glass-"), !name.contains("/") else { return nil }
        return baseDirectory.appendingPathComponent(name)
    }

    func setMarking(_ until: Date?) throws {
        var glass = loadGlass()
        glass.markUntil = until
        try save(glass)
    }

    /// 切りとった 絵を 入れる（からっぽなら もとの 景色に もどる）
    func setWalls(_ images: [String: Data], now: Date = Date()) throws {
        let old = loadGlass()
        var glass = VPetGlass()
        try FileManager.default.createDirectory(at: baseDirectory, withIntermediateDirectories: true)
        for (size, data) in images {
            // 名前を 毎回 かえる（前の 絵を おぼえて いる ウィジェットが まちがえない）
            let name = "pulsar-glass-\(size)-\(Int(now.timeIntervalSince1970 * 1000)).png"
            try data.write(to: baseDirectory.appendingPathComponent(name), options: .atomic)
            glass.walls[size] = name
        }
        try save(glass)
        for name in old.walls.values where name.hasPrefix("pulsar-glass-") && !glass.walls.values.contains(name) {
            try? FileManager.default.removeItem(at: baseDirectory.appendingPathComponent(name))
        }
    }

    private func save(_ glass: VPetGlass) throws {
        try FileManager.default.createDirectory(at: baseDirectory, withIntermediateDirectories: true)
        try JSONEncoder().encode(glass).write(to: glassURL, options: .atomic)
    }
}
