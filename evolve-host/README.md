# HG3ワードを「？」で進化させる（evolve-host）

HG3ワードの書く画面の右下に、名札（「HG3ワード v0.39.0 第N世代」）と「？」ボタンを出します。「？」から「こうなってほしい」と注文すると、Claude Code が HG3ワード自身（writer フォルダー）を書き換え、画面を読み直すと次の世代になります。

**使わない人は何もしなくてかまいません。** 進化ホストを登録しなければ、名札も「？」も表示されず、ふつうの HG3ワードとして動きます。

## 必要なもの

- Windows（いまは Windows のみ対応）
- Python 3
- [Claude Code](https://docs.claude.com/en/docs/claude-code/overview)（`claude` コマンドが使え、ログイン済みであること）
- [Git for Windows](https://git-scm.com/)

進化のたびに Claude Code を1回呼び出します。ご自分の Claude のプラン（またはAPI）の利用枠・料金を使います。

## はじめの準備（1回だけ）

1. いつものように HG3ワードを Chrome に読み込んでおきます。
2. `chrome://extensions` で、HG3ワードのカードに出ている **ID**（a〜p の32文字）をコピーします。
3. このフォルダーの **`setup.cmd`** をダブルクリックし、Chrome を選んで ID を貼り付けます。
   初回は writer フォルダーの今の状態が「第0世代」として記録されます（git を使います）。
4. `chrome://extensions` で HG3ワードの「再読み込み」を押し、書く画面を開きます。

右下に名札と「？」が出れば準備完了です。

## 使い方

- 「？」→ 注文を書く → Ctrl+Enter。下の黒い欄に Claude Code の作業のようすが流れます。
- 終わると画面を読み直して新しい世代になります（manifest.json や worker.js が変わったときは拡張機能ごと読み直します）。書きかけの原稿は保存してから注文してください。
- 「戻す」でひとつ前の世代へ。名札を押すと「系譜」（これまでの注文の一覧）が出ます。
- 画面でエラーが出ると「？」に橙の点がつきます。次の注文にエラーの内容を添えて直してもらえます。
- 「？」からできるのは、writer フォルダーの中のファイルを書き換える変更だけです。画像（PNG）は作れません。AI接続プログラム（writer/ai-host）は守られていて書き換えられません。

## 画面が壊れて「？」も押せなくなったら

- ツールバーの HG3ワードのアイコンを **右クリック →「HG3ワード：ひとつ前の世代に戻す」**。
- それも効かないときは、このフォルダーの **`undo.cmd`** をダブルクリックし、`chrome://extensions` で「再読み込み」を押します。

## しくみ

```
writer/              HG3ワード本体（Chrome 拡張機能）。進化させるときは git で世代管理される
  evolve.js            右下の名札と「？」（原本は master/。番人が毎回上書き）
  evolve-worker.js     右クリックの「戻す」と、読み直し後に書く画面を開き直す係
  CLAUDE.md            呼ばれた Claude Code への約束事（保存データの形を変えない、など）
  evolve-history.md    注文の履歴（自動追記）
evolve-host/         進化させる側。拡張機能の外にあるので Claude Code は触れない
  evolve_host.py       Chrome から Native Messaging（jp.ascii.writer_evolve）で呼ばれ、
                       writer/ で `claude -p` を動かし、終わったら git に1世代として記録する
  master/              番人が守る原本（evolve.js / evolve-worker.js / CLAUDE.md）
  setup.cmd, undo.cmd
```

- **番人**：進化のたびに、名札と「？」のファイル、`write.html` の先頭の読み込み、`worker.js` 1行目の `importScripts`、manifest の必要な権限とアイコン、`ai-host/` を点検し、いじられていたら元に戻します。Chrome が読み込めなくなる「_」で始まるファイルも片づけます。
- Claude Code に許しているのは writer フォルダーの中のファイルの読み書きだけです（コマンドの実行はさせません）。
- 失敗・中止したときは、書きかけを捨てて元の世代のままになります。
- 設定は `%LOCALAPPDATA%\HG3Word\EvolveHost\` にあります。拡張機能IDごとに進化させるフォルダーを覚えているので、別のフォルダーに置いた試し用の HG3ワードも、それぞれ setup.cmd で登録すれば一緒に使えます。
- 世代の記録（writer/.git と evolve-history.md）には注文の文面が残ります。HG3ワードを人に渡すときは、これらを含めないでください。
