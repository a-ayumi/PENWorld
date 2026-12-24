import Foundation

public enum VPetAlertKind: String, Sendable {
    case hungry
    case bored
    case sick
    case wish
    case dirty
    case evolved
    case gone

    public var body: String {
        switch self {
        case .hungry: "おなかが ぺこぺこ。ごはんを あげよう"
        case .bored: "しょんぼり しているよ。なでて あげよう"
        case .sick: "ぐあいが わるいみたい。てあてを して あげよう"
        case .wish: "なにか ほしそうに して いるよ"
        case .dirty: "へやが ノイズだらけ。そうじ しよう"
        case .evolved: "すがたが かわった！ 見に いこう"
        case .gone: "おほしさまに なりました"
        }
    }
}

public struct VPetAlert: Sendable, Equatable {
    public let at: Date
    public let kind: VPetAlertKind
}

/// このまま さわらなかった 時の 先の ようす（表示の タイムラインと 通知の 予告に 使う）
public extension VPet {
    /// 見た目が かわる 時と、すくなくとも 30 分ごとの ようす。はじめは `now`
    func timeline(from now: Date, hours: Int = 8, limit: Int = 40, timeZone: TimeZone = .current) -> [(date: Date, pet: VPet)] {
        var pet = advanced(to: now, timeZone: timeZone)
        var out = [(date: now, pet: pet)]
        // お世話の あとの 動きの コマ・一言が 消える ところ・とっくんの 見本が かくれる ところ
        let beats = pet.act.map { act in (1 ... act.frames.count).map { Double($0) * VPetAct.beat } } ?? []
        let shown = pet.game.map { [$0.shownAt.timeIntervalSince(pet.actAt) + VPetGame.look + 0.05] } ?? []
        for offset in (beats + [4.05] + shown).sorted() {
            let date = pet.actAt.addingTimeInterval(offset)
            if date.timeIntervalSince(out[out.count - 1].date) > 0.2, date.timeIntervalSince(now) < 5 { out.append((date, pet)) }
        }
        var last = pet.look
        var lastAt = now
        let busy = out[out.count - 1].date
        for minute in 1 ... (hours * 60) where out.count < limit {
            let date = now.addingTimeInterval(Double(minute) * 60)
            pet.advance(to: date, timeZone: timeZone)
            guard date > busy, pet.look != last || date.timeIntervalSince(lastAt) >= 1800 else { continue }
            out.append((date, pet))
            last = pet.look
            lastAt = date
        }
        return out
    }

    /// つぎの お知らせ（1 日 先まで・同じ 用事は 1 回）
    func alerts(from now: Date, limit: Int = 5, timeZone: TimeZone = .current) -> [VPetAlert] {
        var pet = advanced(to: now, timeZone: timeZone)
        guard pet.phase == .alive else { return [] }
        var out: [VPetAlert] = []
        var before = pet
        for minute in 1 ... (24 * 60) where out.count < limit {
            let date = now.addingTimeInterval(Double(minute) * 60)
            pet.advance(to: date, timeZone: timeZone)
            for kind in pet.changes(since: before) where !out.contains(where: { $0.kind == kind }) {
                out.append(VPetAlert(at: date, kind: kind))
            }
            before = pet
            if pet.phase != .alive { break }
        }
        return Array(out.prefix(limit))
    }

    private func changes(since old: VPet) -> [VPetAlertKind] {
        if phase == .gone { return [.gone] }
        var out: [VPetAlertKind] = []
        if form != old.form { out.append(.evolved) }
        if sick, !old.sick { out.append(.sick) }
        if wish != nil, old.wish == nil { out.append(.wish) }
        if hunger == 0, old.hunger > 0 { out.append(.hungry) }
        if mood == 0, old.mood > 0 { out.append(.bored) }
        if noise >= 3, old.noise < 3 { out.append(.dirty) }
        return out
    }

    private var look: [Int] {
        [
            phase == .alive ? 1 : 0, form?.index ?? -1, hunger, mood, noise,
            sick ? 1 : 0, asleep ? 1 : 0, tucked ? 1 : 0, wish == nil ? 0 : 1, justEvolved ? 1 : 0,
            screen == .home ? 0 : 1, isUp ? 1 : 0,
        ]
    }
}
