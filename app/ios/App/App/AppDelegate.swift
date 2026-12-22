import UIKit
import Capacitor
import SwiftUI
import StoreKit
#if DEBUG
import WebKit
#endif

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    // URL opens and universal links: UIKit delivers them to SceneDelegate under
    // the scene life cycle, so they are forwarded to Capacitor there.

}

// MARK: - NotanBridgeViewController
//
// The storyboard's root view controller. It only frames the sealed game:
// the web view takes the system background (white or black, as the game's
// own theme follows the system) so nothing flashes before the first paint,
// the page does not rubber-band, and the status bar stays out of the way of
// a board that runs edge to edge (the game pads itself with the safe areas).
class NotanBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        view.backgroundColor = .systemBackground
        guard let webView = webView else { return }
        watchHinge()
        watchFrontColumn()
        linkOtherGames()
        watchForRatingMoments()
        webView.isOpaque = false
        webView.backgroundColor = .systemBackground
        webView.scrollView.backgroundColor = .systemBackground
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // The game sizes its grid on load and on `resize`. WKWebView hands the page its
        // safe-area insets (env(safe-area-inset-*)) after that first fit, with no resize,
        // so on the folded iPhone Duo the grid could sit under the camera column. One
        // resize after load, and one whenever the insets change, lets the game refit
        // (found in Weaves, 2026-11-30).
        webView.configuration.userContentController.addUserScript(WKUserScript(
            source: "addEventListener('load',function(){setTimeout(function(){dispatchEvent(new Event('resize'));},250);});",
            injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        #if DEBUG
        StoreShot.install(on: webView)
        #endif
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        fillScreen()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        fillScreen()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
            self?.webView?.evaluateJavaScript("dispatchEvent(new Event('resize'))", completionHandler: nil)
        }
    }

    /// The game uses the whole screen. On an iPhone Duo the folded front screen reserves a
    /// full-height column beside its corner camera (about 84 pt of side safe area), and the
    /// open screen a strip beside the status items; every device reserves a band above the
    /// home indicator. The page pads itself with env(safe-area-inset-*), so those areas
    /// stayed empty. In portrait the side insets (only the folded Duo has any) and the
    /// bottom inset are cancelled, so the bar sits at the screen's edge; its buttons are at
    /// the two ends, clear of the home indicator in the middle. On a device with a hinge
    /// the side insets are cancelled in landscape too. Landscape keeps its bottom inset
    /// (the Next button sits mid-screen there, where the home indicator is), a landscape
    /// iPhone keeps its side insets (the Dynamic Island), and the top inset always stays.
    private var hasHinge = false

    private func watchHinge() {
        if #available(iOS 27.1, *) {
            view.addInteraction(UIHingeInteraction { [weak self] _, update in
                MainActor.assumeIsolated {
                    self?.hasHinge = update.hinge != nil
                    self?.fillScreen()
                }
            })
        }
    }

    private func fillScreen() {
        // The window's insets are the system's own, whatever this controller has cancelled.
        guard let system = view.window?.safeAreaInsets else { return }
        let size = view.bounds.size
        let portrait = size.height > size.width
        let sides = portrait || hasHinge
        let want = UIEdgeInsets(top: 0, left: sides ? -system.left : 0,
                                bottom: portrait ? -system.bottom : 0, right: sides ? -system.right : 0)
        if want != additionalSafeAreaInsets { additionalSafeAreaInsets = want }
        let column = portrait ? max(system.left, system.right) : 0
        if column != frontColumn {
            frontColumn = column
            tellFrontColumn()
        }
    }

    /// The folded Duo's camera sits in the top corner of the column the page now covers.
    /// Nothing in play reaches it, but a sheet's close button did. The page gets the
    /// column's width as --front-column and pads sheet headers by it, so the close button
    /// sits beside the camera, not under it.
    private var frontColumn: CGFloat = 0

    private func watchFrontColumn() {
        guard let content = webView?.configuration.userContentController else { return }
        content.add(FrontColumnReady { [weak self] in self?.tellFrontColumn() }, name: "frontColumn")
        content.addUserScript(WKUserScript(source: """
            (function () {
              var style = document.createElement('style');
              style.textContent = 'html[data-front-column] .sheet-head{padding-right:calc(var(--front-column) + 4px)!important}'
                + 'html[data-front-column] .help-overlay{padding-right:var(--front-column)!important}';
              document.head.appendChild(style);
              window.webkit.messageHandlers.frontColumn.postMessage('ready');
            })();
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }

    /// The page's "All games" link goes to the web index. In the app it becomes "More games",
    /// which opens a sheet of my other games on the App Store (MoreGamesSheet, below): each
    /// with its icon, name and subtitle, and Open when it is installed or Get when it is not.
    /// The same link leads the menu's links.
    private func linkOtherGames() {
        guard let content = webView?.configuration.userContentController else { return }
        content.add(MoreGamesRequest { [weak self] in self?.showMoreGames() }, name: "moreGames")
        content.addUserScript(WKUserScript(source: """
            (function () {
              function link() {
                var a = document.createElement('a');
                a.href = '#more-games'; a.textContent = 'More games';
                a.setAttribute('role', 'button'); a.setAttribute('aria-haspopup', 'dialog');
                a.addEventListener('click', function (e) {
                  e.preventDefault();
                  window.webkit.messageHandlers.moreGames.postMessage('show');
                });
                return a;
              }
              document.querySelectorAll('.sheet-foot a').forEach(function (a) {
                if (a.textContent.trim() === 'All games') a.replaceWith(link());
              });
              document.querySelectorAll('nav.menu-links').forEach(function (nav) {
                var sep = document.createElement('span');
                sep.className = 'menu-links-sep'; sep.setAttribute('aria-hidden', 'true'); sep.textContent = '\u{00B7}';
                nav.prepend(link(), sep);
              });
            })();
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }

    private func showMoreGames() {
        guard presentedViewController == nil else { return }
        present(MoreGamesSheet(), animated: true)
    }

    /// The rating prompt. A script watches the board for the game's own solved mark and tells the app
    /// when the player has just solved one; a finished board that is only being reopened does not count.
    /// The app counts those, and at the counts in RatingPrompt.moments it asks the system for its rating
    /// prompt, a moment after the solve and only with nothing else on screen. The system decides whether
    /// the prompt appears, and shows it at most three times in a year. The game's page is not changed,
    /// and this sends nothing anywhere.
    private func watchForRatingMoments() {
        guard let content = webView?.configuration.userContentController else { return }
        content.add(SolvedBoard { [weak self] in self?.boardSolved() }, name: "solvedBoard")
        content.addUserScript(WKUserScript(source: """
            (function () {
              var handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.solvedBoard;
              if (!handler) return;
              var onBoard = 0, inSheet = 0, last = 0;
              function note(e) {
                var t = e.target;
                if (t && t.closest && t.closest('dialog,[role=dialog]')) inSheet = Date.now(); else onBoard = Date.now();
              }
              ['pointerup', 'keyup', 'click'].forEach(function (n) { document.addEventListener(n, note, true); });
              function watch(el, solved) {
                var was = solved(el);
                new MutationObserver(function () {
                  var now = solved(el), t = Date.now();
                  if (now && !was && onBoard > inSheet && t - onBoard < 15000 && t - last > 3000 && !document.querySelector('dialog[open]')) {
                    last = t; handler.postMessage('solved');
                  }
                  was = now;
                }).observe(el, { attributes: true, attributeFilter: ['class', 'data-solved', 'hidden'] });
              }
              var board = document.getElementById('board');
              if (board) watch(board, function (el) { return el.classList.contains('solved') || el.getAttribute('data-solved') === 'true'; });
              var banner = document.getElementById('sphere-banner');
              if (banner) watch(banner, function (el) { return !el.hidden && el.classList.contains('visible'); });
            })();
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    }

    private func boardSolved() {
        guard RatingPrompt.countSolve() else { return }
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: RatingPrompt.pause)
            guard let self = self, self.presentedViewController == nil,
                  let scene = self.view.window?.windowScene, scene.activationState == .foregroundActive else { return }
            RatingPrompt.markAsked()
            if #available(iOS 16.0, *) {
                AppStore.requestReview(in: scene)
            } else {
                SKStoreReviewController.requestReview(in: scene)
            }
        }
    }

    private func tellFrontColumn() {
        let width = Int(frontColumn.rounded())
        webView?.evaluateJavaScript(
            "document.documentElement.style.setProperty('--front-column','\(width)px');"
            + "document.documentElement.toggleAttribute('data-front-column',\(width > 0));",
            completionHandler: nil)
    }

    override var prefersStatusBarHidden: Bool { true }
}

#if DEBUG
// MARK: - StoreShot (Debug builds only)
//
// `xcrun simctl launch <device> com.playnotan.app -NotanShot <scene>` opens the
// game on a fixed screen with no taps, for store screenshots on screens simctl
// cannot tap (the iPhone Duo's outer screen while folded). `scripts/capture-duo.sh`
// drives it. Scenes, matching the 6.9" iPhone set:
//   progress  Owl (level 35), top six rows filled, 0:30, light
//   solved    Fish (level 14) solved, 0:18, light
//   levels    the Levels sheet, levels 1-34 solved, dark
// The script writes the game's own save (`ink.v1`) just before the game first
// reads it, so the game opens the scene through its normal start-up; the payload
// in www/ is untouched. Release builds compile none of this.
enum StoreShot {
    static let scenes = ["progress", "solved", "levels"]

    static func install(on webView: WKWebView) {
        guard let scene = UserDefaults.standard.string(forKey: "NotanShot"), scenes.contains(scene) else { return }
        let source = script.replacingOccurrences(of: "__SCENE__", with: scene)
        webView.configuration.userContentController.addUserScript(
            WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        NSLog("NotanShot: %@", scene)
    }

    private static let script = """
    (function () {
      'use strict';
      var scene = '__SCENE__', KEY = 'ink.v1', theme = scene === 'levels' ? 'dark' : 'light';
      // index.html reads the theme from the save before the engine loads.
      try { localStorage.setItem(KEY, JSON.stringify({ theme: theme })); } catch (e) {}
      // Then notan.js reads the save once engine.js and levels.js are in.
      var get = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        if (k === KEY && window.InkEngine && window.InkLevels) {
          Storage.prototype.getItem = get;
          try { localStorage.setItem(KEY, JSON.stringify(seed())); } catch (e) { console.error('NotanShot', e); }
        }
        return get.apply(this, arguments);
      };
      function cells(id, rows) {
        var level = window.InkLevels.find(function (l) { return l.id === id; });
        var p = window.InkEngine.fromArt(level.art), out = '';
        for (var i = 0; i < p.sol.length; i++) out += Math.floor(i / p.w) < rows && p.sol[i] ? '1' : '0';
        return out;
      }
      function seed() {
        var solved = {};
        window.InkLevels.slice(0, 34).forEach(function (l, i) { solved[l.id] = 25 + 7 * i; });
        var s = { at: 'owl', solved: solved, boards: { owl: { c: cells('owl', 6), t: 30 } },
                  hinted: {}, seen: true, rampOrder: 2, theme: theme };
        if (scene === 'solved') { s.at = 'fish'; s.boards.fish = { c: cells('fish', 99), t: 18 }; }
        return s;
      }
      if (scene === 'levels') addEventListener('load', function () {
        setTimeout(function () { document.getElementById('lvl-btn').click(); }, 400);
      });
    })();
    """
}
#endif

/// Calls back when the page says it has loaded and wants the camera column's width.
private final class FrontColumnReady: NSObject, WKScriptMessageHandler {
    private let ready: () -> Void
    init(_ ready: @escaping () -> Void) { self.ready = ready }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame { ready() }
    }
}

/// My games on the App Store, for the More games sheet. `scheme` is the link scheme each app
/// registers in its Info.plist, and each is listed under LSApplicationQueriesSchemes so this
/// app can tell which are installed; `own` is this app's. `line` is the game's App Store
/// subtitle, and its icon is the game-<scheme> image in Assets.xcassets.
private enum MoreGames {
    static let own = "playnotan"
    static let all: [Game] = [
        Game(name: "Slant", scheme: "playslant", storeID: 6834941283, line: "Diagonals, numbers, no loops"),
        Game(name: "Notan", scheme: "playnotan", storeID: 6834676784, line: "Black-and-white picture logic"),
        Game(name: "Hexsweeper", scheme: "playhexsweeper", storeID: 6768871973, line: "Minesweeper on a sphere"),
        Game(name: "Weaves", scheme: "playweaves", storeID: 6841159138, line: "Over, under, never three"),
        Game(name: "Akari", scheme: "playakari", storeID: 6841230427, line: "Light every square, no glare"),
        Game(name: "Towers", scheme: "playtowers", storeID: 6841623300, line: "Count what each side can see"),
        Game(name: "Cast", scheme: "playcast", storeID: 6841623803, line: "Stack cubes, fill the shadows"),
        Game(name: "Bridges", scheme: "playbridges", storeID: 6844883018, line: "Link the circuits, never cross"),
        Game(name: "Galaxies", scheme: "playgalaxies", storeID: 6844882891, line: "Fit shapes around diamonds"),
        Game(name: "Folding", scheme: "playfold", storeID: 6845211917, line: "Fold paper, land every dot"),
    ]
    static var others: [Game] { all.filter { $0.scheme != own } }

    struct Game: Identifiable {
        let name: String, scheme: String, storeID: Int, line: String
        var id: String { scheme }
        var url: URL { URL(string: scheme + "://")! }
        var storePage: URL { URL(string: "https://apps.apple.com/app/id\(storeID)")! }
    }
}

/// Which of the other games are installed, refreshed whenever this app comes back to the
/// front (after a Get, say).
private final class MoreGamesModel: NSObject, ObservableObject {
    @Published var installed: Set<String> = []
    var choose: (MoreGames.Game) -> Void = { _ in }
    var done: () -> Void = {}

    override init() {
        super.init()
        refresh()
        NotificationCenter.default.addObserver(self, selector: #selector(refresh), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    @objc func refresh() {
        installed = Set(MoreGames.others.filter { UIApplication.shared.canOpenURL($0.url) }.map(\.scheme))
    }
}

/// The sheet: a half-height list that can be pulled up. A game that is installed opens by its
/// link scheme; one that is not shows its App Store page here, in StoreKit's own sheet, and
/// only if that page cannot load does the App Store open instead.
private final class MoreGamesSheet: UIHostingController<MoreGamesList>, SKStoreProductViewControllerDelegate {
    private let model = MoreGamesModel()

    init() {
        super.init(rootView: MoreGamesList(model: model))
        model.choose = { [weak self] game in self?.choose(game) }
        model.done = { [weak self] in self?.dismiss(animated: true) }
        view.backgroundColor = .systemBackground
        if let sheet = sheetPresentationController {
            sheet.detents = [.medium(), .large()]
            sheet.prefersGrabberVisible = true
        }
    }

    @MainActor required dynamic init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    private func choose(_ game: MoreGames.Game) {
        if model.installed.contains(game.scheme) {
            UIApplication.shared.open(game.url)
            return
        }
        let store = SKStoreProductViewController()
        store.delegate = self
        present(store, animated: true)
        store.loadProduct(withParameters: [SKStoreProductParameterITunesItemIdentifier: NSNumber(value: game.storeID)]) { [weak store] loaded, _ in
            guard !loaded else { return }
            DispatchQueue.main.async {
                store?.dismiss(animated: true) { UIApplication.shared.open(game.storePage) }
            }
        }
    }

    func productViewControllerDidFinish(_ viewController: SKStoreProductViewController) {
        viewController.dismiss(animated: true)
    }
}

private struct MoreGamesList: View {
    @ObservedObject var model: MoreGamesModel

    var body: some View {
        NavigationView {
            List(MoreGames.others) { game in
                let open = model.installed.contains(game.scheme)
                Button { model.choose(game) } label: {
                    HStack(spacing: 14) {
                        Image("game-\(game.scheme)")
                            .resizable()
                            .frame(width: 56, height: 56)
                            .clipShape(RoundedRectangle(cornerRadius: 12.5, style: .continuous))
                            .overlay(RoundedRectangle(cornerRadius: 12.5, style: .continuous)
                                .strokeBorder(Color.primary.opacity(0.12), lineWidth: 0.5))
                        VStack(alignment: .leading, spacing: 2) {
                            Text(game.name).font(.headline).foregroundColor(.primary)
                            Text(game.line).font(.subheadline).foregroundColor(.secondary)
                        }
                        Spacer(minLength: 8)
                        Text(open ? "Open" : "Get")
                            .font(.subheadline.weight(.semibold))
                            .lineLimit(1)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .frame(minWidth: 76)
                            .background(Capsule().fill(Color(.tertiarySystemFill)))
                            .foregroundColor(.accentColor)
                    }
                    .padding(.vertical, 4)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(game.name), \(game.line)")
                .accessibilityValue(open ? "Installed" : "")
                .accessibilityHint(open ? "Opens \(game.name)." : "Shows \(game.name) on the App Store.")
                .accessibilityAddTraits(.isButton)
                .listRowBackground(Color(.systemBackground))
            }
            .listStyle(.plain)
            .modifier(SolidListBackground())
            .navigationTitle("More games")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { model.done() } }
            }
        }
        .navigationViewStyle(.stack)
    }
}

/// A half-height sheet is see-through glass by default; over a light game page in dark mode
/// its white text lost its contrast. The list keeps a solid system background instead.
private struct SolidListBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 16.0, *) {
            content.scrollContentBackground(.hidden).background(Color(.systemBackground))
        } else {
            content.background(Color(.systemBackground))
        }
    }
}

/// Calls back when the page's More games link asks for the sheet.
private final class MoreGamesRequest: NSObject, WKScriptMessageHandler {
    private let show: () -> Void
    init(_ show: @escaping () -> Void) { self.show = show }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame { show() }
    }
}

// MARK: - Rating prompt

private enum RatingPrompt {
    /// The counts of solved pictures at which to ask: once the small pictures are done, near the middle of the ramp and at its last picture.
    /// A moment that passes while something else is on screen is asked at the next solve.
    static let moments = [8, 24, 53]
    /// The wait between the solve and the prompt, so the finished board is seen first.
    static let pause: UInt64 = 2_000_000_000
    private static let solvedKey = "rating.solved"
    private static let askedKey = "rating.askedAt"

    /// Counts one solve. True when the count has reached a moment that has not been asked at yet.
    static func countSolve() -> Bool {
        let store = UserDefaults.standard
        let solved = store.integer(forKey: solvedKey) + 1
        store.set(solved, forKey: solvedKey)
        let asked = store.integer(forKey: askedKey)
        guard let next = moments.first(where: { $0 > asked }) else { return false }
        return solved >= next
    }

    /// Records that the prompt was asked for at the current count.
    static func markAsked() {
        let store = UserDefaults.standard
        store.set(store.integer(forKey: solvedKey), forKey: askedKey)
    }
}

private final class SolvedBoard: NSObject, WKScriptMessageHandler {
    private let solved: () -> Void
    init(_ solved: @escaping () -> Void) { self.solved = solved }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.frameInfo.isMainFrame { solved() }
    }
}
