import type { Article } from "./articles";
import { LOCALES } from "@/lib/site";
import { localized as l } from "@/lib/product-discovery";

type Five = [string, string, string, string, string];
type Text = Five | Record<(typeof LOCALES)[number], string>;

const officialGuide = {
  name: "Macrocosmos · Train at Home user guide",
  url: "https://docs.macrocosmos.ai/product-and-services/tah/tah-user-guide",
};
const scoringGuide = {
  name: "Macrocosmos · Scoring, rewards and kicking",
  url: "https://docs.macrocosmos.ai/subnets/subnet-9-iota/scoring-rewards-and-kicking",
};
const agentSource = {
  name: "IOTA Watch · Agent source code",
  url: "https://github.com/molimao/iota/tree/main/scripts/device-agent",
};

const topic = l([
  "IOTA 状态诊断",
  "IOTA 狀態診斷",
  "IOTA status diagnosis",
  "IOTA 상태 진단",
  "IOTA状態診断",
]);

function text(value: Text, locale: (typeof LOCALES)[number]) {
  return Array.isArray(value) ? value[LOCALES.indexOf(locale)]! : value[locale];
}

function localized(value: Text): Record<(typeof LOCALES)[number], string> {
  return Array.isArray(value) ? l(value) : value;
}

function guide(input: {
  slug: string;
  title: Five;
  summary: Five;
  keywords: Five;
  decision: { title: Text; action: Text };
  compare: { title: Text; headers: Text; rows: [Text, Text][] };
  sections: [Text, Text][];
  questions: [Text, Text][];
  related: string[];
}): Article {
  const summary = l(input.summary);
  return {
    slug: input.slug,
    project: "iota",
    lookup: "iota",
    published: "2026-12-01",
    modified: "2026-12-01",
    title: l(input.title),
    description: summary,
    summary,
    topic,
    keywords: Object.fromEntries(
      LOCALES.map((locale) => [locale, [input.keywords[LOCALES.indexOf(locale)]!]]),
    ) as NonNullable<Article["keywords"]>,
    decision: {
      title: localized(input.decision.title),
      action: localized(input.decision.action),
    },
    comparison: Object.fromEntries(
      LOCALES.map((locale) => [
        locale,
        {
          headers: [text(input.compare.headers, locale)],
          rows: input.compare.rows.map(([left, right]) => [
            text(left, locale),
            text(right, locale),
          ]),
        },
      ]),
    ) as unknown as NonNullable<Article["comparison"]>,
    comparisonTitle: localized(input.compare.title),
    body: Object.fromEntries(
      LOCALES.map((locale) => [
        locale,
        input.sections.flatMap(([heading, body]) => [
          `## ${text(heading, locale)}`,
          text(body, locale),
        ]),
      ]),
    ) as Article["body"],
    questions: Object.fromEntries(
      LOCALES.map((locale) => [
        locale,
        input.questions.map(([question, answer]) => ({
          question: text(question, locale),
          answer: text(answer, locale),
        })),
      ]),
    ) as unknown as NonNullable<Article["questions"]>,
    related: input.related,
    sources: [officialGuide, scoringGuide, agentSource],
  };
}

