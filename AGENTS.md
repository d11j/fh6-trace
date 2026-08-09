# AGENTS.md - AI Agent Development & System Guide

本ドキュメントは、**Forza Horizon Telemetry 3D Trajectory Visualizer (`fh6-trace`)** プロジェクトで作業する AI エージェント（および開発者）向けの開発ガイド・設計規約・システム仕様リファレンスです。外部依存の非公開資料なしに本ドキュメント単体で実装・保守・デバッグ・検証を完遂できるよう、プロジェクトの全仕様および検証手順が集約されています。

---

## 1. プロジェクト概要 (Executive Summary)

Forza Horizon 6 (および Forza シリーズ) の UDP テレメトリ（Data Out 形式、324 byte バイナリパケット）をリアルタイムに受信・保存・解析・再生し、Three.js を用いて 3D 空間上に走行軌跡（Ribbon Mesh）および車両マーカーを可視化する Web アプリケーションです。

初期設計で検討された推測航法・数値積分（Dead Reckoning）は廃止され、絶対座標の取得成功に伴い、累積誤差ゼロの絶対座標原点スナップ方式（`AbsolutePositionTracker`）を採用しています。

### 全体アーキテクチャ

```text
[Forza Horizon 6 / Game (Xbox/PC)] -- UDP 5300 (Binary Packet: 324B) --> [Node.js Backend]
                                                                              │
    ┌─────────────────────────────────────────────────────────────────────────┴───────────────────────────────┐
    │ Node.js Server (src/server/index.ts)                                                                    │
    │ ├── dgram UDP Listener (port 5300) -> Binary Parser (parser.ts: 90+ fields)                             │
    │ ├── Mock Generator (mock.ts) -> 60Hz Synthetic Circuit Telemetry                                        │
    │ ├── JSONLines Recorder (recorder.ts) -> logs/telemetry_*.jsonl                                          │
    │ ├── Replay Engine (player.ts) -> Timestamp Synchronized Replay                                         │
    │ └── WebSocket Server (ws://localhost:8080)                                                              │
    └─────────────────────────────────────────────────────────────────────────┬───────────────────────────────┘
                                                                              │ WS (JSON Payload)
                                                                              ▼
                                                           [Vite + Three.js Frontend (Browser)]
                                                            ├── Telemetry Client (telemetry.ts)
                                                            ├── 3D Scene Base & OrbitControls (scene.ts)
                                                            ├── Absolute Position Tracker (positionTracker.ts)
                                                            ├── Ribbon Mesh Trajectory Renderer (trajectory.ts)
                                                            ├── Dynamic Snapped Grid Manager (gridManager.ts)
                                                            ├── Swappable Vehicle Marker & Vectors (vehicle.ts)
                                                            ├── Glassmorphic HUD & Input Gauges (hud.ts)
                                                            └── 90-Field Debug Inspector Modal (debugInspector.ts)
```

---

## 2. 開発コマンド (Development Commands)

開発・検証時には以下の npm スクリプトを使用してください：

| コマンド | 説明 |
|---|---|
| `npm run dev` | クライアント (Vite) と サーバー (`tsx watch`) を並行起動 |
| `npm run dev:client` | クライアント開発サーバーのみ起動 (Vite) |
| `npm run dev:server` | サーバーのみ起動 (Node.js UDP/WS Server, `tsx watch`) |
| `npm run typecheck` | TypeScript の型チェックを実行 (`tsc --noEmit`) |
| `npm run build` | クライアントおよびサーバーのプロダクションビルド |
| `npm run preview` | ビルド済みクライアントのプレビュー |

> [!IMPORTANT]
> コード変更を行った後は、必ず `npm run typecheck` を実行して型エラーが発生していないことを確認してください。

---

## 3. ディレクトリ構成とモジュール役割

