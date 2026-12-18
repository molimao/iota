import AuthenticationServices
import CryptoKit
import os
import Security
import StoreKit
import SwiftUI
import UserNotifications

private let accountLog = Logger(subsystem: "site.iotahome.watch", category: "account")

struct BntWorkerHistory: Decodable {
    struct Sample: Decodable {
        let at: Double
        struct Worker: Decodable {
            let name: String
            let hashrate: Double?
        }
        let workers: [Worker]
    }
    let samples: [Sample]
}

private struct AccountSession: Codable {
    let access_token: String
    let refresh_token: String
}

private struct MobileProfile: Decodable {
    let id: UUID
    let email: String?
    let pro: Bool
    let source: String?
    let periodEnd: Double?
    let purchaseReady: Bool
    let deletionProvider: String?
}

enum AccountError: Error {
    case request(Int, String?), unavailable, otherAccount, invalidLogin
}

private enum AccountAPI {
    struct Authorization: Decodable { let url: URL }
    struct LoginOptions: Decodable { let apple: Bool }
    struct Empty: Codable {}
    struct ErrorBody: Decodable { let error: String? }
    struct WebsiteAddresses: Decodable { let addresses: [ProjectBoard.Entry] }

    static func request<T: Decodable>(_ path: String, token: String? = nil,
                                      body: [String: String]? = nil) async throws -> T {
        try await request(path, token: token, encodedBody: body.map { try JSONEncoder().encode($0) })
    }

    static func request<T: Decodable, B: Encodable>(_ path: String, token: String? = nil,
                                                    payload: B) async throws -> T {
        try await request(path, token: token, encodedBody: try JSONEncoder().encode(payload))
    }

