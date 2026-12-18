import SwiftUI

/// Sheet used to name a followed address. Replaces alert-based text entry.
struct SaveWatchSheet: View {
    let title: String
    let initialName: String
    let isSavedLocally: Bool
    let onSave: (String) -> Void
    let onRemove: () -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name: String

    init(title: String, initialName: String, isSavedLocally: Bool,
         onSave: @escaping (String) -> Void, onRemove: @escaping () -> Void) {
        self.title = title
        self.initialName = initialName
        self.isSavedLocally = isSavedLocally
        self.onSave = onSave
        self.onRemove = onRemove
        _name = State(initialValue: initialName)
    }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("给这个地址起一个容易识别的名称，方便在总览里快速找到。")
                    .font(.subheadline)
                    .foregroundStyle(Theme.subdued)
                    .fixedSize(horizontal: false, vertical: true)
                TextField("名称（可选）", text: $name)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(.body)
                    .padding(13)
                    .background(Theme.background, in: RoundedRectangle(cornerRadius: 12))
                    .overlay {
                        RoundedRectangle(cornerRadius: 12)
                            .strokeBorder(Theme.lineStrong, lineWidth: 1)
                    }
                    .accessibilityIdentifier("watchNameField")
                Text("关注保存在这台 iPhone 上；登录后同步网站关注。")
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
                Spacer(minLength: 4)
                Button("保存关注") {
                    let cleaned = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60))
                    onSave(cleaned)
                    dismiss()
                }
                .buttonStyle(MinimalPrimaryButtonStyle())
                if isSavedLocally {
                    Button("取消关注", role: .destructive) {
                        onRemove()
                        dismiss()
                    }
                    .buttonStyle(MinimalDestructiveButtonStyle())
                }
            }
            .padding(20)
            .background(Theme.background)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
            }
        }
        .presentationDetents([.medium])
        .preferredColorScheme(.dark)
    }
}

struct SaveMinerSheet: View {
    let initialName: String
    let onSave: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var name: String

    init(initialName: String, onSave: @escaping (String) -> Void) {
        self.initialName = initialName
        self.onSave = onSave
        _name = State(initialValue: initialName)
    }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("关注后会出现在总览和「项目」里。名称只保存在这台 iPhone 上，登录后同步网站关注。")
                    .font(.subheadline)
                    .foregroundStyle(Theme.subdued)
                    .fixedSize(horizontal: false, vertical: true)
                TextField("设备名称（可选）", text: $name)
                    .font(.body)
                    .padding(13)
                    .background(Theme.background, in: RoundedRectangle(cornerRadius: 12))
                    .overlay {
                        RoundedRectangle(cornerRadius: 12)
                            .strokeBorder(Theme.lineStrong, lineWidth: 1)
                    }
                    .accessibilityIdentifier("minerNameField")
                Spacer(minLength: 4)
                Button("保存关注") {
                    onSave(String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)))
                    dismiss()
                }
                .buttonStyle(MinimalPrimaryButtonStyle())
            }
            .padding(20)
            .background(Theme.background)
            .navigationTitle("关注设备")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
            }
        }
        .presentationDetents([.medium])
        .preferredColorScheme(.dark)
    }
}
