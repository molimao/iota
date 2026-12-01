import { localized as l } from "@/lib/product-discovery";
import type { Article } from "./articles";

const published = "2026-11-24";

const monitorFeatureGuideDrafts = [
  {
    slug: "quantus-qtc-pool-monitor",
    project: "quantus",
    published,
    topic: l([
      "矿池与 Worker",
      "礦池與 Worker",
      "Pools and workers",
      "채굴 풀과 워커",
      "プールとワーカー",
    ]),
    title: l([
      "Quantus QTC 矿池怎么查？2Miners 与 Kryptex 使用指南",
      "Quantus QTC 礦池怎麼查？2Miners 與 Kryptex 使用指南",
      "How to check Quantus QTC on 2Miners and Kryptex",
      "2Miners와 Kryptex에서 Quantus QTC 채굴 기록 확인하기",
      "2MinersとKryptexでQuantus QTCの採掘記録を確認する",
    ]),
    description: l([
      "用 Quantus 主网公开地址查 2Miners 或 Kryptex 的 Worker、余额与付款，核对时间窗口并按矿池保存。",
      "用 Quantus 主網公開地址查 2Miners 或 Kryptex 的 Worker、餘額與付款，核對時間窗口並按礦池儲存。",
      "Look up Quantus workers, balances and payouts by mainnet address. Compare pool time windows and save each account by pool.",
      "Quantus 메인넷 주소로 워커, 잔액과 지급 내역을 조회합니다. 집계 기간을 확인하고 풀별로 주소를 저장하세요.",
      "Quantusメインネットのアドレスでワーカー、残高、支払いを確認します。集計期間を比べてプールごとに保存できます。",
    ]),
    questions: l([
      [
        {
          question: "2Miners 和 Kryptex 的收益为什么不同？",
          answer:
            "两边统计的时间窗口不同。2Miners 显示最近 24 小时，Kryptex 的当日数据按 UTC 计算，先对齐时间范围再比较。",
        },
        {
          question: "矿池余额是不是已经到钱包？",
          answer: "不是。余额是矿池账上尚未支付的金额，真正到账要看最近付款记录和主网交易。",
        },
      ],
      [
        {
          question: "2Miners 和 Kryptex 的收益為什麼不同？",
          answer:
            "兩邊統計的時間範圍不同。2Miners 顯示最近 24 小時，Kryptex 的當日資料按 UTC 計算，先對齊時間再比較。",
        },
        {
          question: "礦池餘額是不是已經到錢包？",
          answer: "不是。餘額是礦池尚未支付的數量，實際到帳要看最近付款紀錄和主網交易。",
        },
      ],
      [
        {
          question: "Why do 2Miners and Kryptex show different rewards?",
          answer:
            "They use different time windows. 2Miners shows the latest 24 hours, while Kryptex counts the current UTC day. Align the period before comparing them.",
        },
        {
          question: "Does the pool balance mean the coins are already in my wallet?",
          answer:
            "No. A pool balance is still unpaid at the pool. Check recent payouts and the mainnet transaction to confirm receipt.",
        },
      ],
      [
        {
          question: "2Miners와 Kryptex의 보상이 다른 이유는 무엇인가요?",
          answer:
            "집계 기간이 다릅니다. 2Miners는 최근 24시간을, Kryptex는 UTC 기준 오늘을 표시하므로 기간을 맞춘 뒤 비교해야 합니다.",
        },
        {
          question: "풀 잔액은 이미 지갑에 들어온 금액인가요?",
          answer:
            "아닙니다. 풀에 아직 지급되지 않은 금액이므로 최근 지급 내역과 메인넷 거래로 실제 수령 여부를 확인해야 합니다.",
        },
      ],
      [
        {
          question: "2MinersとKryptexで報酬が違うのはなぜですか？",
          answer:
            "集計期間が異なります。2Minersは直近24時間、KryptexはUTCの当日分を表示するため、期間を揃えてから比べます。",
        },
        {
          question: "プール残高はもうウォレットに入っていますか？",
          answer:
            "いいえ。プールがまだ支払っていない残高です。最近の支払いとメインネットの取引で着金を確認します。",
        },
      ],
    ]),
    sources: [
      { name: "2Miners Quantus Pool FAQ", url: "https://qtc.2miners.com/faq" },
      { name: "Kryptex Quantus Pool", url: "https://pool.kryptex.com/qtc" },
      { name: "Kryptex Pool API", url: "https://pool.kryptex.com/zh-cn/api" },
      { name: "Quantus Explorer", url: "https://explorer.quantus.com/" },
    ],
    related: ["quantus-wormhole-rewards", "quantus-mainnet-mining-mac"],
    body: l([
      [
        "## 先找对矿池",
        "打开 [Quantus 监控](/projects/quantus)，按挖矿软件里的矿池选择 [2Miners](/projects/quantus?pool=2miners) 或 [Kryptex](/projects/quantus?pool=kryptex)。填 Quantus 主网公开收款地址，Worker 名称单独在查询结果里核对。也可以切到「链上记录」查看主网地址的区块奖励。",
        "## 为什么两个矿池的收益对不上？",
        "2Miners 的收益覆盖最近 24 小时，Kryptex 的当日收益按 UTC 计算。比较时先看时间范围。余额是矿池账上待支付的金额。要核对矿池已发出的款，打开「最近支付」看时间和金额，再到原矿池或区块浏览器确认。",
        "## 一个钱包下有多台设备",
        "登录后，可在对应矿池保存地址，再把各 Worker 关联到已配对的设备。算力和状态按 Worker 显示，奖励和余额按矿池钱包统计。同一个钱包在 2Miners 与 Kryptex 的账目分别保存。",
      ],
      [
        "## 先選對礦池",
        "開啟 [Quantus 監控](/projects/quantus)，依挖礦軟體的設定選 [2Miners](/projects/quantus?pool=2miners) 或 [Kryptex](/projects/quantus?pool=kryptex)。填 Quantus 主網公開收款地址，再在結果中核對 Worker 名稱。也可切換「鏈上紀錄」查看區塊獎勵。",
        "## 為什麼兩個礦池的收益不同？",
        "2Miners 顯示最近 24 小時收益，Kryptex 的當日收益以 UTC 計算。比較前先看期間。餘額是礦池帳上待支付的金額。要核對已發出的款，打開「最近付款」看時間與金額，再回原礦池或區塊瀏覽器確認。",
        "## 一個錢包有多台裝置",
        "登入後可在對應礦池儲存地址，再將各 Worker 關聯到已配對的裝置。算力與狀態依 Worker 顯示，獎勵與餘額依礦池錢包統計。同一錢包在兩個礦池的紀錄分開儲存。",
      ],
      [
        "## Start with the pool in your miner",
        "Open the [Quantus monitor](/projects/quantus) and choose [2Miners](/projects/quantus?pool=2miners) or [Kryptex](/projects/quantus?pool=kryptex). Enter the public Quantus mainnet payout address and check the worker names in the results. The On-chain tab shows indexed block rewards for a mainnet address.",
        "## Compare like time windows",
        "2Miners reports rewards for the last 24 hours. Kryptex reports rewards for the current UTC day. The balance is what the pool still owes that wallet. To verify a payout, open Recent payouts and match its time and amount with the pool or block explorer.",
        "## Track several rigs on one wallet",
        "Sign in and save the address under the chosen pool. Link each worker to its paired device to find that rig from My devices. Hashrate and status belong to the worker. Rewards and balances belong to the wallet at that pool.",
      ],
      [
        "## 채굴기에 설정된 풀을 선택하세요",
        "[Quantus 모니터](/projects/quantus)에서 [2Miners](/projects/quantus?pool=2miners) 또는 [Kryptex](/projects/quantus?pool=kryptex)를 선택한 뒤 메인넷 공개 지급 주소를 입력하세요. 결과에서 워커 이름을 확인하세요. 온체인 기록에서는 주소의 블록 보상을 볼 수 있습니다.",
        "## 집계 기간부터 비교하세요",
        "2Miners는 최근 24시간 보상을, Kryptex는 UTC 기준 오늘의 보상을 표시합니다. 잔액은 아직 지급되지 않은 금액입니다. 이미 보낸 지급을 확인하려면 최근 지급의 날짜와 금액을 원본 풀 또는 블록 탐색기와 대조하세요.",
        "## 한 지갑의 여러 기기 관리하기",
        "로그인 후 풀별로 주소를 저장하고 각각의 워커를 연결된 기기에 매칭하세요. 해시레이트와 상태는 워커별이며 보상과 잔액은 풀의 지갑 단위입니다.",
      ],
      [
        "## マイナーの接続先を選ぶ",
        "[Quantusモニター](/projects/quantus)で[2Miners](/projects/quantus?pool=2miners)か[Kryptex](/projects/quantus?pool=kryptex)を選び、メインネットの公開受取アドレスを入力します。結果でワーカー名を確認します。オンチェーンのタブではアドレスのブロック報酬を確認できます。",
        "## 集計期間を合わせる",
        "2Minersは直近24時間、KryptexはUTCの当日分の報酬です。残高はプールの未払い分です。支払いを確認するには「最近の支払い」に表示された時刻と金額を、元のプールやエクスプローラーと照合します。",
        "## 一つのウォレットで複数台を追跡する",
        "ログイン後にプールごとにアドレスを保存し、各ワーカーをペアリング済み端末に紐づけます。算力と状態はワーカー単位、報酬と残高はプール内のウォレット単位です。",
      ],
    ]),
  },
  {
    slug: "pearl-nock-luckypool-rewards",
    project: "prl",
    published,
    topic: l([
      "双挖收益",
      "雙挖收益",
      "Merge-mining rewards",
      "병합 채굴 보상",
      "マージマイニング報酬",
    ]),
    title: l([
      "LuckyPool Pearl + NOCK 双挖收益怎么查",
      "LuckyPool Pearl + NOCK 雙挖收益怎麼查",
      "How to check Pearl and NOCK merge-mining rewards on LuckyPool",
      "LuckyPool에서 Pearl과 NOCK 병합 채굴 보상 확인하기",
      "LuckyPoolでPearlとNOCKのマージマイニング報酬を確認する",
    ]),
    description: l([
      "在 Pearl 项目页查 LuckyPool 的 PRL 与 NOCK。找到对应的原生地址，分别核对最近 24 小时、余额和已支付金额。",
      "在 Pearl 專案頁查 LuckyPool 的 PRL 與 NOCK。找到對應的原生地址，分別核對最近 24 小時、餘額和已付款。",
      "Use the native addresses for LuckyPool’s two ledgers. Verify the last 24 hours, unpaid balances and payments for each coin.",
      "LuckyPool의 두 기본 주소로 PRL과 NOCK의 최근 24시간 보상, 잔액과 지급을 각각 확인하세요.",
      "LuckyPoolの二つのネイティブアドレスで、PRLとNOCKの直近24時間報酬、残高、支払いを照合します。",
    ]),
    questions: l([
      [
        {
          question: "为什么 PRL 有数据，NOCK 查不到？",
          answer:
            "先确认矿工连接的是 LuckyPool、软件确实支持 Nockchain 双挖，并核对配置中的 NOCK 原生地址。PRL 有记录不代表 NOCK 也已正确提交。",
        },
        {
          question: "PRL 和 NOCK 的数量能直接相加吗？",
          answer: "不能。两种币的单价和单位不同，应分别查看数量、余额和已支付金额。",
        },
      ],
      [
        {
          question: "為什麼有 PRL 資料，卻查不到 NOCK？",
          answer:
            "先確認礦工連接 LuckyPool、軟體支援 Nockchain 雙挖，並核對設定中的 NOCK 原生地址。有 PRL 紀錄不代表 NOCK 也已正確提交。",
        },
        {
          question: "PRL 和 NOCK 的數量能直接相加嗎？",
          answer: "不能。兩種幣的單位和價格不同，應分別查看數量、餘額和已付款。",
        },
      ],
      [
        {
          question: "Why does PRL appear while NOCK is missing?",
          answer:
            "Check that the miner is connected to LuckyPool, supports Nockchain merge mining and uses the correct native NOCK address. PRL records do not prove NOCK was submitted.",
        },
        {
          question: "Can I add PRL and NOCK together?",
          answer:
            "No. They are different currencies with different units and prices. Review each coin’s amount, balance and payouts separately.",
        },
      ],
      [
        {
          question: "PRL은 보이는데 NOCK이 없는 이유는 무엇인가요?",
          answer:
            "LuckyPool 연결, Nockchain 병합 채굴 지원 여부와 올바른 기본 NOCK 주소를 확인하세요. PRL 기록만으로 NOCK 제출이 정상이라는 뜻은 아닙니다.",
        },
        {
          question: "PRL과 NOCK 수량을 합칠 수 있나요?",
          answer:
            "아니요. 단위와 가격이 다른 통화입니다. 각 코인의 수량, 잔액과 지급 내역을 따로 확인하세요.",
        },
      ],
      [
        {
          question: "PRLはあるのにNOCKが見つからないのはなぜですか？",
          answer:
            "LuckyPoolへの接続、Nockchainマージマイニングの対応、正しいネイティブNOCKアドレスを確認します。PRLの記録だけではNOCKも正常に送信されたとは言えません。",
        },
        {
          question: "PRLとNOCKの数量を足せますか？",
          answer:
            "いいえ。単位と価格が異なる通貨です。数量、残高、支払いをコインごとに確認します。",
        },
      ],
    ]),
    sources: [
      { name: "LuckyPool Pearl and Nock Setup", url: "https://pearl.luckypool.io/how-to-mine" },
      { name: "LuckyPool Nockchain Pool", url: "https://nock.luckypool.io/" },
    ],
    related: ["pearl-prl-mac-monitoring"],
    body: l([
      [
        "## 从矿工配置找两条地址",
        "打开 [Pearl 监控](/projects/prl)，矿池选 LuckyPool。把 PRL 收款地址和双挖配置使用的 Nockchain 原生公开地址分别填进两个输入框，再点查询。Base 上以 0x 开头的包装 NOCK 地址不能用在这个入口。",
        "## 双挖收益在哪里？",
        "在 Pearl 页面读 PRL 账目，再看「NOCK 双挖收益」。每种币按自己的钱包计算。最近 24 小时是最近的矿池记账，待成熟与可支付余额另列。累计已支付用于核对矿池发出的付款。",
        "## 有 PRL 但查不到 NOCK",
        "先确认这台矿工连接的是 LuckyPool，挖矿软件支持 Nockchain 双挖，并使用了对应 NOCK 地址。回 LuckyPool 的 Nockchain 面板核对同一地址。如果连 PRL 矿池也不确定，在 Pearl 监控输入 PRL 地址后点「帮我找矿池」。",
      ],
      [
        "## 從礦工設定找兩個地址",
        "開啟 [Pearl 監控](/projects/prl)，選 LuckyPool。將 PRL 收款地址及雙挖設定中的 Nockchain 原生公開地址分別填入後查詢。Base 上以 0x 開頭的包裝 NOCK 地址無法在此查詢。",
        "## 雙挖收益在哪裡？",
        "先看 PRL 帳目，再看「NOCK 雙挖收益」。每種幣依自己的錢包計算。最近 24 小時是礦池記帳，待成熟與可支付餘額分列。累計已付款可用來核對礦池發出的款項。",
        "## 有 PRL 卻查不到 NOCK",
        "確認礦工連的是 LuckyPool、軟體支援 Nockchain 雙挖且已設定對應 NOCK 地址。再到 LuckyPool 的 Nockchain 面板核對同一地址。不確定 PRL 礦池時可用「幫我找礦池」。",
      ],
      [
        "## Find both public addresses in your miner configuration",
        "Open the [Pearl monitor](/projects/prl) and select LuckyPool. Enter the Pearl payout address and the native Nockchain address used for merge mining in their respective fields. Wrapped NOCK addresses on Base begin with 0x and cannot be used here.",
        "## Read the two ledgers separately",
        "Check your PRL figures, then open the NOCK merge-mining results. Each currency is tracked at wallet level. The last 24 hours covers recent pool reward credits. Pending maturity, unpaid balance and cumulative payouts are displayed separately.",
        "## PRL appears, but NOCK is missing",
        "Check the configured pool, miner support for Nockchain merge mining and the exact NOCK address. Compare that address on LuckyPool’s Nockchain dashboard. If you are unsure which pool has your PRL records, use Find my pool on the Pearl monitor.",
      ],
      [
        "## 채굴기 설정에서 공개 주소 두 개 찾기",
        "[Pearl 모니터](/projects/prl)에서 LuckyPool을 선택하세요. PRL 지급 주소와 병합 채굴에 쓰는 Nockchain 기본 공개 주소를 각각 입력합니다. Base에서 0x로 시작하는 래핑 NOCK 주소는 여기에 사용할 수 없습니다.",
        "## 통화별 장부 읽는 법",
        "PRL 장부와 NOCK 병합 채굴 결과를 차례로 확인하세요. 두 통화는 각 지갑 단위로 집계합니다. 최근 24시간은 풀에 기록된 보상입니다. 확정 대기액, 미지급 잔액과 누적 지급액은 따로 표시합니다.",
        "## PRL은 있는데 NOCK이 없을 때",
        "풀 연결, 채굴기의 Nockchain 병합 채굴 지원 여부와 주소를 확인하세요. 같은 주소를 LuckyPool의 Nockchain 대시보드에서 대조합니다. PRL 풀이 기억나지 않으면 채굴 풀 찾기를 사용하세요.",
      ],
      [
        "## マイナー設定から二つの公開アドレスを探す",
        "[Pearlモニター](/projects/prl)でLuckyPoolを選び、PRL受取アドレスとマージマイニング用のNockchainネイティブアドレスをそれぞれ入力します。0xで始まるBase上のラップ版NOCKアドレスには対応していません。",
        "## 二つの台帳を分けて確認する",
        "PRLとNOCKの結果をそれぞれ確認します。通貨ごとにウォレット単位で集計します。直近24時間はプール計上の報酬です。確定待ち、未払い残高、累積支払いは別の欄に表示されます。",
        "## PRLだけ表示されるとき",
        "接続先がLuckyPoolか、マイナーがNockchainのマージマイニングに対応しているか、NOCKアドレスが一致するかを確認します。同じアドレスをLuckyPoolのNockchain画面と照合します。PRLの接続先が不明な場合は検索機能を使えます。",
      ],
    ]),
  },
  {
    slug: "iota-miner-id-lookup-and-save",
    project: "iota",
    published,
    topic: l(["设备接入", "裝置接入", "Device setup", "기기 설정", "端末の設定"]),
    title: l([
      "IOTA Miner ID 免登录查询和设备异常排查",
      "IOTA Miner ID 免登入查詢與裝置異常排查",
      "Check an IOTA Miner ID, save the device and diagnose interruptions",
      "IOTA Miner ID 조회와 기기 저장, 학습 중단 확인하기",
      "IOTA Miner IDの照会・保存と学習中断の確認",
    ]),
    description: l([
      "免登录查 IOTA 训练和收益。Google 登录后保存刚查的设备，再用「需处理」筛选和时间线查离线或掉队。",
      "免登入查 IOTA 訓練與收益。Google 登入後儲存剛查的裝置，再用「待處理」篩選與時間軸排查。",
      "Check IOTA training and rewards before signing in. Save the lookup with Google sign-in, then use Needs attention and the device timeline.",
      "로그인 전에 IOTA 학습과 보상을 조회하세요. Google 로그인으로 저장한 뒤 확인 필요 필터와 타임라인을 사용합니다.",
      "ログインせずにIOTAの学習と報酬を確認。Googleログインで保存し、「要対応」とタイムラインで中断を確認します。",
    ]),
    questions: l([
      [
        {
          question: "免登录查完再登录，会重复添加设备吗？",
          answer:
            "不会按设计重复添加。登录回来后应自动保存刚才查询的设备；如果该 Miner ID 已在清单中，会打开现有设备。",
        },
        {
          question: "显示「尚未找到」就是设备坏了吗？",
          answer:
            "不是。先核对完整 Miner ID 和官方当前训练名单；部分名单读取失败时应显示待确认，也不能当成设备故障。",
        },
      ],
      [
        {
          question: "免登入查完再登入，會重複新增裝置嗎？",
          answer:
            "依設計不會重複。登入回來後會儲存剛才查詢的裝置；若 Miner ID 已在清單中，會開啟現有裝置。",
        },
        {
          question: "顯示「尚未找到」就是裝置故障嗎？",
          answer:
            "不是。先核對完整 Miner ID 和官方目前名單；部分名單讀取失敗時應顯示待確認，不能當成裝置故障。",
        },
      ],
      [
        {
          question: "Will signing in add the same device twice?",
          answer:
            "The flow is designed to avoid duplicates. After sign-in, it saves the device you just checked or opens the existing entry for that Miner ID.",
        },
        {
          question: "Does Not found mean the device is broken?",
          answer:
            "No. First check the full Miner ID against the current official roster. If some rosters could not be read, the result stays unknown instead of blaming the device.",
        },
      ],
      [
        {
          question: "로그인하지 않고 조회한 뒤 로그인하면 기기가 중복 추가되나요?",
          answer:
            "중복되지 않도록 설계되었습니다. 로그인 후 방금 조회한 기기를 저장하거나 같은 Miner ID의 기존 항목을 엽니다.",
        },
        {
          question: "찾을 수 없음은 기기 고장인가요?",
          answer:
            "아닙니다. 전체 Miner ID와 공식 현재 명단을 먼저 확인하세요. 일부 명단을 읽지 못하면 기기 고장이 아니라 확인 대기로 표시됩니다.",
        },
      ],
      [
        {
          question: "ログインせずに照会した端末が重複して追加されますか？",
          answer:
            "重複しない設計です。ログイン後は直前に照会した端末を保存するか、同じMiner IDの既存項目を開きます。",
        },
        {
          question: "「見つからない」は端末の故障ですか？",
          answer:
            "違います。完全なMiner IDと公式の現在の一覧を先に確認します。一部の一覧を取得できない場合は故障ではなく確認待ちになります。",
        },
      ],
    ]),
    sources: [
      {
        name: "Macrocosmos Train at Home User Guide",
        url: "https://docs.macrocosmos.ai/product-and-services/tah/tah-user-guide",
      },
      {
        name: "Macrocosmos Train at Home FAQ",
        url: "https://docs.macrocosmos.ai/product-and-services/tah/faqs",
      },
    ],
    related: ["find-miner-id", "iota-queue-and-zero-throughput", "iota-bnt-xds-idle-mining"],
    body: l([
      [
        "## 公开 Miner ID 能查什么？",
        "从 Train at Home 复制这台设备的公开 Miner ID，打开 [IOTA 监控](/projects/iota) 查询。可以看到公开训练状态和取得的收益记录。页面显示「尚未找到」时，先核对 Miner ID 和当前训练名单。收益栏里的横线表示这次没有可确认的金额。",
        "## 登录后保存刚查的地址",
        "在结果页点「登录并保存」。用 Google 登录并返回后，在页面确认刚才的设备已保存，再打开[我的设备](/devices)。设备已经在列表里时，直接查看现有记录。",
        "## 从「需处理」找到掉队的设备",
        "配对 Agent 后，可读取本机排队名次。在「我的设备」用「需处理」筛出 Agent 离线、IOTA 中断或闲时挖矿报错的设备。点「运行时间线」查看最近一次掉队、恢复或 BNT、XDS 接续。设备正常排队时，继续等待任务即可。",
      ],
      [
        "## 公開 Miner ID 可以查什麼？",
        "在 Train at Home 複製這台裝置的公開 Miner ID，到 [IOTA 監控](/projects/iota) 查詢。可看到公開訓練狀態及取得的收益紀錄。若顯示「尚未找到」，先核對 ID 和目前名單。收益欄的橫線表示未能確認金額。",
        "## 登入後儲存剛查的裝置",
        "在結果頁點「登入並儲存」。Google 登入返回後，確認裝置已儲存，再開啟[我的裝置](/devices)。清單裡已有該裝置時，直接查看原有紀錄。",
        "## 用「待處理」找出掉隊的裝置",
        "配對 Agent 後可以讀取本機排隊名次。在裝置頁用「待處理」篩出 Agent 離線、IOTA 中斷或閒時挖礦出錯的裝置。開啟時間軸可看掉隊、恢復和 BNT、XDS 接續紀錄。正常排隊時繼續等候任務即可。",
      ],
      [
        "## What can a public Miner ID show?",
        "Copy the device’s public Miner ID from Train at Home and use the [IOTA monitor](/projects/iota). The results show reported training activity and available earnings. If the ID is missing from the current roster, check that it matches your device. A dash in the earnings field means the amount could not be confirmed.",
        "## Save the device after the lookup",
        "Select Sign in and save on the results page. After returning from Google sign-in, check the confirmation and open [My devices](/devices). If that ID is already saved, use the existing device.",
        "## Find devices that need attention",
        "Pair the Agent to see the local queue position. Use Needs attention in My devices to find an offline Agent, interrupted training or idle-mining errors. Open the timeline to check the interruption, recovery and BNT or XDS handoff. A device in the queue is waiting for a task.",
      ],
      [
        "## 공개 Miner ID로 무엇을 조회하나요?",
        "Train at Home에서 기기의 공개 Miner ID를 복사해 [IOTA 모니터](/projects/iota)에 입력하세요. 공개 학습 상태와 확인된 보상을 볼 수 있습니다. 현재 명단에서 ID를 찾지 못하면 ID가 맞는지 확인하세요. 보상에 대시가 있으면 금액을 확인하지 못한 상태입니다.",
        "## 조회한 기기를 로그인 후 저장하기",
        "결과에서 로그인하고 저장을 누르세요. Google 로그인 후 돌아오면 저장 메시지를 확인하고 [내 기기](/devices)를 여세요. 이미 추가된 ID는 기존 기기에서 확인합니다.",
        "## 확인 필요 필터로 중단 찾기",
        "Agent를 연결하면 로컬 대기 순번을 확인할 수 있습니다. 내 기기의 확인 필요 필터는 오프라인, IOTA 학습 중단과 유휴 채굴 오류를 보여 줍니다. 타임라인에서 중단·복구·BNT 및 XDS 전환을 확인하세요. 정상 대기 중인 기기는 다음 작업을 기다리면 됩니다.",
      ],
      [
        "## 公開 Miner ID で何を確認できる？",
        "Train at Homeから公開 Miner IDをコピーし、[IOTAモニター](/projects/iota)で照会します。公開されている学習状態と取得できた報酬を確認できます。一覧で見つからない場合はIDを照合します。報酬欄のダッシュは、金額を確認できなかったことを示します。",
        "## 照会した端末をログイン後に保存する",
        "結果画面で「ログインして保存」を選びます。Googleログインから戻ったら保存の表示を確認し、[マイデバイス](/devices)を開きます。保存済みのIDは既存の端末から確認できます。",
        "## 「要対応」で中断した端末を探す",
        "Agentをペアリングすると端末の待機順位を取得できます。「要対応」ではオフライン、学習中断、アイドル採掘エラーを絞り込めます。タイムラインで復旧やBNT・XDSへの切り替えを確認します。通常の待機中は次のタスクを待ちます。",
      ],
    ]),
  },
  {
    slug: "iota-bnt-xds-idle-mining",
    project: "iota",
    subjects: ["iota", "bnt", "xds"],
    published,
    topic: l([
      "自动闲时挖矿",
      "自動閒時挖礦",
      "Automatic idle mining",
      "자동 유휴 채굴",
      "自動アイドル採掘",
    ]),
    title: l([
      "IOTA 等待训练时怎么挖 BNT 和 XDS？闲时挖矿与线程设置",
      "IOTA 等待訓練時怎麼挖 BNT 和 XDS？閒時挖礦與執行緒設定",
      "How to set up BNT and XDS idle mining while IOTA waits",
      "IOTA 대기 중 BNT와 XDS 유휴 채굴 설정하기",
      "IOTAの待機中にBNTとXDSのアイドル採掘を設定する",
    ]),
    description: l([
      "在 IOTA 项目页设置 Pro 自动闲时挖矿，每台设备分别为 BNT 和 XDS 选择关闭或 1–8 线程。",
      "在 IOTA 專案頁設定 Pro 自動閒時挖礦，每台裝置可分別關閉 BNT 或 XDS，或選 1–8 執行緒。",
      "Set up Pro automatic idle mining on the IOTA project page. Choose Off or 1–8 threads per device for BNT and XDS independently.",
      "IOTA 프로젝트에서 Pro 자동 유휴 채굴을 설정하세요. 기기별로 BNT와 XDS를 각각 끄거나 스레드 1~8개를 선택할 수 있습니다.",
      "IOTAページでProの自動アイドル採掘を設定します。端末ごとにBNTとXDSを個別にオフ、または1〜8スレッドにできます。",
    ]),
    questions: l([
      [
        {
          question: "IOTA 有训练任务时，还会继续挖 BNT 和 XDS 吗？",
          answer:
            "IOTA 训练优先。轮到训练时，Agent 应停止闲时矿工；确认状态时同时看 IOTA、BNT 和 XDS 三处，不能只看进程是否启动。",
        },
        {
          question: "每台设备的 BNT 和 XDS 线程可以不同吗？",
          answer: "可以。每台设备可分别设置 BNT 与 XDS 的线程数，也可单独关闭其中一项。",
        },
      ],
      [
        {
          question: "IOTA 有訓練任務時，還會繼續挖 BNT 和 XDS 嗎？",
          answer:
            "IOTA 訓練優先。輪到訓練時，Agent 應停止閒時礦工；確認時要一起看 IOTA、BNT 和 XDS，不能只看程序是否啟動。",
        },
        {
          question: "每台裝置的 BNT 和 XDS 執行緒可以不同嗎？",
          answer: "可以。每台裝置能分別設定 BNT 與 XDS 的執行緒，也可單獨關閉其中一項。",
        },
      ],
      [
        {
          question: "Do BNT and XDS keep mining when IOTA has work?",
          answer:
            "IOTA training takes priority. The Agent should stop idle miners when training work arrives. Check IOTA, BNT and XDS status, not only whether a process started.",
        },
        {
          question: "Can each device use different thread counts?",
          answer:
            "Yes. Each device can set its own BNT and XDS thread counts, and either miner can be switched off independently.",
        },
      ],
      [
        {
          question: "IOTA 학습 작업이 오면 BNT와 XDS도 계속 채굴하나요?",
          answer:
            "IOTA 학습이 우선입니다. 작업이 오면 Agent가 유휴 채굴기를 중지해야 합니다. 프로세스 실행 여부만 보지 말고 IOTA, BNT와 XDS 상태를 함께 확인하세요.",
        },
        {
          question: "기기마다 스레드 수를 다르게 설정할 수 있나요?",
          answer: "네. 각 기기에서 BNT와 XDS 스레드 수를 따로 정하고 각각 끌 수 있습니다.",
        },
      ],
      [
        {
          question: "IOTAの学習があるときもBNTとXDSを採掘しますか？",
          answer:
            "IOTAの学習が優先されます。作業が来たらAgentはアイドル採掘を停止します。プロセスの起動だけでなく、IOTA、BNT、XDSの状態をまとめて確認します。",
        },
        {
          question: "端末ごとにスレッド数を変えられますか？",
          answer:
            "はい。端末ごとにBNTとXDSのスレッド数を別々に設定でき、どちらか一方だけをオフにもできます。",
        },
      ],
    ]),
    sources: [
      {
        name: "IOTA Watch Agent",
        url: "https://github.com/molimao/iota/tree/main/scripts/device-agent",
      },
      { name: "Seine Miner", url: "https://github.com/zpalmtree/seine" },
    ],
    related: ["iota-miner-id-lookup-and-save", "blocknet-bnt-monitor-guide"],
    body: l([
      [
        "## 在 IOTA 项目页启用",
        "先配对兼容的 Mac Agent 并启用 Pro，再到 [IOTA 项目页](/projects/iota#idle-mining) 打开「自动闲时挖矿」。BNT 可配置一个共用收款地址。XDS 使用专用挖矿钱包，启用前请核对页面显示的钱包授权范围。",
        "## 每台设备可以选多少线程？",
        "在 BNT 与 XDS 标签内分别为每台设备选关闭或 1–8 线程。两项可以同时开启，会同时占用 CPU 和内存。排队足够靠后或从网页暂停 IOTA 时，Agent 可启动闲时矿工。轮到训练时，IOTA 优先。",
        "## 怎么确认真的开始挖了？",
        "保存后回到 IOTA 项目列表查看每台设备的挖矿状态和算力。矿工启动、测到算力和钱包收到付款是三个不同的结果。核对 BNT 付款用矿池钱包记录，查看接续过程用设备时间线。",
      ],
      [
        "## 在 IOTA 專案頁啟用",
        "配對相容的 Mac Agent 並啟用 Pro，再到 [IOTA 專案頁](/projects/iota#idle-mining) 開啟「自動閒時挖礦」。BNT 可設定共用收款地址。XDS 使用專用錢包，啟用前請確認頁面顯示的錢包授權範圍。",
        "## 每台裝置可用多少執行緒？",
        "在 BNT 和 XDS 分頁分別為每台裝置選擇關閉或 1–8 執行緒。兩項同時啟用會一起使用 CPU 和記憶體。排隊較後面或從網頁暫停 IOTA 時，Agent 可啟動閒時礦工。輪到訓練時，IOTA 優先。",
        "## 怎麼確認已經開始挖？",
        "儲存後回到 IOTA 專案清單檢查各裝置的狀態和算力。礦工啟動、取得算力及錢包收到付款是不同結果。BNT 到帳要看礦池錢包，接續歷程可看裝置時間軸。",
      ],
      [
        "## Enable it from the IOTA project page",
        "Pair a compatible Mac Agent and activate Pro. Open Automatic idle mining on the [IOTA project page](/projects/iota#idle-mining). BNT can use one shared payout address. For XDS, review which devices can access the dedicated mining wallet before enabling it.",
        "## Set threads separately for each machine",
        "Choose Off or 1–8 threads per device on each of the BNT and XDS tabs. Both miners can run together and use CPU and memory. When a device is far enough back in the queue or paused from the website, the Agent can start idle miners. IOTA training takes priority when work is available.",
        "## Check that the miner is producing work",
        "After saving, check each device’s mining status and hashrate in the IOTA project list. A started process, measured hashrate and a wallet payout are different milestones. Use the pool wallet to confirm BNT payouts and the device timeline to review handoffs.",
      ],
      [
        "## IOTA 프로젝트에서 켜기",
        "호환되는 Mac Agent를 연결하고 Pro를 활성화한 뒤 [IOTA 프로젝트](/projects/iota#idle-mining)에서 자동 유휴 채굴을 엽니다. BNT는 공통 지급 주소를 사용할 수 있습니다. XDS를 켜기 전에 전용 채굴 지갑의 접근 범위를 확인하세요.",
        "## 기기와 채굴기별로 스레드 정하기",
        "BNT와 XDS 탭에서 각 기기를 끄거나 스레드를 1~8개로 설정하세요. 두 채굴기를 켜면 CPU와 메모리를 함께 사용합니다. 대기 순번에 여유가 있거나 웹에서 IOTA를 일시중지하면 Agent가 유휴 채굴을 시작할 수 있습니다. 학습 작업이 오면 IOTA가 우선입니다.",
        "## 해시레이트로 동작 확인하기",
        "저장 후 IOTA 목록에서 기기별 상태와 해시레이트를 확인하세요. 프로그램 실행, 해시레이트 측정, 지갑 지급은 각각 확인합니다. BNT 지급은 풀 지갑 기록에서, 전환은 기기 타임라인에서 확인할 수 있습니다.",
      ],
      [
        "## IOTAページから有効にする",
        "対応するMac AgentをペアリングしてProを有効にし、[IOTAプロジェクトページ](/projects/iota#idle-mining)で「自動アイドル採掘」を開きます。BNTは受取アドレスを共用できます。XDSを有効にする前に、専用ウォレットへアクセスできる端末を確認します。",
        "## 端末と採掘ソフトごとにスレッド数を選ぶ",
        "BNTとXDSの各タブで、端末ごとにオフまたは1〜8スレッドを選びます。同時に有効にするとCPUとメモリを両方が使います。待ち順に余裕があるときやWebからIOTAを一時停止したときはアイドル採掘が開始できます。学習の順番が来たらIOTAが優先されます。",
        "## 稼働と支払いを確認する",
        "保存後はIOTAの一覧で端末ごとの採掘状態と算力を確認します。プロセスの起動、実測算力、ウォレットへの支払いは別々に確認します。BNTの支払いはプールのウォレット、切り替え履歴は端末のタイムラインで確認できます。",
      ],
    ]),
  },
] satisfies Article[];

export const monitorFeatureGuides: Article[] = monitorFeatureGuideDrafts.map((guide) => ({
  ...guide,
  summary: guide.description,
}));
