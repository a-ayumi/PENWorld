import Foundation
import PENWorldCore
import SwiftUI
import WebKit

/// ひっこす 子を Web の 箱庭へ わたす。箱庭の セーブに 入ったと わかるまで 記録は けさない
@MainActor
final class DioramaBridge {
    fileprivate weak var webView: WKWebView?
    private var isReady = false
    private let store = VPetStore()
    /// 箱庭の 画面から お店を ひらく
    var openShop: (() -> Void)?

    /// コインで ふやした ウィジェットの たね・すみかが とどいた
    var goodsArrived: (() -> Void)?

    /// ページが 読めた：もう セーブに 入っている 子を けして、のこりを わたす
    func pageReady(arrived: Set<String>, goods: [String]) {
        isReady = true
        if store.load().moves.contains(where: { arrived.contains($0.id) }) {
            _ = try? store.update { $0.confirmMoves(arrived) }
        }
        sendMoves()
        sendPacks()
        receiveGoods(goods)
        // 箱庭を やりなおしても、アプリが もって いる ぶんは もどる
        call("__pulsarGoods", store.load().goods)
    }

    /// 箱庭の お店から。目録に ある 番号だけ 足す（`VPet.addGoods`・へらない）
    func receiveGoods(_ ids: [String]) {
        let before = store.load().goods
        guard ids.contains(where: { VPetGoods.all.contains($0) && !before.contains($0) }),
              (try? store.update { $0.addGoods(ids) }) != nil else { return }
        goodsArrived?()
    }

    /// もって いる せかいパックを 箱庭へ。`wear` = すぐに 着せかえる パック・`tryOn` = 3 分だけ ためす パック
    func sendPacks(wear: String? = nil, tryOn: String? = nil) {
        guard isReady, !VPetPack.all.isEmpty else { return }
        var body: [String: Any] = ["own": store.load().packs, "shop": true]
        body["wear"] = wear
        body["try"] = tryOn
        call("__pulsarPacks", body)
    }

    func sendMoves() {
        let moves = store.load().moves.map(\.payload)
        guard isReady, !moves.isEmpty else { return }
        call("__pulsarMoves", moves)
    }

    private func call(_ name: String, _ value: Any) {
        guard let webView, let data = try? JSONSerialization.data(withJSONObject: value),
              let json = String(data: data, encoding: .utf8) else { return }
        // callAsyncJavaScript は つかわない：Swift 専用の 追加ライブラリが いり、無い 環境では 起動で おちる。
        // 中身は 番号（UUID・パック）と すがたの 名前だけ なので、JSON を そのまま 式に できる
        webView.evaluateJavaScript("window.\(name) && window.\(name)(\(json))", completionHandler: nil)
    }
}

struct PulsarWebView: UIViewRepresentable {
    let bridge: DioramaBridge

    func makeCoordinator() -> Coordinator {
        Coordinator(bridge: bridge)
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: "pulsarNative")
        contentController.addUserScript(Self.iosLayoutUserScript)

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(PulsarSchemeHandler(), forURLScheme: PulsarSchemeHandler.scheme)

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        bridge.webView = webView
        webView.isOpaque = true
        webView.backgroundColor = UIColor(red: 0.11, green: 0.10, blue: 0.09, alpha: 1.0)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        webView.load(URLRequest(url: PulsarSchemeHandler.baseURL))
        return webView
    }

    private static var iosLayoutUserScript: WKUserScript {
        let css = """
        *, :root, html, body, button, input, select, textarea {
          font-family: 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', -apple-system, sans-serif !important;
        }
        #toolbar {
          top: max(62px, env(safe-area-inset-top) + 8px) !important;
          right: 52px !important;
          max-width: calc(100vw - 156px) !important;
          flex-wrap: nowrap !important;
          overflow-x: auto !important;
          -webkit-overflow-scrolling: touch !important;
          scrollbar-width: none !important;
        }
        #toolbar::-webkit-scrollbar { display: none !important; }
        .pad-exit, #journal-btn {
          top: max(62px, env(safe-area-inset-top) + 8px) !important;
          left: 12px !important;
        }
        #hint {
          display: none !important;
        }
        #side-log {
          overflow-y: auto !important;
          pointer-events: auto !important;
        }
        """
        let escapedCSS = css.replacingOccurrences(of: "\n", with: " ")
        let source = """
        (function() {
          function applyFix() {
            document.querySelectorAll('link[href*="fonts.googleapis.com"]').forEach(function(el) { el.remove(); });
            if (document.getElementById('pulsar-ios-layout-fix')) return;
            var style = document.createElement('style');
            style.id = 'pulsar-ios-layout-fix';
            style.textContent = "\(escapedCSS)";
            (document.head || document.documentElement).appendChild(style);
          }
          if (document.head) applyFix();
          document.addEventListener('DOMContentLoaded', applyFix);
        })();
        """
        return WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "pulsarNative")
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        private let bridge: DioramaBridge

        init(bridge: DioramaBridge) {
            self.bridge = bridge
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.cancel)
                return
            }
            if url.scheme == PulsarSchemeHandler.scheme {
                decisionHandler(.allow)
                return
            }
            if url.scheme == "https", navigationAction.navigationType == .linkActivated {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "pulsarNative",
                  let dict = message.body as? [String: Any],
                  let type = dict["type"] as? String else { return }
            if type == "ready" {
                let arrived = Set((dict["arrived"] as? [String] ?? []).prefix(100))
                let goods = Array((dict["goods"] as? [String] ?? []).prefix(50))
                Task { @MainActor [bridge] in bridge.pageReady(arrived: arrived, goods: goods) }
                return
            }
            if type == "goods" {
                let goods = Array((dict["goods"] as? [String] ?? []).prefix(50))
                Task { @MainActor [bridge] in bridge.receiveGoods(goods) }
                return
            }
            if type == "shop" {
                Task { @MainActor [bridge] in bridge.openShop?() }
                return
            }
            guard type == "haptic" else { return }
            let style: UIImpactFeedbackGenerator.FeedbackStyle = (dict["style"] as? String) == "medium" ? .medium : .light
            Task { @MainActor in
                UIImpactFeedbackGenerator(style: style).impactOccurred()
            }
        }
    }
}