    private static func request<T: Decodable>(_ path: String, token: String? = nil,
                                              encodedBody: Data?) async throws -> T {
        guard let origin = MobileEndpoint.origin else { throw AccountError.unavailable }
        var request = URLRequest(url: origin.appending(path: "/api/mobile/v1/\(path)"), timeoutInterval: 20)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let encodedBody {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = encodedBody
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let status = (response as? HTTPURLResponse)?.statusCode, (200..<300).contains(status) else {
            let code = (try? JSONDecoder().decode(ErrorBody.self, from: data))?.error
            throw AccountError.request((response as? HTTPURLResponse)?.statusCode ?? 0, code)
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    static func verifier() -> String {
        (UUID().uuidString + UUID().uuidString).replacingOccurrences(of: "-", with: "").lowercased()
    }

    static func challenge(_ verifier: String) -> String {
        Data(SHA256.hash(data: Data(verifier.utf8))).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}

private struct GoogleAttempt: Codable {
    var verifier: String
    var forDeletion: Bool
    var startedAt: Date
}

private enum GoogleAttemptStore {
    static let key = "iota.google-login-attempt"
    private static let lifetime: TimeInterval = 15 * 60

    static func load() -> GoogleAttempt? {
        guard let data = UserDefaults.standard.data(forKey: key),
              let attempt = try? JSONDecoder().decode(GoogleAttempt.self, from: data),
              Date().timeIntervalSince(attempt.startedAt) < lifetime else {
            UserDefaults.standard.removeObject(forKey: key)
            return nil
        }
        return attempt
    }

    static func save(_ attempt: GoogleAttempt?) {
        guard let attempt, let data = try? JSONEncoder().encode(attempt) else {
            UserDefaults.standard.removeObject(forKey: key)
            return
        }
        UserDefaults.standard.set(data, forKey: key)
    }
}

private enum AccountKeychain {
    static var query: [String: Any] { [kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Bundle.main.bundleIdentifier ?? "site.iotahome.watch",
        kSecAttrAccount as String: "account-session"] }

    static func load() -> AccountSession? {
        var item = query
        item[kSecReturnData as String] = true
        var value: CFTypeRef?
        guard SecItemCopyMatching(item as CFDictionary, &value) == errSecSuccess, let data = value as? Data else { return nil }
        return try? JSONDecoder().decode(AccountSession.self, from: data)
    }

    static func save(_ session: AccountSession?) throws {
        guard let session else { SecItemDelete(query as CFDictionary); return }
        let data = try JSONEncoder().encode(session)
        let result = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if result == errSecSuccess { return }
        guard result == errSecItemNotFound else { throw AccountError.unavailable }
        var item = query
        item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw AccountError.unavailable }
    }
}

@MainActor @Observable
final class MobileAccount {
    static let products = ["site.iotahome.watch.pro.monthly", "site.iotahome.watch.pro.yearly"]
    private var session = AccountKeychain.load()
    private(set) fileprivate var profile: MobileProfile?
    var accountID: UUID? { profile?.id }
    var hasStoredSession: Bool { session != nil }
    var isPro: Bool { profile?.pro == true }
    private(set) var pushRequested = UserDefaults.standard.bool(forKey: "interruptionPushRequested")
    private(set) var pushReady = false
    private(set) var pushError = false
    private var registeredPushToken = UserDefaults.standard.string(forKey: "interruptionPushToken")

    private var pushEnvironment: String {
        #if DEBUG
        "sandbox"
        #else
        "production"
        #endif
    }

    func enablePush(_ push: InterruptionPush) async {
        guard profile?.pro == true, await push.requestPermission() else { return }
        pushRequested = true
        UserDefaults.standard.set(true, forKey: "interruptionPushRequested")
        push.register()
        if let token = push.token { await registerPush(token) }
    }

    func registerPush(_ token: String) async {
        guard pushRequested, profile?.pro == true,
              !(pushReady && registeredPushToken == token) else { return }
        do {
            let _: AccountAPI.Empty = try await authenticated("push/register", body: ["token": token, "environment": pushEnvironment])
            if let old = registeredPushToken, old != token {
                let _: AccountAPI.Empty = try await authenticated("push/unregister", body: ["token": old, "environment": pushEnvironment])
            }
            registeredPushToken = token
            UserDefaults.standard.set(token, forKey: "interruptionPushToken")
            pushReady = true
            pushError = false
        } catch { pushError = true }
    }

    func disablePush() async {
        do {
            if let token = registeredPushToken {
                let _: AccountAPI.Empty = try await authenticated("push/unregister", body: ["token": token, "environment": pushEnvironment])
            }
            clearPush()
        } catch { pushError = true }
    }

    private func clearPush() {
        registeredPushToken = nil
        pushRequested = false
        pushReady = false
        pushError = false
        UserDefaults.standard.removeObject(forKey: "interruptionPushToken")
        UserDefaults.standard.removeObject(forKey: "interruptionPushRequested")
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
    }

    private(set) var websiteAddresses: [ProjectBoard.Entry] = []
    private(set) var websiteAddressError = false
    private(set) var products: [Product] = []
    private(set) var loadingProducts = false
    private(set) var productIssue: String?
    private let profileLoadFailure = "暂时读不到账号状态，请下拉刷新重试。"
    private(set) var busy = false
    private(set) var purchasePending = false
    private(set) var message: String?
    private(set) var appleLoginAvailable = false
    private var pendingGoogle: GoogleAttempt? = GoogleAttemptStore.load()
    private(set) var googleLoginInProgress = GoogleAttemptStore.load() != nil
    private var googleAttemptID = 0
    var canPurchase: Bool { profile?.pro == false && profile?.purchaseReady == true }

    func loadLoginOptions() async {
        let options: AccountAPI.LoginOptions? = try? await AccountAPI.request("auth/options")
        appleLoginAvailable = options?.apple ?? false
    }

    func authorizeGoogle(open: (URL) -> Void) async {
        guard !googleLoginInProgress, !busy else { return }
        // A second tap replaces the verifier while Safari is still finishing the first page.
        googleAttemptID += 1
        let attemptID = googleAttemptID
        googleLoginInProgress = true
        message = nil
        do {
            try await openGoogle(open: open, forDeletion: false, attemptID: attemptID)
        } catch {
            guard attemptID == googleAttemptID else { return }
            clearGoogleAttempt()
            message = "登录没完成。请检查网络或稍后重试。"
        }
    }

    func cancelGoogleLogin() {
        guard !busy else { return }
        googleAttemptID += 1
        clearGoogleAttempt()
        message = nil
    }

    func handleAuthCallback(_ url: URL) async {
        guard url.scheme == "iotawatch", url.host == "auth", url.path == "/callback",
              let pending = pendingGoogle else { return }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        if let error = items.first(where: { $0.name == "error" })?.value, !error.isEmpty {
            let deleting = pending.forDeletion
            clearGoogleAttempt()
            message = deleting ? "暂未完成删除。请稍后重试。" : "登录没完成。请检查网络或稍后重试。"
            return
        }
        // Opening the authorize URL can surface the bare return address. Keep the verifier for the real callback.
        guard let code = items.first(where: { $0.name == "code" })?.value, !code.isEmpty else { return }
        pendingGoogle = nil
        GoogleAttemptStore.save(nil)
        busy = true
        message = nil
        defer {
            busy = false
            googleLoginInProgress = false
        }
        do {
            if pending.forDeletion {
                try await deleteAccount(["provider": "google", "code": code, "verifier": pending.verifier])
            } else {
                try await signIn(path: "auth/exchange", body: ["code": code, "verifier": pending.verifier])
            }
        } catch AccountError.request(403, _) where pending.forDeletion {
            message = "没有验证成功。请用当前账号重新验证。"
        } catch {
            if case AccountError.request(let status, let serverCode) = error {
                accountLog.error("Google exchange failed status=\(status, privacy: .public) code=\(serverCode ?? "-", privacy: .public)")
            }
            message = pending.forDeletion ? "暂未完成删除。请稍后重试。" : "登录没完成。请检查网络或稍后重试。"
        }
    }

    private func clearGoogleAttempt() {
        pendingGoogle = nil
        GoogleAttemptStore.save(nil)
        googleLoginInProgress = false
    }

    private func openGoogle(open: (URL) -> Void, forDeletion: Bool, attemptID: Int) async throws {
        let verifier = AccountAPI.verifier()
        var body = ["challenge": AccountAPI.challenge(verifier)]
        if forDeletion { body["intent"] = "delete" }
        let authorization: AccountAPI.Authorization = try await AccountAPI.request("auth/google", body: body)
        guard attemptID == googleAttemptID else { return }
        let attempt = GoogleAttempt(verifier: verifier, forDeletion: forDeletion, startedAt: Date())
        pendingGoogle = attempt
        GoogleAttemptStore.save(attempt)
        open(authorization.url)
    }

    func authorizeApple(_ result: Result<ASAuthorization, Error>, nonce: String) async {
        guard appleLoginAvailable else { return }
        busy = true
        message = nil
        defer { busy = false }
        do {
            guard let credential = try result.get().credential as? ASAuthorizationAppleIDCredential,
                  let data = credential.identityToken, let token = String(data: data, encoding: .utf8) else { throw AccountError.invalidLogin }
            try await signIn(path: "auth/apple", body: ["token": token, "nonce": nonce])
        } catch let error as ASAuthorizationError where error.code == .canceled {
            return
        } catch { message = "Apple 登录没完成。请稍后重试。" }
    }

    func deleteUsingGoogle(open: (URL) -> Void) async {
        guard !busy, !googleLoginInProgress, profile?.deletionProvider == "google" else { return }
        googleAttemptID += 1
        let attemptID = googleAttemptID
        googleLoginInProgress = true
        message = nil
        do {
            try await openGoogle(open: open, forDeletion: true, attemptID: attemptID)
        } catch {
            guard attemptID == googleAttemptID else { return }
            clearGoogleAttempt()
            message = "暂未完成删除。请稍后重试。"
        }
    }

    func deleteUsingApple(_ result: Result<ASAuthorization, Error>, nonce: String) async {
        guard !busy, profile?.deletionProvider == "apple" else { return }
        busy = true
        message = nil
        defer { busy = false }
        do {
            guard let credential = try result.get().credential as? ASAuthorizationAppleIDCredential,
                  let data = credential.authorizationCode, let code = String(data: data, encoding: .utf8) else {
                throw AccountError.invalidLogin
            }
            try await deleteAccount(["provider": "apple", "code": code, "nonce": nonce])
        } catch let error as ASAuthorizationError where error.code == .canceled {
            return
        } catch { noteDeletionError(error) }
    }

    private func noteDeletionError(_ error: Error) {
        if case AccountError.request(403, _) = error {
            message = "没有验证成功。请用当前账号重新验证。"
        } else {
            message = "暂未完成删除。请稍后重试。"
        }
    }

    private func deleteAccount(_ proof: [String: String]) async throws {
        let _: AccountAPI.Empty = try await authenticated("account/delete", body: proof.merging(["confirm": "delete"]) { old, _ in old })
        clearSignedInAccount()
        message = "账号已删除。"
    }

    private func signIn(path: String, body: [String: String]) async throws {
        let next: AccountSession = try await AccountAPI.request(path, body: body)
        let account: MobileProfile = try await AccountAPI.request("account", token: next.access_token)
        try AccountKeychain.save(next)
        session = next
        websiteAddresses = []
        websiteAddressError = false
        profile = account
        await refreshAddresses()
        // StoreKit entitlement reads can stall with no App Store session. Login should finish first.
        Task { await syncCurrent(showResult: false) }
    }

    func load(syncStoreKit: Bool = true, loadAddresses: Bool = true) async {
        guard !busy else { return }
        if session != nil {
            do {
                profile = try await authenticated("account")
                if message == profileLoadFailure { message = nil }
                #if DEBUG
                print("IOTA-QA profile ready", profile?.purchaseReady == true)
                #endif
            } catch {
                guard !Task.isCancelled else { return }
                #if DEBUG
                print("IOTA-QA profile", (error as NSError).domain, (error as NSError).code)
                #endif
                message = profileLoadFailure
            }
            if loadAddresses { await refreshAddresses() }
            if syncStoreKit { Task { await syncCurrent(showResult: false) } }
        }
    }

    func loadProducts() async {
        guard canPurchase, !loadingProducts else { return }
        loadingProducts = true
        defer { loadingProducts = false }
        do {
            let loaded = try await Product.products(for: Self.products)
            products = Self.products.compactMap { id in loaded.first { $0.id == id } }
            productIssue = products.isEmpty ? "App Store 未返回订阅商品" : nil
            #if DEBUG
            let storefront = await Storefront.current
            print("IOTA-QA products", products.count, "payments", AppStore.canMakePayments, "region", storefront?.countryCode ?? "unknown")
            #endif
        } catch {
            guard !Task.isCancelled else { return }
            productIssue = "无法连接 App Store"
            #if DEBUG
            print("IOTA-QA StoreKit", (error as NSError).domain, (error as NSError).code)
            #endif
        }
    }


    func refreshAddresses() async {
        guard let accountID else { return }
        do {
            let result: AccountAPI.WebsiteAddresses = try await authenticated("addresses")
            guard self.accountID == accountID else { return }
            websiteAddresses = result.addresses
            #if DEBUG
            print("IOTA-QA addresses", websiteAddresses.count)
            #endif
            websiteAddressError = false
        } catch {
            if self.accountID == accountID { websiteAddressError = true }
        }
    }

    func signOut() async {
        guard !busy, let current = session else { return }
        busy = true
        defer { busy = false }
        if let token = registeredPushToken {
            let _: AccountAPI.Empty? = try? await AccountAPI.request("push/unregister", token: current.access_token,
                body: ["token": token, "environment": pushEnvironment])
        }
        clearSignedInAccount()
        message = nil
        let _: AccountAPI.Empty? = try? await AccountAPI.request("auth/logout", token: current.access_token, body: [:])
    }

    private func clearSignedInAccount() {
        clearPush()
        try? AccountKeychain.save(nil)
        session = nil
        profile = nil
        websiteAddresses = []
        websiteAddressError = false
        purchasePending = false
    }

    func purchase(_ product: Product) async {
        guard !busy, !purchasePending, let profile, !profile.pro, profile.purchaseReady else { return }
        busy = true
        message = nil
        defer { busy = false }
        do {
            // Refresh account state before opening the payment sheet so an existing web subscription is not purchased again.
            let current: MobileProfile = try await authenticated("account")
            self.profile = current
            guard !current.pro, current.purchaseReady else { return }
            switch try await product.purchase(options: [.appAccountToken(current.id)]) {
            case .success(let result):
                purchasePending = true
                try await deliver(result)
                message = self.profile?.pro == true ? "Pro 已开通。" : "Apple 尚未确认有效的订阅。"
            case .pending:
                purchasePending = true
                message = "购买待 Apple 确认，确认后会自动更新。"
            case .userCancelled: break
            @unknown default: break
            }
        } catch AccountError.otherAccount { message = "该订阅绑定了另一个 IOTA Watch 账号。" }
        catch {
            message = purchasePending ? "暂时无法同步购买。请点「恢复购买」，不要重复下单。"
                : "暂时无法发起购买。请稍后重试。"
        }
    }

    func restore() async {
        guard !busy, profile?.purchaseReady == true else { return }
        busy = true
        message = nil
        defer { busy = false }
        do {
            try await AppStore.sync()
            await syncCurrent(showResult: true)
        } catch { message = "恢复购买没有完成，请稍后重试。" }
    }

    #if DEBUG
    func requestSandboxRefund() async {
        guard !busy, let profile, profile.purchaseReady,
              UserDefaults.standard.string(forKey: "IOTAMobileAPIBaseURL") != nil,
              MobileEndpoint.origin != nil else { return }
        busy = true
        defer { busy = false }
        message = nil
        for await case .verified(let transaction) in StoreKit.Transaction.currentEntitlements {
            guard transaction.environment == .sandbox, transaction.appAccountToken == profile.id,
                  Self.products.contains(transaction.productID) else { continue }
            guard let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene else { return }
            do {
                if try await transaction.beginRefundRequest(in: scene) == .success {
                    message = "Apple 已收到沙箱退款申请。请等退款确认后核对 Pro 状态。"
                }
            } catch {
                message = "未能提交沙箱退款申请。"
            }
            return
        }
        message = "当前账号没有可退款的 Apple 沙箱订阅。"
    }
    #endif

    func listen() async {
        for await result in StoreKit.Transaction.updates {
            guard profile != nil else { continue }
            do { try await deliver(result) }
            catch AccountError.otherAccount { continue }
            catch { message = "订阅暂未同步，可从账号页恢复购买。" }
        }
    }

    private func syncCurrent(showResult: Bool) async {
        guard let profile, profile.purchaseReady else { return }
        var matched = false
        var foreign = false
        do {
            for await result in StoreKit.Transaction.currentEntitlements {
                guard case .verified(let transaction) = result, Self.products.contains(transaction.productID) else { continue }
                guard transaction.appAccountToken == profile.id else {
                    foreign = true
                    continue
                }
                matched = true
                try await deliver(result)
            }
            if showResult {
                if matched && self.profile?.pro == true { message = "已恢复 Pro 订阅。" }
                else if foreign { message = "这个 Apple 订阅不属于当前 IOTA Watch 账号。" }
                else { message = "未找到此账号可恢复的 Apple 订阅。" }
            }
        } catch { if showResult { message = "订阅还没同步成功，请稍后重试。" } }
    }

    private func deliver(_ result: VerificationResult<StoreKit.Transaction>) async throws {
        guard case .verified(let transaction) = result, Self.products.contains(transaction.productID) else { throw AccountError.unavailable }
        guard let profile, transaction.appAccountToken == profile.id else { throw AccountError.otherAccount }
        let current: MobileProfile = try await authenticated("subscription", body: ["signedTransaction": result.jwsRepresentation])
        guard self.profile?.id == current.id else { return }
        self.profile = current
        purchasePending = false
        await transaction.finish()
    }

    func authenticatedGet<T: Decodable>(_ path: String) async throws -> T {
        try await withRefresh { token in
            try await AccountAPI.request(path, token: token)
        }
    }

    func authenticatedPost<T: Decodable, B: Encodable>(_ path: String, payload: B) async throws -> T {
        try await withRefresh { token in
            try await AccountAPI.request(path, token: token, payload: payload)
        }
    }

    private func authenticated<T: Decodable>(_ path: String, body: [String: String]? = nil) async throws -> T {
        try await withRefresh { token in
            try await AccountAPI.request(path, token: token, body: body)
        }
    }

    func bntWorkerHistory(address: String) async -> BntWorkerHistory? {
        guard accountID != nil else { return nil }
        return try? await authenticated("bnt/worker-history", body: ["address": address])
    }

    private func withRefresh<T>(_ call: (String) async throws -> T) async throws -> T {
        guard let current = session else { throw AccountError.invalidLogin }
        do { return try await call(current.access_token) }
        catch AccountError.request(401, _) {
            do {
                let next: AccountSession = try await AccountAPI.request("auth/refresh", body: ["refreshToken": current.refresh_token])
                guard session?.access_token == current.access_token else { throw AccountError.invalidLogin }
                try AccountKeychain.save(next)
                session = next
                return try await call(next.access_token)
            } catch AccountError.request(401, _) {
                if session?.access_token == current.access_token {
                    try? AccountKeychain.save(nil)
                    session = nil
                    profile = nil
                    websiteAddresses = []
                    websiteAddressError = false
                }
                throw AccountError.invalidLogin
            }
        }
    }
}

struct AccountView: View {
    let model: MobileAccount
    @Environment(\.openURL) private var openURL
    @Environment(InterruptionPush.self) private var push
    @State private var appleNonce = ""
    @State private var deletionNonce = ""
    @State private var showDeletion = false
    #if DEBUG
    @State private var debugAPIURL = UserDefaults.standard.string(forKey: "IOTAMobileAPIBaseURL") ?? ""
    #endif

    var body: some View {
        ZStack {
            AmbientBackdrop()
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    if let profile = model.profile {
                        profileHeader(profile)
                    } else {
                        signedOutHeader
                        loginButtons
                    }

                    if let message = model.message {
                        Text(message)
                            .font(.footnote)
                            .foregroundStyle(model.profile == nil ? Theme.warning : Theme.accent)
                            .fixedSize(horizontal: false, vertical: true)
                            .card(.accent)
                    }
                    if model.busy {
                        ProgressView().frame(maxWidth: .infinity)
                    }

                    subscriptionSection

                    if let profile = model.profile {
                        notificationsSection(profile)
                    }

                    supportSection

                    if model.profile != nil {
                        accountSection
                    }

                    debugSection
                }
                .padding(.horizontal, 20)
                .padding(.top, 6)
                .padding(.bottom, 28)
                .disabled(model.busy)
            }
            .scrollIndicators(.hidden)
        }
        .navigationTitle("账号")
        .navigationBarTitleDisplayMode(.large)
        .sheet(isPresented: $showDeletion) { deletionSheet }
        .onChange(of: model.accountID) { _, account in if account == nil { showDeletion = false } }
        .task { await model.loadLoginOptions() }
        .task(id: model.canPurchase) {
            await model.loadProducts()
            #if DEBUG
            if ProcessInfo.processInfo.arguments.contains("-IOTAStoreProbe") {
                for _ in 0..<30 {
                    guard model.canPurchase, model.products.count < 2 else { break }
                    do { try await Task.sleep(for: .seconds(120)) } catch { break }
                    guard model.products.count < 2 else { break }
                    await model.loadProducts()
                }
            }
            #endif
        }
        .refreshable {
            await model.loadLoginOptions()
            await model.load()
            await model.loadProducts()
        }
    }

    // MARK: Header

    private var signedOutHeader: some View {
        HStack(spacing: 12) {
            BrandLogoView(size: 44)
            VStack(alignment: .leading, spacing: 3) {
                Text("IOTA Watch")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(Theme.ink)
                Text("登录同步设备与关注")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
            }
        }
        .padding(.top, 4)
    }

    private var loginButtons: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button {
                Task { await model.authorizeGoogle { openURL($0) } }
            } label: {
                Label("使用 Google 登录", systemImage: "globe")
            }
            .buttonStyle(MinimalPrimaryButtonStyle())
            .disabled(model.googleLoginInProgress)
            .accessibilityIdentifier("account-google")

            if model.googleLoginInProgress, !model.busy {
                Text("请在 Safari 完成登录，完成后自动返回。")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
                Button("取消") { model.cancelGoogleLogin() }
                    .buttonStyle(MinimalSecondaryButtonStyle())
                    .accessibilityIdentifier("account-google-cancel")
            }

            if model.appleLoginAvailable {
                SignInWithAppleButton(.signIn) { request in
                    let nonce = AccountAPI.verifier()
                    appleNonce = nonce
                    request.requestedScopes = [.email]
                    request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
                } onCompletion: { result in
                    Task { await model.authorizeApple(result, nonce: appleNonce) }
                }
                .signInWithAppleButtonStyle(.black)
                .frame(height: 48)
                .clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 13, style: .continuous)
                        .strokeBorder(Theme.lineStrong, lineWidth: 0.75)
                }
                .accessibilityIdentifier("account-apple")

