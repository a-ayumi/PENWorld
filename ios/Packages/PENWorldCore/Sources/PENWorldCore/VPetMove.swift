import Foundation

/// 箱庭へ ひっこした 1 匹ぶん。ペットと 同じ ファイルに 入れるので、「ウィジェットから 消えたのに 記録が ない」は おきない
public struct VPetMove: Codable, Sendable, Equatable {
    static let limit = 20

    public let id: String
    public let form: VPetForm

    /// Web の 箱庭へ わたす 形
    public var payload: [String: String] {
        ["id": id, "form": form.rawValue]
    }
}

public extension VPet {
    /// ひっこせない わけ（ひっこせる 時は nil）
    var moveBlock: String? {
        if phase != .alive { return "ウィジェットに ペットが いません" }
        if grade < .adult { return "おとなに なったら ひっこせます" }
        if sick { return "びょうきを なおしてから" }
        if asleep { return "ねています。おきてから" }
        if moves.count >= VPetMove.limit { return "箱庭が いっぱいです" }
        return nil
    }

    /// 箱庭へ ひっこす。ウィジェットは つぎの たねを まつ
    @discardableResult
    mutating func moveOut(id: String = UUID().uuidString) -> Bool {
        guard moveBlock == nil, let form else { return false }
        moves.append(VPetMove(id: id, form: form))
        leave(.moved)
        return true
    }

    /// 箱庭の セーブに 入って いる 番号の 記録を けす
    mutating func confirmMoves(_ arrived: Set<String>) {
        moves.removeAll { arrived.contains($0.id) }
    }
}
