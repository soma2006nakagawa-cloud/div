# しばコレ全データ JSON → MariaDB

## 使い方

1. GitHub Pagesで json-to-mariadb.html を開きます。
2. 「現在の app-data.json を読み込む」を押します。
3. 件数を確認して「MariaDB用SQLをダウンロード」を押します。
4. ダウンロードしたSQLを、phpMyAdminまたはMariaDBクライアントから実行します。

JSONファイルを直接選ぶこともできます。変換はブラウザ内で行い、WebページからMariaDBへ直接接続しません。

## app-data.jsonに分離した固定データ

- スポットの名称、別名、緯度、経度、半径、カテゴリ、写真、3Dモデル、説明
- 地図表示、図鑑対象、激レア、AR表示の設定
- スポットクイズの設定と全問題
- おすすめ判定のカテゴリ、同行者、時間、得点、アクセス、説明
- 避難所
- 称号、実績、ミッション
- オンラインクイズ
- 旧観光ARデータと注意事項
- AR表示テストの地点とモデル
- 開発用テストクイズ

固定データではないログイン情報、ユーザー進捗、Firebase上のお知らせ・口コミ・投稿は含みません。

## 生成される主なテーブル

| テーブル | 内容 |
| --- | --- |
| spots | スポット、地図、図鑑、AR基本情報 |
| spot_quiz_configs | スポットクイズの位置、半径、得点、解放条件 |
| quizzes | スポットクイズ問題 |
| spot_recommendations | おすすめ判定 |
| shelters | 避難所 |
| title_levels | 称号 |
| achievements | 実績 |
| missions | ミッション |
| online_quiz_questions | オンラインクイズ |
| tourism_ar_spots | 旧観光ARスポット |
| tourism_ar_settings | 旧観光AR注意事項 |
| ar_test_areas | ARテスト地点 |
| ar_test_models | ARテストモデル |
| test_quiz_configs | 開発用テストクイズ設定 |
| test_quiz_questions | 開発用テストクイズ問題 |
| app_data_meta | JSONのバージョン情報 |

## 更新の扱い

- 同じキーの行は更新します。
- JSONにない既存スポット、避難所、ユーザー、進捗は一括削除しません。
- JSONに含まれる各スポットのクイズ問題とおすすめデータだけは、そのスポット分を入れ替えて内容を一致させます。
- SQLはSTART TRANSACTIONとCOMMITの間で実行します。

## 避難所IDについて

元データには、異なる避難所で同じ番号になっている箇所が3組あります。全51件を失わないよう、idには重複しない文字列を使い、元の番号はsourceIdとして保存しています。
