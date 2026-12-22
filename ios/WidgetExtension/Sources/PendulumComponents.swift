import AppIntents
import PENWorldCore
import SwiftUI
import UIKit

enum PendulumTheme {
    static let shellBottom = Color(red: 0.17, green: 0.22, blue: 0.30)
    static let lcdLight = Color(red: 0.68, green: 0.75, blue: 0.59)
    static let lcdDark = Color(red: 0.60, green: 0.67, blue: 0.51)
    static let lcdInk = Color(red: 0.11, green: 0.16, blue: 0.11)
}

/// 1-bit ドット絵 V-Pet アイコン（うんちドット含む・SF Symbols 排除）
enum PixelIconKind {
    case heart
    case meat
    case dumbbell
    case flush
    case call
    case poop

    var rows: [String] {
        switch self {
        case .heart:
            [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."]
        case .meat:
            ["..####.", ".######", "######.", "###.##.", "##.#...", "#..#..."]
        case .dumbbell:
            [".#...#.", "##...##", "#######", "##...##", ".#...#."]
        case .flush:
            ["..###..", ".#...#.", "###.###", ".#####.", "..###..", ".#####."]
        case .call:
            ["...#...", "..###..", "..###..", ".#####.", "#######", "...#..."]
        case .poop:
            ["...#...", "..###..", ".#####.", "##.#.##", "#######", ".#####."]
        }
    }
}

struct PixelBitmapIcon: View {
    let kind: PixelIconKind
    let pixelSize: CGFloat
    let active: Bool
    var inkColor: Color = PendulumTheme.lcdInk

    var body: some View {
        let rows = kind.rows
        let cols = rows.first?.count ?? 7
        Canvas { ctx, _ in
            let color = inkColor.opacity(active ? 0.94 : 0.20)
            for (rowIdx, row) in rows.enumerated() {
                for (colIdx, char) in row.enumerated() where char == "#" {
                    let rect = CGRect(
                        x: CGFloat(colIdx) * pixelSize,
                        y: CGFloat(rowIdx) * pixelSize,
                        width: pixelSize,
                        height: pixelSize
                    )
                    ctx.fill(Path(rect), with: .color(color))
                }
            }
        }
        .frame(width: CGFloat(cols) * pixelSize, height: CGFloat(rows.count) * pixelSize)
    }
}

/// マット成型レンガ外装＋上部バトル通信ピン＋四隅ボルト（着せ替え対応）
struct PendulumShellBackground: View {
    let palette: PendulumShellPalette

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [palette.shellTop, palette.shellBottom],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            Canvas { ctx, size in
                let brickW: CGFloat = 22
                let brickH: CGFloat = 11
                var row = 0
                var yPos: CGFloat = 0
                while yPos < size.height {
                    let xOffset: CGFloat = (row % 2 == 0) ? 0 : brickW / 2
                    var xPos: CGFloat = -xOffset
                    while xPos < size.width {
                        let rect = CGRect(x: xPos + 1, y: yPos + 1, width: brickW - 2, height: brickH - 2)
                        ctx.stroke(Path(rect), with: .color(palette.brickShadow.opacity(0.42)), lineWidth: 1)
                        var highlight = Path()
                        highlight.move(to: CGPoint(x: rect.minX, y: rect.maxY - 0.5))
                        highlight.addLine(to: CGPoint(x: rect.minX, y: rect.minY))
                        highlight.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
                        ctx.stroke(highlight, with: .color(palette.brickLight.opacity(0.32)), lineWidth: 0.8)
                        xPos += brickW
                    }
                    yPos += brickH
                    row += 1
                }
            }

            RoundedRectangle(cornerRadius: 18)
                .strokeBorder(palette.cageMetal.opacity(0.55), lineWidth: 2.5)
                .padding(3)

            VStack {
                HStack(spacing: 10) {
                    metalProng
                    metalProng
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 2)
                .background(Color.black.opacity(0.55), in: RoundedRectangle(cornerRadius: 3))
                .padding(.top, 2)
                Spacer()
            }

