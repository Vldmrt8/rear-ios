import UIKit
import WebKit

/// R.E.A.R. (Reverse Elite Auto Realism) — Standalone Offline iOS Host ViewController.
/// Runs the bundled Three.js WebGL PBR parking simulator and MP3 soundtrack inside a
/// full-screen hardware-accelerated WKWebView with Portrait/Landscape auto-orientation.
final class GameViewController: UIViewController, WKNavigationDelegate, UIScrollViewDelegate {

    private var webView: WKWebView!
    private let schemeHandler = LocalAssetSchemeHandler()
    private let bgColor = UIColor(red: 12.0 / 255.0, green: 14.0 / 255.0, blue: 18.0 / 255.0, alpha: 1.0)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = bgColor

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(schemeHandler, forURLScheme: LocalAssetSchemeHandler.scheme)

        let webView = WKWebView(frame: view.bounds, configuration: config)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = bgColor
        webView.scrollView.backgroundColor = bgColor
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.bouncesZoom = false
        webView.scrollView.delegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false

        view.addSubview(webView)
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: view.topAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])

        self.webView = webView

        if let startURL = URL(string: "\(LocalAssetSchemeHandler.scheme)://\(LocalAssetSchemeHandler.host)/Demo/index.html") {
            webView.load(URLRequest(url: startURL))
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        UIApplication.shared.isIdleTimerDisabled = true
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.webView?.evaluateJavaScript("window.dispatchEvent(new Event('resize'));", completionHandler: nil)
        }
    }

    // Prevent pinch-to-zoom while allowing multi-touch steering + pedals
    func viewForZooming(in scrollView: UIScrollView) -> UIView? {
        return nil
    }

    // Keep navigation locked strictly to the local bundled origin
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if let url = navigationAction.request.url,
           url.scheme?.lowercased() == LocalAssetSchemeHandler.scheme,
           url.host?.lowercased() == LocalAssetSchemeHandler.host {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }
}
