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
                            HStack(spacing: 0) {
                                Button {
                                    bridgeController.requestSnapshot()
                                    showToast("ウィジェットを更新中…")
                                } label: {
                                    Text("同期")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(Color(red: 0.11, green: 0.07, blue: 0.02))
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 8)
                                        .background(Color(red: 0.85, green: 0.58, blue: 0.13))
                                }
                                .accessibilityIdentifier("ios.syncWidgetButton")
                                .accessibilityLabel("ウィジェットを更新")

                                Button {
                                    cycleWidgetShellSkin()
                                } label: {
                                    Text("筐体色")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(.white)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 8)
                                        .background(Color(red: 0.22, green: 0.27, blue: 0.35))
                                }
                                .accessibilityIdentifier("ios.cycleShellSkinButton")
                                .accessibilityLabel("ウィジェット筐体の着せ替え")

                                Button {
                                    toggleWidgetColorMode()
                                } label: {
                                    Text("液晶色")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(.white)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 8)
                                        .background(Color(red: 0.20, green: 0.30, blue: 0.22))
                                }
                                .accessibilityIdentifier("ios.toggleColorModeButton")
                                .accessibilityLabel("ウィジェットのカラー・モノクロ切替")
                            }

                            HStack(spacing: 0) {
                                Button {
                                    cycleWidgetMonster()
                                } label: {
                                    Text("モンスター切替")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(.white)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 8)
                                        .background(Color(red: 0.30, green: 0.22, blue: 0.18))
                                }
                                .accessibilityIdentifier("ios.cycleMonsterButton")
                                .accessibilityLabel("ウィジェット表示モンスター切替")

                                Button {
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
                                } label: {
                                    Text(liveActivityManager.isActive ? "Island 停止" : "Island 起動")
                                        .font(.system(size: 11, weight: .bold))
                                        .foregroundStyle(.white)
                                        .padding(.horizontal, 10)
                                        .padding(.vertical, 8)
                                        .background(Color(red: 0.14, green: 0.13, blue: 0.12))
                                }
                                .accessibilityIdentifier("ios.liveActivityButton")
                                .accessibilityLabel(liveActivityManager.isActive ? "Dynamic Island を終了" : "Dynamic Island に表示")
                            }
                        }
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
        showToast("ウィジェットのお世話(\(pending.count)回)を街に反映しました！")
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
