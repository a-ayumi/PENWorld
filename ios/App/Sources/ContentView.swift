import PENWorldCore
import StoreKit
import SwiftUI
import UserNotifications
import WidgetKit

struct ContentView: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.requestReview) private var requestReview
    @State private var adManager = AdManager()
    @State private var toastMessage: String?
    @State private var showControls = false
    @State private var pet = VPet()

    @State private var bridge = DioramaBridge()
    @State private var isAskingMove = false
    @State private var packs = PackStore()
    @State private var isShopOpen = false
    @State private var isAlbumOpen = false
    @State private var isGlassOpen = false

    private let store = VPetStore()

    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .topTrailing) {
                PulsarWebView(bridge: bridge)
                    .ignoresSafeArea(edges: .top)
                    .accessibilityIdentifier("penworld.webView")

                if pet.isUp {
                    IslandTopWalkerView(sheet: pet.form?.image ?? pet.family.seedImage, mono: pet.colorMode == .monochrome)
                }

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
                            menuDrawerButton(title: "箱庭へ ひっこし", accent: pet.moveBlock == nil, id: "ios.moveButton") {
                                refreshPet()
                                if let block = pet.moveBlock { showToast(block) } else { isAskingMove = true }
                            }
                            menuDrawerButton(title: "なかまと すみか", accent: false, id: "ios.albumButton") {
                                refreshPet()
                                isAlbumOpen = true
                            }
                            menuDrawerButton(title: "すける ウィジェット", accent: false, id: "ios.glassButton") {
                                isGlassOpen = true
                            }
                            if !packs.catalog.isEmpty {
                                menuDrawerButton(title: "せかいパック", accent: false, id: "ios.shopButton") {
                                    isShopOpen = true
                                }
                            }
                            menuDrawerButton(title: "キーの色", accent: false, id: "ios.cycleShellSkinButton") {
                                cycleWidgetShellSkin()
                            }
                            menuDrawerButton(title: "モノクロ / カラー", accent: false, id: "ios.toggleColorModeButton") {
                                toggleWidgetColorMode()
                            }
                            menuDrawerButton(title: pet.isUp ? "はしご：よぶ" : "はしご：のぼる", accent: false, id: "ios.ladderButton") {
                                useLadder()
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
        .confirmationDialog(
            "\(pet.name)を 箱庭へ ひっこし させますか？",
            isPresented: $isAskingMove,
            titleVisibility: .visible
        ) {
            Button("ひっこす") { movePet() }
            Button("やめる", role: .cancel) {}
        } message: {
            Text("箱庭の なかまに なります。ウィジェットには もどれません。ウィジェットは つぎの たねから はじまります。")
        }
        .sheet(isPresented: $isShopOpen) {
            PackShopView(
                store: packs,
                hasPet: pet.phase == .alive,
                tryOn: { bridge.sendPacks(tryOn: $0.id) },
                wear: { bridge.sendPacks(wear: $0.id) },
                openAlbum: { swapSheet { isAlbumOpen = true } }
            )
        }
        .sheet(isPresented: $isAlbumOpen) {
            WidgetAlbumView(
                pet: pet,
                chooseNext: { family in changePet { $0.chooseNext(family) } },
                chooseHome: { home in changePet { $0.chooseHome(home) } },
                openShop: {
                    isAlbumOpen = false
                    swapSheet { isShopOpen = true }
                }
            )
        }
        .sheet(isPresented: $isGlassOpen) { GlassSetupView() }
        .onChange(of: packs.owned) { sharePacks() }
        .task {
            bridge.openShop = { isShopOpen = true }
            bridge.goodsArrived = {
                refreshPet()
                WidgetCenter.shared.reloadAllTimelines()
                showToast("ウィジェットに とどきました")
            }
            await packs.start()
        }
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .active {
                refreshPet()
                let isGoodTime = ReviewStore.update { $0.opened(with: pet) }
                if isGoodTime { askForReview() }
                Task {
                    await VPetSync.settleAttic()
                    refreshPet()
                }
            } else if newPhase == .background {
                let current = store.load().advanced(to: Date())
                VPetSync.scheduleAlerts(for: current)
            }
        }
        .onAppear {
            adManager.requestTrackingAndStartAds()
            requestNotificationPermission()
            refreshPet()
        }
    }

    /// ウィジェットの ペットを 見に いく（アプリの 箱庭とは べつの ペット）
    private func refreshPet() {
        pet = store.load().advanced(to: Date())
    }

    /// もって いる パックを、箱庭と ウィジェットの ペットに 知らせる
    private func sharePacks() {
        guard let owned = packs.owned else { return }
        if store.load().packs != owned { changePet { $0.setPacks(owned) } }
        bridge.sendPacks()
    }

    /// App Store の 評価の おねがい。画面が おちついて いて、まえの おねがいから 日が たって いる 時だけ。
    /// ほんとうに 出すかは iOS が きめる（1 年に 3 回まで）
    private func askForReview() {
        Task {
            try? await Task.sleep(for: .seconds(3))
            let isBusy = isShopOpen || isAlbumOpen || isGlassOpen || isAskingMove || showControls
            guard !isBusy, UIApplication.shared.applicationState == .active,
                  ReviewStore.update({ $0.takeTurn() }) else { return }
            requestReview()
        }
    }

    /// 前の シートが とじきってから つぎを ひらく
    private func swapSheet(_ open: @escaping () -> Void) {
        Task {
            try? await Task.sleep(for: .seconds(0.6))
            open()
        }
    }

    private func requestNotificationPermission() {
        // もう 答えて いれば、画面は 出ずに すぐ もどる
        Task {
            _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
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

    private func changePet(_ change: (inout VPet) -> Void) {
        guard let changed = try? store.update(change) else { return }
        pet = changed
        WidgetCenter.shared.reloadAllTimelines()
        Task { await VPetSync.settleAttic() }
    }

    private func movePet() {
        var moved = false
        changePet { moved = $0.moveOut() }
        guard moved else {
            showToast(pet.moveBlock ?? "ひっこし できませんでした")
            return
        }
        bridge.sendMoves()
        showToast("箱庭へ むかいました")
        askForReview()
        VPetSync.scheduleAlerts(for: pet)
    }

    /// ペットが 屋根裏（Dynamic Island）へ のぼる・おりる
    private func useLadder() {
        refreshPet()
        guard pet.phase == .alive, pet.grade > .seed else {
            showToast("たねから かえると のぼれます")
            return
        }
        let wasUp = pet.isUp
        Task {
            guard let changed = await VPetSync.press(.ladder) else { return }
            pet = changed
            if changed.isUp {
                showToast("\(changed.name)が 屋根裏へ のぼりました")
            } else if wasUp {
                showToast("\(changed.name)が おりて きました")
            } else {
                showToast(
                    changed.asleep || changed.sick
                        ? "いまは のぼれないみたい"
                        : "設定で ライブアクティビティを オンに してください"
                )
            }
        }
    }

    private func cycleWidgetShellSkin() {
        let all = LcdShellSkin.allCases
        changePet { $0.skin = all[((all.firstIndex(of: $0.skin) ?? 0) + 1) % all.count] }
        showToast("キーの色：\(pet.skin.displayName)")
    }

    private func toggleWidgetColorMode() {
        changePet { $0.colorMode = $0.colorMode == .color ? .monochrome : .color }
        showToast("画面の色：\(pet.colorMode.displayName)")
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