```text
fh6-trace/
├── src/
│   ├── client/                 # ブラウザ側 Three.js 描画・UI コンポーネント
│   │   ├── main.ts             # クライアントエントリーポイント・メインループ
│   │   ├── scene.ts            # Three.js シーン, Camera, OrbitControls, レンダリング
│   │   ├── positionTracker.ts  # ワールド絶対座標同期・原点オフセット・ワープ/リワインド判定
│   │   ├── trajectory.ts       # 走行軌跡リボンメッシュ生成・車速 HSL カラーマッピング
│   │   ├── vehicle.ts          # 車両マーカー (Cone/Box/Car Mesh) & 速度/加速度ベクトル表示
│   │   ├── gridManager.ts      # 動的スナップグリッド, 高度ドロップライン, 標高目盛り
│   │   ├── hud.ts              # ドライバ入力・テレメトリ HUD 表示・コントロール操作
│   │   ├── debugInspector.ts   # 全90項目テレメトリインスペクターモーダル
│   │   └── telemetry.ts        # WebSocket クライアント受信モジュール
│   ├── server/                 # Node.js サーバー (UDP/WS/Recorder/Player)
│   │   ├── index.ts            # サーバーエントリーポイント (HTTP, WS, UDP ルーティング)
│   │   ├── parser.ts           # Forza UDP バイナリデコーダー (324 bytes)
│   │   ├── mock.ts             # 模擬サーキット走行データ生成器 (60Hz)
│   │   ├── recorder.ts         # `.jsonl` フォーマットのログ保存
│   │   └── player.ts           # `.jsonl` ログ再生エンジン
│   ├── shared/                 # サーバー・クライアント共通定義
│   │   └── types.ts            # ForzaTelemetryPacket, ServerStatus などの型定義
│   └── style.css               # グラスモフィズム HUD & デバッグ UI 用スタイリング
├── logs/                       # テレメトリ記録用 `.jsonl` ファイル出力先
├── index.html                  # メイン HTML (HUD オーバーレイ定義)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. 入力データ & 通信仕様 (Forza UDP Data Out)

Forza Horizon の UDP テレメトリ（60Hz、324 bytes バイナリ）を [src/server/parser.ts](src/server/parser.ts) でデコードし、[src/shared/types.ts](src/shared/types.ts) に定義された `ForzaTelemetryPacket` インターフェースへ変換します。

### 主要デコード項目 (全90項目以上)

1. **基本 & フラグ**:
   - `isRaceOn` (s32): レース中/メニュー状態フラグ (1 = レース中, 0 = メニュー/ポーズ中)
   - `timestampMS` (u32): パケットタイムスタンプ (ms)
2. **位置・運動情報 (Motion)**:
   - `positionX`, `positionY`, `positionZ` (float): ワールド絶対座標 (m)
   - `velocityX`, `velocityY`, `velocityZ` (float): 車体ローカル速度 (m/s)
   - `accelerationX`, `accelerationY`, `accelerationZ` (float): 車体ローカル加速度 ($m/s^2$, 重力未修正)
   - `angularVelocityX`, `angularVelocityY`, `angularVelocityZ` (float): 車体ローカル角速度 (rad/s)
   - `yaw`, `pitch`, `roll` (float): 車体姿勢角 (rad)
   - `speed` (float): 車速 (m/s)
3. **エンジン & 駆動系 (Engine/Drivetrain)**:
   - `engineMaxRpm`, `engineIdleRpm`, `currentEngineRpm` (float): エンジン回転数 (rpm)
   - `power` (float): 出力 (W), `torque` (float): トルク (Nm), `boost` (float): 過給圧 (PSI)
   - `fuel` (float): 燃料残量 (0.0〜1.0), `numCylinders` (s32): シリンダー数
   - `carOrdinal` (s32): 車種ID, `carClass` (s32): クラス (0=D 〜 7=X), `carPerformanceIndex` (s32): PI (100〜999), `drivetrainType` (s32): 駆動方式 (0=FWD, 1=RWD, 2=AWD)
4. **タイヤ & サスペンション (Wheels)**:
   - 各輪 (FL, FR, RL, RR): 正規化ストローク / 実際のストローク (m), スリップ率 (Ratio), スリップ角 (Angle), 結合スリップ (Combined), ホイール回転速度 (rad/s), タイヤ温度 (℃), 縁石 (`rumbleStrip`) / 水たまり (`puddle`) 接触フラグ
5. **ドライバ入力 (Inputs)**:
   - `accel`, `brake`, `clutch`, `handBrake` (u8): 各操作値 (0〜255)
   - `gear` (u8): ギア (0=R, 1〜10=前進, 11=ニュートラル/シフト中)
   - `steer` (s8): ステアリング入力 (-127=左全切り, 0=センター, +127=右全切り)
6. **レースタイム & 順位 (Race)**:
   - `distanceTraveled` (float): 走行距離 (m), `currentRaceTime` (float): レース経過時間 (s)
   - `lapNumber` (u16), `racePosition` (u8), `currentLap`, `lastLap`, `bestLap` (float): ラップタイム (s)

---

## 5. 座標系・物理計算規約 (Coordinate & Axis Conventions)

Forza UDP テレメトリと Three.js 右手系 3D 空間における変換規約です。**絶対変更しないでください。**

### 1) ワールド絶対座標マッピング (Absolute Position)

Forza ワールド座標系から Three.js 右手系 3D 空間（$X$-右, $Y$-上, $Z$-手前）へのマッピング：

$$\mathbf{p}_{\text{raw}} = (\text{positionX}, \text{positionY}, -\text{positionZ})^T$$

```typescript
// Forza ワールド +Z (北) を Three.js 右手系 -Z (北) へマッピング
const rawPos = new THREE.Vector3(packet.positionX, packet.positionY, -packet.positionZ);