            VStack {
                HStack {
                    screwBolt
                    Spacer()
                    screwBolt
                }
                Spacer()
                HStack {
                    screwBolt
                    Spacer()
                    screwBolt
                }
            }
            .padding(10)
        }
    }

    private var metalProng: some View {
        Rectangle()
            .fill(LinearGradient(colors: [.white, palette.cageMetal, .gray], startPoint: .top, endPoint: .bottom))
            .frame(width: 8, height: 3.5)
    }

    private var screwBolt: some View {
        Circle()
            .fill(palette.cageMetal.opacity(0.85))
            .frame(width: 6.5, height: 6.5)
            .overlay(
                Rectangle()
                    .fill(Color.black.opacity(0.55))
                    .frame(width: 4.5, height: 1)
                    .rotationEffect(.degrees(-35))
            )
            .overlay(Circle().stroke(Color.black.opacity(0.45), lineWidth: 0.7))
    }
}

/// 整数ピクセル段差で描く 90 年代背景シート
struct PendulumLCDBackgroundPattern: View {
    let compact: Bool

    var body: some View {
        Canvas { ctx, size in
            let px: CGFloat = compact ? 3 : 4
            drawPixelGrid(ctx: &ctx, size: size, step: px * 2)
            drawSteppedRidgeline(ctx: &ctx, size: size, px: px)
            drawPixelClouds(ctx: &ctx, size: size, px: px)
            drawGroundLine(ctx: &ctx, size: size, px: px)
        }
    }

    private func drawPixelGrid(ctx: inout GraphicsContext, size: CGSize, step: CGFloat) {
        var path = Path()
        var xPos: CGFloat = step
        while xPos < size.width {
            path.move(to: CGPoint(x: xPos, y: 0))
            path.addLine(to: CGPoint(x: xPos, y: size.height))
            xPos += step
        }
        var yPos: CGFloat = step
        while yPos < size.height {
            path.move(to: CGPoint(x: 0, y: yPos))
            path.addLine(to: CGPoint(x: size.width, y: yPos))
            yPos += step
        }
        ctx.stroke(path, with: .color(PendulumTheme.lcdInk.opacity(0.055)), lineWidth: 0.5)
    }

    private func drawSteppedRidgeline(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let horizon = floor((size.height * 0.77) / px) * px
        let cols = Int(ceil(size.width / px))
        let profile: [Int] = [
            1, 2, 3, 4, 5, 4, 3, 2, 2, 3, 5, 6, 7, 8, 7, 6, 4, 3, 2, 2,
            3, 4, 5, 6, 5, 4, 3, 2, 3, 4, 6, 7, 6, 5, 3, 2, 1, 2, 3, 2,
        ]
        for col in 0 ..< cols {
            let idx = (col * profile.count) / max(1, cols)
            let steps = profile[idx % profile.count]
            let height = CGFloat(steps) * px
            let rect = CGRect(x: CGFloat(col) * px, y: horizon - height, width: px, height: height)
            ctx.fill(Path(rect), with: .color(PendulumTheme.lcdInk.opacity(0.11)))
        }
    }

    private func drawPixelClouds(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let origins = [
            CGPoint(x: floor((size.width * 0.14) / px) * px, y: floor((size.height * 0.25) / px) * px),
            CGPoint(x: floor((size.width * 0.66) / px) * px, y: floor((size.height * 0.21) / px) * px),
        ]
        for origin in origins {
            ctx.fill(
                Path(CGRect(x: origin.x, y: origin.y, width: px * 7, height: px * 2)),
                with: .color(PendulumTheme.lcdInk.opacity(0.11))
            )
            ctx.fill(
                Path(CGRect(x: origin.x + px, y: origin.y - px, width: px * 4, height: px)),
                with: .color(PendulumTheme.lcdInk.opacity(0.11))
            )
        }
    }

