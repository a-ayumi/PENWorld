import Foundation
import PENWorldCore
import SwiftUI
import WebKit
import WidgetKit

@MainActor
final class PulsarWebBridgeController {
    weak var webView: WKWebView?

    func requestSnapshot() {
        webView?.evaluateJavaScript("window.__pulsarRequestSnapshot && window.__pulsarRequestSnapshot()", completionHandler: nil)
    }

    func applyPendingWidgetCare(_ actions: [PulsarPendingAction]) {
        guard !actions.isEmpty else { return }
        let kinds = actions.map(\.kind.rawValue)
        guard let jsonData = try? JSONEncoder().encode(kinds),
              let jsonString = String(data: jsonData, encoding: .utf8)
        else {
            return
        }
        webView?.evaluateJavaScript(
            "window.__pulsarApplyWidgetCare && window.__pulsarApplyWidgetCare(\(jsonString))",
            completionHandler: nil
        )
    }
}

struct PulsarWebView: UIViewRepresentable {
    let bridgeController: PulsarWebBridgeController
    let onSnapshotReceived: @MainActor (PulsarWidgetSnapshot, String) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onSnapshotReceived: onSnapshotReceived)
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
        webView.isOpaque = true
        webView.backgroundColor = UIColor(red: 0.11, green: 0.10, blue: 0.09, alpha: 1.0)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        bridgeController.webView = webView
        webView.load(URLRequest(url: PulsarSchemeHandler.baseURL))
        return webView
    }

    private static var iosLayoutUserScript: WKUserScript {
        let css = """
        *, :root, html, body, button, input, select, textarea {
          font-family: 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', -apple-system, sans-serif !important;
        }
        #toolbar {
          top: max(56px, env(safe-area-inset-top) + 4px) !important;
          right: 10px !important;
          max-width: calc(100vw - 108px) !important;
          flex-wrap: nowrap !important;
          overflow-x: auto !important;
          -webkit-overflow-scrolling: touch !important;
          scrollbar-width: none !important;
          gap: 5px !important;
        }
        #toolbar::-webkit-scrollbar { display: none !important; }
        #toolbar button, #dress, #dex-btn, #play-btn, #journal-btn {
          padding: 5px 10px !important;
          min-height: 28px !important;
          font-size: 11px !important;
          line-height: 1.2 !important;
        }
        #dress { top: max(56px, env(safe-area-inset-top) + 4px) !important; left: 10px !important; }
        #dex-btn { top: max(92px, env(safe-area-inset-top) + 40px) !important; left: 10px !important; }
        #play-btn { top: max(128px, env(safe-area-inset-top) + 76px) !important; left: 10px !important; }
        #journal-btn { top: max(164px, env(safe-area-inset-top) + 112px) !important; left: 10px !important; }
        #enter-btn {
          bottom: max(50px, env(safe-area-inset-bottom) + 38px) !important;
          padding: 8px 18px !important;
          font-size: 12px !important;
        }
        #hint {
          bottom: max(16px, env(safe-area-inset-bottom) + 6px) !important;
          font-size: 10px !important;
          max-width: calc(100vw - 92px) !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
        }
        #side-stat {
          top: max(98px, calc((100dvh - 100vw) / 2 - 58px)) !important;
          font-size: 11px !important;
          gap: 4px !important;
        }
        #side-log {
          top: calc((100dvh + 100vw) / 2 + 10px) !important;
          bottom: calc(env(safe-area-inset-bottom) + 114px) !important;
          gap: 3px !important;
          overflow-y: auto !important;
          pointer-events: auto !important;
        }
        #side-log li {
          font-size: 11px !important;
          line-height: 1.3 !important;
          padding: 2px 7px !important;
          flex-shrink: 0 !important;
        }
        #pad .cam-bar {
          bottom: calc(env(safe-area-inset-bottom) + 66px) !important;
          gap: 5px !important;
        }
        #pad .cam-bar button {
          padding: 6px 9px !important;
          font-size: 11px !important;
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
        private static let maxPayloadBytes = 3_000_000
        private let onSnapshotReceived: @MainActor (PulsarWidgetSnapshot, String) -> Void

        init(onSnapshotReceived: @escaping @MainActor (PulsarWidgetSnapshot, String) -> Void) {
            self.onSnapshotReceived = onSnapshotReceived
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
                  let type = dict["type"] as? String
            else {
                return
            }

            if type == "haptic" {
                let styleRaw = (dict["style"] as? String) ?? "light"
                let style: UIImpactFeedbackGenerator.FeedbackStyle = styleRaw == "medium" ? .medium : .light
                Task { @MainActor in
                    let generator = UIImpactFeedbackGenerator(style: style)
                    generator.impactOccurred()
                }
                return
            }

            guard type == "widgetSnapshot",
                  let payloadObj = dict["payload"],
                  let payloadData = try? JSONSerialization.data(withJSONObject: payloadObj),
                  payloadData.count <= Self.maxPayloadBytes,
                  let snapshot = try? JSONDecoder().decode(PulsarWidgetSnapshot.self, from: payloadData)
            else {
                return
            }

            let reason = (dict["reason"] as? String) ?? "unknown"
            Task { @MainActor in
                onSnapshotReceived(snapshot, reason)
            }
        }
    }
}
