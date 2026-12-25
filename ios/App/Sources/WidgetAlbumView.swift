import PENWorldCore
import SwiftUI

/// ウィジェットの「なかまと すみか」：つぎに ならべる たねと、背景の 景色を えらぶ。
/// まだ もって いない 物も ぜんぶ 見せて、手に 入れかたを 書く
struct WidgetAlbumView: View {
    let pet: VPet
    let chooseNext: (VPetFamily?) -> Void
    let chooseHome: (VPetHome?) -> Void
    /// パックの 物を さわった。お店が 無い ビルドでは パックの 物も 無い
    let openShop: () -> Void

    private static let later = "えらぶと、つぎに たねを えらぶ 時に かならず ならびます。いまの 子は そのまま です"

    @Environment(\.dismiss) private var dismiss
    @State private var hint: String?

    var body: some View {
        NavigationStack {
            ScrollView { content.padding(16) }
                .background(PackShopView.ground)
                .safeAreaInset(edge: .bottom) { hintBar }
                .navigationTitle("なかまと すみか")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("とじる") { dismiss() }
                            .accessibilityIdentifier("album.close")
                    }
                }
        }
        .tint(PackShopView.gold)
    }

    var content: some View {
        VStack(alignment: .leading, spacing: 14) {
            heading("すみか", "ウィジェットの けしき。どの 子にも えらべます")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 148), spacing: 12)], spacing: 12) {
                AlbumCell(
                    id: "home.auto", title: "おまかせ", note: "その子の ふるさと",
                    image: AlbumArt.image("home_\(pet.family.rawValue)"), state: pet.chosenHome == nil ? .chosen : .free
                ) {
                    hint = nil
                    chooseHome(nil)
                }
                ForEach(VPetHome.known) { home in
                    let mine = pet.owns(home)
                    AlbumCell(
                        id: "home.\(home.rawValue)", title: home.title, note: mine ? nil : way(home.pack),
                        image: AlbumArt.image(home.image), state: .init(chosen: pet.chosenHome == home, mine: mine)
                    ) {
                        guard mine else { return tell(home.pack) }
                        hint = nil
                        chooseHome(home)
                    }
                }
            }
            heading("つぎの たね", pet.phase == .alive ? Self.later : "えらぶと、ウィジェットに ならびます")
                .padding(.top, 14)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 148), spacing: 12)], spacing: 12) {
                ForEach(VPetFamily.known, id: \.self) { family in
                    let mine = pet.owns(family)
                    AlbumCell(
                        id: "seed.\(family.rawValue)", title: family.title, note: mine ? met(family) : way(family.pack),
                        image: AlbumArt.trio(family), state: .init(chosen: pet.nextFamily == family, mine: mine)
                    ) {
                        guard mine else { return tell(family.pack) }
                        hint = nil
                        chooseNext(pet.nextFamily == family ? nil : family)
                    }
                }
            }
        }
    }

    @ViewBuilder
    private var hintBar: some View {
        if let hint {
            Text(hint)
                .font(.footnote.bold())
                .foregroundStyle(Color(red: 0.11, green: 0.07, blue: 0.02))
                .frame(maxWidth: .infinity)
                .padding(12)
                .background(PackShopView.gold)
                .accessibilityIdentifier("album.hint")
        }
    }

    private func met(_ family: VPetFamily) -> String {
        "会えた すがた \(pet.found.filter { $0.family == family }.count) / 6"
    }

    private func way(_ pack: VPetPack?) -> String {
        pack.map { "パック「\($0.name)」" } ?? "箱庭の お店で コインと こうかん"
    }

    private func tell(_ pack: VPetPack?) {
        if pack == nil {
            hint = "箱庭の お店の「ウィジェット」の たなで、コインと こうかん できます"
        } else {
            openShop()
        }
    }

    private func heading(_ title: String, _ text: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.title3.bold()).foregroundStyle(.white)
            Text(text).font(.footnote).foregroundStyle(.white.opacity(0.75))
        }
    }
}

/// 1 つの ます：絵・名前・手に 入れかた
private struct AlbumCell: View {
    enum Mark {
        case free
        case chosen
        case locked

        init(chosen: Bool, mine: Bool) {
            self = chosen ? .chosen : mine ? .free : .locked
        }
    }

    let id: String
    let title: String
    let note: String?
    let image: UIImage?
    let state: Mark
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                ZStack {
                    Color(red: 0.59, green: 0.69, blue: 0.81)
                    if let image {
                        Image(uiImage: image).interpolation(.none).resizable().scaledToFit()
                    }
                }
                .frame(height: 78)
                .clipped()
                .opacity(state == .locked ? 0.55 : 1)
                HStack(spacing: 4) {
                    Text(title).font(.subheadline.bold()).foregroundStyle(.white)
                    Spacer(minLength: 0)
                    if state != .free {
                        Image(systemName: state == .chosen ? "checkmark.circle.fill" : "lock.fill")
                            .foregroundStyle(PackShopView.gold)
                    }
                }
                Text(note ?? " ").font(.caption2).foregroundStyle(.white.opacity(0.75)).multilineTextAlignment(.leading)
            }
            .padding(8)
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .overlay(
                Rectangle().stroke(
                    state == .chosen ? PackShopView.gold : .white.opacity(0.2),
                    lineWidth: state == .chosen ? 2 : 1
                )
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("album.\(id)")
        .accessibilityLabel("\(title)。\(note ?? "")")
        .accessibilityAddTraits(state == .chosen ? .isSelected : [])
    }
}

/// ウィジェットの 絵を アプリの 画面で つかう
enum AlbumArt {
    static func image(_ name: String) -> UIImage? {
        Bundle.main.url(forResource: name, withExtension: "png").flatMap { UIImage(contentsOfFile: $0.path) }
    }

    /// 系統の はじめの 3 つの すがた（うまれたて・こども・おとな）を ならべた 絵
    static func trio(_ family: VPetFamily) -> UIImage? {
        let cell = CGSize(width: 72, height: 68)
        let forms = VPetForm.known.filter { $0.family == family }.prefix(3)
        let parts = forms.compactMap { image($0.image)?.cgImage?.cropping(to: CGRect(origin: .zero, size: cell)) }
        guard parts.count == 3 else { return nil }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: CGSize(width: cell.width * 3, height: cell.height), format: format).image { _ in
            for (index, part) in parts.enumerated() {
                UIImage(cgImage: part).draw(at: CGPoint(x: CGFloat(index) * cell.width, y: 0))
            }
        }
    }
}
