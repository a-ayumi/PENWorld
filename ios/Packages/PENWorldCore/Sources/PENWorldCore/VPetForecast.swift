import Foundation

public enum VPetAlertKind: String, Sendable {
    case hungry
    case bored
    case sick
    case light
    case dirty
    case evolved
    case gone

    public var body: String {
        switch self {
        case .hungry: "おなかが ぺこぺこ。ごはんを あげよう"
        case .bored: "たいくつ しているよ。あそんで あげよう"
        case .sick: "ぐあいが わるいみたい。くすりを あげよう"
        case .light: "ねむったよ。でんきを けして あげよう"
        case .dirty: "おへやが よごれて いるよ。おそうじ しよう"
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
        // 一言と 水の 演出が 消える ところ
        for offset in [0.6, 1.2, 1.8, 2.4] where pet.flushFrame(at: now) != nil {
            out.append((now.addingTimeInterval(offset), pet))
        }
        if pet.activeNote(at: now) != nil { out.append((now.addingTimeInterval(4), pet)) }
        var last = pet.look
        var lastAt = now
        for minute in 1 ... (hours * 60) where out.count < limit {
            let date = now.addingTimeInterval(Double(minute) * 60)
            pet.advance(to: date, timeZone: timeZone)
            guard pet.look != last || date.timeIntervalSince(lastAt) >= 1800 else { continue }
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
        if stage != old.stage { out.append(.evolved) }
        if sick, !old.sick { out.append(.sick) }
        if asleep, !old.asleep, !lightOff { out.append(.light) }
        if hunger == 0, old.hunger > 0 { out.append(.hungry) }
        if mood == 0, old.mood > 0 { out.append(.bored) }
        if poop >= 3, old.poop < 3 { out.append(.dirty) }
        return out
    }

    private var look: [Int] {
        [
            phase == .alive ? 1 : 0, PulsarEvolutionStage.allCases.firstIndex(of: stage) ?? 0, hunger, mood, poop,
            sick ? 1 : 0, asleep ? 1 : 0, lightOff ? 1 : 0, tantrum ? 1 : 0, justEvolved ? 1 : 0,
            screen == .home ? 0 : 1, cursor?.rawValue ?? -1,
        ]
    }
}
