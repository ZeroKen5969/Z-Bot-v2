import tools from "../utils/tools";

export default {
    /** 從 [min, max] 抽出不重複的號碼, 由小到大排列 */
    draw(count: number, min: number, max: number): number[] {
        const numbers = Array.from({ length: max - min + 1 }, (_, i) => min + i);
        return tools.shuffle(numbers).slice(0, count).sort((x, y) => x - y);
    },
};
