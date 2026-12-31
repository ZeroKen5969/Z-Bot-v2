export type GuessError = "format" | "length" | "duplicate";

/** 檢查猜測的內容是否為指定數量且不重複的數字 */
export function validateGuess(guess: string, length: number): GuessError | null {
    if (!/^\d+$/.test(guess)) return "format";
    if (guess.length != length) return "length";
    if (new Set(guess).size != length) return "duplicate";
    return null;
}

/** 1A2B 計分, A 為數字與位置皆正確, B 為只有數字正確 */
export function scoreGuess(answer: string, guess: string): { a: number, b: number } {
    const a = [...guess].filter((char, i) => answer[i] == char).length;
    const matched = [...guess].filter((char) => answer.includes(char)).length;

    return { a, b: matched - a };
}
