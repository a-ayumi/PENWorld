import PENWorldCore
import SwiftUI
import WidgetKit

struct ContentView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var bridgeController = PulsarWebBridgeController()
    @State private var liveActivityManager = LiveActivityManager()
    @State private var adManager = AdManager()
    @State private var latestSnapshot: PulsarWidgetSnapshot?
    @State private var toastMessage: String?
    @State private var showControls = false
    @State private var userDisabledIsland = false
    @State private var activeStage: PulsarEvolutionStage = .rookie
    @State private var activeColorMode: PendulumLCDColorMode = .color

    private let store = PulsarSnapshotStore()
    private let notificationManager = CareNotificationManager()

    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .topTrailing) {
                PulsarWebView(bridgeController: bridgeController) { snapshot, reason in
                    handleSnapshot(snapshot, reason: reason)
                }
                .ignoresSafeArea(edges: .top)
                .accessibilityIdentifier("penworld.webView")

                IslandTopWalkerView(stage: activeStage, colorMode: activeColorMode)

                VStack(alignment: .trailing, spacing: 6) {
                    Button {
                        withAnimation(.easeOut(duration: 0.18)) {
                            showControls.toggle()
                        }
                    } label: {
                        Image(systemName: showControls ? "xmark" : "square.grid.2x2")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(width: 32, height: 32)
                            .background(Color(red: 0.09, green: 0.08, blue: 0.07).opacity(0.92))
                            .overlay(Rectangle().stroke(.white.opacity(0.24), lineWidth: 1))
                    }
                    .accessibilityIdentifier("ios.nativeMenuToggle")
                    .accessibilityLabel("iOS ウィジェット・Dynamic Island メニュー")

                    if showControls {
                        VStack(alignment: .trailing, spacing: 0) {
                            menuDrawerButton(title: "ウィジェット同期", accent: true, id: "ios.syncWidgetButton") {
                                bridgeController.requestSnapshot()
                                showToast("ウィジェットを更新中…")
                            }
                            menuDrawerButton(title: "筐体カラー変更", accent: false, id: "ios.cycleShellSkinButton") {
                                cycleWidgetShellSkin()
                            }
                            menuDrawerButton(title: "モノクロ / カラー", accent: false, id: "ios.toggleColorModeButton") {
                                toggleWidgetColorMode()
                            }
                            menuDrawerButton(title: "モンスター切替", accent: false, id: "ios.cycleMonsterButton") {
                                cycleWidgetMonster()
                            }
                            menuDrawerButton(
                                title: liveActivityManager.isActive ? "Island 停止" : "Island 起動",
                                accent: false,
                                id: "ios.liveActivityButton"
                            ) {
                                if liveActivityManager.isActive {
                                    userDisabledIsland = true
                                    liveActivityManager.stopAll()
                                } else {
                                    userDisabledIsland = false
                                    liveActivityManager
                                        .startOrUpdate(with: latestSnapshot ?? store.loadSnapshot() ?? .sample())
                                }
                                if !liveActivityManager.lastStatusMessage.isEmpty {
                                    showToast(liveActivityManager.lastStatusMessage)
                                }
                            }
                        }
                        .frame(width: 146)
                        .overlay(Rectangle().stroke(.white.opacity(0.28), lineWidth: 1))
                        .transition(.opacity)
                    }

                    if let toast = toastMessage {
                        Text(toast)
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(Color(red: 0.09, green: 0.08, blue: 0.07).opacity(0.92))
                            .overlay(Rectangle().stroke(.white.opacity(0.24), lineWidth: 1))
                            .accessibilityIdentifier("ios.statusToast")
                            .transition(.opacity)
                    }
                }
                .padding(.trailing, 12)
                .padding(.top, 8)
            }

            AdBannerSlotView(unitID: AdConfiguration.bannerUnitID)
        }
        .background(Color(red: 0.08, green: 0.07, blue: 0.06))
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .background {
                bridgeController.requestSnapshot()
                let name = latestSnapshot?.primaryPet?.name ?? "パル"
                notificationManager.scheduleCareReminders(petName: name)
            } else if newPhase == .active {
                notificationManager.cancelPendingReminders()
                syncPendingWidgetCareToWeb()
            }
        }
        .onAppear {
            adManager.requestTrackingAndStartAds()
            notificationManager.requestPermissionIfNeeded()
            notificationManager.cancelPendingReminders()
            let saved = store.loadSnapshot()
            let care = store.loadCareState()
            activeStage = care.evolutionStage
            activeColorMode = care.colorMode
            latestSnapshot = saved
            if !userDisabledIsland {
                liveActivityManager.startOrUpdate(with: saved ?? .sample())
            }
        }
    }

    private func menuDrawerButton(title: String, accent: Bool, id: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 11, weight: .bold))
                .foregroundStyle(accent ? Color(red: 0.11, green: 0.07, blue: 0.02) : .white)
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.horizontal, 10)
                .padding(.vertical, 9)
                .background(
                    accent ? Color(red: 0.85, green: 0.58, blue: 0.13) : Color(red: 0.11, green: 0.10, blue: 0.09)
                        .opacity(0.95)
                )
                .overlay(alignment: .bottom) {
                    Rectangle().fill(.white.opacity(0.14)).frame(height: 1)
                }
        }
        .accessibilityIdentifier(id)
        .accessibilityLabel(title)
    }

    private func cycleWidgetShellSkin() {
        var care = store.loadCareState()
        let allSkins = PendulumShellSkin.allCases
        if let idx = allSkins.firstIndex(of: care.shellSkin) {
            care.shellSkin = allSkins[(idx + 1) % allSkins.count]
        } else {
            care.shellSkin = .steelBlue
        }
        try? store.save(careState: care)
        WidgetCenter.shared.reloadAllTimelines()
        showToast("ウィジェット筐体：\(care.shellSkin.displayName)")
    }

    private func toggleWidgetColorMode() {
        var care = store.loadCareState()
        care.colorMode = (care.colorMode == .color) ? .monochrome : .color
        activeColorMode = care.colorMode
        try? store.save(careState: care)
        WidgetCenter.shared.reloadAllTimelines()
        liveActivityManager.updateIfActive(with: latestSnapshot ?? store.loadSnapshot() ?? .sample())
        showToast("液晶表現：\(care.colorMode.displayName)")
    }

    private func cycleWidgetMonster() {
        var care = store.loadCareState()
        let all = PulsarEvolutionStage.allCases
        if let current = care.customMonster, let idx = all.firstIndex(of: current) {
            care.customMonster = (idx + 1 < all.count) ? all[idx + 1] : nil
        } else {
            care.customMonster = all.first
        }
        activeStage = care.evolutionStage
        try? store.save(careState: care)
        WidgetCenter.shared.reloadAllTimelines()
        liveActivityManager.updateIfActive(with: latestSnapshot ?? store.loadSnapshot() ?? .sample())
        let label = care.customMonster?.displayName ?? "進化に合わせる"
        showToast("表示モンスター：\(label)")
    }

    private func syncPendingWidgetCareToWeb() {
        let pending = store.drainPendingAppActions()
        guard !pending.isEmpty else { return }
        bridgeController.applyPendingWidgetCare(pending)
        let bonusCoins = pending.reduce(0) { sum, item in
            sum + (item.kind == .trainJackpot ? 30 : (item.kind == .train ? 12 : 10))
        }
        showToast("ウィジェット育成ボーナス！ +\(bonusCoins)コイン (\(pending.count)回)")
    }

    private func handleSnapshot(_ snapshot: PulsarWidgetSnapshot, reason: String) {
        latestSnapshot = snapshot
        do {
            try store.save(snapshot: snapshot)
            WidgetCenter.shared.reloadAllTimelines()
            if !userDisabledIsland {
                liveActivityManager.startOrUpdate(with: snapshot)
            } else if liveActivityManager.isActive {
                liveActivityManager.updateIfActive(with: snapshot)
            }
            if reason == "initial" {
                syncPendingWidgetCareToWeb()
            } else if reason == "manualButton" || reason == "nativeRequest" {
                showToast("ウィジェットと Dynamic Island を同期しました")
            }
        } catch {
            showToast("同期に失敗しました")
        }
    }

    private func showToast(_ message: String) {
        withAnimation(.easeInOut(duration: 0.2)) {
            toastMessage = message
        }
        Task {
            try? await Task.sleep(for: .seconds(2.8))
            if toastMessage == message {
                withAnimation(.easeInOut(duration: 0.2)) {
                    toastMessage = nil
                }
            }
        }
    }
}