    private func drawGroundLine(ctx: inout GraphicsContext, size: CGSize, px: CGFloat) {
        let groundY = floor((size.height * 0.77) / px) * px
        let cols = Int(ceil(size.width / px))
        for col in 0 ..< cols where col % 3 != 2 {
            ctx.fill(
                Path(CGRect(x: CGFloat(col) * px, y: groundY, width: px, height: px * 0.5)),
                with: .color(PendulumTheme.lcdInk.opacity(0.38))
            )
        }
    }
}

struct PendulumLCDWindow: View {
    let snapshot: PulsarWidgetSnapshot?
    let scene: PulsarSimulatedScene?
    let care: PulsarPetCareState
    let walkStep: Int
    let entryDate: Date
    let compact: Bool
    let palette: PendulumShellPalette
    let monster: PulsarEvolutionStage
    let colorMode: PendulumLCDColorMode
    let store: PulsarSnapshotStore

    var body: some View {
        let pose = PulsarWalkPose.forStep(walkStep)
        let flushFrame = care.flushWaveFrame(at: entryDate)

        GeometryReader { geo in
            ZStack {
                LinearGradient(colors: [PendulumTheme.lcdLight, PendulumTheme.lcdDark], startPoint: .top, endPoint: .bottom)
                PendulumLCDBackgroundPattern(compact: compact)

                VStack(spacing: 0) {
                    topIconBar
                    Spacer()
                    bottomStatBar
                }

                if care.slotPhase > 0 {
                    PendulumSlotOverlay(care: care, compact: compact)
                } else if care.showingStatus {
                    PendulumStatusOverlay(care: care, stage: monster, compact: compact)
                } else {
                    walkingMonsterArea(size: geo.size, pose: pose)
                }

                if care.needsClean, flushFrame == nil, care.slotPhase == 0, !care.showingStatus {
                    PixelBitmapIcon(kind: .poop, pixelSize: compact ? 2.4 : 3.2, active: true)
                        .position(x: geo.size.width * 0.84, y: geo.size.height * 0.69)
                }

                if let feedback = care.activeFeedback(at: entryDate), care.slotPhase == 0, !care.showingStatus {
                    Text(feedback)
                        .font(.system(size: compact ? 8 : 9.5, weight: .black, design: .monospaced))
                        .foregroundStyle(PendulumTheme.lcdLight)
                        .padding(.horizontal, 5)
                        .padding(.vertical, 1.5)
                        .background(PendulumTheme.lcdInk.opacity(0.92))
                        .position(x: geo.size.width * 0.5, y: compact ? 22 : 27)
                }

                if let frame = flushFrame {
                    PendulumFlushWaveOverlay(frameIndex: frame)
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 4))
        .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.black.opacity(0.84), lineWidth: 2.5))
        .padding(3.5)
        .background(
            LinearGradient(
                colors: [palette.frameAccent, palette.frameAccentDark],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 7)
        )
        .overlay(RoundedRectangle(cornerRadius: 7).stroke(Color.black.opacity(0.62), lineWidth: 1.2))
        .padding(compact ? 4.5 : 6)
        .background(PendulumCageFrame(compact: compact, metalColor: palette.cageMetal))
    }

    private var topIconBar: some View {
        let px: CGFloat = compact ? 1.3 : 1.7
        return HStack(spacing: 4) {
            PixelBitmapIcon(kind: .meat, pixelSize: px, active: care.hunger <= 2 || care.lastAction == .feed)
            Spacer()
            PixelBitmapIcon(kind: .dumbbell, pixelSize: px, active: care.slotPhase > 0 || care.lastAction == .train)
            Spacer()
            PixelBitmapIcon(kind: .flush, pixelSize: px, active: care.needsClean)
            Spacer()
            PixelBitmapIcon(kind: .heart, pixelSize: px, active: care.showingStatus || care.mood >= 4)
        }
        .padding(.horizontal, compact ? 7 : 12)
        .padding(.top, compact ? 4 : 6)
    }

    private func walkingMonsterArea(size: CGSize, pose: PulsarWalkPose) -> some View {
        let fontName = monster.walkFontName(colorMode: colorMode)
        let spriteH: CGFloat = compact ? 44 : 66
        let groundY = size.height * 0.77
        let centerY = groundY - spriteH * 0.48
        let canvasW = spriteH * (160.0 / 72.0)

        return ZStack {
            // 1fps OS ネイティブタイマー駆動の sbix 歩行フォント（カラー / モノクロ黒インク切替対応）
            if UIFont(name: fontName, size: spriteH) != nil {
                Text(
                    timerInterval: entryDate ... entryDate.addingTimeInterval(3600),
                    pauseTime: nil,
                    countsDown: false,
                    showsHours: false
                )
                .font(.custom(fontName, size: spriteH))
                .lineLimit(1)
                .multilineTextAlignment(.trailing)
                .frame(width: canvasW * 4, height: spriteH, alignment: .trailing)
                .frame(width: canvasW, height: spriteH, alignment: .trailing)
                .clipped()
                .position(x: size.width / 2, y: centerY)
            } else {
                fallbackStaticSprite(stage: monster, size: spriteH, pose: pose)
                    .position(x: size.width / 2 + CGFloat(pose.offsetX) * (size.width * 0.42), y: centerY)
            }
        }
    }

    private var bottomStatBar: some View {
        let px: CGFloat = compact ? 1.2 : 1.6
        return HStack(spacing: 4) {
            Text(compact ? "♥\(care.hunger)" : care.hungerHearts)
                .font(.system(size: compact ? 8.5 : 10.5, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
            Spacer()
            if !compact {
                PixelBitmapIcon(kind: .call, pixelSize: px, active: care.needsClean || care.hunger <= 1)
                Spacer()
            }
            Text(compact ? "P:\(care.power)" : care.powerProgressText)
                .font(.system(size: compact ? 8.5 : 10.5, weight: .black, design: .monospaced))
                .foregroundStyle(PendulumTheme.lcdInk)
        }
        .padding(.horizontal, compact ? 7 : 12)
        .padding(.bottom, compact ? 4 : 6)
    }

    @ViewBuilder
    private func fallbackStaticSprite(stage: PulsarEvolutionStage, size: CGFloat, pose: PulsarWalkPose) -> some View {
        let resName = pose.useWalkFrame ? stage.walkResourceName : stage.idleResourceName
        if let url = Bundle.main.url(forResource: resName, withExtension: "png"),
           let uiImg = UIImage(contentsOfFile: url.path)
        {
            Image(uiImage: uiImg)
                .interpolation(.none)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .scaleEffect(x: pose.facingRight ? -1 : 1, y: 1)
        } else {
            PixelBitmapIcon(kind: .heart, pixelSize: 3, active: true)
        }
    }
}

/// ペンデュラム特有の段差ケージ状液晶フレーム（四隅ラグ・側面リブ・ノッチ）
struct PendulumCageFrame: View {
    let compact: Bool
    let metalColor: Color

    var body: some View {
        Canvas { ctx, size in
            let rect = CGRect(origin: .zero, size: size)
            let outer = Path(roundedRect: rect.insetBy(dx: 0.5, dy: 0.5), cornerRadius: compact ? 8 : 10)
            ctx.fill(outer, with: .color(metalColor))
            ctx.stroke(outer, with: .color(Color.black.opacity(0.68)), lineWidth: 1.2)

            let innerRim = rect.insetBy(dx: 2, dy: 2)
            ctx.stroke(
                Path(roundedRect: innerRim, cornerRadius: compact ? 6.5 : 8.5),
                with: .color(Color.white.opacity(0.45)),
                lineWidth: 0.9
            )

            let lugLen: CGFloat = compact ? 14 : 20
            let lugThick: CGFloat = compact ? 3.5 : 4.5
            let corners: [CGRect] = [
                CGRect(x: 1.5, y: 1.5, width: lugLen, height: lugThick),
                CGRect(x: 1.5, y: 1.5, width: lugThick, height: lugLen),
                CGRect(x: size.width - lugLen - 1.5, y: 1.5, width: lugLen, height: lugThick),
                CGRect(x: size.width - lugThick - 1.5, y: 1.5, width: lugThick, height: lugLen),
                CGRect(x: 1.5, y: size.height - lugThick - 1.5, width: lugLen, height: lugThick),
                CGRect(x: 1.5, y: size.height - lugLen - 1.5, width: lugThick, height: lugLen),
                CGRect(x: size.width - lugLen - 1.5, y: size.height - lugThick - 1.5, width: lugLen, height: lugThick),
                CGRect(x: size.width - lugThick - 1.5, y: size.height - lugLen - 1.5, width: lugThick, height: lugLen),
            ]
            for lug in corners {
                ctx.fill(Path(lug), with: .color(Color.white.opacity(0.32)))
            }

            let notchW: CGFloat = compact ? 10 : 14
            let notchH: CGFloat = compact ? 2.2 : 2.8
            for xCenter in [size.width * 0.30, size.width * 0.70] {
                ctx.fill(
                    Path(CGRect(x: xCenter - notchW / 2, y: 1.4, width: notchW, height: notchH)),
                    with: .color(Color.black.opacity(0.42))
                )
                ctx.fill(
                    Path(CGRect(x: xCenter - notchW / 2, y: size.height - notchH - 1.4, width: notchW, height: notchH)),
                    with: .color(Color.black.opacity(0.42))
                )
            }

            let sideNotchH: CGFloat = compact ? 12 : 18
            let sideY = (size.height - sideNotchH) / 2
            ctx.fill(Path(CGRect(x: 1.4, y: sideY, width: notchH, height: sideNotchH)), with: .color(Color.black.opacity(0.42)))
            ctx.fill(
                Path(CGRect(x: size.width - notchH - 1.4, y: sideY, width: notchH, height: sideNotchH)),
                with: .color(Color.black.opacity(0.42))
            )
        }
    }
}

/// 1タップ即実行の物理ボタン（44pt当たり判定＋直感1-bitアイコン刻印で誤タップ防止）
struct PendulumPhysicalButton<I: AppIntent>: View {
    let intent: I
    let actionLabel: String
    let icon: PixelIconKind
    let size: CGFloat
    var palette: PendulumShellPalette = .forSkin(.steelBlue)
    var highlight: Bool = false

    var body: some View {
        Button(intent: intent) {
            ZStack {
                Circle()
                    .fill(Color.black.opacity(0.55))
                    .frame(width: size + 6, height: size + 6)
                    .overlay(Circle().stroke(
                        highlight ? Color(red: 0.96, green: 0.78, blue: 0.28) : palette.cageMetal.opacity(0.38),
                        lineWidth: highlight ? 1.6 : 0.9
                    ))

                Circle()
                    .fill(
                        LinearGradient(
                            colors: [palette.rubberTop, palette.rubberBottom],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .frame(width: size, height: size)
                    .overlay(Circle().stroke(Color.black.opacity(0.78), lineWidth: 1.2))
                    .overlay(Circle().stroke(Color.white.opacity(0.22), lineWidth: 0.8).padding(1.5))
                    .shadow(color: .black.opacity(0.5), radius: 1.5, x: 0, y: 1.5)

                PixelBitmapIcon(
                    kind: icon,
                    pixelSize: size >= 34 ? 2.1 : (size >= 28 ? 1.7 : 1.4),
                    active: true,
                    inkColor: highlight ? Color(red: 1.0, green: 0.86, blue: 0.36) : Color(red: 0.94, green: 0.92, blue: 0.84)
                )
            }
            .frame(width: max(44, size + 10), height: max(40, size + 10))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(actionLabel)
    }
}
