import CoreText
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
        var mode = LcdColorMode.color
        /// 描く 時刻（お世話の 何秒 あとか）
        var later = 0.0
    }

    private static let shapes = [
        Shape(name: "small", family: .systemSmall, size: CGSize(width: 158, height: 158)),
        Shape(name: "medium", family: .systemMedium, size: CGSize(width: 338, height: 158)),
        Shape(name: "large", family: .systemLarge, size: CGSize(width: 338, height: 354)),
    ]

    private static let folder = ProcessInfo.processInfo.environment["GALLERY_DIR"].map { URL(fileURLWithPath: $0) }

    /// ウィジェットの Info.plist の フォントを、テストの 間だけ 使えるように する
    private static let fonts: [URL] = {
        final class Marker {}
        let urls = Bundle(for: Marker.self).urls(forResourcesWithExtension: "ttf", subdirectory: nil) ?? []
        for url in urls {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
        return urls
    }()

    private static func make(_ id: String, _ now: Date, _ change: (inout VPet) -> Void = { _ in }) -> VPet {
        var pet = VPet.sample
        pet.clock = now
        if let form = VPetForm(rawValue: id) {
            pet.form = form
            pet.family = form.family
        }
        change(&pet)
        return pet
    }

    private static func pets(_ now: Date) -> [Sample] {
        life(now) + pages(now) + packs(now) + goods(now)
    }

    private static func life(_ now: Date) -> [Sample] {
        [
            Sample(name: "01-waiting", pet: VPet(), skin: .steelBlue),
            Sample(name: "02-home", pet: make("happara", now), skin: .steelBlue),
            Sample(name: "03-needs", pet: make("tourojishi", now) { $0.noise = 3; $0.hunger = 0; $0.mood = 1 }, skin: .clearIce),
            Sample(name: "04-sick", pet: make("denkyu", now) { $0.noise = 1; $0.sick = true }, skin: .steelBlue),
            Sample(name: "05-asleep", pet: make("yomineko", now) { $0.asleep = true }, skin: .retroIvory),
            Sample(name: "06-tucked", pet: make("konomi", now) { $0.asleep = true; $0.tucked = true }, skin: .retroIvory),
            Sample(
                name: "07-food",
                pet: make("fuguru", now) { $0.wish = .food(.bean); $0.press(.food, now: now) },
                skin: .crimson
            ),
            Sample(
                name: "08-eat",
                pet: make("onigoro", now) { $0.hunger = 2; $0.press(.meat, now: now) },
                skin: .crimson,
                later: 0.6
            ),
            Sample(name: "09-pat", pet: make("marutaguma", now) { $0.press(.pat, now: now) }, skin: .clearIce, later: 1.1),
            Sample(
                name: "10-refuse",
                pet: make("dorokabe", now) { $0.hunger = 5; $0.press(.meat, now: now) },
                skin: .stealthBlack
            ),
            Sample(
                name: "11-clean",
                pet: make("fukuroo", now) { $0.noise = 2; $0.press(.care, now: now) },
                skin: .steelBlue,
                later: 0.1
            ),
        ]
    }

    /// せかいパックの 子（中身が 入って いる ビルドだけ）
    private static func packs(_ now: Date) -> [Sample] {
        VPetFamily.packed.flatMap { family in
            VPetForm.known.filter { $0.family == family && $0.grade != .baby }.prefix(2).map { form in
                Sample(name: "31-\(form.rawValue)", pet: make(form.rawValue, now), skin: .crimson)
            } + [
                Sample(
                    name: "32-\(family.rawValue)",
                    pet: make("", now) { $0.setPacks([family.rawValue]); $0.leave(.age) },
                    skin: .steelBlue
                ),
            ]
        }
    }

    /// コインで ふやした 子と、えらんだ すみか
    private static func goods(_ now: Date) -> [Sample] {
        [
            ("33-snow", "okojon", "snow"), ("34-desert", "oarakuda", "desert"),
            ("35-stars", "fuburin", "hoshioka"), ("36-rain", "suzuko", "ameyado"),
        ]
        .map { name, form, home in
            Sample(
                name: name,
                pet: make(form, now) { $0.addGoods(VPetGoods.all); $0.chooseHome(VPetHome(rawValue: home)) },
                skin: .clearIce
            )
        }
    }

    private static func pages(_ now: Date) -> [Sample] {
        [
            Sample(name: "22-climb", pet: make("happara", now) { $0.press(.ladder, now: now) }, skin: .steelBlue, later: 0.6),
            Sample(name: "23-up", pet: make("happara", now) { $0.press(.ladder, now: now) }, skin: .steelBlue, later: 5),
            Sample(
                name: "24-call",
                pet: make("onigoro", now) { $0.hunger = 0; $0.press(.ladder, now: now) },
                skin: .crimson,
                later: 5
            ),
            Sample(name: "12-look", pet: make("dokango", now) { $0.press(.play, now: now) }, skin: .steelBlue),
            Sample(
                name: "13-answer",
                pet: make("hanmaro", now) { $0.press(.play, now: now); $0.press(.wave, now: now); $0.press(.spike, now: now) },
                skin: .stealthBlack
            ),
            Sample(name: "14-status1", pet: make("yanegami", now) { $0.press(.status, now: now) }, skin: .retroIvory),
            Sample(
                name: "15-status2",
                pet: make("kawaraneko", now) { $0.power = 6; $0.spirit = 18; $0.guarding = 9; $0.press(.status, now: now)
                    $0.press(.status, now: now)
                },
                skin: .retroIvory
            ),
            Sample(
                name: "16-status3",
                pet: make("tsukikurage", now) { $0.press(.status, now: now); $0.statusPage = 2 },
                skin: .clearIce
            ),
            Sample(name: "18-mono", pet: make("soraootori", now), skin: .retroIvory, mode: .monochrome),
            Sample(name: "19-seed", pet: make("", now) { $0.form = nil }, skin: .steelBlue),
            Sample(name: "20-gone", pet: make("yougan", now) { $0.ageMinutes = 9 * 1440; $0.leave(.age) }, skin: .steelBlue),
            Sample(name: "21-moved", pet: make("hinomijika", now) { $0.moveOut() }, skin: .clearIce),
        ]
    }

    private func save(_ name: String, _ view: some View) throws -> Int {
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        let png = try #require(renderer.uiImage?.pngData())
        if let folder = Self.folder { try png.write(to: folder.appendingPathComponent("\(name).png")) }
        return png.count
    }

    @Test("どの 大きさ・どの ようすでも 絵に できる")
    func gallery() throws {
        #expect(!Self.fonts.isEmpty)
        // 昼の 絵で そろえる
        let now = try #require(Calendar.current.date(bySettingHour: 12, minute: 0, second: 0, of: Date()))
        // ロック画面（背景は すける。キーは はぶく）
        for id in ["happara", "onigoro"] {
            let pet = Self.make(id, now)
            let lock = LockScene(pet: pet) { VPetSprite(sheet: pet.sheet, height: 62) } side: { PixelIcon(kind: .heart, dot: 2) }
            #expect(try save("lock-\(id)", lock.frame(width: 371)) > 1000)
        }
        try attic(now)
        for sample in Self.pets(now) {
            for shape in Self.shapes {
                let date = now.addingTimeInterval(sample.later)
                let entry = VPetEntry(date: date, pet: sample.pet, skin: sample.skin, colorMode: sample.mode)
                let view = VPetBody(entry: entry, family: shape.family)
                    .frame(width: shape.size.width, height: shape.size.height)
                    .background(HomeScenery(entry: entry))
                    .clipShape(RoundedRectangle(cornerRadius: 22))
                #expect(try save("\(sample.name)-\(shape.name)", view) > 2000)
                let clear = VPetBody(entry: entry, family: shape.family, floating: true)
                    .frame(width: shape.size.width, height: shape.size.height)
                #expect(try save("clear-\(sample.name)-\(shape.name)", clear) > 1000)
            }
        }
    }

    /// 屋根裏（Dynamic Island）：カメラの 左右と、ひらいた 時の 部屋
    private func attic(_ now: Date) throws {
        let pets = [
            Self.make("happara", now) { $0.upAt = now },
            Self.make("yomineko", now) { $0.upAt = now; $0.asleep = true },
            Self.make("onigoro", now) { $0.upAt = now; $0.hunger = 0 },
            Self.make("happara", now),
        ]
        let view = VStack(spacing: 12) {
            ForEach(pets.indices, id: \.self) { index in
                HStack {
                    AtticTile(pet: pets[index], rightSide: false, from: now)
                    Spacer()
                    AtticTile(pet: pets[index], rightSide: true, from: now)
                }
                .padding(.horizontal, 10)
                .frame(width: 230, height: 37)
                .background(.black, in: Capsule())
            }
            AtticRoom(pet: pets[0]) { VPetSprite(sheet: pets[0].sheet, height: 44) }
                .frame(width: 240)
                .padding(12)
                .background(.black)
        }
        #expect(try save("island", view) > 2000)
    }

    @Test("ぜんぶの すがたと たねに、絵・すみか・動く フォントが ある")
    func artIsComplete() throws {
        let families = VPetFamily.known
        #expect(Self.fonts.count == VPetForm.known.count * 2 + families.count)
        for form in VPetForm.known {
            #expect(PetArt.frame(form.image, .worry) != nil, "\(form.rawValue)")
            #expect(VPetTicker.exists(form.walkFont) && VPetTicker.exists(form.careFont), "\(form.rawValue)")
        }
        for family in families {
            #expect(PetArt.frame(family.seedImage, .idle) != nil, "\(family)")
            #expect(VPetTicker.exists(family.seedFont), "\(family)")
        }
        for home in VPetHome.known {
            #expect(PetArt.image(home.image) != nil && !home.title.isEmpty, "\(home)")
            for wide in [true, false] {
                #expect(PetArt.image(home.cutImage(wide: wide, night: false)) != nil, "\(home)")
                #expect(PetArt.image(home.cutImage(wide: wide, night: true)) != nil, "\(home)")
            }
        }
        let digits = VStack(alignment: .leading, spacing: 4) {
            ForEach(["happara", "yakou"], id: \.self) { id in
                let form = VPetForm(rawValue: id)
                Text("0123456789").font(.custom(form?.walkFont ?? "", size: 36))
                Text("0123456789").font(.custom(form?.careFont ?? "", size: 36))
            }
        }
        #expect(try save("00-fonts", digits.padding(8).background(Color.gray).fixedSize()) > 10000)
    }
}
