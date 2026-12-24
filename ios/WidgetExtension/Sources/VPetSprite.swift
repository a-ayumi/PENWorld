import PENWorldCore
import SwiftUI
import UIKit

/// `Resources/Art` の 絵（`tools/widget/build.py` が つくる）
enum PetArt {
    static let cell = CGSize(width: 72, height: 68)
    static let columns = 8

    static func image(_ name: String) -> UIImage? {
        Bundle.main.url(forResource: name, withExtension: "png").flatMap { UIImage(contentsOfFile: $0.path) }
    }

    /// 1 コマだけ 切りだす
    static func frame(_ sheet: String, _ frame: VPetFrame) -> UIImage? {
        let origin = CGPoint(
            x: CGFloat(frame.rawValue % columns) * cell.width,
            y: CGFloat(frame.rawValue / columns) * cell.height
        )
        guard let part = image(sheet)?.cgImage?.cropping(to: CGRect(origin: origin, size: cell)) else { return nil }
        return UIImage(cgImage: part)
    }
}

extension Image {
    /// ホーム画面が「クリア」「色合い調整」でも、絵の 色を のこす
    @ViewBuilder
    func keepsColor() -> some View {
        if #available(iOS 18.0, *) { widgetAccentedRenderingMode(.fullColor) } else { self }
    }
}

extension VPet {
    var sheet: String { form?.image ?? family.seedImage }
}

/// ペットの 絵 1 コマ（右むき）
struct VPetSprite: View {
    let sheet: String
    var frame = VPetFrame.idle
    let height: CGFloat
    var flipped = false

    var body: some View {
        if let image = PetArt.frame(sheet, frame) {
            Image(uiImage: image)
                .interpolation(.none)
                .resizable()
                .keepsColor()
                .frame(width: height * PetArt.cell.width / PetArt.cell.height, height: height)
                .scaleEffect(x: flipped ? -1 : 1, y: 1)
        }
    }
}

/// 1 秒ごとに 動く 絵。タイマーの 1 の 位の 数字が 絵に なって いる フォント（10 コマで 1 まわり）
struct VPetTicker: View {
    let font: String
    /// コマの 高さ（幅は 160 : 72）
    let height: CGFloat
    let from: Date

    var body: some View {
        let width = height * 160 / 72
        Text(
            timerInterval: from ... from.addingTimeInterval(3600),
            pauseTime: nil,
            countsDown: false,
            showsHours: false
        )
        .font(.custom(font, size: height))
        .lineLimit(1)
        .multilineTextAlignment(.trailing)
        .frame(width: width * 4, height: height, alignment: .trailing)
        .frame(width: width, height: height, alignment: .trailing)
        .clipped()
    }

    static func exists(_ font: String) -> Bool {
        UIFont(name: font, size: 12) != nil
    }
}