                Text("网站用户请用原 Google 账号。")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
            }
            Text("免费每项目 3 台 · 单台启停免费")
                .font(.footnote)
                .foregroundStyle(Theme.subdued)
                .padding(.top, 2)
        }
    }

    private func profileHeader(_ profile: MobileProfile) -> some View {
        HStack(spacing: 12) {
            Image(systemName: profile.pro ? "checkmark.seal.fill" : "person.crop.circle.fill")
                .font(.title2)
                .foregroundStyle(profile.pro ? Theme.accent : Theme.subdued)
                .frame(width: 46, height: 46)
                .background((profile.pro ? Theme.accent : Theme.subdued).opacity(0.12), in: Circle())
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 8) {
                    Text(profile.pro ? "Pro 会员" : "免费版")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Theme.ink)
                    StatusPill(
                        text: profile.pro ? (profile.source == "apple" ? "Apple 订阅" : "网站订阅") : "每项目 3 台",
                        tint: profile.pro ? Theme.accent : Theme.subdued,
                        showDot: profile.pro
                    )
                }
                if let email = profile.email {
                    Text(email)
                        .font(.footnote)
                        .foregroundStyle(Theme.subdued)
                        .textSelection(.enabled)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .background(Theme.panel, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Theme.line, lineWidth: 0.5)
        }
    }

    // MARK: Sections

    private var subscriptionDetail: String {
        guard let profile = model.profile else { return "批量管理 · 中断提醒" }
        if profile.pro {
            if let end = profile.periodEnd {
                let date = AppFormat.date(Date(timeIntervalSince1970: end / 1000))
                return "\(profile.source == "apple" ? "Apple 订阅" : "网站订阅") · 至 \(date)"
            }
            return profile.source == "apple" ? "Apple 订阅" : "网站订阅"
        }
        return "免费版 · 每项目 3 台"
    }

    private var subscriptionSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "订阅")
            SettingsGroup {
                NavigationLink {
                    ProView(model: model)
                } label: {
                    SettingsRowLabel(
                        icon: "star.circle.fill",
                        title: "IOTA Watch Pro",
                        detail: subscriptionDetail,
                        showsChevron: true
                    )
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("account-pro-row")

                SettingsDivider()

                Link(destination: URL(string: "https://apps.apple.com/account/subscriptions")!) {
                    SettingsRowLabel(
                        icon: "creditcard",
                        tint: Theme.ink,
                        title: "管理订阅",
                        showsChevron: true,
                        opensExternal: true
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func notificationsSection(_ profile: MobileProfile) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "通知")
            SettingsGroup {
                if profile.pro {
                    HStack(spacing: 12) {
                        Image(systemName: "bell")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.accent)
                            .frame(width: 28, height: 28)
                            .background(Theme.accent.opacity(0.12), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                        Text("中断提醒")
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(Theme.ink)
                        Spacer()
                        pushControls
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 9)
                    .frame(minHeight: 48)
                } else {
                    NavigationLink {
                        ProView(model: model)
                    } label: {
                        SettingsRowLabel(
                            icon: "bell",
                            tint: Theme.subdued,
                            title: "中断提醒",
                            detail: "Pro 权益",
                            showsChevron: true
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    @ViewBuilder
    private var pushControls: some View {
        if push.permission == .denied {
            Button("去设置") {
                if let url = URL(string: UIApplication.openNotificationSettingsURLString) { openURL(url) }
            }
            .font(.footnote.weight(.medium))
        } else if model.pushRequested && (model.pushError || push.registrationFailed) {
            Button("重试") { Task { await model.enablePush(push) } }
                .font(.footnote.weight(.medium))
            Button("关闭", role: .destructive) { Task { await model.disablePush() } }
                .font(.footnote.weight(.medium))
        } else if model.pushRequested && !model.pushReady {
            ProgressView().controlSize(.small)
            Button("取消") { Task { await model.disablePush() } }
                .font(.footnote.weight(.medium))
        } else {
            Toggle("中断提醒", isOn: Binding(
                get: { model.pushReady },
                set: { enabled in
                    Task {
                        if enabled { await model.enablePush(push) }
                        else { await model.disablePush() }
                    }
                }
            ))
            .labelsHidden()
            .tint(Theme.accent)
            .accessibilityIdentifier("enable-ios-alerts")
        }
    }

    private var versionText: String {
        let short = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""
        return build.isEmpty ? short : "\(short) (\(build))"
    }

    private var supportSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "支持")
            SettingsGroup {
                Link(destination: URL(string: "https://iotahome.site/zh/privacy")!) {
                    SettingsRowLabel(
                        icon: "hand.raised",
                        tint: Theme.subdued,
                        title: "隐私政策",
                        showsChevron: true,
                        opensExternal: true
                    )
                }
                .buttonStyle(.plain)

                SettingsDivider()

                Link(destination: URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula")!) {
                    SettingsRowLabel(
                        icon: "doc.text",
                        tint: Theme.subdued,
                        title: "订阅条款",
                        showsChevron: true,
                        opensExternal: true
                    )
                }
                .buttonStyle(.plain)

                SettingsDivider()

                SettingsRowLabel(
                    icon: "info.circle",
                    tint: Theme.subdued,
                    title: "版本",
                    trailingText: versionText
                )
            }
        }
    }

    private var accountSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "账号")
            SettingsGroup {
                Button {
                    Task { await model.signOut() }
                } label: {
                    SettingsRowLabel(
                        icon: "rectangle.portrait.and.arrow.right",
                        tint: Theme.subdued,
                        title: "退出登录"
                    )
                }
                .buttonStyle(.plain)

                if model.profile?.deletionProvider != nil {
                    SettingsDivider()
                    Button {
                        showDeletion = true
                    } label: {
                        SettingsRowLabel(
                            icon: "trash",
                            tint: Theme.danger,
                            title: "删除账号",
                            destructive: true,
                            showsChevron: true
                        )
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("account-delete")
                }
            }
        }
    }

    @ViewBuilder
    private var debugSection: some View {
        #if DEBUG
        let showDebug = ProcessInfo.processInfo.arguments.contains("-IOTADebugSettings")
            || UserDefaults.standard.string(forKey: "IOTAMobileAPIBaseURL") != nil
            || ProcessInfo.processInfo.arguments.contains("-IOTAPushPreview")
        if showDebug {
            VStack(alignment: .leading, spacing: 8) {
                SectionHeading(title: "开发")
                SettingsGroup {
                    if ProcessInfo.processInfo.arguments.contains("-IOTAPushPreview") {
                        Button("测试通知权限") { Task { await push.requestPermission() } }
                            .accessibilityIdentifier("qa-push-permission")
                            .buttonStyle(.plain)
                        Text(push.permission == .authorized ? "系统通知权限已允许" : "尚未允许测试通知")
                            .accessibilityIdentifier("qa-push-status")
                            .font(.footnote)
                            .foregroundStyle(Theme.subdued)
                            .padding(.horizontal, 16)
                            .padding(.bottom, 8)
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        TextField("例如 http://192.168.x.x:4188", text: $debugAPIURL)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .font(.footnote.monospaced())
                            .padding(10)
                            .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        HStack(spacing: 8) {
                            Button("应用") {
                                let trimmed = debugAPIURL.trimmingCharacters(in: .whitespacesAndNewlines)
                                if trimmed.isEmpty {
                                    UserDefaults.standard.removeObject(forKey: "IOTAMobileAPIBaseURL")
                                } else {
                                    UserDefaults.standard.set(trimmed, forKey: "IOTAMobileAPIBaseURL")
                                }
                            }
                            .buttonStyle(MinimalPrimaryButtonStyle())
                            Button("恢复线上") {
                                debugAPIURL = ""
                                UserDefaults.standard.removeObject(forKey: "IOTAMobileAPIBaseURL")
                            }
                            .buttonStyle(MinimalSecondaryButtonStyle())
                        }
                        if let origin = MobileEndpoint.origin {
                            Text("当前：\(origin.absoluteString)")
                                .font(.caption2).foregroundStyle(Theme.accent)
                        }
                    }
                    .padding(16)
                }
            }
        }
        #endif
    }

    private var deletionSheet: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("永久删除网站和 App 共用的 IOTA Watch 账号。网站已关注的项目、设备和历史数据无法恢复。本机单独保存的关注不受影响。")
                    Text("删除会停止 IOTA Watch 网站 Pro 的续费，不会自动退款。已有 Apple 订阅不会自动取消，请先到 Apple 管理续订。")
                    Link("管理 Apple 订阅", destination: URL(string: "https://apps.apple.com/account/subscriptions")!)
                        .accessibilityIdentifier("account-delete-apple-subscriptions")
                    Text("再次验证当前账号后，才会删除。")
                        .foregroundStyle(Theme.subdued)
                    if model.profile?.deletionProvider == "apple" {
                        SignInWithAppleButton(.continue) { request in
                            deletionNonce = AccountAPI.verifier()
                            request.nonce = SHA256.hash(data: Data(deletionNonce.utf8)).map { String(format: "%02x", $0) }.joined()
                        } onCompletion: { result in
                            Task { await model.deleteUsingApple(result, nonce: deletionNonce) }
                        }.signInWithAppleButtonStyle(.white).frame(height: 44)
                    } else {
                        Button("用 Google 验证并删除", role: .destructive) {
                            Task { await model.deleteUsingGoogle { openURL($0) } }
                        }
                        .disabled(model.googleLoginInProgress)
                        .accessibilityIdentifier("account-delete-confirm")
                        if model.googleLoginInProgress, !model.busy {
                            Text("请在 Safari 完成验证。")
                                .font(.caption)
                                .foregroundStyle(Theme.subdued)
                            Button("取消") { model.cancelGoogleLogin() }
                                .accessibilityIdentifier("account-delete-google-cancel")
                        }
                    }
                    if model.busy { ProgressView("正在处理") }
                    if let message = model.message, !model.busy {
                        Text(message).foregroundStyle(Theme.warning)
                    }
                }.padding(20).disabled(model.busy)
            }
            .background(Theme.background)
            .navigationTitle("删除账号")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("返回") { showDeletion = false }.disabled(model.busy).accessibilityIdentifier("account-delete-cancel")
                }
            }
        }
        .interactiveDismissDisabled(model.busy)
    }

}

