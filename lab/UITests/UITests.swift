import XCTest

final class LabUITests: XCTestCase {
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    var step = 0
    var prefix: String { self.name.contains("ALock") ? "lock" : "step" }
    func shot(_ name: String) {
        step += 1
        let dir = ProcessInfo.processInfo.environment["GALLERY_DIR"]!
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(dir)/\(prefix)\(step)-\(name).png"))
        print("LAB \(prefix)\(step) \(name)")
        if name == "gallery" || name == "search" || name == "detail" { try? home.debugDescription.write(toFile: "\(dir)/\(prefix)\(step)-\(name).txt", atomically: true, encoding: .utf8) }
    }
    func tap(_ labels: [String], _ name: String) {
        let match = NSPredicate(format: "label IN %@", labels)
        let query = home.descendants(matching: .any).matching(match)
        if query.firstMatch.waitForExistence(timeout: 6) { query.firstMatch.tap() } else { print("LAB missing \(labels)") }
        sleep(2)
        shot(name)
    }
    func testPlace() {
        XCUIApplication().launch()
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(2)
        shot("home")
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.66)).press(forDuration: 2.5)
        sleep(1)
        shot("jiggle")
        // 一覧は 出るのが 遅い・空の ままの ことが ある：待って、だめなら ひらきなおす
        for attempt in 1 ... 5 {
            tap(["Edit"], "edit\(attempt)")
            tap(["Add Widget"], "gallery\(attempt)")
            let cell = home.cells.matching(NSPredicate(format: "label == 'Lab'")).firstMatch
            let ok = cell.waitForExistence(timeout: 60)
            print("LAB list \(attempt) \(ok)")
            if ok {
                sleep(2)
                if cell.isHittable { cell.tap() } else { home.swipeUp(); sleep(2); cell.tap() }
                break
            }
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.16)).press(forDuration: 0.1, thenDragTo: home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.95)))
            sleep(3)
        }
        sleep(8)
        shot("detail")
        let add = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex
        print("LAB add", add.map { "\($0.label) \($0.frame) \($0.isHittable)" })
        if let button = add.last(where: { $0.isHittable && $0.frame.minY > 400 }) { button.tap() } else {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.92)).tap()
        }
        sleep(4)
        shot("added")
        // 追加で ホーム画面が 落ちる ことが ある：もどるのを 待ち、置いた ページ（2 まいめ）で 止める
        sleep(20)
        if home.buttons["Done"].exists { home.buttons["Done"].tap(); sleep(2) }
        shot("done")
        if !home.staticTexts.containing(NSPredicate(format: "label CONTAINS 'bg='")).firstMatch.exists, !home.icons["Lab"].isHittable {
            home.swipeLeft(); sleep(3)
        }
        shot("final")
        for index in 1 ... 16 { sleep(5); shot("kind\(index)") }
    }
    func testALock() {
        XCUIApplication().launch()
        sleep(8)
        XCUIDevice.shared.press(.home)
        sleep(3)
        shot("island")
        XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton"))
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(3)
        shot("lock")
        for title in ["Allow", "許可"] where home.buttons[title].exists { home.buttons[title].tap(); sleep(2); shot("lock-allowed") }
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7)).tap()
        sleep(3)
        shot("lock-open")
        XCUIDevice.shared.press(.home)
        sleep(3)
        shot("end")
    }
}
