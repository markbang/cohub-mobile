import { useState } from "react";
import { TextInput, View } from "react-native";
import { useTranslation } from "@/src/i18n";
import { IconButton } from "@/src/ui";
import { useAppTheme } from "@/src/theme";

/**
 * Text is sent as a whole on Return, so an input method's composition (pinyin, kana) never reaches
 * the computer half-typed. Return or Backspace on an empty field press those keys on the computer.
 */
export function DisplayTextEntry({ password, onText, onKey, onClose, onPaste, onEdit }: {
  password: boolean;
  onText: (text: string) => void;
  onKey: (key: string) => void;
  onClose: () => void;
  onPaste: () => void;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const placeholder = t("display.typePlaceholder");
  const theme = useAppTheme();
  const [draft, setDraft] = useState("");
  const submit = () => {
    if (draft) {
      onText(draft);
      setDraft("");
    } else onKey("Enter");
  };
  return <View className="flex-row items-center gap-1 px-2 pb-2">
    <IconButton name="copy" label={t("display.paste")} onPress={onPaste} />
    <TextInput
      autoFocus
      value={draft}
      secureTextEntry={password}
      autoComplete="off"
      onChangeText={(text) => { setDraft(text); onEdit(); }}
      placeholder={placeholder}
      placeholderTextColor={theme.colors.textFaint}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="send"
      submitBehavior="submit"
      onSubmitEditing={submit}
      onKeyPress={(event) => { if (event.nativeEvent.key === "Backspace" && !draft) onKey("Backspace"); }}
      blurOnSubmit={false}
      accessibilityLabel={placeholder}
      className="min-h-11 min-w-0 flex-1 rounded-sm bg-surface-raised px-3 text-body text-fg"
    />
    <IconButton name="arrow-up" label={draft ? t("display.typeSend") : t("display.key.enter")} tone="accent" onPress={submit} />
    <IconButton name="chevron-down" label={t("display.hideKeyboard")} onPress={onClose} />
  </View>;
}