struct ProView: View {
    let model: MobileAccount
    @Environment(\.openURL) private var openURL
    @State private var refundNote: String?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                currentPlan

                VStack(alignment: .leading, spacing: 8) {
                    SectionHeading(title: "权益")
                    SettingsGroup {
                        benefit(icon: "desktopcomputer", title: "每个项目 100 台设备")
                        SettingsDivider()
                        benefit(icon: "square.stack.3d.up", title: "批量启动、停止、重启")
                        SettingsDivider()
                        benefit(icon: "arrow.down.circle", title: "远程更新 Agent")
                        SettingsDivider()
                        benefit(icon: "bell", title: "设备异常中断提醒")
                    }
                }

                if model.profile?.pro != true {
                    VStack(alignment: .leading, spacing: 10) {
                        SectionHeading(title: "选择方案")
                        if let profile = model.profile {
                            if !profile.purchaseReady {
                                Text("Apple 订阅暂未开放")
                                    .font(.footnote)
                                    .foregroundStyle(Theme.subdued)
                                    .card()
                            } else if model.products.isEmpty {
                                HStack(spacing: 10) {
                                    if model.loadingProducts {
                                        ProgressView().controlSize(.small)
                                    } else {
                                        Text(model.productIssue ?? "正在读取价格")
                                            .font(.footnote)
                                            .foregroundStyle(Theme.subdued)
                                        Spacer()
                                        Button("重试") { Task { await model.loadProducts() } }
                                            .font(.footnote.weight(.semibold))
                                    }
                                }
                                .card()
                            } else {
                                plans
                            }
                        } else {
                            Text("登录后可查看方案与订阅。")
                                .font(.footnote)
                                .foregroundStyle(Theme.subdued)
                                .card()
                        }
                    }
                }

