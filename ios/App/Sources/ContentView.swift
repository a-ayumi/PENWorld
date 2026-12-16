import PENWorldCore
import SwiftUI
import WidgetKit

struct ContentView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var bridgeController = PulsarWebBridgeController()
    @State private var liveActivityManager = LiveActivityManager()
    @State private var latestSnapshot: PulsarWidgetSnapshot?
    @State private var toastMessage: String?
    @State private var showControls = false
    @State private var userDisabledIsland = false

    private let store = PulsarSnapshotStore()
    private let notificationManager = CareNotificationManager()

    var body: some View {
        ZStack(alignment: .topTrailing) {
            PulsarWebView(bridgeController: bridgeController) { snapshot, reason in
                handleSnapshot(snapshot, reason: reason)
            }
            .ignoresSafeArea()
            .accessibilityIdentifier("penworld.webView")

            VStack(alignment: .trailing, spacing: 8) {
                Button {
                    withAnimation(.spring(duration: 0.25)) {
                        showControls.toggle()
                    }
                } label: {
                    Image(systemName: showControls ? "xmark" : "apps.iphone")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundStyle(.white)
                        .frame(width: 34, height: 34)
                        .background(.black.opacity(0.65), in: Circle())
                        .overlay(Circle().stroke(.white.opacity(0.25), lineWidth: 1))
                }
                .accessibilityIdentifier("ios.nativeMenuToggle")
                .accessibilityLabel("iOS ウィジェット・Dynamic Island メニュー")

                if showControls {
                    HStack(spacing: 8) {
                        Button {
                            bridgeController.requestSnapshot()
                            showToast("ウィジェットを更新中…")
                        } label: {
                            Label("ウィジェット更新", systemImage: "square.grid.2x2.fill")
                                .font(.caption.bold())
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(Color(red: 0.95, green: 0.69, blue: 0.20))
                        .foregroundStyle(.black)
                        .accessibilityIdentifier("ios.syncWidgetButton")
                        .accessibilityLabel("ウィジェットを更新")

                        Button {
                            if liveActivityManager.isActive {
                                userDisabledIsland = true
                                liveActivityManager.stopAll()
                            } else {
                                userDisabledIsland = false
                                liveActivityManager.startOrUpdate(with: latestSnapshot ?? store.loadSnapshot() ?? .sample())
                            }
                            if !liveActivityManager.lastStatusMessage.isEmpty {
                                showToast(liveActivityManager.lastStatusMessage)
                            }
                        } label: {
                            Label(
                                liveActivityManager.isActive ? "Island 終了" : "Island 表示",
                                systemImage: liveActivityManager.isActive ? "sparkle" : "sparkles"
                            )
                            .font(.caption.bold())
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(liveActivityManager.isActive ? .purple : .indigo)
                        .accessibilityIdentifier("ios.liveActivityButton")
                        .accessibilityLabel(liveActivityManager.isActive ? "Dynamic Island を終了" : "Dynamic Island に表示")
                    }
                    .transition(.opacity.combined(with: .scale(scale: 0.95, anchor: .trailing)))
                }

                if let toast = toastMessage {
                    Text(toast)
                        .font(.caption.bold())
                        .foregroundStyle(.white)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(.black.opacity(0.75), in: Capsule())
                        .accessibilityIdentifier("ios.statusToast")
                        .transition(.opacity.combined(with: .move(edge: .top)))
                }
            }
            .padding(.trailing, 12)
            .padding(.top, 96)
        }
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
            notificationManager.requestPermissionIfNeeded()
            notificationManager.cancelPendingReminders()
            let saved = store.loadSnapshot()
            latestSnapshot = saved
            if !userDisabledIsland {
                liveActivityManager.startOrUpdate(with: saved ?? .sample())
            }
        }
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
