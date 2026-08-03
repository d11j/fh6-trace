# Project: Forza Horizon Telemetry 3D Trajectory Visualizer

## 1. プロジェクト概要 (Executive Summary)
Forza Horizonシリーズ（UDP Data Out）から送信されるリアルタイム・テレメトリパケットを受信し、絶対座標（Position X, Y, Z）が含まれない仕様に対してオイラー角（姿勢角）および速度ベクトルの座標変換・数値積分（推測航法 / Dead Reckoning）を行うことで、Web UI（WebGL / Three.js）上の3D空間にリアルタイムで走行軌跡（サーキット形状）を描画するWebアプリケーションである。

開発プロセスは、3D座標系・軸変換の齟齬や数値積分のバグを早期に分離検知するため、**3段階のフェーズ分け（プロトタイピング）**を厳格に適用して実装を進めること。

---

## 2. 技術スタック (Tech Stack)

### バックエンド (Backend)
- **Runtime**: Node.js (v20+ / ESM) + TypeScript
- **UDP Socket**: `node:dgram` (標準モジュール)
- **Realtime Transport**: WebSocket (`ws` ライブラリ)

### フロントエンド (Frontend)
- **Build Tool**: Vite + TypeScript (Vanilla, または React)
- **3D Engine**: Three.js (`three`), `OrbitControls`, `Line2` (three/addons/lines/Line2.js)
- **Debug UI**: `lil-gui` (または HTML/CSS デバッグオーバーレイ)

---

## 3. 入力データ仕様 (Forza UDP Data Out)
- **送信方式**: UDP パケット（デフォルト 60Hz 同期）
- **主要取得パラメータ**:
  - `TimestampMS` (uint32): パケットタイムスタンプ (ms)
  - `VelocityX`, `VelocityY`, `VelocityZ` (float): 車体ローカル座標系での速度 (m/s)
  - `AccelerationX`, `AccelerationY`, `AccelerationZ` (float): 車体ローカル座標系での加速度 (m/s^2)
  - `Yaw`, `Pitch`, `Roll` (float): 車体姿勢角 (ラジアン)
  - `Speed` (float): 車両速度 (m/s)

---

## 4. 座標変換・数値積分ロジック仕様

### 1. 回転行列の構築と速度変換
車体ローカル速度 $\mathbf{v}_{\text{local}} = (v_x, v_y, v_z)^T$ およびオイラー角 $(\text{Yaw}, \text{Pitch}, \text{Roll})$ から回転行列 $\mathbf{R}$ を生成し、ワールド座標系速度 $\mathbf{v}_{\text{world}}$ を算出する。

$$\mathbf{v}_{\text{world}} = \mathbf{R} \cdot \mathbf{v}_{\text{local}}$$

※Three.jsの座標系（右手系: X-右, Y-上, Z-手前）とForzaの軸定義・回転方向の整合性を Phase 2 で必ず検証・補正すること。

### 2. 数値積分による位置更新
前回フレームからの経過時間 $\Delta t$（`TimestampMS` の差分）を用いてワールド空間上の相対位置 $\mathbf{p}_t$ を更新する。

$$\mathbf{p}_t = \mathbf{p}_{t-1} + \mathbf{v}_{\text{world}} \cdot \Delta t$$

### 3. 異常判定・例外処理
- **ファストトラベル（ワープ）検知**: 1フレームあたりの移動距離が閾値（例: $\Delta p > V_{\text{max}} \cdot \Delta t$）を超えた場合、既存軌跡のセグメントを切断し、新しいラインとして描画を開始する。
- **リワインド（Rewind）検知**: `TimestampMS_current < TimestampMS_previous` を検知した場合、時間が巻き戻った地点までの軌跡頂点（Vertex Buffer）を破棄・ロールバックする。
- **停車時処理**: 速度 $\approx 0$ の場合は頂点バッファへの重複追加をスキップする。

---

## 5. 段階的プロトタイピング計画 (Phased Implementation Plan)

AIエージェントは以下の各フェーズを順番に完遂し、動作確認を得てから次のフェーズへ進むこと。

### Phase 1: 3D描画・視点操作基盤の構築 (静的描画)
* **目的**: リアルタイム通信を行わず、Three.js の描画・カメラ制御環境を確立する。
* **タスク**:
  1. Vite + Three.js のフロントエンド環境を構築。
  2. 3D空間に原点ガイド (`AxesHelper`, `GridHelper`) と、車両を示す輝点（メッシュ/ポイント）を配置。
  3. `OrbitControls` を組み込み、マウスによる回転・ズーム・パンが滑らかに動作することを確認。

