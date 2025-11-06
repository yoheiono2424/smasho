/**
 * zipcloud API を使用した郵便番号から住所への変換ユーティリティ
 * API詳細: https://zipcloud.ibsnet.co.jp/doc/api
 */

interface ZipCloudResult {
  address1: string // 都道府県
  address2: string // 市区町村
  address3: string // 町域
}

interface ZipCloudResponse {
  status: number
  message: string | null
  results: ZipCloudResult[] | null
}

/**
 * 郵便番号から住所を取得
 * @param zipcode 郵便番号（ハイフンあり/なし両対応）
 * @returns 住所（都道府県+市区町村+町域）またはnull
 */
export async function fetchAddressFromZipcode(
  zipcode: string
): Promise<string | null> {
  try {
    // ハイフンを除去して7桁の数字にする
    const normalizedZipcode = zipcode.replace(/-/g, '')

    // 7桁の数字でない場合はエラー
    if (!/^\d{7}$/.test(normalizedZipcode)) {
      console.error('Invalid zipcode format:', zipcode)
      return null
    }

    // zipcloud API を呼び出し
    const response = await fetch(
      `https://zipcloud.ibsnet.co.jp/api/search?zipcode=${normalizedZipcode}`
    )

    if (!response.ok) {
      console.error('zipcloud API error:', response.status)
      return null
    }

    const data: ZipCloudResponse = await response.json()

    // ステータスが200でない場合はエラー
    if (data.status !== 200) {
      console.error('zipcloud API returned non-200 status:', data.message)
      return null
    }

    // 結果が存在しない場合
    if (!data.results || data.results.length === 0) {
      console.warn('No address found for zipcode:', zipcode)
      return null
    }

    // 最初の結果を使用
    const result = data.results[0]
    const address = `${result.address1}${result.address2}${result.address3}`

    return address
  } catch (error) {
    console.error('Error fetching address from zipcode:', error)
    return null
  }
}
