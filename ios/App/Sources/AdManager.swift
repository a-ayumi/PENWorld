import AppTrackingTransparency
import Foundation
import Observation
import SwiftUI
#if canImport(GoogleMobileAds)
    import GoogleMobileAds
#endif

/// Google AdMob / App Tracking Transparency (ATT) の管理
/// 本番リリース時は `productionAppID` / `productionBannerUnitID` を AdMob コンソールの実 ID に差し替える
enum AdConfiguration {
    // Debug 時は Google 公式テスト ID（アカウント停止防止）、Release / TestFlight は本番バナー ID を使用
    #if DEBUG
        static let bannerUnitID = "ca-app-pub-3940256099942544/2435281174"
    #else
        static let bannerUnitID = "ca-app-pub-7161014104627069/1231219287"
    #endif
    static let rewardedUnitID = "ca-app-pub-3940256099942544/1712485313"
    static let bannerHeight: CGFloat = 50
}

@MainActor
@Observable
final class AdManager {
    private(set) var trackingAuthorized: Bool = false
    private(set) var isSDKInitialized: Bool = false

    func requestTrackingAndStartAds() {
        Task {
            if ATTrackingManager.trackingAuthorizationStatus == .notDetermined {
                try? await Task.sleep(for: .milliseconds(600))
                let status = await ATTrackingManager.requestTrackingAuthorization()
                trackingAuthorized = (status == .authorized)
            } else {
                trackingAuthorized = (ATTrackingManager.trackingAuthorizationStatus == .authorized)
            }
            startMobileAdsIfAvailable()
        }
    }

    private func startMobileAdsIfAvailable() {
        guard !isSDKInitialized else { return }
        #if canImport(GoogleMobileAds)
            MobileAds.shared.start(completionHandler: nil)
        #endif
        isSDKInitialized = true
    }
}

/// 画面最下部に配置する非干渉バナー広告スロット（320x50 準拠・角丸なし）
struct AdBannerSlotView: View {
    let unitID: String

    var body: some View {
        #if canImport(GoogleMobileAds)
            AdMobBannerRepresentable(unitID: unitID)
                .frame(height: AdConfiguration.bannerHeight)
                .frame(maxWidth: .infinity)
                .background(Color(red: 0.08, green: 0.07, blue: 0.06))
        #else
            HStack(spacing: 8) {
                Text("AD")
                    .font(.system(size: 9, weight: .black, design: .monospaced))
                    .foregroundStyle(Color(red: 0.11, green: 0.09, blue: 0.04))
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2)
                    .background(Color(red: 0.85, green: 0.58, blue: 0.13))
                Text("AdMob Banner Slot (320×50)")
                    .font(.system(size: 10, weight: .bold, design: .monospaced))
                    .foregroundStyle(.white.opacity(0.55))
                Spacer()
            }
            .padding(.horizontal, 12)
            .frame(height: AdConfiguration.bannerHeight)
            .frame(maxWidth: .infinity)
            .background(Color(red: 0.08, green: 0.07, blue: 0.06))
            .overlay(alignment: .top) {
                Rectangle()
                    .fill(Color.white.opacity(0.16))
                    .frame(height: 1)
            }
            .accessibilityIdentifier("ios.adBannerSlot")
            .accessibilityLabel("広告バナースロット")
        #endif
    }
}

#if canImport(GoogleMobileAds)
    private struct AdMobBannerRepresentable: UIViewRepresentable {
        let unitID: String

        func makeUIView(context: Context) -> BannerView {
            let banner = BannerView(adSize: AdSizeBanner)
            banner.adUnitID = unitID
            banner.rootViewController = UIApplication.shared.connectedScenes
                .compactMap { $0 as? UIWindowScene }
                .flatMap(\.windows)
                .first(where: \.isKeyWindow)?
                .rootViewController
            banner.load(Request())
            return banner
        }

        func updateUIView(_ uiView: BannerView, context: Context) {}
    }
#endif
