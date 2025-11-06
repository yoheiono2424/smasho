/**
 * 郵便番号にハイフンを付与する
 * @param postalCode 郵便番号（ハイフンあり/なし）
 * @returns ハイフン付き郵便番号（例: 103-0027）
 */
export function formatPostalCode(postalCode: string | null | undefined): string {
  if (!postalCode) return ''

  // ハイフンを除去
  const digits = postalCode.replace(/-/g, '')

  // 7桁でない場合はそのまま返す
  if (digits.length !== 7) return postalCode

  // 3桁-4桁の形式に変換
  return `${digits.slice(0, 3)}-${digits.slice(3)}`
}