### Phase 2: UDP通信連携と姿勢・ベクトルの可視化 (位置非移動)
* **目的**: 通信疎通とバイナリパケット解析、および車体ローカル→ワールドへの軸変換（回転）の正当性を検証する。
* **タスク**:
  1. Node.js 上で UDP ソケットを開設し、Forzaパケットのバイナリパース（Buffer読み出し）を実装。
  2. WebSocket 経由でフロントエンドへパケットデータを転送。
  3. **位置は移動させず**、輝点に `Yaw, Pitch, Roll` の回転を適用。
  4. 輝点から伸ばすベクトル矢印 (`ArrowHelper`) を配置し、加速・旋回時にローカル加速度/速度ベクトルがワールド空間上で正しい方向を向くか目視確認（軸合わせ）。
  5. 画面上に生値/計算値のデバッグHUDを実装。

### Phase 3: 座標積分・軌跡描画と追従カメラ
* **目的**: 速度積分の適用、動的ライン描画、およびカメラ追従機能を統合する。
* **タスク**:
  1. ワールド速度の積分による座標更新ロジックを実装。
  2. 輝点の移動履歴を Three.js の `Line2` バッファに追加し、移動軌跡を描画。
  3. 車速（`Speed`）に応じて軌跡の頂点カラー（ヒートマップ）を変化させる処理の追加。
  4. **カメラ追従モード**の実装（`OrbitControls.target` を輝点座標に同期更新）。
  5. ワープ/リワインド判定ロジックの実装と軌跡リセット/ロールバック処理のテスト。

---

## 6. デバッグUI (HUD) 仕様

フロントエンド画面上に以下のパラメータを常時オーバーレイ表示すること。

| 表示グループ | 項目 | 説明 |
|---|---|---|
| **Network** | Packet Rate (Hz), $\Delta t$ (ms) | 通信の安定性とフレーム落下の監視 |
| **Telemetry (生値)** | `Speed` (km/h), `Yaw/Pitch/Roll` (rad), `AccX/Y/Z` | ゲームから届いている値の正常性確認 |
| **Calculated (計算値)**| World Vel $(V_x, V_y, V_z)$, Pos $(X, Y, Z)$, Total Distance (m) | 積分結果および回転変換の検証用 |
| **State** | Status (Normal / Rewind / Warp) | 例外検知フラグの推移確認 |

---

## 7. リポジトリ構成案 (Project Structure)

```text
forza-telemetry-3d/
├── PROJECT_SPEC.md              # 本ドキュメント
├── package.json
├── tsconfig.json
└── src/
    ├── server/                  # Node.js バックエンド
    └── client/                  # フロントエンド (Vite + Three.js)

``` 
## 8. テレメトリログの保存・リプレイ機能仕様 (Recorder & Replay)

実機ゲームを常時起動することなく、オフライン環境でのデバッグおよび複雑な走行パターン（クラッシュ、ワープ、リワインド）の再試行を可能にするため、ログの保存と再生物理シミュレーション機能を実装する。

### 1. ログ保存 (Recorder)
- **フォーマット**: JSONLines (`.jsonl`) または バイナリ (`.bin`)
- **保存データ**: UDPから受信した生のバイナリパケット、またはパース済みの各フレームデータ（`TimestampMS`, `Velocity`, `Yaw/Pitch/Roll` 等）
- **動作**: バックエンド（Node.js）のCLIコマンドまたはWeb UI上のボタン操作により、任意のタイミングでキャプチャの開始/停止を行いファイル出力する。

### 2. リプレイ機能 (Replay Engine)
- **タイムスタンプ同期再生**: ログ内の `TimestampMS` の差分時間をリアルタイムで計算し、60Hz等のオリジナル周期を正確に再現してパケットをパブリッシュする（倍速再生・一時停止・指定フレームへのシーク機能も考慮）。
- **仮想UDP / WebSocketソース**: バックエンドは「実機UDP受信モード」と「ログファイル再生モード」をシームレスに切り替え可能とする。

---

## 9. 段階的プロトタイピング計画への追加要素

### Phase 2 (通信連携) 完了時への追加タスク
- [ ] バックエンドにログ保存モジュール (`recorder.ts`) を実装。
- [ ] 代表的な走行パターン（直進、定常円旋回、ファストトラベル、リワインド、クラッシュ/横転）の短いサンプルログ（`.jsonl`）を取得・保存する。
- [ ] バックエンドにリプレイモジュール (`player.ts`) を実装し、実機ゲーム非起動時でも保存したログを用いてフロントエンドへデータ配信できる環境を整備する。