// 初回フレーム位置を原点 origin として固定し、相対座標を算出
this.position.copy(rawPos).sub(this.origin);
```

- **セッション原点スナップ**: 初回受信パケット座標 $\mathbf{p}_{\text{origin}}$ を固定基準とし、相対座標 $\mathbf{p}_{\text{scene}} = \mathbf{p}_{\text{raw}} - \mathbf{p}_{\text{origin}}$ を適用（累積誤差ゼロ）。
- **Warp / Rewind / 停車時重複判定閾値**:
  - フレーム間移動距離 $\Delta d > 520\text{m}$ : ワープ (`Warp`) 判定（軌跡全消去 `trajectory.clear()`, 原点再アンカー `origin = rawPos`, グリッド位置スナップ）
  - 一時停止復帰時 $\Delta d > 5\text{m}$ または 通常走行時 $\Delta d > 15\text{m}$ : リワインド (`Rewind`) 判定（新規ラインセグメントとして切断分離）
  - 頂点間距離 $\Delta d < 0.05\text{m}$ (5cm) : 完全停車とみなし軌跡頂点の重複追加をスキップ

### 2) 姿勢角 (Rotation Euler)

Three.js `Euler` 設定 (回転順序: `'YXZ'`) を使用します：

```typescript
// VehicleMarker.setRotation(yaw, pitch, roll)
this.group.rotation.set(-pitch, -yaw, roll, 'YXZ');
```

- **Pitch**: 符号反転 (`-pitch`)（登坂 `pitch > 0` でノーズを上に向かせるため）。
- **Yaw**: 符号反転 (`-yaw`)（Forza 北=0・時計回りを Three.js $Y$ 軸回転と整合させるため）。
- **Roll**: そのまま適用 (`roll`)。

### 3) 車体ローカルベクトル (Local Vectors)

```typescript
// Three.js 前進方向は -Z。Forza ローカル前進速度/加速度 +Z を -Z へマッピング
const velVec = new THREE.Vector3(vx, vy, -vz);
const accelVec = new THREE.Vector3(ax, ay, -az);
```

- **重力引去り不要**: Forza の `accelerationY` は平坦地静止時に $0.0\text{ m/s}^2$ の純運動加速度を出力するため重力修正 ($-9.81$) は不要。

### 4) 3D リボン軌跡メッシュ & 車速 HSL カラーマッピング

車体姿勢オイラー角からローカル右方向ベクトル $\mathbf{r}_{\text{local}}$ を算出し、車幅 $W = 1.8\text{m}$ の左右頂点を生成して `BufferGeometry` メッシュを動的構成します。

車速 $V$ (km/h) に応じて HSL カラーグラデーションを各頂点に付与します：
- **$0 \sim 50\text{ km/h}$**: シアン / ブルー (Hue: 220° $\rightarrow$ 180°)
- **$50 \sim 150\text{ km/h}$**: グリーン / イエロー (Hue: 126° $\rightarrow$ 60°)
- **$150 \sim 300+\text{ km/h}$**: オレンジ / レッド (Hue: 32° $\rightarrow$ 0°)

---

## 6. UI & デバッグ機能仕様 (HUD & Debug Inspector)

### 1) グラスモルフィック HUD パネル ([src/client/hud.ts](src/client/hud.ts))
- **ネットワーク状態**: CONNECTED / DISCONNECTED, Packet Rate (Hz), $\Delta t$ (ms), モード (REALTIME / MOCK / REPLAY)
- **トラッキングステータス表示**: NORMAL / WARP / REWIND / PAUSED Badge（`!isRaceOn` 時は PAUSED、WARP / REWIND 検出時は視認性確保のため 0.5 秒間表示を保持）
- **ドライバ入力ゲージ**: アクセル, ブレーキ, ステアリング (-90°〜+90°), ギア (R/1〜10/N), クラッチ, ハンドブレーキ
- **操作パネル**: モード切替, 録音 (Start/Stop Rec), 保持件数上限設定 (1,000〜10,000 / Unlimited), カメラモード (Free Orbit / Follow Target / Third-Person Chase), 車両マーカー切替 (Triangle / Simple Box / Sports Car)

### 2) 90項目 デバッグインスペクター モーダル ([src/client/debugInspector.ts](src/client/debugInspector.ts))
- **起動**: ヘッダーの `Inspector` ボタン、またはキーボードショートカット `F2` / `Ctrl+Shift+D`
- **機能**: カテゴリ別タブ (General, Engine, Motion, Wheels, Race, Inputs), リアルタイム文字列検索フィルタ, パケットストリーム一時停止 (`Pause Live`), パケットの JSON コピーツール

---

## 7. 実機テストプレイ動作確認チェックリスト (Playtest Checklist)

開発時や大幅なリファクタリング時に人間および AI エージェントが検証すべき項目です：

- [ ] **事前接続・環境設定**
  - UDP ポート 5300 受信疎通および WebSocket CONNECTED 確認
  - Packet Rate が安定して 60Hz 前後を表示していること
- [ ] **姿勢角 (オイラー角) の整合性**
  - ステアリング左/右操作時に 3D マーカーおよび Cyan 速度矢印が正確に回転すること
  - ノーズダイブ (制動) / リア沈み込み (加速) 時に Pitch 傾斜が車体挙動と一致すること
- [ ] **ローカル速度 / 加速度ベクトル**
  - ドリフト・スリップ時に車体ノーズ方向と Cyan 速度矢印に角差が生じ、正しく進行方向を指すこと
  - バック走行時に Cyan 速度矢印が車体後方を向くこと
- [ ] **絶対座標トラッキング & 軌跡**
  - ストレート走行時に直線軌跡となり、サーキット 1 周時にスタート位置へ誤差ゼロで完全にループすること
  - 勾配・高架橋走行時に Y 軸に立体的な高低差が描画されること
  - ファストトラベル (Warp) 時に巨大な横断線が発生せず、セグメント切断再開されること

---

## 8. コーディング規約 & 設計ガイドライン

1. **TypeScript の厳格運用**
   - `any` 型の使用を原則禁止し、[src/shared/types.ts](src/shared/types.ts) に定義された型を拡張・利用してください。
   - ES Modules (`"type": "module"`) 設定に準拠し、インポートパスを正しく指定してください。

2. **モジュール設計 & カプセル化**
   - Three.js シーン関連処理は `src/client/` 配下の目的別クラス（`SceneManager`, `TrajectoryRenderer`, `VehicleMarker`, `PositionTracker`, `GridManager` 等）に隠蔽し、`main.ts` にロジックを直接肥大化させないでください。

3. **物理単位・注記の徹底**
   - 変数名やコメントに物理単位（`m/s`, `km/h`, `rad`, `deg`, `Hz`, `ms`）を明記してください。
   - 座標軸（Forza / Three.js 右手系）変換を行う際は、変換理由コメントを残してください。

4. **UI & デザイン**
   - UI スタイルは [src/style.css](src/style.css) のグラスモフィズム（`backdrop-filter: blur`, 半透明ダークモーダル）テーマを維持してください。

---

## 9. AIエージェントへの作業指示・注意事項

1. **ドキュメントの自己完結性とナレッジ蓄積 (Single Source of Truth)**
   - `agent/` ディレクトリはローカル作業メモ専用の非公開領域 (`.gitignore` 対象) です。
   - 開発・デバッグ・リファクタリングで得られた知見、仕様変更、ハマりポイント、新しい技術的ナレッジは**すべて本 `AGENTS.md` に直接蓄積・追記**してください。

2. **変更検証フロー**
   - コード修正後は、必ず `npm run typecheck` を実行してコンパイルエラー・型不整合がないか確認してください。
   - サーバー・クライアント動作に影響する変更の場合は `npm run build` でビルドが正常に通ることを確認してください。

3. **ドキュメント更新の同期**
   - テレメトリパケット定義 (`ForzaTelemetryPacket`) の追加、新規コンポーネント作成、動作検証パターンの発見時には、本 `AGENTS.md` も併せて最新状態に同期・アップデートしてください。
