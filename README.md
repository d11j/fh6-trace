# Forza Horizon 6 Telemetry 3D Trajectory Visualizer (`fh6-trace`)

Forza Horizon 6 の UDP Data Out（テレメトリパケット）をリアルタイムで受信し、WebGL / Three.js 上の 3D 空間に車両位置・姿勢・リボン状走行軌跡（車速ヒートマップ）・物理ベクトル・ドライバ操作をリアルタイム描画する Web アプリケーションです。

> **⚠️ 注意 / Note**
> 本アプリケーションは **Forza Horizon 6** の UDP テレメトリ仕様に基づいて開発・動作確認を行っています。過去の Forza シリーズ（Forza Horizon 4/5, Forza Motorsport 等）での動作検証は行っておらず、FH6 以外のタイトルは動作保証・サポートの対象外となります。

![Tech Stack](https://img.shields.io/badge/Stack-Vite%20%7C%20Three.js%20%7C%20TypeScript%20%7C%20Node.js-blue)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 🌟 主な機能 (Key Features)

- 🏎️ **絶対座標 3D 走行軌跡 (Absolute World Position)**:
  - パケット内の絶対ワールド座標 (`PositionX, PositionY, PositionZ`) を同期し、走行軌跡を描画。
  - セッション開始位置を自動原点スナップ (`AbsolutePositionTracker`)。

- 🌈 **車幅リボンメッシュ & 車速ヒートマップ (Ribbon Trajectory & Heatmap)**:
  - 車幅 ($1.8\text{m}$) を考慮した立体的な左右頂点メッシュを生成。
  - 車速 ($0 \sim 300+\text{ km/h}$) に応じて シアン/ブルー $\rightarrow$ グリーン/イエロー $\rightarrow$ オレンジ/レッド へリアルタイムで変化する HSL ヒートマップ。

- 📐 **動的スナップグリッド & 標高ガイド (Dynamic Snapped Grid)**:
  - 車両の移動に連動して 10m 単位で滑らかにスナップ追従する無限感グリッド。
  - 高度ドロップライン、地面投影リング、10m 間隔の標高目盛りクロス表示。

- 🏹 **車両姿勢 & ローカルベクトル表示 (Posture & Vector Arrows)**:
  - `Yaw`, `Pitch`, `Roll` 姿勢角の Three.js 右手系 3D 回転同期。
  - 車体ローカルの **速度ベクトル (Cyan)** および **加速度ベクトル (Amber)** を ArrowHelper で可視化。

- 🎮 **ドライバ操作 リアルタイム HUD (Driver Input Visualization)**:
  - アクセル (0〜100%)、ブレーキ (0〜100%)、ステアリング (-90°〜+90°)、ギア (R/1〜10/S)、クラッチ、ハンドブレーキを HUD メーターで可視化。

- 🔍 **全 90 項目 デバッグインスペクター (90-Field Debug Inspector Modal)**:
  - ショートカットキー `F2` または `Ctrl+Shift+D` で起動する全パケットインスペクター。
  - カテゴリタブ (General, Engine, Motion, Wheels, Race, Inputs)、リアルタイム検索、ストリーム一時停止、JSON クリップボードコピー機能。

- 📹 **テレメトリ録画 & リプレイエンジン (Recorder & Replay Engine)**:
  - `Realtime UDP` / `Mock Engine` (60Hz サーキット合成データ) / `Replay` (.jsonl タイムスタンプ同期再生) の 3 モード切替。
  - ワンクリックでパケットを `.jsonl` 形式で保存。

- 🎥 **多視点カメラ追従モード (Camera Tracking Modes)**:
  - **Free Orbit**: 自由操作
  - **Follow Target**: 車両位置へのターゲット追従
  - **Third-Person Chase**: 後方上部からの三人称追従

---

## 🏗️ アーキテクチャ (Architecture)

```text
[Forza Horizon 6 Game] -- UDP 5300 (Binary Packet 324B) --> [Node.js Backend]
                                                                        │
    ┌───────────────────────────────────────────────────────────────────┴───────────────────────────┐
    │ Node.js Server (src/server/index.ts)                                                          │
    │ ├── dgram UDP Listener (port 5300) -> Binary Parser (parser.ts: 90+ fields)                  │
    │ ├── Mock Generator (mock.ts) -> 60Hz Synthetic Circuit Telemetry                              │
    │ ├── JSONLines Recorder (recorder.ts) -> logs/telemetry_*.jsonl                                │
    │ ├── Replay Engine (player.ts) -> Timestamp-synchronized replay                                 │
    │ └── WebSocket Server (ws://localhost:8080)                                                    │
    └───────────────────────────────────────────────────────────────────┬───────────────────────────┘
                                                                        │ WS (JSON Payload)
                                                                        ▼
                                                              [Vite + Three.js Frontend]
                                                               ├── Telemetry Client (telemetry.ts)
                                                               ├── 3D Scene Base & OrbitControls (scene.ts)
                                                               ├── Absolute Position Tracker (positionTracker.ts)
                                                               ├── Ribbon Mesh Renderer (trajectory.ts)
                                                               ├── Dynamic Grid Manager (gridManager.ts)
                                                               ├── Vehicle Marker & Vectors (vehicle.ts)
                                                               ├── Glassmorphic HUD & Gauges (hud.ts)
                                                               └── 90-Field Debug Inspector (debugInspector.ts)
```

---

## 🚀 クイックスタート (Quick Start)

### 1. 動作環境 (Prerequisites)
- **Node.js**: v20.0.0 以上
- **npm**: v10.0.0 以上

### 2. インストール (Installation)

```bash
# リポジトリのクローン / ディレクトリ移動
cd fh6-trace

# 依存パッケージのインストール
npm install
```

### 3. サーバーの起動 (Run Server)

#### 開発モード (Development Mode)
```bash
# フロントエンド (Vite :5173) とバックエンド (Node.js :8080, UDP :5300) を同時起動
npm run dev
```
起動後、ブラウザで [http://localhost:5173](http://localhost:5173) にアクセスします。

#### 本番モード (Production Mode)
```bash
# フロントエンドとサーバーのプロダクションビルド
npm run build

# 本番サーバーの起動 (Web UI :3000, WS :8080, UDP :5300 を単一 Node プロセスで一元配信)
npm start
```
起動後、ブラウザで [http://localhost:3000](http://localhost:3000) にアクセスします。

---

## 🎮 Forza Horizon 6 ゲーム内設定 (Game Telemetry Settings)

Forza Horizon 6 の設定画面（HUD & テレメトリ設定）にて、以下を設定します：

| 設定項目 | 設定値 |
|---|---|
| **Data Out (テレメトリ機能)** | **ON** |
| **Data Out IP Address** | `127.0.0.1` (同一PCの場合) または アプリ実行PCのローカルIP |
| **Data Out IP Port** | `5300` (または設定したポート番号) |
| **Data Out Packet Format** | `Dash` または `SLED` 形式 |

---

## ⌨️ キーボード操作 & ショートカット (Controls)

| 操作 / キー | 機能 |
|---|---|
| **`F2`** または **`Ctrl + Shift + D`** | 90項目 デバッグインスペクター モーダルの表示 / 非表示 |
| **`Escape`** | モーダルを閉じる |
| **マウス左ドラッグ** | カメラ回転 (Free Orbit モード時) |
| **マウス右ドラッグ** | カメラパン移動 |
| **マウスホイール** | ズームイン / ズームアウト |

---

## 📁 プロジェクト構成 (Project Structure)

```text
fh6-trace/
├── agent/                        # プロジェクト仕様書・リファレンス
│   ├── PROJECT_SPEC.md           # 全体仕様書 (Phase 1〜3)
│   ├── SPEC_SUMMARY.md           # システムサマリー・座標系軸定義
│   ├── PLAYTEST_CHECKLIST.md     # 実機検証チェックリスト
│   └── Packet_spec.csv           # Forza UDP パケットバイナリオフセット定義
├── dist/                         # フロントエンド プロダクションビルド出力
├── dist-server/                  # バックエンド プロダクションコンパイル出力
├── logs/                         # ログ保存用ディレクトリ (.jsonl)
├── index.html                    # メイン HTML (HUD & デバッグUI オーバーレイ)
├── package.json
├── tsconfig.json
├── tsconfig.server.json          # バックエンドコンパイル用 TypeScript 設定
├── vite.config.ts
└── src/
    ├── shared/
    │   └── types.ts              # ForzaTelemetryPacket & 通信インターフェース定義
    ├── server/                   # Node.js バックエンド
    │   ├── index.ts              # メインエントリーポイント (UDP 5300 / WS 8080 / HTTP 3000)
    │   ├── parser.ts             # Forza Horizon 6 UDP パケットデコーダー (全90項目)
    │   ├── mock.ts               # 60Hz サーキット走行模擬データ生成器
    │   ├── recorder.ts           # JSONLines パケットキャプチャ保存モジュール
    │   └── player.ts             # タイムスタンプ同期再生エンジン
    └── client/                   # フロントエンド (Vite + Three.js)
        ├── main.ts               # フロントエンドメインループ & イベント疎通
        ├── scene.ts              # Three.js 3D シーン・カメラ・ OrbitControls
        ├── vehicle.ts            # 車両マーカー (三角/ボックス/スポーツカー) & 矢印ベクトル
        ├── positionTracker.ts    # 絶対座標トラッカー (AbsolutePositionTracker)
        ├── trajectory.ts         # リボン状 3D 軌跡メッシュ & 車速ヒートマップ
        ├── gridManager.ts        # 動的スナップグリッド & 標高ドロップライン
        ├── hud.ts                # Glassmorphic HUD パネル & ドライバ入力メーター
        ├── debugInspector.ts     # 90項目 デバッグインスペクター モーダル
        └── telemetry.ts          # WebSocket クライアント
```

---

## 📜 スクリプト一覧 (NPM Scripts)

- `npm run dev`: フロントエンド (Vite) とバックエンド (Node.js) を開発モードで並行起動 (`concurrently`)
- `npm run dev:client`: フロントエンド開発サーバーの起動 (`vite`)
- `npm run dev:server`: バックエンド開発サーバーの起動 (`tsx watch`)
- `npm run build`: 全体プロダクションビルド (クライアント `vite build` & サーバー `tsconfig.server.json`)
- `npm run build:client`: クライアントのみビルド (`vite build`)
- `npm run build:server`: バックエンドサーバーのみコンパイル (`tsc -p tsconfig.server.json`)
- `npm start`: 本番統合サーバーの起動 (`UDP: 5300`, `WS: 8080`, `HTTP: 3000`)
- `npm run preview`: Vite 公式プレビューサーバーの起動 (`vite preview`)
- `npm run typecheck`: 全体の型チェックを実行 (`tsc --noEmit`)

---

## 📄 ライセンス (License)

[MIT License](LICENSE)