export const iotaDiagnosticGuides: Article[] = [
  guide({
    slug: "iota-online-no-rewards-diagnosis",
    title: [
      "IOTA 显示在线，却一直没收益？先别急着重启",
      "IOTA 顯示在線，卻一直沒收益？先別急著重啟",
      "IOTA says online but rewards stay at zero: check this before restarting",
      "IOTA는 온라인인데 보상이 계속 0인가요? 재시작 전에 이것부터 확인하세요",
      "IOTAはオンラインなのに報酬が0のまま？再起動の前に確認したいこと",
    ],
    summary: [
      "设备在线、Agent 也在跑，收益还是 0，并不一定坏了。排队、记账延迟和本机掉线看起来很像，花一分钟把三处状态分开看，就知道该继续等还是动手处理。",
      "裝置在線、Agent 也在跑，收益仍是 0，不代表一定壞了。排隊、記帳延遲和本機掉線看起來很像，花一分鐘分開確認，就知道該繼續等還是處理。",
      "A live device and Agent do not guarantee a reward today. Queuing, delayed accounting and an actual local fault can look the same, so check the three separately before touching anything.",
      "기기가 온라인이고 Agent도 실행 중이어도 오늘 보상이 꼭 생기는 것은 아닙니다. 대기, 정산 지연, 실제 로컬 문제는 비슷해 보이므로 세 가지를 나눠 확인한 뒤 움직이세요.",
      "端末とAgentが動いていても、今日の報酬が必ずあるとは限りません。待機、記帳の遅れ、ローカルの不具合は同じに見えるため、3つを分けて確認してから動きます。",
    ],
    keywords: [
      "IOTA 在线 没有收益 原因",
      "IOTA 在線 沒有收益 原因",
      "IOTA online no rewards",
      "IOTA 온라인 보상 없음",
      "IOTA オンライン 報酬なし",
    ],
    decision: {
      title: [
        "先分清：是在等，还是已经出了问题",
        "先分清：是在等，還是已經出了問題",
        "First tell waiting apart from a real fault",
        "기다리는 중인지 실제 문제인지부터 구분하세요",
        "待機中か、実際に問題が起きているかを先に見分ける",
      ],
      action: [
        "把 Miner ID 粘到下面，先看当前状态。只是排队、初始化或网页还没更新，就让它继续跑；如果本机明确显示程序停止、崩溃、注册失败或掉线，再去 [设备页](/machines) 处理。别靠反复重启碰运气。",
        "把 Miner ID 貼到下面，先看目前狀態。只是排隊、初始化或網頁尚未更新，就讓它繼續跑；若本機明確顯示程序停止、崩潰、註冊失敗或掉線，再到 [設備頁](/machines) 處理。別靠反覆重啟碰運氣。",
        "Paste the Miner ID below and start with the current state. Let it keep running if it is only queued, initializing or waiting for a site refresh. Open [My devices](/machines) only when the local report clearly shows a stopped worker, crash, registration failure or lost connection.",
        "아래에 Miner ID를 붙여 현재 상태부터 보세요. 단순 대기, 초기화, 웹 갱신 지연이라면 계속 실행하세요. 로컬 보고에 워커 중지, 충돌, 등록 실패나 연결 끊김이 분명히 보일 때만 [내 기기](/machines)에서 처리하세요.",
        "Miner IDを下に貼り、まず現在の状態を確認します。単なる待機、初期化、Web更新待ちなら実行を続けます。ローカル報告にワーカー停止、クラッシュ、登録失敗、接続断が明確にある場合だけ[デバイス画面](/machines)で対処します。",
      ],
    },
    compare: {
      title: l([
        "这三个地方，说的不是同一件事",
        "這三個地方，說的不是同一件事",
        "These three signals answer different questions",
        "이 세 신호는 서로 다른 것을 알려 줍니다",
        "この3つは、それぞれ別のことを示しています",
      ]),
      headers: l([
        "你现在看到的",
        "你現在看到的",
        "What you see",
        "화면에 보이는 것",
        "画面に見えるもの",
      ]),
      rows: [
        [
          l(["官方名单", "官方名單", "Official status", "공식 상태", "公式ステータス"]),
          l([
            "告诉你最近一次统计里有没有在跑、速度多少。网页刚刷新，不代表官方数据也刚更新。",
            "告訴你最近一次統計裡有沒有在跑、速度多少。網頁剛更新，不代表官方資料也剛更新。",
            "Shows whether the last official sample was working and how fast. Refreshing this page does not make an old official sample new.",
            "최근 공식 통계에서 작업 중이었는지, 속도가 어땠는지 보여 줍니다. 이 페이지를 새로고침해도 오래된 공식 표본이 새로워지지는 않습니다.",
            "直近の公式サンプルで動作していたか、速度がいくつだったかを示します。この画面を更新しても、古い公式サンプルが新しくなるわけではありません。",
          ]),
        ],
        [
          l(["本机在线", "本機在線", "Local connection", "로컬 연결", "ローカル接続"]),
          l([
            "只说明这台电脑还在向我们报平安。网页开着时约 10 秒一次，关掉后约 1 分钟一次；大约 1 分钟没消息才算掉线。",
            "只代表這台電腦還會向我們回報。網頁開著時約 10 秒一次，關掉後約 1 分鐘一次；約 1 分鐘沒消息才算掉線。",
            "Only shows that the computer is still checking in. It reports about every 10 seconds while this page is open and about once a minute when it is closed; roughly a minute without a report counts as disconnected.",
            "컴퓨터가 아직 연결되어 있다는 뜻입니다. 이 페이지가 열려 있으면 약 10초마다, 닫으면 약 1분마다 보고하며 약 1분 동안 소식이 없어야 연결 끊김으로 봅니다.",
            "このPCがまだ接続していることを示すだけです。画面を開いている間は約10秒ごと、閉じると約1分ごとに報告し、約1分届かなければ接続断と判定します。",
          ]),
        ],
        [
          l(["收益记录", "收益紀錄", "Reward history", "보상 내역", "報酬履歴"]),
          l([
            "看最新一笔收益是什么时候。累计收益是从开始到现在的总数，不是今天刚赚的。",
            "看最新一筆收益是什麼時候。累計收益是從開始到現在的總數，不是今天剛賺的。",
            "Shows when the latest reward was recorded. Lifetime rewards are the total since the beginning, not money earned today.",
            "최근 보상이 언제 기록됐는지 보여 줍니다. 누적 보상은 시작부터 지금까지의 합계이며 오늘 새로 번 돈이 아닙니다.",
            "最新の報酬がいつ記録されたかを示します。累計報酬は開始から現在までの合計で、今日新たに得た金額ではありません。",
          ]),
        ],
      ],
    },
    sections: [
      [
        l([
          "按这个顺序看，一分钟就能判断",
          "依這個順序看，一分鐘就能判斷",
          "Check these in order",
          "이 순서로 보면 금방 판단할 수 있습니다",
          "この順に見れば、すぐ判断できます",
        ]),
        l([
          "先确认 Miner ID 没换。再看官方状态旁边的时间，然后看本机是否在线、有没有排队或报错，最后看最新收益是几点。前三项都正常，只是今天还没记账，就先等；只有本机明确说停了、崩了或注册失败，才去处理。",
          "先確認 Miner ID 沒換。再看官方狀態旁的時間，然後看本機是否在線、有沒有排隊或報錯，最後看最新收益是幾點。前三項都正常，只是今天尚未記帳，就先等；只有本機明確表示停止、崩潰或註冊失敗，才去處理。",
          "Confirm the Miner ID first. Then read the time beside the official status, check whether the computer is connected and whether it shows a queue or error, and finally look at the latest reward time. If those are normal and today simply has no reward yet, wait. Act only for a clear local stop, crash or registration failure.",
          "Miner ID가 바뀌지 않았는지 먼저 확인하세요. 공식 상태 옆 시각, 기기 연결 여부, 대기·오류, 최근 보상 시각을 차례로 봅니다. 모두 정상이고 오늘 보상만 아직 없다면 기다리세요. 로컬 보고에 중지, 충돌, 등록 실패가 분명할 때만 조치합니다.",
          "まずMiner IDが変わっていないことを確認します。次に公式ステータス横の時刻、PCの接続、待機やエラー、最新報酬の時刻を見ます。どれも正常で今日の報酬だけがまだなら待ちます。ローカル報告に停止・クラッシュ・登録失敗が明確な場合だけ対処します。",
        ]),
      ],
      [
        l([
          "为什么平台要等到 6 小时才提醒",
          "為什麼平台要等到 6 小時才提醒",
          "Why the alert waits six hours",
          "알림이 6시간 뒤에 오는 이유",
          "通知が6時間後なのはなぜ？",
        ]),
        l([
          "刚跑几小时没收益很常见，太早提醒只会让人反复重启。Pro 提醒会等到香港时间早上 6 点后，并确认设备确实在线、在训练、今天记账还是 0、最近 6 小时也没有新收益，才通知你。数据没拿到、状态太旧或还在排队时，不会硬报故障。",
          "剛跑幾小時沒收益很常見，太早提醒只會讓人反覆重啟。Pro 提醒會等到香港時間早上 6 點後，確認裝置確實已在線、正在訓練、今天仍是 0、近 6 小時也沒有新收益，才通知你。資料未取得、狀態太舊或仍在排隊時，不會硬報故障。",
          "A few quiet hours are common, and an early warning would only encourage pointless restarts. The Pro alert waits until after 06:00 Hong Kong time and checks that the device is online, training, still at zero today and has had no new reward for six hours. It stays quiet when data is missing, stale or still queued.",
          "몇 시간 동안 보상이 없을 수 있어 너무 일찍 알리면 불필요한 재시작만 하게 됩니다. Pro 알림은 홍콩 시간 06:00 이후, 기기가 온라인·학습 중이고 오늘 보상이 여전히 0이며 최근 6시간 새 보상이 없다는 조건을 모두 확인한 뒤 알립니다. 데이터가 없거나 오래됐거나 대기 중이면 알리지 않습니다.",
          "数時間報酬がないのはよくあり、早すぎる通知は不要な再起動を招きます。Pro通知は香港時間6:00以降、端末がオンラインで学習中、当日0のまま、直近6時間に新しい報酬なしをすべて確認した場合だけ送ります。データ欠損、古い状態、待機中なら通知しません。",
        ]),
      ],
      [
        l([
          "这些情况，先别重启",
          "這些情況，先別重啟",
          "Do not restart yet if you see this",
          "이런 경우에는 아직 재시작하지 마세요",
          "これなら、まだ再起動しない",
        ]),
        l([
          "还在 queued、initializing、waiting，或者今天只是还没记账，都不等于坏了。收益 0 可能只是还没轮到任务、官方还没记账，或者网页还没同步。先看更新时间，别一看到 0 就重启。",
          "仍在 queued、initializing、waiting，或今天只是尚未記帳，都不等於壞了。收益 0 可能只是還沒輪到任務、官方尚未記帳或網頁未同步。先看更新時間，別看到 0 就重啟。",
          "Queued, initializing, waiting or simply no reward yet does not mean the app failed. Zero can mean no task has arrived, accounting is pending or this page has not synced. Read the timestamp before restarting.",
          "queued, initializing, waiting이거나 오늘 보상만 아직 없는 것은 고장이 아닙니다. 작업이 아직 오지 않았거나 공식 정산·웹 동기화가 끝나지 않았을 수 있습니다. 시각을 보고 재시작하세요.",
          "queued、initializing、waiting、または今日の報酬がまだないだけなら故障ではありません。タスク未着、記帳待ち、Web同期待ちの可能性があります。時刻を見てから再起動します。",
        ]),
      ],
    ],
    questions: [
      [
        l([
          "累计收益明明有，为什么今天还是 0？",
          "累計收益明明有，為什麼今天還是 0？",
          "Lifetime rewards are positive. Why is today still zero?",
          "누적 보상은 있는데 오늘은 왜 0인가요?",
          "累計報酬はあるのに、なぜ今日は0？",
        ]),
        l([
          "累计是以前赚到的总数；今天 0 只说明今天暂时还没有新记账。两个数字不要相加，也不要把累计当成这一小时赚的钱。",
          "累計是以往賺到的總數；今天 0 只代表今天暫時還沒有新記帳。兩個數字不要相加，也不要把累計當成這一小時賺的錢。",
          "Lifetime is everything earned so far. Today shows only new records for the current accounting day. Do not add the two together or treat the lifetime total as this hour's income.",
          "누적은 지금까지 번 총액이고 오늘 값은 오늘 새로 기록된 보상만 보여 줍니다. 두 값을 더하거나 누적을 이번 시간 수익으로 보면 안 됩니다.",
          "累計はこれまで獲得した合計、今日は当日の新しい記録だけです。足し合わせたり、累計を直近1時間の収入として扱ったりしません。",
        ]),
      ],
      [
        l([
          "网页没更新，是不是电脑已经停了？",
          "網頁沒更新，是不是電腦已經停了？",
          "The page is stale. Has the computer stopped?",
          "웹이 갱신되지 않으면 컴퓨터도 멈춘 건가요?",
          "画面が更新されないと、PCも止まった？",
        ]),
        l([
          "不一定。网页拉取失败，不代表本机停了。看数据旁的时间，再看 Agent 是否在线、训练进程是否还在；本机没有明确报错时，先别乱动。",
          "不一定。網頁取得失敗，不代表本機停了。看資料旁的時間，再看 Agent 是否在線、訓練程序是否還在；本機沒有明確報錯時，先別亂動。",
          "Not necessarily. A failed page refresh does not stop the computer. Check the timestamp, the Agent connection and the training process. If local reports show no clear error, leave it alone for now.",
          "아닙니다. 웹 조회 실패가 PC 중지를 뜻하지 않습니다. 데이터 시각, Agent 연결, 학습 프로세스를 확인하세요. 로컬 보고에 분명한 오류가 없다면 아직 건드리지 마세요.",
          "いいえ。Web取得失敗はPC停止ではありません。時刻、Agentの接続、学習プロセスを確認します。ローカル報告に明確なエラーがなければ、しばらくそのままにします。",
        ]),
      ],
    ],
    related: ["iota-queue-not-moving", "iota-registration-failed", "how-rewards-work"],
  }),
  guide({
    slug: "iota-registration-expired",
    title: [
      "IOTA 提示注册已过期，收益停了？先看它有没有自己恢复",
      "IOTA 提示註冊已過期，收益停了？先看它有沒有自己恢復",
      "IOTA says your registration expired. Give it a chance to recover",
      "IOTA 등록 만료가 떴나요? 스스로 복구되는지 먼저 확인하세요",
      "IOTAで「登録期限切れ」と出た？まず自然に復帰するか確認",
    ],
    summary: [
      "看到这句话，先别急着认定电脑坏了。旧注册失效后，IOTA 通常会自己重新注册；Train at Home 和 Agent 都还在时，先给它几分钟。",
      "看到這句話，先別急著認定電腦壞了。舊註冊失效後，IOTA 通常會自己重新註冊；Train at Home 和 Agent 都還在時，先給它幾分鐘。",
      "This does not usually mean the computer is broken. IOTA normally tries to register again after the old registration expires. If Train at Home and the Agent are still running, give it a few minutes first.",
      "이 문구가 떠도 컴퓨터가 고장 났다고 단정할 필요는 없습니다. 이전 등록이 만료되면 IOTA가 보통 스스로 다시 등록합니다. Train at Home과 Agent가 실행 중이라면 몇 분만 기다려 보세요.",
      "この表示だけでPCが壊れたと思う必要はありません。以前の登録が切れると、IOTAは通常そのまま再登録を試みます。Train at HomeとAgentが動いているなら、数分待ってみましょう。",
    ],
    keywords: [
      "IOTA 注册已过期",
      "IOTA 註冊已過期",
      "IOTA registration expired",
      "IOTA 등록 만료",
      "IOTA 登録 期限切れ",
    ],
    decision: {
      title: [
        "先让它自己注册，连续失败再动手",
        "先讓它自己註冊，連續失敗再處理",
        "Let it try again. Step in only if it keeps failing",
        "먼저 스스로 다시 등록하게 두고, 계속 실패할 때만 조치하세요",
        "まず自然な再登録を待ち、失敗が続く時だけ対処",
      ],
      action: [
        "Train at Home 和 Agent 都开着时，先别退出。下面输入 Miner ID，过几分钟再看一次。只要它开始排队或进入训练，就继续跑；如果一直停在过期、程序退出，或之后又出现注册失败，再去 [设备页](/machines) 处理。",
        "Train at Home 和 Agent 都開著時，先別退出。下面輸入 Miner ID，過幾分鐘再看一次。只要開始排隊或進入訓練，就繼續跑；如果一直停在過期、程序退出，或之後又出現註冊失敗，再到 [設備頁](/machines) 處理。",
        "Leave Train at Home and the Agent running. Enter the Miner ID below and check again in a few minutes. If it moves into the queue or starts training, keep it running. Open [My devices](/machines) only if it stays expired, the app exits or registration failures follow.",
        "Train at Home과 Agent를 모두 켜 둔 채 아래에 Miner ID를 입력하고 몇 분 뒤 다시 확인하세요. 대기나 학습으로 넘어가면 그대로 실행하세요. 계속 만료 상태이거나 앱이 종료되고 등록 실패가 이어질 때만 [내 기기](/machines)에서 처리하세요.",
        "Train at HomeとAgentは開いたまま、下のMiner IDで数分後にもう一度確認します。待機や学習へ進んだらそのまま動かします。期限切れのまま、アプリ終了、その後の登録失敗が続く場合だけ[デバイス画面](/machines)で処理します。",
      ],
    },
    compare: {
      title: l([
        "先分清：过期、失败，还是只是排队",
        "先分清：過期、失敗，還是只是排隊",
        "Which one is it: expired, failed or still queued?",
        "만료, 실패, 단순 대기 중 무엇인가요?",
        "期限切れ、失敗、単なる待機のどれ？",
      ]),
      headers: l([
        "你眼前看到的情况",
        "你眼前看到的情況",
        "What you see",
        "화면에 보이는 상황",
        "画面に見えている状況",
      ]),
      rows: [
        [
          l(["注册过期", "註冊過期", "Registration expired", "등록 만료", "登録期限切れ"]),
          l([
            "旧注册失效了，但训练程序可能还在。先等下一次注册结果，不要一看到红字就重启。",
            "舊註冊失效了，但訓練程序可能還在。先等下一次註冊結果，不要一看到紅字就重啟。",
            "The old registration is invalid, but the worker may still be running. Wait for the next registration result instead of restarting at the first warning.",
            "이전 등록은 만료됐지만 학습 프로그램은 계속 실행 중일 수 있습니다. 경고가 보인다고 바로 재시작하지 말고 다음 등록 결과를 기다리세요.",
            "以前の登録は無効ですが、学習プロセスは動いているかもしれません。警告を見てすぐ再起動せず、次の登録結果を待ちます。",
          ]),
        ],
        [
          l(["注册失败", "註冊失敗", "Registration failed", "등록 실패", "登録失敗"]),
          l([
            "这次注册没有通过。先看网络和 Miner ID，再确认错误是不是一直重复。",
            "這次註冊沒有通過。先看網路和 Miner ID，再確認錯誤是不是一直重複。",
            "This registration was not accepted. Check the connection and Miner ID, then see whether the same error keeps returning.",
            "이번 등록이 통과되지 않았습니다. 연결과 Miner ID를 확인한 뒤 같은 오류가 반복되는지 보세요.",
            "今回の登録は通りませんでした。接続とMiner IDを確認し、同じエラーが続くかを見ます。",
          ]),
        ],
        [
          l(["普通排队", "一般排隊", "Ordinary queue", "일반 대기", "通常の待機"]),
          l([
            "程序正常，也有排队名次。这时只是还没轮到，继续等，不用因为算力显示 0 就重启。",
            "程序正常，也有排隊名次。這時只是還沒輪到，繼續等，不用因為算力顯示 0 就重啟。",
            "The worker is healthy and has a queue position. It simply has not been selected yet. Keep waiting; zero throughput alone is not a reason to restart.",
            "워커가 정상이고 대기 순번도 있습니다. 아직 차례가 오지 않았을 뿐입니다. 처리량이 0이라는 이유만으로 재시작하지 마세요.",
            "ワーカーは正常で順位もあります。まだ順番が来ていないだけです。処理量が0というだけで再起動しません。",
          ]),
        ],
      ],
    },
    sections: [
      [
        l([
          "先看时间，别被旧消息吓到",
          "先看時間，別被舊訊息嚇到",
          "Check the time before trusting the warning",
          "오래된 메시지인지 시각부터 확인하세요",
          "古い表示かどうか、まず時刻を確認",
        ]),
        l([
          "先看这条提示的时间。设备页还会单独显示最近一次心跳；如果心跳是刚刚的，而过期提示已经很久没变，可以先观察，不必马上重启。若心跳也停了，才说明现在连本机应用都没有正常回应。",
          "先看這條提示的時間。設備頁還會單獨顯示最近一次心跳；心跳是剛剛的，而過期提示很久沒變，可以先觀察，不必馬上重啟。若心跳也停了，才代表現在連本機應用都沒有正常回應。",
          "Look at when the warning appeared. The device page also shows the latest heartbeat. If the heartbeat is new but the expiry message has not changed for a while, watch it for now. If the heartbeat has also stopped, the local app is no longer responding normally.",
          "이 경고가 언제 나타났는지 보세요. 기기 페이지에는 최근 하트비트도 따로 표시됩니다. 하트비트는 최신인데 만료 메시지가 그대로라면 잠시 지켜봐도 됩니다. 하트비트까지 끊겼다면 로컬 앱이 정상 응답하지 않는 상태입니다.",
          "この警告が出た時刻を見ます。デバイス画面には最新の応答時刻も表示されます。応答は新しく、期限切れ表示がしばらく変わらないなら、まず観察します。応答まで止まった場合は、ローカルアプリが正常に応答していません。",
        ]),
      ],
      [
        l([
          "等的时候，只看这三个变化",
          "等的時候，只看這三個變化",
          "While you wait, watch these three things",
          "기다리는 동안 이 세 가지만 보세요",
          "待つ間は、この3つだけを見る",
        ]),
        l([
          "一是本机还连着没有，二是“注册已过期”会不会消失，三是官方名单里有没有重新出现这台设备。刚恢复时没有收益很正常，别用一次刷新结果决定要不要重启。",
          "一是本機還連著沒有，二是「註冊已過期」會不會消失，三是官方名單裡有沒有重新出現這台設備。剛恢復時沒有收益很正常，別用一次刷新結果決定要不要重啟。",
          "Check whether the computer is still connected, whether the expiry message clears and whether the device returns to the official roster. It is normal to see no reward right after recovery, so do not decide from one refresh.",
          "기기가 계속 연결돼 있는지, 만료 메시지가 사라지는지, 공식 명단에 기기가 다시 보이는지 확인하세요. 복구 직후 보상이 없는 것은 정상이므로 한 번의 새로고침만으로 재시작을 결정하지 마세요.",
          "PCがつながっているか、期限切れ表示が消えるか、公式名簿にデバイスが戻るかを見ます。復帰直後に報酬がないのは普通なので、1回の更新だけで再起動を決めません。",
        ]),
      ],
      [
        l([
          "一直没有恢复，留好这几样",
          "一直沒有恢復，留好這幾樣",
          "If it stays broken, keep this information",
          "계속 복구되지 않으면 이것들을 남겨 두세요",
          "復帰しない場合に残しておくもの",
        ]),
        l([
          "记下 Train at Home 版本、当前轮次、第一次看到过期的时间，以及后面有没有出现注册失败或程序退出。真需要求助时再发这些；发日志前一定删掉密码、令牌、钱包私钥和助记词。",
          "記下 Train at Home 版本、目前輪次、第一次看到過期的時間，以及後面有沒有出現註冊失敗或程序退出。真的需要求助時再發這些；發日誌前一定刪掉密碼、權杖、錢包私鑰與助記詞。",
          "Note the Train at Home version, current run, when the expiry first appeared and whether a registration failure or app exit followed. Share this only if you need help, and remove passwords, tokens, wallet private keys and seed phrases from any logs.",
          "Train at Home 버전, 현재 런, 처음 만료를 본 시각, 이후 등록 실패나 앱 종료가 있었는지 적어 두세요. 도움이 필요할 때만 공유하고, 로그에서는 비밀번호·토큰·지갑 개인키·시드를 반드시 지우세요.",
          "Train at Homeのバージョン、現在のラウンド、期限切れを最初に見た時刻、その後の登録失敗やアプリ終了を控えます。助けが必要な時だけ共有し、ログからパスワード、トークン、秘密鍵、シードを必ず削除します。",
        ]),
      ],
    ],
    questions: [
      [
        l([
          "为什么说注册过期了，排队名次还在？",
          "為什麼說註冊過期了，排隊名次還在？",
          "Why is a queue position still showing after registration expired?",
          "등록 만료인데 대기 순번은 왜 남아 있나요?",
          "登録期限切れなのに、待機順位が残るのは？",
        ]),
        l([
          "这两句话不一定是在同一秒发生。排队名次可能是刚才留下的，过期提示也可能来自更晚的一次注册失败。先看设备时间线上各自的时间，再判断哪个才是现在的状态。",
          "這兩句話不一定是在同一秒發生。排隊名次可能是剛才留下的，過期提示也可能來自更晚的一次註冊失敗。先看設備時間線上各自的時間，再判斷哪個才是現在狀態。",
          "The two messages may not describe the same moment. A queue position can come from slightly earlier, while the expiry may come from a later registration attempt. Check both times in the timeline before deciding what is true now.",
          "두 메시지가 같은 순간의 상태는 아닐 수 있습니다. 대기 순번은 조금 전 기록일 수 있고 만료 메시지는 더 늦은 등록 시도에서 나왔을 수 있습니다. 타임라인의 시각을 보고 현재 상태를 판단하세요.",
          "2つの表示が同じ瞬間の状態とは限りません。待機順位は少し前の記録で、期限切れはその後の登録失敗かもしれません。タイムラインの各時刻を見て、今の状態を判断します。",
        ]),
      ],
      [
        l([
          "它会自己重新注册吗？",
          "它會自己重新註冊嗎？",
          "Will it register again automatically?",
          "자동으로 다시 등록되나요?",
          "自動で再登録される？",
        ]),
        l([
          "会尝试。Agent 会把官方应用里看到的重新注册状态报给你，但不会替它编一个“成功了”。最后能不能注册上，还要看 Train at Home、网络和项目当时的状态。",
          "會嘗試。Agent 會把官方應用裡看到的重新註冊狀態報給你，但不會替它編一個「成功了」。最後能不能註冊上，還要看 Train at Home、網路和專案當下狀態。",
          "It will try. The Agent reports what the official app says about re-registration, but it does not pretend the attempt succeeded. Whether it actually registers still depends on Train at Home, the network and the project at that moment.",
          "다시 시도합니다. Agent는 공식 앱에서 확인한 재등록 상태를 알려 주지만 성공했다고 꾸며내지는 않습니다. 실제 성공 여부는 Train at Home, 네트워크, 프로젝트 상태에 달려 있습니다.",
          "試行します。Agentは公式アプリで確認できた再登録状態を伝えますが、成功したようには見せかけません。実際に通るかはTrain at Home、通信、プロジェクトの状態次第です。",
        ]),
      ],
    ],
    related: ["iota-registration-failed", "iota-queue-not-moving", "mac-status-and-restart"],
  }),
  guide({
    slug: "iota-registration-failed",
    title: [
      "IOTA 一直提示注册失败？先查这几处，别急着重装",
      "IOTA 一直提示註冊失敗？先查這幾處，別急著重裝",
      "IOTA registration keeps failing? Check these before reinstalling",
      "IOTA 등록 실패가 계속되나요? 재설치 전에 이것부터 확인하세요",
      "IOTAの登録失敗が続く？再インストール前に確認したいこと",
    ],
    summary: [
      "它说明这次注册没有通过，值得比“排队中”多看一眼。但偶尔失败一次，不代表要重装整台电脑，也不代表累计收益会消失。",
      "它代表這次註冊沒有通過，值得比「排隊中」多看一眼。但偶爾失敗一次，不代表要重裝整台電腦，也不代表累計收益會消失。",
      "It means this registration attempt was rejected, so it deserves a closer look than a normal queue. One failure does not mean you need to reinstall everything, and it does not erase lifetime rewards.",
      "이번 등록이 통과되지 않았다는 뜻이므로 일반 대기보다 한 번 더 확인할 필요가 있습니다. 가끔 한 번 실패한다고 전체 재설치가 필요한 것도 아니고 누적 보상이 사라지지도 않습니다.",
      "今回の登録が通らなかった状態なので、通常の待機より少し詳しく見ます。たまに1回失敗しても、全部を再インストールする必要も、累計報酬が消えることもありません。",
    ],
    keywords: [
      "IOTA 注册失败",
      "IOTA 註冊失敗",
      "IOTA registration failed",
      "IOTA 등록 실패",
      "IOTA 登録 失敗",
    ],
    decision: {
      title: [
        "先让错误自己过一轮，连续失败再处理",
        "先讓錯誤自己過一輪，連續失敗再處理",
        "Let the next attempt run. Step in if the failure repeats",
        "다음 시도를 먼저 보세요. 실패가 반복될 때 조치하세요",
        "まず次の試行を待ち、失敗が続く時に対処",
      ],
      action: [
        "先确认 Miner ID 完整、没有多空格，再看 Train at Home 能不能正常联网。下面输入 ID 看下一次状态；如果还是同一条错误，或者程序跟着退出、崩溃，再按 [设备恢复说明](/learn/mac-status-and-restart) 处理。",
        "先確認 Miner ID 完整、沒有多空格，再看 Train at Home 能不能正常連網。下面輸入 ID 看下一次狀態；如果還是同一條錯誤，或程序跟著退出、崩潰，再依 [設備恢復說明](/learn/mac-status-and-restart) 處理。",
        "Check that the Miner ID is complete and has no extra spaces, then make sure Train at Home can connect. Enter the ID below and see what the next attempt reports. If the same error returns, or the app exits or crashes with it, use the [device recovery guide](/learn/mac-status-and-restart).",
        "Miner ID가 빠지지 않았고 불필요한 공백이 없는지 확인한 뒤 Train at Home이 정상적으로 연결되는지 보세요. 아래에 ID를 입력하고 다음 상태를 확인하세요. 같은 오류가 다시 나오거나 앱 종료·충돌이 함께 생기면 [기기 복구 안내](/learn/mac-status-and-restart)를 따르세요.",
        "Miner IDが欠けていないか、余分な空白がないかを確認し、Train at Homeが正常に通信できるかも見ます。下にIDを入力して次の結果を確認します。同じエラーが再び出る、またはアプリ終了やクラッシュが伴う場合は[デバイス復旧ガイド](/learn/mac-status-and-restart)を使います。",
      ],
    },
    compare: {
      title: l([
        "看到不同提示，大概率卡在不同地方",
        "看到不同提示，大概率卡在不同地方",
        "Different messages usually point to different problems",
        "메시지마다 막힌 곳이 다를 수 있습니다",
        "表示が違えば、止まっている場所も違います",
      ]),
      headers: l([
        "页面上的提示",
        "畫面上的提示",
        "What the page says",
        "화면의 메시지",
        "画面の表示",
      ]),
      rows: [
        [
          l(["域名解析失败", "網域解析失敗", "DNS lookup failed", "DNS 조회 실패", "DNS解決失敗"]),
          l([
            "这台电脑找不到项目地址。先看 Wi‑Fi、路由器和 DNS，不用删应用，更不用换钱包。",
            "這台電腦找不到專案網址。先看 Wi‑Fi、路由器和 DNS，不用刪應用，更不用換錢包。",
            "This computer cannot find the project address. Check Wi‑Fi, the router and DNS first. There is no reason to delete the app or change the wallet.",
            "이 컴퓨터가 프로젝트 주소를 찾지 못하고 있습니다. Wi‑Fi, 공유기, DNS를 먼저 확인하세요. 앱 삭제나 지갑 변경은 필요하지 않습니다.",
            "このPCがプロジェクトのアドレスを見つけられません。まずWi‑Fi、ルーター、DNSを確認します。アプリ削除やウォレット変更は不要です。",
          ]),
        ],
        [
          l([
            "项目接口不可达",
            "專案介面不可達",
            "Project API unreachable",
            "프로젝트 API 연결 실패",
            "プロジェクトAPI接続不可",
          ]),
          l([
            "网络能找到地址，但连接项目时失败。看看其他设备是不是也一样；网络恢复后再等下一次注册。",
            "網路能找到網址，但連線專案時失敗。看看其他設備是不是也一樣；網路恢復後再等下一次註冊。",
            "The network can reach the address, but the project connection fails. Check whether other devices are affected too, then wait for another registration after connectivity returns.",
            "주소는 찾았지만 프로젝트 연결이 실패했습니다. 다른 기기도 같은지 확인하고, 연결이 돌아온 뒤 다음 등록 결과를 기다리세요.",
            "アドレスは見つかるものの、プロジェクト接続に失敗しています。他の機器も同じか確認し、通信復旧後に次の登録結果を待ちます。",
          ]),
        ],
        [
          l([
            "Miner ID 或项目拒绝",
            "Miner ID 或專案拒絕",
            "Miner ID or project rejection",
            "Miner ID 또는 프로젝트 거부",
            "Miner IDまたはプロジェクト拒否",
          ]),
          l([
            "网络没问题时，常见原因是 ID 多空格、少了字符，或项目暂时不接受这台设备。重新复制公开 ID 再看一次，别输入私钥、助记词或 coldkey。",
            "網路沒問題時，常見原因是 ID 多空格、少了字元，或專案暫時不接受這台設備。重新複製公開 ID 再看一次，別輸入私鑰、助記詞或 coldkey。",
            "If the network is fine, check for extra spaces or missing characters in the ID, or the project may be rejecting this device for now. Copy the public ID again. Never enter a private key, seed phrase or coldkey.",
            "네트워크가 정상이라면 ID에 공백이 더 들어갔거나 글자가 빠졌는지, 또는 프로젝트가 이 기기를 잠시 거부하는지 확인하세요. 공개 ID를 다시 복사해 보세요. 개인키, 시드, coldkey는 입력하지 마세요.",
            "通信が正常なら、IDの余分な空白や欠けた文字、またはプロジェクトが一時的にこの端末を受け付けていない可能性があります。公開IDをコピーし直します。秘密鍵、シード、coldkeyは入力しません。",
          ]),
        ],
      ],
    },
    sections: [
      [
        l([
          "失败一次，和一直失败不一样",
          "失敗一次，和一直失敗不一樣",
          "One failed retry and a repeating failure are different",
          "한 번의 실패와 반복 실패는 다릅니다",
          "1回の失敗と、ずっと失敗するのは違う",
        ]),
        l([
          "先等下一次上报。下一轮恢复了，就继续跑；同样的错误反复出现，或错误一出现 Train at Home 就退出，才需要处理。没拿到日志时，页面会直接显示没数据，不会替你猜成“网络没事”。",
          "先等下一次回報。下一輪恢復了就繼續跑；同樣錯誤反覆出現，或錯誤一出現 Train at Home 就退出，才需要處理。未取得日誌時，頁面會直接顯示沒有資料，不會替你猜成「網路沒事」。",
          "Wait for the next report. If it recovers, keep going. Act when the same error repeats or Train at Home exits as soon as the error appears. When a log is missing, the page says so instead of guessing that the connection is fine.",
          "다음 보고를 기다리세요. 다음 시도에서 복구되면 계속 실행합니다. 같은 오류가 반복되거나 오류가 날 때 Train at Home이 종료되면 조치가 필요합니다. 로그가 없으면 사이트는 연결이 괜찮다고 추측하지 않고 데이터가 없다고 표시합니다.",
          "次の報告を待ちます。次の試行で復帰したら続けます。同じエラーが繰り返される、またはエラーと同時にTrain at Homeが終了する場合は対処します。ログがない時は通信正常と推測せず、データなしと表示します。",
        ]),
      ],
      [
        l([
          "先别重装，重装会把线索一起清掉",
          "先別重裝，重裝會把線索一起清掉",
          "Do not reinstall yet. It also wipes away the clues",
          "아직 재설치하지 마세요. 단서까지 지워집니다",
          "まず再インストールしない。手がかりまで消えます",
        ]),
        l([
          "Train at Home 和 Agent 先保持原样。很多失败只是短暂断网，重装以后反而看不到原来的报错，问题可能拖得更久。",
          "Train at Home 和 Agent 先保持原樣。很多失敗只是短暫斷網，重裝以後反而看不到原本的錯誤，問題可能拖得更久。",
          "Leave Train at Home and the Agent as they are. Many failures are just a short connection problem. Reinstalling can hide the original error and make a brief interruption last longer.",
          "Train at Home과 Agent를 그대로 두세요. 많은 실패는 짧은 연결 문제입니다. 재설치하면 원래 오류가 사라져 문제를 더 오래 끌 수 있습니다.",
          "Train at HomeとAgentはそのままにします。短い通信障害のことも多く、再インストールすると元のエラーが見えなくなり、長引くことがあります。",
        ]),
      ],
      [
        l([
          "恢复了，会先看到什么？",
          "恢復了，會先看到什麼？",
          "What happens when it recovers?",
          "복구되면 무엇부터 보이나요?",
          "復旧すると、まず何が変わる？",
        ]),
        l([
          "先看到设备一直有回应，“注册失败”消失，然后变成排队、初始化或训练。程序重新跑起来还不算已经赚到钱；真正有收益，要再等官方记上账。",
          "先看到設備一直有回應，「註冊失敗」消失，然後變成排隊、初始化或訓練。程序重新跑起來還不算已經賺到錢；真正有收益，要再等官方記上帳。",
          "The device should keep responding, the failure message should clear and the state should move to queued, initializing or training. Starting again is not a reward yet. Wait for the official record before calling it earned.",
          "기기 응답이 계속되고 등록 실패가 사라지며 대기, 초기화, 학습 상태로 넘어가야 합니다. 다시 실행된 것만으로 보상이 생긴 것은 아니며 공식 정산 기록을 기다려야 합니다.",
          "端末の応答が続き、登録失敗が消え、待機・初期化・学習へ進むことを確認します。再起動しただけでは報酬ではなく、公式の記帳を待ちます。",
        ]),
      ],
    ],
    questions: [
      [
        l([
          "注册失败以后，累计收益会清零吗？",
          "註冊失敗以後，累計收益會歸零嗎？",
          "Will a failed registration reset lifetime rewards?",
          "등록 실패 후 누적 보상이 0이 되나요?",
          "登録失敗で累計報酬は0になる？",
        ]),
        l([
          "不会。累计收益是以前已经记上的总数；这次失败只是让当前这一轮暂时进不了训练。一次注册失败不会把以前赚到的记录删掉。",
          "不會。累計收益是以前已經記上的總數；這次失敗只是讓目前這一輪暫時進不了訓練。一次註冊失敗不會把以前賺到的紀錄刪掉。",
          "No. Lifetime rewards are totals already recorded in the past. This failure only keeps the current round from entering training for now. It does not delete earlier earnings.",
          "아니요. 누적 보상은 지금까지 기록된 합계입니다. 이번 실패는 현재 라운드가 잠시 학습에 들어가지 못한다는 뜻일 뿐이며 이전 보상 기록을 지우지 않습니다.",
          "いいえ。累計報酬はこれまで記録された合計です。今回の失敗は現在のラウンドが一時的に学習へ入れないだけで、以前の記録を消すものではありません。",
        ]),
      ],
      [
        l([
          "查到这里还不行，什么时候找官方？",
          "查到這裡還不行，什麼時候找官方？",
          "When should I ask the IOTA project for help?",
          "여기까지 확인해도 안 되면 언제 공식 지원에 문의해야 하나요?",
          "ここまで見ても直らない時、いつ公式へ聞く？",
        ]),
        l([
          "网络、Miner ID 和公开 hotkey 都确认过了，同一条错误还在，或者 Train at Home 里出现了这个页面看不到的错误，再把时间、版本、轮次和去掉隐私信息的日志发给 Macrocosmos。",
          "網路、Miner ID 和公開 hotkey 都確認過了，同一條錯誤還在，或 Train at Home 裡出現這個頁面看不到的錯誤，再把時間、版本、輪次和去掉隱私資訊的日誌發給 Macrocosmos。",
          "If the connection, Miner ID and public hotkey are confirmed but the same error remains, or Train at Home shows an error this page cannot see, send Macrocosmos the time, version, run and logs with private information removed.",
          "연결, Miner ID, 공개 hotkey를 확인했는데도 같은 오류가 계속되거나 Train at Home에 이 페이지에서 볼 수 없는 오류가 있다면 시각, 버전, 런, 개인정보를 지운 로그를 Macrocosmos에 보내 확인하세요.",
          "通信、Miner ID、公開hotkeyを確認しても同じエラーが続く、またはこの画面にないエラーがTrain at Homeにある場合、時刻、バージョン、ラウンド、個人情報を除いたログをMacrocosmosへ送ります。",
        ]),
      ],
    ],
    related: [
      "iota-registration-expired",
      "mac-status-and-restart",
      "iota-online-no-rewards-diagnosis",
    ],
  }),
  guide({
    slug: "iota-queue-not-moving",
    title: [
      "IOTA 一直排队不动，是卡住了吗？先看这三个状态",
      "IOTA 一直排隊不動，是卡住了嗎？先看這三個狀態",
      "IOTA queue is not moving. Is it stuck? Start with these three checks",
      "IOTA 대기 순번이 계속 그대로인가요? 이 세 가지부터 확인하세요",
      "IOTAの待機順位が動かない。止まった？まず3つを確認",
    ],
    summary: [
      "名次不动，有时只是还没轮到你，有时才是本机已经出问题。先看设备还连不连、训练程序还在不在，再看看排队信息是不是已经变旧。",
      "名次不動，有時只是還沒輪到你，有時才是本機已經出問題。先看設備還連不連、訓練程序還在不在，再看看排隊資訊是不是已經變舊。",
      "An unchanged rank can simply mean your turn has not come, or the local worker may have stopped. Check whether the device still responds, the training process is running and the queue information is still recent.",
      "순번이 그대로인 것은 아직 차례가 오지 않았기 때문일 수도 있고, 로컬 학습 프로그램이 멈춰서일 수도 있습니다. 기기가 계속 응답하는지, 학습 프로그램이 실행 중인지, 대기 정보가 최신인지 확인하세요.",
      "順位が動かないのは、まだ順番が来ていないだけのことも、ローカルの学習プロセスが止まったせいのこともあります。端末の応答、学習プロセスの実行、待機情報の新しさを確認します。",
    ],
    keywords: [
      "IOTA 排队 不动",
      "IOTA 排隊 不動",
      "IOTA queue not moving",
      "IOTA 대기 순번 안 움직임",
      "IOTA 待機列 動かない",
    ],
    decision: {
      title: [
        "程序还好好跑着，就先等；程序没了，才处理",
        "程序還好好跑著，就先等；程序沒了，才處理",
        "If the worker is still running, wait. If it is gone, fix it",
        "학습 프로그램이 살아 있으면 기다리고, 사라졌을 때만 조치하세요",
        "ワーカーが動いているなら待ち、消えていたら対処",
      ],
      action: [
        "在下面输入 Miner ID，再去 [设备页](/machines) 看一眼最近心跳和训练程序。设备还在回应、状态是 queued、程序也在跑，就继续等。只有程序已经停止、崩溃，或被项目移出时，才恢复一次。",
        "在下面輸入 Miner ID，再到 [設備頁](/machines) 看一眼最近心跳和訓練程序。設備還在回應、狀態是 queued、程序也在跑，就繼續等。只有程序已經停止、崩潰，或被專案移出時，才恢復一次。",
        "Enter the Miner ID below, then check the latest heartbeat and worker state in [My devices](/machines). Keep waiting if the device still responds, the state is queued and the worker is running. Recover once only when the worker has stopped, crashed or been removed by the project.",
        "아래에 Miner ID를 입력하고 [내 기기](/machines)에서 최근 하트비트와 학습 프로세스를 확인하세요. 기기가 응답하고 queued 상태이며 프로세스도 실행 중이라면 계속 기다리세요. 프로세스가 중지·충돌했거나 프로젝트에서 제외됐을 때만 한 번 복구하세요.",
        "下にMiner IDを入力し、[デバイス画面](/machines)で最新の応答と学習プロセスを確認します。端末が応答し、queuedでプロセスも動いていれば待ちます。停止・クラッシュ・プロジェクトからの除外がある時だけ1回復旧します。",
      ],
    },
    compare: {
      title: l([
        "同样是不动，其实是三种情况",
        "同樣是不動，其實是三種情況",
        "The same frozen rank can mean three different things",
        "똑같이 멈춘 순번에도 세 가지 상황이 있습니다",
        "同じ不動でも、3つの状況があります",
      ]),
      headers: l([
        "屏幕上的组合",
        "畫面上的組合",
        "What you see together",
        "화면에서 함께 보이는 것",
        "画面で一緒に見えるもの",
      ]),
      rows: [
        [
          l([
            "新鲜名次 + 心跳 + worker 运行",
            "新鮮名次 + 心跳 + worker 執行",
            "Fresh rank + heartbeat + running worker",
            "최신 순번 + 하트비트 + 실행 중 워커",
            "新しい順位 + 応答 + 実行中ワーカー",
          ]),
          l([
            "排在你前面的人还没结束，继续等就行。名次暂时不变，不等于程序坏了。",
            "排在你前面的人還沒結束，繼續等就行。名次暫時不變，不等於程序壞了。",
            "The people ahead of you simply have not finished. Keep waiting. A frozen rank does not mean the worker failed.",
            "앞선 사용자가 아직 끝나지 않은 정상 대기입니다. 계속 기다리세요. 순번이 잠시 그대로인 것은 프로세스 고장이 아닙니다.",
            "前の人がまだ終わっていない通常待機です。待ち続けます。順位が一時的に同じでもプロセス故障ではありません。",
          ]),
        ],
        [
          l([
            "旧名次 + 新心跳 + worker 运行",
            "舊名次 + 新心跳 + worker 執行",
            "Old rank + fresh heartbeat + running worker",
            "오래된 순번 + 최신 하트비트 + 실행 워커",
            "古い順位 + 新しい応答 + 実行中ワーカー",
          ]),
          l([
            "设备还在正常报平安，只是排队数字还没刷新。先看训练状态，别急着重启。",
            "設備還在正常回報，只是排隊數字還沒刷新。先看訓練狀態，別急著重啟。",
            "The device is still checking in, but the queue number has not refreshed. Check the training state before restarting.",
            "기기는 정상 응답 중인데 대기 숫자만 아직 갱신되지 않았습니다. 재시작하기 전에 학습 상태를 보세요.",
            "端末は正常に応答中で、順位だけがまだ更新されていません。再起動前に学習状態を確認します。",
          ]),
        ],
        [
          l([
            "旧名次 + 心跳中断或 worker 停止",
            "舊名次 + 心跳中斷或 worker 停止",
            "Old rank + missing heartbeat or stopped worker",
            "오래된 순번 + 하트비트 중단·워커 중지",
            "古い順位 + 応答途切れ・ワーカー停止",
          ]),
          l([
            "这时候旧名次已经不可信了，本机确实出问题。先把 Agent 和训练程序恢复起来。",
            "這時候舊名次已經不可信了，本機確實出問題。先把 Agent 和訓練程序恢復起來。",
            "At this point the old rank is no longer trustworthy and the local setup needs attention. Restore the Agent and training process first.",
            "이때는 이전 순번을 믿을 수 없고 로컬 설정에 문제가 있습니다. Agent와 학습 프로세스를 먼저 복구하세요.",
            "この時点で古い順位は信用できず、ローカル側に問題があります。Agentと学習プロセスを先に復旧します。",
          ]),
        ],
      ],
    },
    sections: [
      [
        l([
          "排队数字也会过期",
          "排隊數字也會過期",
          "A queue number can become stale",
          "대기 숫자도 오래될 수 있습니다",
          "待機順位の数字も古くなります",
        ]),
        l([
          "如果这个数字已经超过五分钟没更新，它可能只是之前留下的。先看旁边的时间，再结合心跳和程序状态判断；别把五分钟前的排队当成现在还在排队。",
          "如果這個數字已經超過五分鐘沒更新，它可能只是之前留下的。先看旁邊的時間，再結合心跳和程序狀態判斷；別把五分鐘前的排隊當成現在還在排隊。",
          "If the number has not updated for more than five minutes, it may be left over from earlier. Read the timestamp and compare it with the heartbeat and worker state instead of treating an old queue as the present state.",
          "숫자가 5분 넘게 갱신되지 않았다면 이전 기록일 수 있습니다. 옆의 시각, 하트비트, 프로세스 상태를 함께 보고 이전 대기를 현재 상태로 오해하지 마세요.",
          "5分以上更新されていない数字は、以前の記録かもしれません。時刻、応答、プロセス状態を合わせて見て、古い待機を現在の状態と勘違いしないようにします。",
        ]),
      ],
      [
        l([
          "为什么没有一不动就提醒？",
          "為什麼沒有不動就馬上提醒？",
          "Why does the alert wait before saying the queue is stuck?",
          "순번이 멈췄다고 바로 알리지 않는 이유는?",
          "動かないとすぐ通知しないのは？",
        ]),
        l([
          "因为名次停几分钟很常见，马上提醒只会让人乱重启。Pro 会等同一个名次持续大约二十分钟，并确认最近的记录还是新的，才提醒你；正常排队或历史不够时不会吓你。",
          "因為名次停幾分鐘很常見，馬上提醒只會讓人亂重啟。Pro 會等同一個名次持續大約二十分鐘，並確認最近紀錄還是新的，才提醒你；正常排隊或歷史不夠時不會嚇你。",
          "A rank can stay the same for minutes without a problem, and an immediate alert would encourage needless restarts. The Pro alert waits for the same rank to last about 20 minutes and checks that the latest record is still recent. Ordinary waiting or missing history stays quiet.",
          "순번이 몇 분 그대로인 것은 흔하므로 바로 알리면 불필요한 재시작만 늘어납니다. Pro 알림은 같은 순번이 약 20분 지속되고 최근 기록도 충분히 새로울 때만 알립니다. 정상 대기나 기록 부족은 알리지 않습니다.",
          "順位が数分同じなのは普通で、すぐ通知すると不要な再起動を招きます。Pro通知は同じ順位が約20分続き、最新記録も新しい場合だけ知らせます。通常待機や履歴不足では通知しません。",
        ]),
      ],
      [
        l([
          "重启不会让你插队",
          "重啟不會讓你插隊",
          "Restarting will not move you up the queue",
          "재시작해도 대기 순서가 앞당겨지지 않습니다",
          "再起動しても順番が早くなるわけではありません",
        ]),
        l([
          "它不会改变官方怎么分配任务。只有程序停止、崩溃、注册一直失败，或网络和心跳都恢复了仍然回不到状态时，才认真做一次恢复，并记下前后发生了什么。",
          "它不會改變官方怎麼分配任務。只有程序停止、崩潰、註冊一直失敗，或網路和心跳都恢復了仍然回不到狀態時，才認真做一次恢復，並記下前後發生什麼。",
          "It does not change how the project assigns tasks. Do one careful recovery only after a stopped worker, crash or repeated registration failure, or when the device still cannot return to a state after its heartbeat recovers. Note what happened before and after.",
          "공식 작업 배정 방식은 바뀌지 않습니다. 프로세스 중지, 충돌, 등록 실패 반복이 있거나 하트비트와 연결이 돌아온 뒤에도 상태로 돌아가지 않을 때만 한 번 신중히 복구하고 전후 상황을 기록하세요.",
          "公式のタスク配分は変わりません。プロセス停止、クラッシュ、登録失敗の反復、または応答と通信が戻っても状態に戻らない時だけ、前後を記録して1回慎重に復旧します。",
        ]),
      ],
    ],
    questions: [
      [
        l([
          "全网明明有空位，为什么还没轮到我？",
          "全網明明有空位，為什麼還沒輪到我？",
          "The network shows open slots. Why am I still queued?",
          "네트워크에 빈자리가 보이는데 왜 아직 제 차례가 아닌가요?",
          "全体に空きがあるのに、なぜまだ待機中？",
        ]),
        l([
          "那个数字是所有任务加在一起，不是专门留给你的空位。不同任务要的设备、数据和要求不一样，所以有空位也不代表马上能进。",
          "那個數字是所有任務加在一起，不是專門留給你的空位。不同任務要的設備、資料和要求不一樣，所以有空位也不代表馬上能進。",
          "That number combines openings across many runs. It is not a slot reserved for your device. Different runs require different hardware and data, so an opening somewhere does not mean your turn is next.",
          "그 숫자는 여러 런의 빈자리를 합친 것이며 내 기기 몫으로 남겨 둔 자리가 아닙니다. 런마다 요구하는 기기와 데이터가 달라서 빈자리가 있다고 바로 들어갈 수 있는 것은 아닙니다.",
          "その数字は複数runの空きを合わせたもので、自分の端末用に空いている枠ではありません。runごとに必要な機器やデータが違うため、空きがあってもすぐ入れるとは限りません。",
        ]),
      ],
      [
        l([
          "排队名次为什么会突然后退？",
          "排隊名次為什麼會突然後退？",
          "Why can the queue position suddenly move backward?",
          "대기 순번이 갑자기 뒤로 갈 수 있나요?",
          "待機順位が急に後ろへ戻るのは？",
        ]),
        l([
          "重新注册、重新连线，或者同时排队的人发生变化，都可能让官方返回一个新名次。先看它接下来还会不会继续变，不用拿一次变化判断设备坏了。",
          "重新註冊、重新連線，或同時排隊的人發生變化，都可能讓官方回傳一個新名次。先看它接下來還會不會繼續變，不用拿一次變化判斷設備壞了。",
          "Re-registration, reconnection or changes among other participants can produce a new rank. Watch whether it continues to change instead of treating one move as proof that the device is broken.",
          "재등록, 재연결, 다른 참가자 변화로 공식 순번이 새로 바뀔 수 있습니다. 한 번의 변화로 기기 고장을 판단하지 말고 이후에도 계속 바뀌는지 보세요.",
          "再登録、再接続、他の参加者の変化で公式順位が新しく返ることがあります。1回の変化で故障と決めず、その後も変わり続けるかを見ます。",
        ]),
      ],
    ],
    related: [
      "iota-online-no-rewards-diagnosis",
      "iota-stuck-initializing",
      "mac-status-and-restart",
    ],
  }),
  guide({
    slug: "iota-stuck-initializing",
    title: [
      "IOTA 一直显示 initializing，要等多久？",
      "IOTA 一直顯示 initializing，要等多久？",
      "IOTA is stuck on initializing. How long should you wait?",
      "IOTA가 계속 initializing이면 얼마나 기다려야 하나요?",
      "IOTAがinitializingのまま。いつまで待つ？",
    ],
    summary: [
      "这个状态表示 IOTA 正在准备训练。刚进入时等一下很正常；一直不出来、时间不再变化，或者同时出现报错和程序退出，才需要处理。",
      "這個狀態代表 IOTA 正在準備訓練。剛進入時等一下很正常；一直不出來、時間不再變化，或同時出現報錯和程序退出，才需要處理。",
      "The app is preparing for training. It is normal to wait when initializing has just started. Act only when it stays there without progress, or when an error or app exit appears at the same time.",
      "IOTA가 학습을 준비하고 있다는 뜻입니다. 막 시작했다면 기다리는 것이 정상입니다. 시간이 더 이상 바뀌지 않거나 오류와 앱 종료가 함께 나타날 때만 조치하세요.",
      "IOTAが学習準備をしている状態です。始まったばかりなら待つのは普通です。時刻が進まず、エラーやアプリ終了が同時に起きた場合に対処します。",
    ],
    keywords: [
      "IOTA initializing 很久",
      "IOTA initializing 很久",
      "IOTA stuck initializing",
      "IOTA initializing 지속",
      "IOTA initializing 長い",
    ],
    decision: {
      title: [
        "先看它有没有继续往前走",
        "先看它有沒有繼續往前走",
        "First see whether it is still making progress",
        "먼저 계속 진행 중인지 확인하세요",
        "まず、進み続けているか確認",
      ],
      action: [
        "先记下第一次看到的时间和当前轮次，过几分钟再看一次。时间还在更新、设备也有回应，就继续等；如果时间一直不变，同时又有崩溃、注册失败或程序退出，再去 [设备页](/machines) 处理。",
        "先記下第一次看到的時間和目前輪次，過幾分鐘再看一次。時間還在更新、設備也有回應，就繼續等；如果時間一直不變，同時又有崩潰、註冊失敗或程序退出，再到 [設備頁](/machines) 處理。",
        "Note when you first saw it and the current run, then check again in a few minutes. Keep waiting while the time advances and the device still responds. If it stops advancing and a crash, registration failure or app exit also appears, use [My devices](/machines).",
        "처음 본 시각과 현재 런을 적고 몇 분 뒤 다시 확인하세요. 시각이 계속 갱신되고 기기도 응답하면 기다립니다. 시각이 멈춘 상태에서 충돌·등록 실패·앱 종료가 함께 나타나면 [내 기기](/machines)에서 처리하세요.",
        "最初に見た時刻と現在のラウンドを控え、数分後にもう一度確認します。時刻が進み、端末も応答する間は待ちます。時刻が止まり、クラッシュ・登録失敗・アプリ終了も重なる場合は[デバイス画面](/machines)で処理します。",
      ],
    },
    compare: {
      title: l([
        "看到初始化，先看这三件事",
        "看到初始化，先看這三件事",
        "While it initializes, watch these three things",
        "초기화 중에는 이 세 가지를 보세요",
        "初期化中は、この3つを見る",
      ]),
      headers: l([
        "你现在看到的",
        "你現在看到的",
        "What you see",
        "화면에 보이는 것",
        "画面に見えるもの",
      ]),
      rows: [
        [
          l([
            "阶段时间变化",
            "階段時間變化",
            "Stage time changes",
            "단계 시각 변화",
            "段階の時刻変化",
          ]),
          l([
            "时间一直在变，说明它还在往前走。继续观察，不用催它。",
            "時間一直在變，代表它還在往前走。繼續觀察，不用催它。",
            "The time keeps moving, so it is still making progress. Keep watching and do not rush it.",
            "시간이 계속 바뀌면 아직 진행 중입니다. 지켜보고 조급하게 건드리지 마세요.",
            "時刻が進み続けるなら処理中です。そのまま観察し、急かさないようにします。",
          ]),
        ],
        [
          l([
            "心跳持续但阶段停滞",
            "心跳持續但階段停滯",
            "Heartbeat continues, stage stalls",
            "하트비트는 계속, 단계는 정체",
            "応答は継続、段階は停滞",
          ]),
          l([
            "设备还在回应，但这一步停住了。先看日志有没有新内容，不要因为收益还是 0 就重启。",
            "設備還在回應，但這一步停住了。先看日誌有沒有新內容，不要因為收益仍是 0 就重啟。",
            "The device still responds, but this step has stopped. Check whether the log is still moving; zero rewards alone do not justify a restart.",
            "기기는 응답하지만 이 단계에서 멈췄습니다. 로그가 계속 바뀌는지 확인하고, 보상이 0이라는 이유만으로 재시작하지 마세요.",
            "端末は応答していますが、この段階で止まっています。ログに新しい内容があるか確認し、報酬0だけで再起動しません。",
          ]),
        ],
        [
          l([
            "心跳中断或 worker 退出",
            "心跳中斷或 worker 退出",
            "Heartbeat missing or worker exits",
            "하트비트 중단·워커 종료",
            "応答途切れ・ワーカー終了",
          ]),
          l([
            "这时本机已经没有正常回应了。先把连接和训练程序恢复起来，再看会不会重新初始化。",
            "這時本機已經沒有正常回應了。先把連線和訓練程序恢復起來，再看會不會重新初始化。",
            "The local setup is no longer responding normally. Restore the connection and training process, then see whether initialization starts again.",
            "이제 로컬 환경이 정상 응답하지 않습니다. 연결과 학습 프로세스를 먼저 복구한 뒤 초기화가 다시 시작되는지 보세요.",
            "ローカル環境が正常に応答していません。接続と学習プロセスを先に復旧し、初期化が再開するか確認します。",
          ]),
        ],
      ],
    },
    sections: [
      [
        l([
          "別盯著同一句話數秒",
          "別盯著同一句話數秒",
          "Do not judge by staring at the same label",
          "같은 문구만 초 단위로 보지 마세요",
          "同じ表示を秒単位で見ない",
        ]),
        l([
          "页面会自己刷新，所以看到很多次 initializing 很正常。真正要看的是旁边的时间有没有往前走，以及日志里有没有新内容。时间都没变，就再等等；完全没时间信息时，先别猜。",
          "頁面會自己刷新，所以看到很多次 initializing 很正常。真正要看的是旁邊的時間有沒有往前走，以及日誌裡有沒有新內容。時間都沒變，就再等等；完全沒有時間資訊時，先別猜。",
          "The page refreshes on its own, so seeing initializing repeatedly is normal. Check whether the nearby time advances and whether new log lines appear. If neither changes, wait a little longer; if there is no time information, do not guess.",
          "페이지는 스스로 새로고침되므로 initializing이 여러 번 보이는 것은 정상입니다. 옆의 시각이 앞으로 가는지, 로그에 새 내용이 있는지 확인하세요. 둘 다 바뀌지 않으면 조금 더 기다리고, 시각 정보가 없으면 추측하지 마세요.",
          "画面は自動更新されるため、initializingが何度も表示されるのは正常です。近くの時刻が進むか、ログに新しい行があるかを見ます。どちらも変わらなければもう少し待ち、時刻情報がなければ推測しません。",
        ]),
      ],
      [
        l([
          "看到 404 或 4xx，不代表账号被封",
          "看到 404 或 4xx，不代表帳號被封",
          "A 404 or 4xx does not mean your account was banned",
          "404나 4xx가 계정 정지라는 뜻은 아닙니다",
          "404や4xxでも、アカウント停止とは限りません",
        ]),
        l([
          "它可能只是模型文件、任务资源或项目服务短暂出了问题。把页面、时间、当前轮次和完整报错记下来，再找项目确认。别因为这个数字就换钱包、重建 Miner ID 或反复重装。",
          "它可能只是模型檔、任務資源或專案服務短暫出了問題。把頁面、時間、目前輪次和完整報錯記下來，再找專案確認。別因為這個數字就換錢包、重建 Miner ID 或反覆重裝。",
          "It can come from a temporary problem with model files, run resources or the project service. Note the page, time, current run and full error, then check with the project. Do not change wallets, recreate the Miner ID or reinstall repeatedly because of the number alone.",
          "모델 파일, 런 리소스, 프로젝트 서비스의 일시적 문제일 수 있습니다. 화면, 시각, 현재 런, 전체 오류를 적은 뒤 프로젝트에 확인하세요. 숫자 하나 때문에 지갑 변경, Miner ID 재생성, 반복 재설치를 하지 마세요.",
          "モデルファイル、runリソース、プロジェクトサービスの一時的な問題のこともあります。画面、時刻、現在のラウンド、完全なエラーを控えてからプロジェクトへ確認します。数字だけでウォレット変更、Miner ID再作成、再インストールを繰り返しません。",
        ]),
      ],
      [
        l([
          "怎樣算恢復成功？",
          "怎樣算恢復成功？",
          "When is it actually working again?",
          "어떤 상태면 복구된 건가요?",
          "復旧したと言えるのは？",
        ]),
        l([
          "先看到训练程序重新跑、状态时间继续往前走，才算这台电脑恢复正常。之后能不能进入训练、什么时候有收益，还要看官方分配，没人能保证几分钟内到账。",
          "先看到訓練程序重新跑、狀態時間繼續往前走，才算這台電腦恢復正常。之後能不能進入訓練、什麼時候有收益，還要看官方分配，沒人能保證幾分鐘內到帳。",
          "The computer is working again only after the training process runs and the state time advances. Whether it enters training and when a reward arrives are later decisions from the project, and nobody can promise them within a set number of minutes.",
          "학습 프로세스가 다시 실행되고 상태 시각이 계속 앞으로 가야 컴퓨터가 정상으로 돌아온 것입니다. 이후 학습 진입과 보상 시점은 프로젝트가 정하며 몇 분 안에 보장할 수 없습니다.",
          "学習プロセスが再実行され、状態時刻が進んで初めてPCが正常に戻ったと言えます。その後の学習開始や報酬の時期はプロジェクト次第で、数分以内とは保証できません。",
        ]),
      ],
    ],
    questions: [
      [
        l([
          "初始化的时候 CPU 很高，是不是坏了？",
          "初始化的時候 CPU 很高，是不是壞了？",
          "CPU is high while initializing. Is something wrong?",
          "초기화 중 CPU가 높으면 문제인가요?",
          "初期化中にCPUが高いのは故障？",
        ]),
        l([
          "很多准备和解压阶段都会吃 CPU，不一定坏了。高 CPU 也不等于正在赚钱，还是要看时间有没有前进、有没有算力，以及日志有没有继续更新。",
          "很多準備和解壓階段都會吃 CPU，不一定壞了。高 CPU 也不等於正在賺錢，還是要看時間有沒有前進、有沒有算力，以及日誌有沒有繼續更新。",
          "CPU often rises while data is being prepared or unpacked. That does not mean the app has failed, but it also does not mean you are earning. Check whether the time moves, throughput appears and the log keeps updating.",
          "자료 준비나 압축 해제 중에는 CPU가 높아질 수 있으며 고장은 아닐 수 있습니다. 하지만 CPU가 높다고 수익이 나는 것도 아니므로 시각과 처리량, 로그가 계속 갱신되는지 확인하세요.",
          "データ準備や展開中はCPUが高くなることがあり、故障とは限りません。ただしCPUが高いから報酬が出ているわけでもないので、時刻、処理量、ログの更新を確認します。",
        ]),
      ],
      [
        l([
          "到底等多久才算太久？",
          "到底等多久才算太久？",
          "How long is too long?",
          "얼마나 오래 기다려야 너무 긴 건가요?",
          "どのくらい待つと長すぎる？",
        ]),
        l([
          "不同轮次准备的内容不一样，官方没有一个适用于所有情况的固定分钟数。所以这里不会给你瞎编倒计时，只会告诉你时间有没有动、有没有明确报错。",
          "不同輪次準備的內容不一樣，官方沒有一個適用所有情況的固定分鐘數。所以這裡不會給你亂編倒數，只會告訴你時間有沒有動、有沒有明確報錯。",
          "Runs prepare different amounts of data, and the project does not provide one fixed time limit for every case. This page will not invent a countdown. It shows whether the time is moving and whether a specific error appears.",
          "런마다 준비하는 양이 달라 모든 경우에 맞는 공식 고정 시간은 없습니다. 그래서 이 페이지는 남은 시간을 지어내지 않고 시각이 움직이는지, 명확한 오류가 있는지만 알려 줍니다.",
          "runごとに準備量が違い、すべてに当てはまる公式の固定時間はありません。この画面は残り時間を作らず、時刻が動くか、明確なエラーがあるかだけを示します。",
        ]),
      ],
    ],
    related: [
      "iota-queue-not-moving",
      "mac-status-and-restart",
      "iota-online-no-rewards-diagnosis",
    ],
  }),
];
