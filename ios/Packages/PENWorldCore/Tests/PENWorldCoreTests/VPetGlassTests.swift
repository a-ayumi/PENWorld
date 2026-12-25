import Foundation
@testable import PENWorldCore
import Testing

@Suite("すける ウィジェット")
struct VPetGlassTests {
    /// 壁紙の 上に、角の まるい ピンクの 四角（ふちは うすい 光）
    private func photo(_ spots: [VPetGlass.Spot], width: Int, height: Int) -> [UInt8] {
        var out = [UInt8](repeating: 255, count: width * height * 4)
        for y in 0 ..< height {
            for x in 0 ..< width {
                let index = (y * width + x) * 4
                (out[index], out[index + 1], out[index + 2]) = (UInt8(x * 200 / width), UInt8(y * 200 / height), 120)
            }
        }
        for spot in spots {
            let round = 40
            for y in 0 ..< spot.height {
                for x in 0 ..< spot.width {
                    let outX = max(0, round - min(x, spot.width - 1 - x)), outY = max(0, round - min(y, spot.height - 1 - y))
                    guard outX * outX + outY * outY <= round * round else { continue }
                    let edge = min(x, y, spot.width - 1 - x, spot.height - 1 - y) == 0
                    let index = ((spot.y + y) * width + spot.x + x) * 4
                    (out[index], out[index + 1], out[index + 2]) = edge ? (255, 150, 255) : (252, 4, 250)
                }
            }
        }
        return out
    }

    @Test("ピンクの 四角の 場所と 大きさが 1 ピクセルも ずれない")
    func find() {
        let all = [
            VPetGlass.Spot(x: 53, y: 175, width: 754, height: 355),
            VPetGlass.Spot(x: 53, y: 607, width: 356, height: 355),
            VPetGlass.Spot(x: 53, y: 1039, width: 754, height: 787),
        ]
        let found = VPetGlass.spots(in: photo(all, width: 860, height: 1864), width: 860, height: 1864)
        #expect(found == all)
        #expect(found.map { $0.size(in: 860) } == ["medium", "small", "large"])
    }

    @Test("ピンクが 無い 写真・小さい ピンク・こわれた 絵では 見つけない")
    func nothing() {
        let icon = VPetGlass.Spot(x: 40, y: 40, width: 100, height: 100)
        #expect(VPetGlass.spots(in: photo([icon], width: 860, height: 400), width: 860, height: 400).isEmpty)
        #expect(VPetGlass.spots(in: [1, 2, 3], width: 860, height: 400).isEmpty)
        #expect(VPetGlass.spots(in: [], width: 0, height: 0).isEmpty)
    }

    @Test("入れかえると 前の 絵は のこらない・けすと もとの 景色・ピンクは 10 分で おわる")
    func keep() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("glass-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = VPetStore(baseDirectory: folder)
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        try store.setMarking(now.addingTimeInterval(VPetGlass.markTime))
        #expect(store.loadGlass().isMarking(at: now))
        #expect(!store.loadGlass().isMarking(at: now.addingTimeInterval(601)))
        try store.setWalls(["medium": Data([1])], now: now)
        let first = try #require(store.wallURL("medium"))
        #expect(!store.loadGlass().isMarking(at: now) && store.wallURL("small") == nil)
        try store.setWalls(["medium": Data([2])], now: now.addingTimeInterval(1))
        #expect(!FileManager.default.fileExists(atPath: first.path))
        #expect(try Data(contentsOf: #require(store.wallURL("medium"))) == Data([2]))
        try store.setWalls([:])
        #expect(store.wallURL("medium") == nil)
        #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path) == ["pulsar-glass.json"])
    }
}