                SettingsGroup {
                    Button {
                        Task { await model.restore() }
                    } label: {
                        SettingsRowLabel(
                            icon: "arrow.clockwise",
                            tint: Theme.ink,
                            title: "恢复购买"
                        )
                    }
                    .buttonStyle(.plain)
                    .disabled(model.profile?.purchaseReady != true)
                    .accessibilityIdentifier("pro-restore")
                }

                #if DEBUG
                if model.profile?.purchaseReady == true, UserDefaults.standard.string(forKey: "IOTAMobileAPIBaseURL") != nil {
                    VStack(alignment: .leading, spacing: 6) {
                        Button("申请沙箱退款") { Task { await model.requestSandboxRefund() } }
                            .font(.footnote.weight(.medium))
                            .foregroundStyle(Theme.warning)
                        if let refundNote {
                            Text(refundNote).font(.footnote).foregroundStyle(Theme.subdued)
                        }
                    }
                }
                #endif

                Text("自动续订，可随时在 Apple 订阅设置中取消。")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(20)
        }
        .background(Theme.background)
        .navigationTitle("IOTA Watch Pro")
        .navigationBarTitleDisplayMode(.inline)
        .task { await model.loadProducts() }
    }

    private var currentPlan: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let profile = model.profile {
                if profile.pro {
                    Text("Pro 已生效")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Theme.accent)
                    Text(profile.source == "apple" ? "Apple 订阅" : "网站订阅")
                        .font(.subheadline)
                        .foregroundStyle(Theme.ink)
                    if let end = profile.periodEnd {
                        Text("有效期至 \(AppFormat.date(Date(timeIntervalSince1970: end / 1000)))")
                            .font(.footnote)
                            .foregroundStyle(Theme.subdued)
                    }
                } else {
                    Text("当前：免费版")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Theme.ink)
                    Text("每个项目 3 台 · 单台启停免费")
                        .font(.footnote)
                        .foregroundStyle(Theme.subdued)
                }
            } else {
                Text("未登录")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(Theme.ink)
                Text("返回账号页登录后订阅。")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card(model.profile?.pro == true ? .accent : .standard)
    }

    private func benefit(icon: String, title: String) -> some View {
        SettingsRowLabel(icon: icon, title: title)
    }

    private var plans: some View {
        VStack(spacing: 10) {
            ForEach(model.products) { product in
                let year = product.id == MobileAccount.products[1]
                Button {
                    Task { await model.purchase(product) }
                } label: {
                    HStack {
                        Text(year ? "按年订阅" : "按月订阅")
                        Spacer()
                        Text(product.displayPrice + (year ? "/年" : "/月")).monospacedDigit()
                    }
                    .font(.subheadline.weight(.semibold))
                    .padding(.horizontal, 14)
                    .frame(minHeight: 50)
                    .frame(maxWidth: .infinity)
                    .foregroundStyle(year ? Theme.background : Theme.ink)
                    .background(year ? Theme.accent : Theme.elevated, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
                    .overlay {
                        if !year {
                            RoundedRectangle(cornerRadius: 13)
                                .strokeBorder(Theme.lineStrong, lineWidth: 0.75)
                        }
                    }
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier(year ? "pro-yearly" : "pro-monthly")
                .disabled(model.purchasePending)
            }
            Text("自动续订，可在 Apple 订阅设置中取消。")
                .font(.caption)
                .foregroundStyle(Theme.subdued)
        }
    }
}
