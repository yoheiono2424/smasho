# QuickBill AI - 見積書・請求書作成システム

**最終更新:** 2025年10月23日
**現在のフェーズ:** Phase 1-1完了、Phase 1-2要件すり合わせ待ち

---

## 📋 プロジェクト概要

見積書・請求書をスマートに作成・管理できるSaaSサービス。
従来のPDF添付ではなく**URL共有**により、サービス認知の拡大とバイラル成長を実現します。

---

## 🎯 現在の開発状況

### ✅ Phase 1-1: 基盤構築（完了）

- **Next.js 15プロジェクトセットアップ**
- **Supabase接続設定**
- **データベース構築（6テーブル）**
  - companies（自社情報）
  - customers（顧客）
  - estimates（見積書）
  - estimate_items（見積書明細）
  - document_shares（URL共有）
  - share_access_logs（アクセスログ）
- **認証機能**
  - ユーザー登録
  - ログイン
  - ログアウト
  - 保護されたルート
  - ダッシュボード

### 🔄 Phase 1-2: 管理ページ（次回実装予定）

- 自社情報設定ページ
- 顧客管理ページ

**次回セッション開始時に要件すり合わせを実施します。**

---

## 🛠️ 技術スタック

- **フロントエンド:** Next.js 15, TypeScript, Tailwind CSS
- **バックエンド:** Supabase (PostgreSQL)
- **認証:** Supabase Auth
- **ストレージ:** Supabase Storage

---

## 🚀 開発環境のセットアップ

### 前提条件

- Node.js 20以上
- npm

### セットアップ手順

1. **依存関係のインストール**
   ```bash
   npm install
   ```

2. **環境変数の設定**

   `.env.local`ファイルは既に設定済みです。

3. **開発サーバーの起動**
   ```bash
   npm run dev
   ```

4. **ブラウザでアクセス**

   http://localhost:3000

---

## 📁 プロジェクト構成

```
smasho/
├── app/                    # Next.js 15 App Router
│   ├── (auth)/            # 認証関連ページ
│   │   ├── login/         # ログインページ
│   │   └── signup/        # ユーザー登録ページ
│   ├── dashboard/         # ダッシュボード（認証必須）
│   ├── contexts/          # Reactコンテキスト
│   │   └── AuthContext.tsx
│   ├── globals.css        # グローバルスタイル
│   ├── layout.tsx         # ルートレイアウト
│   └── page.tsx           # ホームページ
├── components/            # 再利用可能なコンポーネント
│   └── auth/
│       └── ProtectedRoute.tsx
├── lib/                   # ユーティリティ
│   └── supabase.ts        # Supabaseクライアント
├── public/                # 静的ファイル
├── .env.local             # 環境変数（Gitignore済み）
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── next.config.js
```

---

## 🔑 認証機能の使い方

### ユーザー登録

1. http://localhost:3000/signup にアクセス
2. メールアドレスとパスワードを入力
3. 登録完了

### ログイン

1. http://localhost:3000/login にアクセス
2. 登録したメールアドレスとパスワードを入力
3. ダッシュボードにリダイレクト

### ログアウト

ダッシュボード右上の「ログアウト」ボタンをクリック

---

## 📚 関連ドキュメント

- **要件定義書:** `../requirements.md`
- **タスク管理表:** `../task_management.md`
- **開発ガイドライン:** `../CLAUDE.md`

---

## 🔄 次回セッションの開始手順

1. **Phase 1-2の要件すり合わせ**
   - `../task_management.md`の「Phase 1-2開始前の要件すり合わせ」セクションを確認
   - 確認事項についてユーザーと合意

2. **Phase 1-2の実装開始**
   - 合意した内容に基づいて実装を開始

---

## 📝 メモ

- Phase 1-1は2025年10月23日に完了
- 認証機能は正常に動作確認済み
- データベースRLSポリシーも適用済み
- トースト通知コンポーネントはPhase 1-2以降で実装予定

---

**開発に関する質問や問題がある場合は、タスク管理表を参照してください。**
