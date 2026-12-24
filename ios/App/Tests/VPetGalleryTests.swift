@testable import PENWorldCore
import SwiftUI
import Testing
import UIKit
import WidgetKit

/// ウィジェットの 画面を PNG に する。`GALLERY_DIR` が ある 時は そこへ 書く（CI が 絵を のこす）
@MainActor
@Suite("ウィジェットの 画面")
struct VPetGalleryTests {
    private struct Shape {
        let name: String
        let family: WidgetFamily
        let size: CGSize
    }

    private struct Sample {
        let name: String
        let pet: VPet
        let skin: LcdShellSkin
        let mode: LcdColorMode

        init(_ name: String, _ pet: VPet, _ skin: LcdShellSkin, _ mode: LcdColorMode) {
            self.name = name
            self.pet = pet
            self.skin = skin
            self.mode = mode
        }
    }

    private static let shapes = [
        Shape(name: "small", family: .systemSmall, size: CGSize(width: 158, height: 158)),
        Shape(name: "medium", family: .systemMedium, size: CGSize(width: 338, height: 158)),
        Shape(name: "large", family: .systemLarge, size: CGSize(width: 338, height: 354)),
    ]

    private static func pets(_ now: Date) -> [Sample] {
        func make(_ stage: PulsarEvolutionStage, _ change: (inout VPet) -> Void = { _ in }) -> VPet {
            var pet = VPet.sample
            pet.clock = now
            pet.stage = stage
            change(&pet)
            return pet
        }
        return [
            Sample("01-waiting", VPet(), .steelBlue, .color),
            Sample("02-home", make(.rookie) { $0.press(.select, now: now) }, .steelBlue, .color),
            Sample("03-needs", make(.championGuard) { $0.poop = 3; $0.hunger = 0; $0.sick = true }, .clearIce, .color),
            Sample("04-asleep", make(.cyberWolf) { $0.asleep = true }, .retroIvory, .color),
            Sample("05-dark", make(.cyberWolf) { $0.asleep = true; $0.lightOff = true }, .retroIvory, .color),
            Sample("06-food", make(.championPower) { $0.choose(.food, now: now) }, .crimson, .color),
            Sample("07-status1", make(.pixelDragon) { $0.choose(.status, now: now) }, .stealthBlack, .color),
            Sample(
                "08-status2",
                make(.pixelDragon) { $0.choose(.status, now: now); $0.press(.select, now: now) },
                .stealthBlack,
                .color
            ),
            Sample(
                "09-status3",
                make(.pixelDragon) { $0.discipline = 60; $0.choose(.status, now: now); $0.statusPage = 2 },
                .steelBlue,
                .color
            ),
            Sample(
                "10-game",
                make(.mechaKnight) { $0.choose(.play, now: now); $0.press(.confirm, now: now) },
                .steelBlue,
                .color
            ),
            Sample("11-mono", make(.phantomGhost) { $0.poop = 1; $0.choose(.scold, now: now) }, .retroIvory, .monochrome),
            Sample("12-flush", make(.baby) { $0.poop = 2; $0.choose(.toilet, now: now) }, .crimson, .color),
            Sample("14-moved", make(.pixelDragon) { $0.moveOut() }, .clearIce, .color),
            Sample(
                "15-status4",
                make(.championPower) { $0.choose(.status, now: now); $0.statusPage = 3 },
                .crimson,
                .color
            ),
            Sample("13-gone", make(.pixelDragon) { $0.phase = .gone; $0.ageMinutes = 9 * 1440 }, .steelBlue, .color),
        ]
    }

    @Test("どの 大きさ・どの ようすでも 絵に できる")
    func gallery() throws {
        let now = Date()
        let folder = ProcessInfo.processInfo.environment["GALLERY_DIR"].map { URL(fileURLWithPath: $0) }
        for sample in Self.pets(now) {
            for shape in Self.shapes {
                let entry = VPetEntry(date: now, pet: sample.pet, skin: sample.skin, colorMode: sample.mode)
                let view = VPetBody(entry: entry, family: shape.family)
                    .frame(width: shape.size.width, height: shape.size.height)
                    .background(ShellBackground(palette: .forSkin(sample.skin)))
                    .clipShape(RoundedRectangle(cornerRadius: 22))
                let renderer = ImageRenderer(content: view)
                renderer.scale = 2
                let png = try #require(renderer.uiImage?.pngData())
                #expect(png.count > 2000)
                if let folder { try png.write(to: folder.appendingPathComponent("\(sample.name)-\(shape.name).png")) }
            }
        }
    }
}
